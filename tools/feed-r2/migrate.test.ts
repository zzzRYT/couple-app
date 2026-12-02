import { assertEquals } from 'jsr:@std/assert@1.0.14';
import { crypto } from 'jsr:@std/crypto@1';
import { encodeHex } from 'jsr:@std/encoding@1/hex';
import type { R2Bucket } from '../../supabase/functions/_shared/r2.ts';
import { migrateFeedPhotos, type Source } from './migrate.ts';

const space = '10000000-0000-4000-8000-000000000081';
const post = '20000000-0000-4000-8000-000000000081';
const older = '20000000-0000-4000-8000-000000000082';
const md5 = async (bytes: Uint8Array) => encodeHex(await crypto.subtle.digest('MD5', bytes as Uint8Array<ArrayBuffer>));

function fakeR2(objects = new Map<string, Uint8Array>(), corrupt = '') {
  const bucket = {
    async put(key: string, bytes: Uint8Array) { objects.set(key, key === corrupt ? new Uint8Array([0]) : bytes); },
    async get(key: string) { return objects.get(key) ?? null; },
    async head(key: string) { const bytes = objects.get(key); return bytes ? { size: bytes.byteLength, etag: await md5(bytes) } : null; },
  } as Pick<R2Bucket, 'put' | 'get' | 'head'> as R2Bucket;
  return { bucket, objects };
}
async function fakeSource(files: Record<string, Uint8Array>) {
  const objects = new Map(Object.entries(files));
  const downloads: string[] = [];
  const source: Source = {
    list: async () => Promise.all([...objects].map(async ([path, bytes]) => ({ path, size: bytes.byteLength, etag: await md5(bytes) }))),
    async download(path) { downloads.push(path); return objects.get(path)!; },
    async remove(paths) { for (const path of paths) objects.delete(path); },
  };
  return { source, objects, downloads };
}

Deno.test('V0-F20-AC-16 the migration copies each feed object with its size and MD5 checked, gives an older post its small copy, and a second run copies nothing', async () => {
  const files = { [`${space}/feed/${post}.jpg`]: new Uint8Array([1, 2, 3]), [`${space}/feed/${post}.thumb.jpg`]: new Uint8Array([4]), [`${space}/feed/${post}-1.jpg`]: new Uint8Array([5]), [`${space}/feed/${older}.jpg`]: new Uint8Array([6, 7]) };
  const { source, objects, downloads } = await fakeSource(files);
  const r2 = fakeR2();
  const quiet = () => undefined;
  assertEquals(await migrateFeedPhotos(source, r2.bucket, false, quiet), { copied: 4, skipped: 0, thumbs: 1, deleted: 0, failed: [] });
  assertEquals(r2.objects.get(`${space}/feed/${older}.thumb.jpg`), new Uint8Array([6, 7]));
  assertEquals(objects.size, 4);
  downloads.length = 0;
  assertEquals(await migrateFeedPhotos(source, r2.bucket, true, quiet), { copied: 0, skipped: 4, thumbs: 0, deleted: 4, failed: [] });
  assertEquals([downloads, objects.size, r2.objects.size], [[], 0, 5]);
});

Deno.test('V0-F20-AC-16 an object R2 does not hold byte for byte is reported and its Supabase copy is kept', async () => {
  const bad = `${space}/feed/${post}-1.jpg`;
  const { source, objects } = await fakeSource({ [`${space}/feed/${post}.jpg`]: new Uint8Array([1]), [`${space}/feed/${post}.thumb.jpg`]: new Uint8Array([2]), [bad]: new Uint8Array([3, 4]) });
  const report = await migrateFeedPhotos(source, fakeR2(new Map(), bad).bucket, true, () => undefined);
  assertEquals([report.copied, report.deleted, report.failed], [2, 2, [bad]]);
  assertEquals([...objects.keys()], [bad]);
});
