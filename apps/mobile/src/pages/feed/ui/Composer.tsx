import { useReducer, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { randomUUID } from 'expo-crypto';
import type { FeedMood, FeedWeather } from '../../../shared/api/client';
import { catalogArt } from '../../../shared/catalog/catalog';
import { tokens } from '../../../shared/theme/tokens';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { DateWheel, fromIsoDate, toIsoDate } from '../../../shared/ui/DateWheel';
import { AppText, BottomSheet, Button, GUTTER, IconButton, Screen, TextField } from '../../../shared/ui/components';
import { CAPTION_MAX, length } from '../../../entities/post';
import { aspectOf, canSend, CHOICE_ICON, draftReducer, MAX_PHOTOS, MOODS, newDraft, PLACE_MAX, RATIOS, STICKERS, tagsOf, WEATHERS, type Draft, type DraftPhoto } from '../model/compose';
import { PhotoEditor, PhotoPreview, useStickers } from './PhotoEditor';

const THUMB = 64;
/** A choice from a fixed set: its glyph and name, pressed again to clear it. */
function Choice({ icon, label, selected, onPress }: { icon: string; label: string; selected: boolean; onPress: () => void }) {
  const color = useAppColor();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => ({ minHeight: tokens.touch.minimum, minWidth: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: tokens.radius.input, borderWidth: 1.5, borderColor: selected ? color.primary : color.divider, backgroundColor: selected ? color.surface2 : color.surface, opacity: pressed ? 0.7 : 1 })}>
    <AppText style={{ fontSize: 22 }}>{icon}</AppText>
    <AppText variant="bodySm" tone={selected ? 'primary' : 'text2'}>{label}</AppText>
  </Pressable>;
}

/**
 * A new post in two steps, full screen. Photos: the picked photos in order, one ratio for all, a crop chosen by sliding, stickers and text on each, and reordering.
 * Write: caption, tags, place, weather, mood and the post date, all optional; sharing needs only a photo.
 * It only edits and asks: `pick` brings more photos and `onPost` sends the draft.
 */
