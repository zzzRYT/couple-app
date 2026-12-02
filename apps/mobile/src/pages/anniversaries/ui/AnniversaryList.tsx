import { PaperTexture } from '../../../shared/ui/PaperTexture';
import { Fragment, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useType } from '../../../shared/theme/typography';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { AppText, BackControl, Button } from '../../../shared/ui/components';
import { Icon } from '../../../shared/ui/Icon';
import { mascotPoses } from '../../../shared/catalog/catalog';
import type { Occurrence, computeAnniversaries } from '../../../entities/anniversary';
import { OfflineBand } from '../../../shared/ui/OfflineBand';
import { AnniversaryRow } from '../../../entities/anniversary';

type ViewModel = ReturnType<typeof computeAnniversaries>;
export function AnniversaryList({ view, filter, pastOpen, offline, syncedAt = null, hasCustoms = false, birthdayState, partner, onFilter, onPast, onAdd, onItem, onBirthday, onBack, playful = false, playfulReady = true, onPlayful }: {
  playful?: boolean; playfulReady?: boolean; onPlayful?: (value: boolean) => void;
  view: ViewModel; filter: 'all' | 'custom'; pastOpen: boolean; offline: boolean; syncedAt?: string | null; hasCustoms?: boolean; birthdayState: 'mine' | 'wait' | 'pending' | 'none'; partner: string;
  onFilter: (filter: 'all' | 'custom') => void; onPast: () => void; onAdd: () => void; onItem: (item: Occurrence) => void; onBirthday: () => void; /** The route sets this: the list is a screen pushed over the tabs. */ onBack?: () => void;
}) {
  const { t } = useTranslation(); const { emphasis } = useType(); const color = useAppColor(); const insets = useSafeAreaInsets();
  const select = (items: Occurrence[]) => filter === 'custom' ? items.filter((item) => item.kind === 'custom') : items;
  const today = select(view.todayItems), upcoming = select(view.upcoming), past = select(view.past);
  const row = (item: Occurrence) => <AnniversaryRow key={item.key} item={item} today={view.today} partner={partner} badge={filter === 'all'} onPress={() => onItem(item)} />;
  const showBirthday = filter === 'all' && birthdayState !== 'none';
  const birthdayRow = showBirthday ? <Pressable disabled={birthdayState !== 'mine'} onPress={onBirthday} accessibilityRole={birthdayState === 'mine' ? 'button' : undefined} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: color.surface }}><View style={{ width: 40, height: 40, borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.border, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }}><Icon name="annivBirthday" size={22} color={color.text2} /></View><AppText tone="text2" style={{ flexShrink: 1, fontSize: 15, lineHeight: 23 }}>{birthdayState === 'mine' ? `${t('anniv.birthday.mine')} · ${t('anniv.birthday.add')}` : birthdayState === 'wait' ? t('anniv.birthday.wait', { name: partner }) : t('home.pending.hint')}</AppText></Pressable> : null;
  const rows = (items: Occurrence[]) => items.map((item) => ({ key: item.key, node: row(item) }));
  const upcomingRows = rows(upcoming);
  if (birthdayRow) {
    const mine = birthdayState !== 'mine' ? upcoming.findIndex((item) => item.kind === 'birthday' && item.who === 'me') : -1;
    upcomingRows.splice(mine < 0 ? upcomingRows.length : mine + 1, 0, { key: 'birthday', node: birthdayRow });
  }
  const section = (key: string, entries: { key: string; node: ReactNode }[], action?: ReactNode) => entries.length ? <View style={{ gap: 8 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}><AppText tone="text2" style={[emphasis(14), { flexShrink: 1, paddingHorizontal: 4, paddingTop: 2 }]}>{t(key)}</AppText>{action}</View><View style={{ borderWidth: 2, borderColor: color.divider, borderRadius: 20, overflow: 'hidden' }}>{entries.map((entry, index) => <Fragment key={entry.key}>{index > 0 && <View style={{ height: 1, marginLeft: 66, backgroundColor: color.divider }} />}{entry.node}</Fragment>)}</View></View> : null;
  return <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top }}>
    <PaperTexture />
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: onBack ? 8 : 20, paddingRight: 20 }}>{onBack && <BackControl onPress={onBack} />}<AppText variant="title" accessibilityRole="header" style={{ flex: 1 }}>{t('tab.anniv')}</AppText><Pressable accessibilityRole="button" accessibilityLabel={t('anniv.add')} accessibilityState={{ disabled: offline }} disabled={offline} onPress={onAdd} style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderStyle: offline ? 'dashed' : 'solid', borderColor: color.line, backgroundColor: offline ? color.surface2 : color.primary, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" color={offline ? color.text2 : color.onPrimary} /></Pressable></View>
    <View style={{ flexDirection: 'row', marginHorizontal: 20, marginTop: 10, padding: 3, gap: 3, backgroundColor: color.surface2, borderRadius: 13 }}>{(['all', 'custom'] as const).map((value) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: filter === value }} onPress={() => onFilter(value)} style={{ flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: filter === value ? 1.5 : 0, borderColor: color.line, backgroundColor: filter === value ? color.surface : 'transparent' }}><AppText tone={filter === value ? 'text' : 'text2'} style={filter === value ? emphasis(15) : { fontSize: 15, lineHeight: 23 }}>{t(`anniv.filter.${value}`)}</AppText></Pressable>)}</View>
    {filter === 'all' && onPlayful && <View style={{ marginHorizontal: 20, marginTop: 10, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><AppText style={{ flex: 1 }}>{t('anniv.playful.toggle')}</AppText><Switch accessibilityLabel={t('anniv.playful.toggle')} disabled={!playfulReady} value={playful} onValueChange={onPlayful} /></View>}
    {offline && <View style={{ paddingHorizontal: 20, paddingTop: 10 }}><OfflineBand syncedAt={syncedAt} /></View>}
    {filter === 'custom' && !hasCustoms && !today.length && !upcoming.length && !past.length ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 36, paddingBottom: insets.bottom }}><Image source={mascotPoses.lookup} accessibilityLabel={t('mascot.alt.lookup')} style={{ width: 140, height: 140 }} resizeMode="contain" /><AppText variant="heading" align="center" style={{ fontSize: 22, lineHeight: 28 }}>{t('anniv.empty.title')}</AppText><AppText tone="text2" align="center">{t('anniv.empty.body')}</AppText><View style={{ minWidth: 220, maxWidth: '100%', marginTop: 4 }}><Button label={t('anniv.add')} icon="plus" disabled={offline} onPress={onAdd} /></View></View> : <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 16, gap: 14 }}>
      {section('anniv.section.today', rows(today))}{section('anniv.section.upcoming', upcomingRows)}
      {past.length > 0 && (pastOpen || filter === 'custom' ? section('anniv.section.past', rows(past), filter === 'all' && <Pressable accessibilityRole="button" onPress={onPast} style={{ minHeight: 48, minWidth: 48, paddingHorizontal: 12, justifyContent: 'center' }}><AppText tone="primary" style={emphasis(16)}>{t('anniv.past.hide')}</AppText></Pressable>) : <Button variant="secondary" label={t('anniv.past.show', { n: past.length })} onPress={onPast} />)}
    </ScrollView>}
  </View>;
}
