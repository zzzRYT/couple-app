import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ProfileScreen } from '../../../features/profile-edit';
import { useApp } from '../../../shared/api/AppContext';
import { useSpace } from '../../../entities/space';
import { profilesOf } from '../../../entities/space';
import { MeSkeleton } from './SettingsSkeleton';
/** V0-set-me. Offline (also after a failed refresh) the screen stays with its back button; only 저장 waits. */
export function MePage() {
  const { t } = useTranslation(); const { client } = useApp(); const { state, refresh } = useSpace(); const snapshot = state.snapshot;
  if (!snapshot) return <MeSkeleton />;
  const { me, partner } = profilesOf(snapshot, t);
  const partnerWaits = snapshot.members.find((member) => member.userId === partner.userId)?.hasBirthday === false;
  return <ProfileScreen partnerWait={partnerWaits ? t('set.me.birthday.partnerWait', { name: partner.name }) : undefined} editing offline={state.offline} initialName={me.name} initialBirthday={snapshot.me.birthday} onBack={() => router.back()} onSave={async (name, birthday) => { await client.saveMemberProfile(name, birthday); await refresh(); router.back(); }}
    onPhoto={async (image) => { await client.saveProfilePhoto(image); await refresh(); }} onRemovePhoto={async () => { await client.removeProfilePhoto(); await refresh(); }} />;
}
