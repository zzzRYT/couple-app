import type { FeedPost } from '../../../shared/api/client';
import { aspectOf, canSend, cropRect, draftReducer, fieldsOf, postStats, newDraft, outputSize, overlayAt, thumbWidth, recentPlaces, tagsOf, validDate, MAX_PHOTOS, type Draft, type DraftPhoto, type Overlay } from '../model/compose';

const photo = (id: string, overrides: Partial<DraftPhoto> = {}): DraftPhoto => ({ id, uri: `file:///${id}.jpg`, width: 1440, height: 1920, takenDate: null, offset: { x: 0.5, y: 0.5 }, overlays: [], ...overrides });
const withPhotos = (...photos: DraftPhoto[]) => draftReducer(newDraft('2026-12-01'), { type: 'added', photos });
const sticker = (id: string, x = 0.5, y = 0.5): Overlay => ({ id, kind: 'sticker', sticker: 'obj_sky_star', x, y, scale: 1 });

it('V0-F20-AC-14 adds picked photos in order up to ten, selects the first, and takes the post date from the first photo', () => {
  const draft = withPhotos(photo('a', { takenDate: '2026-11-20' }), photo('b', { takenDate: '2026-11-21' }));
  expect(draft.photos.map((item) => item.id)).toEqual(['a', 'b']);
  expect([draft.selected, draft.date]).toEqual(['a', '2026-11-20']);
  const more = draftReducer(draft, { type: 'added', photos: Array.from({ length: 12 }, (_, index) => photo(`m${index}`, { takenDate: '2020-01-01' })) });
  expect(more.photos).toHaveLength(MAX_PHOTOS);
  expect([more.selected, more.date]).toEqual(['a', '2026-11-20']);
  expect(withPhotos(photo('a')).date).toBe('2026-12-01');
});

it('V0-F20-AC-14 reorders and removes photos; removing the selected one selects its neighbour, and removing the last returns to the photo step', () => {
  let draft = withPhotos(photo('a'), photo('b'), photo('c'));
  draft = draftReducer(draft, { type: 'moved', id: 'c', by: -1 });
  expect(draft.photos.map((item) => item.id)).toEqual(['a', 'c', 'b']);
  expect(draftReducer(draft, { type: 'moved', id: 'a', by: -1 })).toBe(draft);
  expect(draftReducer(draft, { type: 'moved', id: 'b', by: 1 })).toBe(draft);
  draft = draftReducer(draftReducer(draft, { type: 'selected', id: 'b' }), { type: 'removed', id: 'b' });
  expect([draft.photos.map((item) => item.id), draft.selected]).toEqual([['a', 'c'], 'c']);
  draft = draftReducer(draft, { type: 'removed', id: 'a' });
  expect(draft.selected).toBe('c');
  draft = draftReducer(draftReducer(draft, { type: 'step', step: 'write' }), { type: 'removed', id: 'c' });
  expect([draft.photos, draft.selected, draft.step]).toEqual([[], null, 'photos']);
});

it('V0-F20-AC-09 V0-F20-AC-14 crops every photo to the post ratio where the photo was slid, and shrinks it to 1080px wide without enlarging', () => {
  const portrait = photo('a');
  expect(aspectOf({ ratio: 'square', photos: [portrait] })).toBe(1);
  expect(aspectOf({ ratio: 'portrait', photos: [portrait] })).toBe(0.8);
  expect(aspectOf({ ratio: 'original', photos: [portrait] })).toBe(0.75);
  expect(aspectOf({ ratio: 'original', photos: [photo('w', { width: 4000, height: 1000 })] })).toBe(1.91);
  expect(aspectOf({ ratio: 'original', photos: [] })).toBe(1);
  expect(cropRect(portrait, 1)).toEqual({ x: 0, y: 240, width: 1440, height: 1440 });
  expect(cropRect({ ...portrait, offset: { x: 0.5, y: 0 } }, 1)).toEqual({ x: 0, y: 0, width: 1440, height: 1440 });
  expect(cropRect(photo('l', { width: 1920, height: 1440, offset: { x: 1, y: 0.5 } }), 0.8)).toEqual({ x: 768, y: 0, width: 1152, height: 1440 });
  expect(outputSize({ x: 0, y: 0, width: 1440, height: 1800 })).toEqual({ width: 1080, height: 1350 });
  expect(outputSize({ x: 0, y: 0, width: 800, height: 1000 })).toEqual({ width: 800, height: 1000 });
  expect(outputSize({ x: 0, y: 0, width: 1440, height: 1800 }, 360)).toEqual({ width: 360, height: 450 });
  // The small copy keeps 440px on its short side, so a wide photo is drawn wider.
  expect([thumbWidth(0.8), thumbWidth(1), thumbWidth(1.91)]).toEqual([440, 440, 840]);
});

it('V0-F20-AC-14 sliding the photo moves the crop only along the cut side and stays inside the photo', () => {
  let draft = draftReducer(withPhotos(photo('a')), { type: 'ratio', ratio: 'square' });
  // A square crop of a 1440x1920 photo cuts 480px of height: sliding up by a tenth of the height (192px) moves the crop down 40%.
  draft = draftReducer(draft, { type: 'panned', dx: 0.2, dy: -0.1 });
  expect(draft.photos[0]!.offset).toEqual({ x: 0.5, y: 0.9 });
  draft = draftReducer(draft, { type: 'panned', dx: 0, dy: -1 });
  expect(draft.photos[0]!.offset.y).toBe(1);
});

