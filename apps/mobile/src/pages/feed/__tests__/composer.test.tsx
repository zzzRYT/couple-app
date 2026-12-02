import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderWithI18n } from '../../../../test/render';
import type { Draft, DraftPhoto } from '../model/compose';
import { Composer } from '../ui/Composer';
import { renderPhoto } from '../ui/PhotoScene';

let mockId = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockId}` }));

const photo = (id: string, overrides: Partial<DraftPhoto> = {}): DraftPhoto => ({ id, uri: `file:///${id}.jpg`, width: 1440, height: 1920, takenDate: null, offset: { x: 0.5, y: 0.5 }, overlays: [], ...overrides });
function setup(overrides: Partial<Parameters<typeof Composer>[0]> = {}) {
  const props = { initial: [photo('a', { takenDate: '2026-11-20' }), photo('b')], date: '2026-12-01', places: ['제주', '서울숲'], offline: false,
    pick: jest.fn(async () => [photo('c')]), onPost: jest.fn<Promise<void>, [Draft]>(async () => {}), onClose: jest.fn(), ...overrides };
  return { props, render: () => renderWithI18n(<Composer {...props} />) };
}
const posted = (props: { onPost: (draft: Draft) => Promise<void> }) => jest.mocked(props.onPost).mock.calls.at(-1)![0];
/** A one-finger drag on the editor, as the responder system reports it. */
function drag(element: Parameters<typeof fireEvent>[0], from: { x: number; y: number }, to: { x: number; y: number }) {
  const touch = (x: number, y: number, at: number) => ({ touchActive: true, startPageX: from.x, startPageY: from.y, startTimeStamp: 0, currentPageX: x, currentPageY: y, currentTimeStamp: at, previousPageX: from.x, previousPageY: from.y, previousTimeStamp: 0 });
  const event = (x: number, y: number, at: number) => ({ nativeEvent: { locationX: from.x, locationY: from.y, pageX: x, pageY: y, touches: [{}], changedTouches: [{}], timestamp: at }, touchHistory: { numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: at, touchBank: [touch(x, y, at)] } });
  fireEvent(element, 'responderGrant', event(from.x, from.y, 1));
  fireEvent(element, 'responderMove', event(to.x, to.y, 2));
  fireEvent(element, 'responderRelease', event(to.x, to.y, 3));
}

it('V0-F20-AC-14 the photo step adds more photos, reorders and removes them, and keeps one ratio for the post', async () => {
  const { props, render } = setup();
  const screen = await render();
  expect(screen.getByText(screen.t('feed.compose.count', { n: 2, max: 10 }))).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.add')));
  await waitFor(() => expect(screen.getByText(screen.t('feed.compose.count', { n: 3, max: 10 }))).toBeTruthy());
  expect(props.pick).toHaveBeenCalledWith(8);
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.photo.a11y', { i: 3, n: 3 })));
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.photo.earlier')));
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.photo.a11y', { i: 1, n: 3 })));
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.photo.remove')));
  await fireEvent.press(screen.getByText(screen.t('feed.compose.ratio.square')));
  await fireEvent.press(screen.getByText(screen.t('feed.compose.next')));
  await fireEvent.press(screen.getAllByText(screen.t('feed.compose.share')).at(-1)!);
  await waitFor(() => expect(props.onPost).toHaveBeenCalled());
  const draft = posted(props);
  expect([draft.photos.map((item) => item.id), draft.ratio, draft.date]).toEqual([['c', 'b'], 'square', '2026-11-20']);
});

