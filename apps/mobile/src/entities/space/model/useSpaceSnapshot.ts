import { useCallback, useEffect, useRef, useState } from 'react';
import type { MySpace, Snapshot } from '../../../shared/api/client';
import { isNetworkError, type RealtimePort } from '../../../shared/api/realtime';
import { useSnapshotSync } from './useSnapshotSync';
import { cachedSnapshot, readV0Cache } from './v0Cache';
type Entry = 'loading' | 'active' | 'ended' | 'none' | 'error' | 'offlineEmpty';
type Deps = { client: { mySpace(): Promise<MySpace>; snapshot(spaceId: string): Promise<Snapshot> }; realtime: RealtimePort; userId?: string | null };
/**
 * Chooses the space to open (active → ended notice → create/join) and keeps its snapshot fresh.
 * Cache first: a cold server takes seconds to answer, so the snapshot saved on this device opens the space at once while
 * the lookup and the snapshot run behind it; an answer that disagrees (another space, or none) replaces it.
 */
export function useSpaceSnapshot({ client, realtime, userId }: Deps) {
  const [entry, setEntry] = useState<Entry>('loading');
  const [ended, setEnded] = useState<MySpace['ended']>(null);
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const clientRef = useRef(client);
  clientRef.current = client;
  const syncRef = useRef<Pick<ReturnType<typeof useSnapshotSync>, 'seedCached' | 'markOffline' | 'reset'> | null>(null);
  // The user whose saved snapshot was already tried this session, and the space it opened until the server answers.
  const cacheRef = useRef<{ userId: string; spaceId: string | null } | null>(null);
  const pendingRef = useRef<{ of: () => Promise<void>; run: Promise<void> } | null>(null);
  const lookUp = useCallback(async () => {
    // Signed out there is no space to ask for; a failed call would leave 'error' to flash once the next sign-in lands.
    if (!userId) return;
    const lookup = clientRef.current.mySpace();
    // Offline it can fail while the saved snapshot is still being read; the failure is handled below, not reported as unhandled.
    lookup.catch(() => undefined);
    if (cacheRef.current?.userId !== userId) {
      const tried: { userId: string; spaceId: string | null } = { userId, spaceId: null };
      cacheRef.current = tried;
      const cache = await readV0Cache(userId);
      if (cache && cacheRef.current === tried) { tried.spaceId = cache.spaceId; syncRef.current?.seedCached(cachedSnapshot(cache), cache.savedAt); setSpaceId(cache.spaceId); setEntry('active'); }
    }
    try {
      const mine = await lookup;
      const next = mine.active?.spaceId ?? null;
      const seeded = cacheRef.current?.userId === userId ? cacheRef.current.spaceId : null;
      // The saved snapshot of another space (or of none) must not stay on screen once the server has answered.
      if (seeded !== null && seeded !== next) syncRef.current?.reset();
      if (cacheRef.current?.userId === userId) cacheRef.current.spaceId = null;
      setEnded(mine.ended);
      setSpaceId(next);
      setEntry(next ? 'active' : mine.ended ? 'ended' : 'none');
    } catch (error) {
      if (isNetworkError(error)) {
        if (cacheRef.current?.userId === userId && cacheRef.current.spaceId) syncRef.current?.markOffline();
        else setEntry((current) => current === 'active' ? current : 'offlineEmpty');
      } else setEntry((current) => (current === 'loading' ? 'error' : current));
    }
  }, [userId]);
  /** Every caller that asks while a lookup runs shares it, so opening the app asks the server once. */
  const resolveEntry = useCallback((): Promise<void> => {
    if (pendingRef.current?.of === lookUp) return pendingRef.current.run;
    const run = lookUp().finally(() => { if (pendingRef.current?.run === run) pendingRef.current = null; });
    pendingRef.current = { of: lookUp, run };
    return run;
  }, [lookUp]);
  const fetchSnapshot = useCallback((id: string) => clientRef.current.snapshot(id), []);
  const sync = useSnapshotSync(spaceId, fetchSnapshot, realtime, () => { void resolveEntry(); }, userId);
  syncRef.current = sync;
  const { state, refresh, reset: resetSnapshot } = sync;
  useEffect(() => { void resolveEntry(); }, [resolveEntry]);
  /** Drops every cached space/room value so the next account never sees the previous one's data. */
  const reset = useCallback(() => { cacheRef.current = null; pendingRef.current = null; setEntry('loading'); setEnded(null); setSpaceId(null); resetSnapshot(); }, [resetSnapshot]);
  return { entry, ended, spaceId, state, refresh, reload: resolveEntry, reset };
}
