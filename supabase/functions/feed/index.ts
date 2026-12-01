import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { AppError, toResponse } from '../_shared/errors.ts';
import { createHandler, defaultDeps, json, route, uuidParam, type Deps } from '../_shared/http.ts';
import { reencodeFeedPhoto } from '../_shared/image.ts';
import { serviceClient } from '../_shared/db.ts';
import { HOME_COVER_BUCKET } from '../_shared/spaceStorage.ts';
import { pageLimit, pageOf, parseCursor } from './page.ts';

// shortcut: feed photos share the home-cover bucket under <spaceId>/feed/, so the existing space purge and account deletion remove them; give the feed its own bucket when its limits or lifecycle differ.
const BUCKET = HOME_COVER_BUCKET;
// shortcut: the photo travels as base64 in the JSON body, which fits a 1080px JPEG; switch to a signed upload URL before video or larger originals.
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_BODY_BYTES = Math.ceil(MAX_PHOTO_BYTES / 3) * 4 + 4096;
const SIGNED_TTL_SECONDS = 5 * 60;
const CAPTION_MAX = 300;
const COMMENT_MAX = 200;

function date(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AppError('INVALID_REQUEST');
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value || value < '1900-01-01' || value > '2100-12-31') throw new AppError('INVALID_REQUEST');
  return value;
}

export type FeedStorage = {
  upload(path: string, bytes: Uint8Array): Promise<void>;
  signedUrls(paths: string[], seconds: number): Promise<string[]>;
  remove(paths: string[]): Promise<void>;
};
type PostRow = { id: string; createdAt: string; path: string } & Record<string, unknown>;

function storageFor(client: SupabaseClient): FeedStorage {
  const bucket = client.storage.from(BUCKET);
  return {
    async upload(path, bytes) { const { error } = await bucket.upload(path, bytes, { contentType: 'image/jpeg', upsert: false }); if (error) throw new Error('STORAGE_ERROR'); },
    async signedUrls(paths, seconds) {
      if (!paths.length) return [];
      const { data, error } = await bucket.createSignedUrls(paths, seconds);
      const urls = (data ?? []).flatMap((item) => item.signedUrl ? [item.signedUrl] : []);
      if (error || urls.length !== paths.length) throw new Error('STORAGE_ERROR');
      return urls;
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
function photoBytes(value: unknown): Uint8Array {
  if (typeof value !== 'string' || !value) throw new AppError('COVER_INVALID_IMAGE');
  if (value.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4) throw new AppError('COVER_TOO_LARGE');
  try { return Uint8Array.from(atob(value), (char) => char.charCodeAt(0)); } catch { throw new AppError('COVER_INVALID_IMAGE'); }
}

export function feedHandler(deps: Deps, storage: FeedStorage, processImage = reencodeFeedPhoto) {
  /** The app never sees object paths: each post leaves with a short-lived signed URL instead. */
  async function withUrls(rows: PostRow[]) {
    const urls = await storage.signedUrls(rows.map((row) => row.path), SIGNED_TTL_SECONDS);
    return rows.map(({ path: _path, ...post }, index) => ({ ...post, photoUrl: urls[index] }));
  }
  /** Object first, then the row; a failure leaves the row queued for the lifecycle sweep. */
  async function removePhoto(postId: string, path: string) {
    try {
      await storage.remove([path]);
      await deps.db.rpc('finish_feed_photo_removal', { p_id: postId });
    } catch { /* stays queued for the sweep */ }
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
      const p_date = body.postDate === undefined ? null : date(body.postDate);
      const original = photoBytes(body.image);
      let processed;
      try { processed = await processImage(original); } catch { throw new AppError('COVER_INVALID_IMAGE'); }
      const post = p_date === null
        ? await deps.db.rpc<{ id: string; path: string }>('create_feed_post', { actor: userId, target, p_caption })
        : await deps.db.rpc<{ id: string; path: string }>('create_feed_post_dated', { actor: userId, target, p_caption, p_date });
      try {
        await storage.upload(post.path, processed.bytes);
        const row = await deps.db.rpc<PostRow>('finish_feed_post', { actor: userId, target, p_id: post.id, p_bytes: processed.bytes.byteLength, p_width: processed.width, p_height: processed.height });
        return json((await withUrls([row]))[0], 201);
      } catch (error) {
        await removePhoto(post.id, post.path);
        throw error;
      }
    }),
    route('PATCH', '/spaces/:spaceId/posts/:postId', async ({ userId, params, body }) => {
      const row = await deps.db.rpc<PostRow>('update_feed_post_date', { actor: userId, target: uuidParam(params.spaceId), p_id: uuidParam(params.postId), p_date: date(body.postDate) });
      return (await withUrls([row]))[0];
    }),
    route('DELETE', '/spaces/:spaceId/posts/:postId', async ({ userId, params }) => {
      const postId = uuidParam(params.postId);
      const path = await deps.db.rpc<string>('delete_feed_post', { actor: userId, target: uuidParam(params.spaceId), p_id: postId });
      await removePhoto(postId, path);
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
