import { act } from '@testing-library/react-native';
import { renderWithI18n } from '../../../../test/render';
import { SKELETON_DELAY_MS } from '../../../shared/ui/Skeleton';
import { MeSkeleton, SettingsSkeleton } from '../ui/SettingsSkeleton';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
it.each([['settings', SettingsSkeleton], ['profile', MeSkeleton]])('the %s skeleton is announced as loading once the delay passes', async (_name, Skeleton) => {
  const screen = await renderWithI18n(<Skeleton />);
  await act(async () => { jest.advanceTimersByTime(SKELETON_DELAY_MS); });
  expect(screen.getByRole('progressbar', { name: screen.t('state.loading') })).toBeTruthy();
});
