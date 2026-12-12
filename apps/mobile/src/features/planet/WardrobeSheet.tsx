import { randomUUID } from 'expo-crypto';
import { Alert, Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../../ui/components';
import type { Price } from './farmApi';
import { outfitIds, purchaseState } from './farmRules';

type Props = {
  visible: boolean; online: boolean; potatoes: number; owned: readonly string[]; worn: string; prices: Readonly<Record<string, Price>>;
  onBuy: (outfit: string, requestId: string) => Promise<unknown>; onWear: (outfit: string) => Promise<unknown>; onClose: () => void;
};

/** Aroomi's wardrobe: the couple shares the outfits they buy, and each partner picks what their own Aroomi wears. */
export function WardrobeSheet({ visible, online, potatoes, owned, worn, prices, onBuy, onWear, onClose }: Props) {
  const { t } = useTranslation();
  const button = (label: string, onPress: () => void, disabled = false) => <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ padding: 8, borderRadius: 12, backgroundColor: disabled ? '#DDD8D0' : '#F5E7CE' }}><Text>{label}</Text></Pressable>;
  return <BottomSheet visible={visible} title={t('planet.dock.aroomi')} onClose={onClose}>
    <Text>{t('planet.shop.potatoes', { n: potatoes })}</Text>
    {outfitIds.map((outfit) => {
      const price = prices[outfit]?.kind === 'outfit' ? prices[outfit].potatoes : undefined;
      const state = purchaseState(price, potatoes, owned.includes(outfit)); const name = t(`planet.outfit.${outfit}`);
      return <View key={outfit} style={{ paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ flexShrink: 1 }}>{name}{worn === outfit ? ` · ${t('planet.outfit.wearing')}` : price !== undefined && state !== 'owned' ? ` · ${t('planet.shop.price', { n: price })}` : ''}</Text>
        {(state === 'owned' || state === 'free') && worn !== outfit && button(t('planet.outfit.wear'), () => void onWear(outfit), !online)}
        {state === 'buy' && button(t('planet.shop.get'), () => { const requestId = randomUUID(); Alert.alert(name, t('planet.shop.confirmBody', { n: price }), [{ text: t('common.cancel'), style: 'cancel' }, { text: t('planet.shop.confirm'), onPress: () => void onBuy(outfit, requestId) }]); }, !online)}
        {state === 'short' && <Text>{t('planet.shop.need', { n: price! - potatoes })}</Text>}
      </View>;
    })}
  </BottomSheet>;
}
