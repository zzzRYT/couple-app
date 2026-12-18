import { ageOf, behindPlanet, canReply, EMOJI, EXPRESSIONS, gestureFrame, GESTURE_IDS, GESTURES, noteStatus, notesOf, parseEmote, pendingDelivery, PHRASES, reactionTo, validNote, type PlanetNote } from '../emotes';
import { emojiRuns } from '../pixelEmoji';

const note = (author: string, change: Partial<PlanetNote> = {}): PlanetNote => ({ author, phrase: 4, emoji: 0, created_at: '2026-12-14T00:00:00Z', seen_at: null, reply: null, replied_at: null, reply_seen_at: null, ...change });

it('offers the twelve fixed phrases, twelve pixel emoji and thirteen expressions of boards C14 and C15', () => {
  expect(PHRASES).toHaveLength(12); expect(EMOJI).toHaveLength(12); expect(EXPRESSIONS).toHaveLength(13);
  expect(EXPRESSIONS).toContain('angry'); expect(GESTURE_IDS).toEqual(expect.arrayContaining(['hello', 'fume']));
});

it('accepts a note with a phrase, an emoji or both from the fixed sets, and nothing typed', () => {
  expect(validNote(4, null)).toBe(true); expect(validNote(null, 0)).toBe(true); expect(validNote(11, 11)).toBe(true);
  expect(validNote(null, null)).toBe(false); expect(validNote(12, null)).toBe(false); expect(validNote(-1, 0)).toBe(false); expect(validNote(1.5, null)).toBe(false);
});

it('reacts to a phrase first and to an emoji sent alone, as the C15 tables say', () => {
  expect(reactionTo(5, 7)).toEqual({ expression: 'love', gesture: 'pop' });
  expect(reactionTo(null, 7)).toEqual({ expression: 'sad', gesture: 'droop' });
  expect(reactionTo(null, 8)).toEqual({ expression: 'sleepy', gesture: 'nod' });
  expect(reactionTo(null, null)).toEqual({ expression: 'basic', gesture: 'nod' });
});

it('delivers the partner note first, then the answer to one\'s own note, each once', () => {
  expect(pendingDelivery([note('two')], 'one')).toEqual({ kind: 'note', note: note('two') });
  expect(pendingDelivery([note('two', { seen_at: 'x' })], 'one')).toBeNull();
  const answered = note('one', { seen_at: 'x', reply: 0, replied_at: 'y' });
  expect(pendingDelivery([answered, note('two')], 'one')?.kind).toBe('note');
  expect(pendingDelivery([answered], 'one')).toEqual({ kind: 'reply', note: answered });
  expect(pendingDelivery([{ ...answered, reply_seen_at: 'z' }], 'one')).toBeNull();
  expect(pendingDelivery([note('one')], 'one')).toBeNull();
});

it('tracks one note per person and allows one emoji answer after delivery', () => {
  expect(notesOf([note('one'), note('two')], 'one').theirs?.author).toBe('two');
  expect(noteStatus(null)).toBeNull(); expect(noteStatus(note('one'))).toBe('waiting');
  expect(noteStatus(note('one', { seen_at: 'x' }))).toBe('seen'); expect(noteStatus(note('one', { seen_at: 'x', reply: 3, replied_at: 'y' }))).toBe('replied');
  expect(canReply(note('two'))).toBe(false); expect(canReply(note('two', { seen_at: 'x' }))).toBe(true);
  expect(canReply(note('two', { seen_at: 'x', reply: 0, replied_at: 'y' }))).toBe(false);
});

it('only trusts a presence emote made of known parts', () => {
  const emote = { id: 1, gesture: 'hello', expression: 'joy', phrase: 0, emoji: null };
  expect(parseEmote(emote)).toEqual(emote);
  expect(parseEmote({ ...emote, gesture: 'dance' })).toBeNull();
  expect(parseEmote({ ...emote, expression: 'cry' })).toBeNull();
  expect(parseEmote({ ...emote, phrase: 'hi' })).toBeNull();
  expect(parseEmote({ ...emote, emoji: 12 })).toBeNull();
  expect(parseEmote({ ...emote, id: 'x' })).toBeNull();
  expect(parseEmote(null)).toBeNull();
});

it('plays each gesture through its three C14 keys and returns to rest', () => {
  for (const gesture of GESTURE_IDS) {
    expect(gestureFrame(gesture, 0)).toEqual({ sx: 1, sy: 1, lift: 0, rot: 0 });
    expect(gestureFrame(gesture, 1600)).toEqual({ sx: 1, sy: 1, lift: 0, rot: 0 });
  }
  // A cycle is 800 ms: rest, key 1, key 2, key 3, rest at 200 ms steps.
  expect(gestureFrame('hop', 400)).toEqual({ sx: 0.95, sy: 1.06, lift: 34 / 410, rot: 0 });
  expect(gestureFrame('tilt', 600).rot).toBe(-11);
  expect(GESTURES.fume.expression).toBe('angry');
});

it('hides a bubble only when the planet stands between the camera and Aroomi', () => {
  expect(behindPlanet([0, 0, 10], [0, 1.2, 0], 1)).toBe(false);
  expect(behindPlanet([0, 0, 10], [0, 0, 1.2], 1)).toBe(false);
  expect(behindPlanet([0, 0, 10], [0, 0, -1.2], 1)).toBe(true);
  expect(behindPlanet([0, 0, 10], [0.2, -0.3, -1.1], 1)).toBe(true);
});

it('labels a note by how long ago it was left', () => {
  const at = Date.parse('2026-12-14T00:00:00Z');
  expect(ageOf('2026-12-14T00:00:00Z', at + 30_000)).toEqual({ key: 'planet.noteJustNow', n: 0 });
  expect(ageOf('2026-12-14T00:00:00Z', at + 5 * 60_000)).toEqual({ key: 'planet.noteMinutes', n: 5 });
  expect(ageOf('2026-12-14T00:00:00Z', at + 9 * 3_600_000)).toEqual({ key: 'planet.noteHours', n: 9 });
  expect(ageOf('2026-12-14T00:00:00Z', at + 50 * 3_600_000)).toEqual({ key: 'planet.noteDays', n: 2 });
});

it('draws each pixel emoji from its 16x16 grid with the outline color', () => {
  for (let emoji = 0; emoji < 12; emoji += 1) {
    const runs = emojiRuns(emoji);
    expect(runs.length).toBeGreaterThan(10);
    expect(runs.every((run) => run.x >= 0 && run.x + run.width <= 16 && run.y >= 0 && run.y < 16)).toBe(true);
    expect(runs.some((run) => run.color === '#4A3426')).toBe(true);
  }
  expect(emojiRuns(12)).toEqual([]);
});