it('V0-F20-AC-14 places, picks, moves, resizes and removes stickers and text on the selected photo only', () => {
  let draft = withPhotos(photo('a'), photo('b'));
  draft = draftReducer(draft, { type: 'overlayAdded', overlay: sticker('s1') });
  draft = draftReducer(draft, { type: 'overlayAdded', overlay: { id: 't1', kind: 'text', text: '우리 첫 여행', x: 0.5, y: 0.8, scale: 1 } });
  expect([draft.photos[0]!.overlays.map((item) => item.id), draft.photos[1]!.overlays, draft.overlay]).toEqual([['s1', 't1'], [], 't1']);
  draft = draftReducer(draftReducer(draft, { type: 'overlaySelected', id: 's1' }), { type: 'overlayMoved', dx: 0.7, dy: -0.1 });
  expect(draft.photos[0]!.overlays[0]).toMatchObject({ x: 1, y: 0.4 });
  for (let step = 0; step < 10; step++) draft = draftReducer(draft, { type: 'overlayScaled', by: 1.25 });
  expect(draft.photos[0]!.overlays[0]!.scale).toBe(3);
  for (let step = 0; step < 10; step++) draft = draftReducer(draft, { type: 'overlayScaled', by: 0.8 });
  expect(draft.photos[0]!.overlays[0]!.scale).toBe(0.4);
  draft = draftReducer(draft, { type: 'overlayRemoved' });
  expect([draft.photos[0]!.overlays.map((item) => item.id), draft.overlay]).toEqual([['t1'], null]);
  expect(draftReducer(draft, { type: 'selected', id: 'b' }).overlay).toBeNull();
});

it('V0-F20-AC-14 a finger picks the topmost sticker or text under it', () => {
  const frame = { width: 300, height: 375 };
  const overlays: Overlay[] = [sticker('low'), sticker('high'), { id: 'text', kind: 'text', text: 'hi', x: 0.5, y: 0.1, scale: 1 }];
  expect(overlayAt(overlays, frame, 150, 187)?.id).toBe('high');
  expect(overlayAt(overlays, frame, 150, 37)?.id).toBe('text');
  expect(overlayAt(overlays, frame, 5, 370)).toBeNull();
});

it('V0-F20-AC-15 tags come from #words in the caption and the tag field, lowercase, once each, up to ten', () => {
  expect(tagsOf('제주 #바다 #Trip 좋았다 #바다', '#데이트, trip  #a_b #no-dash')).toEqual(['바다', 'trip', '데이트', 'a_b']);
  expect(tagsOf('', Array.from({ length: 12 }, (_, index) => `t${index}`).join(' '))).toHaveLength(10);
  expect(tagsOf('#' + 'x'.repeat(31), '')).toEqual([]);
});

it('V0-F20-AC-15 recent places are the newest first, each once, and the fields send trimmed with empty ones left out', () => {
  const posted = (place: string | null, createdAt: string) => ({ place, createdAt }) as FeedPost;
  expect(recentPlaces([posted('제주', '2026-11-01'), posted(null, '2026-11-05'), posted('서울숲', '2026-11-03'), posted('제주', '2026-11-04')])).toEqual(['제주', '서울숲']);
  const draft: Draft = { ...withPhotos(photo('a')), caption: '  바다 #여행 ', tagText: '', place: '   ', weather: 'sunny', mood: null };
  expect(fieldsOf(draft)).toEqual({ caption: '바다 #여행', postDate: '2026-12-01', tags: ['여행'], place: null, weather: 'sunny', mood: null });
  expect(fieldsOf({ ...draft, place: ' 제주 ' }).place).toBe('제주');
});

it('post_created counts photos and says whether a caption or decoration was added, never what', () => {
  const draft: Draft = { ...withPhotos(photo('a'), photo('b')), caption: '  ', tagText: '', place: '', weather: null, mood: null };
  expect(postStats(draft)).toEqual({ photo_count: 2, has_caption: 'no', decorated: 'no' });
  expect(postStats({ ...draft, caption: '바다 #여행' })).toEqual({ photo_count: 2, has_caption: 'yes', decorated: 'yes' });
  expect(postStats({ ...draft, place: ' 제주 ' }).decorated).toBe('yes');
  expect(postStats({ ...draft, mood: 'happy' }).decorated).toBe('yes');
});

it('V0-F20-AC-14 sharing needs a photo, a caption and place within bounds, and a real date', () => {
  const draft = withPhotos(photo('a'));
  expect(canSend(draft)).toBe(true);
  expect(canSend(newDraft('2026-12-01'))).toBe(false);
  expect(canSend({ ...draft, caption: 'a'.repeat(301) })).toBe(false);
  expect(canSend({ ...draft, place: 'a'.repeat(41) })).toBe(false);
  expect(canSend({ ...draft, date: '2026-02-30' })).toBe(false);
  expect([validDate('1899-12-31'), validDate('2101-01-01'), validDate('2024-02-29')]).toEqual([false, false, true]);
  const fields = draftReducer(draftReducer(draftReducer(draft, { type: 'field', field: 'place', value: '제주' }), { type: 'weather', value: 'rainy' }), { type: 'mood', value: 'calm' });
  expect([fields.place, fields.weather, fields.mood]).toEqual(['제주', 'rainy', 'calm']);
});
