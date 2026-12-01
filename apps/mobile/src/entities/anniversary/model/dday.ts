import { parseCalendarDate, todayIn } from '../../../shared/lib/calendarDate';
export type DdayResult = { ok: true; dayCount: number } | { ok: false; code: 'FUTURE_DATE' | 'INVALID_DATE' };
const DAY_MS = 86_400_000;
/** The anniversary itself is day 1; days roll over at midnight in the room time zone. */
export function dayCount(anniversary: string, nowIso: string, timeZone: string): DdayResult {
  const start = parseCalendarDate(anniversary);
  if (start === null) return { ok: false, code: 'INVALID_DATE' };
  const today = parseCalendarDate(todayIn(nowIso, timeZone))!;
  if (start > today) return { ok: false, code: 'FUTURE_DATE' };
  return { ok: true, dayCount: Math.round((today - start) / DAY_MS) + 1 };
}
export function formatAnniversary(anniversary: string, locale: string): string {
  const time = parseCalendarDate(anniversary);
  return time === null ? '' : new Intl.DateTimeFormat(locale, { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(time));
}
