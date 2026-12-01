import { eventFixture } from '../../../../test/fixtures';
import { addDays, alertFor, anniversariesByDate, editorOf, eventsByDate, filterEvents, monthGrid, nightsOf, ownerOf, shiftMonth, weekBars } from '../model/calendar';

const calendarEvent = (overrides: Parameters<typeof eventFixture>[0]) => eventFixture({ date: '2026-12-03', ...overrides });

it('V0-F19-AC-01 lays out the month from its weekday with today marked and each owner\'s count, together first, then me', () => {
  const events = [
    calendarEvent({ id: 'a', time: '19:00', createdBy: 'me', ownerId: 'you' }), calendarEvent({ id: 'b', createdBy: 'you', ownerId: null }),
    calendarEvent({ id: 'c', time: '08:00', createdBy: 'you', ownerId: 'you' }), calendarEvent({ id: 'd', time: '21:00', createdBy: 'me', ownerId: 'me' }),
    calendarEvent({ id: 'e', createdBy: 'me', ownerId: null }),
  ];
  const grid = monthGrid('2026-12', '2026-12-03', eventsByDate(events, '2026-12'), 'me');
  expect(grid.slice(0, 2)).toEqual([null, null]);
  expect(grid.filter(Boolean)).toHaveLength(31);
  expect(grid[2]).toMatchObject({ date: '2026-12-01', day: 1, today: false, owners: [] });
  expect(grid[4]).toEqual({ date: '2026-12-03', day: 3, today: true, owners: [{ owner: 'together', n: 2 }, { owner: 'me', n: 1 }, { owner: 'partner', n: 2 }], faces: ['together', 'me', 'partner'] });
  const partnerOnly = monthGrid('2026-12', '2026-12-03', eventsByDate(filterEvents(events, 'me', 'partner'), '2026-12'), 'me');
  expect(partnerOnly[4]).toMatchObject({ owners: [{ owner: 'partner', n: 2 }] });
  expect(filterEvents(events, 'me', 'together').map((event) => event.id)).toEqual(['b', 'e']);
});

it('V0-F19-AC-04 names the last editor only when it is the other partner, and keeps the owner apart from the author', () => {
  expect(editorOf(calendarEvent({ createdBy: 'you', updatedBy: 'me' }), 'me')).toBe('me');
  expect(editorOf(calendarEvent({ createdBy: 'me', updatedBy: 'you' }), 'me')).toBe('partner');
  expect(editorOf(calendarEvent({ createdBy: 'you', updatedBy: 'you' }), 'me')).toBeNull();
  expect(editorOf(calendarEvent({ createdBy: 'me', updatedBy: null }), 'me')).toBeNull();
  expect(editorOf(calendarEvent({ createdBy: null, updatedBy: 'me' }), 'me')).toBe('me');
  expect([ownerOf({ ownerId: null }, 'me'), ownerOf({ ownerId: 'me' }, 'me'), ownerOf({ ownerId: 'you' }, 'me'), ownerOf({ ownerId: 'gone' }, 'me')]).toEqual(['together', 'me', 'partner', 'partner']);
  expect(filterEvents([calendarEvent({ id: 'theirs', createdBy: 'me', ownerId: 'you' }), calendarEvent({ id: 'mine', createdBy: 'you', ownerId: 'me' })], 'me', 'partner').map((event) => event.id)).toEqual(['theirs']);
});

it('V0-F19-AC-02 sorts a day all-day first, then by start time, then by id', () => {
  const events = [calendarEvent({ id: 'late', time: '19:00' }), calendarEvent({ id: 'z' }), calendarEvent({ id: 'early', time: '08:00' }), calendarEvent({ id: 'a' }), calendarEvent({ id: 'other', date: '2026-12-04' })];
  expect(eventsByDate(events, '2026-12').get('2026-12-03')!.map((event) => event.id)).toEqual(['a', 'z', 'early', 'late']);
});

it('V0-F19-AC-08 places each anniversary on its day in any month, by the D-day rules', () => {
  const input = {
    startDate: '2024-02-29', timeZone: 'Asia/Seoul', me: { birthday: { month: 3, day: 1 } }, partner: { birthday: { month: 2, day: 29 } },
    customs: [{ id: 'met', title: 'Met', date: '2023-02-10', repeat: 'yearly' as const }, { id: 'trip', title: 'Trip', date: '2031-02-20', repeat: 'once' as const }],
  };
  const keys = (month: string) => Object.fromEntries([...anniversariesByDate(input, month)].map(([date, items]) => [date, items.map((item) => item.key)]));
  expect(keys('2031-02')).toEqual({
    '2031-02-10': ['custom:met:2031'], '2031-02-14': ['season:valentine:2031'], '2031-02-20': ['custom:trip'], '2031-02-28': ['y7', 'bday:partner:2031'],
  });
  expect(keys('2024-02')).toEqual({ '2024-02-10': ['custom:met:2024'], '2024-02-29': ['bday:partner:2024'] });
  expect(keys('2031-03')['2031-03-03']).toBeUndefined();
  expect(keys('2032-02')['2032-02-20']).toBeUndefined();
});

