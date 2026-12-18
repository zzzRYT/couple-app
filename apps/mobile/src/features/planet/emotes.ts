// Board C14 (expressions, gestures) and C15 (fixed phrases, pixel emoji, reactions). Phrase and emoji ids are their index here and in planet_note.
export const PHRASES = ['goodMorning', 'goodNight', 'headingOut', 'imBack', 'missYou', 'loveYou', 'thanks', 'sorry', 'cheerUp', 'watered', 'harvested', 'plantTogether'] as const;
export const EMOJI = ['heart', 'flower', 'gift', 'star', 'fire', 'note', 'sun', 'cloud', 'moon', 'potato', 'sprout', 'drop'] as const;
export const EXPRESSIONS = ['basic', 'joy', 'wink', 'love', 'sparkle', 'wow', 'curious', 'shy', 'proud', 'sad', 'pout', 'sleepy', 'angry'] as const;
export type Expression = (typeof EXPRESSIONS)[number];
export type Mark = 'hearts' | 'sparkle' | 'bang' | 'question' | 'drop' | 'zz' | 'anger';
/** The head mark each expression carries beside the head (C14: one mark, top right, outside the body). */
export const MARKS: Partial<Record<Expression, Mark>> = { love: 'hearts', sparkle: 'sparkle', wow: 'bang', curious: 'question', proud: 'sparkle', sad: 'drop', sleepy: 'zz', angry: 'anger' };

// Three keys per gesture from C14: horizontal and vertical scale, lift in 2D pixels of a 410 px tall body, tilt in degrees (clockwise on screen).
type Key = { sx?: number; sy?: number; lift?: number; rot?: number };
export const GESTURES = {
  hello: { expression: 'joy', keys: [{ rot: -5 }, { sx: 0.97, sy: 1.04, lift: 6 }, { rot: 5 }] },
  hop: { expression: 'joy', keys: [{ sx: 1.08, sy: 0.9 }, { sx: 0.95, sy: 1.06, lift: 34 }, { sx: 1.04, sy: 0.96 }] },
  nod: { expression: 'basic', keys: [{}, { sx: 1.06, sy: 0.9, rot: 3 }, {}] },
  tilt: { expression: 'curious', keys: [{}, { rot: -9 }, { rot: -11 }] },
  flinch: { expression: 'wow', keys: [{}, { sx: 0.94, sy: 1.08, lift: 14 }, { sx: 1.03, sy: 0.97 }] },
  sway: { expression: 'joy', keys: [{ rot: -6 }, {}, { rot: 6 }] },
  pop: { expression: 'love', keys: [{ sx: 0.97, sy: 0.97 }, { sx: 1.06, sy: 1.06, lift: 10 }, {}] },
  wiggle: { expression: 'shy', keys: [{ rot: -4 }, { rot: 4 }, { rot: -2 }] },
  droop: { expression: 'sad', keys: [{}, { sx: 1.05, sy: 0.93 }, { sx: 1.07, sy: 0.9, rot: 2 }] },
  fume: { expression: 'angry', keys: [{ rot: -3, sx: 1.05, sy: 0.94 }, { sx: 0.97, sy: 1.05, lift: 8 }, { rot: 3, sx: 1.05, sy: 0.94 }] },
} as const satisfies Record<string, { expression: Expression; keys: readonly [Key, Key, Key] }>;
export type Gesture = keyof typeof GESTURES;
export const GESTURE_IDS = Object.keys(GESTURES) as Gesture[];

// C15 reaction tables. Poses the 3D rig has no clip for use the nearest gesture: waving is hello, watering a nod, harvesting a hop, holding the heart a pop.
type Reaction = { expression: Expression; gesture: Gesture };
const PHRASE_REACTIONS: readonly Reaction[] = [
  { expression: 'basic', gesture: 'hello' }, { expression: 'sleepy', gesture: 'nod' }, { expression: 'wink', gesture: 'hello' }, { expression: 'joy', gesture: 'hop' },
  { expression: 'shy', gesture: 'wiggle' }, { expression: 'love', gesture: 'pop' }, { expression: 'proud', gesture: 'nod' }, { expression: 'sad', gesture: 'nod' },
  { expression: 'sparkle', gesture: 'hop' }, { expression: 'proud', gesture: 'nod' }, { expression: 'joy', gesture: 'hop' }, { expression: 'curious', gesture: 'tilt' },
];
const EMOJI_REACTIONS: readonly Reaction[] = [
  { expression: 'love', gesture: 'pop' }, { expression: 'shy', gesture: 'wiggle' }, { expression: 'wow', gesture: 'flinch' }, { expression: 'sparkle', gesture: 'hop' },
  { expression: 'proud', gesture: 'hop' }, { expression: 'joy', gesture: 'sway' }, { expression: 'basic', gesture: 'hello' }, { expression: 'sad', gesture: 'droop' },
  { expression: 'sleepy', gesture: 'nod' }, { expression: 'proud', gesture: 'hop' }, { expression: 'sparkle', gesture: 'tilt' }, { expression: 'basic', gesture: 'nod' },
];
/** A phrase decides the reaction; an emoji sent alone decides it otherwise. */
export function reactionTo(phrase: number | null, emoji: number | null): Reaction {
  return (phrase !== null ? PHRASE_REACTIONS[phrase] : emoji !== null ? EMOJI_REACTIONS[emoji] : undefined) ?? { expression: 'basic', gesture: 'nod' };
}

