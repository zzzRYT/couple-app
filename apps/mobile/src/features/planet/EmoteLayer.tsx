import { useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { Canvas, Rect } from '@shopify/react-native-skia';
import { useTranslation } from 'react-i18next';
import type { createSupabase } from '../../lib/supabase';
import { useType } from '../../theme/typography';
import { BottomSheet, Button } from '../../ui/components';
import { useProfiles } from '../space/profiles';
import type { HeadAnchor } from './ArumiActionContext';
import { ageOf, canReply, EMOJI, EMOTE_MS, GESTURE_IDS, GESTURES, noteStatus, notesOf, parseEmote, pendingDelivery, PHRASES, reactionTo, validNote, type Gesture, type LiveEmote } from './emotes';
import { emojiRuns } from './pixelEmoji';
import type { PartnerPresence } from './playContract';
import { usePlanetNotes } from './usePlanetNotes';

// Board C15: one paper for day and night, Aroomi's outline color, and a dot per person beside the name.
const PAPER = '#FFF9F1'; const INK = '#4A3426'; const DOT = { me: '#E9A27F', partner: '#8DB6D2' } as const;
const BUBBLE_MS = 4000; const LIVE_MATCH_MS = 30_000;
type Who = 'me' | 'partner';
type Bubble = { id: number; phrase: number | null; emoji: number | null; name: string; age: { key: string; n: number }; dot: Who };

/** A 16x16 C15 emoji drawn at a whole multiple (16, 32, 48 or 96 points) so its pixels stay sharp. */
export function PixelEmoji({ emoji, size = 32 }: { emoji: number; size?: 16 | 32 | 48 | 96 }) {
  const unit = size / 16; const runs = useMemo(() => emojiRuns(emoji), [emoji]);
  return <Canvas style={{ width: size, height: size }}>{runs.map((run, i) => <Rect key={i} x={run.x * unit} y={run.y * unit} width={run.width * unit} height={unit} color={run.color} />)}</Canvas>;
}

/** `ready` turns true once this Aroomi was drawn on screen; its model loads after the screen opens. */
function useAnchor() {
  const [point] = useState(() => ({ xy: new Animated.ValueXY({ x: -999, y: -999 }), opacity: new Animated.Value(0) }));
  const [ready, setReady] = useState(false);
  const anchor = useMemo<HeadAnchor>(() => (x, y, visible) => { point.xy.setValue({ x, y }); point.opacity.setValue(visible ? 1 : 0); if (visible) setReady(true); }, [point]);
  return { ...point, anchor, ready };
}

/** Notes, delivery, emotes and the bubbles over both Aroomis. `share` sets the emote the screen sends through presence; the contexts go to each Aroomi. */
export function usePlanetEmotes(client: ReturnType<typeof createSupabase>, spaceId: string, userId: string | null, active: boolean, partner: PartnerPresence | undefined, share: Dispatch<SetStateAction<LiveEmote | null>>) {
  const { t } = useTranslation(); const profiles = useProfiles();
  const notes = usePlanetNotes(client, spaceId, userId);
  const [mine, setMine] = useState<LiveEmote | null>(null);
  const [bubbles, setBubbles] = useState<Record<Who, Bubble | null>>({ me: null, partner: null });
  const [notice, setNotice] = useState('');
  const me = useAnchor(); const other = useAnchor();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, run: () => void) => { timers.current.push(setTimeout(run, ms)); };
  useEffect(() => () => { for (const timer of timers.current) clearTimeout(timer); }, []);
  const names = { me: profiles?.me.name ?? '', partner: profiles?.partner.name ?? '' };
  const bubble = (where: Who, value: Bubble) => { setBubbles((current) => ({ ...current, [where]: value })); later(BUBBLE_MS, () => setBubbles((current) => (current[where]?.id === value.id ? { ...current, [where]: null } : current))); };
  const play = (emote: LiveEmote, shared: boolean) => {
    setMine(emote); later(EMOTE_MS, () => setMine((current) => (current?.id === emote.id ? null : current)));
    // Presence keeps its last state, so a shared emote is withdrawn once played; a partner who arrives later does not replay it.
    if (shared) { share(emote); later(EMOTE_MS, () => share((current) => (current?.id === emote.id ? null : current))); }
  };
  // The planet tab stays mounted behind other tabs, so notes are read again each time it shows.
  useEffect(() => { if (active) void notes.refresh(); }, [active]); // notes.refresh is stable per space.
  // C15: when this person opens the planet, their Aroomi delivers the partner's note, or the partner's answer to their own note.
  const delivering = useRef('');
  // Delivery waits until this person's Aroomi is drawn, so the note is never marked seen behind a loading screen.
  const pending = userId && notes.loaded && active && me.ready ? pendingDelivery(notes.notes, userId) : null;
  const pendingKey = pending ? `${pending.kind}:${pending.note.created_at}:${pending.note.replied_at}` : '';
  // Words already heard live over the partner's Aroomi; the matching pending item is then marked seen without being shown again.
  const heardLive = useRef<{ phrase: number | null; emoji: number | null; at: number } | null>(null);
  useEffect(() => {
    if (!pending || delivering.current === pendingKey) return;
    delivering.current = pendingKey;
    const { kind, note } = pending; const reply = kind === 'reply';
    const phrase = reply ? null : note.phrase; const emoji = reply ? note.reply : note.emoji; const id = Date.now();
    const heard = heardLive.current;
    if (heard && id - heard.at < LIVE_MATCH_MS && heard.phrase === phrase && heard.emoji === emoji) { heardLive.current = null; void notes.seen(kind, note); return; }
    play({ id, ...reactionTo(phrase, emoji), phrase, emoji }, false);
    bubble('me', { id, phrase, emoji, name: names.partner, age: ageOf((reply ? note.replied_at : note.created_at) ?? note.created_at, id), dot: 'partner' });
    // Only this shown version is marked; the next unseen item (say the answer behind a new note) is delivered after it.
    later(EMOTE_MS, () => void notes.seen(kind, note));
  }, [pendingKey]); // Once per note; names and handlers are read at that moment.
  // A partner who is on the planet at the same time says it over their own Aroomi; seeing it counts as delivery.
  // A planet tab left open behind another tab still hears presence, so only a visible planet takes it; otherwise it waits for the next opening.
  const partnerEmote = parseEmote(partner?.emote);
  const heard = useRef<number | null>(null);
  useEffect(() => {
    if (!partnerEmote || !active || heard.current === partnerEmote.id) return;
    heard.current = partnerEmote.id;
    if (partnerEmote.phrase === null && partnerEmote.emoji === null) return;
    bubble('partner', { id: partnerEmote.id, phrase: partnerEmote.phrase, emoji: partnerEmote.emoji, name: names.partner, age: { key: 'planet.noteJustNow', n: 0 }, dot: 'partner' });
    heardLive.current = { phrase: partnerEmote.phrase, emoji: partnerEmote.emoji, at: Date.now() };
    void notes.refresh();
  }, [partnerEmote?.id, active]); // One bubble per received emote id.
  const say = (phrase: number | null, emoji: number | null) => {
    const id = Date.now(); play({ id, ...reactionTo(phrase, emoji), phrase, emoji }, true);
    bubble('me', { id, phrase, emoji, name: names.me, age: { key: 'planet.noteJustNow', n: 0 }, dot: 'me' });
  };
  const { mine: myNote, theirs } = userId ? notesOf(notes.notes, userId) : { mine: null, theirs: null };
  return {
    names, notice, bubbles, anchors: { me, partner: other },
    mine: { emote: mine, who: 'me' as const, anchor: me.anchor },
    partner: { emote: partnerEmote, who: 'partner' as const, anchor: other.anchor },
    myNote, theirs, status: noteStatus(myNote), canReply: canReply(theirs),
    gesture: (gesture: Gesture) => play({ id: Date.now(), gesture, expression: GESTURES[gesture].expression, phrase: null, emoji: null }, true),
    async leave(phrase: number | null, emoji: number | null) {
      if (!validNote(phrase, emoji)) return false;
      const ok = await notes.leave(phrase, emoji);
      setNotice(ok ? t('planet.noteLeft', { name: names.partner }) : t('planet.noteFailed')); later(BUBBLE_MS, () => setNotice(''));
      if (ok) say(phrase, emoji);
      return ok;
    },
    async reply(emoji: number) {
      if (!theirs) return false;
      const ok = await notes.reply(theirs, emoji);
      if (ok) say(null, emoji); else { setNotice(t('planet.noteFailed')); later(BUBBLE_MS, () => setNotice('')); }
      return ok;
    },
  };
}
export type PlanetEmotes = ReturnType<typeof usePlanetEmotes>;

