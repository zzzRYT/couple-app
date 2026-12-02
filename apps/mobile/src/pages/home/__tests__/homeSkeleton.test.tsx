import { act } from '@testing-library/react-native';
import { renderWithI18n } from '../../../../test/render';
import { SKELETON_DELAY_MS } from '../../../shared/ui/Skeleton';
import { V0HomeScreen } from '../ui/V0HomeScreen';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
it('the home tab shows the layout skeleton, announced as loading, while the snapshot is missing', async () => {
  const screen = await renderWithI18n(<V0HomeScreen state={{ status: 'loading', snapshot: null, offline: false, lastSyncedAt: null }} now="2026-11-02T03:00:00Z" onAnniversaries={jest.fn()} onRefresh={jest.fn()} onOpenInvite={jest.fn()} onHaveCode={jest.fn()} celebration={null} onSeen={jest.fn()} onHidePartnerEdited={jest.fn()} onLocalSeen={jest.fn()} />);
  expect(screen.queryByRole('progressbar')).toBeNull();
  await act(async () => { jest.advanceTimersByTime(SKELETON_DELAY_MS); });
  expect(screen.getByRole('progressbar', { name: screen.t('state.loading') })).toBeTruthy();
});
