import { router } from 'expo-router';
import { PrePromptScreen } from './PrePromptScreen';
import { useApp } from '../../../shared/api/AppContext';
export function NotifyIntroPage() {
  const { userId } = useApp();
  return <PrePromptScreen userId={userId} onDone={() => router.dismissTo('/home')} />;
}
