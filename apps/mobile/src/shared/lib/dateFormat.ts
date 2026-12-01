import { parseCalendarDate } from './calendarDate';
export function formattedDate(date: string, language: string, long: boolean): string {
  const value = new Date(parseCalendarDate(date)!);
  const year = value.getUTCFullYear(), month = value.getUTCMonth() + 1, day = value.getUTCDate();
  const weekday = new Intl.DateTimeFormat(language, { timeZone: 'UTC', weekday: 'short' }).format(value);
  if (language.startsWith('ko')) return `${long ? `${year}년 ` : ''}${month}월 ${day}일 (${weekday})`;
  if (language.startsWith('ja')) return `${long ? `${year}年` : ''}${month}月${day}日(${weekday})`;
  const name = new Intl.DateTimeFormat(language, { timeZone: 'UTC', month: 'short' }).format(value);
  return `${weekday}, ${name} ${day}${long ? `, ${year}` : ''}`;
}
export function formattedMonthDay(date: string, language: string): string {
  const value = new Date(parseCalendarDate(date)!);
  const month = value.getUTCMonth() + 1, day = value.getUTCDate();
  if (language.startsWith('ko')) return `${month}월 ${day}일`;
  if (language.startsWith('ja')) return `${month}月${day}日`;
  return `${new Intl.DateTimeFormat(language, { timeZone: 'UTC', month: 'short' }).format(value)} ${day}`;
}
export function formattedYearMonthDay(date: string, language: string): string {
  const year = date.slice(0, 4), monthDay = formattedMonthDay(date, language);
  if (language.startsWith('ko')) return `${year}년 ${monthDay}`;
  return language.startsWith('ja') ? `${year}年${monthDay}` : `${monthDay}, ${year}`;
}
