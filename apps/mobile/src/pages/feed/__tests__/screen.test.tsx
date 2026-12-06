import { useState } from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import type { FeedPost } from '../../../shared/api/client';
import { ME, PARTNER } from '../../../../test/fixtures';
import { renderWithI18n } from '../../../../test/render';
import { FeedScreen } from '../ui/FeedScreen';
import type { Draft, DraftPhoto } from '../model/compose';
import { CommentsSkeleton, FeedPageSkeleton, TilesSkeleton } from '../ui/FeedSkeleton';
import { SKELETON_DELAY_MS } from '../../../shared/ui/Skeleton';
import type { FeedState } from '../../../entities/post/model/feed';

const post = (id: string, overrides: Partial<FeedPost> = {}): FeedPost => ({ id, authorId: PARTNER, caption: '바다 보러 간 날', photoUrl: `https://example.invalid/${id}.jpg`, width: 1080, height: 1350, createdAt: '2026-11-28T03:00:00Z', postDate: '2026-11-28', likeCount: 1, likedByMe: false, commentCount: 2, ...overrides });
const photo: DraftPhoto = { id: 'p1', uri: 'file:///picked.jpg', width: 1080, height: 1350, takenDate: '2026-11-20', offset: { x: 0.5, y: 0.5 }, overlays: [] };
/** Holds the opened post the way the route does. */
function Feed(props: Parameters<typeof FeedScreen>[0]) {
  const [postId, setPostId] = useState(props.postId);
  return <FeedScreen {...props} postId={postId} onOpenPost={(id) => { props.onOpenPost(id); setPostId(id ?? undefined); }} />;
}
function setup(state: FeedState, overrides: Partial<Parameters<typeof FeedScreen>[0]> = {}) {
  const props = {
    onBack: jest.fn(), onOpenPost: jest.fn(), state, me: ME, nameOf: (id: string | null) => id === ME ? '나리' : '도담', timeZone: 'Asia/Seoul', offline: false, syncedAt: null,
    onRefresh: jest.fn(), onMore: jest.fn(), onLike: jest.fn(async () => {}), onDelete: jest.fn(async () => {}), onPhotoError: jest.fn(),
    dated: [], datedStatus: 'ready' as const, onDatedRefresh: jest.fn(), onDatedPhotoError: jest.fn(), onEditDate: jest.fn(async () => {}),
    consented: true, onConsent: jest.fn(async () => {}), pick: jest.fn(async () => [photo]), onPost: jest.fn<Promise<void>, [Draft]>(async () => {}), places: ['제주'], onCommentCount: jest.fn(),
    comments: { load: jest.fn(async () => [{ id: 'c1', authorId: ME, body: '또 가자', createdAt: '2026-11-28T04:00:00Z' }]), add: jest.fn(async (_post: string, body: string) => ({ id: 'c2', authorId: ME, body, createdAt: '2026-11-28T05:00:00Z' })), remove: jest.fn(async () => {}) },
    ...overrides,
  };
  return { props, render: () => renderWithI18n(<Feed {...props} />) };
}

it('V0-F20-AC-10 an error offers a retry', async () => {
  const { props, render } = setup({ status: 'error', posts: [], next: null });
  const screen = await render();
  await fireEvent.press(screen.getByText(screen.t('common.retry')));
  expect(props.onRefresh).toHaveBeenCalled();
});

it('V0-F20-AC-10 an empty feed invites the first photo, and loading shows neither', async () => {
  const empty = await setup({ status: 'ready', posts: [], next: null }).render();
  expect(empty.getByText(empty.t('feed.empty.title'))).toBeTruthy();
  await empty.unmount();
  const loading = await setup({ status: 'loading', posts: [], next: null }).render();
  expect(loading.queryByText(loading.t('feed.empty.title'))).toBeNull();
});

