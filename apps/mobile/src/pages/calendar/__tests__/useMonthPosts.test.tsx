import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { FeedPage } from '../../../shared/api/client';
import { useMonthPosts } from '../model/useMonthPosts';

const mockRead = jest.fn<Promise<FeedPage>, [string, number, string | null, string]>();
const mockClient = { datedFeedPosts: mockRead };
jest.mock('../../../shared/api/AppContext', () => ({ useApp: () => ({ client: mockClient }) }));
jest.mock('../../../entities/space/model/SpaceContext', () => ({ useSpace: () => ({ spaceId: 'space' }) }));
const post = (id: string, postDate: string) => ({ id, postDate, createdAt: '2026-01-01T00:00:00Z', authorId: 'me', caption: '', photoUrl: 'url', width: 1, height: 1, likeCount: 0, likedByMe: false, commentCount: 0 });

afterEach(() => mockRead.mockReset());
it('loads beyond 200 photos without treating a partial month as complete', async () => {
  for (let i = 0; i < 5; i++) mockRead.mockResolvedValueOnce({ posts: Array.from({ length: 50 }, (_, n) => post(`${i}-${n}`, '2026-11-01')), next: i < 4 ? `page-${i}` : null });
  const hook = await renderHook(() => useMonthPosts('2026-11', 'Asia/Seoul', 0));
  await waitFor(() => expect(hook.result.current.status).toBe('ready'));
  expect(hook.result.current.posts.get('2026-11-01')).toHaveLength(250);
  expect(mockRead).toHaveBeenCalledTimes(5);
});
it('shows failure and ignores a response from an earlier month', async () => {
  let finish!: (page: FeedPage) => void;
  mockRead.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; })).mockRejectedValueOnce(new Error('offline'));
  const hook = await renderHook(({ month }: { month: string }) => useMonthPosts(month, 'Asia/Seoul', 0), { initialProps: { month: '2026-11' } });
  await hook.rerender({ month: '2026-12' });
  await waitFor(() => expect(hook.result.current.status).toBe('error'));
  await act(() => { finish({ posts: [post('old', '2026-11-01')], next: null }); });
  expect(hook.result.current.status).toBe('error');
  expect(hook.result.current.posts.size).toBe(0);
});