it('V0-F20-AC-14 stickers and text go on the selected photo, and a drag moves the one under the finger or slides the photo', async () => {
  const { props, render } = setup();
  const screen = await render();
  await fireEvent.press(screen.getByText(screen.t('feed.compose.sticker')));
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.sticker.a11y', { n: 9 })));
  // The sheet slides away before the photo behind it can be reached again.
  expect(await screen.findByLabelText(screen.t('feed.compose.overlay.remove'))).toBeTruthy();
  await fireEvent.press(screen.getByText(screen.t('feed.compose.overlay.bigger')));
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.overlay.done')));
  await fireEvent.press(screen.getByText(screen.t('feed.compose.text')));
  await fireEvent.changeText(screen.getByPlaceholderText(screen.t('feed.compose.text.ph')), '  우리 첫 여행 ');
  await fireEvent.press(screen.getByText(screen.t('feed.compose.text.add')));
  await fireEvent.press(await screen.findByText(screen.t('feed.compose.overlay.smaller')));
  expect(screen.getAllByTestId('skia-paragraph')).toHaveLength(1);
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.overlay.remove')));
  expect(screen.queryAllByTestId('skia-paragraph')).toHaveLength(0);
  const editor = screen.getByLabelText(screen.t('feed.compose.editor.a11y'));
  // The 750pt test window less the gutters is a 718pt frame, 4:5 by default: the sticker sits at its center.
  await act(async () => drag(editor, { x: 359, y: 449 }, { x: 459, y: 449 }));
  await act(async () => drag(editor, { x: 10, y: 10 }, { x: 10, y: -90 }));
  await fireEvent.press(screen.getByText(screen.t('feed.compose.next')));
  await fireEvent.press(screen.getAllByText(screen.t('feed.compose.share')).at(-1)!);
  await waitFor(() => expect(props.onPost).toHaveBeenCalled());
  const [first] = posted(props).photos;
  expect(first!.overlays).toEqual([expect.objectContaining({ kind: 'sticker', sticker: 'obj_sky_star', scale: 1.25 })]);
  expect(first!.overlays[0]!.x).toBeCloseTo(459 / 718, 2);
  expect(first!.offset.y).toBeGreaterThan(0.5);
});

it('V0-F20-AC-15 the write step takes a caption, tags, a recent place, weather and mood, and keeps the composer open when sharing fails', async () => {
  const onPost = jest.fn<Promise<void>, [Draft]>(async () => {}).mockRejectedValueOnce(new Error('offline'));
  const { props, render } = setup({ onPost });
  const screen = await render();
  await fireEvent.press(screen.getByText(screen.t('feed.compose.next')));
  await fireEvent.changeText(screen.getByPlaceholderText(screen.t('feed.compose.ph')), '바다 #여행');
  await fireEvent.changeText(screen.getByPlaceholderText(screen.t('feed.compose.tags.ph')), '#Date');
  expect(screen.getByText('#여행 #date')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.place.recent', { place: '서울숲' })));
  await fireEvent.press(screen.getByLabelText(screen.t('feed.weather.rainy')));
  await fireEvent.press(screen.getByLabelText(screen.t('feed.mood.calm')));
  await fireEvent.press(screen.getByLabelText(screen.t('feed.mood.love')));
  await fireEvent.press(screen.getByLabelText(screen.t('feed.mood.love')));
  const share = () => fireEvent.press(screen.getAllByText(screen.t('feed.compose.share')).at(-1)!);
  await share();
  expect(await screen.findByText(screen.t('feed.compose.err'))).toBeTruthy();
  await share();
  await waitFor(() => expect(onPost).toHaveBeenCalledTimes(2));
  expect(posted(props)).toMatchObject({ caption: '바다 #여행', tagText: '#Date', place: '서울숲', weather: 'rainy', mood: null });
  await fireEvent.press(screen.getByTestId('screen-back'));
  expect(screen.getByText(screen.t('feed.compose.ratio.original'))).toBeTruthy();
  await fireEvent.press(screen.getByTestId('screen-back'));
  expect(props.onClose).toHaveBeenCalled();
});

it('V0-F20-AC-14 a photo that could not be picked says so, and sharing is off while offline', async () => {
  const { render } = setup({ pick: jest.fn(async () => { throw new Error('denied'); }), offline: true });
  const screen = await render();
  await fireEvent.press(screen.getByLabelText(screen.t('feed.compose.add')));
  expect(await screen.findByText(screen.t('feed.pick.err'))).toBeTruthy();
  await fireEvent.press(screen.getByText(screen.t('feed.compose.next')));
  expect(screen.getAllByLabelText(screen.t('feed.compose.share')).every((button) => button.props.accessibilityState?.disabled)).toBe(true);
});

it('V0-F20-AC-14 the upload draws the same scene offscreen at the upload size as a JPEG', async () => {
  const bytes = await renderPhoto(photo('a', { overlays: [{ id: 't', kind: 'text', text: '안녕', x: 0.5, y: 0.5, scale: 1 }] }), 0.8);
  expect([...bytes]).toEqual([0xff, 0xd8, 0xff, 0xd9]);
});