/** How long Aroomi shows a reaction before going back to its usual look (C15: two to three seconds). */
export const EMOTE_MS = 2600;
const CYCLE_MS = 800; const CYCLES = 2;
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Rest, the three keys, rest again, twice; then the rest pose. Lift is in body heights. */
export function gestureFrame(gesture: Gesture, ms: number): { sx: number; sy: number; lift: number; rot: number } {
  const rest = { sx: 1, sy: 1, lift: 0, rot: 0 };
  if (!(ms > 0) || ms >= CYCLE_MS * CYCLES) return rest;
  const poses = [rest, ...GESTURES[gesture].keys.map((key: Key) => ({ ...rest, ...key })), rest];
  const at = (ms % CYCLE_MS) / CYCLE_MS * (poses.length - 1); const index = Math.min(poses.length - 2, Math.floor(at)); const t = smooth(at - index);
  const a = poses[index]!; const b = poses[index + 1]!;
  return { sx: a.sx + (b.sx - a.sx) * t, sy: a.sy + (b.sy - a.sy) * t, lift: (a.lift + (b.lift - a.lift) * t) / 410, rot: a.rot + (b.rot - a.rot) * t };
}

/** Whether the planet (a sphere of this radius at the origin) hides a point from the eye: the segment between them enters the sphere. */
export function behindPlanet(eye: readonly number[], point: readonly number[], radius: number): boolean {
  const d = point.map((value, i) => value - eye[i]!); const a = d.reduce((sum, v) => sum + v * v, 0);
  const b = 2 * d.reduce((sum, v, i) => sum + v * eye[i]!, 0); const c = eye.reduce((sum, v) => sum + v * v, 0) - radius * radius;
  const disc = b * b - 4 * a * c; if (disc < 0 || a === 0) return false;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t > 0 && t < 1;
}

/** A cosmetic emote shared through presence. `id` only tells a new emote from a repeated one; receivers time it with their own clock. */
export type LiveEmote = { id: number; gesture: Gesture; expression: Expression; phrase: number | null; emoji: number | null };
const choice = (value: unknown) => value === null || (Number.isInteger(value) && (value as number) >= 0 && (value as number) < 12);
/** Presence metadata comes from the other device, so it is checked before Aroomi acts on it. */
export function parseEmote(value: unknown): LiveEmote | null {
  if (!value || typeof value !== 'object') return null;
  const emote = value as Record<string, unknown>;
  if (!Number.isFinite(emote.id) || typeof emote.gesture !== 'string' || !(emote.gesture in GESTURES) || !EXPRESSIONS.includes(emote.expression as Expression) || !choice(emote.phrase) || !choice(emote.emoji)) return null;
  return { id: emote.id as number, gesture: emote.gesture as Gesture, expression: emote.expression as Expression, phrase: emote.phrase as number | null, emoji: emote.emoji as number | null };
}

/** One row of planet_note: each person keeps one note for the other; a new one replaces it. */
export type PlanetNote = { author: string; phrase: number | null; emoji: number | null; created_at: string; seen_at: string | null; reply: number | null; replied_at: string | null; reply_seen_at: string | null };
/** A note needs a phrase, an emoji or both, each from the fixed sets. */
export const validNote = (phrase: number | null, emoji: number | null) => choice(phrase) && choice(emoji) && (phrase !== null || emoji !== null);
export function notesOf(rows: readonly PlanetNote[], me: string) {
  return { mine: rows.find((row) => row.author === me) ?? null, theirs: rows.find((row) => row.author !== me) ?? null };
}
/** What Aroomi delivers when this person opens the planet: the partner's unseen note first, then an unseen reply to their own note. */
export function pendingDelivery(rows: readonly PlanetNote[], me: string): { kind: 'note'; note: PlanetNote } | { kind: 'reply'; note: PlanetNote } | null {
  const { mine, theirs } = notesOf(rows, me);
  if (theirs && !theirs.seen_at) return { kind: 'note', note: theirs };
  if (mine && mine.reply !== null && !mine.reply_seen_at) return { kind: 'reply', note: mine };
  return null;
}
export function noteStatus(note: PlanetNote | null): 'waiting' | 'seen' | 'replied' | null {
  if (!note) return null;
  return note.reply !== null ? 'replied' : note.seen_at ? 'seen' : 'waiting';
}
/** The answer is one emoji, once, after the note was delivered. */
export const canReply = (note: PlanetNote | null) => !!note && !!note.seen_at && note.reply === null;
/** "Just now", minutes, hours or days since a note was left. */
export function ageOf(createdAt: string, now: number): { key: string; n: number } {
  const minutes = Math.max(0, Math.floor((now - Date.parse(createdAt)) / 60000));
  if (minutes < 1) return { key: 'planet.noteJustNow', n: 0 };
  if (minutes < 60) return { key: 'planet.noteMinutes', n: minutes };
  if (minutes < 1440) return { key: 'planet.noteHours', n: Math.floor(minutes / 60) };
  return { key: 'planet.noteDays', n: Math.floor(minutes / 1440) };
}
