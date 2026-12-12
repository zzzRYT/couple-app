import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { createSupabase } from '../../lib/supabase';
import type { RealtimePort } from '../../lib/realtime';
import { readPlayCache, writePlayCache } from './playCache';
import { planetPlayApi, type Reservation, type SharedPlanetItem, type SharedPlanetPlot, type PlanetTrace } from './playApi';
import type { SurfaceVector } from './playContract';

export type HeldItem = { item: SharedPlanetItem; reservation: Reservation };

/** A reservation never changes an item's confirmed location; only the server commit does. */
export function usePlanetPlay(client: ReturnType<typeof createSupabase>, realtime: RealtimePort, spaceId: string) {
  const api = useMemo(() => planetPlayApi(client, spaceId), [client, spaceId]);
  const [items, setItems] = useState<SharedPlanetItem[]>([]);
  const [maxLevel, setMaxLevel] = useState(1);
  const [traces, setTraces] = useState<PlanetTrace[]>([]);
  const [plots, setPlots] = useState<SharedPlanetPlot[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [online, setOnline] = useState(false);
  const [error, setError] = useState('');
  const [held, setHeld] = useState<HeldItem | null>(null);
  const current = useRef<HeldItem | null>(null); current.current = held;
  const sequence = useRef(0); const taking = useRef(false);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const data = await api.load();
      const [surfacePlots, history, level] = await Promise.all([api.plots(), api.traces(), api.level()]);
      if (request === sequence.current) { setItems(data); setPlots(surfacePlots); setTraces(history); setMaxLevel(level); setLoaded(true); setOnline(true); void writePlayCache(spaceId, { items: data, plots: surfacePlots, traces: history, maxLevel: level }).catch(() => undefined); }
    } catch {
      const cached = await readPlayCache(spaceId);
      if (request === sequence.current) { setOnline(false); setError('planet.playOffline'); if (cached) { setItems(cached.items); setPlots(cached.plots); setTraces(cached.traces); setMaxLevel(cached.maxLevel); setLoaded(true); } }
    }
  }, [api, spaceId]);
  useEffect(() => {
    void refresh();
    const unsubscribe = realtime.subscribe(spaceId, (event) => { if (event.event === 'planet') void refresh(); }, (status) => { if (status === 'SUBSCRIBED') void refresh(); });
    return () => { sequence.current += 1; unsubscribe(); const reservation = current.current; if (reservation) void api.release(reservation.item, reservation.reservation).catch(() => undefined); };
  }, [api, realtime, refresh, spaceId]);
  useEffect(() => {
    if (!held) return;
    const timer = setInterval(() => {
      void api.renew(held.item, held.reservation).catch(() => {
        // A renewal that fails after this reservation was committed or cancelled is stale.
        if (current.current !== held) return;
        setHeld(null); setError('planet.playExpired'); void refresh();
      });
    }, 30000);
    return () => clearInterval(timer);
  }, [api, held, refresh]);
  const take = async (item: SharedPlanetItem) => {
    if (!online || current.current || taking.current) return false;
    taking.current = true;
    try {
      const reservation = await api.reserve(item);
      const next = { item, reservation }; current.current = next; setHeld(next); setError(''); await refresh(); return true;
    } catch { setError('planet.playConflict'); await refresh(); return false; }
    finally { taking.current = false; }
  };
  const cancel = async () => {
    const value = current.current;
    if (!value) return;
    current.current = null; setHeld(null);
    try { await api.release(value.item, value.reservation); } catch { /* The reservation expires without changing the confirmed item. */ }
    await refresh();
  };
  const commit = async (position: SurfaceVector | null, yaw: number) => {
    const value = current.current;
    if (!online || !value) return false;
    try {
      await api.commit(value.item, value.reservation, position, yaw);
      current.current = null; setHeld(null); setError(''); await refresh(); return true;
    } catch (cause) {
      const message = typeof cause === 'object' && cause && 'message' in cause ? String(cause.message) : '';
      setError(message.includes('OVERLAP') ? 'planet.playOverlap' : message.includes('CAPACITY') ? 'planet.playCapacity' : 'planet.playConflict');
      await refresh(); return false;
    }
  };
  const interact = async (item: SharedPlanetItem, action: string) => {
    if (!online) return null;
    try { const result = await api.interact(item, action); setError(''); await refresh(); return result; }
    catch { setError('planet.playConflict'); await refresh(); return null; }
  };
  const createTestSample = async (requestId: string) => {
    if (!online) return null;
    try {
      const id = await api.createTestSample(requestId);
      await refresh();
      return { id, asset_id: 'sample-tree', position: null, yaw: 0, version: 1, reserved_by: null, reserved_until: null, enabled: false } as SharedPlanetItem;
    } catch { setError('planet.playConflict'); return null; }
  };
  const testLevel = async () => {
    if (!online) return false;
    try { await api.testLevel(); await refresh(); return true; } catch { setError('planet.playConflict'); return false; }
  };
  return { items, plots, traces, maxLevel, loaded, online, error, held, refresh, take, cancel, commit, interact, createTestSample, testLevel, leaveSeat: api.leaveSeat };
}
