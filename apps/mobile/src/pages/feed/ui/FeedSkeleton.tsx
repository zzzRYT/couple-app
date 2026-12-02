import { View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../../shared/theme/tokens';
import { GUTTER, Screen, Skeleton, SkeletonRegion } from '../../../shared/ui/components';

/** `PostCard`'s shapes at the photo's reserved size: photo, actions, author and date, caption, comment prompt. */
function PostShapes({ width }: { width: number }) {
  return <View style={{ width }}>
    <Skeleton width={width} height={width} radius={0} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, minHeight: tokens.touch.minimum }}><Skeleton width={26} height={26} radius={13} /><Skeleton width={72} height={16} /></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 12, minHeight: tokens.touch.minimum + 8 }}>
      <Skeleton width={32} height={32} radius={16} /><View style={{ gap: 4 }}><Skeleton width={90} height={16} /><Skeleton width={120} height={14} /></View>
    </View>
    <View style={{ paddingHorizontal: 14, paddingBottom: 12, gap: 6 }}><Skeleton width="90%" height={18} /><Skeleton width="60%" height={18} /></View>
    <View style={{ minHeight: tokens.touch.minimum, justifyContent: 'center', paddingHorizontal: 14, marginBottom: 8 }}><Skeleton width={150} height={16} /></View>
  </View>;
}
/** One feed card while posts load (first page, or the next page at the end of the list). */
export function PostSkeleton({ width }: { width: number }) {
  const { t } = useTranslation();
  return <SkeletonRegion label={t('state.loading')}><PostShapes width={width} /></SkeletonRegion>;
}
/** The date tiles while they load: piles of photos with their date and count, as in `DateTiles`. */
export function TilesSkeleton() {
  const { t } = useTranslation();
  return <SkeletonRegion label={t('state.loading')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, padding: 8 }}>
    {Array.from({ length: 6 }, (_, index) => <View key={index} style={{ alignItems: 'center', gap: 4 }}><Skeleton width={88} height={88} radius={6} style={{ marginTop: 6 }} /><Skeleton width={70} height={14} /><Skeleton width={40} height={14} /></View>)}
  </SkeletonRegion>;
}
/** The comment sheet's list while comments load: avatar, name and a line of text per comment. */
export function CommentsSkeleton() {
  const { t } = useTranslation();
  return <SkeletonRegion label={t('state.loading')} style={{ gap: 12 }}>
    {[0, 1].map((index) => <View key={index} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
      <Skeleton width={28} height={28} radius={14} /><View style={{ flex: 1, gap: 6 }}><Skeleton width={70} height={14} /><Skeleton width="85%" height={18} /></View>
    </View>)}
  </SkeletonRegion>;
}
/** The feed tab before the snapshot arrives: the real title bar, the list/tiles switch, then the first card edge to edge. */
export function FeedPageSkeleton() {
  const { t } = useTranslation(); const width = useWindowDimensions().width;
  return <Screen title={t('feed.title')} scroll={false}>
    <SkeletonRegion label={t('state.loading')} style={{ gap: tokens.spacing[3] }}>
      <View style={{ flexDirection: 'row', gap: 8 }}><Skeleton width={64} height={36} radius={tokens.radius.pill} /><Skeleton width={64} height={36} radius={tokens.radius.pill} /></View>
      <View style={{ marginHorizontal: -GUTTER }}><PostShapes width={width} /></View>
    </SkeletonRegion>
  </Screen>;
}
