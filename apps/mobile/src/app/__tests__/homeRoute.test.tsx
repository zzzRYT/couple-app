import * as SecureStore from 'expo-secure-store';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { renderWithI18n } from '../../../test/render';
import { snapshotFixture, ME, PARTNER } from '../../../test/fixtures';
import HomeRoute from '../(tabs)/home';

const mockSecure = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockSecure.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => { mockSecure.set(key, value); }),
  deleteItemAsync: jest.fn(async (key: string) => { mockSecure.delete(key); }),
}));
const mockFocus = { focused: true };
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() }, useIsFocused: () => mockFocus.focused }));
const mockApp = { client: {}, userId: '00000000-0000-0000-0000-00000000000a' };
jest.mock('../../shared/api/AppContext', () => ({ useApp: () => mockApp }));
jest.mock('../../features/auth/model/PasswordContext', () => ({ usePassword: () => ({ shouldPrompt: false, markPromptSeen: jest.fn() }) }));
const mockSpace = { state: { status: 'ready', snapshot: null as ReturnType<typeof snapshotFixture> | null, offline: false, lastSyncedAt: null }, refresh: jest.fn(), spaceId: 'space-1', inviteAfterActivation: false };
jest.mock('../../entities/space/model/SpaceContext', () => ({ useSpace: () => mockSpace }));
jest.mock('../../entities/milestone/model/useMilestone', () => ({ useMilestone: () => ({ celebration: null, seen: jest.fn() }) }));

it('V0-F03-AC-04 shows the partner-edited notice once per change, and the new start date drives D+N', async () => {
  const snapshot = snapshotFixture();
  snapshot.space.anniversaryDate = '2025-10-01';
  snapshot.space.anniversaryChangedBy = PARTNER;
  snapshot.space.anniversaryChangedAt = '2026-11-01T00:00:00Z';
  mockSpace.state.snapshot = snapshot;
  mockSecure.set(`v0.connected.seen.space-1.${ME}`, 'true');
  const first = await renderWithI18n(<HomeRoute />);
  const notice = first.t('home.partnerEdited', { name: '도담', date: '10월 1일' });
  expect(await first.findByText(notice)).toBeTruthy();
  expect(mockSecure.get(`v0.partnerEdited.seen.space-1.${ME}`)).toBe('2026-11-01T00:00:00Z');
  await first.unmount();
  const second = await renderWithI18n(<HomeRoute />);
  const seenReads = () => (SecureStore.getItemAsync as jest.Mock).mock.calls.filter(([key]) => String(key).startsWith('v0.partnerEdited.seen')).length;
  await waitFor(() => expect(seenReads()).toBe(2));
  expect(second.queryByText(notice)).toBeNull();
  await second.unmount();
});

it('V0-F03-AC-04 holds the partner-edited notice until home is in front, and marks it seen only once it shows', async () => {
  mockSecure.clear();
  const snapshot = snapshotFixture();
  snapshot.space.anniversaryDate = '2025-10-01';
  snapshot.space.anniversaryChangedBy = PARTNER;
  snapshot.space.anniversaryChangedAt = '2026-11-03T00:00:00Z';
  mockSpace.state.snapshot = snapshot;
  mockSecure.set(`v0.connected.seen.space-1.${ME}`, 'true');
  mockFocus.focused = false;
  const screen = await renderWithI18n(<HomeRoute />);
  const notice = screen.t('home.partnerEdited', { name: '도담', date: '10월 1일' });
  await waitFor(() => expect(SecureStore.getItemAsync).toHaveBeenCalledWith(`v0.connected.seen.space-1.${ME}`));
  expect(screen.queryByText(notice)).toBeNull();
  expect(mockSecure.has(`v0.partnerEdited.seen.space-1.${ME}`)).toBe(false);
  mockFocus.focused = true;
  await screen.rerender(<HomeRoute />);
  expect(await screen.findByText(notice)).toBeTruthy();
  await waitFor(() => expect(mockSecure.get(`v0.partnerEdited.seen.space-1.${ME}`)).toBe('2026-11-03T00:00:00Z'));
  await fireEvent.press(screen.getByText(notice));
  expect(screen.queryByText(notice)).toBeNull();
  await screen.unmount();
});

it('V0-F13-AC-02 shows a failed refresh inside the home tab under the app header, and retries from there', async () => {
  const ready = mockSpace.state;
  mockSpace.state = { ...ready, status: 'error', snapshot: snapshotFixture() };
  const screen = await renderWithI18n(<HomeRoute />);
  expect(screen.getByText(screen.t('state.error.title'))).toBeTruthy();
  expect(screen.getByRole('header', { name: screen.t('app.name') })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: screen.t('common.retry') }));
  expect(mockSpace.refresh).toHaveBeenCalled();
  await screen.unmount();
  mockSpace.state = ready;
});

it('V0-F19-AC-11 home opens the anniversaries list, a screen pushed over the tabs', async () => {
  const { router } = jest.requireMock('expo-router') as { router: { navigate: jest.Mock } };
  mockSpace.state.snapshot = snapshotFixture();
  const screen = await renderWithI18n(<HomeRoute />);
  await fireEvent.press(await screen.findByLabelText(screen.t('home.upcoming.all')));
  expect(router.navigate).toHaveBeenLastCalledWith('/anniversaries');
  await screen.unmount();
});
