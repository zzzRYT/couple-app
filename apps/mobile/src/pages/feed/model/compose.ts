import type { FeedMood, FeedPost, FeedPostFields, FeedWeather } from '../../../shared/api/client';
import type { AnalyticsEvents } from '../../../shared/lib/analytics';
import { clampAspect, length, CAPTION_MAX, UPLOAD_WIDTH } from '../../../entities/post';

export const MAX_PHOTOS = 10;
export const TAGS_MAX = 10;
export const PLACE_MAX = 40;
export const WEATHERS: readonly FeedWeather[] = ['sunny', 'cloudy', 'rainy', 'snowy', 'windy'];
export const MOODS: readonly FeedMood[] = ['happy', 'love', 'calm', 'excited', 'tired', 'sad'];
/** The fixed icon set: a glyph per choice, named by its `feed.weather.*` or `feed.mood.*` key. */
export const CHOICE_ICON: Record<FeedWeather | FeedMood, string> = {
  sunny: '☀️', cloudy: '☁️', rainy: '🌧️', snowy: '❄️', windy: '💨',
  happy: '😊', love: '🥰', calm: '😌', excited: '🤩', tired: '😪', sad: '😢',
};
/** Catalog art the composer offers as stickers. */
export const STICKERS = ['mascot_wave_main', 'mascot_cheer', 'obj_party_balloon', 'obj_party_cake', 'obj_keep_gift', 'obj_keep_letter', 'obj_plant_flowerpot', 'obj_shape_sparkle', 'obj_sky_star', 'obj_sky_moon', 'obj_sky_cloud', 'obj_keep_mug'] as const;
export type StickerId = typeof STICKERS[number];
/** One ratio for the whole post, like the feed shows it: square, 4:5, or the first photo's own shape within the feed's bounds. */
export type Ratio = 'square' | 'portrait' | 'original';
export const RATIOS: readonly Ratio[] = ['square', 'portrait', 'original'];

/** Positions are the center as a fraction of the cropped frame, so the same overlay lands in the same place at any size. */
export type Overlay = { id: string; x: number; y: number; scale: number } & ({ kind: 'sticker'; sticker: StickerId } | { kind: 'text'; text: string });
/** `offset` picks which part of a photo the crop keeps along the side that is cut, 0 to 1 (0.5 is the middle). */
export type DraftPhoto = { id: string; uri: string; width: number; height: number; takenDate: string | null; offset: { x: number; y: number }; overlays: Overlay[] };
export type Draft = {
  step: 'photos' | 'write'; photos: DraftPhoto[]; selected: string | null; overlay: string | null; ratio: Ratio;
  caption: string; tagText: string; place: string; weather: FeedWeather | null; mood: FeedMood | null; date: string;
};
export type DraftAction =
  | { type: 'added'; photos: DraftPhoto[] } | { type: 'removed'; id: string } | { type: 'moved'; id: string; by: -1 | 1 } | { type: 'selected'; id: string }
  | { type: 'ratio'; ratio: Ratio } | { type: 'panned'; dx: number; dy: number }
  | { type: 'overlayAdded'; overlay: Overlay } | { type: 'overlaySelected'; id: string | null } | { type: 'overlayMoved'; dx: number; dy: number } | { type: 'overlayScaled'; by: number } | { type: 'overlayRemoved' }
  | { type: 'step'; step: Draft['step'] } | { type: 'field'; field: 'caption' | 'tagText' | 'place' | 'date'; value: string }
  | { type: 'weather'; value: FeedWeather | null } | { type: 'mood'; value: FeedMood | null };

export const newDraft = (date: string): Draft => ({ step: 'photos', photos: [], selected: null, overlay: null, ratio: 'portrait', caption: '', tagText: '', place: '', weather: null, mood: null, date });
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const MIN_SCALE = 0.4;
export const MAX_SCALE = 3;

