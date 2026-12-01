const DAY_MS = 86_400_000;
/** Parses a calendar date and rejects values such as 2026-02-30 that Date would roll over. */
export function parseCalendarDate(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? time : null;
}
export function todayIn(nowIso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(nowIso));
}
/** `YYYY-MM` of a `YYYY-MM-DD` date. */
export const monthOf = (date: string) => date.slice(0, 7);
const zoneFormats = new Map<string, Intl.DateTimeFormat>();
function zoneFormat(timeZone: string) {
  let format = zoneFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    zoneFormats.set(timeZone, format);
  }
  return format;
}
/** Milliseconds the zone's wall clock is ahead of UTC at this instant. */
export function zoneOffset(instant: number, timeZone: string): number {
  const part: Record<string, number> = {};
  for (const { type, value } of zoneFormat(timeZone).formatToParts(new Date(instant))) part[type] = Number(value);
  return Date.UTC(part.year!, part.month! - 1, part.day!, part.hour! % 24, part.minute, part.second) - Math.floor(instant / 1000) * 1000;
}
/**
 * The instant a wall time happens in a zone, so a reminder follows the space and not the phone. A time skipped by a
 * spring-forward moves to the first valid minute; a time repeated by a fall-back uses the first one.
 */
export function zonedInstant(date: string, time: string, timeZone: string): number {
  const wall = parseCalendarDate(date)! + (Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))) * 60_000;
  const before = zoneOffset(wall - DAY_MS, timeZone), after = zoneOffset(wall + DAY_MS, timeZone);
  const found = [wall - before, wall - after].filter((instant) => instant + zoneOffset(instant, timeZone) === wall);
  if (found.length > 0) return Math.min(...found);
  let low = wall - after, high = wall - before;
  while (high - low > 60_000) {
    const middle = Math.floor((low + high) / 2 / 60_000) * 60_000;
    if (zoneOffset(middle, timeZone) === before) low = middle; else high = middle;
  }
  return high;
}
