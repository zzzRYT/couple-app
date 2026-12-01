import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSpace } from '../../../entities/space';
import { useApp } from '../../../shared/api/AppContext';
import { cancelV0Notifications } from '../../../entities/notification';
import { clearV0LocalData } from '../../../entities/space';
import { readV0Cache } from '../../../entities/space';
import { profilesOf } from '../../../entities/space';
import { AppText, Banner, Button, Screen } from '../../../shared/ui/components';
import { mascotPoses } from '../../../shared/catalog/catalog';
export function EndedPage() {
  const { t } = useTranslation(); const { client, userId } = useApp(); const { ended, reload, state } = useSpace();
  const [name, setName] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState(false);
  const snapshot = state.snapshot;
  useEffect(() => {
    if (!ended || !userId) return;
    let active = true;
    void (async () => {
      const cached = await readV0Cache(userId);
      const people = snapshot ?? cached?.snapshotV0Part;
      if (active && people && ended.kind !== 'account_deleted') setName(profilesOf(people, t).partner.name);
      await clearV0LocalData(userId, snapshot?.space.spaceId ?? cached?.spaceId).catch(() => undefined);
      await cancelV0Notifications().catch(() => undefined);
    })();
    return () => { active = false; };
  }, [ended, userId, snapshot]);
  if (!ended) return null;
  const title = ended.kind === 'account_deleted' ? 'end.byPartnerDeleted' : ended.by === 'me' ? 'end.done.title' : ended.kind === 'disconnect' ? 'end.byPartnerDisconnect' : 'end.byPartner';
  const proceed = async () => { setBusy(true); setError(false); try { await client.ackEnded(); await reload(); } catch { setError(true); } finally { setBusy(false); } };
  return <Screen center footer={<>{error && <Banner kind="danger" text={t('state.error.title')} body={t('state.error.body')} />}<Button label={t('state.ended.cta')} loading={busy} onPress={() => void proceed()} /></>}><Image accessibilityElementsHidden importantForAccessibility="no" source={mascotPoses.sleep} resizeMode="contain" style={{ width: 160, height: 160, alignSelf: 'center' }} /><AppText variant="title" align="center">{t(title, { name: name ?? t('home.pending.partner') })}</AppText><AppText tone="text2" align="center">{t('state.ended.body')}</AppText></Screen>;
}
