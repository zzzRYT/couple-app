import { useState } from 'react';
import { Alert } from 'react-native';
import { fireEvent, waitFor, within } from '@testing-library/react-native';
import { ApiError } from '../../../shared/api/errors';
import { commentFixture, eventFixture, ME, PARTNER } from '../../../../test/fixtures';
import { renderWithI18n } from '../../../../test/render';
import { notificationPermission, requestNotificationPermission } from '../../../entities/notification/model/permissions';
import { CalendarScreen } from '../ui/CalendarScreen';
import { EventEdit } from '../ui/EventEdit';

jest.mock('rn-emoji-keyboard', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return function Picker({ open, onEmojiSelected }: { open: boolean; onEmojiSelected: (value: { emoji: string }) => void }) {
    return open ? <><Pressable accessibilityRole="button" onPress={() => onEmojiSelected({ emoji: '😀' })}><Text>😀</Text></Pressable><Pressable accessibilityRole="button" onPress={() => onEmojiSelected({ emoji: '❤️' })}><Text>❤️</Text></Pressable></> : null;
  };
});
jest.mock('../../../entities/notification/model/permissions', () => ({ notificationPermission: jest.fn(async () => 'granted'), requestNotificationPermission: jest.fn(async () => true) }));
const events = [
  eventFixture({ id: 'dinner', title: '저녁 데이트', time: '19:00', endTime: '21:00', ownerId: null, createdBy: ME }),
  eventFixture({ id: 'ikea', title: '이케아 장보기', ownerId: null, createdBy: PARTNER, updatedBy: ME }),
  eventFixture({ id: 'gym', title: '헬스장 등록', time: '08:00', ownerId: PARTNER, createdBy: PARTNER, updatedBy: PARTNER }),
];
const anniversaries = { startDate: '2026-06-01', timeZone: 'Asia/Seoul', me: { birthday: null }, partner: null, customs: [] };
const screenProps = { events, anniversaries, eventComments: [], me: ME, meName: '나리', partner: '도담', today: '2026-11-25', offline: false, onAdd: jest.fn(), onEvent: jest.fn(), posts: new Map(), onMonth: jest.fn(), onPost: jest.fn(), onAnniversaries: jest.fn(), onOccurrence: jest.fn() };

