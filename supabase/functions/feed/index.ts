import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { AppError, toResponse } from '../_shared/errors.ts';
import { createHandler, defaultDeps, json, route, uuidParam, type Deps } from '../_shared/http.ts';
import { stripJpegMetadata } from '../_shared/image.ts';
import { serviceClient } from '../_shared/db.ts';
import { feedThumbPath, HOME_COVER_BUCKET } from '../_shared/spaceStorage.ts';
import { pageLimit, pageOf, parseCursor } from './page.ts';

// shortcut: feed photos share the home-cover bucket under <spaceId>/feed/, so the existing space purge and account deletion remove them; give the feed its own bucket when its limits or lifecycle differ.
const BUCKET = HOME_COVER_BUCKET;
// The app uploads each photo straight to Storage with a signed upload URL; the base64 body is the older app's single-photo path.
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_PHOTOS = 10;
const TAGS_MAX = 10;
const TAG = /^[\p{L}\p{N}_]{1,30}$/u;
const PLACE_MAX = 40;
const WEATHER = ['sunny', 'cloudy', 'rainy', 'snowy', 'windy'];
const MOODS = ['happy', 'love', 'calm', 'excited', 'tired', 'sad'];
const MAX_BODY_BYTES = Math.ceil(MAX_PHOTO_BYTES / 3) * 4 + 4096;
// The app keeps the URLs a post first came with for as long as they are valid, so its image cache hits; profile photos last as long.
const SIGNED_TTL_SECONDS = 6 * 60 * 60;
const CAPTION_MAX = 300;
const COMMENT_MAX = 200;

function date(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AppError('INVALID_REQUEST');
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value || value < '1900-01-01' || value > '2100-12-31') throw new AppError('INVALID_REQUEST');
  return value;
}

export type FeedStorage = {
  upload(path: string, bytes: Uint8Array, replace?: boolean): Promise<void>;
  download(path: string): Promise<Uint8Array>;
  /** One single-use token per path, for an upload that skips this function. */
  signedUploads(paths: string[]): Promise<{ path: string; token: string }[]>;
  /** One URL per path, in order; null for a path with no object. */
  signedUrls(paths: string[], seconds: number): Promise<(string | null)[]>;
  remove(paths: string[]): Promise<void>;
};
type Photo = { path: string; width: number; height: number };
type PostRow = { id: string; createdAt: string; path: string; width: number; height: number; photos?: Photo[] } & Record<string, unknown>;

function storageFor(client: SupabaseClient): FeedStorage {
  const bucket = client.storage.from(BUCKET);
  return {
    async upload(path, bytes, replace = false) { const { error } = await bucket.upload(path, bytes, { contentType: 'image/jpeg', upsert: replace }); if (error) throw new Error('STORAGE_ERROR'); },
    async download(path) { const { data, error } = await bucket.download(path); if (error || !data) throw new Error('STORAGE_ERROR'); return new Uint8Array(await data.arrayBuffer()); },
    signedUploads: (paths) => Promise.all(paths.map(async (path) => {
      const { data, error } = await bucket.createSignedUploadUrl(path);
      if (error || !data) throw new Error('STORAGE_ERROR');
      return { path, token: data.token };
    })),
    async signedUrls(paths, seconds) {
      if (!paths.length) return [];
      const { data, error } = await bucket.createSignedUrls(paths, seconds);
      if (error || data?.length !== paths.length) throw new Error('STORAGE_ERROR');
      return data.map((item) => item.signedUrl || null);
    },
    async remove(paths) { const { error } = await bucket.remove(paths); if (error) throw new Error('STORAGE_ERROR'); },
  };
}
/** Trims and bounds user text by characters, the same count the database checks. */
function text(value: unknown, min: number, max: number): string {
  if (typeof value !== 'string') throw new AppError('INVALID_REQUEST');
  const trimmed = value.trim();
  const length = [...trimmed].length;
  if (length < min || length > max) throw new AppError('INVALID_REQUEST');
  return trimmed;
}
/** Optional fields of a new post: tags lowercase and unique, a place name, and weather and mood from fixed sets. */
function postFields(body: Record<string, unknown>) {
  const tags = body.tags ?? [];
  if (!Array.isArray(tags) || tags.length > TAGS_MAX || !tags.every((tag) => typeof tag === 'string' && TAG.test(tag) && tag === tag.toLowerCase()) || new Set(tags).size !== tags.length) throw new AppError('INVALID_REQUEST');
  const place = body.place == null ? '' : text(body.place, 0, PLACE_MAX);
  const choice = (value: unknown, allowed: string[]) => {
    if (value == null) return null;
    if (typeof value !== 'string' || !allowed.includes(value)) throw new AppError('INVALID_REQUEST');
    return value;
  };
  return { p_tags: tags, p_place: place || null, p_weather: choice(body.weather, WEATHER), p_mood: choice(body.mood, MOODS) };
}
function photoBytes(value: unknown): Uint8Array {
  if (typeof value !== 'string' || !value) throw new AppError('COVER_INVALID_IMAGE');
  if (value.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4) throw new AppError('COVER_TOO_LARGE');
  try { return Uint8Array.from(atob(value), (char) => char.charCodeAt(0)); } catch { throw new AppError('COVER_INVALID_IMAGE'); }
}

