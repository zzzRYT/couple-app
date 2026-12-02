import { act } from '@testing-library/react-native';
import { renderWithI18n } from '../../../../test/render';
import { SKELETON_DELAY_MS } from '../../../shared/ui/Skeleton';
import { AnniversariesSkeleton } from '../ui/AnniversariesSkeleton';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
it('the anniversaries list skeleton is announced as loading once the delay passes', async () => {
  const screen = await renderWithI18n(<AnniversariesSkeleton />);
  await act(async () => { jest.advanceTimersByTime(SKELETON_DELAY_MS); });
  expect(screen.getByRole('progressbar', { name: screen.t('state.loading') })).toBeTruthy();
});
