import { Redirect, router } from 'expo-router';
import { authOptions } from '../../../shared/config/auth';
import { EmailLoginScreen } from './EmailLoginScreen';
import { useApp } from '../../../shared/api/AppContext';
export function EmailLoginPage() {
  const { auth, password } = useApp();
  if (!authOptions.devEmail) return <Redirect href="/login" />;
  return <EmailLoginScreen password={password} onDone={() => {}} onBack={() => router.back()} onApple={() => void auth.apple()} onSignup={() => router.push('/signup')} onForgot={(email) => router.push({ pathname: '/reset', params: { email } })} />;
}
