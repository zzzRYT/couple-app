import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { authOptions } from '../../../shared/config/auth';
import { ResetScreen } from '../../../features/auth';
import { useApp } from '../../../shared/api/AppContext';
export function ResetPage() {
  const { auth, password } = useApp();
  const { email } = useLocalSearchParams<{ email?: string }>();
  if (!authOptions.devEmail) return <Redirect href="/login" />;
  return <ResetScreen password={password} initialEmail={email ?? ''} onBack={() => router.back()} onApple={() => void auth.apple()} />;
}
