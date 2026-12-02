import type { FeedPost, FeedPostFields, FeedUpload, FeedUploads } from '../../../shared/api/client';
import { ApiError } from '../../../shared/api/errors';
import { aspectOf, fieldsOf, thumbWidth, type Draft, type DraftPhoto } from './compose';

export type SendPorts = {
  /** The JPEG the post shows for one photo: cropped to `aspect`, with its stickers and text drawn in, at most `maxWidth` wide. */
  render: (photo: DraftPhoto, aspect: number, maxWidth?: number) => Promise<Uint8Array>;
  start: (fields: FeedPostFields, photoCount: number, key: string) => Promise<FeedUploads>;
  upload: (bucket: string, upload: FeedUploads['uploads'][number], bytes: Uint8Array) => Promise<void>;
  finish: (postId: string, key: string) => Promise<FeedPost>;
  makeId: () => string;
};
/**
 * PUTs the JPEG to the upload's URL (R2), or hands it to `viaToken` when the server gave a Storage token instead.
 * A refused PUT (the URL expired) is an answer like an ApiError, so the next try starts a new post; anything else is retried as is.
 */
export async function uploadPhoto(upload: FeedUpload, bytes: Uint8Array, viaToken: (path: string, token: string) => Promise<void>): Promise<void> {
  if (!upload.url) return viaToken(upload.path, upload.token!);
  const response = await fetch(upload.url, { method: 'PUT', body: bytes as Uint8Array<ArrayBuffer>, headers: { 'Content-Type': 'image/jpeg' } });
  if (response.status >= 400 && response.status < 500) throw new ApiError(response.status, 'UPLOAD_REFUSED');
  if (!response.ok) throw new Error(`UPLOAD_FAILED_${response.status}`);
}
type Attempt = { draft: Draft; startKey: string; readyKey: string; bytes?: Uint8Array[]; thumb?: Uint8Array; started?: FeedUploads; uploaded: boolean[] };

/**
 * Posts a draft in three calls: start (one upload URL or token per photo), the uploads straight to storage, then ready.
 * Trying the same unchanged draft again resumes where the last try stopped, with the same keys, so a lost answer never posts twice.
 * An answer from the server (an ApiError) ends the attempt: the next try starts a new post, and the old pending one is swept.
 */
export function createSender(ports: SendPorts) {
  let attempt: Attempt | null = null;
  return async function send(draft: Draft): Promise<FeedPost> {
    if (attempt?.draft !== draft) attempt = { draft, startKey: ports.makeId(), readyKey: ports.makeId(), uploaded: [] };
    const current = attempt;
    try {
      if (!current.bytes) {
        // One photo at a time keeps a single full-size image in memory.
        const bytes: Uint8Array[] = [];
        for (const photo of draft.photos) bytes.push(await ports.render(photo, aspectOf(draft)));
        current.bytes = bytes;
      }
      const started = current.started ??= await ports.start(fieldsOf(draft), draft.photos.length, current.startKey);
      // The first photo's small copy for tiles and rows is optional: without it they show the photo, so its failure never holds the post back.
      if (started.thumb && !current.thumb) current.thumb = await ports.render(draft.photos[0]!, aspectOf(draft), thumbWidth(aspectOf(draft))).catch(() => undefined);
      const thumb = started.thumb && current.thumb ? ports.upload(started.bucket, started.thumb, current.thumb).catch(() => undefined) : undefined;
      await Promise.all([thumb, ...started.uploads.map(async (upload, index) => {
        if (current.uploaded[index]) return;
        await ports.upload(started.bucket, upload, current.bytes![index]!);
        current.uploaded[index] = true;
      })]);
      const post = await ports.finish(started.id, current.readyKey);
      attempt = null;
      return post;
    } catch (error) {
      if (error instanceof ApiError && attempt === current) attempt = null;
      throw error;
    }
  };
}
