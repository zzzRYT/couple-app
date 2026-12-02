import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useSpaceSnapshot } from '../model/useSpaceSnapshot';
import { memoryRealtime } from '../../../shared/api/realtime';
import type { MySpace, Snapshot } from '../../../shared/api/client';
import { snapshotFixture, ME } from '../../../../test/fixtures';
import { readV0Cache } from '../model/v0Cache';
jest.mock('../model/v0Cache', () => ({
  readV0Cache: jest.fn(), writeV0Cache: jest.fn().mockResolvedValue(undefined),
  cachedSnapshot: (cache: { snapshotV0Part: unknown }) => cache.snapshotV0Part,
}));

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const inSpace = (spaceId: string): Snapshot => { const snapshot = snapshotFixture(); return { ...snapshot, space: { ...snapshot.space, spaceId }, serverTime: '2026-12-01T00:00:00Z' }; };
const saved = (spaceId = 'space-1') => ({ savedAt: '2026-11-30T00:00:00Z', spaceId, snapshotV0Part: { ...inSpace(spaceId), serverTime: '2026-11-30T00:00:00Z' } });
function open(cache: ReturnType<typeof saved> | null) {
  (readV0Cache as jest.Mock).mockResolvedValue(cache);
  const mine = deferred<MySpace>();
  const snapshots: Record<string, ReturnType<typeof deferred<Snapshot>>> = {};
  const client = { mySpace: jest.fn(() => mine.promise), snapshot: jest.fn((spaceId: string) => (snapshots[spaceId] ??= deferred<Snapshot>()).promise) };
  const realtime = memoryRealtime();
  return { client, realtime, mine, snapshots, start: () => renderHook(() => useSpaceSnapshot({ client, realtime, userId: ME })) };
}

describe('cache-first open', () => {
  it('opens the saved space before the server answers, then takes the server snapshot', async () => {
    const app = open(saved());
    const hook = await app.start();
    await waitFor(() => expect(hook.result.current.entry).toBe('active'));
    expect(hook.result.current.state).toMatchObject({ status: 'ready', cached: true, offline: false });
    // The lookup and the snapshot go out together instead of one after the other.
    expect(app.client.snapshot).toHaveBeenCalledWith('space-1');
    await act(async () => { app.mine.resolve({ active: { spaceId: 'space-1' }, ended: null }); app.snapshots['space-1']!.resolve(inSpace('space-1')); });
    await waitFor(() => expect(hook.result.current.state.cached).toBe(false));
    expect(hook.result.current.state.lastSyncedAt).toBe('2026-12-01T00:00:00Z');
    expect(app.client.snapshot).toHaveBeenCalledTimes(1);
  });

  it('without a saved snapshot it waits for the server as before', async () => {
    const app = open(null);
    const hook = await app.start();
    await act(async () => {});
    expect(hook.result.current.entry).toBe('loading');
    expect(app.client.snapshot).not.toHaveBeenCalled();
    await act(async () => { app.mine.resolve({ active: { spaceId: 'space-1' }, ended: null }); });
    await waitFor(() => expect(app.client.snapshot).toHaveBeenCalledWith('space-1'));
  });

  it('drops the saved space when the server names another one, and never shows its snapshot under the new id', async () => {
    const app = open(saved('space-old'));
    const hook = await app.start();
    await waitFor(() => expect(hook.result.current.spaceId).toBe('space-old'));
    await act(async () => { app.mine.resolve({ active: { spaceId: 'space-2' }, ended: null }); });
    expect(hook.result.current.spaceId).toBe('space-2');
    expect(hook.result.current.state.snapshot).toBeNull();
    // The old space's answer arriving late is ignored.
    await act(async () => { app.snapshots['space-old']!.resolve({ ...inSpace('space-old'), serverTime: '2026-12-02T00:00:00Z' }); });
    expect(hook.result.current.state.snapshot).toBeNull();
    await act(async () => { app.snapshots['space-2']!.resolve(inSpace('space-2')); });
    await waitFor(() => expect(hook.result.current.state.snapshot?.space.spaceId).toBe('space-2'));
  });

  it('turns to the ended notice when the saved space has ended meanwhile', async () => {
    const app = open(saved());
    const hook = await app.start();
    await waitFor(() => expect(hook.result.current.entry).toBe('active'));
    await act(async () => { app.mine.resolve({ active: null, ended: { kind: 'ended', by: 'partner', at: '2026-11-30T12:00:00Z' } }); });
    expect(hook.result.current.entry).toBe('ended');
    expect(hook.result.current.spaceId).toBeNull();
    expect(hook.result.current.state.snapshot).toBeNull();
  });

  it('offline, the saved space stays open and the offline state shows, as a saved snapshot not yet confirmed', async () => {
    const app = open(saved());
    const hook = await app.start();
    await waitFor(() => expect(hook.result.current.entry).toBe('active'));
    await act(async () => { app.mine.reject(new TypeError('Network request failed')); });
    expect(hook.result.current.entry).toBe('active');
    expect(hook.result.current.state).toMatchObject({ offline: true, cached: true });
  });
});

describe('one request per reason', () => {
  it('asks for the space once however many callers ask while it runs', async () => {
    const app = open(null);
    const hook = await app.start();
    await act(async () => { void hook.result.current.reload(); void hook.result.current.reload(); });
    expect(app.client.mySpace).toHaveBeenCalledTimes(1);
    await act(async () => { app.mine.resolve({ active: { spaceId: 'space-1' }, ended: null }); });
    await act(async () => { void hook.result.current.reload(); });
    expect(app.client.mySpace).toHaveBeenCalledTimes(2);
  });

  it('a refresh joins the snapshot request already running, but a Realtime hint asks again', async () => {
    const app = open(saved());
    const hook = await app.start();
    await waitFor(() => expect(app.client.snapshot).toHaveBeenCalledTimes(1));
    await act(async () => { void hook.result.current.refresh(); });
    expect(app.client.snapshot).toHaveBeenCalledTimes(1);
    await act(async () => { app.realtime.emit('space-1', { event: 'event', payload: {} }); });
    expect(app.client.snapshot).toHaveBeenCalledTimes(2);
  });
});
