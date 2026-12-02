import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../../shared/theme/tokens';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { Skeleton, SkeletonRegion } from '../../../shared/ui/components';

const WEEK = 7;
const WEEKS = 5;
/** The calendar tab before the snapshot arrives: month bar, filter chips, a month grid, and the selected day's events at the real sizes. */
export function CalendarSkeleton() {
  const { t } = useTranslation(); const color = useAppColor(); const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: color.bg }}>
    <SkeletonRegion label={t('state.loading')} style={{ paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 56, gap: 8 }}>
        <Skeleton width={150} height={30} style={{ flex: 1, maxWidth: 150 }} />
        <View style={{ flex: 1 }} />
        <Skeleton width={36} height={36} radius={18} /><Skeleton width={36} height={36} radius={18} /><Skeleton width={44} height={20} /><Skeleton width={44} height={44} radius={22} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 8 }}>{[56, 64, 64].map((width, index) => <Skeleton key={index} width={width} height={36} radius={tokens.radius.pill} />)}</View>
      <View style={{ paddingHorizontal: 12 }}>
        <View style={{ flexDirection: 'row', height: 18, alignItems: 'center' }}>{Array.from({ length: WEEK }, (_, day) => <View key={day} style={{ flex: 1, alignItems: 'center' }}><Skeleton width={14} height={12} /></View>)}</View>
        {Array.from({ length: WEEKS }, (_, week) => <View key={week} style={{ flexDirection: 'row' }}>
          {Array.from({ length: WEEK }, (_, day) => <View key={day} style={{ flex: 1, minHeight: 48, alignItems: 'center', paddingTop: 4 }}><Skeleton width={32} height={32} radius={16} /></View>)}
        </View>)}
      </View>
      <View style={{ height: 1, backgroundColor: color.divider }} />
      <View style={{ padding: 20, gap: 10 }}>
        <View style={{ minHeight: 44, justifyContent: 'center' }}><Skeleton width={140} height={22} /></View>
        {[0, 1].map((index) => <View key={index} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
          <Skeleton width={4} height={36} radius={2} /><Skeleton width={34} height={34} radius={17} />
          <View style={{ flex: 1, gap: 4 }}><Skeleton width="65%" height={20} /><Skeleton width="45%" height={14} /></View>
        </View>)}
      </View>
    </SkeletonRegion>
  </View>;
}