function editSelected(draft: Draft, change: (photo: DraftPhoto) => DraftPhoto): Draft {
  return { ...draft, photos: draft.photos.map((photo) => photo.id === draft.selected ? change(photo) : photo) };
}
const editOverlay = (draft: Draft, change: (overlay: Overlay) => Overlay | null) => editSelected(draft, (photo) => ({ ...photo, overlays: photo.overlays.flatMap((overlay) => overlay.id === draft.overlay ? (change(overlay) ?? []) : [overlay]) }));

export function draftReducer(draft: Draft, action: DraftAction): Draft {
  switch (action.type) {
    case 'added': {
      const photos = [...draft.photos, ...action.photos].slice(0, MAX_PHOTOS);
      // The first photo's taking day becomes the post date, as with a single photo.
      const date = draft.photos.length === 0 ? action.photos[0]?.takenDate ?? draft.date : draft.date;
      return { ...draft, photos, date, selected: draft.selected ?? photos[0]?.id ?? null, overlay: null };
    }
    case 'removed': {
      const index = draft.photos.findIndex((photo) => photo.id === action.id);
      const photos = draft.photos.filter((photo) => photo.id !== action.id);
      const selected = draft.selected === action.id ? photos[Math.min(index, photos.length - 1)]?.id ?? null : draft.selected;
      return { ...draft, photos, selected, overlay: null, step: photos.length ? draft.step : 'photos' };
    }
    case 'moved': {
      const from = draft.photos.findIndex((photo) => photo.id === action.id), to = from + action.by;
      if (from < 0 || to < 0 || to >= draft.photos.length) return draft;
      const photos = [...draft.photos];
      [photos[from], photos[to]] = [photos[to]!, photos[from]!];
      return { ...draft, photos };
    }
    case 'selected': return { ...draft, selected: action.id, overlay: null };
    case 'ratio': return { ...draft, ratio: action.ratio };
    // dx and dy are fractions of the photo's whole width and height that slid under the frame.
    case 'panned': return editSelected(draft, (photo) => {
      const crop = cropRect(photo, aspectOf(draft));
      const free = { x: photo.width - crop.width, y: photo.height - crop.height };
      return { ...photo, offset: { x: free.x > 0 ? clamp(photo.offset.x - action.dx * photo.width / free.x, 0, 1) : 0.5, y: free.y > 0 ? clamp(photo.offset.y - action.dy * photo.height / free.y, 0, 1) : 0.5 } };
    });
    case 'overlayAdded': return { ...editSelected(draft, (photo) => ({ ...photo, overlays: [...photo.overlays, action.overlay] })), overlay: action.overlay.id };
    case 'overlaySelected': return { ...draft, overlay: action.id };
    case 'overlayMoved': return editOverlay(draft, (overlay) => ({ ...overlay, x: clamp(overlay.x + action.dx, 0, 1), y: clamp(overlay.y + action.dy, 0, 1) }));
    case 'overlayScaled': return editOverlay(draft, (overlay) => ({ ...overlay, scale: clamp(overlay.scale * action.by, MIN_SCALE, MAX_SCALE) }));
    case 'overlayRemoved': return { ...editOverlay(draft, () => null), overlay: null };
    case 'step': return { ...draft, step: action.step, overlay: null };
    case 'field': return { ...draft, [action.field]: action.value };
    case 'weather': return { ...draft, weather: action.value };
    case 'mood': return { ...draft, mood: action.value };
  }
}

