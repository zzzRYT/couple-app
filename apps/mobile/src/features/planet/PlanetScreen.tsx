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
import { ArumiActionContext, ArumiEmoteContext } from './ArumiActionContext';
import { EmoteOverlay, EmoteSheet, usePlanetEmotes } from './EmoteLayer';
import type { LiveEmote } from './emotes';
import { TapProbe, type TapPick } from './TapProbe';
import { headingTo } from './tapMove';
import { planetCatalog } from './playCatalog';
import { surfaceDistance, validateSurfacePlacement, type ArumiAction, type SurfaceVector } from './playContract';
import { usePlanetPlay } from './usePlanetPlay';
import { usePlanetPresence } from './usePlanetPresence';
import { initialWalker, walk, walkerCoordinates, walkerPose, walkSpeed } from './walk';
import type { SharedPlanetItem } from './playApi';
import { spots, type Placement } from './placement';
import { useNow } from '../../lib/useNow';
import { usePlanetFarm } from './usePlanetFarm';
import { PlanetDock, type DockItem } from './PlanetDock';
import { ShopSheet } from './ShopSheet';
import { WardrobeSheet } from './WardrobeSheet';
import { FarmPlotModel } from './FarmPlotModel';
import { hoursMinutes, PLOT_RADIUS, plotCapacity, plotLeftMs, plotStage, waterLeftMs } from './farmRules';

