import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppText, BottomSheet, Button } from '../../ui/components';
import { InlineError } from '../../ui/InlineNote';

/** Asked before a person's first feed photo: where the photo is kept and who sees it. Declining only closes the sheet, so the feed stays open. */
export function PhotoConsent({ visible, onAgree, onClose }: { visible: boolean; onAgree: () => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false); const [failed, setFailed] = useState(false);
  const agree = async () => {
    setBusy(true); setFailed(false);
    try { await onAgree(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  return <BottomSheet visible={visible} title={t('feed.consent.title')} onClose={() => { if (!busy) onClose(); }}>
    <AppText>{t('feed.consent.store')}</AppText>
    <AppText>{t('feed.consent.partner')}</AppText>
    {failed && <InlineError text={t('feed.consent.err')} />}
    <Button label={t('feed.consent.agree')} loading={busy} onPress={() => void agree()} />
    <Button label={t('common.later')} variant="ghost" disabled={busy} onPress={onClose} />
  </BottomSheet>;
}