it('V0-F20-AC-05 V0-F20-AC-06 draws a card at its reserved height; the heart toggles and a double tap only likes', async () => {
  const { props, render } = setup({ status: 'ready', posts: [post('a'), post('b', { authorId: ME, likedByMe: true })], next: null });
  const screen = await render();
  const photos = screen.getAllByLabelText(screen.t('feed.photo.a11y', { name: '도담' }));
  // Posts run edge to edge in the 750pt test window: a 4:5 photo reserves 750 x 938 before it loads.
  expect(photos[0]!.props.style).toMatchObject({ width: 750, height: 938 });
  expect(screen.getByText(screen.t('feed.end'))).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(screen.t('feed.like')));
  expect(props.onLike).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a' }), true);
  await fireEvent.press(screen.getByLabelText(screen.t('feed.unlike')));
  expect(props.onLike).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'b' }), false);
  jest.mocked(props.onLike).mockClear();
  const mine = screen.getByLabelText(screen.t('feed.photo.a11y', { name: '나리' }));
  await fireEvent.press(mine);
  await fireEvent.press(mine);
  expect(props.onLike).not.toHaveBeenCalled();
  await fireEvent.press(photos[0]!);
  await fireEvent.press(photos[0]!);
  expect(props.onLike).toHaveBeenCalledTimes(1);
  expect(props.onLike).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a' }), true);
});

it('V0-F20-AC-08 only the writer sees delete, and it asks before deleting', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { props, render } = setup({ status: 'ready', posts: [post('a'), post('b', { authorId: ME })], next: 'cursor' });
  const screen = await render();
  expect(screen.getAllByLabelText(screen.t('feed.delete'))).toHaveLength(1);
  expect(screen.queryByText(screen.t('feed.end'))).toBeNull();
  await fireEvent.press(screen.getByLabelText(screen.t('feed.delete')));
  expect(props.onDelete).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0]![2]!;
  await act(async () => { buttons[1]!.onPress!(); });
  expect(props.onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
  alert.mockRestore();
});

it('V0-F20-AC-02 V0-F20-AC-14 the picked photos open the composer, which shares the draft and closes, and stays open on failure', async () => {
  const onPost = jest.fn<Promise<void>, [Draft]>(async () => {}).mockRejectedValueOnce(new Error('offline'));
  const { props, render } = setup({ status: 'ready', posts: [], next: null }, { onPost });
  const screen = await render();
  await fireEvent.press(screen.getByText(screen.t('feed.empty.cta')));
  expect(props.pick).toHaveBeenCalledWith(10);
  await fireEvent.press(await screen.findByText(screen.t('feed.compose.next')));
  expect(screen.getByLabelText(screen.t('feed.compose.place.recent', { place: '제주' }))).toBeTruthy();
  await fireEvent.changeText(screen.getByPlaceholderText(screen.t('feed.compose.ph')), '  첫 사진  ');
  const send = () => fireEvent.press(screen.getAllByText(screen.t('feed.compose.share')).at(-1)!);
  await send();
  expect(await screen.findByText(screen.t('feed.compose.err'))).toBeTruthy();
  await send();
  await waitFor(() => expect(screen.queryByPlaceholderText(screen.t('feed.compose.ph'))).toBeNull());
  expect(onPost).toHaveBeenLastCalledWith(expect.objectContaining({ photos: [photo], caption: '  첫 사진  ', date: '2026-11-20' }));
});

it('V0-F20-AC-14 picking nothing opens no composer, and a failed pick says so', async () => {
  const pick = jest.fn<Promise<DraftPhoto[]>, [number]>(async () => []).mockRejectedValueOnce(new Error('denied'));
  const { render } = setup({ status: 'ready', posts: [], next: null }, { pick });
  const screen = await render();
  await fireEvent.press(screen.getByText(screen.t('feed.empty.cta')));
  expect(await screen.findByText(screen.t('feed.pick.err'))).toBeTruthy();
  await fireEvent.press(screen.getByText(screen.t('feed.empty.cta')));
  await waitFor(() => expect(pick).toHaveBeenCalledTimes(2));
  expect(screen.queryByText(screen.t('feed.compose.next'))).toBeNull();
});

