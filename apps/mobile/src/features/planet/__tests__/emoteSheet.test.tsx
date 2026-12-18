import { act, fireEvent } from '@testing-library/react-native';
import { renderWithI18n } from '../../../test/render';
import { EmoteSheet, type PlanetEmotes } from '../EmoteLayer';

function emotes(change: Partial<PlanetEmotes> = {}) {
  return { names: { me: '감자', partner: '고구마' }, status: null, myNote: null, canReply: false, leave: jest.fn(async () => true), reply: jest.fn(async () => true), gesture: jest.fn(), ...change } as unknown as PlanetEmotes;
}

it('leaves the latest picks even when the button is pressed before the sheet re-renders', async () => {
  const value = emotes(); const onClose = jest.fn();
  const screen = await renderWithI18n(<EmoteSheet visible emotes={value} onClose={onClose} />);
  expect(screen.getByText('고구마에게 남길 말')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByLabelText('보고 싶어')); });
  await act(async () => { fireEvent.press(screen.getByLabelText('하트')); fireEvent.press(screen.getByLabelText('아루미에게 맡기기')); });
  expect(value.leave).toHaveBeenCalledWith(4, 0);
  expect(onClose).toHaveBeenCalled();
});

it('offers a one-emoji answer only when the partner note can be answered, and plays a gesture', async () => {
  const value = emotes({ canReply: true }); const onClose = jest.fn();
  const screen = await renderWithI18n(<EmoteSheet visible emotes={value} onClose={onClose} />);
  expect(screen.getByText('고구마에게 이모지로 답하기')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getAllByLabelText('하트')[0]!); });
  expect(value.reply).toHaveBeenCalledWith(0);
  await act(async () => { fireEvent.press(screen.getByLabelText('씩씩')); });
  expect(value.gesture).toHaveBeenCalledWith('fume');
  const quiet = await renderWithI18n(<EmoteSheet visible emotes={emotes()} onClose={jest.fn()} />);
  expect(quiet.queryByText('고구마에게 이모지로 답하기')).toBeNull();
});
