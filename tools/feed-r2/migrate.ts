// Copies feed photos from the Supabase home-cover bucket (<spaceId>/feed/…) to the R2 bucket under the same keys, and
// with --delete-source removes each Supabase copy that R2 holds byte for byte. Safe to stop and run again: an object R2
// already holds with the same size and MD5 is skipped. The order around it is in docs/feed-r2.md.
//
//   deno run -A --env-file=$HOME/.config/aroom/feed-r2-dev.env tools/feed-r2/migrate.ts [--delete-source]
//
// The env file holds SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and the four FEED_R2_* values; nothing here prints them.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { crypto } from 'jsr:@std/crypto@1';
import { encodeHex } from 'jsr:@std/encoding@1/hex';
import { feedR2Config, r2Bucket, type R2Bucket } from '../../supabase/functions/_shared/r2.ts';

export type SourceObject = { path: string; size: number; etag: string };
export type Source = {
  list(): Promise<SourceObject[]>;
  download(path: string): Promise<Uint8Array>;
  remove(paths: string[]): Promise<void>;
};
export type Report = { copied: number; skipped: number; thumbs: number; deleted: number; failed: string[] };

const md5 = async (bytes: Uint8Array) => encodeHex(await crypto.subtle.digest('MD5', bytes as Uint8Array<ArrayBuffer>));
const thumbOf = (path: string) => path.replace(/\.jpg$/, '.thumb.jpg');
// A post's first photo is `<postId>.jpg`; the rest are `<postId>-<n>.jpg` and only the first has a small copy.
const FIRST_PHOTO = /\/feed\/[0-9a-f-]{36}\.jpg$/;

/** R2 holds this object exactly when its size and MD5 (the ETag of a single-part upload) match. */
async function same(r2: R2Bucket, path: string, size: number, etag: string) {
  const held = await r2.head(path);
  return held !== null && held.size === size && held.etag === etag;
}

export async function migrateFeedPhotos(source: Source, r2: R2Bucket, deleteSource: boolean, log: (line: string) => void = console.log): Promise<Report> {
  const report: Report = { copied: 0, skipped: 0, thumbs: 0, deleted: 0, failed: [] };
  const objects = await source.list();
  const listed = new Set(objects.map((object) => object.path));
  const verified: string[] = [];
  for (const object of objects) {
    try {
      if (await same(r2, object.path, object.size, object.etag)) report.skipped++;
      else {
        const bytes = await source.download(object.path);
        await r2.put(object.path, bytes);
        if (!(await same(r2, object.path, bytes.byteLength, await md5(bytes)))) throw new Error('VERIFY_FAILED');
        report.copied++;
      }
      // The feed serves an R2 post's small copy without checking it exists, so a post from before small copies gets the photo itself.
      if (FIRST_PHOTO.test(object.path) && !listed.has(thumbOf(object.path)) && !(await r2.head(thumbOf(object.path)))) {
        const bytes = await r2.get(object.path);
        if (!bytes) throw new Error('VERIFY_FAILED');
        await r2.put(thumbOf(object.path), bytes);
        report.thumbs++;
      }
      verified.push(object.path);
    } catch (error) {
      report.failed.push(object.path);
      log(`failed ${object.path}: ${error instanceof Error ? error.message : 'unknown'}`);
    }
  }
  if (deleteSource) {
    for (let index = 0; index < verified.length; index += 100) {
      const batch = verified.slice(index, index + 100);
      await source.remove(batch);
      report.deleted += batch.length;
    }
  }
  log(JSON.stringify({ objects: objects.length, ...report, failed: report.failed.length }));
  return report;
}

/** Every object under `<spaceId>/feed/` in the home-cover bucket, with its size and ETag from Storage's listing. */
export function storageSource(url: string, serviceKey: string, bucket = 'home-cover'): Source {
  const storage = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(bucket);
  async function entries(prefix: string) {
    const all = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await storage.list(prefix, { limit: 1000, offset });
      if (error) throw new Error('STORAGE_ERROR');
      all.push(...data);
      if (data.length < 1000) return all;
    }
  }
  return {
    async list() {
      const objects: SourceObject[] = [];
      for (const space of (await entries('')).filter((entry) => entry.id === null)) {
        for (const file of (await entries(`${space.name}/feed`)).filter((entry) => entry.id !== null)) {
          objects.push({ path: `${space.name}/feed/${file.name}`, size: Number(file.metadata?.size), etag: String(file.metadata?.eTag ?? '').replace(/"/g, '') });
        }
      }
      return objects;
    },
    async download(path) {
      const { data, error } = await storage.download(path);
      if (error || !data) throw new Error('STORAGE_ERROR');
      return new Uint8Array(await data.arrayBuffer());
    },
    async remove(paths) { const { error } = await storage.remove(paths); if (error) throw new Error('STORAGE_ERROR'); },
  };
}

if (import.meta.main) {
  const config = feedR2Config();
  const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!config || !url || !key) throw new Error('Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and FEED_R2_* (see docs/feed-r2.md)');
  const report = await migrateFeedPhotos(storageSource(url, key), r2Bucket(config), Deno.args.includes('--delete-source'));
  if (report.failed.length) Deno.exit(1);
}
