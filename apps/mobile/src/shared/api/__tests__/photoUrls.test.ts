import * as FileSystem from 'expo-file-system/legacy';
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file://documents/', writeAsStringAsync: jest.fn().mockResolvedValue(undefined), readAsStringAsync: jest.fn(), deleteAsync: jest.fn().mockResolvedValue(undefined) }));

const HOUR = 60 * 60 * 1000;
const signed = (path: string, exp: number, nonce: string) => `https://x.supabase.co/storage/v1/object/sign/home-cover/${path}?token=h.${btoa(JSON.stringify({ url: path, exp: exp / 1000, n: nonce })).replace(/=+$/, '')}.s`;
const post = (id: string, exp: number, nonce: string) => ({ id, photoUrl: signed(`${id}.jpg`, exp, nonce), thumbUrl: signed(`${id}.thumb.jpg`, exp, nonce) });
let photoUrls: typeof import('../photoUrls');
// Each test starts from a fresh launch: the kept URLs live in module memory.
const launch = () => jest.isolateModules(() => { photoUrls = jest.requireActual<typeof import('../photoUrls')>('../photoUrls'); });
beforeEach(() => { launch(); jest.clearAllMocks(); });

it('reads when a signed URL expires from its token, and nothing from a URL without one', () => {
  expect(photoUrls.signedUntil(signed('a.jpg', 6 * HOUR, 'n'))).toBe(6 * HOUR);
  expect(photoUrls.signedUntil('https://example.com/a.jpg')).toBeNull();
  expect(photoUrls.signedUntil('https://example.com/a.jpg?token=garbage')).toBeNull();
});

it('V0-F20-AC-16 reads when an R2 presigned URL expires from its signing time and lifetime', () => {
  const r2 = 'https://acct.r2.cloudflarestorage.com/aroom-feed/s/feed/a.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Date=20261202T100000Z&X-Amz-Expires=25200&X-Amz-Signature=abc';
  expect(photoUrls.signedUntil(r2)).toBe(Date.UTC(2026, 11, 2, 17, 0, 0));
});

it('a post keeps its first URLs while they are valid, so the image cache hits; expired ones are replaced', async () => {
  (FileSystem.readAsStringAsync as jest.Mock).mockRejectedValue(new Error('no file'));
  const first = await photoUrls.reusePhotoUrls([post('p1', 6 * HOUR, 'first')], 0);
  const again = await photoUrls.reusePhotoUrls([post('p1', 7 * HOUR, 'second'), post('p2', 7 * HOUR, 'second')], HOUR);
  expect(again[0]).toEqual(first[0]);
  expect(again[1]!.photoUrl).toContain('p2.jpg');
  const later = await photoUrls.reusePhotoUrls([post('p1', 12 * HOUR, 'third')], 6 * HOUR);
  expect(later[0]!.photoUrl).not.toBe(first[0]!.photoUrl);
});

it('keeps the URLs on the device, so the next launch reuses them too, and forgets them on request', async () => {
  (FileSystem.readAsStringAsync as jest.Mock).mockRejectedValue(new Error('no file'));
  const first = await photoUrls.reusePhotoUrls([post('p1', 6 * HOUR, 'first')], 0);
  const written = (FileSystem.writeAsStringAsync as jest.Mock).mock.calls.at(-1)![1] as string;
  launch();
  (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(written);
  expect((await photoUrls.reusePhotoUrls([post('p1', 7 * HOUR, 'relaunch')], HOUR))[0]).toEqual(first[0]);
  await photoUrls.clearPhotoUrls();
  expect(FileSystem.deleteAsync).toHaveBeenCalledWith(expect.stringContaining('feed-photo-urls'), { idempotent: true });
  const fresh = post('p1', 7 * HOUR, 'after-clear');
  expect((await photoUrls.reusePhotoUrls([fresh], HOUR))[0]).toEqual(fresh);
});

it('every photo of a several-photo post keeps its first URL too, with its size as the server sent it', async () => {
  (FileSystem.readAsStringAsync as jest.Mock).mockRejectedValue(new Error('no file'));
  const withPhotos = (nonce: string, exp: number) => ({ ...post('p1', exp, nonce), photos: ['p1.jpg', 'p1-1.jpg'].map((path) => ({ url: signed(path, exp, nonce), width: 1080, height: 1350 })) });
  const first = await photoUrls.reusePhotoUrls([withPhotos('first', 6 * HOUR)], 0);
  expect((await photoUrls.reusePhotoUrls([withPhotos('second', 7 * HOUR)], HOUR))[0]).toEqual(first[0]);
  // A post kept before it had a photo list takes the new URLs.
  launch();
  const kept = await photoUrls.reusePhotoUrls([post('p1', 6 * HOUR, 'old')], 0);
  const listed = withPhotos('listed', 7 * HOUR);
  expect((await photoUrls.reusePhotoUrls([listed], HOUR))[0]).toEqual(listed);
  expect(kept[0]!.photoUrl).not.toBe(listed.photoUrl);
});
