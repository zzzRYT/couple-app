import * as FileSystem from 'expo-file-system/legacy';

type Urls = { photoUrl: string; thumbUrl?: string; photos?: { url: string }[] };
type Kept = { photoUrl: string; thumbUrl?: string; photos?: string[]; until: number };
/** A URL handed out again must still have this long to live, so a photo never starts loading just before it expires. */
const MARGIN_MS = 60_000;
const file = () => `${FileSystem.documentDirectory}feed-photo-urls.json`;
const kept = new Map<string, Kept>();
let loaded: Promise<void> | null = null;

/** When a signed URL stops working: an R2 presigned URL's date plus its lifetime, or a Storage URL's token; null when the URL carries neither. */
export function signedUntil(url: string): number | null {
  try {
    // React Native's URL has no searchParams.
    const [, y, mo, d, h, mi, s] = /[?&]X-Amz-Date=(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/.exec(url) ?? [];
    const expires = Number(/[?&]X-Amz-Expires=(\d+)/.exec(url)?.[1]);
    if (y && expires) return Date.UTC(+y, +mo! - 1, +d!, +h!, +mi!, +s!) + expires * 1000;
    const payload = /[?&]token=([^&#]+)/.exec(url)?.[1]?.split('.')[1];
    if (!payload) return null;
    const { exp } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=')));
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch { return null; }
}

/**
 * The server signs feed photo URLs afresh on every request, so the same photo would come back under a new URL each
 * time and the image cache would miss. A post keeps the first URL it was given, on this device across launches, for as
 * long as that URL stays valid.
 */
export async function reusePhotoUrls<T extends Urls & { id: string }>(posts: T[], now = Date.now()): Promise<T[]> {
  loaded ??= FileSystem.readAsStringAsync(file()).then((text) => { for (const [id, entry] of Object.entries(JSON.parse(text) as Record<string, Kept>)) kept.set(id, entry); }, () => undefined);
  await loaded;
  let changed = false;
  const result = posts.map((post) => {
    const before = kept.get(post.id);
    // A post's photos never change; one kept before several-photo posts has no list and is replaced.
    if (before && before.until - MARGIN_MS > now && before.photos?.length === post.photos?.length) {
      return { ...post, photoUrl: before.photoUrl, thumbUrl: before.thumbUrl, ...(post.photos && { photos: post.photos.map((photo, index) => ({ ...photo, url: before.photos![index]! })) }) };
    }
    const urls = [post.photoUrl, ...(post.thumbUrl ? [post.thumbUrl] : []), ...(post.photos ?? []).map((photo) => photo.url)];
    const until = Math.min(...urls.map((url) => signedUntil(url) ?? 0));
    if (until - MARGIN_MS > now) { kept.set(post.id, { photoUrl: post.photoUrl, thumbUrl: post.thumbUrl, photos: post.photos?.map((photo) => photo.url), until }); changed = true; }
    return post;
  });
  if (changed) {
    for (const [id, entry] of kept) if (entry.until <= now) kept.delete(id);
    void FileSystem.writeAsStringAsync(file(), JSON.stringify(Object.fromEntries(kept))).catch(() => undefined);
  }
  return result;
}

/** Forgets every kept URL, on this device too, so the next account starts without the last one's photo links. */
export async function clearPhotoUrls() {
  kept.clear();
  loaded = Promise.resolve();
  await FileSystem.deleteAsync(file(), { idempotent: true });
}
