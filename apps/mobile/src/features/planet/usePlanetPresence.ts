import { useEffect, useRef, useState } from 'react';
import type { createSupabase } from '../../lib/supabase';
import { isSurfaceVector, reducePresence, type PartnerPresence, type PresenceState } from './playContract';

/** Presence is ephemeral; the server remains authoritative for ownership and interactions. */
export function usePlanetPresence(client: ReturnType<typeof createSupabase>, spaceId: string, userId: string | null, local: Omit<PartnerPresence, 'userId' | 'updatedAt'>) {
  const latest = useRef(local); latest.current = local;
  const [partners, setPartners] = useState<PresenceState>({});
  useEffect(() => {
    if (!userId) { setPartners({}); return; }
    let connected = false; let sent = '';
    const channel = client.channel(`planet:${spaceId}`, { config: { private: true, presence: { key: userId } } });
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<PartnerPresence>();
      const values = Object.entries(state).flatMap(([key, records]) => key === userId ? [] : records.slice(-1).filter((value) => value.userId === key));
      const valid = values.filter((value) => typeof value.userId === 'string' && value.userId !== userId && Array.isArray(value.position) && isSurfaceVector(value.position) && Number.isFinite(value.facing) && Array.isArray(value.orientation) && value.orientation.length === 4 && value.orientation.every(Number.isFinite) && Number.isFinite(value.updatedAt) && ['idle', 'walk', 'carry', 'sit', 'happy'].includes(value.action));
      setPartners((previous) => {
        let next = previous;
        const present = new Set(valid.map((value) => value.userId));
        for (const id of Object.keys(next)) if (!present.has(id)) next = reducePresence(next, { type: 'leave', userId: id });
        for (const value of valid) next = reducePresence(next, { type: 'update', value });
        return next;
      });
    });
    channel.subscribe((status) => {
      connected = status === 'SUBSCRIBED'; sent = '';
      if (!connected) setPartners({});
    });
    // Presence state persists on the server, so only changes are sent, at most every 150 ms.
    const timer = setInterval(() => {
      const payload = JSON.stringify(latest.current);
      if (connected && payload !== sent) { sent = payload; void channel.track({ ...latest.current, userId, updatedAt: Date.now() }); }
    }, 150);
    return () => { clearInterval(timer); setPartners({}); void client.removeChannel(channel); };
  }, [client, spaceId, userId]);
  return Object.values(partners);
}
