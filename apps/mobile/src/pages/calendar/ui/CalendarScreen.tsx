import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AnniversaryInput, Occurrence } from '../../../entities/anniversary';
import type { CalendarEvent, EventComment, FeedPost } from '../../../shared/api/client';
import { parseCalendarDate } from '../../../shared/lib/calendarDate';
import { tokens } from '../../../shared/theme/tokens';
import { useType } from '../../../shared/theme/typography';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { AppText, Button, IconButton, useTabBarClearance } from '../../../shared/ui/components';
import { Icon } from '../../../shared/ui/Icon';
import { AnniversaryRow } from '../../../entities/anniversary';
import { occurrenceTitle } from '../../../entities/anniversary';
import { KindTile } from '../../../entities/anniversary';
import { PostRow } from '../../../entities/post';
import { formatNotifyTime } from '../../../entities/notification';
import { OfflineBand } from '../../../shared/ui/OfflineBand';
import { Avatar } from '../../../entities/space';
import { OWNERS, anniversariesByDate, authorOf, commentCounts, editorOf, eventsByDate, filterEvents, lastDayOf, monthGrid, nightsOf, ownerOf, shiftMonth, weekBars, type Filter } from '../model/calendar';
import { OWNER_COLOR, type Owner, type Person } from '../../../entities/space';
import { monthOf } from '../../../shared/lib/calendarDate';

const WEEK = 7;
/** A day lists this many feed posts; the rest open in the feed. */
const DAY_POSTS = 3;
/** A week shows this many lines of multi-day bars; an event past them is still in its days' lists. */
const BAR_LANES = 3;
const BAR_HEIGHT = 18;
const utc = (date: string) => new Date(parseCalendarDate(date)!);
const eventTime = (event: Pick<CalendarEvent, 'time' | 'endTime'>, language: string, allDay: string) =>
  event.time === null ? allDay : event.endTime ? `${formatNotifyTime(event.time, language)} – ${formatNotifyTime(event.endTime, language)}` : formatNotifyTime(event.time, language);

