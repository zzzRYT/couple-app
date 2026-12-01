import { assertEquals, assertThrows } from 'jsr:@std/assert@1.0.14';
import { AppError } from '../../_shared/errors.ts';
import type { Deps } from '../../_shared/http.ts';
import type { IdempotencyStore } from '../../_shared/idempotency.ts';
import { feedHandler } from '../index.ts';
import { pageLimit, pageOf, parseCursor } from '../page.ts';

const space = '10000000-0000-4000-8000-000000000081';
const user = '00000000-0000-4000-8000-000000000081';
const postId = '20000000-0000-4000-8000-000000000081';
const path = `${space}/feed/${postId}.jpg`;
const row = (id: string, createdAt: string) => ({ id, createdAt, postDate: '2026-11-29', path: `${space}/feed/${id}.jpg`, caption: '', likeCount: 0 });

function setup(fail: { upload?: boolean; finish?: boolean; remove?: boolean; consent?: boolean } = {}, rows = [row(postId, '2026-11-29T00:00:00+00:00')]) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const stored = new Map<string, unknown>();
  const idempotency: IdempotencyStore = { async get(key) { return stored.get(key); }, async put(key, value) { stored.set(key, value); } };
  const deps: Deps = {
    db: { async rpc<T>(name: string, args: Record<string, unknown>) {
      calls.push({ name, args });
      if (name === 'has_feed_photo_consent') return !fail.consent as T;
      // The database trigger raises this for an uploader without consent.
      if ((name === 'create_feed_post_dated' || name === 'create_feed_post') && fail.consent) throw new AppError('CONSENT_REQUIRED');
      if (name === 'create_feed_post_dated' || name === 'create_feed_post') return { id: postId, path } as T;
      if (name === 'finish_feed_post') { if (fail.finish) throw new Error('DB_ERROR'); return rows[0] as T; }
      if (name === 'list_feed_posts' || name === 'list_feed_posts_dated') return rows as T;
      if (name === 'delete_feed_post') return path as T;
      if (name === 'create_feed_comment') return { id: postId, body: args.p_body } as T;
      if (name === 'set_feed_like') return { likeCount: 1, likedByMe: args.p_liked } as T;
      return undefined as T;
    } },
    verifier: { async getUser() { return { user: { id: user }, error: null }; } },
    idempotency,
  };
  const uploads: string[] = [];
  const removals: string[][] = [];
  const storage = {
    async upload(target: string) { if (fail.upload) throw new Error('STORAGE_ERROR'); uploads.push(target); },
    async signedUrls(paths: string[]) { return paths.map((item) => `https://storage.example/${item}?token=short`); },
    async remove(paths: string[]) { if (fail.remove) throw new Error('STORAGE_ERROR'); removals.push(paths); },
  };
  const handler = feedHandler(deps, storage, async (bytes) => ({ bytes, width: 1080, height: 1350 }));
  return { handler, calls, uploads, removals, names: () => calls.map((call) => call.name) };
}
function request(suffix: string, method = 'GET', body?: unknown) {
  return new Request(`https://app.example/spaces/${space}/posts${suffix}`, { method, headers: { Authorization: 'Bearer token', 'Idempotency-Key': crypto.randomUUID() }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
const image = btoa('jpeg bytes');

Deno.test('V0-F20-AC-02 a post creates its row, stores the re-encoded photo, then becomes ready with a signed URL and no path', async () => {
  const { handler, calls, uploads, names } = setup();
  const response = await handler(request('', 'POST', { caption: '  바다  ', image, postDate: '2026-11-29' }));
  assertEquals(response.status, 201);
  const post = await response.json();
  assertEquals(post.photoUrl, `https://storage.example/${path}?token=short`);
  assertEquals('path' in post, false);
  assertEquals(names(), ['create_feed_post_dated', 'finish_feed_post']);
  assertEquals(calls[0]!.args.p_caption, '바다');
  assertEquals({ bytes: calls[1]!.args.p_bytes, width: calls[1]!.args.p_width, height: calls[1]!.args.p_height }, { bytes: 10, width: 1080, height: 1350 });
  assertEquals(uploads, [path]);
});

Deno.test('V0-F20-AC-08 a failed upload or a failed finish removes the object and the pending row, so no object is left without a row', async () => {
  const upload = setup({ upload: true });
  assertEquals((await upload.handler(request('', 'POST', { caption: '', image, postDate: '2026-11-29' }))).status, 503);
  assertEquals(upload.names(), ['create_feed_post_dated', 'finish_feed_photo_removal']);
  const finish = setup({ finish: true });
  assertEquals((await finish.handler(request('', 'POST', { caption: '', image, postDate: '2026-11-29' }))).status, 503);
  assertEquals(finish.removals, [[path]]);
  assertEquals(finish.names(), ['create_feed_post_dated', 'finish_feed_post', 'finish_feed_photo_removal']);
});

Deno.test('V0-F20-AC-09 a bad photo or caption is refused before any row or object exists', async () => {
  const { handler, calls, uploads } = setup();
  const codes = [];
  for (const body of [{ caption: '', image: '' }, { caption: '', image: '***' }, { caption: '', image: 'A'.repeat(2 * 1024 * 1024 * 4 / 3 + 8) }, { caption: 'a'.repeat(301), image }, { image }]) {
    codes.push((await (await handler(request('', 'POST', { postDate: '2026-11-29', ...body }))).json()).error.code);
  }
  assertEquals(codes, ['COVER_INVALID_IMAGE', 'COVER_INVALID_IMAGE', 'COVER_TOO_LARGE', 'INVALID_REQUEST', 'INVALID_REQUEST']);
  const declared = await handler(new Request(`https://app.example/spaces/${space}/posts`, { method: 'POST', headers: { Authorization: 'Bearer token', 'Content-Length': String(4 * 1024 * 1024) }, body: '{}' }));
  assertEquals((await declared.json()).error.code, 'COVER_TOO_LARGE');
  assertEquals([calls, uploads], [[], []]);
});

Deno.test('V0-F20-AC-08 deleting a post hides it first, then removes the object, then the row; a storage failure leaves it queued', async () => {
  const ok = setup();
  assertEquals((await ok.handler(request(`/${postId}`, 'DELETE'))).status, 204);
  assertEquals(ok.removals, [[path]]);
  assertEquals(ok.names(), ['delete_feed_post', 'finish_feed_photo_removal']);
  const failing = setup({ remove: true });
  assertEquals((await failing.handler(request(`/${postId}`, 'DELETE'))).status, 204);
  assertEquals(failing.names(), ['delete_feed_post']);
});

Deno.test('V0-F20-AC-04 the feed asks for one more row than the page and returns a cursor only when more exist', async () => {
  const rows = Array.from({ length: 11 }, (_, index) => row(`20000000-0000-4000-8000-0000000000${String(index).padStart(2, '0')}`, `2026-11-29T00:00:${String(59 - index).padStart(2, '0')}+00:00`));
  const { handler, calls } = setup({}, rows);
  const first = await (await handler(request('?limit=10'))).json();
  assertEquals(first.posts.length, 10);
  assertEquals(first.next, `${rows[9]!.id}@${rows[9]!.createdAt}`);
  assertEquals(calls[0]!.args, { actor: user, target: space, p_before_at: null, p_before_id: null, p_limit: 11 });
  await handler(request(`?before=${encodeURIComponent(first.next)}`));
  assertEquals(calls[1]!.args, { actor: user, target: space, p_before_at: rows[9]!.createdAt, p_before_id: rows[9]!.id, p_limit: 11 });
  assertEquals((await handler(request('?before=nonsense'))).status, 400);
});

Deno.test('V0-F20-AC-04 page math: limit bounds, cursor parsing, and the end of the feed', () => {
  assertEquals([pageLimit(null), pageLimit('3'), pageLimit('500')], [10, 3, 50]);
  for (const bad of ['0', '-1', '1.5', 'x']) assertThrows(() => pageLimit(bad));
  assertEquals(parseCursor(null), null);
  assertEquals(parseCursor(`${postId}@2026-11-29T00:00:00.123456+00:00`), { id: postId, at: '2026-11-29T00:00:00.123456+00:00' });
  for (const bad of ['', postId, `${postId}@yesterday`, `not-a-uuid@2026-11-29T00:00:00Z`]) assertThrows(() => parseCursor(bad));
  // The app builds this cursor itself to read back from a moment: a month's end for the calendar, or one post's time.
  assertEquals(parseCursor('ffffffff-ffff-4fff-bfff-ffffffffffff@2026-12-02T00:00:00.000Z'), { id: 'ffffffff-ffff-4fff-bfff-ffffffffffff', at: '2026-12-02T00:00:00.000Z' });
  const rows = [row('a', '3'), row('b', '2'), row('c', '1')];
  assertEquals(pageOf(rows, 2), { items: rows.slice(0, 2), next: 'b@2' });
  assertEquals(pageOf(rows, 3).next, null);
  // A page shorter than the limit still ends only because no extra row came back.
  assertEquals(pageOf(rows.slice(0, 1), 3), { items: rows.slice(0, 1), next: null });
  assertEquals(pageOf([], 3), { items: [], next: null });
});

Deno.test('V0-F20-AC-06 V0-F20-AC-07 like, unlike and comments pass the actor and trimmed text to their functions', async () => {
  const { handler, calls } = setup();
  await handler(request(`/${postId}/like`, 'PUT'));
  await handler(request(`/${postId}/like`, 'DELETE'));
  assertEquals((await handler(request(`/${postId}/comments`, 'POST', { body: '  예쁘다  ' }))).status, 201);
  assertEquals((await handler(request(`/${postId}/comments`, 'POST', { body: '   ' }))).status, 400);
  assertEquals((await handler(request(`/${postId}/comments/${postId}`, 'DELETE'))).status, 204);
  assertEquals(calls.map((call) => [call.name, call.args.p_liked ?? call.args.p_body ?? call.args.p_id]), [['set_feed_like', true], ['set_feed_like', false], ['create_feed_comment', '예쁘다'], ['delete_feed_comment', postId]]);
});

Deno.test('dated posts validate dates and page by date and id', async () => {
  const rows = [row(postId, '2026-11-29T00:00:00Z'), row('20000000-0000-4000-8000-000000000082', '2026-11-28T00:00:00Z')];
  const { handler, calls } = setup({}, rows);
  assertEquals((await handler(request('', 'POST', { caption: '', image, postDate: '2026-02-30' }))).status, 400);
  const page = await (await handler(request('?order=date&limit=1&month=2026-11'))).json();
  assertEquals(page.next, `${postId}@2026-11-29`);
  assertEquals(calls[0]!.args.p_month, '2026-11-01');
  assertEquals((await handler(request('?order=date&before=invalid'))).status, 400);
  assertEquals((await handler(request(`/${postId}`, 'PATCH', { postDate: 'invalid' }))).status, 400);
});

Deno.test('older clients without a date use the space-local creation date', async () => {
  const { handler, names } = setup();
  assertEquals((await handler(request('', 'POST', { caption: '', image }))).status, 201);
  assertEquals(names(), ['create_feed_post', 'finish_feed_post']);
});

Deno.test('V0-F20-AC-13 photo consent is read and recorded per user, and an upload without it is refused before any object is stored', async () => {
  const consent = (method = 'GET', body?: unknown) => new Request('https://app.example/consent', { method, headers: { Authorization: 'Bearer token', 'Idempotency-Key': crypto.randomUUID() }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const without = setup({ consent: true });
  assertEquals(await (await without.handler(consent())).json(), { granted: false });
  const refused = await without.handler(request('', 'POST', { caption: '', image, postDate: '2026-11-29' }));
  assertEquals(refused.status, 403);
  assertEquals((await refused.json()).error.code, 'CONSENT_REQUIRED');
  assertEquals(without.uploads, []);
  const agreed = setup();
  assertEquals(await (await agreed.handler(consent('PUT', { notice: 'feed-photo-v1' }))).json(), { granted: true });
  assertEquals(agreed.calls.at(-1), { name: 'grant_feed_photo_consent', args: { actor: user, notice: 'feed-photo-v1' } });
  assertEquals((await agreed.handler(consent('PUT', {}))).status, 400);
  assertEquals(await (await agreed.handler(consent())).json(), { granted: true });
});
