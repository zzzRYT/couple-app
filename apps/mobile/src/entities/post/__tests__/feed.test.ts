import type { FeedPost } from '../../../shared/api/client';
import { canLoadMore, captionPreview, clampAspect, feedReducer, initialFeed, isDoubleTap, length, mediaHeight, mergePage, photosOf, postDate, postsByDate, thumbOf, type FeedState } from '../model/feed';

const post = (id: string, overrides: Partial<FeedPost> = {}): FeedPost => ({ id, authorId: 'me', caption: '', photoUrl: `https://example.invalid/${id}`, width: 1080, height: 1350, createdAt: '2026-11-29T00:00:00Z', postDate: '2026-11-29', likeCount: 0, likedByMe: false, commentCount: 0, ...overrides });
const ready = (posts: FeedPost[], next: string | null = null): FeedState => ({ status: 'ready', posts, next });

it('V0-F20-AC-05 reserves the photo height from the stored size, within 3:4 and 1.91:1', () => {
  expect(mediaHeight(350, 1080, 1350)).toBe(438);
  expect(mediaHeight(350, 1080, 1080)).toBe(350);
  expect(mediaHeight(350, 1000, 3000)).toBe(467);
  expect(mediaHeight(350, 6000, 1000)).toBe(183);
  expect(clampAspect(3, 4)).toBe(0.75);
  for (const [width, height] of [[0, 0], [1080, 0], [NaN, 100], [-1, 100]]) expect(mediaHeight(350, width!, height!)).toBe(350);
});

it('V0-F20-AC-14 lists every photo of a post, or the first alone from an older server', () => {
  expect(photosOf(post('a'))).toEqual([{ url: 'https://example.invalid/a', width: 1080, height: 1350 }]);
  expect(photosOf(post('b', { photos: [] }))).toEqual([{ url: 'https://example.invalid/b', width: 1080, height: 1350 }]);
  const photos = [{ url: 'u1', width: 1, height: 1 }, { url: 'u2', width: 2, height: 2 }];
  expect(photosOf(post('c', { photos }))).toBe(photos);
});

it('V0-F20-AC-04 adds a page without repeating a post that moved onto it', () => {
  expect(mergePage([post('a'), post('b')], [post('b'), post('c')]).map((item) => item.id)).toEqual(['a', 'b', 'c']);
  const more = feedReducer(ready([post('a')], 'cursor'), { type: 'more' });
  expect(more.status).toBe('loadingMore');
  expect(feedReducer(more, { type: 'loaded', page: { posts: [post('a'), post('b')], next: null }, append: true })).toEqual(ready([post('a'), post('b')]));
});

it('V0-F20-AC-04 asks for the next page only when idle and a cursor remains', () => {
  expect(canLoadMore(ready([post('a')], 'cursor'))).toBe(true);
  expect(canLoadMore(ready([post('a')], null))).toBe(false);
  for (const status of ['loading', 'refreshing', 'loadingMore', 'error'] as const) expect(canLoadMore({ status, posts: [], next: 'cursor' })).toBe(false);
  expect(feedReducer(ready([post('a')], null), { type: 'more' }).status).toBe('ready');
});

it('V0-F20-AC-10 a refresh replaces the list, and a failure keeps what is on screen', () => {
  expect(feedReducer(initialFeed, { type: 'failed' }).status).toBe('error');
  expect(feedReducer(initialFeed, { type: 'loaded', page: { posts: [], next: null }, append: false })).toEqual(ready([]));
  const refreshing = feedReducer(ready([post('a')], 'cursor'), { type: 'refresh' });
  expect(refreshing.status).toBe('refreshing');
  expect(feedReducer(refreshing, { type: 'failed' })).toEqual(ready([post('a')], 'cursor'));
  expect(feedReducer(refreshing, { type: 'loaded', page: { posts: [post('n'), post('a')], next: 'c2' }, append: false })).toEqual(ready([post('n'), post('a')], 'c2'));
  expect(feedReducer({ ...initialFeed, status: 'error' }, { type: 'refresh' }).status).toBe('loading');
});