it('moves across years and resets an alert all-day events cannot use', () => {
  expect([shiftMonth('2026-12', 1), shiftMonth('2026-01', -1), shiftMonth('2026-11', 0)]).toEqual(['2027-01', '2025-12', '2026-11']);
  expect([alertFor('5m', true), alertFor('1d', true), alertFor('at', true), alertFor('5m', false)]).toEqual(['none', '1d', 'at', '5m']);
});

describe('multi-day events', () => {
  const trip = calendarEvent({ id: 'trip', date: '2026-12-24', endDate: '2026-12-26', time: '19:00', endTime: '11:00', ownerId: 'you' });
  const ids = (events: readonly { id: string }[] | undefined) => (events ?? []).map((event) => event.id);

  it('V0-F19-AC-12 counts nights and days across month and year ends', () => {
    expect([nightsOf(trip), nightsOf(calendarEvent({})), nightsOf(calendarEvent({ endDate: '2026-12-03' })), nightsOf(calendarEvent({ date: '2026-12-31', endDate: '2027-01-02' }))]).toEqual([2, 0, 0, 2]);
    expect([addDays('2026-12-31', 1), addDays('2028-03-01', -1)]).toEqual(['2027-01-01', '2028-02-29']);
  });

  it('V0-F19-AC-12 puts a multi-day event on every day it covers, first in each day, and bounds it to the shown month', () => {
    const newYear = calendarEvent({ id: 'ny', date: '2026-12-30', endDate: '2027-01-02' });
    const events = [calendarEvent({ id: 'dinner', date: '2026-12-25', time: '08:00' }), calendarEvent({ id: 'allday', date: '2026-12-25' }), trip, newYear];
    const december = eventsByDate(events, '2026-12');
    expect([ids(december.get('2026-12-23')), ids(december.get('2026-12-24')), ids(december.get('2026-12-25')), ids(december.get('2026-12-26')), ids(december.get('2026-12-27'))])
      .toEqual([[], ['trip'], ['trip', 'allday', 'dinner'], ['trip'], []]);
    expect(ids(december.get('2026-12-31'))).toEqual(['ny']);
    const january = eventsByDate(events, '2027-01');
    expect([...january.keys()]).toEqual(['2027-01-01', '2027-01-02']);
    const grid = monthGrid('2026-12', '2026-12-01', december, 'me');
    expect(grid.find((cell) => cell?.date === '2026-12-25')).toMatchObject({ owners: [{ owner: 'together', n: 2 }, { owner: 'partner', n: 1 }], faces: ['together'] });
    expect(grid.find((cell) => cell?.date === '2026-12-26')).toMatchObject({ owners: [{ owner: 'partner', n: 1 }], faces: [] });
  });

  it('V0-F19-AC-12 draws one bar per week, wrapping across weeks and months, each on the first free line', () => {
    // December 2026 starts on a Tuesday: rows are 11/29~12/5, ..., 12/20~12/26, 12/27~1/2 (blanks after the 31st).
    const grid = monthGrid('2026-12', '2026-12-01', new Map(), 'me');
    const rows = Array.from({ length: Math.ceil(grid.length / 7) }, (_, row) => grid.slice(row * 7, row * 7 + 7));
    const long = calendarEvent({ id: 'long', date: '2026-12-25', endDate: '2027-01-03' });
    const before = calendarEvent({ id: 'before', date: '2026-11-28', endDate: '2026-12-02' });
    const overlap = calendarEvent({ id: 'overlap', date: '2026-12-21', endDate: '2026-12-22' });
    const shape = (bars: ReturnType<typeof weekBars>) => bars.map(({ event, start, span, lane, head, tail }) => [event.id, start, span, lane, head, tail]);
    expect(shape(weekBars(rows[0]!, [before, calendarEvent({ id: 'one-day' })]))).toEqual([['before', 2, 2, 0, false, true]]);
    expect(shape(weekBars(rows[3]!, [trip, long, overlap]))).toEqual([['overlap', 1, 2, 0, true, true], ['trip', 4, 3, 0, true, true], ['long', 5, 2, 1, true, false]]);
    expect(shape(weekBars(rows[4]!, [trip, long]))).toEqual([['long', 0, 5, 0, false, false]]);
    expect(weekBars([null, null], [long])).toEqual([]);
  });
});
