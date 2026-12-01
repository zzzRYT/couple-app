import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../../shared/theme/tokens';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { Screen, Skeleton, SkeletonRegion } from '../../../shared/ui/components';

/** The anniversaries list before the snapshot arrives: title, filter chips and rows with the real row height. */
export function AnniversariesSkeleton() {
  const { t } = useTranslation(); const color = useAppColor();
  return <Screen>
    <SkeletonRegion label={t('state.loading')} style={{ gap: tokens.spacing[3] }}>
      <Skeleton width={150} height={32} />
      <View style={{ flexDirection: 'row', gap: 8 }}>{[56, 72, 72].map((width, index) => <Skeleton key={index} width={width} height={36} radius={tokens.radius.pill} />)}</View>
      <View style={{ borderWidth: tokens.border.outline.normal, borderColor: color.divider, borderRadius: tokens.radius.card, overflow: 'hidden' }}>
        {[0, 1, 2, 3, 4].map((index) => <View key={index} style={[{ minHeight: 64, paddingHorizontal: 14, paddingVertical: 6, gap: 12, flexDirection: 'row', alignItems: 'center' }, index > 0 && { borderTopWidth: 1, borderColor: color.divider }]}>
          <Skeleton width={40} height={40} radius={tokens.radius.input} />
          <View style={{ flex: 1, gap: 4 }}><Skeleton width="55%" height={18} /><Skeleton width="35%" height={14} /></View>
          <Skeleton width={48} height={18} />
        </View>)}
      </View>
    </SkeletonRegion>
  </Screen>;
}
