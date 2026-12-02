import { PaperTexture } from '../../../shared/ui/PaperTexture';
import { Fragment, useCallback, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Card, Chip, Toast, useTabBarClearance } from '../../../shared/ui/components';
import { HomeSkeleton } from './HomeSkeleton';
import { OfflineBand } from '../../../shared/ui/OfflineBand';
import { Icon, type IconName } from '../../../shared/ui/Icon';
import { mascotPoses } from '../../../shared/catalog/catalog';
import { tokens } from '../../../shared/theme/tokens';
import { useType } from '../../../shared/theme/typography';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { computeAnniversaries, type Occurrence } from '../../../entities/anniversary';
import type { MilestoneCelebration } from '../../../shared/api/client';
import type { SpaceState } from '../../../entities/space';
import { profilesOf } from '../../../entities/space';
import { CelebrationCard, TodayCard } from './CelebrationCard';
import { InvitePendingCard } from './InvitePendingCard';
import { AnniversaryRow } from '../../../entities/anniversary';
import { KindTile } from '../../../entities/anniversary';
import { formattedDate, formattedYearMonthDay } from '../../../shared/lib/dateFormat';
import { occurrenceTitle, relativeDate } from '../../../entities/anniversary';
import { splitBigDay, useLargeText } from '../../../shared/ui/textScale';
import { useDisplayAppearance } from '../../../shared/lib/preferences';

