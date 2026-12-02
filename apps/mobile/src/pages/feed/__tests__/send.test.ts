import type { FeedPost } from '../../../shared/api/client';
import { ApiError } from '../../../shared/api/errors';
import { draftReducer, newDraft, type DraftPhoto } from '../model/compose';
import { createSender, uploadPhoto, type SendPorts } from '../model/send';

const photo = (id: string): DraftPhoto => ({ id, uri: `file:///${id}.jpg`, width: 1440, height: 1800, takenDate: null, offset: { x: 0.5, y: 0.5 }, overlays: [] });
const draft = draftReducer({ ...newDraft('2026-11-30'), caption: ' 바다 #여행 ', place: '제주', mood: 'love' }, { type: 'added', photos: [photo('a'), photo('b'), photo('c')] });
const posted = { id: 'post' } as FeedPost;
function ports(overrides: Partial<SendPorts> = {}) {
  let id = 0;
  const calls: string[] = [];
  const base: SendPorts = {
    render: jest.fn(async (item: DraftPhoto, aspect: number) => { calls.push(`render ${item.id} ${aspect}`); return new Uint8Array([item.id.charCodeAt(0)]); }),
    start: jest.fn(async (_fields, count: number, key: string) => { calls.push(`start ${count} ${key}`); return { id: 'post', bucket: 'home-cover', uploads: ['a', 'b', 'c'].map((name) => ({ path: `space/feed/${name}`, token: `t-${name}` })) }; }),
    upload: jest.fn(async (bucket: string, upload: { path: string }, bytes: Uint8Array) => { calls.push(`upload ${bucket} ${upload.path} ${bytes[0]}`); }),
    finish: jest.fn(async (postId: string, key: string) => { calls.push(`finish ${postId} ${key}`); return posted; }),
    makeId: () => `key${++id}`,
  };
  return { calls, ports: { ...base, ...overrides } };
}

it('V0-F20-AC-14 draws each photo in order at the post ratio, starts the post with the fields, uploads each photo to its own token, then finishes it', async () => {
  const { calls, ports: send } = ports();
  await expect(createSender(send)(draft)).resolves.toBe(posted);
  expect(calls).toEqual(['render a 0.8', 'render b 0.8', 'render c 0.8', 'start 3 key1', 'upload home-cover space/feed/a 97', 'upload home-cover space/feed/b 98', 'upload home-cover space/feed/c 99', 'finish post key2']);
  expect(send.start).toHaveBeenCalledWith({ caption: '바다 #여행', postDate: '2026-11-30', tags: ['여행'], place: '제주', weather: null, mood: 'love' }, 3, 'key1');
});

it('V0-F20-AC-14 trying the same draft again resumes with the same keys and uploads only the photos not stored yet', async () => {
  let failB = true;
  const { calls, ports: send } = ports({ upload: jest.fn(async (_bucket, upload: { path: string }) => { calls.push(`upload ${upload.path}`); if (upload.path.endsWith('b') && failB) { failB = false; throw new TypeError('Network request failed'); } }) });
  const sender = createSender(send);
  await expect(sender(draft)).rejects.toThrow('Network request failed');
  calls.length = 0;
  await expect(sender(draft)).resolves.toBe(posted);
  expect(calls).toEqual(['upload space/feed/b', 'finish post key2']);
  expect(send.render).toHaveBeenCalledTimes(3);
});

it('V0-F20-AC-14 a lost answer to ready is asked again with the same key, so the post is made once', async () => {
  const finish = jest.fn<Promise<FeedPost>, [string, string]>().mockRejectedValueOnce(new TypeError('REQUEST_TIMEOUT')).mockResolvedValueOnce(posted);
  const { ports: send } = ports({ finish });
  const sender = createSender(send);
  await expect(sender(draft)).rejects.toThrow('REQUEST_TIMEOUT');
  await expect(sender(draft)).resolves.toBe(posted);
  expect(finish.mock.calls).toEqual([['post', 'key2'], ['post', 'key2']]);
  expect(send.start).toHaveBeenCalledTimes(1);
});

