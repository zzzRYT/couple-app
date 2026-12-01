import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { NotificationSettingsScreen } from './NotificationSettingsScreen';
import { useSpace } from '../../../entities/space';
import { profilesOf } from '../../../entities/space';
import { useApp } from '../../../shared/api/AppContext';
import { FormSkeleton } from '../../../shared/ui/FormSkeleton';
export function NotificationSettingsPage() {
  const { t } = useTranslation(); const { userId } = useApp(); const { state } = useSpace(); const snapshot = state.snapshot;
  if (!snapshot || !userId) return <FormSkeleton fields={2} />;
  return <NotificationSettingsScreen userId={userId} partner={profilesOf(snapshot, t).partner.name} onBack={() => router.back()} />;
}
