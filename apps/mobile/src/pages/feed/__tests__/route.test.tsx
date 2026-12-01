import { useEffect as mockUseEffect } from 'react';
import { waitFor } from '@testing-library/react-native';
import FeedRoute from '../../../app/(tabs)/feed';
import { renderWithI18n } from '../../../../test/render';
import { cursorAt, PAGE_SIZE } from '../../../entities/post/model/feed';

const mockParams: { at?: string } = {};
jest.mock('expo-router', () => ({ router: { setParams: jest.fn() }, useLocalSearchParams: () => mockParams, useFocusEffect: (effect: () => void) => mockUseEffect(effect, [effect]) }));
const mockFeedPosts = jest.fn(async () => ({ posts: [], next: null }));
const mockApp = { client: { feedConsent: jest.fn(async () => ({ granted: true })), feedPosts: mockFeedPosts, datedFeedPosts: jest.fn(async () => ({ posts: [], next: null })) } };
jest.mock('../../../shared/api/AppContext', () => ({ useApp: () => mockApp }));
jest.mock('../../../entities/space/model/SpaceContext', () => ({ useSpace: () => ({ state: { snapshot: null, offline: false, lastSyncedAt: null }, spaceId: 'space' }), useOptionalSpace: () => null }));
jest.mock('../model/upload', () => ({ pickPhotos: jest.fn() }));

it('V0-F20-AC-11 the feed starts at the newest post, or at the post the calendar opened it on', async () => {
  const newest = await renderWithI18n(<FeedRoute />);
  await waitFor(() => expect(mockFeedPosts).toHaveBeenLastCalledWith('space', PAGE_SIZE, null));
  await newest.unmount();
  mockParams.at = '2026-11-25T03:00:00+00:00';
  await renderWithI18n(<FeedRoute />);
  await waitFor(() => expect(mockFeedPosts).toHaveBeenLastCalledWith('space', PAGE_SIZE, cursorAt('2026-11-25T03:00:00+00:00')));
});
