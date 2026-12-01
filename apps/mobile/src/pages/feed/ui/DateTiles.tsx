import { Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FeedPost } from '../../../shared/api/client';
import { tokens } from '../../../shared/theme/tokens';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { AppText, Banner, Button, GUTTER } from '../../../shared/ui/components';
import { TILE_GAP, tileGrid } from '../model/tileGrid';
import { TilesSkeleton } from './FeedSkeleton';
import { formattedDate } from '../../../shared/lib/dateFormat';
import { thumbOf } from '../../../entities/post';

export function DateTiles({ posts, status, date, onDate, onPost, onRefresh, onPhotoError }: {
  posts: FeedPost[]; status: 'loading' | 'ready' | 'error'; date: string | null;
  onDate: (date: string | null) => void; onPost: (post: FeedPost) => void; onRefresh: () => void; onPhotoError: () => void;
}) {
  const { t, i18n } = useTranslation(); const color = useAppColor();
  const { size } = tileGrid(useWindowDimensions().width); const bleed = { marginHorizontal: -GUTTER }; const onPhoto = tokens.color.app.dark.normal.text;
  const groups = new Map<string, FeedPost[]>();
  for (const post of posts) groups.set(post.postDate, [...(groups.get(post.postDate) ?? []), post]);
  if (status === 'loading') return <View style={bleed}><TilesSkeleton /></View>;
  if (status === 'error') return <Banner kind="danger" text={t('feed.error.title')} body={t('state.error.body')} action={{ label: t('common.retry'), onPress: onRefresh }} />;
  const chosen = date ? groups.get(date) ?? [] : [];
  return <ScrollView style={bleed} contentContainerStyle={{ paddingBottom: 110, gap: tokens.spacing[3] }}>
    {date && <View style={{ paddingHorizontal: GUTTER, alignSelf: 'flex-start' }}><Button compact variant="secondary" label={t('feed.tiles.back')} onPress={() => onDate(null)} /></View>}
    {date && <AppText variant="title" style={{ paddingHorizontal: GUTTER }}>{formattedDate(date, i18n.language, true)}</AppText>}
    {!posts.length && <AppText align="center" style={{ paddingHorizontal: GUTTER }}>{t('feed.empty.body')}</AppText>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP }}>
      {date ? chosen.map((post) => <Pressable key={post.id} accessibilityRole="button" accessibilityLabel={t('feed.tiles.openPhoto')} onPress={() => onPost(post)}>
        <Image source={{ uri: thumbOf(post) }} onError={onPhotoError} style={{ width: size, height: size, backgroundColor: color.surface2 }} />
      </Pressable>) : [...groups].map(([day, photos]) => <Pressable key={day} accessibilityRole="button" accessibilityLabel={t('feed.tiles.pile', { date: formattedDate(day, i18n.language, true), n: photos.length })} onPress={() => onDate(day)} style={{ width: size, height: size }}>
        <Image source={{ uri: thumbOf(photos[0]!) }} onError={onPhotoError} style={{ width: size, height: size, backgroundColor: color.surface2 }} />
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: tokens.spacing[1], paddingVertical: 2, backgroundColor: color.scrim }}>
          <AppText variant="caption" numberOfLines={1} adjustsFontSizeToFit style={{ color: onPhoto }}>{formattedDate(day, i18n.language, true)}</AppText>
          <AppText variant="caption" numberOfLines={1} style={{ color: onPhoto }}>{t('feed.tiles.count', { n: photos.length })}</AppText>
        </View>
      </Pressable>)}
    </View>
  </ScrollView>;
}
