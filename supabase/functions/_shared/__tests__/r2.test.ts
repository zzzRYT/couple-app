import { assertEquals, assertRejects, assertThrows } from 'jsr:@std/assert@1.0.14';
import { feedR2Config, r2Bucket } from '../r2.ts';
import { withFeedR2, type SpaceStorage } from '../spaceStorage.ts';

const config = { endpoint: 'https://acct.r2.cloudflarestorage.com', bucket: 'aroom-feed', accessKeyId: 'id', secretAccessKey: 'secret' };
const space = '10000000-0000-4000-8000-000000000081';

Deno.test('V0-F20-AC-16 R2 is on only with all four secrets; a partial set is refused rather than half-used', () => {
  const env = (values: Record<string, string>) => (name: string) => values[name];
  assertEquals(feedR2Config(env({})), null);
  assertThrows(() => feedR2Config(env({ FEED_R2_BUCKET: 'aroom-feed' })), Error, 'MISSING_SERVER_CONFIG');
  assertEquals(feedR2Config(env({ FEED_R2_ENDPOINT: `${config.endpoint}/`, FEED_R2_BUCKET: 'aroom-feed', FEED_R2_ACCESS_KEY_ID: 'id', FEED_R2_SECRET_ACCESS_KEY: 'secret' })), config);
});

Deno.test('V0-F20-AC-16 a GET URL is signed as of the hour it falls in, so it is the same all hour and lives at least the asked time', async () => {
  const bucket = r2Bucket(config);
  const key = `${space}/feed/a.jpg`;
  const first = new URL(await bucket.presignGet(key, 6 * 3600, new Date('2026-12-02T10:01:00Z')));
  assertEquals(first.origin + first.pathname, `${config.endpoint}/aroom-feed/${key}`);
  assertEquals([first.searchParams.get('X-Amz-Date'), first.searchParams.get('X-Amz-Expires')], ['20261202T100000Z', String(7 * 3600)]);
  assertEquals(await bucket.presignGet(key, 6 * 3600, new Date('2026-12-02T10:59:59Z')), first.toString());
  const next = await bucket.presignGet(key, 6 * 3600, new Date('2026-12-02T11:00:00Z'));
  assertEquals(next === first.toString(), false);
  // An upload URL carries no fixed time: each one is fresh.
  assertEquals(new URL(await bucket.presignPut(key, 7200)).searchParams.get('X-Amz-Expires'), '7200');
});

Deno.test('V0-F20-AC-16 the S3 calls: a missing object is null, a removed missing key succeeds, listing follows continuation tokens, and other failures throw', async () => {
  const seen: string[] = [];
  const fetcher = (async (input: Request) => {
    const url = new URL(input.url);
    seen.push(`${input.method} ${url.pathname}${url.searchParams.get('continuation-token') ? ' next' : ''}`);
    if (url.searchParams.get('list-type') === '2') {
      return url.searchParams.get('continuation-token') === 'a&b'
        ? new Response(`<ListBucketResult><Contents><Key>${space}/feed/c.jpg</Key></Contents><IsTruncated>false</IsTruncated></ListBucketResult>`)
        : new Response(`<ListBucketResult><Contents><Key>${space}/feed/a.jpg</Key></Contents><Contents><Key>${space}/feed/b.thumb.jpg</Key></Contents><IsTruncated>true</IsTruncated><NextContinuationToken>a&amp;b</NextContinuationToken></ListBucketResult>`);
    }
    if (url.pathname.endsWith('/missing.jpg')) return new Response('', { status: 404 });
    if (url.pathname.endsWith('/broken.jpg')) return new Response('', { status: 500 });
    return new Response(input.method === 'GET' ? new Uint8Array([1, 2]) : null, { status: input.method === 'DELETE' ? 204 : 200, headers: { ETag: '"abc"', 'Content-Length': '2' } });
  }) as typeof fetch;
  const bucket = r2Bucket(config, fetcher);
  assertEquals(await bucket.get(`${space}/feed/missing.jpg`), null);
  assertEquals(await bucket.get(`${space}/feed/a.jpg`), new Uint8Array([1, 2]));
  assertEquals(await bucket.head(`${space}/feed/a.jpg`), { size: 2, etag: 'abc' });
  await bucket.remove([`${space}/feed/missing.jpg`]);
  await assertRejects(() => bucket.get(`${space}/feed/broken.jpg`), Error, 'STORAGE_ERROR');
  seen.length = 0;
  await bucket.removePrefix(`${space}/`);
  assertEquals(seen.sort(), ['DELETE /aroom-feed/' + `${space}/feed/a.jpg`, 'DELETE /aroom-feed/' + `${space}/feed/b.thumb.jpg`, 'DELETE /aroom-feed/' + `${space}/feed/c.jpg`, 'GET /aroom-feed/', 'GET /aroom-feed/ next'].sort());
});

Deno.test('V0-F20-AC-16 a space purge and an object removal reach R2 too, and only feed paths go there', async () => {
  const log: string[] = [];
  const storage: SpaceStorage = { async removeSpaceObjects(id) { log.push(`storage purge ${id}`); }, async removeObjects(paths) { log.push(`storage ${paths.join(',')}`); } };
  const r2 = { ...r2Bucket(config, (() => { throw new Error('unused'); }) as typeof fetch), async removePrefix(prefix: string) { log.push(`r2 purge ${prefix}`); }, async remove(keys: string[]) { log.push(`r2 ${keys.join(',')}`); } };
  assertEquals(withFeedR2(storage, null), storage);
  const both = withFeedR2(storage, r2);
  await both.removeSpaceObjects(space);
  await both.removeObjects([`${space}/cover/x.jpg`, `${space}/feed/a.jpg`]);
  assertEquals(log, [`storage purge ${space}`, `r2 purge ${space}/`, `storage ${space}/cover/x.jpg,${space}/feed/a.jpg`, `r2 ${space}/feed/a.jpg`]);
});