describe('CalendarScreen', () => {
  it('V0-F19-AC-01 V0-F03-AC-05 shows the month, today with its events, and moves between months', async () => {
    const screen = await renderWithI18n(<CalendarScreen {...screenProps} />);
    expect(screen.getByText('2026년 11월')).toBeTruthy();
    expect(screen.getByLabelText(screen.t('cal.a11y.day.by', { date: '11월 25일 수요일', n: 3, names: '함께 2, 도담 1' })).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText(screen.t('cal.a11y.day', { date: '11월 24일 화요일', n: 0 }))).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(screen.t('cal.next')));
    expect(screen.getByText('2026년 12월')).toBeTruthy();
    expect(screen.getByText(screen.t('cal.empty'))).toBeTruthy();
    await fireEvent.press(screen.getByText(screen.t('cal.today')));
    expect(screen.getByText('2026년 11월')).toBeTruthy();
  });
  it('V0-F19-AC-08 marks anniversaries on their days and lists them above the events', async () => {
    const onAdd = jest.fn(), onEvent = jest.fn();
    const screen = await renderWithI18n(<CalendarScreen {...screenProps} onAdd={onAdd} onEvent={onEvent} anniversaries={{ ...anniversaries, customs: [{ id: 'met', title: '첫 만남', date: '2020-11-25', repeat: 'yearly' }] }} />);
    expect(screen.getByTestId('day-2026-11-25').props.accessibilityLabel).toBe(`${screen.t('cal.a11y.day.by', { date: '11월 25일 수요일', n: 3, names: '함께 2, 도담 1' })}, 첫 만남`);
    expect(screen.getByTestId('day-2026-11-11').props.accessibilityLabel).toBe(`${screen.t('cal.a11y.day', { date: '11월 11일 수요일', n: 0 })}, ${screen.t('anniv.pepero')}`);
    const row = screen.getByLabelText(screen.t('anniv.row.a11y', { title: '첫 만남', date: '2026년 11월 25일 (수)', left: screen.t('dday.today') }));
    await fireEvent.press(row);
    expect(onAdd).not.toHaveBeenCalled(); expect(onEvent).not.toHaveBeenCalled();
    expect(screen.getByText('이케아 장보기')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.by.me') }));
    expect(screen.getByText('첫 만남')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(screen.t('cal.next')));
    await fireEvent.press(screen.getByTestId('day-2026-12-25'));
    expect(screen.getByText(screen.t('anniv.christmas'))).toBeTruthy();
    expect(screen.getByText(screen.t('cal.empty.me'))).toBeTruthy();
  });
  it('V0-F19-AC-01 filters the grid and the day list to one owner, whoever added the event', async () => {
    const screen = await renderWithI18n(<CalendarScreen {...screenProps} />);
    expect(screen.getByRole('button', { name: screen.t('cal.filter.all') }).props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByRole('button', { name: '도담' }));
    expect(screen.getByRole('button', { name: '도담' }).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText(screen.t('cal.a11y.day.by', { date: '11월 25일 수요일', n: 1, names: '도담 1' }))).toBeTruthy();
    expect(screen.queryByText('이케아 장보기')).toBeNull();
    expect(screen.getByText('헬스장 등록')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.owner.together') }));
    expect(screen.getByLabelText(screen.t('cal.a11y.day.by', { date: '11월 25일 수요일', n: 2, names: '함께 2' }))).toBeTruthy();
    expect(screen.getByText('이케아 장보기')).toBeTruthy();
    expect(screen.queryByText('헬스장 등록')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.by.me') }));
    expect(screen.getByLabelText(screen.t('cal.a11y.day', { date: '11월 25일 수요일', n: 0 }))).toBeTruthy();
    expect(screen.getByText(screen.t('cal.empty.me'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.owner.together') }));
    await fireEvent.press(screen.getByTestId('day-2026-11-24'));
    expect(screen.getByText(screen.t('cal.empty.together'))).toBeTruthy();
  });
  it('V0-F19-AC-02 V0-F19-AC-04 lists the chosen day all-day first, then by time, each with whose plan it is next to who added and who last edited it', async () => {
    const onEvent = jest.fn();
    const screen = await renderWithI18n(<CalendarScreen {...screenProps} onEvent={onEvent} />);
    const rows = screen.getAllByLabelText(/, (도담님이|내가) 추가/).map((row) => row.props.accessibilityLabel);
    expect(rows).toEqual([
      screen.t('cal.a11y.event', { time: screen.t('cal.allDay'), title: '이케아 장보기', owner: screen.t('cal.owner.together.long'), name: `${screen.t('cal.added', { name: '도담' })}, ${screen.t('cal.edited.me')}` }),
      screen.t('cal.a11y.event', { time: '오전 8:00', title: '헬스장 등록', owner: screen.t('cal.owner.partner', { name: '도담' }), name: screen.t('cal.added', { name: '도담' }) }),
      screen.t('cal.a11y.event', { time: '오후 7:00 – 오후 9:00', title: '저녁 데이트', owner: screen.t('cal.owner.together.long'), name: screen.t('cal.added.me') }),
    ]);
    const ikea = within(screen.getByLabelText(rows[0]!));
    expect(ikea.getByText(screen.t('cal.owner.together'))).toBeTruthy();
    expect(ikea.getByText(`${screen.t('cal.allDay')} · 도담님이 추가 · 내가 수정`)).toBeTruthy();
    expect(within(screen.getByLabelText(rows[1]!)).getByText('도담')).toBeTruthy();
    await fireEvent.press(screen.getByText('헬스장 등록'));
    expect(onEvent).toHaveBeenCalledWith(events[2]);
  });
  it('V0-F19-AC-07 keeps cached events visible offline and locks adding', async () => {
    const onAdd = jest.fn();
    const screen = await renderWithI18n(<CalendarScreen {...screenProps} offline onAdd={onAdd} />);
    expect(screen.getByText('저녁 데이트')).toBeTruthy();
    expect(screen.getByLabelText(screen.t('cal.add')).props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('day-2026-11-24'));
    await fireEvent.press(screen.getByText(screen.t('cal.add')));
    expect(onAdd).not.toHaveBeenCalled();
  });
  it('V0-F19-AC-09 adds the comment count to the day row of an event that has comments', async () => {
    const screen = await renderWithI18n(<CalendarScreen {...screenProps} eventComments={[commentFixture({ id: 'c1', eventId: 'ikea' }), commentFixture({ id: 'c2', eventId: 'ikea', createdBy: ME })]} />);
    const count = screen.t('cal.comment.count', { n: 2 });
    const ikea = screen.getByLabelText(`${screen.t('cal.a11y.event', { time: screen.t('cal.allDay'), title: '이케아 장보기', owner: screen.t('cal.owner.together.long'), name: `${screen.t('cal.added', { name: '도담' })}, ${screen.t('cal.edited.me')}` })}, ${count}`);
    expect(within(ikea).getByText(`${screen.t('cal.allDay')} · 도담님이 추가 · 내가 수정 · ${count}`)).toBeTruthy();
    expect(screen.queryAllByText(new RegExp(count))).toHaveLength(1);
  });
});

const sheetProps = { date: '2026-11-25', me: ME, meName: '나리', partner: '도담', partnerId: PARTNER, timeZone: 'Asia/Seoul', offline: false, comments: [], reactions: [], toggleReaction: jest.fn(), addComment: jest.fn(), removeComment: jest.fn(), remove: jest.fn(), reload: jest.fn(), onClose: jest.fn(), onGone: jest.fn(), onSaved: jest.fn() };
const saveButton = (screen: Awaited<ReturnType<typeof renderWithI18n>>) => screen.getByRole('button', { name: screen.t('common.save') });
describe('EventEdit', () => {
  it('V0-F19-AC-03 keeps save off without a title or with an end before the start, and sends a timed event', async () => {
    const save = jest.fn(async () => undefined); const onSaved = jest.fn();
    const screen = await renderWithI18n(<EventEdit {...sheetProps} save={save} onSaved={onSaved} />);
    expect(screen.getByText(screen.t('cal.new.title'))).toBeTruthy();
    expect(screen.queryByText(/추가한 일정/)).toBeNull();
    expect(saveButton(screen).props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(screen.t('edit.field.title')), 'x'.repeat(21));
    expect(screen.getByText(screen.t('edit.err.title.long'))).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(screen.t('edit.field.title')), ' 저녁 데이트 ');
    await fireEvent.press(saveButton(screen));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('saved', '2026-11-25'));
    expect((save.mock.calls[0] as unknown[]).slice(0, 2)).toEqual([{ title: '저녁 데이트', date: '2026-11-25', endDate: null, time: '19:00', endTime: null, alert: 'none', ownerId: null }, undefined]);
    const late = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({ time: '19:00', endTime: '18:00' })} save={save} />);
    expect(late.getByText(late.t('cal.err.end'))).toBeTruthy();
    expect(saveButton(late).props.accessibilityState.disabled).toBe(true);
  });
  it('V0-F19-AC-03 offers only the all-day alerts once 종일 is on, and resets one that no longer fits', async () => {
    const save = jest.fn(async () => undefined);
    const screen = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({ time: '19:00', alert: '5m' })} save={save} />);
    await fireEvent.press(screen.getByRole('switch', { name: screen.t('cal.allDay') }));
    expect(screen.queryByText(screen.t('cal.field.start'))).toBeNull();
    await fireEvent.press(screen.getByLabelText(`${screen.t('edit.field.notify')}, ${screen.t('cal.alert.none')}`));
    expect(screen.getAllByRole('radio').map((row) => row.props.accessibilityLabel)).toEqual([screen.t('cal.owner.together'), screen.t('cal.by.me'), '도담', screen.t('cal.alert.none'), screen.t('cal.alert.allDay.at'), screen.t('cal.alert.allDay.1d')]);
    await fireEvent.press(screen.getByRole('radio', { name: screen.t('cal.alert.allDay.1d') }));
    await fireEvent.press(saveButton(screen));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect((save.mock.calls[0] as unknown[]).slice(0, 2)).toEqual([{ title: '저녁 데이트', date: '2026-11-25', endDate: null, time: null, endTime: null, alert: '1d', ownerId: null }, 1]);
  });
  it('V0-F19-AC-03 asks whose plan it is right under the title, starts at 함께, and sends the owner picked', async () => {
    const save = jest.fn(async () => undefined);
    const screen = await renderWithI18n(<EventEdit {...sheetProps} save={save} />);
    expect(screen.getByLabelText(screen.t('cal.owner')).props.accessibilityRole).toBe('radiogroup');
    expect(screen.getAllByRole('radio').map((radio) => [radio.props.accessibilityLabel, radio.props.accessibilityState.selected])).toEqual([[screen.t('cal.owner.together'), true], [screen.t('cal.by.me'), false], ['도담', false]]);
    await fireEvent.changeText(screen.getByLabelText(screen.t('edit.field.title')), '헬스장 등록');
    await fireEvent.press(screen.getByRole('radio', { name: '도담' }));
    expect(screen.getByRole('radio', { name: '도담' }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(saveButton(screen));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect((save.mock.calls[0] as unknown[])[0]).toMatchObject({ title: '헬스장 등록', ownerId: PARTNER });
    const unpaired = await renderWithI18n(<EventEdit {...sheetProps} partner={null} partnerId={null} save={jest.fn()} />);
    expect(unpaired.getAllByRole('radio').map((radio) => radio.props.accessibilityLabel)).toEqual([unpaired.t('cal.owner.together'), unpaired.t('cal.by.me')]);
  });
  it('V0-F19-AC-04 changing whose plan it is keeps who added it and counts as an unsaved change', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined); const save = jest.fn(async () => undefined);
    const screen = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({ ownerId: PARTNER, createdBy: PARTNER, updatedBy: PARTNER, version: 2 })} save={save} />);
    expect(screen.getByRole('radio', { name: '도담' }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: screen.t('cal.by.me') }));
    expect(screen.getByText(screen.t('cal.detail.added', { name: '도담', date: '11월 20일' }))).toBeTruthy();
    await fireEvent.press(screen.getByText(screen.t('common.cancel')));
    expect(alert.mock.calls[0]![0]).toBe(screen.t('edit.discard.title'));
    await fireEvent.press(saveButton(screen));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect((save.mock.calls[0] as unknown[]).slice(0, 2)).toEqual([expect.objectContaining({ ownerId: ME }), 2]);
    alert.mockRestore();
  });
  it('V0-F19-AC-05 asks for permission when an alert is chosen and says when this phone will stay silent', async () => {
    (notificationPermission as jest.Mock).mockResolvedValue('undetermined'); (requestNotificationPermission as jest.Mock).mockResolvedValue(false);
    const screen = await renderWithI18n(<EventEdit {...sheetProps} save={jest.fn()} />);
    expect(screen.getByText(screen.t('cal.alert.note'))).toBeTruthy();
    expect(screen.queryByText(screen.t('cal.alert.denied'))).toBeNull();
    await fireEvent.press(screen.getByLabelText(`${screen.t('edit.field.notify')}, ${screen.t('cal.alert.none')}`));
    await fireEvent.press(screen.getByRole('radio', { name: screen.t('cal.alert.30m') }));
    await waitFor(() => expect(screen.getByText(screen.t('cal.alert.denied'))).toBeTruthy());
    expect(requestNotificationPermission).toHaveBeenCalled();
    (notificationPermission as jest.Mock).mockResolvedValue('granted');
  });
  it('V0-F19-AC-04 lets me edit or delete the partner\'s event and shows who added it and who last edited it', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined); const remove = jest.fn(async () => undefined); const onSaved = jest.fn();
    const screen = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({ createdBy: PARTNER, updatedBy: ME, updatedAt: '2026-11-25T03:00:00Z', version: 3 })} remove={remove} onSaved={onSaved} save={jest.fn()} />);
    expect(screen.getByText(screen.t('cal.detail.added', { name: '도담', date: '11월 20일' }))).toBeTruthy();
    expect(screen.getByText(screen.t('cal.detail.edited.me', { date: '11월 25일' }))).toBeTruthy();
    await fireEvent.press(screen.getByText(screen.t('cal.delete')));
    expect(alert.mock.calls[0]![0]).toBe(screen.t('cal.delete.title'));
    (alert.mock.calls[0]![2] as { style?: string; onPress?: () => void }[]).find((button) => button.style === 'destructive')!.onPress!();
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('deleted', '2026-11-25'));
    expect((remove.mock.calls[0] as unknown[])[0]).toBe(3);
    const mine = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({})} save={jest.fn()} />);
    expect(mine.getByText(mine.t('cal.detail.added.me', { date: '11월 20일' }))).toBeTruthy();
    expect(mine.queryByText(/마지막 수정/)).toBeNull();
    alert.mockRestore();
  });
  it('V0-F19-AC-06 reloads on a stale edit and leaves when the partner deleted the event', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const stale = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({})} save={jest.fn().mockRejectedValue(new ApiError(409, 'VERSION_CONFLICT'))} reload={jest.fn().mockResolvedValue(eventFixture({ title: '최신', version: 2 }))} />);
    await fireEvent.press(saveButton(stale));
    await waitFor(() => expect(stale.getByDisplayValue('최신')).toBeTruthy());
    expect(alert).toHaveBeenCalledWith(stale.t('edit.conflict.title', { name: '도담' }), stale.t('edit.conflict.body'), [{ text: stale.t('common.ok') }]);
    const onGone = jest.fn();
    const gone = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({})} onGone={onGone} save={jest.fn().mockRejectedValue(new ApiError(404, 'NOT_FOUND', { gone: true }))} />);
    await fireEvent.press(saveButton(gone));
    await waitFor(() => expect(alert).toHaveBeenCalledWith(gone.t('cal.gone.title'), gone.t('cal.gone.body', { name: '도담' }), [expect.objectContaining({ text: gone.t('common.ok') })]));
    (alert.mock.calls.at(-1)![2] as { onPress?: () => void }[])[0]!.onPress!();
    expect(onGone).toHaveBeenCalled();
    alert.mockRestore();
  });
  it('V0-F19-AC-07 locks saving and deleting offline', async () => {
    const save = jest.fn();
    const screen = await renderWithI18n(<EventEdit {...sheetProps} offline initial={eventFixture({})} save={save} />);
    expect(saveButton(screen).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: screen.t('cal.delete') }).props.accessibilityState.disabled).toBe(true);
  });
});

