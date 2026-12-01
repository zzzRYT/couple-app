import { Image, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FeedPost } from '../../../shared/api/client';
import { tokens } from '../../../shared/theme/tokens';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { AppText, Banner, Button } from '../../../shared/ui/components';
import { TilesSkeleton } from './FeedSkeleton';
import { formattedDate } from '../../../shared/lib/dateFormat';

export function DateTiles({ posts, status, date, onDate, onPost, onRefresh, onPhotoError }: {
  posts: FeedPost[]; status: 'loading' | 'ready' | 'error'; date: string | null;
  onDate: (date: string | null) => void; onPost: (post: FeedPost) => void; onRefresh: () => void; onPhotoError: () => void;
}) {
  const { t, i18n } = useTranslation(); const color = useAppColor();
  const groups = new Map<string, FeedPost[]>();
  for (const post of posts) groups.set(post.postDate, [...(groups.get(post.postDate) ?? []), post]);
  if (status === 'loading') return <TilesSkeleton />;
  if (status === 'error') return <Banner kind="danger" text={t('feed.error.title')} body={t('state.error.body')} action={{ label: t('common.retry'), onPress: onRefresh }} />;
  const chosen = date ? groups.get(date) ?? [] : [];
  return <ScrollView contentContainerStyle={{ paddingBottom: 110, gap: tokens.spacing[3] }}>
    {date && <Button compact variant="secondary" label={t('feed.tiles.back')} onPress={() => onDate(null)} />}
    {date && <AppText variant="title">{formattedDate(date, i18n.language, true)}</AppText>}
    {!posts.length && <AppText align="center">{t('feed.empty.body')}</AppText>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, padding: 8 }}>
      {date ? chosen.map((post) => <Pressable key={post.id} accessibilityRole="button" accessibilityLabel={t('feed.tiles.openPhoto')} onPress={() => onPost(post)}>
        <Image source={{ uri: post.photoUrl }} onError={onPhotoError} style={{ width: 92, height: 92, borderRadius: 6, backgroundColor: color.surface2 }} />
      </Pressable>) : [...groups].map(([day, photos]) => <Pressable key={day} accessibilityRole="button" accessibilityLabel={t('feed.tiles.pile', { date: formattedDate(day, i18n.language, true), n: photos.length })} onPress={() => onDate(day)} style={{ width: 100, alignItems: 'center', gap: 8 }}>
        <View style={{ width: 92, height: 100, justifyContent: 'center' }}>
          {photos.length > 2 && <Image source={{ uri: photos[2]!.photoUrl }} onError={onPhotoError} style={{ position: 'absolute', width: 88, height: 88, transform: [{ rotate: '-8deg' }], borderRadius: 6, backgroundColor: color.surface2 }} />}
          {photos.length > 1 && <Image source={{ uri: photos[1]!.photoUrl }} onError={onPhotoError} style={{ position: 'absolute', width: 88, height: 88, transform: [{ translateX: 5 }, { rotate: '7deg' }], borderRadius: 6, backgroundColor: color.surface2 }} />}
          <Image source={{ uri: photos[0]!.photoUrl }} onError={onPhotoError} style={{ width: 88, height: 88, borderRadius: 6, backgroundColor: color.surface2 }} />
        </View>
        <AppText align="center" variant="bodySm">{formattedDate(day, i18n.language, true)}</AppText>
        <AppText tone="text2" variant="bodySm">{t('feed.tiles.count', { n: photos.length })}</AppText>
      </Pressable>)}
    </View>
  </ScrollView>;
}