it('V0-F20-AC-14 an answer from the server, or a changed draft, starts a new post on the next try', async () => {
  const finish = jest.fn<Promise<FeedPost>, [string, string]>().mockRejectedValueOnce(new ApiError(400, 'COVER_INVALID_IMAGE')).mockResolvedValue(posted);
  const { ports: send } = ports({ finish });
  const sender = createSender(send);
  await expect(sender(draft)).rejects.toBeInstanceOf(ApiError);
  await sender(draft);
  expect(jest.mocked(send.start).mock.calls.map((call) => call[2])).toEqual(['key1', 'key3']);
  const start = jest.fn<ReturnType<SendPorts['start']>, Parameters<SendPorts['start']>>().mockRejectedValueOnce(new TypeError('offline')).mockImplementation(ports().ports.start);
  const changed = createSender(ports({ start }).ports);
  await expect(changed(draft)).rejects.toThrow('offline');
  await changed({ ...draft, caption: '다른 글' });
  expect(start.mock.calls.map((call) => call[2])).toEqual(['key1', 'key3']);
});

it('V0-F20-AC-14 draws the first photo again 440px on its short side and stores it as the small copy, and a failed copy never fails the post', async () => {
  const thumb = { path: 'space/feed/a.thumb.jpg', token: 't-thumb' };
  const withThumb = (base: SendPorts['start']): SendPorts['start'] => async (...args) => ({ ...(await base(...args)), thumb });
  const { calls, ports: send } = ports();
  await expect(createSender({ ...send, start: withThumb(send.start) })(draft)).resolves.toBe(posted);
  expect(calls).toContain('render a 0.8');
  expect(jest.mocked(send.render).mock.calls.at(-1)!.slice(0, 3)).toEqual([draft.photos[0], 0.8, 440]);
  expect(calls).toContain('upload home-cover space/feed/a.thumb.jpg 97');
  for (const broken of [{ render: jest.fn(async (_photo: DraftPhoto, _aspect: number, maxWidth?: number) => { if (maxWidth) throw new Error('skia'); return new Uint8Array([1]); }) },
    { upload: jest.fn(async (_bucket: string, upload: { path: string }) => { if (upload.path.includes('thumb')) throw new TypeError('Network request failed'); }) }]) {
    const failing = ports(broken).ports;
    await expect(createSender({ ...failing, start: withThumb(failing.start) })(draft)).resolves.toBe(posted);
    expect(failing.finish).toHaveBeenCalledTimes(1);
  }
});

it('V0-F20-AC-16 a photo goes to its R2 URL with a PUT, or through the Storage token when the server gave one; a refused PUT ends the attempt and a server error is retried', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, status: 200 } as Response);
  const viaToken = jest.fn().mockResolvedValue(undefined);
  const bytes = new Uint8Array([1]);
  await uploadPhoto({ path: 'space/feed/a.jpg', url: 'https://r2.example/a.jpg?X-Amz-Signature=s' }, bytes, viaToken);
  expect(fetchMock).toHaveBeenCalledWith('https://r2.example/a.jpg?X-Amz-Signature=s', { method: 'PUT', body: bytes, headers: { 'Content-Type': 'image/jpeg' } });
  expect(viaToken).not.toHaveBeenCalled();
  await uploadPhoto({ path: 'space/feed/a.jpg', token: 't' }, bytes, viaToken);
  expect(viaToken).toHaveBeenCalledWith('space/feed/a.jpg', 't');
  fetchMock.mockResolvedValue({ ok: false, status: 403 } as Response);
  await expect(uploadPhoto({ path: 'space/feed/a.jpg', url: 'https://r2.example/a.jpg' }, bytes, viaToken)).rejects.toEqual(new ApiError(403, 'UPLOAD_REFUSED'));
  fetchMock.mockResolvedValue({ ok: false, status: 503 } as Response);
  await expect(uploadPhoto({ path: 'space/feed/a.jpg', url: 'https://r2.example/a.jpg' }, bytes, viaToken)).rejects.toThrow('UPLOAD_FAILED_503');
  fetchMock.mockRestore();
});
