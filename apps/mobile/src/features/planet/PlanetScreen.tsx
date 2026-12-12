import { useEffect, useMemo, useRef, useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { AccessibilityInfo, Alert, PanResponder, Pressable, Text, View } from 'react-native';
import { Canvas as BackgroundCanvas, LinearGradient, Rect, vec } from '@shopify/react-native-skia';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { V1_FEATURES } from '../../config/features';
import { useApp } from '../../lib/AppContext';
import { dayCount } from '../../lib/dday';
import { useType } from '../../theme/typography';
import { useTabBarClearance } from '../../ui/components';
import { useLoopActive } from '../../ui/motion';
import { roomVariant } from '../settings/followTime';
import { drag, face, inertia, initialCamera, pinch, themes, type Camera } from './model';
import { planetLevel } from './level';
import { PlanetScene } from './PlanetScene';
import { SurfaceAnchor } from './SurfaceAnchor';
import { SampleObject } from './SampleObject';
import { PlayPanel } from './PlayPanel';
import { DevCreatePanel } from './DevCreatePanel';
import { PartnerAvatar } from './PartnerAvatar';
import { ArumiActionContext } from './ArumiActionContext';
import { TapProbe, type TapPick } from './TapProbe';
import { headingTo } from './tapMove';
import { planetCatalog } from './playCatalog';
import { surfaceDistance, validateSurfacePlacement, type ArumiAction, type SurfaceVector } from './playContract';
import { usePlanetPlay } from './usePlanetPlay';
import { usePlanetPresence } from './usePlanetPresence';
import { initialWalker, walk, walkerCoordinates, walkerPose, walkSpeed } from './walk';
import type { SharedPlanetItem } from './playApi';
import { spots, type Placement } from './placement';

const interactionLabels: Record<string, string> = { sit: 'planet.playSit', toggle: 'planet.playToggle', open: 'planet.playOpen', tend: 'planet.playTend' };
const walkActions = { walkForward: 0, walkRight: Math.PI / 2, walkBack: Math.PI, walkLeft: -Math.PI / 2 };
const radians = Math.PI / 180;
function vector(latitude: number, longitude: number): SurfaceVector {
  const lat = latitude * radians; const lon = longitude * radians;
  return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
}
function coordinates(position: SurfaceVector) {
  return { latitude: Math.asin(Math.max(-1, Math.min(1, position[1]))) / radians, longitude: Math.atan2(position[0], position[2]) / radians };
}
/** Korean trace copy picks 을 or 를 from the name's last syllable; other locales ignore {eul}. */
export function objectName(name: string) {
  const syllable = name.charCodeAt(name.length - 1) - 0xac00;
  return { name, eul: syllable >= 0 && syllable < 11172 && syllable % 28 ? '을' : '를' };
}
function surfacePreview(walker: typeof initialWalker, scale: number): SurfaceVector {
  const ahead = walk(walker, walker.facing, 0.42 * scale, scale, []);
  const point = walkerCoordinates(ahead);
  return vector(point.latitude, point.longitude);
}

export function PlanetScreen({ spaceId, anniversary, timeZone, now }: { spaceId: string; anniversary: string; timeZone: string; now: string }) {
  const { t } = useTranslation(); const { type } = useType(); const insets = useSafeAreaInsets(); const clearance = useTabBarClearance();
  const { supabase, realtime, userId } = useApp(); const active = useLoopActive();
  const play = usePlanetPlay(supabase, realtime, spaceId);
  const [camera, setCamera] = useState(initialCamera); const cameraRef = useRef(camera);
  const [walker, setWalker] = useState(initialWalker); const walkerRef = useRef(walker);
  const [tester, setTester] = useState(false); const [devEntitlement, setDevEntitlement] = useState(false); const [creating, setCreating] = useState(false);
  const [walking, setWalking] = useState(false); const [walkBlend, setWalkBlend] = useState(0); const blendRef = useRef(0); const [top, setTop] = useState(false); const [bag, setBag] = useState(false);
  const [switching, setSwitching] = useState(false); const [yaw, setYaw] = useState(0);
  const [topPosition, setTopPosition] = useState<SurfaceVector>([0, 1, 0]); const topRef = useRef(topPosition); topRef.current = topPosition;
  const sampleRequest = useRef(randomUUID());
  const seatTimer = useRef<ReturnType<typeof setTimeout> | null>(null); const seatPrevious = useRef<typeof initialWalker | null>(null);
  const [blocked, setBlocked] = useState(''); const [action, setAction] = useState<ArumiAction>('idle');
  const [marker, setMarker] = useState<SurfaceVector | null>(null); const [targetId, setTargetId] = useState<string | null>(null);
  const tapProbe = useRef<TapPick | null>(null); const destination = useRef<{ position: SurfaceVector; stopArc: number } | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false); const reduced = useRef(false); reduced.current = reducedMotion; const [size, setSize] = useState({ width: 0, height: 0 });
  const count = dayCount(anniversary, now, timeZone); const timeOfDay = roomVariant('follow_time', now, timeZone);
  const earned = planetLevel(count.ok ? Math.max(0, count.dayCount - 1) : 0);
  const growth = planetLevel(0, [earned.level, play.maxLevel]);
  const local = walkerCoordinates(walker); const localPosition = vector(local.latitude, local.longitude); const localPose = walkerPose(walker, growth.scale);
  const partners = usePlanetPresence(supabase, spaceId, userId, { position: localPosition, facing: walker.facing, orientation: localPose.quaternion, action: play.held ? 'carry' : action, carriedItemId: play.held?.item.id ?? null });
  const others = play.items.filter((item) => item.position && item.id !== play.held?.item.id);
  const footprints = [...others.map((item) => ({ id: item.id, position: item.position!, radius: planetCatalog[item.asset_id]?.radius ?? 0.4 })), ...play.plots];
  const placements: Placement[] = others.map((item) => ({ id: item.id, ...coordinates(item.position!), heading: item.yaw, radius: (planetCatalog[item.asset_id]?.radius ?? 0.4) * growth.scale / 3.2, assetId: item.asset_id }));
  const collisionPlacements: Placement[] = [...placements, ...play.plots.map((plot) => ({ id: plot.id, ...coordinates(plot.position), heading: 0, radius: plot.radius * growth.scale / 3.2 }))];
  const candidate = play.held ? (top ? topPosition : surfacePreview(walker, growth.scale)) : null;
  const heldMeta = play.held ? planetCatalog[play.held.item.asset_id] : null;
  const validity = candidate && play.held && heldMeta ? validateSurfacePlacement({ id: play.held.item.id, position: candidate, radius: heldMeta.radius }, footprints, play.items.filter((item) => item.position).length, growth.capacity, 3.2, !!play.held.item.position) : 'invalid';
  const validityKey = validity === 'ok' ? 'planet.playValid' : validity === 'capacity' ? 'planet.playCapacity' : validity === 'overlap' ? 'planet.playOverlap' : 'planet.playInvalid';
  const world = useRef({ walking, top, held: play.held, scale: growth.scale, placements: collisionPlacements, footprints });
  world.current = { walking, top, held: play.held, scale: growth.scale, placements: collisionPlacements, footprints };
  const frame = useRef(0); const spin = useRef(0); const previous = useRef<{ x: number; y: number; distance: number; time: number; velocity: number } | null>(null);
  const press = useRef<{ x: number; y: number; time: number; moved: boolean } | null>(null);
  const updateCamera = (next: Camera) => { cameraRef.current = next; setCamera(next); };
  const stride = (direction: number, distance: number) => {
    if (seatTimer.current) { clearTimeout(seatTimer.current); seatTimer.current = null; setAction('idle'); if (seatPrevious.current) { walkerRef.current = seatPrevious.current; setWalker(seatPrevious.current); seatPrevious.current = null; void play.leaveSeat(); } }
    const state = world.current;
    const next = walk(walkerRef.current, direction, distance, state.scale, state.placements);
    const held = state.held; const meta = held && planetCatalog[held.item.asset_id];
    const nextSpot = held && meta ? surfacePreview(next, state.scale) : null;
    const canCarry = !held || !meta || !nextSpot || validateSurfacePlacement({ id: held.item.id, position: nextSpot, radius: meta.radius }, state.footprints, 0, 1, 3.2, true) === 'ok';
    if (!canCarry) { setBlocked('planet.walkBlocked'); return false; }
    const moved = next.frame !== walkerRef.current.frame;
    setBlocked(moved ? '' : 'planet.walkBlocked'); walkerRef.current = next; setWalker(next);
    return moved;
  };
  const stopTravel = () => { cancelAnimationFrame(frame.current); destination.current = null; setMarker(null); };
  // Walks along the sphere a frame at a time until Aroomi reaches the spot, stands next to the chosen object, or is blocked.
  const travel = (position: SurfaceVector, stopArc: number) => {
    stopTravel(); destination.current = { position, stopArc }; setMarker(stopArc ? null : position); setBlocked(''); setAction('walk');
    let last = Date.now();
    const advance = () => {
      const goal = destination.current; if (!goal) return;
      const current = Date.now(); const budget = walkSpeed * Math.min(1000, current - last) / 1000; last = current;
      const { direction, arc } = headingTo(walkerRef.current, goal.position);
      const left = (arc - goal.stopArc) * world.current.scale;
      if (left <= 0.005 || (budget > 0 && !stride(direction, Math.min(budget, left)))) { destination.current = null; setMarker(null); setAction('idle'); return; }
      frame.current = requestAnimationFrame(advance);
    };
    frame.current = requestAnimationFrame(advance);
  };
  // A tap on a placed object walks up to it and selects it for the action buttons; a tap on the ground walks there.
  const tap = (x: number, y: number) => {
    const picked = tapProbe.current?.(x, y); if (!picked) return;
    if (world.current.top) { if (world.current.held && 'position' in picked) setTopPosition(picked.position); return; }
    const item = 'itemId' in picked ? others.find((owned) => owned.id === picked.itemId) : undefined;
    setTargetId(item?.id ?? null);
    if (item?.position) travel(item.position, ((planetCatalog[item.asset_id]?.radius ?? 0.4) + 0.8) / 3.2);
    else if ('position' in picked) travel(picked.position, 0);
  };
  const tapRef = useRef(tap); tapRef.current = tap;
  const surface = useMemo(() => PanResponder.create({
    // Capture: the R3F canvas inside claims touches on start, which would leave a tap (a touch that never moves) unseen here.
    onStartShouldSetPanResponderCapture: () => true, onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderGrant: (event) => { cancelAnimationFrame(spin.current); previous.current = null; press.current = { x: event.nativeEvent.locationX, y: event.nativeEvent.locationY, time: event.nativeEvent.timestamp, moved: false }; },
    onPanResponderMove: (event, gesture) => {
      const touches = event.nativeEvent.touches; const first = touches[0]; if (!first) return;
      // A second finger or a drag past 10 points makes this a camera gesture rather than a tap.
      if (press.current && (touches.length > 1 || Math.hypot(gesture.dx, gesture.dy) > 10)) press.current.moved = true;
      const second = touches[1]; const distance = second ? Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY) : 0;
      const last = previous.current; const nowMs = Date.now(); let velocity = 0;
      if (last && !!distance === !!last.distance) {
        if (distance && last.distance) updateCamera(pinch(cameraRef.current, distance / last.distance));
        else if (world.current.top && world.current.held) {
          const point = coordinates(topRef.current); const lat = Math.max(-89.9, Math.min(89.9, point.latitude - (first.pageY - last.y) * 0.3));
          const lon = ((point.longitude + (first.pageX - last.x) * 0.3 + 540) % 360) - 180;
          setTopPosition(vector(lat, lon));
        } else { const dx = first.pageX - last.x; updateCamera(drag(cameraRef.current, dx, first.pageY - last.y)); velocity = dx / Math.max(1, nowMs - last.time); }
      }
      previous.current = { x: first.pageX, y: first.pageY, distance, time: nowMs, velocity };
    },
    onPanResponderRelease: (event) => {
      const pressed = press.current; press.current = null;
      // Touch timestamps come from the native side, so a JS thread busy drawing a frame cannot turn a tap into a long press.
      if (pressed && !pressed.moved && event.nativeEvent.timestamp - pressed.time < 500) { previous.current = null; tapRef.current(pressed.x, pressed.y); return; }
      const start = Date.now(); const velocity = previous.current && start - previous.current.time < 100 ? previous.current.velocity : 0; let last = start;
      const animate = () => { const nowMs = Date.now(); const speed = inertia(velocity, nowMs - start, reduced.current); if (!speed) return; updateCamera(drag(cameraRef.current, speed * (nowMs - last), 0)); last = nowMs; spin.current = requestAnimationFrame(animate); };
      spin.current = requestAnimationFrame(animate); previous.current = null;
    },
    onPanResponderTerminate: () => { previous.current = null; press.current = null; },
  }), []);
  useEffect(() => {
    let live = true;
    if (V1_FEATURES.planet && userId) void (async () => { try { const { data } = await supabase.rpc('is_tester'); if (live) setTester(data === true); } catch { if (live) setTester(false); } })();
    return () => { live = false; };
  }, [supabase, userId]);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => { subscription.remove(); cancelAnimationFrame(frame.current); cancelAnimationFrame(spin.current); if (seatTimer.current) clearTimeout(seatTimer.current); };
  }, []);
  useEffect(() => {
    const target = walking ? 1 : 0;
    if (reducedMotion) { blendRef.current = target; setWalkBlend(target); return; }
    let animation = 0; let last = Date.now();
    const animate = () => {
      const current = Date.now(); const change = (current - last) / 600; last = current;
      blendRef.current = target ? Math.min(1, blendRef.current + change) : Math.max(0, blendRef.current - change);
      setWalkBlend(blendRef.current);
      if (blendRef.current !== target) animation = requestAnimationFrame(animate);
    };
    animation = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animation);
  }, [walking, reducedMotion]);
  useEffect(() => { if (!active) { cancelAnimationFrame(frame.current); destination.current = null; setMarker(null); } }, [active]);
  const take = async (item: SharedPlanetItem) => {
    if (!top && item.position && surfaceDistance(localPosition, item.position, 3.2) > (planetCatalog[item.asset_id]?.radius ?? 0.4) + 1.2) { setBlocked('planet.playTooFar'); return; }
    if (!await play.take(item)) return;
    const start = item.position ?? surfacePreview(walkerRef.current, growth.scale);
    setYaw(item.yaw); setTopPosition(start); setBag(false);
    // Top view turns the planet so the object being edited faces the camera.
    if (top) { const point = coordinates(start); updateCamera(face(cameraRef.current, point.latitude, point.longitude)); }
    if (!top) setWalking(true);
  };
  const sampleSpot = spots.map((spot) => vector(spot.latitude, spot.longitude)).find((position) => validateSurfacePlacement({ id: 'test-preview', position, radius: 0.4 }, footprints, play.items.filter((item) => item.position).length, growth.capacity, 3.2) === 'ok');
  const createSample = async () => {
    if (!sampleSpot) return false;
    const item = await play.createTestSample(sampleRequest.current);
    if (!item || !await play.take(item)) return false;
    const committed = await play.commit(sampleSpot, 0);
    if (committed) sampleRequest.current = randomUUID();
    return committed;
  };
  const store = async (item: SharedPlanetItem) => { if (await play.take(item)) await play.commit(null, item.yaw); };
  const interact = async (item: SharedPlanetItem, requestedAction = planetCatalog[item.asset_id]?.interaction ?? 'look') => {
    if (!item.position || surfaceDistance(localPosition, item.position, 3.2) > (planetCatalog[item.asset_id]?.radius ?? 0.4) + 1.2) { setBlocked('planet.playTooFar'); return; }
    if (seatTimer.current) { clearTimeout(seatTimer.current); seatTimer.current = null; }
    if (seatPrevious.current) { walkerRef.current = seatPrevious.current; setWalker(seatPrevious.current); seatPrevious.current = null; await play.leaveSeat(); }
    const result = await play.interact(item, requestedAction); if (!result) return;
    const previousWalker = walkerRef.current;
    if (result.action === 'sit' && result.seat !== null) {
      const [x, y, z] = item.position; const eastLength = Math.hypot(x, z);
      const east: SurfaceVector = eastLength > 0.0001 ? [z / eastLength, 0, -x / eastLength] : [1, 0, 0];
      const offset = result.seat === 0 ? -0.09 : 0.09;
      const point = [x + east[0] * offset, y, z + east[2] * offset] as const; const length = Math.hypot(...point);
      const [px, py, pz] = point.map((value) => value / length); const qLength = Math.hypot(-pz!, 0, px!, 1 + py!);
      const seated = { frame: (qLength < 0.0001 ? [1, 0, 0, 0] : [-pz! / qLength, 0, px! / qLength, (1 + py!) / qLength]) as typeof initialWalker.frame, facing: previousWalker.facing };
      seatPrevious.current = previousWalker; walkerRef.current = seated; setWalker(seated);
    }
    setAction(result.action === 'sit' ? 'sit' : 'happy');
    seatTimer.current = setTimeout(() => {
      setAction('idle');
      if (result.action === 'sit') { walkerRef.current = previousWalker; setWalker(previousWalker); seatPrevious.current = null; void play.leaveSeat(); }
      seatTimer.current = null;
    }, 3000);
  };
  const changeMode = () => { if (play.held) { setSwitching(true); return; } stopTravel(); setTop(!top); setWalking(top); };
  const switchAfter = async (place: boolean) => {
    if (place && (!candidate || validity !== 'ok')) return;
    if (await play.commit(place ? candidate : null, yaw)) { stopTravel(); setSwitching(false); setTop(!top); setWalking(top); }
  };
  const recent = play.traces.find((trace) => trace.actor && trace.actor !== userId);
  const recentItem = recent && play.items.find((item) => item.id === recent.item_id);
  const inReach = (item: SharedPlanetItem) => !!item.position && surfaceDistance(localPosition, item.position, 3.2) <= (planetCatalog[item.asset_id]?.radius ?? 0.4) + 1.2;
  // The tapped object wins over whichever object happens to be closest.
  const nearby = others.find((item) => item.id === targetId && inReach(item)) ?? others.filter(inReach).sort((a, b) => surfaceDistance(localPosition, a.position!, 3.2) - surfaceDistance(localPosition, b.position!, 3.2))[0];
  const rendered = placements.map((item) => ({ ...item, content: <group userData={{ itemId: item.id }}><SampleObject />{!top && nearby?.id === item.id && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><ringGeometry args={[item.radius + 0.03, item.radius + 0.05, 32]} /><meshBasicMaterial color="#F6C85D" /></mesh>}{play.items.find((owned) => owned.id === item.id)?.enabled && <mesh position={[0, 0.48, 0]}><sphereGeometry args={[0.09, 12, 8]} /><meshBasicMaterial color="#FFDF76" /></mesh>}</group> }));
  const button = (label: string, onPress: () => void, disabled = false) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ padding: 10, borderRadius: 18, backgroundColor: disabled ? '#DDD8D0' : '#FFFAF2' }}><Text>{label}</Text></Pressable>;
  const sky = timeOfDay === 'day' ? themes.potato.sky : ['#1E1B3A', '#3A3260'];
  return <View style={{ flex: 1, backgroundColor: sky[0] }} onLayout={(event) => setSize(event.nativeEvent.layout)}>
    <BackgroundCanvas pointerEvents="none" style={{ position: 'absolute', inset: 0 }}><Rect x={0} y={0} width={size.width} height={size.height}><LinearGradient start={vec(0, 0)} end={vec(0, size.height)} colors={sky} /></Rect></BackgroundCanvas>
    <View style={{ position: 'absolute', left: 20, top: insets.top + 16, zIndex: 1, borderRadius: 30, padding: 14, backgroundColor: timeOfDay === 'day' ? '#FFFAF2' : '#2E2942' }}><Text style={{ ...type('title'), color: timeOfDay === 'day' ? '#3F2D22' : '#F7EBDD' }}>{t('planet.days', { n: count.ok ? count.dayCount : 0 })}</Text></View>
    {tester && <Pressable accessibilityRole="switch" accessibilityState={{ checked: devEntitlement }} onPress={() => { if (devEntitlement) setDevEntitlement(false); else void play.testLevel().then((ok) => { if (ok) setDevEntitlement(true); }); }} style={{ position: 'absolute', right: 20, top: insets.top + 16, zIndex: 1, padding: 12, backgroundColor: '#FFFAF2', borderRadius: 20 }}><Text>{t('planet.devEntitlement', { level: growth.level })}</Text></Pressable>}
    <View style={{ flex: 1 }} accessible accessibilityLabel={t('planet.a11y', { n: placements.length })} accessibilityActions={walking ? Object.keys(walkActions).map((name) => ({ name, label: t(`planet.${name}`) })) : [{ name: 'increment', label: t('planet.right') }, { name: 'decrement', label: t('planet.left') }, { name: 'zoomIn', label: t('planet.zoomIn') }, { name: 'zoomOut', label: t('planet.zoomOut') }]} onAccessibilityAction={(event) => { const name = event.nativeEvent.actionName; if (name in walkActions) stride(walkActions[name as keyof typeof walkActions], 0.3); else if (name === 'increment' || name === 'decrement') updateCamera(drag(cameraRef.current, name === 'increment' ? 30 : -30, 0)); else if (name === 'zoomIn' || name === 'zoomOut') updateCamera(pinch(cameraRef.current, name === 'zoomIn' ? 1.2 : 1 / 1.2)); }} {...surface.panHandlers}>
      {active && <ArumiActionContext.Provider value={play.held ? 'carry' : action}><PlanetScene scene={{ theme: themes.potato, timeOfDay, camera }} reducedMotion={reducedMotion} scale={growth.scale} placements={rendered} walker={walker} walkBlend={walkBlend} objects={<>
        <TapProbe probe={tapProbe} scale={growth.scale} />
        {marker && <SurfaceAnchor {...coordinates(marker)} surfaceScale={growth.scale}><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><ringGeometry args={[0.05, 0.08, 24]} /><meshBasicMaterial color="#F6C85D" /></mesh></SurfaceAnchor>}
        {candidate && <SurfaceAnchor {...coordinates(candidate)} heading={yaw} surfaceScale={growth.scale}><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}><ringGeometry args={[0.17, 0.21, 32]} /><meshBasicMaterial color={validity === 'ok' ? '#47A56A' : '#CE514A'} /></mesh><group scale={0.7}><SampleObject preview /></group></SurfaceAnchor>}
        {play.held && <group position={localPose.position} quaternion={localPose.quaternion}><group position={[0, 0.28, 0.3]} scale={0.5}><SampleObject /></group></group>}
        {partners.map((partner) => <PartnerAvatar key={partner.userId} partner={partner} scale={growth.scale} reducedMotion={reducedMotion} />)}
      </>} /></ArumiActionContext.Provider>}
    </View>
    {/* box-none: the gaps between buttons still reach the planet, so the ground behind the controls can be tapped. */}
    {!bag && !creating && <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom: clearance + 12, alignItems: 'center', gap: 6 }}>
      {/* Notices sit on a paper chip so they stay readable over the night sky and the planet alike. */}
      {(partners.length > 0 || !!recentItem || !!play.error || !!blocked || (!top && !!nearby && !play.held) || (walking && !nearby && !play.held) || !!candidate) && <View style={{ alignItems: 'center', gap: 2, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: '#FFFAF2' }}>
        {partners.length > 0 && <Text accessibilityLiveRegion="polite">{t('planet.playPartnerHere')}</Text>}
        {recent && recentItem && <Text accessibilityLiveRegion="polite">{t(`planet.trace.${recent.action}`, objectName(t(`planet.item.${recentItem.asset_id}`)))}</Text>}
        {!!play.error && <Text accessibilityLiveRegion="polite">{t(play.error)}</Text>}
        {!!blocked && <Text accessibilityLiveRegion="polite">{t(blocked)}</Text>}
        {!top && nearby && !play.held && <Text>{t('planet.playTarget', { name: t(`planet.item.${nearby.asset_id}`) })}</Text>}
        {walking && !nearby && !play.held && <Text>{t('planet.walkHint')}</Text>}
        {candidate && <><Text accessibilityLiveRegion="polite">{t(validityKey)}</Text><Text>{t('planet.playAngle', { n: yaw })}</Text></>}
      </View>}
      <View pointerEvents="box-none" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
        {!top && !play.held && button(t(walking ? 'planet.overview' : 'planet.walk'), () => setWalking(!walking))}
        {!top && nearby && !play.held && <>
          {button(t(interactionLabels[planetCatalog[nearby.asset_id]?.interaction ?? ''] ?? 'planet.playLook'), () => void interact(nearby), !play.online)}
          {button(t('planet.playMove'), () => void take(nearby), !play.online)}
          {button(t('planet.playStore'), () => Alert.alert(t('planet.playStore'), t('planet.playConfirmStore'), [{ text: t('common.cancel'), style: 'cancel' }, { text: t('planet.playStore'), onPress: () => void store(nearby) }]), !play.online)}
        </>}
        {tester && !play.held && button(t('planet.devPlace'), () => void createSample(), !play.online || !sampleSpot)}
        {tester && !play.held && button(t('planet.create'), () => { setWalking(false); setCreating(true); }, !play.online || !sampleSpot)}
        {button(t('planet.playBag'), () => setBag(true), !play.loaded || !!play.held)}
        {button(t(top ? 'planet.playWalking' : 'planet.playTop'), changeMode)}
        {play.held && <>{button(t('planet.playRotateLeft'), () => setYaw((value) => (value + 315) % 360))}{button(t('planet.playRotate'), () => setYaw((value) => (value + 45) % 360))}{button(t('planet.playPut'), () => { if (candidate) void play.commit(candidate, yaw); }, validity !== 'ok' || !play.online)}{button(t('planet.playCancel'), () => void play.cancel())}</>}
      </View>
      {switching && <View style={{ flexDirection: 'row', gap: 6 }}>{button(t('planet.playReturnSwitch'), () => void switchAfter(false))}{button(t('planet.playPlaceSwitch'), () => void switchAfter(true), validity !== 'ok')}{button(t('common.cancel'), () => setSwitching(false))}</View>}
    </View>}
    {creating && <DevCreatePanel onClose={() => setCreating(false)} onPlace={createSample} canPlace={!!sampleSpot} />}
    <PlayPanel visible={bag} items={play.items} userId={userId} online={play.online} onClose={() => setBag(false)} onTake={(item) => void take(item)} onStore={(item) => void store(item)} onInteract={(item, requestedAction) => void interact(item, requestedAction)} />
  </View>;
}
