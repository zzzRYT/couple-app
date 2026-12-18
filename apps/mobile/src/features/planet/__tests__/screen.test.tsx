import { Children, type ReactElement, type ReactNode } from 'react';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, PanResponder } from 'react-native';
import { renderWithI18n } from '../../../test/render';
import { PlanetScreen } from '../PlanetScreen';
import { pickRegion } from '../photo';
import { initialWalker, walkerCoordinates, type Walker } from '../walk';
import { SurfaceAnchor } from '../SurfaceAnchor';
import { TapProbe } from '../TapProbe';
import { headingTo } from '../tapMove';

const mockApp = { supabase: { rpc: async () => ({ data: true }) }, realtime: {}, userId: 'one' };
jest.mock('../../../lib/AppContext', () => ({ useApp: () => mockApp }));
jest.mock('../../../config/features', () => ({ V1_FEATURES: { planet: true } }));
jest.mock('../photo', () => ({ pickRegion: jest.fn() }));
jest.mock('../PartnerAvatar', () => ({ PartnerAvatar: () => null }));
jest.mock('../SurfaceAnchor', () => ({ SurfaceAnchor: () => null }));
jest.mock('../TapProbe', () => ({ TapProbe: () => null }));
jest.mock('../SampleObject', () => ({ SampleObject: () => null }));
const childrenOf = (element: ReactElement) => Children.toArray((element.props as { children?: ReactNode }).children) as ReactElement<Record<string, unknown>>[];
jest.mock('../usePlanetFarm', () => ({ usePlanetFarm: () => ({ wallet: null, plots: [], prices: {}, outfits: [], worn: {}, error: '' }) }));
jest.mock('../usePlanetPresence', () => ({ usePlanetPresence: () => [] }));
let mockActive = true;
const mockUnmounted = jest.fn(); const mockCamera = jest.fn(); const mockWalk = jest.fn<void, [{ walker: Walker; walkBlend: number; objects: ReactElement }]>();
jest.mock('../../../ui/motion', () => ({ ...jest.requireActual('../../../ui/motion'), useLoopActive: () => mockActive }));
jest.mock('../PlanetScene', () => ({ PlanetScene: ({ scene, walker, walkBlend, objects }: { scene: { camera: unknown }; walker: Walker; walkBlend: number; objects: ReactElement }) => {
  mockCamera(scene.camera); mockWalk({ walker, walkBlend, objects });
  jest.requireActual<typeof import('react')>('react').useEffect(() => () => mockUnmounted(), []);
  return null;
} }));
const mockCommit = jest.fn();
jest.mock('../usePlanetPlay', () => ({ usePlanetPlay: () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const [held, setHeld] = React.useState<null | { item: { id: string; asset_id: string; position: null; yaw: number }; reservation: { token: string; expiresAt: string } }>(null);
  const [maxLevel, setMaxLevel] = React.useState(1);
  const [items, setItems] = React.useState<Array<{ id: string; asset_id: string; position: number[] | null; yaw: number; version: number; reserved_by: null; reserved_until: null; enabled: boolean }>>([]);
  return { items, plots: [], traces: [], maxLevel, loaded: true, online: true, error: '', held,
    take: async (item: { id: string; asset_id: string; position: null; yaw: number }) => { setHeld({ item, reservation: { token: 'token', expiresAt: '' } }); return true; },
    cancel: async () => { setHeld(null); },
    commit: async (position: number[] | null, yaw: number) => { mockCommit(position, yaw); setItems((current) => [...current, { id: `sample-${current.length}`, asset_id: 'sample-tree', position, yaw, version: 2, reserved_by: null, reserved_until: null, enabled: false }]); setHeld(null); return true; },
    createTestSample: async () => ({ id: 'sample-1', asset_id: 'sample-tree', position: null, yaw: 0, version: 1, reserved_by: null, reserved_until: null, enabled: false }),
    testLevel: async () => { setMaxLevel(4); return true; }, interact: async () => ({ action: 'look', seat: null, enabled: null }), leaveSeat: async () => {}, refresh: async () => {},
  };
} }));
const props = { spaceId: 'space-1', anniversary: '2026-11-25', timeZone: 'Asia/Seoul', now: '2026-11-26T00:00:00Z' };
const shown = () => mockWalk.mock.lastCall![0];
beforeEach(() => { mockActive = true; mockCommit.mockClear(); mockWalk.mockClear(); });
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

