import { AwsClient } from 'npm:aws4fetch@1.0.20';

/** A private Cloudflare R2 bucket through its S3 API (path-style, so a local MinIO stands in for it in tests). */
export type R2Bucket = {
  put(key: string, bytes: Uint8Array): Promise<void>;
  /** The object's bytes, or null when it does not exist. */
  get(key: string): Promise<Uint8Array | null>;
  /** Size and MD5 (the ETag of a single-part upload), or null when it does not exist. */
  head(key: string): Promise<{ size: number; etag: string } | null>;
  /** Removing a key that does not exist succeeds, and R2 does not charge for deletes. */
  remove(keys: string[]): Promise<void>;
  removePrefix(prefix: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
  presignPut(key: string, seconds: number): Promise<string>;
  /** Signed as of the start of the current `window`, so every request in that window gets the same URL and image caches hit. */
  presignGet(key: string, seconds: number, now?: Date, windowSeconds?: number): Promise<string>;
};
export type R2Config = { endpoint: string; bucket: string; accessKeyId: string; secretAccessKey: string };

/** Feed photos stay in Supabase Storage until all four secrets are set (docs/secrets.md); a partial set is a misconfiguration. */
export function feedR2Config(env: (name: string) => string | undefined = Deno.env.get): R2Config | null {
  const [endpoint, bucket, accessKeyId, secretAccessKey] = ['FEED_R2_ENDPOINT', 'FEED_R2_BUCKET', 'FEED_R2_ACCESS_KEY_ID', 'FEED_R2_SECRET_ACCESS_KEY'].map((name) => env(name) || undefined);
  if (!endpoint && !bucket && !accessKeyId && !secretAccessKey) return null;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) throw new Error('MISSING_SERVER_CONFIG');
  return { endpoint: endpoint.replace(/\/+$/, ''), bucket, accessKeyId, secretAccessKey };
}

const amzDate = (at: Date) => at.toISOString().replace(/[-:]|\.\d{3}/g, '');
const xml = (text: string) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

export function r2Bucket(config: R2Config, fetcher: typeof fetch = fetch): R2Bucket {
  const aws = new AwsClient({ accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey, service: 's3', region: 'auto' });
  const url = (key = '') => `${config.endpoint}/${config.bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  async function send(target: string, init: RequestInit, ok: (status: number) => boolean = (status) => status < 300): Promise<Response> {
    const response = await fetcher(await aws.sign(target, init));
    if (!ok(response.status)) { await response.body?.cancel(); throw new Error('STORAGE_ERROR'); }
    return response;
  }
  async function presign(key: string, method: string, seconds: number, at?: Date): Promise<string> {
    const target = new URL(url(key));
    target.searchParams.set('X-Amz-Expires', String(seconds));
    return (await aws.sign(target.toString(), { method, aws: { signQuery: true, ...(at && { datetime: amzDate(at) }) } })).url;
  }
  async function list(prefix: string): Promise<string[]> {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const target = new URL(url());
      target.searchParams.set('list-type', '2');
      target.searchParams.set('prefix', prefix);
      if (token) target.searchParams.set('continuation-token', token);
      const body = await (await send(target.toString(), { method: 'GET' })).text();
      keys.push(...[...body.matchAll(/<Key>([^<]*)<\/Key>/g)].map((match) => xml(match[1]!)));
      token = /<IsTruncated>true<\/IsTruncated>/.test(body) ? xml(/<NextContinuationToken>([^<]*)</.exec(body)?.[1] ?? '') || undefined : undefined;
    } while (token);
    return keys;
  }
  async function remove(keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => send(url(key), { method: 'DELETE' }, (status) => status < 300 || status === 404)));
  }
  return {
    async put(key, bytes) { await (await send(url(key), { method: 'PUT', body: bytes as Uint8Array<ArrayBuffer>, headers: { 'Content-Type': 'image/jpeg' } })).body?.cancel(); },
    async get(key) {
      const response = await send(url(key), { method: 'GET' }, (status) => status < 300 || status === 404);
      if (response.status === 404) { await response.body?.cancel(); return null; }
      return new Uint8Array(await response.arrayBuffer());
    },
    async head(key) {
      const response = await send(url(key), { method: 'HEAD' }, (status) => status < 300 || status === 404);
      if (response.status === 404) return null;
      return { size: Number(response.headers.get('Content-Length')), etag: (response.headers.get('ETag') ?? '').replace(/"/g, '') };
    },
    remove,
    list,
    async removePrefix(prefix) { await remove(await list(prefix)); },
    presignPut: (key, seconds) => presign(key, 'PUT', seconds),
    presignGet: (key, seconds, now = new Date(), windowSeconds = 3600) =>
      presign(key, 'GET', seconds + windowSeconds, new Date(Math.floor(now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000)),
  };
}
