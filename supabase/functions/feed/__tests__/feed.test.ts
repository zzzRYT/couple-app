import { assertEquals, assertThrows } from 'jsr:@std/assert@1.0.14';
import { AppError } from '../../_shared/errors.ts';
import type { Deps } from '../../_shared/http.ts';
import type { IdempotencyStore } from '../../_shared/idempotency.ts';
import type { R2Bucket } from '../../_shared/r2.ts';
import { feedHandler, feedR2Storage } from '../index.ts';
import { pageLimit, pageOf, parseCursor } from '../page.ts';

const space = '10000000-0000-4000-8000-000000000081';
const user = '00000000-0000-4000-8000-000000000081';
const postId = '20000000-0000-4000-8000-000000000081';
const path = `${space}/feed/${postId}.jpg`;
const extra = (n: number) => `${space}/feed/${postId}-${n}.jpg`;
const thumb = (photo: string) => photo.replace(/\.jpg$/, '.thumb.jpg');
const withThumbs = (paths: string[]) => paths.flatMap((item) => [item, thumb(item)]);
const row = (id: string, createdAt: string, photos: { path: string; width: number; height: number }[] = []) => ({ id, createdAt, postDate: '2026-11-29', path: `${space}/feed/${id}.jpg`, width: 1080, height: 1350, photos, caption: '', likeCount: 0 });

function setup(fail: { upload?: boolean; finish?: boolean; remove?: boolean; consent?: boolean; pending?: boolean } = {}, rows = [row(postId, '2026-11-29T00:00:00+00:00')], objects = new Map<string, Uint8Array | null>(), process = (bytes: Uint8Array) => ({ bytes, width: 1080, height: 1350 })) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  // The database knows the photos, not their small copies.
  const photoPaths = () => [...objects.keys()].filter((item) => !item.endsWith('.thumb.jpg'));
  const stored = new Map<string, unknown>();
  const idempotency: IdempotencyStore = { async get(key) { return stored.get(key); }, async put(key, value) { stored.set(key, value); } };
  const deps: Deps = {
    db: { async rpc<T>(name: string, args: Record<string, unknown>) {
      calls.push({ name, args });
      if (name === 'has_feed_photo_consent') return !fail.consent as T;
      // The database trigger raises this for an uploader without consent.
      if ((name === 'create_feed_post_dated' || name === 'create_feed_post') && fail.consent) throw new AppError('CONSENT_REQUIRED');
      if (name === 'create_feed_post_dated' || name === 'create_feed_post') return { id: postId, path } as T;
      if (name === 'create_feed_post_photos') return { id: postId, paths: [path, ...Array.from({ length: Number(args.p_count) - 1 }, (_, index) => extra(index + 1))] } as T;
      if (name === 'pending_feed_post_photos') { if (fail.pending) throw new AppError('NOT_FOUND'); return photoPaths() as T; }
      if (name === 'feed_post_photo_paths') return (photoPaths().length ? photoPaths() : [path]) as T;
      if (name === 'finish_feed_post_photos') return rows[0] as T;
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
    async upload(target: string, bytes: Uint8Array) { if (fail.upload) throw new Error('STORAGE_ERROR'); uploads.push(target); objects.set(target, bytes); },
    async download(target: string) { const bytes = objects.get(target); if (!bytes) throw new Error('STORAGE_ERROR'); return bytes; },
    async signedUploads(paths: string[]) { return paths.map((item) => ({ path: item, token: `token-${item.slice(-6)}` })); },
    async signedUrls(paths: string[]) { return paths.map((item) => item.endsWith('.thumb.jpg') && !objects.get(item) ? null : `https://storage.example/${item}?token=short`); },
    async remove(paths: string[]) { if (fail.remove) throw new Error('STORAGE_ERROR'); removals.push(paths); },
  };
  const handler = feedHandler(deps, storage, process);
  return { handler, deps, calls, uploads, removals, objects, names: () => calls.map((call) => call.name) };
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
  assertEquals(post.photos, [{ url: post.photoUrl, width: 1080, height: 1350 }]);
  // The older app's single-photo post has no small copy, so lists show the photo.
  assertEquals(post.thumbUrl, post.photoUrl);
  assertEquals('path' in post, false);
  assertEquals(names(), ['create_feed_post_dated', 'finish_feed_post']);
  assertEquals(calls[0]!.args.p_caption, '바다');
  assertEquals({ bytes: calls[1]!.args.p_bytes, width: calls[1]!.args.p_width, height: calls[1]!.args.p_height }, { bytes: 10, width: 1080, height: 1350 });
  assertEquals(uploads, [path]);
});

