import { useEffect } from 'react';
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDisplayAppearance } from '../lib/preferences';
import { tokens } from '../theme/tokens';
import { useAppColor } from '../theme/useAppColor';
import { AppText } from './components';
import { Icon, type IconName } from './Icon';
import { useReducedMotion } from './motion';

type DockItem = { id: string; label: string; icon: IconName; badge?: boolean; accessibilityLabel?: string };
type Props = {
  items: readonly DockItem[];
  selected: string;
  onSelect: (id: string) => void;
  hidden?: boolean;
  /** Total height from the bottom edge, including the safe area. */
  tabBarHeight?: number;
};

/** Place in a full-screen overlay whose bottom edge matches the device window. */
export function PlanetDock({ items, selected, onSelect, hidden = false, tabBarHeight }: Props) {
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(hidden ? 0 : 1);
  useEffect(() => { opacity.value = withTiming(hidden ? 0 : 1, { duration: reduced ? 0 : tokens.motion.base }); }, [hidden, opacity, reduced]);
  const visibility = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const color = useAppColor();
  const { scheme } = useDisplayAppearance();
  const shadow = tokens.elevation[scheme].overlay;
  const scale = Math.min(Math.max(fontScale, 1), 1.5);
  const bottom = (tabBarHeight ?? (Platform.OS === 'ios' ? 49 : 80) + insets.bottom) + tokens.space.md;
  return (
    <Animated.View testID="planet-dock" pointerEvents={hidden ? "none" : "box-none"} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? "no-hide-descendants" : "auto"} style={[{ position: 'absolute', left: tokens.space.lg, right: tokens.space.lg, bottom, alignItems: 'center' }, visibility]}>
      <View style={{ width: '100%', maxWidth: 480, backgroundColor: color.surface, borderRadius: tokens.radius.sheet, borderWidth: scheme === 'dark' ? tokens.border.panel : 0, borderColor: color.border, shadowColor: shadow.color, shadowOpacity: shadow.opacity, shadowRadius: shadow.radius, shadowOffset: { width: 0, height: shadow.offsetY }, elevation: 8 }}>
        <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-around', padding: 6, gap: tokens.space.xs }} showsHorizontalScrollIndicator={false}>
          {items.map((item) => {
            const active = item.id === selected;
            return <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.accessibilityLabel ?? item.label} accessibilityState={{ selected: active }} onPress={() => onSelect(item.id)} style={({ pressed }) => ({ minWidth: tokens.touch.minimum, minHeight: 52 + (scale - 1) * 16, paddingHorizontal: tokens.space.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? color.surface2 : 'transparent', borderRadius: 20, opacity: pressed ? 0.88 : 1 })}>
              <View><Icon name={item.icon} size={20 * scale} color={active ? color.text : color.text2} />{item.badge && <View testID={`badge-${item.id}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', right: -2, top: -2, width: 8, height: 8, borderRadius: tokens.radius.pill, backgroundColor: color.primary }} />}</View>
              <AppText variant="caption" tone={active ? 'text' : 'text2'} align="center" maxFontSizeMultiplier={1.5} style={{ fontWeight: '700' }}>{item.label}</AppText>
            </Pressable>;
          })}
        </ScrollView>
      </View>
    </Animated.View>
  );
}
