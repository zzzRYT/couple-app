import * as Clipboard from 'expo-clipboard';
import { usePassword } from '../../../features/auth';
import { SetPasswordFlow } from '../../../features/auth';
import { useApp } from '../../../shared/api/AppContext';

/** V0-auth-setpw-prompt after a first Apple sign-in. Either way the prompt is answered, so it never comes back. */
export function SetPasswordPromptPage() {
  const { password } = useApp();
  const { state, markPromptSeen, reload } = usePassword();
  return <SetPasswordFlow password={password} email={state?.email ?? ''} copy={Clipboard.setStringAsync} onLater={() => void markPromptSeen()} onDone={() => { void markPromptSeen().then(reload); }} />;
}