export function Composer({ initial, date, places, offline, pick, onPost, onClose }: {
  initial: DraftPhoto[]; date: string; places: string[]; offline: boolean;
  pick: (limit: number) => Promise<DraftPhoto[]>; onPost: (draft: Draft) => Promise<void>; onClose: () => void;
}) {
  const { t } = useTranslation(); const color = useAppColor();
  const width = useWindowDimensions().width - GUTTER * 2;
  const [draft, dispatch] = useReducer(draftReducer, initial, (photos) => draftReducer(newDraft(date), { type: 'added', photos }));
  const stickers = useStickers();
  const [sheet, setSheet] = useState<'sticker' | 'text' | null>(null); const [text, setText] = useState('');
  const [posting, setPosting] = useState(false); const [failed, setFailed] = useState(false); const [pickFailed, setPickFailed] = useState(false);
  const aspect = aspectOf(draft);
  const selected = draft.photos.find((photo) => photo.id === draft.selected) ?? null;
  const index = selected ? draft.photos.indexOf(selected) : -1;
  const add = async () => {
    setPickFailed(false);
    try { const photos = await pick(MAX_PHOTOS - draft.photos.length); if (photos.length) dispatch({ type: 'added', photos }); } catch { setPickFailed(true); }
  };
  const place = (overlay: { kind: 'sticker'; sticker: typeof STICKERS[number] } | { kind: 'text'; text: string }) => dispatch({ type: 'overlayAdded', overlay: { id: randomUUID(), x: 0.5, y: 0.5, scale: 1, ...overlay } });
  const send = async () => {
    setPosting(true); setFailed(false);
    try { await onPost(draft); } catch { setFailed(true); } finally { setPosting(false); }
  };
  const captionSize = length(draft.caption); const tags = tagsOf(draft.caption, draft.tagText);
  const photosStep = <Screen onBack={onClose} title={t('feed.compose.title')} trailing={{ label: t('feed.compose.next'), onPress: () => dispatch({ type: 'step', step: 'write' }), disabled: !draft.photos.length }} scroll={false}>
    {selected ? <PhotoEditor photo={selected} aspect={aspect} width={width} overlay={draft.overlay} stickers={stickers} dispatch={dispatch} /> : <View style={{ width, height: width, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface2 }}>
      <Button compact icon="image" label={t('feed.compose.add')} onPress={() => void add()} />
    </View>}
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {RATIOS.map((ratio) => <Button key={ratio} compact variant={draft.ratio === ratio ? 'primary' : 'secondary'} label={t(`feed.compose.ratio.${ratio}`)} onPress={() => dispatch({ type: 'ratio', ratio })} />)}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {draft.overlay ? <>
        <IconButton compact icon="close" label={t('feed.compose.overlay.done')} onPress={() => dispatch({ type: 'overlaySelected', id: null })} />
        <Button compact variant="secondary" label={t('feed.compose.overlay.smaller')} onPress={() => dispatch({ type: 'overlayScaled', by: 0.8 })} />
        <Button compact variant="secondary" label={t('feed.compose.overlay.bigger')} onPress={() => dispatch({ type: 'overlayScaled', by: 1.25 })} />
        <IconButton compact icon="trash" label={t('feed.compose.overlay.remove')} onPress={() => dispatch({ type: 'overlayRemoved' })} />
      </> : <>
        <Button compact variant="secondary" icon="sparkle" label={t('feed.compose.sticker')} disabled={!selected} onPress={() => setSheet('sticker')} />
        <Button compact variant="secondary" icon="pencil" label={t('feed.compose.text')} disabled={!selected} onPress={() => { setText(''); setSheet('text'); }} />
      </>}
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
      {draft.photos.map((photo, at) => <Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={t('feed.compose.photo.a11y', { i: at + 1, n: draft.photos.length })} accessibilityState={{ selected: photo.id === draft.selected }} onPress={() => dispatch({ type: 'selected', id: photo.id })}
        style={{ width: THUMB, height: THUMB, borderRadius: 8, overflow: 'hidden', borderWidth: 2, borderColor: photo.id === draft.selected ? color.primary : 'transparent' }}>
        <Image source={{ uri: photo.uri }} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
        <View style={{ position: 'absolute', top: 2, left: 2, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: color.primary }}><AppText variant="bodySm" style={{ color: color.onPrimary, fontSize: 11, lineHeight: 14 }}>{at + 1}</AppText></View>
      </Pressable>)}
      {draft.photos.length < MAX_PHOTOS && <Pressable accessibilityRole="button" accessibilityLabel={t('feed.compose.add')} onPress={() => void add()} style={{ width: THUMB, height: THUMB, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.border }}>
        <AppText tone="text2" style={{ fontSize: 26 }}>+</AppText>
      </Pressable>}
    </ScrollView>
    {selected && <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <IconButton compact icon="back" label={t('feed.compose.photo.earlier')} disabled={index <= 0} onPress={() => dispatch({ type: 'moved', id: selected.id, by: -1 })} />
      <IconButton compact icon="forward" label={t('feed.compose.photo.later')} disabled={index >= draft.photos.length - 1} onPress={() => dispatch({ type: 'moved', id: selected.id, by: 1 })} />
      <AppText tone="text2" variant="bodySm" style={{ flex: 1 }}>{t('feed.compose.count', { n: draft.photos.length, max: MAX_PHOTOS })}</AppText>
      <IconButton compact icon="trash" label={t('feed.compose.photo.remove')} onPress={() => dispatch({ type: 'removed', id: selected.id })} />
    </View>}
    {pickFailed && <AppText tone="danger" variant="bodySm">{t('feed.pick.err')}</AppText>}
  </Screen>;
  const writeStep = <Screen onBack={() => dispatch({ type: 'step', step: 'photos' })} title={t('feed.compose.title')} trailing={{ label: t('feed.compose.share'), onPress: () => void send(), disabled: offline || posting || !canSend(draft) }}
    footer={<Button label={t('feed.compose.share')} loading={posting} disabled={offline || !canSend(draft)} onPress={() => void send()} />}>
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      {draft.photos[0] && <View style={{ borderRadius: 8, overflow: 'hidden' }}><PhotoPreview photo={draft.photos[0]} aspect={aspect} width={THUMB} stickers={stickers} /></View>}
      <View style={{ flex: 1 }}><TextField hideLabel label={t('feed.compose.ph')} placeholder={t('feed.compose.ph')} value={draft.caption} onChangeText={(value) => dispatch({ type: 'field', field: 'caption', value })} editable={!posting} multiline
        error={captionSize > CAPTION_MAX ? t('feed.compose.long') : undefined} /></View>
    </View>
    <TextField label={t('feed.compose.tags')} placeholder={t('feed.compose.tags.ph')} value={draft.tagText} onChangeText={(value) => dispatch({ type: 'field', field: 'tagText', value })} editable={!posting} autoCapitalize="none" autoCorrect={false} />
    {tags.length > 0 && <AppText tone="primary" variant="bodySm">{tags.map((tag) => `#${tag}`).join(' ')}</AppText>}
    <TextField label={t('feed.compose.place')} placeholder={t('feed.compose.place.ph')} value={draft.place} onChangeText={(value) => dispatch({ type: 'field', field: 'place', value })} editable={!posting} maxLength={PLACE_MAX} />
    {places.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {places.map((recent) => <Button key={recent} compact variant={draft.place === recent ? 'primary' : 'secondary'} accessibilityLabel={t('feed.compose.place.recent', { place: recent })} label={recent} onPress={() => dispatch({ type: 'field', field: 'place', value: recent })} />)}
    </View>}
    <AppText>{t('feed.compose.weather')}</AppText>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {WEATHERS.map((weather: FeedWeather) => <Choice key={weather} icon={CHOICE_ICON[weather]} label={t(`feed.weather.${weather}`)} selected={draft.weather === weather} onPress={() => dispatch({ type: 'weather', value: draft.weather === weather ? null : weather })} />)}
    </View>
    <AppText>{t('feed.compose.mood')}</AppText>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {MOODS.map((mood: FeedMood) => <Choice key={mood} icon={CHOICE_ICON[mood]} label={t(`feed.mood.${mood}`)} selected={draft.mood === mood} onPress={() => dispatch({ type: 'mood', value: draft.mood === mood ? null : mood })} />)}
    </View>
    <AppText>{t('feed.tiles.date')}</AppText>
    <DateWheel value={fromIsoDate(draft.date)} onChange={(value) => dispatch({ type: 'field', field: 'date', value: toIsoDate(value) })} minYear={1900} maxYear={2100} />
    <AppText tone="text2" variant="bodySm">{t('feed.compose.note')}</AppText>
    {failed && <AppText tone="danger" variant="bodySm">{t('feed.compose.err')}</AppText>}
  </Screen>;
  return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={() => { if (draft.step === 'write') dispatch({ type: 'step', step: 'photos' }); else onClose(); }}>
    {draft.step === 'photos' ? photosStep : writeStep}
    <BottomSheet visible={sheet === 'sticker'} title={t('feed.compose.sticker')} onClose={() => setSheet(null)}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
        {STICKERS.map((sticker, at) => <Pressable key={sticker} accessibilityRole="button" accessibilityLabel={t('feed.compose.sticker.a11y', { n: at + 1 })} onPress={() => { place({ kind: 'sticker', sticker }); setSheet(null); }}
          style={({ pressed }) => ({ width: 72, height: 72, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: color.surface2, opacity: pressed ? 0.7 : 1 })}>
          <Image source={catalogArt(sticker)} resizeMode="contain" style={{ width: 56, height: 56 }} />
        </Pressable>)}
      </View>
    </BottomSheet>
    <BottomSheet visible={sheet === 'text'} title={t('feed.compose.text')} onClose={() => setSheet(null)}>
      <TextField hideLabel label={t('feed.compose.text.ph')} placeholder={t('feed.compose.text.ph')} value={text} onChangeText={setText} maxLength={40} autoFocus />
      <Button label={t('feed.compose.text.add')} disabled={!text.trim()} onPress={() => { place({ kind: 'text', text: text.trim() }); setSheet(null); }} />
    </BottomSheet>
  </Modal>;
}
