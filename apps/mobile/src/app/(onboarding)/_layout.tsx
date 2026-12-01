import { Stack } from 'expo-router';
import { FlowBackProvider } from '../../shared/ui/FlowBack';
import { CreateFlowProvider } from '../../pages/onboarding';

/** The screen scaffold owns the safe area and the visible back control. */
export default function Layout() {
  return <CreateFlowProvider><FlowBackProvider><Stack screenOptions={{ headerShown: false, gestureEnabled: false }} /></FlowBackProvider></CreateFlowProvider>;
}