/** V0-13 달력: owner chips, the month grid with each day's owners' faces and an anniversary tile, then the chosen day's anniversaries (each opens its detail; editing stays on the anniversary screens), events with whose plan and who added it, and feed posts. Color is never the only cue: each face sits beside a name. */
export function CalendarScreen({ events, anniversaries, eventComments, me, meName, partner, today, offline, syncedAt = null, focusDate, onAdd, onEvent, posts, onMonth, onPost, onAnniversaries, onOccurrence }: {
  events: readonly CalendarEvent[]; anniversaries: AnniversaryInput; eventComments: readonly EventComment[]; me: string; meName: string; partner: string; today: string; offline: boolean; syncedAt?: string | null; focusDate?: string;
  onAdd: (date: string) => void; onEvent: (event: CalendarEvent) => void;
  /** The shown month's feed posts by day, and the way from the calendar to the anniversaries list and one anniversary. */
  posts: ReadonlyMap<string, readonly FeedPost[]>; onMonth: (month: string) => void; onPost: (post: FeedPost) => void; onAnniversaries: () => void; onOccurrence: (item: Occurrence) => void;
}) {
  const { t, i18n } = useTranslation(); const { emphasis } = useType(); const color = useAppColor(); const insets = useSafeAreaInsets(); const clearance = useTabBarClearance();
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState(focusDate ?? today); const [month, setMonth] = useState(monthOf(focusDate ?? today));
  useEffect(() => { if (focusDate) { setSelected(focusDate); setMonth(monthOf(focusDate)); } }, [focusDate]);
  useEffect(() => { onMonth(month); }, [month, onMonth]);
  const shown = useMemo(() => filterEvents(events, me, filter), [events, me, filter]);
  const byDate = useMemo(() => eventsByDate(shown, month), [shown, month]);
  const cells = monthGrid(month, today, byDate, me);
  const counts = useMemo(() => commentCounts(eventComments), [eventComments]);
  const dayEvents = byDate.get(selected) ?? [];
  const annivByDate = anniversariesByDate(anniversaries, month); const dayAnnivs = annivByDate.get(selected) ?? [];
  const dayPosts = posts.get(selected) ?? [];
  const language = i18n.language;
  const names: Record<Owner, string> = { together: t('cal.owner.together'), me: meName, partner };
  const label = (owner: Owner) => owner === 'together' ? t('cal.owner.together') : owner === 'me' ? t('cal.by.me') : partner;
  const ownerLong = (owner: Owner) => owner === 'together' ? t('cal.owner.together.long') : owner === 'me' ? t('cal.owner.mine') : t('cal.owner.partner', { name: partner });
  const added = (person: Person) => person === 'me' ? t('cal.added.me') : t('cal.added', { name: partner });
  const edited = (person: Person) => person === 'me' ? t('cal.edited.me') : t('cal.edited', { name: partner });
  const go = (next: string) => { setMonth(next); setSelected(next === monthOf(today) ? today : `${next}-01`); };
  // Each of the ~40 cells labels its day; one formatter per language instead of one per cell and render.
  const longDay = useMemo(() => new Intl.DateTimeFormat(language, { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'long' }), [language]);
  const longDate = (date: string) => longDay.format(utc(date));
  const shortDay = (date: string) => { const value = utc(date); return t('cal.date.short', { m: value.getUTCMonth() + 1, d: value.getUTCDate(), w: new Intl.DateTimeFormat(language, { timeZone: 'UTC', weekday: 'short' }).format(value) }); };
  /** One day's times, or a multi-day event's whole range such as "12/24(수) 19:00 – 12/26(금) 11:00 · 2박 3일". */
  const when = (event: CalendarEvent) => {
    const nights = nightsOf(event);
    if (nights === 0) return eventTime(event, language, t('cal.allDay'));
    const at = (date: string, time: string | null) => time ? `${shortDay(date)} ${formatNotifyTime(time, language)}` : shortDay(date);
    return `${at(event.date, event.time)} – ${at(lastDayOf(event), event.endTime)} · ${t('cal.nights', { nights, days: nights + 1 })}`;
  };
  const weekdays = useMemo(() => { const narrow = new Intl.DateTimeFormat(language, { timeZone: 'UTC', weekday: 'narrow' }); return Array.from({ length: WEEK }, (_, index) => narrow.format(Date.UTC(2023, 0, 1 + index))); }, [language]);
  const rows = Array.from({ length: Math.ceil(cells.length / WEEK) }, (_, row) => cells.slice(row * WEEK, row * WEEK + WEEK));
  const chip = (value: Filter) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={value === 'all' ? t('cal.filter.all') : label(value)} accessibilityState={{ selected: filter === value }} hitSlop={4} onPress={() => setFilter(value)}
    style={{ minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: value === 'all' ? 12 : 8, paddingRight: 12, borderRadius: tokens.radius.pill, borderWidth: tokens.border.outline.normal, borderColor: filter === value ? color.line : color.divider, backgroundColor: filter === value ? color.surface2 : color.surface }}>
    {value !== 'all' && <Avatar owner={value} name={names[value]} size={20} />}
    <AppText style={filter === value ? emphasis(14) : { fontSize: 14, lineHeight: 20 }}>{value === 'all' ? t('cal.filter.all') : label(value)}</AppText>
  </Pressable>;
  return <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 56, gap: 2 }}>
      <AppText variant="title" accessibilityRole="header" style={{ flex: 1 }}>{new Intl.DateTimeFormat(language, { timeZone: 'UTC', year: 'numeric', month: 'long' }).format(utc(`${month}-01`))}</AppText>
      <IconButton plain compact icon="back" label={t('cal.prev')} onPress={() => go(shiftMonth(month, -1))} />
      <IconButton plain compact icon="forward" label={t('cal.next')} onPress={() => go(shiftMonth(month, 1))} />
      <Pressable accessibilityRole="button" onPress={() => go(monthOf(today))} style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' }}><AppText tone="primary" style={emphasis(15)}>{t('cal.today')}</AppText></Pressable>
      <IconButton compact tone="primary" icon="plus" label={t('cal.add')} disabled={offline} onPress={() => onAdd(selected)} />
    </View>
    <View accessibilityRole="toolbar" accessibilityLabel={t('cal.filter.a11y')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingBottom: 8 }}>{(['all', ...OWNERS] as const).map(chip)}</View>
    {offline && <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}><OfflineBand syncedAt={syncedAt} /></View>}
    <ScrollView contentContainerStyle={{ paddingBottom: clearance + 16 }}>
      <View style={{ paddingHorizontal: 12 }}>
        <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{weekdays.map((day, index) => <AppText key={index} tone="text2" align="center" style={[emphasis(12), { flex: 1 }]}>{day}</AppText>)}</View>
        {rows.map((row, index) => { const bars = weekBars(row, shown).filter((bar) => bar.lane < BAR_LANES); return <View key={index}><View style={{ flexDirection: 'row' }}>{Array.from({ length: WEEK }, (_, column) => {
          const cell = row[column];
          if (!cell) return <View key={column} style={{ flex: 1 }} />;
          const chosen = cell.date === selected; const annivs = annivByDate.get(cell.date) ?? []; const photos = posts.get(cell.date)?.length ?? 0;
          const dayLabel = cell.owners.length ? t('cal.a11y.day.by', { date: longDate(cell.date), n: byDate.get(cell.date)!.length, names: cell.owners.map(({ owner, n }) => `${label(owner)} ${n}`).join(', ') }) : t('cal.a11y.day', { date: longDate(cell.date), n: 0 });
          return <Pressable key={cell.date} testID={`day-${cell.date}`} accessibilityRole="button" accessibilityState={{ selected: chosen }} accessibilityLabel={[dayLabel, ...annivs.map((item) => occurrenceTitle(item, partner, t)), ...(photos ? [t('cal.a11y.posts', { n: photos })] : [])].join(', ')} onPress={() => setSelected(cell.date)} style={{ flex: 1, minHeight: 48, alignItems: 'center', paddingTop: 4, gap: 2 }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: cell.today ? color.primary : 'transparent', borderWidth: chosen && !cell.today ? tokens.border.outline.normal : 0, borderColor: color.line }}>
              <AppText style={[cell.today || chosen ? emphasis(15) : { fontSize: 15, lineHeight: 20 }, { color: cell.today ? color.onPrimary : color.text }]}>{cell.day}</AppText>
              {annivs[0] && <View style={{ position: 'absolute', top: -3, right: -5 }}><KindTile item={annivs[0]} size={14} /></View>}
              {photos > 0 && <View testID={`day-posts-${cell.date}`} style={{ position: 'absolute', top: -3, left: -5, width: 14, height: 14, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface2 }}><Icon name="image" size={10} color={color.text} /></View>}
            </View>
            <View style={{ flexDirection: 'row', height: 16 }}>{cell.faces.map((owner, index) => <Avatar key={owner} owner={owner} name={names[owner]} size={16} style={index ? { marginLeft: -4, borderWidth: 1, borderColor: color.bg } : undefined} />)}</View>
          </Pressable>;
        })}</View>
          {bars.length > 0 && <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ height: (Math.max(...bars.map((bar) => bar.lane)) + 1) * BAR_HEIGHT, marginBottom: 4 }}>
            {bars.map((bar) => { const owner = ownerOf(bar.event, me); return <View key={bar.event.id} testID={`bar-${bar.event.id}-${row.find(Boolean)!.date}`} style={{ position: 'absolute', top: bar.lane * BAR_HEIGHT, height: BAR_HEIGHT - 2, left: `${(bar.start / WEEK) * 100}%`, width: `${(bar.span / WEEK) * 100}%`, paddingLeft: bar.head ? 3 : 0, paddingRight: bar.tail ? 3 : 0 }}>
              <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 4, backgroundColor: color[OWNER_COLOR[owner]], borderTopLeftRadius: bar.head ? 4 : 0, borderBottomLeftRadius: bar.head ? 4 : 0, borderTopRightRadius: bar.tail ? 4 : 0, borderBottomRightRadius: bar.tail ? 4 : 0 }}>
                <AppText numberOfLines={1} allowFontScaling={false} style={{ fontSize: 11, lineHeight: 14, color: color.onPrimary }}>{bar.event.title}</AppText>
              </View>
            </View>; })}
          </View>}
        </View>; })}
      </View>
      <View style={{ height: 1, backgroundColor: color.divider }} />
      <View style={{ padding: 20, gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText accessibilityRole="header" style={emphasis(16)}>{longDate(selected)}</AppText>
          <Pressable accessibilityRole="button" onPress={onAnniversaries} style={{ minHeight: 44, justifyContent: 'center' }}><AppText tone="primary" style={emphasis(15)}>{t('cal.anniv.open')}</AppText></Pressable>
        </View>
        {dayAnnivs.length > 0 && <View style={{ backgroundColor: color.surface, borderWidth: tokens.border.outline.normal, borderColor: color.divider, borderRadius: tokens.radius.card, overflow: 'hidden' }}>{dayAnnivs.map((item, index) => <View key={item.key} style={{ borderTopWidth: index ? 1 : 0, borderColor: color.divider }}><AnniversaryRow item={item} today={today} partner={partner} compact onPress={() => onOccurrence(item)} /></View>)}</View>}
        {dayEvents.length === 0 ? <View style={{ alignItems: 'center', gap: 10, paddingVertical: 20 }}><AppText tone="text2" align="center">{filter === 'all' ? t('cal.empty') : t(`cal.empty.${filter}`, { name: partner })}</AppText><Button compact variant="secondary" label={t('cal.add')} disabled={offline} onPress={() => onAdd(selected)} /></View>
          : <View style={{ backgroundColor: color.surface, borderWidth: tokens.border.outline.normal, borderColor: color.divider, borderRadius: tokens.radius.card, overflow: 'hidden' }}>{dayEvents.map((event, index) => {
            const owner = ownerOf(event, me), author = authorOf(event, me), editor = editorOf(event, me), time = when(event);
            const n = counts.get(event.id) ?? 0, comments = n ? t('cal.comment.count', { n }) : null;
            return <Pressable key={event.id} accessibilityRole="button" accessibilityLabel={t('cal.a11y.event', { time, title: event.title, owner: ownerLong(owner), name: editor ? `${added(author)}, ${edited(editor)}` : added(author) }) + (comments ? `, ${comments}` : '')} onPress={() => onEvent(event)} style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 12, paddingRight: 14, borderTopWidth: index ? 1 : 0, borderColor: color.divider, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: color[OWNER_COLOR[owner]] }} />
              <Avatar owner={owner} name={names[owner]} size={34} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  <AppText numberOfLines={2} style={[emphasis(16), { flex: 1 }]}>{event.title}</AppText>
                  <View style={{ paddingHorizontal: 8, borderRadius: tokens.radius.pill, borderWidth: tokens.border.outline.normal, borderColor: color[OWNER_COLOR[owner]] }}><AppText style={[emphasis(12), { color: color[OWNER_COLOR[owner]] }]}>{label(owner)}</AppText></View>
                </View>
                <AppText tone="text2" style={{ fontSize: 13, lineHeight: 19 }}>{`${time} · `}<AppText style={[emphasis(13), { color: color[OWNER_COLOR[author]] }]}>{added(author)}</AppText>{editor && ` · ${edited(editor)}`}{comments && ` · ${comments}`}</AppText>
              </View>
            </Pressable>;
          })}</View>}
        {dayPosts.length > 0 && <View style={{ backgroundColor: color.surface, borderWidth: tokens.border.outline.normal, borderColor: color.divider, borderRadius: tokens.radius.card, overflow: 'hidden' }}>
          {dayPosts.slice(0, DAY_POSTS).map((post, index) => <View key={post.id} style={{ borderTopWidth: index ? 1 : 0, borderColor: color.divider }}><PostRow post={post} name={post.authorId === me ? meName : partner} onPress={() => onPost(post)} /></View>)}
          {/* The feed opens on the first photo not listed here; the day's older ones follow it. */}
          {dayPosts.length > DAY_POSTS && <Pressable accessibilityRole="button" onPress={() => onPost(dayPosts[DAY_POSTS]!)} style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, borderTopWidth: 1, borderColor: color.divider, opacity: pressed ? 0.7 : 1 })}><AppText tone="primary" style={emphasis(15)}>{t('cal.posts.more', { n: dayPosts.length - DAY_POSTS })}</AppText></Pressable>}
        </View>}
      </View>
    </ScrollView>
  </View>;
}
