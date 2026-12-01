import type { Occurrence } from '../../lib/anniversaries';
import { presetTitle } from '../../lib/anniversaryPresets';
import { parseCalendarDate } from '../../lib/calendarDate';
type TFunction = (key: string, vars?: Record<string, unknown>) => string;
export function occurrenceTitle(item: Occurrence, partner: string, t: TFunction): string {
  switch (item.kind) {
    case 'days': return t('anniv.days', { n: item.n });
    case 'years': return t('anniv.years', { n: item.n });
    case 'birthday': return item.who === 'me' ? t('anniv.birthday.me') : t('anniv.birthday', { name: partner });
    case 'season': return t(item.seasonId === 'pepero' ? 'anniv.pepero' : item.seasonId === 'christmas' ? 'anniv.christmas' : `anniv.preset.${item.seasonId}`);
    case 'custom': return presetTitle({ presetId: item.presetId, title: item.title ?? '' }, t);
  }
}
export function relativeDate(date: string, today: string, t: TFunction): string {
  const delta = (parseCalendarDate(date)! - parseCalendarDate(today)!) / 86_400_000;
  return delta === 0 ? t('dday.today') : delta < 0 ? t('dday.ago', { n: -delta }) : delta === 1 ? t('dday.left.one') : t('dday.left', { n: delta });
}
