import { fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderWithI18n } from '../../../test/render';
import { eventFixture, ME, PARTNER, snapshotFixture } from '../../../test/fixtures';
import { track } from '../../shared/lib/analytics';
import EventEditRoute from '../event-edit';

let mockParams: { id?: string; date?: string } = { date: '2026-11-27' };
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn() }, useLocalSearchParams: () => mockParams }));
jest.mock('../../entities/notification/model/permissions', () => ({ notificationPermission: jest.fn(async () => 'granted'), requestNotificationPermission: jest.fn(async () => true) }));
const mockApp = { client: { createEvent: jest.fn(async () => undefined), toggleEventReaction: jest.fn(async () => undefined) } };
jest.mock('../../shared/api/AppContext', () => ({ useApp: () => mockApp }));
const mockSpace = { state: { status: 'ready', snapshot: snapshotFixture(), offline: false, lastSyncedAt: null }, refresh: jest.fn(async () => undefined) };
jest.mock('../../entities/space/model/SpaceContext', () => ({ useSpace: () => mockSpace, useOptionalSpace: () => mockSpace }));
jest.mock('../../shared/lib/useNow', () => ({ useNow: () => '2026-11-25T03:00:00Z' }));

it('returns to the calendar tab already below the sheet instead of stacking another one', async () => {
  const screen = await renderWithI18n(<EventEditRoute />);
  await fireEvent.changeText(screen.getByLabelText(screen.t('edit.field.title')), '저녁 데이트');
  await fireEvent.press(screen.getByRole('button', { name: screen.t('common.save') }));
  await waitFor(() => expect(router.dismissTo).toHaveBeenCalledWith({ pathname: '/(tabs)/calendar', params: { toast: 'saved', date: '2026-11-27', at: expect.any(String) } }));
  expect(router.replace).not.toHaveBeenCalled();
  expect(track).toHaveBeenCalledWith('event_created', { nights: 0 });
});

it('counts a reaction added, not one taken back', async () => {
  mockParams = { id: 'e' };
  mockSpace.state.snapshot = { ...snapshotFixture(), events: [eventFixture()], eventReactions: [{ eventId: 'e', emoji: '😀', createdBy: ME }, { eventId: 'e', emoji: '❤️', createdBy: PARTNER }] };
  jest.mocked(track).mockClear();
  const screen = await renderWithI18n(<EventEditRoute />);
  await fireEvent.press(screen.getByLabelText(screen.t('cal.reaction.item', { emoji: '😀', names: '하루' })));
  await waitFor(() => expect(mockApp.client.toggleEventReaction).toHaveBeenCalledTimes(1));
  expect(jest.mocked(mockApp.client.toggleEventReaction).mock.calls[0]!.slice(0, 3)).toEqual(['space-1', 'e', '😀']);
  expect(track).not.toHaveBeenCalled();
  // Tapping the partner's ❤️ adds mine.
  await fireEvent.press(screen.getByLabelText(screen.t('cal.reaction.item', { emoji: '❤️', names: '도담' })));
  await waitFor(() => expect(track).toHaveBeenCalledWith('reaction_added', { target: 'event' }));
  expect(jest.mocked(track).mock.calls).toHaveLength(1);
});
