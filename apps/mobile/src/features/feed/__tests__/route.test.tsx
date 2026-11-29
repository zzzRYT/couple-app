import { render } from '@testing-library/react-native';
import FeedRoute from '../../../app/feed';

jest.mock('expo-router', () => { const { Text } = jest.requireActual('react-native'); return { Redirect: ({ href }: { href: string }) => <Text>{href}</Text>, router: { back: jest.fn() } }; });
jest.mock('../../../config/features', () => ({ V1_FEATURES: { feed: false } }));
const mockFeedPosts = jest.fn();
jest.mock('../../../lib/AppContext', () => ({ useApp: () => ({ client: { feedPosts: mockFeedPosts } }) }));
jest.mock('../../space/SpaceContext', () => ({ useSpace: () => ({ state: { snapshot: null, offline: false, lastSyncedAt: null }, spaceId: 'space' }), useOptionalSpace: () => null }));
jest.mock('../FeedScreen', () => { const { Text } = jest.requireActual('react-native'); return { FeedScreen: () => <Text>feed</Text> }; });
jest.mock('../upload', () => ({ pickPhoto: jest.fn() }));

it('V1-F18-AC-01 redirects a direct feed route and loads nothing when the flag is off', async () => {
  const screen = await render(<FeedRoute />);
  expect(screen.getByText('/home')).toBeTruthy();
  expect(screen.queryByText('feed')).toBeNull();
  expect(mockFeedPosts).not.toHaveBeenCalled();
});
