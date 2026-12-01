import { Redirect, router } from 'expo-router';
import { authOptions } from '../../../shared/config/auth';
import { SignupScreen } from './SignupScreen';
import { useApp } from '../../../shared/api/AppContext';
export function SignupPage() {
  const { auth, password } = useApp();
  if (!authOptions.devEmail) return <Redirect href="/login" />;
  return <SignupScreen password={password} onBack={() => router.back()} onApple={() => void auth.apple()} />;
}
