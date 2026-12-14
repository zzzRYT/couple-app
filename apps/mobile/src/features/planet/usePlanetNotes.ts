import { useCallback, useEffect, useRef, useState } from 'react';
import type { createSupabase } from '../../lib/supabase';
import type { PlanetNote } from './emotes';

type Client = ReturnType<typeof createSupabase>;

/** The two notes of this couple. Writes go through the planet_note functions; a failed call leaves the last confirmed rows. */
export function usePlanetNotes(client: Client, spaceId: string, userId: string | null) {
  const [notes, setNotes] = useState<PlanetNote[]>([]); const [loaded, setLoaded] = useState(false);
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const { data, error } = await client.from('planet_note').select('author,phrase,emoji,created_at,seen_at,reply,replied_at,reply_seen_at').eq('space_id', spaceId);
      if (error) throw error;
      if (request === sequence.current) { setNotes(data as PlanetNote[]); setLoaded(true); }
    } catch { /* Offline: notes stay as last loaded and nothing is delivered. */ }
  }, [client, spaceId]);
  useEffect(() => { if (userId) void refresh(); return () => { sequence.current += 1; }; }, [refresh, userId]);
  const call = async (name: string, params: Record<string, unknown>) => {
    try { const { error } = await client.rpc(name, { target: spaceId, ...params }); if (error) throw error; await refresh(); return true; } catch { return false; }
  };
  return {
    notes, loaded, refresh,
    leave: (phrase: number | null, emoji: number | null) => call('planet_note_leave', { new_phrase: phrase, new_emoji: emoji }),
    // Marks only the shown version: the partner's note by its creation time, or the answer to one's own note by its answer time.
    seen: (kind: 'note' | 'reply', note: PlanetNote) => call('planet_note_seen', { kind, note_author: note.author, version: kind === 'note' ? note.created_at : note.replied_at }),
    reply: (note: PlanetNote, emoji: number) => call('planet_note_reply', { note_created: note.created_at, new_reply: emoji }),
  };
}
