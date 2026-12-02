import { occurrencesBetween, type AnniversaryInput, type Occurrence } from '../../../entities/anniversary';
import type { CalendarEvent, EventAlert, EventComment } from '../../../shared/api/client';
import type { Owner, Person } from '../../../entities/space';
import { parseCalendarDate } from '../../../shared/lib/calendarDate';

/** Whose events the month shows; screen state only. */
export type Filter = 'all' | Owner;
export const OWNERS: readonly Owner[] = ['together', 'me', 'partner'];
/** One square of the month grid; `null` is a blank before the 1st so the 1st sits under its weekday (Sunday first). `owners` counts the day's events per owner, together first, then me; `faces` is the same for one-day events only, since a multi-day event is drawn as a bar. */
export type DayCell = { date: string; day: number; today: boolean; owners: { owner: Owner; n: number }[]; faces: Owner[] } | null;
/** One week's piece of a multi-day event: from column `start` for `span` days on line `lane`; `head` and `tail` say the event starts and ends inside this week. */
export type Bar = { event: CalendarEvent; start: number; span: number; lane: number; head: boolean; tail: boolean };
export const TIMED_ALERTS: readonly EventAlert[] = ['none', 'at', '5m', '15m', '30m', '1h', '1d'];
export const ALL_DAY_ALERTS: readonly EventAlert[] = ['none', 'at', '1d'];

const pad = (value: number) => String(value).padStart(2, '0');
const DAY_MS = 86_400_000;
export const addDays = (date: string, days: number) => new Date(parseCalendarDate(date)! + days * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((parseCalendarDate(to)! - parseCalendarDate(from)!) / DAY_MS);
/** The last day an event covers. */
export const lastDayOf = (event: Pick<CalendarEvent, 'date' | 'endDate'>) => event.endDate ?? event.date;
/** Nights an event spans: 0 for one day, 2 for 2박 3일. */
export const nightsOf = (event: Pick<CalendarEvent, 'date' | 'endDate'>) => daysBetween(event.date, lastDayOf(event));
export function shiftMonth(month: string, delta: number): string {
  const value = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1));
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}`;
}
/** Unknown writers (an account deleted since) are not me. */
const personOf = (userId: string | null, me: string): Person => userId === me ? 'me' : 'partner';
export const authorOf = (item: Pick<CalendarEvent, 'createdBy'>, me: string): Person => personOf(item.createdBy, me);
export const ownerOf = (event: Pick<CalendarEvent, 'ownerId'>, me: string): Owner => event.ownerId === null ? 'together' : personOf(event.ownerId, me);
/** Who last changed the event, only when that is not the person who added it. */
export function editorOf(event: CalendarEvent, me: string): Person | null {
  const editor = event.updatedBy === null ? null : personOf(event.updatedBy, me);
  return editor === authorOf(event, me) ? null : editor;
}
export const filterEvents = (events: readonly CalendarEvent[], me: string, filter: Filter): readonly CalendarEvent[] =>
  filter === 'all' ? events : events.filter((event) => ownerOf(event, me) === filter);
const rank = (event: CalendarEvent) => nightsOf(event) > 0 ? 0 : event.time === null ? 1 : 2;
/** Multi-day first (earliest start first, like their bars), then all-day, then by start time, then by id so both phones show the same order. */
export function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  return rank(a) - rank(b) || a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || a.id.localeCompare(b.id);
}
/** The events on each day of `month` (`YYYY-MM`); a multi-day event is on every day it covers. */
export function eventsByDate(events: readonly CalendarEvent[], month: string): Map<string, CalendarEvent[]> {
  const byDate = new Map<string, CalendarEvent[]>();
  const first = `${month}-01`, last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  for (const event of [...events].sort(compareEvents)) {
    const end = lastDayOf(event);
    if (event.date > last || end < first) continue;
    for (let date = event.date < first ? first : event.date; date <= end && date <= last; date = addDays(date, 1)) {
      const day = byDate.get(date);
      if (day) day.push(event); else byDate.set(date, [event]);
    }
  }
  return byDate;
}
/** The multi-day events crossing one week row of the grid, each on the first line free from its start column on. */
export function weekBars(week: readonly DayCell[], events: readonly CalendarEvent[]): Bar[] {
  const days = week.flatMap((cell, column) => cell ? [{ date: cell.date, column }] : []);
  const from = days[0], to = days[days.length - 1];
  if (!from || !to) return [];
  const columnOf = (date: string) => days.find((day) => day.date === date)!.column;
  const lanes: number[] = [];
  return events.filter((event) => nightsOf(event) > 0 && event.date <= to.date && lastDayOf(event) >= from.date)
    .sort((a, b) => a.date.localeCompare(b.date) || nightsOf(b) - nightsOf(a) || a.id.localeCompare(b.id))
    .map((event) => {
      const head = event.date >= from.date, tail = lastDayOf(event) <= to.date;
      const start = head ? columnOf(event.date) : from.column, end = tail ? columnOf(lastDayOf(event)) : to.column;
      let lane = lanes.findIndex((used) => used < start);
      if (lane < 0) lane = lanes.length;
      lanes[lane] = end;
      return { event, start, span: end - start + 1, lane, head, tail };
    });
}
/** How many comments each event has, by event id. */
export function commentCounts(comments: readonly EventComment[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const comment of comments) counts.set(comment.eventId, (counts.get(comment.eventId) ?? 0) + 1);
  return counts;
}
/** The anniversaries that fall in `month` (`YYYY-MM`), by date, in the anniversary list's order. */
export function anniversariesByDate(input: AnniversaryInput, month: string): Map<string, Occurrence[]> {
  const byDate = new Map<string, Occurrence[]>();
  // `-31` bounds every month as a string, even short ones.
  for (const item of occurrencesBetween(input, `${month}-01`, `${month}-31`)) {
    const day = byDate.get(item.date);
    if (day) day.push(item); else byDate.set(item.date, [item]);
  }
  return byDate;
}
/** The grid of `month` (`YYYY-MM`) with today marked and each day's owners. `today` is a date in the space time zone. */
export function monthGrid(month: string, today: string, byDate: ReadonlyMap<string, readonly CalendarEvent[]>, me: string): DayCell[] {
  const year = Number(month.slice(0, 4)), index = Number(month.slice(5, 7)) - 1;
  const blanks = new Date(Date.UTC(year, index, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  return [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: days }, (_, offset) => {
      const date = `${month}-${pad(offset + 1)}`;
      const day = byDate.get(date) ?? [], owners = day.map((event) => ownerOf(event, me));
      const faces = new Set(day.filter((event) => nightsOf(event) === 0).map((event) => ownerOf(event, me)));
      return { date, day: offset + 1, today: date === today, owners: OWNERS.map((owner) => ({ owner, n: owners.filter((each) => each === owner).length })).filter(({ n }) => n > 0), faces: OWNERS.filter((owner) => faces.has(owner)) };
    }),
  ];
}
/** The alert an event keeps when it becomes all-day: one that only makes sense with a start time falls back to none. */
export const alertFor = (alert: EventAlert, allDay: boolean): EventAlert => !allDay || ALL_DAY_ALERTS.includes(alert) ? alert : 'none';
