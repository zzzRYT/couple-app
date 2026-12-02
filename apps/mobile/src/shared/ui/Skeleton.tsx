import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { tokens } from '../theme/tokens';
import { useAppColor } from '../theme/useAppColor';
import { useLoopActive, useReducedMotion } from './motion';
import { useLoopClock } from './useLoopClock';

/** A load that ends sooner than this never shows a placeholder, so quick loads do not flash. */
export const SKELETON_DELAY_MS = 250;
export const SKELETON_PULSE_MS = 1400;
const PulseClock = createContext<SharedValue<number> | null>(null);
/** 1 → 0.55 → 1 once per period, so every block of a region breathes together. */
export function pulseOpacity(elapsedMs: number): number {
  'worklet';
  return 0.775 + 0.225 * Math.cos((2 * Math.PI * elapsedMs) / SKELETON_PULSE_MS);
}
function useShownAfter(delay: number): boolean {
  const [shown, setShown] = useState(delay <= 0);
  useEffect(() => {
    if (delay <= 0) return;
    const timer = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);
  return shown;
}
function Clocked({ children }: { children: ReactNode }) {
  const clock = useLoopClock(SKELETON_PULSE_MS, useLoopActive());
  return <PulseClock.Provider value={clock}>{children}</PulseClock.Provider>;
}
/**
 * One loading region: the placeholder shapes keep their space from the first frame, stay invisible for `delay` ms, then fade in and pulse together.
 * Screen readers get a single "loading" progress item with `label`; the shapes are hidden from them. Reduce Motion keeps the shapes still.
 */
export function SkeletonRegion({ label, delay = SKELETON_DELAY_MS, style, children }: { label: string; delay?: number; style?: ViewStyle; children: ReactNode }) {
  const shown = useShownAfter(delay);
  const reduced = useReducedMotion();
  const body = (
    <View
      accessible={shown} accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite"
      accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'yes' : 'no-hide-descendants'}
      style={[style, !shown && { opacity: 0 }]}
    >
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={{ gap: style?.gap }}>{children}</View>
    </View>
  );
  return reduced ? body : <Clocked>{body}</Clocked>;
}
/** One placeholder shape. Give it the size of the content it stands in for; it pulses with its `SkeletonRegion`. */
export function Skeleton({ width, height = 16, radius = tokens.radius.input, style, testID }: { width?: ViewStyle['width']; height?: number; radius?: number; style?: ViewStyle; testID?: string }) {
  const color = useAppColor();
  const clock = useContext(PulseClock);
  const pulse = useAnimatedStyle(() => ({ opacity: clock ? pulseOpacity(clock.value) : 1 }));
  return <Animated.View testID={testID} style={[{ width, height, borderRadius: radius, backgroundColor: color.surface2 }, style, clock ? pulse : undefined]} />;
}