it('V0-F20-AC-14 V0-F20-AC-15 a post of several photos swipes with a counter and dots, and shows its place, weather, mood and tags', async () => {
  const photos = [1, 2, 3].map((n) => ({ url: `https://example.invalid/a${n}.jpg`, width: 1080, height: 1080 }));
  const { render } = setup({ status: 'ready', posts: [post('a', { photos, place: '제주', weather: 'sunny', mood: 'love', tags: ['바다', 'trip'] }), post('b', { tags: ['혼자', '공원'], caption: '#혼자 산책' })], next: null });
  const screen = await render();
  const pages = screen.getAllByLabelText(/^도담의 사진 \d\/3$/);
  expect(pages).toHaveLength(3);
  expect(pages[0]!.props.style).toMatchObject({ width: 750, height: 750 });
  expect(screen.getByText('1/3')).toBeTruthy();
  // The event reaches the photos' scroller from a page inside it.
  await fireEvent(pages[0]!, 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: 1500, y: 0 } } });
  expect(screen.getByText('3/3')).toBeTruthy();
  expect(screen.getByText(screen.t('feed.when.where', { date: '2026년 11월 28일 (토)', place: '제주' }))).toBeTruthy();
  expect(screen.getByLabelText(screen.t('feed.weather.sunny'))).toBeTruthy();
  expect(screen.getByLabelText(screen.t('feed.mood.love'))).toBeTruthy();
  expect(screen.getByText('#바다 #trip')).toBeTruthy();
  // A tag already in the caption as #word is not repeated under it.
  expect(screen.getByText('#공원')).toBeTruthy();
  expect(screen.queryByText('#혼자 #공원')).toBeNull();
  expect(screen.getAllByLabelText(screen.t('feed.photo.a11y', { name: '도담' }))).toHaveLength(1);
});

it('V0-F20-AC-07 opens the thread, adds a comment and counts it', async () => {
  const { props, render } = setup({ status: 'ready', posts: [post('a')], next: null });
  const screen = await render();
  await fireEvent.press(screen.getByLabelText(screen.t('feed.comments', { n: 2 })));
  expect(await screen.findByText('또 가자')).toBeTruthy();
  await fireEvent.changeText(screen.getByPlaceholderText(screen.t('feed.comment.ph')), ' 좋아 ');
  await fireEvent.press(screen.getByLabelText(screen.t('feed.comment.send')));
  expect(await screen.findByText('좋아')).toBeTruthy();
  expect(props.comments.add).toHaveBeenCalledWith('a', '좋아');
  expect(props.onCommentCount).toHaveBeenCalledWith('a', 1);
});

it('V0-F20-AC-01 V0-F20-AC-11 the feed tab has no back control, and a feed opened on an older post offers the newest posts', async () => {
  const onLatest = jest.fn();
  const anchored = await setup({ status: 'ready', posts: [post('a')], next: null }, { onLatest }).render();
  expect(anchored.queryByTestId('screen-back')).toBeNull();
  await fireEvent.press(anchored.getByText(anchored.t('feed.latest')));
  expect(onLatest).toHaveBeenCalled();
  await anchored.unmount();
  const newest = await setup({ status: 'ready', posts: [post('a')], next: null }).render();
  expect(newest.queryByText(newest.t('feed.latest'))).toBeNull();
});

it('opens a dated pile, then the exact photo card and returns to its day', async () => {
  const first = post('a'), second = post('b', { caption: '두 번째 사진' });
  const { render } = setup({ status: 'ready', posts: [first, second], next: null }, { dated: [first, second] });
  const screen = await render();
  await fireEvent.press(screen.getByText(screen.t('feed.tiles.title')));
  const pile = screen.t('feed.tiles.pile', { date: '2026년 11월 28일 (토)', n: 2 });
  expect(pile).toContain('2026년 11월 28일 (토)');
  expect(pile).toContain('2');
  await fireEvent.press(screen.getByLabelText(pile));
  const photos = screen.getAllByLabelText(screen.t('feed.tiles.openPhoto'));
  expect(photos).toHaveLength(2);
  await fireEvent.press(photos[1]!);
  expect(screen.getByText('두 번째 사진')).toBeTruthy();
  await fireEvent.press(screen.getByText(screen.t('feed.tiles.back')));
  expect(screen.getAllByLabelText(screen.t('feed.tiles.openPhoto'))).toHaveLength(2);
});