it('V1-F01-AC-05 V1-F01-AC-06 announces the planet and shows the shared day count', async () => {
  const screen = await renderWithI18n(<PlanetScreen {...props} />);
  expect(screen.getByText('함께한 지 2일째')).toBeTruthy();
  const planet = screen.getByLabelText('감자별, 오브젝트 0개, 아루미가 서 있어요');
  expect(planet.props.accessibilityActions.map((action: { name: string }) => action.name)).toEqual(['increment', 'decrement', 'zoomIn', 'zoomOut']);
  fireEvent(planet, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
});

it('updates the overview camera from drag and pinch touches', async () => {
  const responder = jest.spyOn(PanResponder, 'create');
  await renderWithI18n(<PlanetScreen {...props} />);
  const handlers = responder.mock.calls.at(-1)![0];
  const move = (touches: { pageX: number; pageY: number }[]) => handlers.onPanResponderMove?.({ nativeEvent: { touches } } as never, {} as never);
  await act(() => { move([{ pageX: 100, pageY: 200 }]); move([{ pageX: 160, pageY: 220 }]); });
  expect(mockCamera.mock.lastCall?.[0]).toMatchObject({ yaw: 0.6, pitch: 0.2, zoom: 1 });
  await act(() => { move([{ pageX: 100, pageY: 200 }, { pageX: 200, pageY: 200 }]); move([{ pageX: 100, pageY: 200 }, { pageX: 250, pageY: 200 }]); });
  expect(mockCamera.mock.lastCall?.[0]).toMatchObject({ yaw: 0.6, pitch: 0.2, zoom: 1.5 });
  responder.mockRestore();
});

it('releases the scene when the screen loses focus', async () => {
  mockUnmounted.mockClear();
  const screen = await renderWithI18n(<PlanetScreen {...props} />);
  mockActive = false; await screen.rerender(<PlanetScreen {...props} />);
  expect(mockUnmounted).toHaveBeenCalledTimes(1);
});

it('keeps the highest level when the tester entitlement is turned off', async () => {
  const screen = await renderWithI18n(<PlanetScreen {...props} />);
  await fireEvent.press(await screen.findByText('개발용 확장 · 레벨 1'));
  await waitFor(() => expect(screen.getByText('개발용 확장 · 레벨 4')).toBeTruthy());
  await fireEvent.press(screen.getByText('개발용 확장 · 레벨 4'));
  expect(screen.getByRole('switch').props.accessibilityState).toMatchObject({ checked: false });
});

it('zooms into walking smoothly and supports accessible walk steps', async () => {
  const screen = await renderWithI18n(<PlanetScreen {...props} />);
  const planet = screen.getByLabelText('감자별, 오브젝트 0개, 아루미가 서 있어요');
  await fireEvent.press(screen.getByText('산책하기'));
  await waitFor(() => expect(shown().walkBlend).toBe(1), { timeout: 3000 });
  const blends = mockWalk.mock.calls.map(([scene]) => scene.walkBlend);
  expect(blends.some((blend) => blend > 0 && blend < 1)).toBe(true);
  expect(planet.props.accessibilityActions.map((action: { name: string }) => action.name)).toEqual(['walkForward', 'walkRight', 'walkBack', 'walkLeft']);
  await act(() => { planet.props.onAccessibilityAction({ nativeEvent: { actionName: 'walkForward' } }); });
  expect(walkerCoordinates(shown().walker).latitude).toBeLessThan(90);
});

it('jumps between views without animation when reduced motion is enabled', async () => {
  // The bag sheet also reads the setting, so keep it on for the whole render rather than once.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const screen = await renderWithI18n(<PlanetScreen {...props} />); await act(async () => {});
  mockWalk.mockClear(); await fireEvent.press(screen.getByText('산책하기'));
  await waitFor(() => expect(shown().walkBlend).toBe(1));
  expect(mockWalk.mock.calls.every(([scene]) => scene.walkBlend === 0 || scene.walkBlend === 1)).toBe(true);
});

it('walks to a tapped spot along the planet, marks it, and stops there', async () => {
  const responder = jest.spyOn(PanResponder, 'create');
  await renderWithI18n(<PlanetScreen {...props} />);
  const handlers = responder.mock.calls.at(-1)![0];
  const scene = () => childrenOf(shown().objects);
  const target = [Math.sin(0.4), Math.cos(0.4), 0] as const;
  (scene().find((child) => child.type === TapProbe)!.props.probe as { current: unknown }).current = () => ({ position: target });
  jest.useFakeTimers();
  const touch = { nativeEvent: { locationX: 120, locationY: 300, timestamp: 1000, touches: [{ pageX: 120, pageY: 300 }] } };
  await act(() => { handlers.onPanResponderGrant?.(touch as never, {} as never); handlers.onPanResponderRelease?.(touch as never, { dx: 0, dy: 0 } as never); });
  expect(scene().some((child) => child.type === SurfaceAnchor)).toBe(true);
  await act(() => { jest.advanceTimersByTime(300); });
  expect(walkerCoordinates(shown().walker).latitude).toBeLessThan(89);
  await act(() => { jest.advanceTimersByTime(3000); });
  expect(headingTo(shown().walker, target).arc).toBeLessThan(0.01);
  expect(scene().some((child) => child.type === SurfaceAnchor)).toBe(false);
  const arrived = shown().walker; await act(() => { jest.advanceTimersByTime(500); });
  expect(shown().walker).toBe(arrived); expect(shown().walker).not.toBe(initialWalker);
  responder.mockRestore();
});

it('treats a drag or a long press as something other than a tap', async () => {
  const responder = jest.spyOn(PanResponder, 'create');
  await renderWithI18n(<PlanetScreen {...props} />);
  const handlers = responder.mock.calls.at(-1)![0];
  const probe = jest.fn(() => ({ position: [1, 0, 0] }));
  ((childrenOf(shown().objects)).find((child) => child.type === TapProbe)!.props.probe as { current: unknown }).current = probe;
  const at = (x: number) => ({ nativeEvent: { locationX: x, locationY: 300, timestamp: 1000, touches: [{ pageX: x, pageY: 300 }] } });
  await act(() => { handlers.onPanResponderGrant?.(at(100) as never, {} as never); handlers.onPanResponderMove?.(at(100) as never, { dx: 0, dy: 0 } as never); handlers.onPanResponderMove?.(at(160) as never, { dx: 60, dy: 0 } as never); handlers.onPanResponderRelease?.(at(160) as never, { dx: 60, dy: 0 } as never); });
  const held = { nativeEvent: { locationX: 100, locationY: 300, timestamp: 1800, touches: [{ pageX: 100, pageY: 300 }] } };
  await act(() => { handlers.onPanResponderGrant?.(at(100) as never, {} as never); handlers.onPanResponderRelease?.(held as never, { dx: 0, dy: 0 } as never); });
  expect(probe).not.toHaveBeenCalled();
  expect((mockCamera.mock.lastCall?.[0] as { yaw: number }).yaw).toBeGreaterThanOrEqual(0.6);
  expect(shown().walker).toBe(initialWalker);
  responder.mockRestore();
});

it('keeps the tester sample creation flow and commits the result to shared state', async () => {
  const screen = await renderWithI18n(<PlanetScreen {...props} />);
  const create = await screen.findByLabelText('오브젝트 만들기');
  await fireEvent.press(create); jest.useFakeTimers();
  await fireEvent.changeText(screen.getByLabelText('별에 무엇을 놓아 볼까요?'), '작은 나무');
  await fireEvent.press(screen.getByLabelText('만들기'));
  await act(() => { jest.advanceTimersByTime(1000); }); await act(() => { jest.advanceTimersByTime(1000); });
  expect(screen.getByText('미리 보기 · 버튼이나 드래그로 돌려 보세요')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('별에 놓기'));
  await waitFor(() => expect(mockCommit).toHaveBeenCalled()); jest.useRealTimers();
});

it('handles denied and selected photos in the tester sample flow', async () => {
  jest.mocked(pickRegion).mockResolvedValueOnce('denied').mockResolvedValueOnce({ uri: 'file:///region.jpg' });
  const screen = await renderWithI18n(<PlanetScreen {...props} />);
  await fireEvent.press(await screen.findByLabelText('오브젝트 만들기'));
  await fireEvent.press(screen.getByLabelText('사진 찍기'));
  expect(await screen.findByText('카메라를 쓸 수 없어요. 설정에서 허용해 주세요.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('사진 고르기'));
  expect((await screen.findByLabelText('사진에서 고른 부분')).props.source).toEqual({ uri: 'file:///region.jpg' });
});
