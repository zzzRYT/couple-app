import { router } from 'expo-router';
import { ConnectScreen } from './ConnectScreen';

/** V0-connect: Settings › 상대 while nobody has joined yet (V0-10). */
export function ConnectPage() {
  return <ConnectScreen onBack={() => router.back()} onSend={() => router.push('/invite')} onEnter={() => router.push('/connect-code')} />;
}