const interactionLabels: Record<string, string> = { sit: 'planet.playSit', toggle: 'planet.playToggle', open: 'planet.playOpen', tend: 'planet.playTend' };
type FarmJob = { plotId: string; position: SurfaceVector; kind: 'till' | 'plant' | 'water' | 'harvest' };
// Aroomi works a plot from its edge: the plot radius plus a short step.
const plotStop = (PLOT_RADIUS + 0.55) / 3.2;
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
  const play = usePlanetPlay(supabase, realtime, spaceId); const farm = usePlanetFarm(supabase, realtime, spaceId); const nowMs = Date.parse(useNow(1000));
  const [farming, setFarming] = useState(false); const [sheet, setSheet] = useState<'decorate' | 'aroomi' | null>(null); const [notice, setNotice] = useState('');
  const [staked, setStaked] = useState<readonly string[]>([]); const [queued, setQueued] = useState<readonly string[]>([]); const [targetPlot, setTargetPlot] = useState<string | null>(null);
  const jobs = useRef<FarmJob[]>([]); const farmRef = useRef(farm); farmRef.current = farm;
  const [camera, setCamera] = useState(initialCamera); const cameraRef = useRef(camera);
  const [walker, setWalker] = useState(initialWalker); const walkerRef = useRef(walker);
  const [tester, setTester] = useState(false); const [devEntitlement, setDevEntitlement] = useState(false); const [creating, setCreating] = useState(false);
  const [walking, setWalking] = useState(false); const [walkBlend, setWalkBlend] = useState(0); const blendRef = useRef(0); const [top, setTop] = useState(false); const [bag, setBag] = useState(false);
  const [switching, setSwitching] = useState(false); const [yaw, setYaw] = useState(0);
  const [topPosition, setTopPosition] = useState<SurfaceVector>([0, 1, 0]); const topRef = useRef(topPosition); topRef.current = topPosition;
  const sampleRequest = useRef(randomUUID());
  const seatTimer = useRef<ReturnType<typeof setTimeout> | null>(null); const seatPrevious = useRef<typeof initialWalker | null>(null);
  const [blocked, setBlocked] = useState(''); const [badSpot, setBadSpot] = useState<SurfaceVector | null>(null); const [action, setAction] = useState<ArumiAction>('idle');
  const [live, setLive] = useState<LiveEmote | null>(null); const [noting, setNoting] = useState(false);
  const [marker, setMarker] = useState<SurfaceVector | null>(null); const [targetId, setTargetId] = useState<string | null>(null);
  const tapProbe = useRef<TapPick | null>(null); const destination = useRef<{ position: SurfaceVector; stopArc: number } | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false); const reduced = useRef(false); reduced.current = reducedMotion; const [size, setSize] = useState({ width: 0, height: 0 });
  const count = dayCount(anniversary, now, timeZone); const timeOfDay = roomVariant('follow_time', now, timeZone);
  const earned = planetLevel(count.ok ? Math.max(0, count.dayCount - 1) : 0);
  const growth = planetLevel(0, [earned.level, play.maxLevel]);
  const local = walkerCoordinates(walker); const localPosition = vector(local.latitude, local.longitude); const localPose = walkerPose(walker, growth.scale);
  const partners = usePlanetPresence(supabase, spaceId, userId, { position: localPosition, facing: walker.facing, orientation: localPose.quaternion, action: play.held ? 'carry' : action, carriedItemId: play.held?.item.id ?? null, emote: live });
  const emotes = usePlanetEmotes(supabase, spaceId, userId, active, partners[0], setLive);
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
  const dropJobs = () => { jobs.current = []; setQueued([]); };
  // Walks along the sphere a frame at a time until Aroomi reaches the spot, stands next to the chosen object, or is blocked.
  const travel = (position: SurfaceVector, stopArc: number, arrived?: () => void) => {
    stopTravel(); destination.current = { position, stopArc }; setMarker(stopArc ? null : position); setBlocked(''); setAction('walk');
    let last = Date.now();
    const advance = () => {
      const goal = destination.current; if (!goal) return;
      const current = Date.now(); const budget = walkSpeed * Math.min(1000, current - last) / 1000; last = current;
      const { direction, arc } = headingTo(walkerRef.current, goal.position);
      const left = (arc - goal.stopArc) * world.current.scale;
      if (left <= 0.005 || (budget > 0 && !stride(direction, Math.min(budget, left)))) { destination.current = null; setMarker(null); setAction('idle'); arrived?.(); return; }
      frame.current = requestAnimationFrame(advance);
    };
    frame.current = requestAnimationFrame(advance);
  };
  // A tap on a placed object walks up to it and selects it for the action buttons; a tap on the ground walks there.
  const tap = (x: number, y: number) => {
    const picked = tapProbe.current?.(x, y); if (!picked) return;
    if (world.current.top) { if (world.current.held && 'position' in picked) setTopPosition(picked.position); return; }
    // Tapping one's own Aroomi opens the note sheet (C15).
    if ('arumi' in picked) { if (picked.arumi === 'me' && !world.current.held) setNoting(true); return; }
    dropJobs();
    if ('plotId' in picked) {
      const plot = farm.plots.find((entry) => entry.id === picked.plotId); if (!plot) return;
      setTargetId(null); setTargetPlot(plot.id);
      // A ripe plot is harvested whatever the dock shows.
      if (plotStage(plot, Date.now()) === 'ready') enqueue([{ plotId: plot.id, position: plot.position, kind: 'harvest' }]); else travel(plot.position, plotStop);
      return;
    }
    if (farming && 'position' in picked) { void tillAt(picked.position); return; }
    const item = 'itemId' in picked ? others.find((owned) => owned.id === picked.itemId) : undefined;
    setTargetId(item?.id ?? null); setTargetPlot(null);
    if (item?.position) travel(item.position, ((planetCatalog[item.asset_id]?.radius ?? 0.4) + 0.8) / 3.2);
    else if ('position' in picked) travel(picked.position, 0);
  };
  const tapRef = useRef(tap); tapRef.current = tap;
  const here = () => { const point = walkerCoordinates(walkerRef.current); return vector(point.latitude, point.longitude); };
  const cheer = (ms: number) => { setAction('happy'); setTimeout(() => setAction('idle'), ms); };
  const work = async (job: FarmJob) => {
    const current = farmRef.current;
    if (job.kind === 'till') { setStaked((ids) => ids.filter((id) => id !== job.plotId)); return; }
    if (job.kind === 'plant') { if (await current.plant(job.plotId)) setNotice(t('planet.farm.planted')); return; }
    if (job.kind === 'water') { const count = await current.water(); if (count) { setNotice(t('planet.farm.watered', { n: count })); cheer(1500); } return; }
    const harvest = await current.harvest(job.plotId);
    // A bumper harvest gets a longer happy reaction.
    if (harvest) { setNotice(t(harvest.bumper ? 'planet.farm.bumper' : 'planet.farm.harvested', { n: harvest.potatoes })); cheer(harvest.bumper ? 3000 : 1500); }
  };
  // The job queue lives on this device only (farm decision 9a): Aroomi walks to each plot in turn and the server records the result.
  const runJobs = () => {
    const job = jobs.current[0]; setQueued(jobs.current.map((entry) => entry.plotId));
    if (!job) return;
    travel(job.position, plotStop, () => {
      if (jobs.current[0] !== job) return;
      if (surfaceDistance(here(), job.position, 3.2) > PLOT_RADIUS + 1.2) { dropJobs(); setBlocked('planet.playTooFar'); return; }
      void work(job).finally(() => { if (jobs.current[0] !== job) return; jobs.current.shift(); runJobs(); });
    });
  };
  const enqueue = (list: FarmJob[]) => {
    const idle = !jobs.current.length;
    jobs.current.push(...list.filter((job) => !jobs.current.some((entry) => entry.plotId === job.plotId && entry.kind === job.kind)));
    if (idle) runJobs(); else setQueued(jobs.current.map((entry) => entry.plotId));
  };
  // The stake goes in at once so the spot is taken for both partners; Aroomi then walks over to till it.
  const tillAt = async (position: SurfaceVector) => {
    const current = farmRef.current;
    if (current.plots.length >= plotCapacity(growth.level)) { setBlocked('planet.farm.full'); return; }
    if (validateSurfacePlacement({ id: 'new-plot', position, radius: PLOT_RADIUS }, [...world.current.footprints, ...current.plots.map((plot) => ({ id: plot.id, position: plot.position, radius: PLOT_RADIUS }))], 0, 1, 3.2, true) !== 'ok') { setBlocked('planet.farm.overlap'); setBadSpot(position); return; }
    setBlocked('');
    const id = await current.till(position, 0);
    if (id) { setStaked((ids) => [...ids, id]); enqueue([{ plotId: id, position, kind: 'till' }]); }
  };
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
  useEffect(() => { if (!active) { cancelAnimationFrame(frame.current); destination.current = null; setMarker(null); jobs.current = []; setQueued([]); } }, [active]);
  useEffect(() => { if (!notice && !badSpot) return; const timer = setTimeout(() => { setNotice(''); setBadSpot(null); }, 3000); return () => clearTimeout(timer); }, [notice, badSpot]);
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
  const plotReach = (plot: { position: SurfaceVector }) => surfaceDistance(localPosition, plot.position, 3.2) <= PLOT_RADIUS + 1.2;
  const nearPlot = top || play.held ? undefined : farm.plots.find((plot) => plot.id === targetPlot && plotReach(plot)) ?? (farming ? farm.plots.filter(plotReach).sort((a, b) => surfaceDistance(localPosition, a.position, 3.2) - surfaceDistance(localPosition, b.position, 3.2))[0] : undefined);
  const nearStage = nearPlot && (staked.includes(nearPlot.id) ? null : plotStage(nearPlot, nowMs));
  const ripe = farm.plots.filter((plot) => plotStage(plot, nowMs) === 'ready');
  const waterLeft = hoursMinutes(waterLeftMs(farm.wallet?.water_ready_at ?? null, nowMs)); const waterReady = !waterLeft.h && !waterLeft.m;
  const left = nearPlot && hoursMinutes(plotLeftMs(nearPlot, nowMs));
  const capacity = plotCapacity(growth.level);
  const plotRendered = farm.plots.map((plot) => ({ id: plot.id, ...coordinates(plot.position), heading: plot.yaw, radius: PLOT_RADIUS * growth.scale / 3.2, content: <group userData={{ plotId: plot.id }}><FarmPlotModel stage={plotStage(plot, nowMs)} staked={staked.includes(plot.id)} queued={queued.includes(plot.id)} />{nearPlot?.id === plot.id && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><ringGeometry args={[0.2, 0.22, 32]} /><meshBasicMaterial color="#F6C85D" /></mesh>}</group> }));
  const dockSelected: DockItem | null = bag ? 'bag' : sheet ?? (farming ? 'farm' : null);
  const selectDock = (item: DockItem) => { if (item === 'farm') { dropJobs(); setFarming(!farming); } else if (item === 'bag') setBag(true); else setSheet(item); };
  const rendered = placements.map((item) => ({ ...item, content: <group userData={{ itemId: item.id }}><SampleObject asset={item.assetId!} />{!top && nearby?.id === item.id && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><ringGeometry args={[item.radius + 0.03, item.radius + 0.05, 32]} /><meshBasicMaterial color="#F6C85D" /></mesh>}{play.items.find((owned) => owned.id === item.id)?.enabled && <mesh position={[0, 0.48, 0]}><sphereGeometry args={[0.09, 12, 8]} /><meshBasicMaterial color="#FFDF76" /></mesh>}</group> }));
  const button = (label: string, onPress: () => void, disabled = false) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ padding: 10, borderRadius: 18, backgroundColor: disabled ? '#DDD8D0' : '#FFFAF2' }}><Text>{label}</Text></Pressable>;
  const sky = timeOfDay === 'day' ? themes.potato.sky : ['#1E1B3A', '#3A3260'];
  return <View style={{ flex: 1, backgroundColor: sky[0] }} onLayout={(event) => setSize(event.nativeEvent.layout)}>
    <BackgroundCanvas pointerEvents="none" style={{ position: 'absolute', inset: 0 }}><Rect x={0} y={0} width={size.width} height={size.height}><LinearGradient start={vec(0, 0)} end={vec(0, size.height)} colors={sky} /></Rect></BackgroundCanvas>
    <View style={{ position: 'absolute', left: 20, top: insets.top + 16, zIndex: 1, borderRadius: 30, padding: 14, backgroundColor: timeOfDay === 'day' ? '#FFFAF2' : '#2E2942' }}><Text style={{ ...type('title'), color: timeOfDay === 'day' ? '#3F2D22' : '#F7EBDD' }}>{t('planet.days', { n: count.ok ? count.dayCount : 0 })}</Text></View>
    {farm.wallet && <View style={{ position: 'absolute', left: 20, top: insets.top + 84, zIndex: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#FFFAF2' }}><Text accessibilityLiveRegion="polite" style={{ color: '#3F2D22', fontWeight: '700' }}>{t('planet.shop.balance', { potatoes: farm.wallet.potatoes, stars: farm.wallet.star_pieces })}</Text></View>}
    {tester && <Pressable accessibilityRole="switch" accessibilityState={{ checked: devEntitlement }} onPress={() => { if (devEntitlement) setDevEntitlement(false); else void play.testLevel().then((ok) => { if (ok) setDevEntitlement(true); }); }} style={{ position: 'absolute', right: 20, top: insets.top + 16, zIndex: 1, padding: 12, backgroundColor: '#FFFAF2', borderRadius: 20 }}><Text>{t('planet.devEntitlement', { level: growth.level })}</Text></Pressable>}
    <View style={{ flex: 1 }} accessible accessibilityLabel={t('planet.a11y', { n: placements.length })} accessibilityActions={walking ? Object.keys(walkActions).map((name) => ({ name, label: t(`planet.${name}`) })) : [{ name: 'increment', label: t('planet.right') }, { name: 'decrement', label: t('planet.left') }, { name: 'zoomIn', label: t('planet.zoomIn') }, { name: 'zoomOut', label: t('planet.zoomOut') }]} onAccessibilityAction={(event) => { const name = event.nativeEvent.actionName; if (name in walkActions) stride(walkActions[name as keyof typeof walkActions], 0.3); else if (name === 'increment' || name === 'decrement') updateCamera(drag(cameraRef.current, name === 'increment' ? 30 : -30, 0)); else if (name === 'zoomIn' || name === 'zoomOut') updateCamera(pinch(cameraRef.current, name === 'zoomIn' ? 1.2 : 1 / 1.2)); }} {...surface.panHandlers}>
      {active && <ArumiActionContext.Provider value={play.held ? 'carry' : action}><ArumiEmoteContext.Provider value={emotes.mine}><PlanetScene scene={{ theme: themes.potato, timeOfDay, camera }} reducedMotion={reducedMotion} scale={growth.scale} placements={[...rendered, ...plotRendered]} walker={walker} walkBlend={walkBlend} outfit={userId ? farm.worn[userId] : undefined} objects={<>
        <TapProbe probe={tapProbe} />
        {marker && <SurfaceAnchor {...coordinates(marker)} surfaceScale={growth.scale}><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><ringGeometry args={[0.05, 0.08, 24]} /><meshBasicMaterial color="#F6C85D" /></mesh></SurfaceAnchor>}
        {badSpot && <SurfaceAnchor {...coordinates(badSpot)} surfaceScale={growth.scale}><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><ringGeometry args={[0.17, 0.2, 32]} /><meshBasicMaterial color="#CE514A" /></mesh></SurfaceAnchor>}
        {candidate && <SurfaceAnchor {...coordinates(candidate)} heading={yaw} surfaceScale={growth.scale}><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}><ringGeometry args={[0.17, 0.21, 32]} /><meshBasicMaterial color={validity === 'ok' ? '#47A56A' : '#CE514A'} /></mesh>{play.held && <group scale={0.7}><SampleObject asset={play.held.item.asset_id} preview /></group>}</SurfaceAnchor>}
        {play.held && <group position={localPose.position} quaternion={localPose.quaternion}><group position={[0, 0.28, 0.3]} scale={0.5}><SampleObject asset={play.held.item.asset_id} /></group></group>}
        {partners.map((partner) => <PartnerAvatar key={partner.userId} partner={partner} carriedAsset={play.items.find((item) => item.id === partner.carriedItemId)?.asset_id} scale={growth.scale} reducedMotion={reducedMotion} emote={emotes.partner} />)}
      </>} /></ArumiEmoteContext.Provider></ArumiActionContext.Provider>}
    </View>
    {active && <EmoteOverlay emotes={emotes} />}
    {/* box-none: the gaps between buttons still reach the planet, so the ground behind the controls can be tapped. */}
    {!bag && !creating && !sheet && !noting && <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom: clearance + 12, alignItems: 'center', gap: 6 }}>
      {/* The round walk button sits at the planet's lower right, above the controls and the dock. */}
      {!top && !play.held && <Pressable accessibilityRole="button" accessibilityLabel={t(walking ? 'planet.overview' : 'planet.walk')} onPress={() => setWalking(!walking)} style={{ alignSelf: 'flex-end', width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFAF2' }}><Text style={{ fontSize: 11, fontWeight: '700', textAlign: 'center', color: '#3F2D22' }}>{t(walking ? 'planet.overview' : 'planet.walk')}</Text></Pressable>}
      {/* Notices sit on a paper chip so they stay readable over the night sky and the planet alike. */}
      {(partners.length > 0 || !!emotes.notice || !!recentItem || !!play.error || !!farm.error || !!notice || !!blocked || farming || !!nearPlot || (!top && !!nearby && !play.held) || (walking && !nearby && !play.held) || !!candidate) && <View style={{ alignItems: 'center', gap: 2, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: '#FFFAF2' }}>
        {partners.length > 0 && <Text accessibilityLiveRegion="polite">{t('planet.playPartnerHere')}</Text>}
        {!!emotes.notice && <Text accessibilityLiveRegion="polite">{emotes.notice}</Text>}
        {recent && recentItem && <Text accessibilityLiveRegion="polite">{t(`planet.trace.${recent.action}`, objectName(t(`planet.item.${recentItem.asset_id}`)))}</Text>}
        {!!play.error && <Text accessibilityLiveRegion="polite">{t(play.error)}</Text>}
        {!!blocked && <Text accessibilityLiveRegion="polite">{t(blocked)}</Text>}
        {!!farm.error && <Text accessibilityLiveRegion="polite">{t(farm.error)}</Text>}
        {!!notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}
        {farming && !nearPlot && <Text>{t('planet.farm.hint', { n: farm.plots.length, max: capacity })}</Text>}
        {nearPlot && <Text>{nearStage ? t(`planet.farm.stage.${nearStage}`) : t('planet.farm.staked')}{left && (left.h || left.m) ? ` · ${t(left.h ? 'planet.farm.left' : 'planet.farm.leftMinutes', left)}` : ''}</Text>}
        {!top && nearby && !play.held && !nearPlot && <Text>{t('planet.playTarget', { name: t(`planet.item.${nearby.asset_id}`) })}</Text>}
        {walking && !nearby && !play.held && !farming && <Text>{t('planet.walkHint')}</Text>}
        {candidate && <><Text accessibilityLiveRegion="polite">{t(validityKey)}</Text><Text>{t('planet.playAngle', { n: yaw })}</Text></>}
      </View>}
      <View pointerEvents="box-none" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
        {nearPlot && nearStage === 'tilled' && <>{button(t('planet.farm.plant'), () => enqueue([{ plotId: nearPlot.id, position: nearPlot.position, kind: 'plant' }]), !play.online)}{button(t('planet.farm.clear'), () => Alert.alert(t('planet.farm.clear'), t('planet.farm.confirmClear'), [{ text: t('common.cancel'), style: 'cancel' }, { text: t('planet.farm.clear'), onPress: () => void farm.clear(nearPlot.id) }]), !play.online)}</>}
        {nearPlot && (nearStage === 'seeded' || nearStage === 'sprout' || nearStage === 'growing') && button(waterReady ? t('planet.farm.water') : t(waterLeft.h ? 'planet.farm.waterIn' : 'planet.farm.waterInMinutes', waterLeft), () => enqueue([{ plotId: nearPlot.id, position: nearPlot.position, kind: 'water' }]), !play.online || !waterReady || nearPlot.watered)}
        {nearPlot && nearStage === 'ready' && button(t('planet.farm.harvest'), () => enqueue([{ plotId: nearPlot.id, position: nearPlot.position, kind: 'harvest' }]), !play.online)}
        {farming && ripe.length > 1 && button(t('planet.farm.harvestAll', { n: ripe.length }), () => enqueue([...ripe].sort((a, b) => surfaceDistance(localPosition, a.position, 3.2) - surfaceDistance(localPosition, b.position, 3.2)).map((plot) => ({ plotId: plot.id, position: plot.position, kind: 'harvest' as const }))), !play.online)}
        {!top && nearby && !play.held && !nearPlot && <>
          {button(t(interactionLabels[planetCatalog[nearby.asset_id]?.interaction ?? ''] ?? 'planet.playLook'), () => void interact(nearby), !play.online)}
          {button(t('planet.playMove'), () => void take(nearby), !play.online)}
          {button(t('planet.playStore'), () => Alert.alert(t('planet.playStore'), t('planet.playConfirmStore'), [{ text: t('common.cancel'), style: 'cancel' }, { text: t('planet.playStore'), onPress: () => void store(nearby) }]), !play.online)}
        </>}
        {tester && !play.held && button(t('planet.devPlace'), () => void createSample(), !play.online || !sampleSpot)}
        {tester && !play.held && button(t('planet.devStar'), () => void farm.testStar(), !play.online)}
        {tester && !play.held && button(t('planet.create'), () => { setWalking(false); setCreating(true); }, !play.online || !sampleSpot)}
        {!top && !play.held && button(t('planet.noteOpen'), () => setNoting(true))}
        {button(t(top ? 'planet.playWalking' : 'planet.playTop'), changeMode)}
        {play.held && <>{button(t('planet.playRotateLeft'), () => setYaw((value) => (value + 315) % 360))}{button(t('planet.playRotate'), () => setYaw((value) => (value + 45) % 360))}{button(t('planet.playPut'), () => { if (candidate) void play.commit(candidate, yaw); }, validity !== 'ok' || !play.online)}{button(t('planet.playCancel'), () => void play.cancel())}</>}
      </View>
      {switching && <View style={{ flexDirection: 'row', gap: 6 }}>{button(t('planet.playReturnSwitch'), () => void switchAfter(false))}{button(t('planet.playPlaceSwitch'), () => void switchAfter(true), validity !== 'ok')}{button(t('common.cancel'), () => setSwitching(false))}</View>}
      {/* Focus modes (carrying an object) hide the dock, as DS06 asks. */}
      {!play.held && <PlanetDock selected={dockSelected} onSelect={selectDock} disabled={play.loaded ? [] : ['bag']} />}
    </View>}
    <EmoteSheet visible={noting} emotes={emotes} onClose={() => setNoting(false)} />
    {creating && <DevCreatePanel onClose={() => setCreating(false)} onPlace={createSample} canPlace={!!sampleSpot} />}
    <ShopSheet visible={sheet === 'decorate'} online={play.online} potatoes={farm.wallet?.potatoes ?? 0} stars={farm.wallet?.star_pieces ?? 0} owned={new Set(play.items.map((item) => item.asset_id))} prices={farm.prices} onClose={() => setSheet(null)}
      onBuy={async (asset, requestId) => { if (await farm.buy(asset, requestId)) setNotice(t('planet.shop.bought', objectName(t(`planet.item.${asset}`)))); }} onExchange={(requestId) => farm.exchange(requestId)} />
    <WardrobeSheet visible={sheet === 'aroomi'} online={play.online} potatoes={farm.wallet?.potatoes ?? 0} owned={farm.outfits} worn={(userId && farm.worn[userId]) || 'scarf'} prices={farm.prices} onClose={() => setSheet(null)} onBuy={farm.buyOutfit} onWear={farm.wear} />
    <PlayPanel visible={bag} items={play.items} userId={userId} online={play.online} onClose={() => setBag(false)} onTake={(item) => void take(item)} onStore={(item) => void store(item)} onInteract={(item, requestedAction) => void interact(item, requestedAction)} />
  </View>;
}
