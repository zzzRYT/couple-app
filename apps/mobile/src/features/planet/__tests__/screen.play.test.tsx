import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert, PanResponder } from 'react-native';
import { renderWithI18n } from '../../../test/render';
import { objectName, PlanetScreen } from '../PlanetScreen';
import { TapProbe } from '../TapProbe';
import { SampleObject } from '../SampleObject';
import { PartnerAvatar } from '../PartnerAvatar';
import { planetCatalog } from '../playCatalog';
import { modelId, planetModels } from '../planetModels';

const mockCommit = jest.fn(); let mockReserved = false; let mockPartners: unknown[] = []; let mockTraces: unknown[] = []; let mockAt: number[] | null = null; let mockObjects: ReactElement | null = null; let mockPlacements: { content: ReactNode }[] = []; const mockInteract = jest.fn();
jest.mock('../../../lib/AppContext', () => ({ useApp: () => ({ supabase: {}, realtime: {}, userId: 'one' }) }));
jest.mock('../../../ui/motion', () => ({ ...jest.requireActual('../../../ui/motion'), useLoopActive: () => true }));
jest.mock('../PlanetScene', () => ({ PlanetScene: ({ objects, placements }: { objects: ReactElement; placements: { content: ReactNode }[] }) => { mockObjects = objects; mockPlacements = placements; return null; } }));
jest.mock('../TapProbe', () => ({ TapProbe: () => null }));
jest.mock('../SampleObject', () => ({ SampleObject: () => null }));
const childrenOf = (element: ReactElement) => Children.toArray((element.props as { children?: ReactNode }).children) as ReactElement<Record<string, unknown>>[];
jest.mock('../PartnerAvatar', () => ({ PartnerAvatar: () => null }));
jest.mock('../SurfaceAnchor', () => ({ SurfaceAnchor: () => null }));
jest.mock('../usePlanetFarm', () => ({ usePlanetFarm: () => ({ wallet: null, plots: [], prices: {}, outfits: [], worn: {}, error: '' }) }));
jest.mock('../usePlanetPresence', () => ({ usePlanetPresence: () => mockPartners }));
jest.mock('../usePlanetPlay', () => ({
  usePlanetPlay: () => {
    const React = jest.requireActual<typeof import('react')>('react');
    const [held, setHeld] = React.useState<null | { item: { id: string; asset_id: string; position: null; yaw: number }; reservation: { token: string; expiresAt: string } }>(null);
    const [placed, setPlaced] = React.useState(false);
    const item = { id: 'bench-1', asset_id: 'bench', position: placed ? [0, 1, 0] : mockAt, yaw: 0, version: 1, reserved_by: mockReserved ? 'two' : null, reserved_until: mockReserved ? '2099-01-01T00:00:00Z' : null, enabled: false };
    return { items: [item], plots: [], traces: mockTraces, maxLevel: 1, loaded: true, online: true, error: '', held,
      take: async () => { setHeld({ item: { ...item, position: null }, reservation: { token: 'token', expiresAt: '' } }); return true; },
      cancel: async () => { setHeld(null); },
      commit: async (position: unknown, yaw: number) => { mockCommit(position, yaw); setPlaced(!!position); setHeld(null); return true; },
      interact: async () => { mockInteract(); return { action: 'sit', seat: 0, enabled: null }; }, leaveSeat: async () => {}, refresh: async () => {},
    };
  },
}));
beforeEach(() => { mockCommit.mockClear(); mockReserved = false; mockPartners = []; mockTraces = []; mockAt = null; mockInteract.mockClear(); });

it('takes an owned item from the bag, rotates it and confirms placement', async () => {
  const screen = await renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
  await fireEvent.press(screen.getByText('보관함'));
  expect(screen.getByText('벤치')).toBeTruthy();
  await fireEvent.press(screen.getByText('들고 나가기'));
  await waitFor(() => expect(screen.getByText('여기에 놓을 수 있어요')).toBeTruthy());
  await fireEvent.press(screen.getByText('45도 돌리기'));
  await fireEvent.press(screen.getByText('놓기'));
  await waitFor(() => expect(mockCommit).toHaveBeenCalledWith(expect.any(Array), 45));
  await fireEvent.press(screen.getByText('보관함'));
  await fireEvent.press(screen.getByText('별에 놓임'));
  expect(screen.getByText('벤치')).toBeTruthy();
});


it('shows a partner reservation and prevents taking the same instance', async () => {
  mockReserved = true;
  const screen = await renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
  await fireEvent.press(screen.getByText('보관함'));
  expect(screen.getByText('벤치 · 상대가 사용 중이에요')).toBeTruthy();
  expect(screen.getByRole('button', { name: '들고 나가기' }).props.accessibilityState.disabled).toBe(true);
});

it('offers to return the carried item to the bag before changing modes', async () => {
  const screen = await renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
  await fireEvent.press(screen.getByText('보관함'));
  await fireEvent.press(screen.getByText('들고 나가기'));
  await fireEvent.press(screen.getByText('위에서 꾸미기'));
  expect(screen.getByText('여기 놓고 전환')).toBeTruthy();
  await fireEvent.press(screen.getByText('가방에 넣고 전환'));
  await waitFor(() => expect(mockCommit).toHaveBeenCalledWith(null, 0));
  expect(screen.getByText('들고 걷기')).toBeTruthy();
});