it('V0-F20-AC-01 only an opened post has the back control, and it offers its comments under the photo', async () => {
  const { props, render } = setup({ status: 'ready', posts: [], next: null }, { dated: [post('a')], postId: 'a' });
  const screen = await render();
  await fireEvent.press(screen.getByLabelText(screen.t('feed.comment.ph')));
  expect(props.comments.load).toHaveBeenCalledWith('a');
  await fireEvent.press(screen.getByTestId('screen-back'));
  expect(props.onBack).toHaveBeenCalled();
  await fireEvent.press(screen.getByText(screen.t('feed.tiles.back')));
  expect(props.onOpenPost).toHaveBeenLastCalledWith(null);
  expect(screen.queryByTestId('screen-back')).toBeNull();
});

it('V0-F20-AC-13 the first photo asks for consent: later keeps the feed open with no picker, and agreeing records it once and opens the picker', async () => {
  const { props, render } = setup({ status: 'ready', posts: [post('a')], next: null }, { consented: false });
  const screen = await render();
  await fireEvent.press(screen.getByText(screen.t('feed.new')));
  expect(screen.getByText(screen.t('feed.consent.store'))).toBeTruthy();
  expect(screen.getByText(screen.t('feed.consent.partner'))).toBeTruthy();
  await fireEvent.press(screen.getByText(screen.t('common.later')));
  await waitFor(() => expect(screen.queryByText(screen.t('feed.consent.store'))).toBeNull());
  expect(screen.getByLabelText(screen.t('feed.photo.a11y', { name: '도담' }))).toBeTruthy();
  expect(props.onConsent).not.toHaveBeenCalled();
  expect(props.pick).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(screen.t('feed.new')));
  await fireEvent.press(screen.getByText(screen.t('feed.consent.agree')));
  await waitFor(() => expect(props.pick).toHaveBeenCalled());
  expect(props.onConsent).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByText(screen.t('feed.consent.store'))).toBeNull());
});

it('V0-F20-AC-13 a consent that could not be saved says so and opens no picker', async () => {
  const { props, render } = setup({ status: 'ready', posts: [], next: null }, { consented: false, onConsent: jest.fn(async () => { throw new Error('offline'); }) });
  const screen = await render();
  await fireEvent.press(screen.getByText(screen.t('feed.empty.cta')));
  await fireEvent.press(screen.getByText(screen.t('feed.consent.agree')));
  expect(await screen.findByText(screen.t('feed.consent.err'))).toBeTruthy();
  expect(props.pick).not.toHaveBeenCalled();
});

describe('loading skeletons', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const shown = () => act(async () => { jest.advanceTimersByTime(SKELETON_DELAY_MS); });
  it('the list shows a post-shaped skeleton while the first page loads, and a next-page one at the end', async () => {
    const first = await setup({ status: 'loading', posts: [], next: null }).render(); await shown();
    expect(first.getByRole('progressbar', { name: first.t('state.loading') })).toBeTruthy();
    const more = await setup({ status: 'loadingMore', posts: [post('a')], next: 'cursor' }).render(); await shown();
    expect(more.getByRole('progressbar', { name: more.t('state.loading') })).toBeTruthy();
  });
  it.each([['feed tab', FeedPageSkeleton], ['date tiles', TilesSkeleton], ['comments', CommentsSkeleton]])('the %s skeleton is announced as loading', async (_name, Skeleton) => {
    const screen = await renderWithI18n(<Skeleton />); await shown();
    expect(screen.getByRole('progressbar', { name: screen.t('state.loading') })).toBeTruthy();
  });
});
