import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { JoinScreen } from './JoinScreen';
import { useMoveToPartner } from '../../../features/space-lifecycle';
import { useApp } from '../../../shared/api/AppContext';
import { useSpace } from '../../../entities/space';

/** V0-connect-code: enter the partner's code from Home or Settings (V0-10). */
export function ConnectCodePage() {
  const { client } = useApp();
  const { reload } = useSpace();
  const { ready, ownCode, move } = useMoveToPartner();
  if (!ready) return null;
  return <JoinScreen readClipboard={Clipboard.getStringAsync} onBack={() => router.back()} previewInvitation={client.previewInvitation} acceptInvitation={client.acceptInvitation}
    moveFromSpace={move} ownCode={ownCode} onJoined={() => { void reload(); }} onOpenSpace={() => router.back()} />;
}