describe('EventEdit comments', () => {
  const thread = [commentFixture({ id: 'theirs', body: '좋아!', createdBy: PARTNER }), commentFixture({ id: 'mine', body: '7시에 보자', createdBy: ME, createdAt: '2026-11-21T11:30:00Z' })];
  it('V0-F19-AC-09 lists the thread with who wrote each comment and when, and sends a trimmed comment', async () => {
    const addComment = jest.fn(async () => undefined);
    const screen = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({})} comments={thread} addComment={addComment} save={jest.fn()} />);
    expect(screen.getByText(screen.t('cal.comment.title', { n: 2 }))).toBeTruthy();
    expect(screen.getByLabelText(screen.t('cal.comment.a11y', { name: '도담', time: '11월 21일 오후 7:05', body: '좋아!' }))).toBeTruthy();
    expect(screen.getByLabelText(screen.t('cal.comment.a11y', { name: '나리', time: '11월 21일 오후 8:30', body: '7시에 보자' }))).toBeTruthy();
    const send = screen.getByRole('button', { name: screen.t('cal.comment.send') });
    expect(send.props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(screen.t('cal.comment.ph')), 'x'.repeat(201));
    expect(screen.getByText(screen.t('cal.comment.err.long'))).toBeTruthy();
    expect(screen.getByRole('button', { name: screen.t('cal.comment.send') }).props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(screen.t('cal.comment.ph')), '  나도 좋아  ');
    await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.comment.send') }));
    await waitFor(() => expect(screen.getByLabelText(screen.t('cal.comment.ph')).props.value).toBe(''));
    expect((addComment.mock.calls[0] as unknown[])[0]).toBe('나도 좋아');
    await fireEvent.press(screen.getByText(screen.t('common.cancel')));
    expect(sheetProps.onClose).toHaveBeenCalled();
  });
  it('V0-F19-AC-09 shows an empty thread, keeps sending off offline, and only on an existing event', async () => {
    const empty = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({})} save={jest.fn()} />);
    expect(empty.getByText(empty.t('cal.comment.empty'))).toBeTruthy();
    const offline = await renderWithI18n(<EventEdit {...sheetProps} offline initial={eventFixture({})} comments={thread} save={jest.fn()} />);
    await fireEvent.changeText(offline.getByLabelText(offline.t('cal.comment.ph')), '보내줘');
    expect(offline.getByRole('button', { name: offline.t('cal.comment.send') }).props.accessibilityState.disabled).toBe(true);
    expect(offline.getByRole('button', { name: offline.t('cal.comment.delete') }).props.accessibilityState.disabled).toBe(true);
    const created = await renderWithI18n(<EventEdit {...sheetProps} save={jest.fn()} />);
    expect(created.queryByText(created.t('cal.comment.empty'))).toBeNull();
  });
  it('V0-F19-AC-09 keeps the draft and says so when sending fails, and leaves when the event is gone', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const failed = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({})} addComment={jest.fn().mockRejectedValue(new TypeError('network'))} save={jest.fn()} />);
    await fireEvent.changeText(failed.getByLabelText(failed.t('cal.comment.ph')), '좋아');
    await fireEvent.press(failed.getByRole('button', { name: failed.t('cal.comment.send') }));
    await waitFor(() => expect(failed.getByText(failed.t('cal.comment.err'))).toBeTruthy());
    expect(failed.getByLabelText(failed.t('cal.comment.ph')).props.value).toBe('좋아');
    const gone = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({})} addComment={jest.fn().mockRejectedValue(new ApiError(404, 'NOT_FOUND', { gone: true }))} save={jest.fn()} />);
    await fireEvent.changeText(gone.getByLabelText(gone.t('cal.comment.ph')), '좋아');
    await fireEvent.press(gone.getByRole('button', { name: gone.t('cal.comment.send') }));
    await waitFor(() => expect(alert).toHaveBeenCalledWith(gone.t('cal.gone.title'), gone.t('cal.gone.body', { name: '도담' }), [expect.objectContaining({ text: gone.t('common.ok') })]));
    alert.mockRestore();
  });
  it('V0-F19-AC-10 lets me delete only my own comment after a confirm, and treats an already deleted one as done', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const confirm = () => (alert.mock.calls.at(-1)![2] as { style?: string; onPress?: () => void }[]).find((button) => button.style === 'destructive')!.onPress!();
    const removeComment = jest.fn().mockRejectedValueOnce(new ApiError(404, 'NOT_FOUND')).mockRejectedValueOnce(new ApiError(500, 'INTERNAL'));
    const screen = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({})} comments={thread} removeComment={removeComment} save={jest.fn()} />);
    expect(screen.getAllByRole('button', { name: screen.t('cal.comment.delete') })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.comment.delete') }));
    expect(alert.mock.calls.at(-1)![0]).toBe(screen.t('cal.comment.delete.title'));
    confirm();
    await waitFor(() => expect(removeComment).toHaveBeenCalledTimes(1));
    expect((removeComment.mock.calls[0] as unknown[])[0]).toBe('mine');
    expect(screen.queryByText(screen.t('edit.delete.err'))).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.comment.delete') }));
    confirm();
    await waitFor(() => expect(screen.getByText(screen.t('edit.delete.err'))).toBeTruthy());
    alert.mockRestore();
  });
});

