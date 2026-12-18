import { useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../../ui/components';
import type { Price } from './farmApi';
import { purchaseState, STAR_POTATOES } from './farmRules';
import { planetCatalog } from './playCatalog';

const categories = ['all', 'nature', 'furniture', 'buildings', 'food', 'couple'] as const;
const categoryKey = { all: 'planet.playAll', nature: 'planet.playNature', furniture: 'planet.playFurniture', buildings: 'planet.playBuildings', food: 'planet.playFood', couple: 'planet.playCouple' } as const;
const assets = Object.keys(planetCatalog).filter((asset) => asset !== 'sample-tree');

type Props = {
  visible: boolean; online: boolean; potatoes: number; stars: number; owned: ReadonlySet<string>; prices: Readonly<Record<string, Price>>;
  onBuy: (asset: string, requestId: string) => Promise<unknown>; onExchange: (requestId: string) => Promise<unknown>; onClose: () => void;
};

/** Decorate: every catalog object with its potato price. Buying puts one in the shared bag; it is final, so it asks first. */
export function ShopSheet({ visible, online, potatoes, stars, owned, prices, onBuy, onExchange, onClose }: Props) {
  const { t } = useTranslation();
  const [category, setCategory] = useState<(typeof categories)[number]>('all');
  const button = (label: string, onPress: () => void, disabled = false, selected?: boolean) => <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress} style={{ padding: 8, borderRadius: 12, borderWidth: 1.5, borderColor: selected ? '#8A6A4F' : 'transparent', backgroundColor: disabled ? '#DDD8D0' : '#F5E7CE' }}><Text>{label}</Text></Pressable>;
  // One request id per confirmation, so a retried call after a dropped response never charges twice.
  const confirm = (title: string, body: string, act: (requestId: string) => void) => { const requestId = randomUUID(); Alert.alert(title, body, [{ text: t('common.cancel'), style: 'cancel' }, { text: t('planet.shop.confirm'), onPress: () => act(requestId) }]); };
  const shown = assets.filter((asset) => category === 'all' || planetCatalog[asset]!.category === category);
  return <BottomSheet visible={visible} title={t('planet.dock.decorate')} onClose={onClose}>
    <Text accessibilityLiveRegion="polite">{t('planet.shop.balance', { potatoes, stars })}</Text>
    {button(t('planet.shop.exchange', { n: STAR_POTATOES }), () => confirm(t('planet.shop.exchange', { n: STAR_POTATOES }), t('planet.shop.exchangeBody'), (id) => void onExchange(id)), !online || stars < 1)}
    <ScrollView horizontal>{categories.map((entry) => <View key={entry} style={{ marginRight: 6 }}>{button(t(categoryKey[entry]), () => setCategory(entry), false, category === entry)}</View>)}</ScrollView>
    <View>{shown.map((asset) => {
      const price = prices[asset]?.kind === 'object' ? prices[asset].potatoes : undefined;
      const state = purchaseState(price, potatoes, owned.has(asset)); const name = t(`planet.item.${asset}`);
      return <View key={asset} style={{ paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ flexShrink: 1 }}>{name}{state === 'owned' ? ` · ${t('planet.shop.ownedTag')}` : price !== undefined ? ` · ${t('planet.shop.price', { n: price })}` : ''}</Text>
        {state === 'buy' && button(t('planet.shop.get'), () => confirm(name, t('planet.shop.confirmBody', { n: price }), (id) => void onBuy(asset, id)), !online)}
        {state === 'short' && <Text>{t('planet.shop.need', { n: price! - potatoes })}</Text>}
      </View>;
    })}</View>
  </BottomSheet>;
}
