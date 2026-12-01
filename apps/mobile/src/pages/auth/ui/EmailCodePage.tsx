import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { EmailCodeScreen } from './EmailCodeScreen';
import { authOptions } from '../../../shared/config/auth';
import { useApp } from '../../../shared/api/AppContext';
/** Development-only test login; production builds redirect to the OAuth screen. */
export function EmailCodePage() {
  const { auth } = useApp();
  const { email } = useLocalSearchParams<{ email: string }>();
  if (!authOptions.devEmail) return <Redirect href="/login" />;
  return <EmailCodeScreen auth={auth} email={email ?? ''} onDone={() => {}} onBack={() => router.dismissTo('/login')} />;
}