export function feedHandler(deps: Deps, storage: FeedStorage, processImage = stripJpegMetadata) {
  /**
   * The app never sees object paths: each photo leaves with a signed URL instead, and the first one's small copy as `thumbUrl`.
   * `photoUrl` and the size stay the first photo's for older apps.
   */
  async function withUrls(rows: PostRow[]) {
    const all = rows.map((row) => [{ path: row.path, width: row.width, height: row.height }, ...(row.photos ?? [])]);
    const urls = await storage.signedUrls([...all.flat().map((photo) => photo.path), ...rows.map((row) => feedThumbPath(row.path))], SIGNED_TTL_SECONDS);
    const thumbs = urls.splice(urls.length - rows.length);
    let next = 0;
    return rows.map(({ path: _path, photos: _photos, ...post }, index) => {
      const photos = all[index]!.map(({ width, height }) => {
        const url = urls[next++];
        if (!url) throw new Error('STORAGE_ERROR');
        return { url, width, height };
      });
      // A post from before thumbnails (or whose copy never arrived) has none; its first photo stands in.
      return { ...post, photoUrl: photos[0]!.url, thumbUrl: thumbs[index] ?? photos[0]!.url, photos };
    });
  }
  /** Objects first, then the row; a failure leaves the row queued for the lifecycle sweep. Only the first photo has a small copy, but removing one that is missing does nothing. */
  async function removePhotos(postId: string) {
    try {
      await storage.remove((await deps.db.rpc<string[]>('feed_post_photo_paths', { p_id: postId })).flatMap((path) => [path, feedThumbPath(path)]));
      await deps.db.rpc('finish_feed_photo_removal', { p_id: postId });
    } catch { /* stays queued for the sweep */ }
  }
  /** Size and type only, no decoding: metadata is cut out, and an object is written back only when that changed it. */
  async function cleanPhoto(path: string) {
    let original: Uint8Array;
    try { original = await storage.download(path); } catch { throw new AppError('COVER_INVALID_IMAGE'); }
    if (original.byteLength > MAX_PHOTO_BYTES) throw new AppError('COVER_TOO_LARGE');
    let clean;
    try { clean = processImage(original); } catch { throw new AppError('COVER_INVALID_IMAGE'); }
    if (clean.bytes.byteLength !== original.byteLength) await storage.upload(path, clean.bytes, true);
    return { bytes: clean.bytes.byteLength, width: clean.width, height: clean.height };
  }
  const handler = createHandler([
    // Photo consent is per user, not per space; the database refuses a post from an uploader without it.
    route('GET', '/consent', async ({ userId }) => ({ granted: await deps.db.rpc<boolean>('has_feed_photo_consent', { actor: userId }) })),
    route('PUT', '/consent', async ({ userId, body }) => {
      await deps.db.rpc('grant_feed_photo_consent', { actor: userId, notice: text(body.notice, 1, 40) });
      return { granted: true };
    }),
    route('GET', '/spaces/:spaceId/posts', async ({ userId, params, query }) => {
      const limit = pageLimit(query.get('limit'));
      if (query.get('order') === 'date') {
        const cursor = query.get('before');
        const parts = cursor?.split('@');
        if (cursor && (parts?.length !== 2 || !parts[0] || !parts[1])) throw new AppError('INVALID_REQUEST');
        const beforeDate = parts ? date(parts[1]) : null;
        const beforeId = parts ? uuidParam(parts[0]) : null;
        const month = query.get('month');
        const monthDate = month ? date(`${month}-01`) : null;
        const rows = await deps.db.rpc<(PostRow & { postDate: string })[]>('list_feed_posts_dated', { actor: userId, target: uuidParam(params.spaceId), p_before_date: beforeDate, p_before_id: beforeId, p_month: monthDate, p_limit: limit + 1 });
        const items = rows.slice(0, limit);
        const last = items[items.length - 1];
        return { posts: await withUrls(items), next: rows.length > limit && last ? `${last.id}@${last.postDate}` : null };
      }
      const before = parseCursor(query.get('before'));
      const rows = await deps.db.rpc<PostRow[]>('list_feed_posts', { actor: userId, target: uuidParam(params.spaceId), p_before_at: before?.at ?? null, p_before_id: before?.id ?? null, p_limit: limit + 1 });
      const page = pageOf(rows, limit);
      return { posts: await withUrls(page.items), next: page.next };
    }),
    route('POST', '/spaces/:spaceId/posts', async ({ userId, params, body }) => {
      const target = uuidParam(params.spaceId);
      const p_caption = text(body.caption, 0, CAPTION_MAX);
      // A post of several photos starts here and returns an upload token per photo; `ready` finishes it once they are stored.
      if (body.image === undefined) {
        const p_count = body.photoCount;
        if (!Number.isInteger(p_count) || (p_count as number) < 1 || (p_count as number) > MAX_PHOTOS) throw new AppError('INVALID_REQUEST');
        const post = await deps.db.rpc<{ id: string; paths: string[] }>('create_feed_post_photos', { actor: userId, target, p_caption, p_date: date(body.postDate), p_count, ...postFields(body) });
        // One more token for the first photo's small copy, which the app draws itself for tiles and rows.
        try {
          const uploads = await storage.signedUploads([...post.paths, feedThumbPath(post.paths[0]!)]);
          return json({ id: post.id, bucket: BUCKET, uploads: uploads.slice(0, -1), thumb: uploads.at(-1) }, 201);
        }
        catch (error) { await removePhotos(post.id); throw error; }
      }
      const p_date = body.postDate === undefined ? null : date(body.postDate);
      const original = photoBytes(body.image);
      let processed;
      try { processed = processImage(original); } catch { throw new AppError('COVER_INVALID_IMAGE'); }
      const post = p_date === null
        ? await deps.db.rpc<{ id: string; path: string }>('create_feed_post', { actor: userId, target, p_caption })
        : await deps.db.rpc<{ id: string; path: string }>('create_feed_post_dated', { actor: userId, target, p_caption, p_date });
      try {
        await storage.upload(post.path, processed.bytes);
        const row = await deps.db.rpc<PostRow>('finish_feed_post', { actor: userId, target, p_id: post.id, p_bytes: processed.bytes.byteLength, p_width: processed.width, p_height: processed.height });
        return json((await withUrls([row]))[0], 201);
      } catch (error) {
        await removePhotos(post.id);
        throw error;
      }
    }),
    route('POST', '/spaces/:spaceId/posts/:postId/ready', async ({ userId, params }) => {
      const target = uuidParam(params.spaceId);
      const postId = uuidParam(params.postId);
      const paths = await deps.db.rpc<string[]>('pending_feed_post_photos', { actor: userId, target, p_id: postId });
      // The small copy is optional: one that is missing (an older app) or not a clean JPEG goes, and lists show the photo instead.
      const thumb = feedThumbPath(paths[0]!);
      const thumbChecked = cleanPhoto(thumb).then(() => undefined, () => storage.remove([thumb]).catch(() => undefined));
      let photos;
      // A missing, oversized or non-JPEG photo ends the post: its objects and row go, and the app starts again.
      try { photos = await Promise.all(paths.map(cleanPhoto)); } catch (error) { await thumbChecked; await removePhotos(postId); throw error; }
      await thumbChecked;
      // A failed finish leaves the post pending, hidden, for the lifecycle sweep.
      const row = await deps.db.rpc<PostRow>('finish_feed_post_photos', { actor: userId, target, p_id: postId, p_photos: photos });
      return (await withUrls([row]))[0];
    }),
    route('PATCH', '/spaces/:spaceId/posts/:postId', async ({ userId, params, body }) => {
      const row = await deps.db.rpc<PostRow>('update_feed_post_date', { actor: userId, target: uuidParam(params.spaceId), p_id: uuidParam(params.postId), p_date: date(body.postDate) });
      return (await withUrls([row]))[0];
    }),
    route('DELETE', '/spaces/:spaceId/posts/:postId', async ({ userId, params }) => {
      const postId = uuidParam(params.postId);
      await deps.db.rpc<string>('delete_feed_post', { actor: userId, target: uuidParam(params.spaceId), p_id: postId });
      await removePhotos(postId);
      return new Response(null, { status: 204 });
    }),
    route('PUT', '/spaces/:spaceId/posts/:postId/like', ({ userId, params }) =>
      deps.db.rpc('set_feed_like', { actor: userId, target: uuidParam(params.spaceId), p_post: uuidParam(params.postId), p_liked: true })),
    route('DELETE', '/spaces/:spaceId/posts/:postId/like', ({ userId, params }) =>
      deps.db.rpc('set_feed_like', { actor: userId, target: uuidParam(params.spaceId), p_post: uuidParam(params.postId), p_liked: false })),
    route('GET', '/spaces/:spaceId/posts/:postId/comments', async ({ userId, params }) =>
      ({ comments: await deps.db.rpc('list_feed_comments', { actor: userId, target: uuidParam(params.spaceId), p_post: uuidParam(params.postId) }) })),
    route('POST', '/spaces/:spaceId/posts/:postId/comments', async ({ userId, params, body }) =>
      json(await deps.db.rpc('create_feed_comment', { actor: userId, target: uuidParam(params.spaceId), p_post: uuidParam(params.postId), p_body: text(body.body, 1, COMMENT_MAX) }), 201)),
    route('DELETE', '/spaces/:spaceId/posts/:postId/comments/:commentId', async ({ userId, params }) => {
      await deps.db.rpc('delete_feed_comment', { actor: userId, target: uuidParam(params.spaceId), p_post: uuidParam(params.postId), p_id: uuidParam(params.commentId) });
      return new Response(null, { status: 204 });
    }),
  ], deps);
  // createHandler reads the whole body, so an oversized upload is refused by its declared length first.
  return (request: Request): Promise<Response> => Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES ? Promise.resolve(toResponse(new AppError('COVER_TOO_LARGE'))) : handler(request);
}
if (import.meta.main) Deno.serve(feedHandler(defaultDeps(), storageFor(serviceClient())));
