import { router } from 'expo-router';
import { getCalendars } from 'expo-localization';
import { ProfileScreen } from '../../../features/profile-edit';
import { useCreateFlow } from '../model/CreateFlowContext';
import { useApp } from '../../../shared/api/AppContext';
import { useSpace } from '../../../entities/space';
import { isAppleAccount } from '../../../features/auth';
import { track } from '../../../shared/lib/analytics';
export function ProfilePage() {
  const { client, session } = useApp();
  const method = isAppleAccount(session?.user.app_metadata) ? 'apple' : 'email';
  const { date, setDate } = useCreateFlow();
  const { entry, refresh, reload, queueInviteAfterActivation } = useSpace();
  return <ProfileScreen onBack={entry === 'active' ? undefined : () => router.dismissTo('/create-space')} onSave={async (name, birthday) => {
    await client.saveMemberProfile(name, birthday);
    if (entry === 'active') { await refresh(); track('signup_completed', { method, path: 'joined_space' }); return; }
    if (!date) throw new Error('Missing start date');
    const zone = getCalendars()[0]?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    await client.createSpace(date, zone);
    setDate(null); queueInviteAfterActivation(); await reload(); track('signup_completed', { method, path: 'created_space' });
  }} />;
}
