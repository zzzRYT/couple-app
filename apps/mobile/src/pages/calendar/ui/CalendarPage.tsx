import { useCallback, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CalendarScreen } from './CalendarScreen';
import { useMonthPosts } from '../model/useMonthPosts';
import { V0Error } from '../../../shared/ui/V0Error';
import { useSpace } from '../../../entities/space';
import { profilesOf } from '../../../entities/space';
import { todayIn } from '../../../shared/lib/calendarDate';
import { useNow } from '../../../shared/lib/useNow';
import { useFirstFocus } from '../../../shared/lib/useFirstFocus';
import { Banner, Toast } from '../../../shared/ui/components';
import { CalendarSkeleton } from './CalendarSkeleton';
/** A tab: nothing is drawn, and no month is read, until it is first opened. */
export function CalendarPage() {
  return useFirstFocus() ? <Calendar /> : null;
}
/** The edit sheet comes back here with `toast`, the saved day and a new `at` per visit: the tabs stay mounted, so `at` shows the toast again and refocuses the month. */
function Calendar() {
  const { toast, date, at } = useLocalSearchParams<{ toast?: string; date?: string; at?: string }>(); const [hiddenAt, setHiddenAt] = useState<string>();
  const { t } = useTranslation(); const { state, refresh } = useSpace(); const now = useNow();
  const snapshot = state.snapshot;
  // The calendar also shows each day's feed posts; each visit reads the shown month's posts again.
  const [month, setMonth] = useState<string | null>(null); const [visits, setVisits] = useState(0);
  useFocusEffect(useCallback(() => { setVisits((count) => count + 1); }, []));
  const posts = useMonthPosts(month, snapshot?.space.timeZone, visits);
  const failed = state.status === 'error' && !state.offline;
  if (failed || (state.offline && !snapshot)) return <V0Error offline={!failed} title={t('tab.cal')} retry={() => void refresh()} />;
  if (!snapshot) return <CalendarSkeleton />;
  const profiles = profilesOf(snapshot, t); const partner = snapshot.members.find((member) => member.userId !== snapshot.me.userId);
  return <View style={{ flex: 1 }}><CalendarScreen key={at} events={snapshot.events} eventComments={snapshot.eventComments} anniversaries={{ startDate: snapshot.space.anniversaryDate, timeZone: snapshot.space.timeZone, me: snapshot.me, partner: partner ?? null, customs: snapshot.anniversaries }} me={snapshot.me.userId} meName={profiles.me.name || t('cal.by.me')} partner={profiles.partner.name} today={todayIn(now, snapshot.space.timeZone)} offline={state.offline} syncedAt={state.lastSyncedAt} focusDate={date}
    onAdd={(day) => router.push({ pathname: '/event-edit', params: { date: day } })} onEvent={(event) => router.push({ pathname: '/event-edit', params: { id: event.id } })}
    posts={posts.posts} onMonth={setMonth} onPost={(post) => router.navigate({ pathname: '/feed', params: { at: post.createdAt, postId: post.id, visit: String(Date.now()) } })} onAnniversaries={() => router.push('/anniversaries')} onOccurrence={(item) => router.push({ pathname: '/anniversary/[key]', params: { key: encodeURIComponent(item.key) } })} />
    {posts.status === 'error' && <Banner kind="danger" text={t('feed.error.title')} body={t('state.error.body')} action={{ label: t('common.retry'), onPress: () => setVisits((count) => count + 1) }} />}
    {at !== hiddenAt && (toast === 'saved' || toast === 'deleted') && <View key={at} style={{ position: 'absolute', left: 20, right: 20, bottom: 96 }}><Toast text={t(`edit.${toast}`)} onHide={() => setHiddenAt(at)} /></View>}</View>;
}