function SpeechBubble({ value, anchor }: { value: Bubble; anchor: ReturnType<typeof useAnchor> }) {
  const { t } = useTranslation(); const { type, emphasis } = useType();
  const width = 240; const height = 120;
  // Text bubbles are always a person's words (C15), so the sender's name sits on top; Aroomi itself never speaks in words.
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, opacity: anchor.opacity, justifyContent: 'flex-end', alignItems: 'center', transform: [{ translateX: Animated.subtract(anchor.xy.x, width / 2) }, { translateY: Animated.subtract(anchor.xy.y, height) }] }}>
    <View accessible accessibilityLiveRegion="polite" accessibilityLabel={[value.name, t(value.age.key, { n: value.age.n }), value.phrase !== null ? t(`planet.phrase.${PHRASES[value.phrase]}`) : '', value.emoji !== null ? t(`planet.emoji.${EMOJI[value.emoji]}`) : ''].filter(Boolean).join(', ')} style={{ alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, marginBottom: 2, borderRadius: 10, backgroundColor: PAPER }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: DOT[value.dot] }} />
        <Text style={[emphasis(12), { color: INK }]}>{value.name ? `${value.name} · ${t(value.age.key, { n: value.age.n })}` : t(value.age.key, { n: value.age.n })}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: value.phrase !== null ? 14 : 6, paddingVertical: 6, borderRadius: 18, borderWidth: 3, borderColor: INK, backgroundColor: PAPER }}>
        {value.phrase !== null && <Text numberOfLines={1} style={[type('heading'), { fontSize: 22, color: INK }]}>{t(`planet.phrase.${PHRASES[value.phrase]}`)}</Text>}
        {value.emoji !== null && <PixelEmoji emoji={value.emoji} />}
      </View>
      <View style={{ width: 14, height: 14, marginTop: -9, transform: [{ rotate: '45deg' }], backgroundColor: PAPER, borderRightWidth: 3, borderBottomWidth: 3, borderColor: INK }} />
    </View>
  </Animated.View>;
}

