import { act, renderHook } from '@testing-library/react-native';
import { memoryRealtime } from '../../../lib/realtime';
import { usePlanetPlay } from '../usePlanetPlay';

const item = { id: 'bench-1', asset_id: 'bench', position: null, yaw: 0, version: 1, reserved_by: null, reserved_until: null, enabled: false };
let rejectRenew: (error: Error) => void = () => {};
const mockApi = {
  load: jest.fn(async () => [item]), plots: jest.fn(async () => []), traces: jest.fn(async () => []), level: jest.fn(async () => 1),
  reserve: jest.fn(async () => ({ token: 'token', expiresAt: '' })),
  renew: jest.fn(() => new Promise<string>((_resolve, reject) => { rejectRenew = reject; })),
  commit: jest.fn(async () => {}), release: jest.fn(async () => {}),
};
jest.mock('../playApi', () => ({ planetPlayApi: () => mockApi }));
jest.mock('../playCache', () => ({ readPlayCache: async () => null, writePlayCache: async () => {} }));

it('keeps a committed placement when an earlier renewal fails afterwards', async () => {
  jest.useFakeTimers({ advanceTimers: true });
  const realtime = memoryRealtime();
  const hook = await renderHook(() => usePlanetPlay({} as never, realtime, 'space'));
  await act(async () => {});
  await act(async () => { await hook.result.current.take(item); });
  await act(async () => { jest.advanceTimersByTime(30000); });
  expect(mockApi.renew).toHaveBeenCalled();
  await act(async () => { expect(await hook.result.current.commit([0, 1, 0], 45)).toBe(true); });
  await act(async () => { rejectRenew(new Error('RESERVATION_EXPIRED')); });
  expect(hook.result.current.error).toBe('');
  expect(hook.result.current.held).toBeNull();
  await hook.unmount(); jest.useRealTimers();
});
