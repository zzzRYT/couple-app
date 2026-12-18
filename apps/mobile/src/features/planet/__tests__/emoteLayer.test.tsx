import { act, renderHook } from '@testing-library/react-native';
import { usePlanetEmotes } from '../EmoteLayer';
import { EMOTE_MS, type LiveEmote, type PlanetNote } from '../emotes';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

// A small stand-in for planet_note_seen: it marks only the named version, as the SQL function does.
function client(rows: PlanetNote[]) {
  const rpc = jest.fn<Promise<{ error: null }>, [string, Record<string, unknown>]>(async (name, params) => {
    if (name === 'planet_note_seen') for (const row of rows) {
      if (row.author !== params.note_author) continue;
      if (params.kind === 'note' && row.created_at === params.version) row.seen_at ??= 'seen';
      if (params.kind === 'reply' && row.replied_at === params.version) row.reply_seen_at ??= 'seen';
    }
    return { error: null };
  });
  return { rpc, from: () => ({ select: () => ({ eq: async () => ({ data: rows.map((row) => ({ ...row })), error: null }) }) }) };
}
const partnerNote: PlanetNote = { author: 'two', phrase: 4, emoji: 0, created_at: '2026-12-14T00:00:00Z', seen_at: null, reply: null, replied_at: null, reply_seen_at: null };

it('delivers the partner note once Aroomi is drawn, marks it seen, and does not broadcast the delivery', async () => {
  jest.useFakeTimers();
  const api = client([{ ...partnerNote }]); const share = jest.fn();
  const hook = await renderHook(() => usePlanetEmotes(api as never, 'space', 'one', true, undefined, share));
  await act(async () => {});
  expect(hook.result.current.mine.emote).toBeNull();
  await act(async () => { hook.result.current.mine.anchor(100, 200, true); });
  expect(hook.result.current.mine.emote).toMatchObject({ expression: 'shy', gesture: 'wiggle', phrase: 4, emoji: 0 });
  expect(hook.result.current.bubbles.me).toMatchObject({ phrase: 4, emoji: 0, dot: 'partner' });
  expect(share).not.toHaveBeenCalled();
  await act(async () => { jest.advanceTimersByTime(EMOTE_MS); });
  expect(api.rpc).toHaveBeenCalledWith('planet_note_seen', { target: 'space', kind: 'note', note_author: 'two', version: '2026-12-14T00:00:00Z' });
  await hook.unmount(); jest.useRealTimers();
});

it('delivers a partner note and an unseen answer waiting together one after the other, marking each version on its own', async () => {
  jest.useFakeTimers();
  const answered: PlanetNote = { author: 'one', phrase: 0, emoji: null, created_at: '2026-12-13T00:00:00Z', seen_at: 'x', reply: 3, replied_at: '2026-12-13T05:00:00Z', reply_seen_at: null };
  const api = client([{ ...partnerNote }, answered]);
  const hook = await renderHook(() => usePlanetEmotes(api as never, 'space', 'one', true, undefined, jest.fn()));
  await act(async () => {});
  await act(async () => { hook.result.current.mine.anchor(100, 200, true); });
  expect(hook.result.current.bubbles.me).toMatchObject({ phrase: 4, emoji: 0 });
  await act(async () => { jest.advanceTimersByTime(EMOTE_MS); });
  expect(api.rpc).toHaveBeenLastCalledWith('planet_note_seen', { target: 'space', kind: 'note', note_author: 'two', version: '2026-12-14T00:00:00Z' });
  expect(answered.reply_seen_at).toBeNull();
  // The answer was not shown yet, so it comes next instead of being marked with the note.
  expect(hook.result.current.bubbles.me).toMatchObject({ phrase: null, emoji: 3 });
  await act(async () => { jest.advanceTimersByTime(EMOTE_MS); });
  expect(api.rpc).toHaveBeenLastCalledWith('planet_note_seen', { target: 'space', kind: 'reply', note_author: 'one', version: '2026-12-13T05:00:00Z' });
  expect(answered.reply_seen_at).toBe('seen');
  await hook.unmount(); jest.useRealTimers();
});

