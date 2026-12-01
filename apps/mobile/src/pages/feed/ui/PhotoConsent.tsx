import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../../shared/theme/tokens';
import { AppText, Button, Screen } from '../../../shared/ui/components';
import { InlineError } from '../../../shared/ui/InlineNote';

/**
 * Asked before a person's first feed photo: where the photo is kept and who sees it. Declining only goes back, so the feed stays open.
 * A screen in place of the feed, not a sheet: iOS does not open the photo picker while a sheet is still closing.
 */
export function PhotoConsent({ onAgree, onClose }: { onAgree: () => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false); const [failed, setFailed] = useState(false);
  const agree = async () => {
    setBusy(true); setFailed(false);
    try { await onAgree(); } catch { setFailed(true); setBusy(false); }
  };
  // The buttons follow the text in the body: a footer would sit under the tab bar, which stays on the feed tab.
  return <Screen onBack={busy ? undefined : onClose} title={t('feed.title')}>
    <AppText variant="title" accessibilityRole="header" style={{ marginTop: tokens.spacing[3] }}>{t('feed.consent.title')}</AppText>
    <AppText>{t('feed.consent.store')}</AppText>
    <AppText>{t('feed.consent.partner')}</AppText>
    {failed && <InlineError text={t('feed.consent.err')} />}
    <Button label={t('feed.consent.agree')} loading={busy} onPress={() => void agree()} />
    <Button label={t('common.later')} variant="ghost" disabled={busy} onPress={onClose} />
  </Screen>;
}
