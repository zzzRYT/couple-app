import { router, useLocalSearchParams } from 'expo-router';
import { LoginScreen } from './LoginScreen';
import { useApp } from '../../../shared/api/AppContext';
export function LoginPage() {
  const { auth } = useApp();
  const { lastUsed } = useLocalSearchParams<{ lastUsed?: 'kakao' | 'apple' | 'email' }>();
  return <LoginScreen auth={auth} lastUsed={lastUsed} onDone={() => {}} onEmailLogin={() => router.push('/email-login')} onEmail={(email) => router.push({ pathname: '/email-code', params: { email } })} />;
}