/** Width over height of every photo in the post. */
export function aspectOf(draft: Pick<Draft, 'ratio' | 'photos'>): number {
  const first = draft.photos[0];
  return draft.ratio === 'square' ? 1 : draft.ratio === 'portrait' ? 4 / 5 : first ? clampAspect(first.width, first.height) : 1;
}
export type Rect = { x: number; y: number; width: number; height: number };
/** The part of the photo, in its own pixels, that the post keeps at `aspect`. */
export function cropRect(photo: Pick<DraftPhoto, 'width' | 'height' | 'offset'>, aspect: number): Rect {
  const width = Math.min(photo.width, Math.round(photo.height * aspect)), height = Math.min(photo.height, Math.round(photo.width / aspect));
  return { x: Math.round((photo.width - width) * photo.offset.x), y: Math.round((photo.height - height) * photo.offset.y), width, height };
}
/** Date tiles are square and at most 146pt (three across on a Pro Max): a copy 440px on its short side stays sharp there at 3x. */
const THUMB_SIDE = 440;
/** The small copy's width: its short side is THUMB_SIDE, never more than the upload. */
export const thumbWidth = (aspect: number) => Math.min(UPLOAD_WIDTH, Math.round(THUMB_SIDE * Math.max(1, aspect)));
/** The uploaded size: the crop shrunk to `maxWidth`, never enlarged. */
export function outputSize(crop: Rect, maxWidth = UPLOAD_WIDTH): { width: number; height: number } {
  const width = Math.min(maxWidth, crop.width);
  return { width, height: Math.round(width * crop.height / crop.width) };
}
/** A sticker's side and a text's font size grow with the frame, so the preview and the upload agree. */
export const stickerSide = (frame: number, scale: number) => frame * 0.28 * scale;
export const textSize = (frame: number, scale: number) => frame * 0.075 * scale;
/** The box an overlay covers, in frame pixels, for picking it with a finger; text is measured roughly. */
export function overlayBox(overlay: Overlay, frame: { width: number; height: number }): Rect {
  const cx = overlay.x * frame.width, cy = overlay.y * frame.height;
  if (overlay.kind === 'sticker') { const side = stickerSide(frame.width, overlay.scale); return { x: cx - side / 2, y: cy - side / 2, width: side, height: side }; }
  const size = textSize(frame.width, overlay.scale);
  const width = Math.min(frame.width * 0.9, [...overlay.text].length * size * 0.9), height = size * 1.4 * Math.max(1, overlay.text.split('\n').length);
  return { x: cx - width / 2, y: cy - height / 2, width, height };
}
/** The topmost overlay under a point, or null. */
export function overlayAt(overlays: readonly Overlay[], frame: { width: number; height: number }, x: number, y: number): Overlay | null {
  for (let index = overlays.length - 1; index >= 0; index--) {
    const box = overlayBox(overlays[index]!, frame);
    if (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) return overlays[index]!;
  }
  return null;
}

const HASHTAG = /#([\p{L}\p{N}_]+)/gu;
const TAG = /^[\p{L}\p{N}_]{1,30}$/u;
/** Tags from `#words` in the caption and the tag field, lowercase, each once, in the order typed, up to ten; the server stores them for search. */
export function tagsOf(caption: string, tagText: string): string[] {
  const words = [...[...caption.matchAll(HASHTAG)].map((match) => match[1]!), ...tagText.split(/[\s,]+/).map((word) => word.replace(/^#+/, ''))];
  return [...new Set(words.map((word) => word.toLowerCase()).filter((word) => TAG.test(word)))].slice(0, TAGS_MAX);
}
/** Places used before in this space, newest first, each once. */
export function recentPlaces(posts: readonly FeedPost[], limit = 5): string[] {
  const sorted = [...posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return [...new Set(sorted.flatMap((post) => post.place ? [post.place] : []))].slice(0, limit);
}
export function validDate(date: string): boolean {
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date && date >= '1900-01-01' && date <= '2100-12-31';
}
/** What the write step can send: at least one photo, a caption and place within bounds, and a real date. */
export function canSend(draft: Draft): boolean {
  return draft.photos.length > 0 && length(draft.caption) <= CAPTION_MAX && length(draft.place) <= PLACE_MAX && validDate(draft.date);
}
export function fieldsOf(draft: Draft): FeedPostFields {
  return { caption: draft.caption.trim(), postDate: draft.date, tags: tagsOf(draft.caption, draft.tagText), place: draft.place.trim() || null, weather: draft.weather, mood: draft.mood };
}
/** post_created: how a post was made, never what it says. */
export function postStats(draft: Draft): AnalyticsEvents['post_created'] {
  const { caption, tags, place, weather, mood } = fieldsOf(draft);
  return { photo_count: draft.photos.length, has_caption: caption ? 'yes' : 'no', decorated: tags.length || place || weather || mood ? 'yes' : 'no' };
}
