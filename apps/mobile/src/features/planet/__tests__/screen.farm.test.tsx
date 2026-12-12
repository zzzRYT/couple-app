import { Children, type ReactElement, type ReactNode } from 'react';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert, PanResponder } from 'react-native';
import { renderWithI18n } from '../../../test/render';
import { PlanetScreen } from '../PlanetScreen';
import { TapProbe } from '../TapProbe';

let mockObjects: ReactElement | null = null; let mockPlots: unknown[] = [];
const mockFarm = { till: jest.fn(async () => 'plot-new'), plant: jest.fn(async () => true), water: jest.fn(async () => 1), harvest: jest.fn(async () => ({ potatoes: 6, bumper: true })), clear: jest.fn(async () => true), buy: jest.fn(async () => 'item'), buyOutfit: jest.fn(async () => true), wear: jest.fn(async () => true), exchange: jest.fn(async () => true), testStar: jest.fn(async () => true) };
jest.mock('expo-crypto', () => ({ randomUUID: () => 'request-1' }));
jest.mock('../../../lib/AppContext', () => ({ useApp: () => ({ supabase: {}, realtime: {}, userId: 'one' }) }));
jest.mock('../../../ui/motion', () => ({ ...jest.requireActual('../../../ui/motion'), useLoopActive: () => true }));
jest.mock('../PlanetScene', () => ({ PlanetScene: ({ objects }: { objects: ReactElement }) => { mockObjects = objects; return null; } }));
jest.mock('../TapProbe', () => ({ TapProbe: () => null }));
jest.mock('../SampleObject', () => ({ SampleObject: () => null }));
jest.mock('../PartnerAvatar', () => ({ PartnerAvatar: () => null }));
jest.mock('../SurfaceAnchor', () => ({ SurfaceAnchor: () => null }));
jest.mock('../usePlanetPresence', () => ({ usePlanetPresence: () => [] }));
jest.mock('../usePlanetPlay', () => ({ usePlanetPlay: () => ({ items: [{ id: 'bench-1', asset_id: 'bench', position: null, yaw: 0, version: 1, reserved_by: null, reserved_until: null, enabled: false }], plots: [], traces: [], maxLevel: 1, loaded: true, online: true, error: '', held: null, leaveSeat: async () => {} }) }));
jest.mock('../usePlanetFarm', () => ({ usePlanetFarm: () => ({ ...mockFarm, wallet: { potatoes: 12, star_pieces: 0, water_ready_at: null, onboarding_left: 0 }, plots: mockPlots, prices: { tree_pine: { item: 'tree_pine', kind: 'object', potatoes: 12 }, swing: { item: 'swing', kind: 'object', potatoes: 24 }, prince: { item: 'prince', kind: 'outfit', potatoes: 48 } }, outfits: [], worn: {}, error: '' }) }));

const childrenOf = (element: ReactElement) => Children.toArray((element.props as { children?: ReactNode }).children) as ReactElement<Record<string, unknown>>[];
const near = [Math.sin(0.3), Math.cos(0.3), 0];
const ripePlot = { id: 'plot-1', yaw: 0, planted_at: '2026-01-01T00:00:00Z', ready_at: '2026-01-01T02:00:00Z', watered: false, onboarding: false, position: near };
const render = () => renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
async function tapWith(pick: unknown) {
  const responder = jest.spyOn(PanResponder, 'create');
  const screen = await render();
  const probe = childrenOf(mockObjects!).find((child) => child.type === TapProbe)!.props.probe as { current: unknown };
  probe.current = () => pick;
  return { screen, pick: (next: unknown) => { probe.current = () => next; }, tap: async () => {
    const handlers = responder.mock.calls.at(-1)![0];
    const touch = { nativeEvent: { locationX: 200, locationY: 300, timestamp: 1000, touches: [{ pageX: 200, pageY: 300 }] } };
    await act(() => { handlers.onPanResponderGrant?.(touch as never, {} as never); handlers.onPanResponderRelease?.(touch as never, { dx: 0, dy: 0 } as never); });
    await act(async () => { jest.advanceTimersByTime(4000); });
  } };
}
beforeEach(() => { mockPlots = []; Object.values(mockFarm).forEach((mock) => mock.mockClear()); });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

it('shows the potato balance, the four dock items and a round walk button', async () => {
  const screen = await render();
  expect(screen.getByText('감자 12 · 별조각 0')).toBeTruthy();
  for (const label of ['밭', '꾸미기', '아루미', '보관함']) expect(screen.getByRole('tab', { name: label })).toBeTruthy();
  expect(screen.getByRole('button', { name: '산책하기' })).toBeTruthy();
});

it('tills a plot where the ground is tapped in farm mode and refuses a spot on top of another plot', async () => {
  mockPlots = [{ ...ripePlot, position: [Math.sin(1), Math.cos(1), 0] }];
  const { screen, tap, pick } = await tapWith({ position: [Math.sin(2), Math.cos(2), 0] });
  await fireEvent.press(screen.getByRole('tab', { name: '밭' }));
  expect(screen.getByText('땅을 누르면 아루미가 밭을 일궈요 · 밭 1/4')).toBeTruthy();
  jest.useFakeTimers();
  await tap();
  expect(mockFarm.till).toHaveBeenCalledWith([Math.sin(2), Math.cos(2), 0], 0);
  mockFarm.till.mockClear(); pick({ position: [Math.sin(1.05), Math.cos(1.05), 0] }); await tap();
  expect(mockFarm.till).not.toHaveBeenCalled();
  expect(screen.getByText('다른 물건이나 밭과 너무 가까워요. 조금 떨어진 곳을 눌러요.')).toBeTruthy();
});

it('walks to a ripe plot when it is tapped and harvests it, cheering a bumper crop', async () => {
  mockPlots = [ripePlot];
  const { screen, tap } = await tapWith({ plotId: 'plot-1' });
  jest.useFakeTimers();
  await tap();
  await waitFor(() => expect(mockFarm.harvest).toHaveBeenCalledWith('plot-1'));
  expect(screen.getByText('대풍이에요! 감자 6개를 거뒀어요')).toBeTruthy();
});

it('buys an object from the decorate sheet after a confirmation', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  const screen = await render();
  await fireEvent.press(screen.getByRole('tab', { name: '꾸미기' }));
  expect(screen.getByText('소나무 · 감자 12개')).toBeTruthy();
  expect(screen.getByText('벤치 · 가진 것')).toBeTruthy();
  expect(screen.getByText('감자 12개 더 필요해요')).toBeTruthy();
  await fireEvent.press(screen.getAllByText('얻기')[0]!);
  await act(async () => { alert.mock.calls[0]![2]![1]!.onPress!(); });
  expect(mockFarm.buy).toHaveBeenCalledWith('tree_pine', 'request-1');
  alert.mockRestore();
});

it('lists outfits by price in the wardrobe and changes what Aroomi wears', async () => {
  const screen = await render();
  await fireEvent.press(screen.getByRole('tab', { name: '아루미' }));
  expect(screen.getByText('기본 스카프 · 입는 중')).toBeTruthy();
  expect(screen.getByText('왕자 옷 · 감자 48개')).toBeTruthy();
  expect(screen.getByText('감자 36개 더 필요해요')).toBeTruthy();
  await fireEvent.press(screen.getAllByText('입기')[0]!);
  expect(mockFarm.wear).toHaveBeenCalledWith('none');
});
