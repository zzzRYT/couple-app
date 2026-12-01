import { router } from 'expo-router';
import { TestModeSection } from './testMode';
import { V0SettingsScreen } from './V0SettingsScreen';
import { logout } from '../model/logout';
import { appVersionLabel } from '../../../shared/config/version';
import { useSpace } from '../../../entities/space';
import { useApp } from '../../../shared/api/AppContext';
import { usePassword } from '../../../features/auth';
import { clearPendingInvite } from '../../../entities/space';
import { SettingsSkeleton } from './SettingsSkeleton';
import { useFirstFocus } from '../../../shared/lib/useFirstFocus';
/** A tab: nothing is drawn until it is first opened. */
export function SettingsPage() {
  return useFirstFocus() ? <Settings /> : null;
}
function Settings() {
  const { auth, client, userId } = useApp(); const { state, reset, refresh } = useSpace(); const { apple } = usePassword(); const snapshot = state.snapshot;
  if (!snapshot) return <SettingsSkeleton />;
  return <V0SettingsScreen snapshot={snapshot} testMode={<TestModeSection key={`${snapshot.me.userId}-${state.offline}`} userId={snapshot.me.userId} offline={state.offline} />} offline={state.offline} version={appVersionLabel()} apple={apple} navigate={(route) => router.push(`/settings/${route}`)}
    onLogout={() => logout({ auth, releaseSession: client.release, clearPendingInvite, resetSpace: reset, snapshot, userId })}
    onZone={async (zone) => { try { await client.updateTimeZone(snapshot.space.spaceId, zone, snapshot.space.updatedAt); } finally { await refresh(); } }} />;
}