it('offers move and store for a placed object next to Arumi', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  const screen = await renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
  await fireEvent.press(screen.getByText('보관함'));
  await fireEvent.press(screen.getByText('들고 나가기'));
  await fireEvent.press(screen.getByText('놓기'));
  await waitFor(() => expect(screen.getByText('가까이: 벤치')).toBeTruthy());
  await fireEvent.press(screen.getByText('가방에 넣기'));
  await act(async () => { await alert.mock.calls[0]![2]![1]!.onPress!(); });
  await waitFor(() => expect(mockCommit).toHaveBeenLastCalledWith(null, 0));
  alert.mockRestore();
});

it('announces the partner Arumi while the partner is present', async () => {
  mockPartners = [{ userId: 'two', position: [1, 0, 0], facing: 0, orientation: [0, 0, 0, 1], action: 'walk', carriedItemId: null, updatedAt: 1 }];
  const screen = await renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
  expect(screen.getByText('상대 아루미도 별에 있어요')).toBeTruthy();
});

it('shows the partner trace as a sentence with the right Korean particle', async () => {
  mockTraces = [{ id: 1, item_id: 'bench-1', actor: 'two', action: 'store', created_at: '2026-12-12T00:00:00Z' }];
  const screen = await renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
  expect(screen.getByText('상대가 벤치를 가방에 넣었어요')).toBeTruthy();
  expect(objectName('우체통').eul).toBe('을');
  expect(objectName('Bench').eul).toBe('를');
});

it('walks up to a tapped object and selects it without running its action', async () => {
  mockAt = [Math.sin(1), Math.cos(1), 0];
  const responder = jest.spyOn(PanResponder, 'create');
  const screen = await renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
  expect(screen.queryByText('앉기')).toBeNull();
  const probe = (childrenOf(mockObjects!)).find((child) => child.type === TapProbe)!.props.probe as { current: unknown };
  probe.current = () => ({ itemId: 'bench-1' });
  const handlers = responder.mock.calls.at(-1)![0];
  jest.useFakeTimers();
  const touch = { nativeEvent: { locationX: 200, locationY: 300, timestamp: 1000, touches: [{ pageX: 200, pageY: 300 }] } };
  await act(() => { handlers.onPanResponderGrant?.(touch as never, {} as never); handlers.onPanResponderRelease?.(touch as never, { dx: 0, dy: 0 } as never); });
  await act(() => { jest.advanceTimersByTime(4000); });
  expect(screen.getByText('가까이: 벤치')).toBeTruthy();
  expect(screen.getByText('앉기')).toBeTruthy();
  expect(mockInteract).not.toHaveBeenCalled();
  jest.useRealTimers(); responder.mockRestore();
});

// Every element of a given type anywhere in a rendered tree, including the content handed to mocked parents.
const elementsOf = (node: ReactNode, type: unknown): ReactElement<Record<string, unknown>>[] => Children.toArray(node).flatMap((child) => {
  if (!isValidElement<Record<string, unknown>>(child)) return [];
  return [...(child.type === type ? [child] : []), ...elementsOf(child.props.children as ReactNode, type)];
});

it('draws the held, previewed, placed and partner-carried item with its own model', async () => {
  const screen = await renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
  await fireEvent.press(screen.getByText('보관함'));
  await fireEvent.press(screen.getByText('들고 나가기'));
  await waitFor(() => expect(screen.getByText('여기에 놓을 수 있어요')).toBeTruthy());
  expect(elementsOf(mockObjects, SampleObject).map((element) => [element.props.asset, !!element.props.preview])).toEqual([['bench', true], ['bench', false]]);
  await fireEvent.press(screen.getByText('놓기'));
  await waitFor(() => expect(mockCommit).toHaveBeenCalled());
  expect(elementsOf(mockPlacements.map((item) => item.content), SampleObject).map((element) => element.props.asset)).toEqual(['bench']);
});

it('looks up the item a partner carries in the confirmed list for its model', async () => {
  mockPartners = [{ userId: 'two', position: [1, 0, 0], facing: 0, orientation: [0, 0, 0, 1], action: 'carry', carriedItemId: 'bench-1', updatedAt: 1 }];
  await renderWithI18n(<PlanetScreen spaceId="space-1" anniversary="2026-11-25" timeZone="Asia/Seoul" now="2026-11-26T00:00:00Z" />);
  expect(elementsOf(mockObjects, PartnerAvatar)[0]!.props.carriedAsset).toBe('bench');
});

it('has a bundled model for every catalog object and keeps the tree stand-in for the development sample only', () => {
  for (const asset of Object.keys(planetCatalog)) expect(modelId(asset)).toBe(asset === 'sample-tree' ? 'tree_round' : asset);
  expect(Object.keys(planetModels)).toEqual(expect.arrayContaining(Object.keys(planetCatalog).filter((asset) => asset !== 'sample-tree')));
  expect(modelId('unknown')).toBeNull();
});