describe('CalendarScreen feed posts and anniversaries', () => {
  const photo = (id: string, authorId: string, caption: string) => ({ id, authorId, caption, photoUrl: `https://example.invalid/${id}.jpg`, width: 1080, height: 1350, createdAt: '2026-11-25T03:00:00+00:00', postDate: '2026-11-25', likeCount: 0, likedByMe: false, commentCount: 0 });
  const posts = new Map([['2026-11-25', [photo('p2', PARTNER, '바다 보러 간 날'), photo('p1', ME, '')]]]);
  const met = { id: 'met', title: '첫 만남', date: '2020-11-25', repeat: 'yearly' as const };

  it('V0-F20-AC-12 marks a day that has feed posts, lists them on the chosen day, and opens the tapped post', async () => {
    const onPost = jest.fn(), onMonth = jest.fn();
    const screen = await renderWithI18n(<CalendarScreen {...screenProps} posts={posts} onPost={onPost} onMonth={onMonth} />);
    expect(onMonth).toHaveBeenLastCalledWith('2026-11');
    expect(screen.getByTestId('day-posts-2026-11-25')).toBeTruthy();
    expect(screen.queryByTestId('day-posts-2026-11-24')).toBeNull();
    expect(screen.getByTestId('day-2026-11-25').props.accessibilityLabel).toContain(screen.t('cal.a11y.posts', { n: 2 }));
    await fireEvent.press(screen.getByLabelText(screen.t('feed.row.a11y', { name: '도담', caption: '바다 보러 간 날' })));
    expect(onPost).toHaveBeenCalledWith(expect.objectContaining({ id: 'p2' }));
    expect(screen.getByLabelText(screen.t('feed.row.a11y', { name: '나리', caption: '' }))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('day-2026-11-24'));
    expect(screen.queryByLabelText(screen.t('feed.row.a11y', { name: '도담', caption: '바다 보러 간 날' }))).toBeNull();
    await screen.unmount();
    const many = new Map([['2026-11-25', ['p5', 'p4', 'p3', 'p2', 'p1'].map((id) => photo(id, PARTNER, id))]]);
    const busy = await renderWithI18n(<CalendarScreen {...screenProps} posts={many} onPost={onPost} onMonth={onMonth} />);
    expect(busy.queryByLabelText(busy.t('feed.row.a11y', { name: '도담', caption: 'p2' }))).toBeNull();
    await fireEvent.press(busy.getByText(busy.t('cal.posts.more', { n: 2 })));
    expect(onPost).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'p2' }));
    await busy.unmount();
    const screen2 = await renderWithI18n(<CalendarScreen {...screenProps} posts={posts} onPost={onPost} onMonth={onMonth} />);
    await fireEvent.press(screen2.getByLabelText(screen2.t('cal.next')));
    expect(onMonth).toHaveBeenLastCalledWith('2026-12');
  });

  it('V0-F19-AC-11 leads from the calendar to the anniversaries list and to one anniversary', async () => {
    const onAnniversaries = jest.fn(), onOccurrence = jest.fn();
    const screen = await renderWithI18n(<CalendarScreen {...screenProps} anniversaries={{ ...anniversaries, customs: [met] }} onAnniversaries={onAnniversaries} onOccurrence={onOccurrence} />);
    await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.anniv.open') }));
    expect(onAnniversaries).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: /^첫 만남/ }));
    expect(onOccurrence).toHaveBeenCalledWith(expect.objectContaining({ title: '첫 만남', date: '2026-11-25' }));
  });
});

