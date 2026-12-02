import { memo, useRef, useState } from 'react';
import { Animated, Image, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FeedPost } from '../../../shared/api/client';
import { tokens } from '../../../shared/theme/tokens';
import { useType } from '../../../shared/theme/typography';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { AppText, IconButton } from '../../../shared/ui/components';
import { Icon } from '../../../shared/ui/Icon';
import { useReducedMotion } from '../../../shared/ui/motion';
import { formattedDate } from '../../../shared/lib/dateFormat';
import { Avatar } from '../../../entities/space';
import { captionPreview, isDoubleTap, mediaHeight, photosOf } from '../../../entities/post';
import { CHOICE_ICON } from '../model/compose';

export type PostCardProps = {
  post: FeedPost; width: number; mine: boolean; name: string; timeZone: string; offline: boolean;
  onEditDate: (post: FeedPost) => void; onLike: (post: FeedPost, liked: boolean) => void; onComments: (post: FeedPost) => void; onDelete: (post: FeedPost) => void; onPhotoError: () => void;
};
/**
 * One post, photos first in a paper frame: the photos at the first one's reserved height (swiped one by one, with a page indicator, when there are several), the actions,
 * who, when and where with the weather and mood, the caption and tags, then a way into the comments. Memoized so a like redraws one card.
 */
export const PostCard = memo(function PostCard({ post, width, mine, name, offline, onLike, onComments, onDelete, onEditDate, onPhotoError }: PostCardProps) {
  const { t, i18n } = useTranslation(); const color = useAppColor(); const { emphasis } = useType(); const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false); const [page, setPage] = useState(0);
  const photos = photosOf(post); const photoWidth = Math.max(1, width - 56); const height = mediaHeight(photoWidth, photos[0]!.width, photos[0]!.height);
  const lastTap = useRef<number | null>(null); const pop = useRef(new Animated.Value(0)).current;
  const caption = captionPreview(post.caption);
  // Tags already written as #words in the caption are not repeated under it.
  const tags = (post.tags ?? []).filter((tag) => !post.caption.toLowerCase().includes(`#${tag}`));
  // A double tap only ever likes; the heart button is the way to take a like back.
  const tapPhoto = () => {
    const now = Date.now();
    if (!isDoubleTap(lastTap.current, now)) { lastTap.current = now; return; }
    lastTap.current = null;
    if (offline) return;
    if (!post.likedByMe) onLike(post, true);
    if (!reduced) Animated.sequence([Animated.spring(pop, { toValue: 1, useNativeDriver: true }), Animated.timing(pop, { toValue: 0, duration: 200, delay: 300, useNativeDriver: true })]).start();
  };
  return <View style={{ width: width - 40, marginHorizontal: 20, padding: 8, borderRadius: tokens.radius.polaroid, backgroundColor: color.surface }}>
    <View style={{ width: photoWidth, height }}>
      <ScrollView horizontal pagingEnabled scrollEnabled={photos.length > 1} showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(event) => setPage(Math.round(event.nativeEvent.contentOffset.x / photoWidth))}>
        {photos.map((photo, index) => <Pressable key={photo.url} accessibilityRole="image" accessibilityLabel={photos.length > 1 ? t('feed.photo.a11y.many', { name, i: index + 1, n: photos.length }) : t('feed.photo.a11y', { name })} onPress={tapPhoto} style={{ width: photoWidth, height, backgroundColor: color.surface2 }}>
          <Image source={{ uri: photo.url }} onError={onPhotoError} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        </Pressable>)}
      </ScrollView>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', opacity: pop, transform: [{ scale: pop }] }}><Icon name="heart" size={96} color={color.onPrimary} fill={color.onPrimary} /></Animated.View>
      {photos.length > 1 && <View pointerEvents="none" style={{ position: 'absolute', top: 12, right: 12, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.55)' }}><AppText variant="bodySm" style={{ color: '#FFFFFF' }}>{`${page + 1}/${photos.length}`}</AppText></View>}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }}>
      {photos.length > 1 && <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
        {photos.map((photo, index) => <View key={photo.url} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: index === page ? color.primary : color.divider }} />)}
      </View>}
      <Pressable accessibilityRole="button" accessibilityLabel={t(post.likedByMe ? 'feed.unlike' : 'feed.like')} accessibilityState={{ selected: post.likedByMe, disabled: offline }} disabled={offline} onPress={() => onLike(post, !post.likedByMe)} hitSlop={4}
        style={({ pressed }) => ({ width: tokens.touch.minimum, height: tokens.touch.minimum, alignItems: 'center', justifyContent: 'center', opacity: offline ? 0.5 : pressed ? 0.7 : 1 })}>
        <Icon name="heart" size={26} color={post.likedByMe ? color.primary : color.text} fill={post.likedByMe ? color.primary : undefined} />
      </Pressable>
      <AppText style={[emphasis(14), { flex: 1 }]}>{t('feed.likes', { n: post.likeCount })}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={t('feed.comments', { n: post.commentCount })} onPress={() => onComments(post)} style={({ pressed }) => ({ minHeight: tokens.touch.minimum, justifyContent: 'center', paddingHorizontal: 12, opacity: pressed ? 0.7 : 1 })}>
        <AppText tone="text2" style={emphasis(14)}>{t('feed.comments', { n: post.commentCount })}</AppText>
      </Pressable>
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 12, paddingRight: mine ? 0 : 12, minHeight: tokens.touch.minimum + 8 }}>
      <Avatar owner={mine ? 'me' : 'partner'} name={name} size={32} />
      <View style={{ flex: 1 }}><AppText style={emphasis(15)}>{name}</AppText><AppText tone="text2" variant="bodySm">{post.place ? t('feed.when.where', { date: formattedDate(post.postDate, i18n.language, true), place: post.place }) : formattedDate(post.postDate, i18n.language, true)}</AppText></View>
      {[post.weather && { icon: CHOICE_ICON[post.weather], label: t(`feed.weather.${post.weather}`) }, post.mood && { icon: CHOICE_ICON[post.mood], label: t(`feed.mood.${post.mood}`) }].map((choice) => choice && <AppText key={choice.label} accessibilityLabel={choice.label} style={{ fontSize: 20 }}>{choice.icon}</AppText>)}
      {mine && <IconButton plain compact icon="clock" label={t('feed.tiles.date')} disabled={offline} onPress={() => onEditDate(post)} />}
      {mine && <IconButton plain compact icon="trash" label={t('feed.delete')} disabled={offline} onPress={() => onDelete(post)} />}
    </View>
    {(post.caption !== '' || tags.length > 0) && <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
      {post.caption !== '' && <AppText>{expanded ? post.caption : caption.text}</AppText>}
      {tags.length > 0 && <AppText tone="primary">{tags.map((tag) => `#${tag}`).join(' ')}</AppText>}
      {caption.more && !expanded && <Pressable accessibilityRole="button" accessibilityLabel={t('feed.more')} onPress={() => setExpanded(true)} style={{ minHeight: tokens.touch.minimum, justifyContent: 'center', alignSelf: 'flex-start' }}><AppText tone="text2">{t('feed.more')}</AppText></Pressable>}
    </View>}
    <Pressable accessibilityRole="button" accessibilityLabel={t('feed.comment.ph')} onPress={() => onComments(post)} style={({ pressed }) => ({ minHeight: tokens.touch.minimum, justifyContent: 'center', paddingHorizontal: 14, marginBottom: 8, opacity: pressed ? 0.7 : 1 })}>
      <AppText tone="text2">{t('feed.comment.ph')}</AppText>
    </Pressable>
  </View>;
});
