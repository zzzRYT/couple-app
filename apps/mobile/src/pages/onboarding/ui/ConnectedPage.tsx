import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useTranslation } from 'react-i18next';
import { useApp } from '../../../shared/api/AppContext';
import { readNotifyPrefs } from '../../../entities/notification';
import { useSpace } from '../../../entities/space';
import { profilesOf } from '../../../entities/space';
import { Avatar } from '../../../entities/space';
import { AppText, Button, Screen } from '../../../shared/ui/components';
import { CheerMascot } from '../../../shared/ui/CheerMascot';
import { Icon } from '../../../shared/ui/Icon';
import { tokens } from '../../../shared/theme/tokens';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { useType } from '../../../shared/theme/typography';
import { dayCount } from '../../../entities/anniversary';
import { useNow } from '../../../shared/lib/useNow';
import { track } from '../../../shared/lib/analytics';
export function ConnectedPage() {
  const { t } = useTranslation(); const { userId } = useApp(); const { spaceId, state } = useSpace(); const now = useNow(); const color = useAppColor(); const { emphasis } = useType();
  const snapshot = state.snapshot;
  // The snapshot lists members by join time, so the first one made the space.
  const creator = snapshot?.members[0]?.userId;
  useEffect(() => { if (spaceId && userId) void SecureStore.setItemAsync(`v0.connected.seen.${spaceId}.${userId}`, 'true'); }, [spaceId, userId]);
  useEffect(() => { if (spaceId && userId && creator) track('couple_connected', { role: creator === userId ? 'creator' : 'joiner' }); }, [spaceId, userId, creator]);
  if (!snapshot) return null;
  const { me, partner: { name: partner } } = profilesOf(snapshot, t);
  const count = dayCount(snapshot.space.anniversaryDate, now, snapshot.space.timeZone);
  const n = count.ok ? count.dayCount : 0;
  const start = async () => {
    const prefs = userId ? await readNotifyPrefs(userId) : null;
    if (prefs && !prefs.prePromptSeen) router.replace('/notify-intro'); else router.dismissTo('/home');
  };
  return <Screen footer={<Button label={t('start.connected.cta')} onPress={() => void start()} />}>
    <View style={{ marginTop: tokens.spacing[6] }}><CheerMascot size={170} label={t('mascot.alt.cheer')} /></View>
    <AppText variant="title" align="center">{t('start.connected.title')}</AppText>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: tokens.spacing[1] }}>
      <Avatar owner="me" name={me.name} size={40} /><AppText style={emphasis(18)}>{me.name}</AppText><Icon name="heart" size={16} color={color.primary} fill={color.primary} /><Avatar owner="partner" name={partner} size={40} /><AppText style={emphasis(18)}>{partner}</AppText>
    </View>
    <AppText tone="text2" align="center">{t('start.connected.body', { name: partner, n })}</AppText>
    <AppText variant="display" align="center">{t('dday.big', { n })}</AppText>
  </Screen>;
}