export function V0HomeScreen({ state, now, onAnniversaries, onRefresh, onOpenInvite, onHaveCode, celebration, closedMilestoneKey = null, onSeen, partnerEdited, onHidePartnerEdited, seenKeys = [], seenReady = true, onLocalSeen, onOccurrence }: { state: SpaceState; now: string; onAnniversaries: () => void; onRefresh: () => void; onOpenInvite: (reissue: boolean) => void; onHaveCode?: () => void; celebration: MilestoneCelebration | null; closedMilestoneKey?: string | null; onSeen: () => void; partnerEdited?: string | null; onHidePartnerEdited?: () => void; seenKeys?: string[]; seenReady?: boolean; onLocalSeen?: (key: string) => void; onOccurrence?: (item: Occurrence) => void }) {
  const { t, i18n } = useTranslation(); const { emphasis } = useType();
  const color = useAppColor(); const { scheme } = useDisplayAppearance(); const room = tokens.color.room[scheme === 'dark' ? 'night' : 'day']; const insets = useSafeAreaInsets(); const clearance = useTabBarClearance(); const large = useLargeText();
  const [copied, setCopied] = useState<boolean | null>(null);
  const hideCopied = useCallback(() => setCopied(null), []);
  const snapshot = state.snapshot;
  if (!snapshot) return <HomeSkeleton />;
  const { space } = snapshot;
  const lang = i18n.language;
  const partnerMember = snapshot.members.find((member) => member.userId !== snapshot.me.userId);
  const view = computeAnniversaries({ startDate: space.anniversaryDate, timeZone: space.timeZone, me: snapshot.me, partner: partnerMember ?? null, customs: snapshot.anniversaries }, now);
  const { me: { name }, partner: { name: partner } } = profilesOf(snapshot, t);
  const pending = space.memberCount < 2;
  const milestone = (item: Occurrence) => item.kind === 'days' || item.kind === 'years';
  const closedToday = view.celebrationCandidates.some((item) => item.date === view.today && (milestone(item) ? item.key === closedMilestoneKey : seenKeys.includes(item.key)));
  const candidate = seenReady ? view.celebrationCandidates.find((item) => !(closedToday && item.date === view.today) && (milestone(item) ? celebration?.key === item.key : !seenKeys.includes(item.key))) : undefined;
  const showCelebration = candidate && milestone(candidate) ? celebration : null;
  const localCelebration = candidate && !milestone(candidate) ? candidate : null;
  const celebrating = !!showCelebration || !!localCelebration;
  const mascot = !state.offline && !celebrating && !pending;
  const title = (item: Occurrence) => occurrenceTitle(item, partner, t);
  const open = (item: Occurrence) => onOccurrence ? onOccurrence(item) : onAnniversaries();
  const since = formattedYearMonthDay(space.anniversaryDate, lang);
  const big = t('dday.big', { n: view.dayCount });
  const next = view.upcoming[0];
  const nextCard = (item: Occurrence) => {
    const left = relativeDate(item.date, view.today, t);
    const dday = <AppText variant="title" tone="primary" style={{ fontSize: 30, lineHeight: 38 }}>{left}</AppText>;
    return <Pressable accessibilityRole="button" accessibilityLabel={`${t('home.next.label')}, ${t('anniv.row.a11y', { title: title(item), date: formattedDate(item.date, lang, true), left })}`} onPress={() => open(item)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
        <KindTile item={item} size={48} />
        <View style={{ flex: 1 }}><AppText tone="text2" variant="bodySm" style={{ fontSize: 13 }}>{t('home.next.label')}</AppText><AppText style={emphasis(19)}>{title(item)}</AppText><AppText tone="text2" variant="bodySm">{formattedDate(item.date, lang, false)}</AppText>{large && dday}</View>
        {!large && dday}
      </Card>
    </Pressable>;
  };
  const todayCard = showCelebration ? <CelebrationCard celebration={showCelebration} startDate={space.anniversaryDate} disabled={state.offline} onSeen={onSeen} />
    : localCelebration ? <TodayCard title={localCelebration.kind === 'season' ? t('home.today.title.season', { title: title(localCelebration) }) : localCelebration.kind === 'birthday' ? t('home.today.title.birthday', { name: localCelebration.who === 'me' ? name : partner }) : t('home.today.title', { title: title(localCelebration) })} body={t('home.today.body.season')} onClose={() => onLocalSeen?.(localCelebration.key)} />
    : next ? nextCard(next) : null;
  const upcoming = view.upcoming.slice(celebrating ? 0 : 1, celebrating ? 3 : 4);
  const notice: { text: string; icon: IconName; onHide?: () => void; duration?: number } | null = copied !== null ? { text: t(copied ? 'invite.copied' : 'invite.err.title'), icon: copied ? 'check' : 'info', onHide: hideCopied }
    : partnerEdited ? { text: partnerEdited, icon: 'info', onHide: onHidePartnerEdited, duration: 4500 } : null;
  return <View style={{ flex: 1, backgroundColor: color.bg }}>
    <PaperTexture />
    <ScrollView style={{ flex: 1 }} refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} />} contentContainerStyle={{ paddingTop: insets.top, paddingHorizontal: 20, paddingBottom: clearance + 16, gap: 14 }}>
      {state.offline && <OfflineBand syncedAt={state.lastSyncedAt} />}
      <View style={{ minHeight: tokens.brandPicks.homeRoomHeight, marginHorizontal: -20, marginTop: -insets.top, paddingTop: insets.top, backgroundColor: room.wall, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 64, backgroundColor: room.floor, borderTopWidth: 2, borderColor: room.line }} />
        <View style={{ marginLeft: 20, minHeight: 48, justifyContent: 'center' }}><AppText variant="heading" accessibilityRole="header">{t('app.name')}</AppText></View>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: insets.top + 54, left: 24, width: 86, height: 96, borderWidth: 2, borderColor: room.line, borderRadius: 10, backgroundColor: scheme === 'dark' ? room.floor : room.sky, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', top: 12, right: 10, width: 20, height: 20, borderRadius: 10, backgroundColor: color.butter }} />
          {scheme === 'dark' && <View style={{ position: 'absolute', top: 8, right: 6, width: 18, height: 18, borderRadius: 9, backgroundColor: room.floor }} />}
          <View style={{ position: 'absolute', left: 40, top: 0, bottom: 0, borderLeftWidth: 2, borderColor: room.line }} />
          <View style={{ position: 'absolute', top: 44, left: 0, right: 0, borderTopWidth: 2, borderColor: room.line }} />
        </View>
        {mascot && <Image accessibilityLabel={t(scheme === 'dark' ? 'asset.alt.mascot_sleep' : 'mascot.alt.wave')} source={scheme === 'dark' ? mascotPoses.sleep : mascotPoses.wave_main} resizeMode="contain" style={{ position: 'absolute', left: 112, bottom: 22, width: 104, height: 104 }} />}
        <View style={{ alignSelf: 'flex-end', marginRight: 20, width: large ? '55%' : 164, padding: 10, gap: 4, alignItems: 'center', backgroundColor: color.surface, borderWidth: 2, borderColor: room.line, borderRadius: 14 }}>
          <View accessible accessibilityRole="text" accessibilityLabel={t('home.names.a11y', { me: name, partner })} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <AppText style={emphasis(12)}>{name}</AppText><Icon name="heart" size={12} color={color.together} fill={color.together} /><AppText style={emphasis(12)}>{partner}</AppText>
          </View>
          <View accessible accessibilityLabel={t('dday.a11y', { n: view.dayCount, date: since })} style={{ alignItems: 'center' }}>
            <AppText variant="display" style={{ fontSize: 46, lineHeight: 54 }}>{large ? splitBigDay(big, view.dayCount) : big}</AppText>
            <AppText tone="text2" variant="caption" align="center">{t('dday.since', { date: since })}</AppText>
          </View>
          {pending && <Chip kind="warn" icon="clock" label={t('home.pending.chip')} />}
          {showCelebration && showCelebration.daysAgo === 0 && <Chip kind="primary" icon="sparkle" label={t('home.today.chip', { title: showCelebration.kind === 'day' ? t('anniv.days', { n: showCelebration.days }) : t('anniv.years', { n: showCelebration.anniversaryN }) })} />}
        </View>
      </View>
      {pending && <InvitePendingCard spaceId={space.spaceId} expiresAt={space.invitation?.expiresAt ?? null} now={now} offline={state.offline} onOpenInvite={onOpenInvite} onHaveCode={onHaveCode} onCopied={setCopied} />}
      {todayCard}
      {!pending && <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 }}>
          <AppText accessibilityRole="header" style={[emphasis(17), { flexShrink: 1 }]}>{t('home.upcoming.title')}</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={t('home.upcoming.all')} onPress={onAnniversaries} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 2 }}><AppText tone="primary" style={emphasis(15)}>{t('home.upcoming.all')}</AppText><Icon name="forward" size={16} color={color.primary} /></Pressable>
        </View>
        {upcoming.length > 0 && <View style={{ borderWidth: tokens.border.outline.normal, borderColor: color.divider, borderRadius: tokens.radius.card, overflow: 'hidden' }}>
          {upcoming.map((item, index) => <Fragment key={item.key}>{index > 0 && <View style={{ height: 1, marginLeft: 66, backgroundColor: color.divider }} />}<AnniversaryRow item={item} today={view.today} partner={partner} compact onPress={() => open(item)} /></Fragment>)}
        </View>}
      </>}
    </ScrollView>
    {notice && <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, bottom: clearance + 13 }}><Toast key={notice.text} text={notice.text} icon={notice.icon} onHide={notice.onHide} duration={notice.duration} /></View>}
  </View>;
}