Deno.test('V0-F20-AC-08 a failed upload or a failed finish removes the object and the pending row, so no object is left without a row', async () => {
  const upload = setup({ upload: true });
  assertEquals((await upload.handler(request('', 'POST', { caption: '', image, postDate: '2026-11-29' }))).status, 503);
  assertEquals(upload.names(), ['create_feed_post_dated', 'feed_post_photo_paths', 'finish_feed_photo_removal']);
  const finish = setup({ finish: true });
  assertEquals((await finish.handler(request('', 'POST', { caption: '', image, postDate: '2026-11-29' }))).status, 503);
  assertEquals(finish.removals, [withThumbs([path])]);
  assertEquals(finish.names(), ['create_feed_post_dated', 'finish_feed_post', 'feed_post_photo_paths', 'finish_feed_photo_removal']);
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
  assertEquals(ok.removals, [withThumbs([path])]);
  assertEquals(ok.names(), ['delete_feed_post', 'feed_post_photo_paths', 'finish_feed_photo_removal']);
  const failing = setup({ remove: true });
  assertEquals((await failing.handler(request(`/${postId}`, 'DELETE'))).status, 204);
  assertEquals(failing.names(), ['delete_feed_post', 'feed_post_photo_paths']);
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

const jpeg = (size = 10) => new Uint8Array(size).fill(7);
Deno.test('V0-F20-AC-14 a post of several photos returns an upload token per photo in order, then ready cleans each stored photo and finishes with every size in order', async () => {
  const objects = new Map<string, Uint8Array>();
  const { handler, calls, names } = setup({}, [row(postId, '2026-11-29T00:00:00+00:00', [{ path: extra(1), width: 1080, height: 1080 }, { path: extra(2), width: 1080, height: 1350 }])], objects);
  const started = await handler(request('', 'POST', { caption: ' 여행 #바다 ', postDate: '2026-11-29', photoCount: 3, tags: ['바다', 'trip_2026'], place: ' 제주 ', weather: 'sunny', mood: 'love' }));
  assertEquals(started.status, 201);
  assertEquals(await started.json(), { id: postId, bucket: 'home-cover', uploads: [path, extra(1), extra(2)].map((item) => ({ path: item, token: `token-${item.slice(-6)}` })), thumb: { path: thumb(path), token: `token-${thumb(path).slice(-6)}` } });
  assertEquals(calls[0]!.args, { actor: user, target: space, p_caption: '여행 #바다', p_date: '2026-11-29', p_count: 3, p_tags: ['바다', 'trip_2026'], p_place: '제주', p_weather: 'sunny', p_mood: 'love' });
  // The app's uploads land in Storage without passing through this function.
  for (const [index, item] of [path, extra(1), extra(2)].entries()) objects.set(item, jpeg(10 + index));
  objects.set(thumb(path), jpeg(3));
  const ready = await handler(request(`/${postId}/ready`, 'POST', {}));
  assertEquals(ready.status, 200);
  const post = await ready.json();
  assertEquals(post.photos.map((photo: { url: string }) => photo.url), [path, extra(1), extra(2)].map((item) => `https://storage.example/${item}?token=short`));
  assertEquals(post.photoUrl, post.photos[0].url);
  assertEquals(post.thumbUrl, `https://storage.example/${thumb(path)}?token=short`);
  assertEquals(names(), ['create_feed_post_photos', 'pending_feed_post_photos', 'finish_feed_post_photos']);
  assertEquals(calls[2]!.args.p_photos, [10, 11, 12].map((bytes) => ({ bytes, width: 1080, height: 1350 })));
});

Deno.test('V0-F20-AC-09 ready writes a photo back only when stripping its metadata changed it', async () => {
  const objects = new Map([[path, jpeg(20)], [extra(1), jpeg(10)]]);
  const strip = (bytes: Uint8Array) => ({ bytes: bytes.subarray(0, 10), width: 1080, height: 1350 });
  const { handler, uploads } = setup({}, undefined, objects, strip);
  assertEquals((await handler(request(`/${postId}/ready`, 'POST', {}))).status, 200);
  assertEquals([uploads, objects.get(path)?.byteLength], [[path], 10]);
});

Deno.test('V0-F20-AC-14 a missing, oversized or broken photo ends the post: every object and the row go, and nothing is finished', async () => {
  const cases: [Map<string, Uint8Array | null>, string, ((bytes: Uint8Array) => { bytes: Uint8Array; width: number; height: number })?][] = [
    [new Map([[path, jpeg()], [extra(1), null]]), 'COVER_INVALID_IMAGE'],
    [new Map([[path, jpeg()], [extra(1), jpeg(2 * 1024 * 1024 + 1)]]), 'COVER_TOO_LARGE'],
    [new Map([[path, jpeg()], [extra(1), jpeg()]]), 'COVER_INVALID_IMAGE', () => { throw new Error('PHOTO_INVALID_IMAGE'); }],
  ];
  for (const [objects, code, process] of cases) {
    const { handler, names, removals } = setup({}, undefined, objects, process);
    assertEquals((await (await handler(request(`/${postId}/ready`, 'POST', {}))).json()).error.code, code);
    assertEquals(names(), ['pending_feed_post_photos', 'feed_post_photo_paths', 'finish_feed_photo_removal']);
    // The missing small copy goes first, then every object of the post.
    assertEquals(removals, [[thumb(path)], withThumbs([path, extra(1)])]);
  }
});

Deno.test('V0-F20-AC-14 a small copy that is too large or not a JPEG is removed, and the post still finishes with its photo in its place', async () => {
  const brokenThumb = (input: Uint8Array) => { if (input.byteLength === 5) throw new Error('PHOTO_INVALID_IMAGE'); return { bytes: input, width: 1080, height: 1350 }; };
  for (const [small, process] of [[jpeg(2 * 1024 * 1024 + 1), undefined], [jpeg(5), brokenThumb]] as const) {
    const objects = new Map([[path, jpeg()], [thumb(path), small]]);
    const { handler, names, removals } = setup({}, undefined, objects, process);
    const response = await handler(request(`/${postId}/ready`, 'POST', {}));
    assertEquals(response.status, 200);
    assertEquals([names(), removals], [['pending_feed_post_photos', 'finish_feed_post_photos'], [[thumb(path)]]]);
  }
});

Deno.test('V0-F20-AC-14 ready on a post that is not the caller\'s pending one is refused and removes nothing', async () => {
  const { handler, names, removals } = setup({ pending: true });
  assertEquals((await handler(request(`/${postId}/ready`, 'POST', {}))).status, 404);
  assertEquals([names(), removals], [['pending_feed_post_photos'], []]);
});

Deno.test('V0-F20-AC-15 tags, place, weather and mood are optional and checked before any row exists', async () => {
  const { handler, calls } = setup();
  const start = (fields: Record<string, unknown>) => handler(request('', 'POST', { caption: '', postDate: '2026-11-29', photoCount: 1, ...fields }));
  assertEquals((await start({})).status, 201);
  assertEquals(calls[0]!.args, { actor: user, target: space, p_caption: '', p_date: '2026-11-29', p_count: 1, p_tags: [], p_place: null, p_weather: null, p_mood: null });
  calls.length = 0;
  for (const bad of [{ photoCount: 0 }, { photoCount: 11 }, { photoCount: 1.5 }, { postDate: undefined }, { tags: ['Upper'] }, { tags: ['a b'] }, { tags: ['#a'] }, { tags: ['a', 'a'] }, { tags: Array.from({ length: 11 }, (_, index) => `t${index}`) }, { tags: 'a' },
    { place: 'x'.repeat(41) }, { place: 3 }, { weather: 'foggy' }, { mood: 'angry' }]) {
    assertEquals((await start(bad)).status, 400, JSON.stringify(bad));
  }
  assertEquals(calls, []);
});

Deno.test('V0-F20-AC-14 the feed signs every photo of every post and keeps the first one as photoUrl for older apps', async () => {
  const rows = [row(postId, '2026-11-29T00:00:00+00:00', [{ path: extra(1), width: 800, height: 1000 }]), row('20000000-0000-4000-8000-000000000082', '2026-11-28T00:00:00+00:00')];
  const { handler } = setup({}, rows, new Map([[thumb(path), jpeg()]]));
  const page = await (await handler(request('?limit=10'))).json();
  assertEquals(page.posts.map((post: { thumbUrl: string }) => post.thumbUrl), [`https://storage.example/${thumb(path)}?token=short`, page.posts[1].photoUrl]);
  assertEquals(page.posts.map((post: { photoUrl: string; photos: unknown[] }) => [post.photoUrl, post.photos]), [
    [`https://storage.example/${path}?token=short`, [{ url: `https://storage.example/${path}?token=short`, width: 1080, height: 1350 }, { url: `https://storage.example/${extra(1)}?token=short`, width: 800, height: 1000 }]],
    [`https://storage.example/${space}/feed/20000000-0000-4000-8000-000000000082.jpg?token=short`, [{ url: `https://storage.example/${space}/feed/20000000-0000-4000-8000-000000000082.jpg?token=short`, width: 1080, height: 1350 }]],
  ]);
  assertEquals('photos' in page.posts[0].photos[1], false);
});

/** An in-memory R2 bucket: presigned URLs carry the key, and the GET one its window start, so tests can read them back. */
function fakeR2(objects = new Map<string, Uint8Array>()): R2Bucket & { objects: Map<string, Uint8Array>; removed: string[] } {
  const removed: string[] = [];
  return {
    objects, removed,
    async put(key, bytes) { objects.set(key, bytes); },
    async get(key) { return objects.get(key) ?? null; },
    async head(key) { const bytes = objects.get(key); return bytes ? { size: bytes.byteLength, etag: 'md5' } : null; },
    async remove(keys) { for (const key of keys) { objects.delete(key); removed.push(key); } },
    async removePrefix(prefix) { for (const key of [...objects.keys()]) if (key.startsWith(prefix)) objects.delete(key); },
    async list(prefix) { return [...objects.keys()].filter((key) => key.startsWith(prefix)); },
    async presignPut(key) { return `https://r2.example/${key}?put`; },
    async presignGet(key, _seconds, now = new Date()) { return `https://r2.example/${key}?at=${Math.floor(now.getTime() / 3_600_000)}`; },
  };
}
/** The Supabase bucket behind R2: it signs only the objects it holds, like createSignedUrls. */
function legacyBucket(objects = new Map<string, Uint8Array>()) {
  const removed: string[][] = [];
  const storage = {
    async upload(target: string, bytes: Uint8Array) { objects.set(target, bytes); },
    async download(target: string) { const bytes = objects.get(target); if (!bytes) throw new Error('STORAGE_ERROR'); return bytes; },
    async signedUploads(paths: string[]) { return paths.map((item) => ({ path: item, token: `token-${item.slice(-6)}` })); },
    async signedUrls(paths: string[]) { return paths.map((item) => objects.has(item) ? `https://storage.example/${item}?token=short` : null); },
    async remove(paths: string[]) { removed.push(paths); for (const item of paths) objects.delete(item); },
  };
  return { storage, objects, removed };
}

Deno.test('V0-F20-AC-16 with R2 on, an app that asks gets presigned PUT URLs and an older app keeps its Storage tokens', async () => {
  const storage = feedR2Storage(legacyBucket().storage, fakeR2());
  assertEquals(await storage.signedUploads([path, thumb(path)], true), [{ path, url: `https://r2.example/${path}?put` }, { path: thumb(path), url: `https://r2.example/${thumb(path)}?put` }]);
  assertEquals(await storage.signedUploads([path]), [{ path, token: `token-${path.slice(-6)}` }]);
});

Deno.test('V0-F20-AC-16 ready reads a photo an older app put in Storage, moves it to R2 and removes the Storage copy', async () => {
  const legacy = legacyBucket(new Map([[path, jpeg(10)]]));
  const r2 = fakeR2();
  const storage = feedR2Storage(legacy.storage, r2);
  assertEquals(await storage.download(path), jpeg(10));
  assertEquals([r2.objects.get(path), legacy.objects.has(path)], [jpeg(10), false]);
  // Missing in both places is a missing photo.
  let failed = false;
  try { await storage.download(extra(1)); } catch { failed = true; }
  assertEquals(failed, true);
});

Deno.test('V0-F20-AC-16 a photo the Storage bucket still holds is served from there; every other one gets an R2 URL that stays the same within the hour', async () => {
  const oldPost = `${space}/feed/20000000-0000-4000-8000-000000000082.jpg`;
  const legacy = legacyBucket(new Map([[oldPost, jpeg()]]));
  let now = new Date('2026-12-02T10:05:00Z');
  const storage = feedR2Storage(legacy.storage, fakeR2(), () => now);
  const urls = await storage.signedUrls([path, oldPost, thumb(path), thumb(oldPost)], 6 * 3600);
  // The old post never had a small copy, so none is made up; the R2 post always has one.
  assertEquals(urls, [`https://r2.example/${path}?at=498946`, `https://storage.example/${oldPost}?token=short`, `https://r2.example/${thumb(path)}?at=498946`, null]);
  now = new Date('2026-12-02T10:55:00Z');
  assertEquals((await storage.signedUrls([path], 6 * 3600))[0], urls[0]);
});

Deno.test('V0-F20-AC-16 with R2 on, every post keeps a small copy: the photo itself when the app sent none, and the older single-photo upload too', async () => {
  const keep = (bytes: Uint8Array) => ({ bytes, width: 1080, height: 1350 });
  const r2 = fakeR2(new Map([[path, jpeg(12)]]));
  const { deps } = setup({}, undefined, new Map([[path, jpeg(12)]]));
  assertEquals((await feedHandler(deps, feedR2Storage(legacyBucket().storage, r2), keep)(request(`/${postId}/ready`, 'POST', {}))).status, 200);
  assertEquals(r2.objects.get(thumb(path)), jpeg(12));
  const single = fakeR2();
  assertEquals((await feedHandler(deps, feedR2Storage(legacyBucket().storage, single), keep)(request('', 'POST', { caption: '', image, postDate: '2026-11-29' }))).status, 201);
  assertEquals([...single.objects.keys()], [path, thumb(path)]);
});

Deno.test('V0-F20-AC-16 deleting a post removes its objects from R2 and from Storage', async () => {
  const legacy = legacyBucket(new Map([[path, jpeg()]]));
  const r2 = fakeR2(new Map([[path, jpeg()], [thumb(path), jpeg()]]));
  assertEquals((await feedHandler(setup().deps, feedR2Storage(legacy.storage, r2))(request(`/${postId}`, 'DELETE'))).status, 204);
  assertEquals([[...r2.objects.keys()], [...legacy.objects.keys()], legacy.removed], [[], [], [withThumbs([path])]]);
});