it('adds several reactions and removes the same reaction when tapped again', async () => {
  function Detail() {
    const [emojis, setEmojis] = useState<string[]>([]);
    return <EventEdit {...sheetProps} initial={eventFixture({})} save={jest.fn()} reactions={emojis.map((emoji) => ({ emoji, eventId: 'event', createdBy: ME }))} toggleReaction={async (emoji) => setEmojis((current) => current.includes(emoji) ? current.filter((item) => item !== emoji) : [...current, emoji])} />;
  }
  const screen = await renderWithI18n(<Detail />);
  await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.reaction.add') }));
  await fireEvent.press(screen.getByText('😀'));
  await waitFor(() => expect(screen.getByLabelText(screen.t('cal.reaction.item', { emoji: '😀', names: '나리' }))).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.reaction.add') }));
  await fireEvent.press(screen.getByText('❤️'));
  await waitFor(() => expect(screen.getByLabelText(screen.t('cal.reaction.item', { emoji: '❤️', names: '나리' }))).toBeTruthy());
  await fireEvent.press(screen.getByLabelText(screen.t('cal.reaction.item', { emoji: '😀', names: '나리' })));
  await waitFor(() => expect(screen.queryByLabelText(screen.t('cal.reaction.item', { emoji: '😀', names: '나리' }))).toBeNull());
  expect(screen.getByLabelText(screen.t('cal.reaction.item', { emoji: '❤️', names: '나리' }))).toBeTruthy();
});

describe('multi-day events', () => {
  const trip = eventFixture({ id: 'trip', title: '제주 여행', date: '2026-11-28', endDate: '2026-12-01', time: '19:00', endTime: '11:00', ownerId: PARTNER, createdBy: PARTNER });
  const dayRow = (screen: Awaited<ReturnType<typeof renderWithI18n>>, title: string) => screen.getByRole('button', { name: new RegExp(title) });

  it('V0-F19-AC-12 draws a multi-day event as a bar wrapping into the next week and month, and lists it with its full range on every covered day', async () => {
    const screen = await renderWithI18n(<CalendarScreen {...screenProps} events={[...events, trip]} />);
    // November 2026: the 28th is a Saturday, so the bar wraps into the next week; in December it starts the 1st's row, which begins on a Tuesday.
    expect(screen.getByTestId('bar-trip-2026-11-22', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('bar-trip-2026-11-29', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('bar-dinner-2026-11-22', { includeHiddenElements: true })).toBeNull();
    const range = `11/28(토) 오후 7:00 – 12/1(화) 오전 11:00 · ${screen.t('cal.nights', { nights: 3, days: 4 })}`;
    await fireEvent.press(screen.getByTestId('day-2026-11-29'));
    expect(screen.getByText(new RegExp(range.replace(/[()]/g, '\\$&')))).toBeTruthy();
    expect(dayRow(screen, '제주 여행')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: screen.t('cal.next') }));
    expect(screen.getByTestId('bar-trip-2026-12-01', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('bar-trip-2026-11-22', { includeHiddenElements: true })).toBeNull();
    await fireEvent.press(screen.getByTestId('day-2026-12-01'));
    expect(dayRow(screen, '제주 여행')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('day-2026-12-02'));
    expect(screen.queryByText(/제주 여행/)).toBeNull();
  });

  it('V0-F19-AC-12 picks an end date, says how many nights, lets the end time be earlier on a later day, and moves the whole range with the start', async () => {
    const save = jest.fn(async () => undefined);
    const screen = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({ date: '2026-11-25', endDate: '2026-11-27', time: '19:00', endTime: '11:00', alert: '1h' })} save={save} />);
    expect(screen.getByRole('button', { name: new RegExp(`^${screen.t('cal.field.endDate')}, .* · ${screen.t('cal.nights', { nights: 2, days: 3 })}$`) })).toBeTruthy();
    expect(screen.queryByText(screen.t('cal.err.end'))).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${screen.t('cal.field.startDate')}, `) }));
    await fireEvent(screen.getByRole('adjustable', { name: screen.t('space.day') }), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    await fireEvent.press(screen.getByRole('button', { name: screen.t('common.done') }));
    await fireEvent.press(saveButton(screen));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect((save.mock.calls[0] as unknown[])[0]).toMatchObject({ date: '2026-11-24', endDate: '2026-11-26', time: '19:00', endTime: '11:00' });
  });

  it('V0-F19-AC-12 blocks an end date before the start, checks the end time again on one day, and sends a one-day event without an end date', async () => {
    const save = jest.fn(async () => undefined);
    const screen = await renderWithI18n(<EventEdit {...sheetProps} initial={eventFixture({ date: '2026-11-25', endDate: '2026-11-26', time: '19:00', endTime: '11:00' })} save={save} />);
    const pickEnd = async (action: 'increment' | 'decrement') => {
      await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${screen.t('cal.field.endDate')}, `) }));
      await fireEvent(screen.getByRole('adjustable', { name: screen.t('space.day') }), 'accessibilityAction', { nativeEvent: { actionName: action } });
      await fireEvent.press(screen.getByRole('button', { name: screen.t('common.done') }));
    };
    await pickEnd('decrement');
    expect(screen.getByText(screen.t('cal.err.end'))).toBeTruthy();
    expect(screen.queryByText(new RegExp(screen.t('cal.nights', { nights: 1, days: 2 })))).toBeNull();
    expect(saveButton(screen).props.accessibilityState.disabled).toBe(true);
    await pickEnd('decrement');
    expect(screen.getByText(screen.t('cal.err.endDate'))).toBeTruthy();
    expect(saveButton(screen).props.accessibilityState.disabled).toBe(true);
    await pickEnd('increment');
    await fireEvent.press(screen.getByRole('switch', { name: screen.t('cal.allDay') }));
    expect(screen.queryByText(screen.t('cal.err.end'))).toBeNull();
    await fireEvent.press(saveButton(screen));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect((save.mock.calls[0] as unknown[])[0]).toMatchObject({ date: '2026-11-25', endDate: null, time: null, endTime: null });
  });
});
