import { router } from 'expo-router';
import { SpaceChoiceScreen } from './SpaceChoiceScreen';

export function SpaceChoicePage() {
  return <SpaceChoiceScreen onCreate={() => router.push('/create-space')} onJoin={() => router.push('/join')} />;
}