it('leaves a note, shares the reaction through presence, then withdraws it', async () => {
  jest.useFakeTimers();
  const api = client([]); let shared: LiveEmote | null = null;
  const share = jest.fn((next: LiveEmote | null | ((current: LiveEmote | null) => LiveEmote | null)) => { shared = typeof next === 'function' ? next(shared) : next; });
  const hook = await renderHook(() => usePlanetEmotes(api as never, 'space', 'one', true, undefined, share));
  await act(async () => { expect(await hook.result.current.leave(null, null)).toBe(false); });
  expect(api.rpc).not.toHaveBeenCalled();
  await act(async () => { expect(await hook.result.current.leave(5, null)).toBe(true); });
  expect(api.rpc).toHaveBeenCalledWith('planet_note_leave', { target: 'space', new_phrase: 5, new_emoji: null });
  expect(shared).toMatchObject({ expression: 'love', gesture: 'pop', phrase: 5 });
  await act(async () => { jest.advanceTimersByTime(EMOTE_MS); });
  expect(shared).toBeNull();
  await hook.unmount(); jest.useRealTimers();
});

it('reads notes again when the planet tab shows, so a note left meanwhile is delivered', async () => {
  jest.useFakeTimers();
  const rows: PlanetNote[] = []; const api = client(rows);
  const hook = await renderHook(({ active }: { active: boolean }) => usePlanetEmotes(api as never, 'space', 'one', active, undefined, jest.fn()), { initialProps: { active: false } });
  await act(async () => {});
  rows.push({ ...partnerNote });
  await hook.rerender({ active: true });
  await act(async () => { hook.result.current.mine.anchor(100, 200, true); });
  expect(hook.result.current.bubbles.me).toMatchObject({ phrase: 4, emoji: 0 });
  await hook.unmount(); jest.useRealTimers();
});

const presence = { userId: 'two', position: [0, 1, 0] as const, facing: 0, orientation: [0, 0, 0, 1] as const, action: 'idle' as const, carriedItemId: null, updatedAt: 1, emote: { id: 7, gesture: 'hello' as const, expression: 'joy' as const, phrase: 0, emoji: null } };

it('does not count live words as delivered while the planet tab is hidden', async () => {
  jest.useFakeTimers();
  const api = client([]);
  const hook = await renderHook(() => usePlanetEmotes(api as never, 'space', 'one', false, presence, jest.fn()));
  await act(async () => { jest.advanceTimersByTime(EMOTE_MS); });
  expect(hook.result.current.bubbles.partner).toBeNull();
  expect(api.rpc).not.toHaveBeenCalled();
  await hook.unmount(); jest.useRealTimers();
});

it('shows a partner\'s live words over the partner and marks that note seen without showing it twice', async () => {
  jest.useFakeTimers();
  const live: PlanetNote = { ...partnerNote, phrase: 0, emoji: null, created_at: '2026-12-14T09:00:00Z' };
  const api = client([live]);
  const hook = await renderHook(() => usePlanetEmotes(api as never, 'space', 'one', true, presence, jest.fn()));
  await act(async () => {});
  expect(hook.result.current.partner.emote).toMatchObject({ id: 7, gesture: 'hello' });
  expect(hook.result.current.bubbles.partner).toMatchObject({ phrase: 0, dot: 'partner' });
  await act(async () => { hook.result.current.mine.anchor(100, 200, true); });
  expect(hook.result.current.bubbles.me).toBeNull();
  expect(api.rpc).toHaveBeenCalledWith('planet_note_seen', { target: 'space', kind: 'note', note_author: 'two', version: '2026-12-14T09:00:00Z' });
  await hook.unmount(); jest.useRealTimers();
});
