import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../../shared/theme/tokens';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { Screen, Skeleton, SkeletonRegion, useTabBarClearance } from '../../../shared/ui/components';

const card = { borderWidth: tokens.border.outline.normal, borderRadius: tokens.radius.card, overflow: 'hidden' } as const;
/** The settings tab before the snapshot arrives: title, the profile card, then labelled groups of rows at the settings page's spacing. */
export function SettingsSkeleton() {
  const { t } = useTranslation(); const color = useAppColor(); const clearance = useTabBarClearance();
  const group = (rows: number) => <View style={[card, { borderColor: color.divider }]}>
    {Array.from({ length: rows }, (_, index) => <View key={index} style={[{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 }, index > 0 && { borderTopWidth: 1, borderColor: color.divider }]}>
      <Skeleton width={34} height={34} radius={tokens.radius.input} /><Skeleton width="45%" height={18} />
    </View>)}
  </View>;
  return <ScrollView scrollEnabled={false} style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={{ padding: 20, paddingBottom: clearance + 20 }}>
    <SkeletonRegion label={t('state.loading')} style={{ gap: 8 }}>
      <Skeleton width={110} height={32} />
      <View style={[card, { borderColor: color.divider, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }]}>
        <Skeleton width={56} height={56} radius={28} /><View style={{ flex: 1, gap: 6 }}><Skeleton width="40%" height={20} /><Skeleton width="60%" height={14} /></View>
      </View>
      <Skeleton width={90} height={16} style={{ marginTop: 8 }} />{group(2)}
      <Skeleton width={90} height={16} style={{ marginTop: 8 }} />{group(2)}
      <Skeleton width={90} height={16} style={{ marginTop: 8 }} />{group(3)}
    </SkeletonRegion>
  </ScrollView>;
}
/** The profile page before the snapshot arrives: the photo and the profile fields. */
export function MeSkeleton() {
  const { t } = useTranslation();
  return <Screen onBack={() => undefined}>
    <SkeletonRegion label={t('state.loading')} style={{ gap: tokens.spacing[3], alignItems: 'center' }}>
      <Skeleton width={96} height={96} radius={48} />
      {[0, 1].map((index) => <View key={index} style={{ alignSelf: 'stretch', gap: tokens.spacing[1] }}><Skeleton width={72} height={16} /><Skeleton width="100%" height={tokens.touch.minimum} /></View>)}
    </SkeletonRegion>
  </Screen>;
}
