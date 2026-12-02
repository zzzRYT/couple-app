import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FeedPost } from '../../../shared/api/client';
import { useType } from '../../../shared/theme/typography';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { AppText } from '../../../shared/ui/components';
import { Icon } from '../../../shared/ui/Icon';
import { thumbOf } from '../model/feed';

/** One feed post as a calendar day lists it: a small photo, who posted it and the caption. The photo URL is short-lived, so a failed load falls back to a picture tile. */
export function PostRow({ post, name, onPress }: { post: FeedPost; name: string; onPress: () => void }) {
  const { t } = useTranslation(); const color = useAppColor(); const { emphasis } = useType();
  const [failed, setFailed] = useState<string | null>(null); const uri = thumbOf(post);
  return <Pressable accessibilityRole="button" accessibilityLabel={t('feed.row.a11y', { name, caption: post.caption })} onPress={onPress} style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6, paddingHorizontal: 14, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ width: 44, height: 44, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface2 }}>
      {failed === uri ? <Icon name="image" size={22} color={color.text2} /> : <Image source={{ uri }} onError={() => setFailed(uri)} resizeMode="cover" style={{ width: 44, height: 44 }} />}
    </View>
    <View style={{ flex: 1 }}>
      <AppText style={emphasis(15)}>{t('feed.row.title', { name })}</AppText>
      {post.caption !== '' && <AppText tone="text2" numberOfLines={1} variant="bodySm">{post.caption}</AppText>}
    </View>
    <Icon name="forward" size={16} color={color.text2} />
  </Pressable>;
}
