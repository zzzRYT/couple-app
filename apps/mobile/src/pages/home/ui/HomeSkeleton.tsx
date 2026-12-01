import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../../shared/theme/tokens';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { Card, Skeleton, SkeletonRegion } from '../../../shared/ui/components';

const row = { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 6 } as const;
/** The home tab before the snapshot arrives: same wordmark, names, day count, next card and upcoming list as `V0HomeScreen`, so nothing moves when it lands. */
export function HomeSkeleton() {
  const { t } = useTranslation(); const color = useAppColor(); const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: color.bg }}>
    <SkeletonRegion label={t('state.loading')} style={{ paddingTop: insets.top, paddingHorizontal: 20, gap: 14 }}>
      <View style={{ minHeight: 48, justifyContent: 'center' }}><Skeleton width={84} height={24} /></View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Skeleton width={96} height={96} radius={48} />
        <Skeleton width={180} height={24} />
        <Skeleton width={72} height={22} />
        <Skeleton width={210} height={64} style={{ marginVertical: 5 }} />
        <Skeleton width={140} height={22} />
      </View>
      <Card tone="line" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
        <Skeleton width={48} height={48} radius={tokens.radius.card} />
        <View style={{ flex: 1, gap: 4 }}><Skeleton width={70} height={16} /><Skeleton width="70%" height={22} /><Skeleton width="50%" height={16} /></View>
        <Skeleton width={56} height={32} />
      </Card>
      <View style={{ minHeight: 32, justifyContent: 'center' }}><Skeleton width={110} height={20} /></View>
      <View style={{ borderWidth: tokens.border.outline.normal, borderColor: color.divider, borderRadius: tokens.radius.card, overflow: 'hidden' }}>
        {[0, 1, 2].map((index) => <View key={index} style={[row, index > 0 && { borderTopWidth: 1, borderColor: color.divider }]}>
          <Skeleton width={34} height={34} radius={tokens.radius.input} />
          <View style={{ flex: 1, gap: 4 }}><Skeleton width="60%" height={18} /><Skeleton width="40%" height={14} /></View>
          <Skeleton width={44} height={18} />
        </View>)}
      </View>
    </SkeletonRegion>
  </View>;
}