it('V0-F20-AC-06 shows a like at once, takes the server count, and reverts on failure', () => {
  const liked = feedReducer(ready([post('a', { likeCount: 1 }), post('b')]), { type: 'liked', id: 'a', liked: true });
  expect(liked.posts[0]).toMatchObject({ likedByMe: true, likeCount: 2 });
  expect(liked.posts[1]).toMatchObject({ likedByMe: false, likeCount: 0 });
  expect(feedReducer(liked, { type: 'liked', id: 'a', liked: true }).posts[0]!.likeCount).toBe(2);
  expect(feedReducer(liked, { type: 'liked', id: 'a', liked: true, count: 5 }).posts[0]!.likeCount).toBe(5);
  expect(feedReducer(liked, { type: 'liked', id: 'a', liked: false }).posts[0]).toMatchObject({ likedByMe: false, likeCount: 1 });
  expect(feedReducer(ready([post('a')]), { type: 'liked', id: 'a', liked: false }).posts[0]!.likeCount).toBe(0);
});

it('V0-F20-AC-06 a double tap is two taps within 300ms', () => {
  expect(isDoubleTap(null, 1000)).toBe(false);
  expect(isDoubleTap(1000, 1300)).toBe(true);
  expect(isDoubleTap(1000, 1301)).toBe(false);
});

it('V0-F20-AC-02 V0-F20-AC-07 V0-F20-AC-08 a new post leads the feed, a deleted one leaves it, and comments move the count', () => {
  const added = feedReducer(ready([post('a')]), { type: 'added', post: post('n') });
  expect(added.posts.map((item) => item.id)).toEqual(['n', 'a']);
  expect(feedReducer(added, { type: 'removed', id: 'n' }).posts.map((item) => item.id)).toEqual(['a']);
  expect(feedReducer(added, { type: 'commented', id: 'a', delta: 1 }).posts[1]!.commentCount).toBe(1);
  expect(feedReducer(added, { type: 'commented', id: 'a', delta: -1 }).posts[1]!.commentCount).toBe(0);
});

it('V0-F20-AC-02 shortens a long caption and counts characters as the server does', () => {
  expect(captionPreview('짧은 글')).toEqual({ text: '짧은 글', more: false });
  const long = captionPreview('가'.repeat(126));
  expect([...long.text].length).toBe(126);
  expect(long).toMatchObject({ more: true });
  expect(long.text.endsWith('…')).toBe(true);
  expect(length('  👍🏽a  ')).toBe(3);
});

it('V0-F20-AC-12 groups a month\'s posts by their day in the space time zone', () => {
  const posts = [
    post('late', { createdAt: '2026-11-30T15:30:00+00:00', postDate: '2026-12-01' }), // 1 December in Seoul
    post('b', { createdAt: '2026-11-29T03:00:00+00:00' }),
    post('a', { createdAt: '2026-11-28T16:00:00+00:00' }), // 29 November, 01:00 in Seoul
    post('a', { createdAt: '2026-11-28T16:00:00+00:00' }),
    post('first', { createdAt: '2026-10-31T15:00:00+00:00', postDate: '2026-11-01' }), // 1 November, 00:00 in Seoul
    post('early', { createdAt: '2026-10-31T14:59:59+00:00', postDate: '2026-10-31' }), // 31 October in Seoul
  ];
  const seoul = postsByDate(posts, '2026-11');
  expect([...seoul.keys()]).toEqual(['2026-11-29', '2026-11-01']);
  expect(seoul.get('2026-11-29')!.map((item) => item.id)).toEqual(['b', 'a']);
  expect(postDate(posts[0]!)).toBe('2026-12-01');
  expect([...postsByDate(posts, '2026-11').keys()]).toEqual(['2026-11-29', '2026-11-01']);
  expect(postsByDate([], '2026-11').size).toBe(0);
});

it('tiles and rows use the small copy, and the full photo when a post has none', () => {
  expect(thumbOf(post('p', { thumbUrl: 'small' }))).toBe('small');
  expect(thumbOf(post('p'))).toBe('https://example.invalid/p');
});
