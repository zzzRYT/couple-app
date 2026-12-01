import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Snapshot } from '../../../shared/api/client';
import { isNetworkError, type RealtimePort } from '../../../shared/api/realtime';
import type { SpaceState } from './spaceState';
import { writeV0Cache } from './v0Cache';
const OFFLINE_RETRY_MS = 15_000;
const SAFETY_POLL_MS = 60_000;
const initialState: SpaceState = { status: 'loading', snapshot: null, offline: false, cached: false, lastSyncedAt: null };
/**
 * Fetches the snapshot on open, on foreground, on Realtime hints and periodically while offline; the last good copy stays readable.
 * Asking again while a fetch runs joins it, except for a Realtime hint: that change may be newer than the running request.
 */
export function useSnapshotSync(spaceId: string | null, fetchSnapshot: (spaceId: string) => Promise<Snapshot>, realtime: RealtimePort, onGone?: () => void, userId?: string | null) {
  const [state, setState] = useState<SpaceState>(initialState);
  const fetchRef = useRef(fetchSnapshot);
  fetchRef.current = fetchSnapshot;
  const goneRef = useRef(onGone);
  goneRef.current = onGone;
  const stateRef = useRef(state);
  stateRef.current = state;
  const requestRef = useRef(0);
  const pendingRef = useRef<Promise<void> | null>(null);
  const sessionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const joinedRef = useRef(false);
  const [joined, setJoined] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const fetchLatest = useCallback(async () => {
    if (!spaceId) return;
    const request = ++requestRef.current;
    try {
      const snapshot = await fetchRef.current(spaceId);
      if (request !== requestRef.current) return;
      const current = stateRef.current.snapshot;
      if (current && (snapshot.versionNumber < current.versionNumber || Date.parse(snapshot.serverTime) < Date.parse(current.serverTime))) return;
      setState({ status: 'ready', snapshot, offline: false, cached: false, lastSyncedAt: snapshot.serverTime });
      if (userId) void writeV0Cache(userId, snapshot).catch(() => undefined);
    } catch (error) {
      if (request !== requestRef.current) return;
      setState((current) => ({ ...current, status: 'error', offline: isNetworkError(error) }));
      if (!isNetworkError(error)) goneRef.current?.();
    }
  }, [spaceId, userId]);
  const refresh = useCallback((fresh = false): Promise<void> => {
    if (!fresh && pendingRef.current) return pendingRef.current;
    const run = fetchLatest().finally(() => { if (pendingRef.current === run) pendingRef.current = null; });
    pendingRef.current = run;
    return run;
  }, [fetchLatest]);
  useEffect(() => {
    if (!spaceId) return;
    void refresh();
    // The fetch above already covers the first join; a later join (after a dropped connection) catches up on missed hints.
    let rejoin = false;
    const unsubscribe = realtime.subscribe(spaceId, (event) => {
      if (event.event === 'session') {
        const current = stateRef.current;
        const payload = event.payload;
        if (current.snapshot) {
          const previous = current.snapshot.promptSession;
          // An expired lease stays visible (the partner can continue it); the server settings carry over, absolute times come from the hint.
          const promptSession = payload.status === 'released' ? null : {
            sessionId: String(payload.sessionId ?? previous?.sessionId ?? ''),
            ownerUserId: String(payload.ownerUserId ?? previous?.ownerUserId ?? ''),
            expiresAt: String(payload.expiresAt ?? previous?.expiresAt ?? ''),
            status: payload.status === 'expired' ? 'expired' as const : 'occupied' as const,
            idleSeconds: previous?.idleSeconds, warnSeconds: previous?.warnSeconds,
          };
          setState({ ...current, snapshot: { ...current.snapshot, promptSession } });
        }
        if (sessionTimer.current) clearTimeout(sessionTimer.current);
        sessionTimer.current = setTimeout(() => { void refresh(true); }, 300);
      } else void refresh(true);
    }, (status) => {
      const isJoined = status === 'SUBSCRIBED';
      joinedRef.current = isJoined;
      setJoined(isJoined);
      if (isJoined && rejoin) void refresh();
      if (isJoined) rejoin = true;
    });
    const foregroundSub = AppState.addEventListener('change', (next) => {
      const active = next === 'active';
      setForeground(active);
      if (active) void refresh();
    });
    return () => { unsubscribe(); foregroundSub.remove(); joinedRef.current = false; pendingRef.current = null; if (sessionTimer.current) clearTimeout(sessionTimer.current); };
  }, [spaceId, realtime, refresh]);
  useEffect(() => {
    if (!foreground || (joined && !state.offline)) return;
    const timer = setInterval(() => { void refresh(); }, state.offline ? OFFLINE_RETRY_MS : SAFETY_POLL_MS);
    return () => clearInterval(timer);
  }, [state.offline, joined, foreground, refresh]);
  // A newer request id makes any answer still on its way for the dropped space stale.
  const reset = useCallback(() => { requestRef.current++; pendingRef.current = null; setState(initialState); }, []);
  const seedCached = useCallback((snapshot: Snapshot, savedAt: string) => setState({ status: 'ready', snapshot, offline: false, cached: true, lastSyncedAt: savedAt }), []);
  const markOffline = useCallback(() => setState((current) => ({ ...current, offline: true })), []);
  return { state, refresh, reset, seedCached, markOffline };
}
