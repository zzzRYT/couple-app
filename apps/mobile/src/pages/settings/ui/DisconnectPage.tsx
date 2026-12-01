import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText, Banner, Button, Card, Screen } from '../../../shared/ui/components';
import { Icon } from '../../../shared/ui/Icon';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { CheckRow } from '../../../features/auth';
import { leaveSpace } from '../../../features/space-lifecycle';
import { useApp } from '../../../shared/api/AppContext';
import { useSpace } from '../../../entities/space';
import { profilesOf } from '../../../entities/space';
/**
 * V0-set-disconnect: an empty nav bar with the large heading, the consequences with warning marks, and 취소 under the red button.
 * Settings offers it only to a connected couple; opened alone (a deep link), it goes back to Settings. Read once at open, so the
 * snapshot changing during the disconnect itself never redirects.
 */
export function DisconnectPage() {
  const { t } = useTranslation(); const color = useAppColor(); const { client, userId } = useApp(); const { state, reset, reload } = useSpace();
  const [checked, setChecked] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(false);
  const [alone] = useState(() => !!state.snapshot && state.snapshot.space.memberCount < 2);
  const name = state.snapshot ? profilesOf(state.snapshot, t).partner.name : t('home.pending.partner');
  const disconnect = async () => { setBusy(true); try { await leaveSpace({ close: client.disconnect, releaseSession: client.release, snapshot: state.snapshot, userId, resetSpace: reset, reload }); } catch { setError(true); } finally { setBusy(false); } };
  if (alone) return <Redirect href="/settings" />;
  return <Screen onBack={() => router.back()} footer={<><Button label={t('set.account.disconnect')} variant="danger" disabled={!checked || state.offline} loading={busy} onPress={() => void disconnect()} /><Button label={t('common.cancel')} variant="ghost" onPress={() => router.back()} /></>}>
    <AppText variant="title" accessibilityRole="header">{t('set.disconnect.title')}</AppText>
    <Card style={{ gap: 12 }}>{(['set.disconnect.i1', 'set.disconnect.i2', 'set.disconnect.i3', 'set.disconnect.i4'] as const).map((key) => <View key={key} style={{ flexDirection: 'row', gap: 10 }}><View style={{ paddingTop: 3 }}><Icon name="warn" size={18} color={color.danger} /></View><AppText style={{ flex: 1 }}>{t(key, { name })}</AppText></View>)}</Card>
    <CheckRow label={t('set.confirm.check')} checked={checked} onToggle={() => setChecked(!checked)} />
    {error && <Banner kind="danger" text={t('state.error.title')} />}
  </Screen>;
}
