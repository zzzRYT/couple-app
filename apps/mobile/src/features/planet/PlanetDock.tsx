import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppColor } from '../../theme/useAppColor';
import { useDisplayAppearance } from '../../lib/preferences';
import { Icon, type IconName } from '../../ui/Icon';

export type DockItem = 'farm' | 'decorate' | 'aroomi' | 'bag';
const items: ReadonlyArray<{ key: DockItem; icon: IconName; label: string }> = [
  { key: 'farm', icon: 'sprout', label: 'planet.dock.farm' },
  { key: 'decorate', icon: 'sparkle', label: 'planet.dock.decorate' },
  { key: 'aroomi', icon: 'shirt', label: 'planet.dock.aroomi' },
  { key: 'bag', icon: 'box', label: 'planet.playBag' },
];

/** DS06 paper dock: one look on every device, directly above the native tab bar. Nothing selected means looking around. */
export function PlanetDock({ selected, onSelect, disabled = [] }: { selected: DockItem | null; onSelect: (item: DockItem) => void; disabled?: readonly DockItem[] }) {
  const { t } = useTranslation(); const color = useAppColor(); const { scheme } = useDisplayAppearance();
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', alignSelf: 'stretch', maxWidth: 480, height: 64, padding: 6, gap: 4, borderRadius: 28, backgroundColor: color.surface, borderWidth: scheme === 'dark' ? 1.5 : 0, borderColor: color.border }}>
    {items.map((item) => {
      const active = selected === item.key; const off = disabled.includes(item.key);
      return <Pressable key={item.key} accessibilityRole="tab" accessibilityLabel={t(item.label)} accessibilityState={{ selected: active, disabled: off }} accessibilityShowsLargeContentViewer accessibilityLargeContentTitle={t(item.label)} disabled={off} onPress={() => onSelect(item.key)}
        style={{ flex: 1, height: 52, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: active ? color.surface2 : 'transparent', opacity: off ? 0.45 : 1 }}>
        <Icon name={item.icon} size={20} color={active ? color.text : color.text2} />
        <Text maxFontSizeMultiplier={1.5} numberOfLines={1} style={{ fontSize: 12, lineHeight: 14, fontWeight: '700', color: active ? color.text : color.text2 }}>{t(item.label)}</Text>
      </Pressable>;
    })}
  </View>;
}
