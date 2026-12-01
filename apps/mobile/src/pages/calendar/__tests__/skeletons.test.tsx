import { act } from '@testing-library/react-native';
import { renderWithI18n } from '../../../../test/render';
import { SKELETON_DELAY_MS } from '../../../shared/ui/Skeleton';
import { CalendarSkeleton } from '../ui/CalendarSkeleton';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
it('the calendar skeleton is announced as loading once the delay passes', async () => {
  const screen = await renderWithI18n(<CalendarSkeleton />);
  expect(screen.queryByRole('progressbar')).toBeNull();
  await act(async () => { jest.advanceTimersByTime(SKELETON_DELAY_MS); });
  expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  expect(screen.getByRole('progressbar', { name: screen.t('state.loading') })).toBeTruthy();
});
