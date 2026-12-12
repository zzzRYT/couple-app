import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../../ui/components';
import type { SharedPlanetItem } from './playApi';
import { planetCatalog } from './playCatalog';

type Props = {
  visible: boolean;
  items: readonly SharedPlanetItem[]; userId: string | null; online: boolean;
  onTake: (item: SharedPlanetItem) => void;
  onStore: (item: SharedPlanetItem) => void;
  onInteract: (item: SharedPlanetItem, action: string) => void;
  onClose: () => void;
};
const categories = ['all', 'nature', 'furniture', 'buildings', 'food', 'couple'] as const;
const categoryKey = { all: 'planet.playAll', nature: 'planet.playNature', furniture: 'planet.playFurniture', buildings: 'planet.playBuildings', food: 'planet.playFood', couple: 'planet.playCouple' } as const;
const actionKey: Record<string, string> = { sit: 'planet.playSit', toggle: 'planet.playToggle', open: 'planet.playOpen', tend: 'planet.playTend' };

export function PlayPanel({ visible, items, userId, online, onTake, onStore, onInteract, onClose }: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'stored' | 'placed'>('stored');
  const [category, setCategory] = useState<(typeof categories)[number]>('all');
  const [search, setSearch] = useState('');
  const selected = items.filter((item) => {
    const meta = planetCatalog[item.asset_id];
    return !!meta && (tab === 'stored' ? item.position === null : item.position !== null) && (category === 'all' || meta.category === category) && t(`planet.item.${item.asset_id}`).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  });
  const button = (label: string, onPress: () => void, disabled = false, selected?: boolean) => <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress} style={{ padding: 8, borderRadius: 12, borderWidth: 1.5, borderColor: selected ? '#8A6A4F' : 'transparent', backgroundColor: disabled ? '#DDD8D0' : '#F5E7CE' }}><Text>{label}</Text></Pressable>;
  // The house sheet sits above the tab bar, avoids the keyboard and scrolls as one list.
  return <BottomSheet visible={visible} title={t('planet.playBag')} onClose={onClose}>
    <View style={{ flexDirection: 'row', gap: 8 }}>{button(t('planet.playStored'), () => setTab('stored'), false, tab === 'stored')}{button(t('planet.playPlaced'), () => setTab('placed'), false, tab === 'placed')}</View>
    <TextInput accessibilityLabel={t('planet.playSearch')} placeholder={t('planet.playSearch')} value={search} onChangeText={setSearch} style={{ borderWidth: 1, borderColor: '#A28D79', borderRadius: 10, padding: 8 }} />
    <ScrollView horizontal>{categories.map((entry) => <View key={entry} style={{ marginRight: 6 }}>{button(t(categoryKey[entry]), () => setCategory(entry), false, category === entry)}</View>)}</ScrollView>
    <View>{selected.map((item) => {
      const meta = planetCatalog[item.asset_id]!;
      const inUse = !!item.reserved_by && item.reserved_by !== userId && !!item.reserved_until && Date.parse(item.reserved_until) > Date.now();
      return <View key={item.id} style={{ paddingVertical: 8, gap: 6 }}>
        <Text>{t(`planet.item.${item.asset_id}`)}{inUse ? ` · ${t('planet.playInUse')}` : ''}</Text>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {button(t(item.position ? 'planet.playMove' : 'planet.playCarry'), () => onTake(item), inUse || !online)}
          {!!item.position && <>{button(t('planet.playLook'), () => onInteract(item, 'look'), inUse || !online)}{meta.interaction && button(t(actionKey[meta.interaction]!), () => onInteract(item, meta.interaction!), inUse || !online)}{button(t('planet.playStore'), () => Alert.alert(t('planet.playStore'), t('planet.playConfirmStore'), [{ text: t('common.cancel'), style: 'cancel' }, { text: t('planet.playStore'), onPress: () => onStore(item) }]), inUse || !online)}</>}
        </View>
      </View>;
    })}</View>
  </BottomSheet>;
}
