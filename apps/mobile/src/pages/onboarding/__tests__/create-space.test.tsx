import { act, fireEvent } from '@testing-library/react-native';
import { renderWithI18n } from '../../../../test/render';
import { CreateSpaceScreen } from '../ui/CreateSpaceScreen';
import { ApiError } from '../../../shared/api/errors';
const now = '2026-10-27T03:00:00Z';
async function setup(createSpace = jest.fn().mockResolvedValue({ spaceId: 'space-1', memberCount: 1 })) {
  const onCreated = jest.fn();
  const onOpenSpace = jest.fn();
  const screen = await renderWithI18n(<CreateSpaceScreen createSpace={createSpace} now={now} timeZone="Asia/Seoul" onCreated={onCreated} onOpenSpace={onOpenSpace} />);
  const pick = async (field: string, value: number) => {
    await fireEvent.press(screen.getByTestId('date-year'));
    await fireEvent.press(screen.getByTestId(`wheel-${field}-${value}`));
    await fireEvent.press(screen.getByRole('button', { name: screen.t('common.done') }));
  };
  const submit = () => fireEvent.press(screen.getByRole('button', { name: screen.t('space.create') }));
  return { screen, createSpace, onCreated, onOpenSpace, pick, submit };
}

it('initializes the room time zone note from the device zone', async () => {
  const { screen } = await setup();
  expect(screen.getByText(screen.t('space.tz.note', { tz: 'Asia/Seoul' }))).toBeTruthy();
});

it('offers only real dates and rejects a future date without calling the server', async () => {
  const { screen, createSpace, pick, submit } = await setup();
  await fireEvent.press(screen.getByTestId('date-year'));
  await fireEvent.press(screen.getByTestId('wheel-month-2'));
  expect(screen.getByTestId('wheel-day-28')).toBeTruthy();
  expect(screen.queryByTestId('wheel-day-29')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: screen.t('common.done') }));
  await pick('month', 12); await pick('day', 1);
  await submit();
  expect(screen.getByText(screen.t('space.date.future'))).toBeTruthy();
  expect(createSpace).not.toHaveBeenCalled();
});

it('creates the space with the chosen date and time zone', async () => {
  const { screen, createSpace, onCreated, pick, submit } = await setup();
  await pick('year', 2025); await pick('month', 6); await pick('day', 29);
  await submit();
  expect(createSpace).toHaveBeenCalledWith('2025-06-29', 'Asia/Seoul');
  expect(screen.getByText(screen.t('space.ok.title'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: screen.t('space.ok.next') }));
  expect(onCreated).toHaveBeenCalledWith('space-1');
});

it('maps ALREADY_IN_SPACE and network failures to their messages', async () => {
  const createSpace = jest.fn().mockRejectedValueOnce(new ApiError(409, 'ALREADY_IN_SPACE')).mockRejectedValueOnce(new TypeError('Network request failed'));
  const { screen, onOpenSpace, submit } = await setup(createSpace);
  await submit();
  expect(screen.getByText(screen.t('join.hasSpace.title'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: screen.t('join.hasSpace.action') }));
  expect(onOpenSpace).toHaveBeenCalled();
  await act(async () => { await submit(); });
  expect(screen.getByText(screen.t('space.err.title'))).toBeTruthy();
});


it('hides back during creation and after the space is committed', async () => {
  let finish: (value: { spaceId: string }) => void = () => {};
  const createSpace = jest.fn(() => new Promise<{ spaceId: string }>((resolve) => { finish = resolve; }));
  const screen = await renderWithI18n(<CreateSpaceScreen createSpace={createSpace} now={now} timeZone="Asia/Seoul" onCreated={jest.fn()} onOpenSpace={jest.fn()} onBack={jest.fn()} />);
  expect(screen.getByTestId('screen-back')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: screen.t('space.create') }));
  expect(screen.queryByTestId('screen-back')).toBeNull();
  await act(async () => { finish({ spaceId: 's1' }); });
  expect(screen.getByText(screen.t('space.ok.title'))).toBeTruthy();
  expect(screen.queryByTestId('screen-back')).toBeNull();
});