/** Bubbles drawn over the canvas at each Aroomi's head. */
export function EmoteOverlay({ emotes }: { emotes: PlanetEmotes }) {
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
    {emotes.bubbles.me && <SpeechBubble value={emotes.bubbles.me} anchor={emotes.anchors.me} />}
    {emotes.bubbles.partner && <SpeechBubble value={emotes.bubbles.partner} anchor={emotes.anchors.partner} />}
  </View>;
}

/** C15's "남길 말" sheet: pick a fixed phrase and/or a pixel emoji, answer the partner's note with one emoji, or make Aroomi gesture. Nothing is typed. */
export function EmoteSheet({ visible, emotes, onClose }: { visible: boolean; emotes: PlanetEmotes; onClose: () => void }) {
  const { t } = useTranslation(); const { type, emphasis } = useType();
  const [choice, setChoice] = useState<{ phrase: number | null; emoji: number | null }>({ phrase: null, emoji: null }); const [sending, setSending] = useState(false);
  // Taps can land before the next render on a busy JS thread, so the buttons read the latest pick rather than the rendered one.
  const picked = useRef(choice);
  const pick = (next: Partial<typeof choice>) => { picked.current = { ...picked.current, ...next }; setChoice(picked.current); };
  const { phrase, emoji } = choice;
  const partner = emotes.names.partner;
  const option = (key: string, label: string, selected: boolean, onPress: () => void, content: ReactNode = <Text style={[emphasis(14), { color: INK }]}>{label}</Text>) => <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderRadius: 14, borderWidth: 2, borderColor: selected ? INK : '#E3D3BE', backgroundColor: PAPER }}>{content}</Pressable>;
  const close = () => { pick({ phrase: null, emoji: null }); onClose(); };
  const status = emotes.status === 'replied' && emotes.myNote?.reply !== null && emotes.myNote ? t('planet.noteReplied', { name: partner, emoji: t(`planet.emoji.${EMOJI[emotes.myNote.reply!]}`) }) : emotes.status === 'seen' ? t('planet.noteSeen', { name: partner }) : emotes.status === 'waiting' ? t('planet.noteWaiting') : null;
  const section = (label: string) => <Text accessibilityRole="header" style={[emphasis(14), { color: INK }]}>{label}</Text>;
  return <BottomSheet visible={visible} title={t('planet.noteTitle', { name: partner })} onClose={close}>
    {emotes.canReply && <>
      {section(t('planet.noteReplyTitle', { name: partner }))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{EMOJI.map((id, index) => option(`reply-${id}`, t(`planet.emoji.${id}`), false, () => void emotes.reply(index).then((ok) => { if (ok) close(); }), <PixelEmoji emoji={index} />))}</View>
    </>}
    {section(t('planet.notePhrases'))}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{PHRASES.map((id, index) => option(`phrase-${id}`, t(`planet.phrase.${id}`), phrase === index, () => pick({ phrase: picked.current.phrase === index ? null : index })))}</View>
    {section(t('planet.noteEmoji'))}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{EMOJI.map((id, index) => option(`emoji-${id}`, t(`planet.emoji.${id}`), emoji === index, () => pick({ emoji: picked.current.emoji === index ? null : index }), <PixelEmoji emoji={index} />))}</View>
    <Button label={t('planet.noteLeave')} disabled={!validNote(phrase, emoji) || sending} loading={sending} onPress={() => { setSending(true); void emotes.leave(picked.current.phrase, picked.current.emoji).then((ok) => { setSending(false); if (ok) close(); }); }} />
    {status && <Text style={[type('bodySm'), { color: INK }]}>{status}</Text>}
    {section(t('planet.gestures'))}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{GESTURE_IDS.map((id) => option(`gesture-${id}`, t(`planet.gesture.${id}`), false, () => { emotes.gesture(id); close(); }))}</View>
  </BottomSheet>;
}
