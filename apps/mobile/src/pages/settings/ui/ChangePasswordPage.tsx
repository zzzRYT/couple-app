import { Redirect, router } from 'expo-router';
import { authOptions } from '../../../shared/config/auth';
import { usePassword } from '../../../features/auth';
import { ChangePasswordScreen } from './ChangePasswordScreen';
import { useApp } from '../../../shared/api/AppContext';
/** Back on Security with a fresh value each time: the toast after saving, or the V0-sec-forgot sheet for an Apple account. */
export function ChangePasswordPage() {
  const { password } = useApp();
  const { state, apple } = usePassword();
  const backToSecurity = (param: 'saved' | 'forgot') => router.dismissTo({ pathname: '/settings/security', params: { [param]: String(Date.now()) } });
  if (!authOptions.devEmail) return <Redirect href="/settings/security" />;
  return <ChangePasswordScreen password={password} email={state?.email ?? ''} apple={apple} onBack={() => router.back()} onSaved={() => backToSecurity('saved')}
    onForgot={() => { if (apple) backToSecurity('forgot'); else router.push({ pathname: '/settings/reset-password', params: { email: state?.email ?? '' } }); }} />;
}
