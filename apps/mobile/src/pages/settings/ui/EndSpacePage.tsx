import { router } from 'expo-router';
import { EndSpaceScreen } from './EndSpaceScreen';
import { leaveSpace } from '../../../features/space-lifecycle';
import { useSpace } from '../../../entities/space';
import { useApp } from '../../../shared/api/AppContext';

/** Pushed over the tabs so the tab bar is hidden while the decision is made. The entry gate takes over once the space is gone. */
export function EndSpacePage() {
  const { client, userId } = useApp();
  const { state, reset, reload } = useSpace();
  const onEnd = () => leaveSpace({ close: client.endSpace, releaseSession: client.release, snapshot: state.snapshot, userId, resetSpace: reset, reload });
  return <EndSpaceScreen onEnd={onEnd} onCancel={() => router.back()} />;
}
