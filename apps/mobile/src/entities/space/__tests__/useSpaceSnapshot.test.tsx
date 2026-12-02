import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { useSpaceSnapshot } from '../model/useSpaceSnapshot';
import { memoryRealtime } from '../../../shared/api/realtime';
import { snapshotFixture } from '../../../../test/fixtures';

function fakeServer() {
  let memberCount = 1;
  const realtime = memoryRealtime();
  const clientFor = () => ({
    mySpace: jest.fn(async () => ({ active: { spaceId: 'space-1' }, ended: null })),
    snapshot: jest.fn(async () => snapshotFixture({ memberCount })),
  });
  return { realtime, clientFor, accept() { memberCount = 2; realtime.emit('space-1', { event: 'member', payload: { memberCount: 2 } }); } };
}

it('updates the inviter after the partner accepts on another device', async () => {
  const server = fakeServer();
  const client = server.clientFor();
  const inviter = await renderHook(() => useSpaceSnapshot({ client, realtime: server.realtime, userId: 'me' }));
  await waitFor(() => expect(inviter.result.current.state.snapshot?.space.memberCount).toBe(1));
  expect(inviter.result.current.entry).toBe('active');
  await act(async () => { server.accept(); });
  await waitFor(() => expect(inviter.result.current.state.snapshot?.space.memberCount).toBe(2));
});

it('routes to the ended notice or to space creation when there is no active space', async () => {
  const realtime = memoryRealtime();
  const ended = await renderHook(() => useSpaceSnapshot({ client: { mySpace: async () => ({ active: null, ended: { kind: 'ended', by: 'partner', at: '2026-10-27T00:00:00Z' } }), snapshot: jest.fn() }, realtime, userId: 'me' }));
  await waitFor(() => expect(ended.result.current.entry).toBe('ended'));
  const none = await renderHook(() => useSpaceSnapshot({ client: { mySpace: async () => ({ active: null, ended: null }), snapshot: jest.fn() }, realtime, userId: 'me' }));
  await waitFor(() => expect(none.result.current.entry).toBe('none'));
});

it('refetches on foreground and keeps the last snapshot read-only when offline', async () => {
  const listeners: ((state: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => { listeners.push(listener as (state: string) => void); return { remove: jest.fn() }; });
  const snapshot = jest.fn().mockResolvedValueOnce(snapshotFixture()).mockRejectedValueOnce(new TypeError('Network request failed'));
  const client = { mySpace: async () => ({ active: { spaceId: 'space-1' }, ended: null }), snapshot };
  const realtime = memoryRealtime();
  const hook = await renderHook(() => useSpaceSnapshot({ client, realtime, userId: 'me' }));
  await waitFor(() => expect(hook.result.current.state.status).toBe('ready'));
  await act(async () => { for (const listener of listeners) listener('active'); });
  await waitFor(() => expect(hook.result.current.state.offline).toBe(true));
  expect(snapshot).toHaveBeenCalledTimes(2);
  expect(hook.result.current.state.snapshot?.space.spaceId).toBe('space-1');
});

it('catches up once when the shared channel rejoins and ignores older snapshots', async () => {
  const realtime = memoryRealtime();
  const snapshot = jest.fn().mockResolvedValueOnce({ ...snapshotFixture(), versionNumber: 4 }).mockResolvedValueOnce({ ...snapshotFixture(), versionNumber: 3 });
  const hook = await renderHook(() => useSpaceSnapshot({ client: { mySpace: async () => ({ active: { spaceId: 'space-1' }, ended: null }), snapshot }, realtime, userId: 'me' }));
  await waitFor(() => expect(hook.result.current.state.snapshot?.versionNumber).toBe(4));
  // The first join is covered by the open fetch; only a rejoin after a dropped channel asks again.
  await act(async () => { realtime.status('space-1', 'SUBSCRIBED'); });
  expect(snapshot).toHaveBeenCalledTimes(1);
  await act(async () => { realtime.status('space-1', 'CLOSED'); realtime.status('space-1', 'SUBSCRIBED'); });
  await waitFor(() => expect(snapshot).toHaveBeenCalledTimes(2));
  expect(hook.result.current.state.snapshot?.versionNumber).toBe(4);
});

it('reset drops the cached snapshot and entry so another account starts clean', async () => {
  const server = fakeServer();
  const hook = await renderHook(() => useSpaceSnapshot({ client: server.clientFor(), realtime: server.realtime, userId: 'me' }));
  await waitFor(() => expect(hook.result.current.state.snapshot).not.toBeNull());
  await act(async () => { hook.result.current.reset(); });
  expect(hook.result.current.entry).toBe('loading');
  expect(hook.result.current.spaceId).toBeNull();
  expect(hook.result.current.state.snapshot).toBeNull();
});

it('keeps an expired lease visible from the realtime hint so the partner can continue it', async () => {
  const realtime = memoryRealtime();
  const session = { sessionId: 's1', ownerUserId: 'u2', expiresAt: '2026-10-27T03:03:00Z', status: 'occupied' as const, idleSeconds: 180, warnSeconds: 30 };
  const snapshot = jest.fn().mockResolvedValue({ ...snapshotFixture(), promptSession: session });
  const hook = await renderHook(() => useSpaceSnapshot({ client: { mySpace: async () => ({ active: { spaceId: 'space-1' }, ended: null }), snapshot }, realtime, userId: 'me' }));
  await waitFor(() => expect(hook.result.current.state.snapshot?.promptSession?.status).toBe('occupied'));
  snapshot.mockResolvedValue({ ...snapshotFixture(), promptSession: { ...session, status: 'expired' } });
  await act(async () => { realtime.emit('space-1', { event: 'session', payload: { sessionId: 's1', status: 'expired', ownerUserId: 'u2', expiresAt: '2026-10-27T03:03:00Z' } }); });
  expect(hook.result.current.state.snapshot?.promptSession).toMatchObject({ sessionId: 's1', status: 'expired', ownerUserId: 'u2', idleSeconds: 180 });
  await act(async () => { realtime.emit('space-1', { event: 'session', payload: { sessionId: 's1', status: 'released' } }); });
  expect(hook.result.current.state.snapshot?.promptSession).toBeNull();
});

it('a signed-out start asks for no space, so signing in opens it without the load error first', async () => {
  let signedIn = false;
  const mySpace = jest.fn(async () => { if (!signedIn) throw new Error('not signed in'); return { active: { spaceId: 'space-1' }, ended: null }; });
  const realtime = memoryRealtime();
  const hook = await renderHook(({ userId }: { userId: string | null }) => useSpaceSnapshot({ client: { mySpace, snapshot: async () => snapshotFixture() }, realtime, userId }), { initialProps: { userId: null } });
  await act(async () => {});
  expect(hook.result.current.entry).toBe('loading');
  signedIn = true;
  await hook.rerender({ userId: 'me' });
  expect(hook.result.current.entry).not.toBe('error');
  await waitFor(() => expect(hook.result.current.entry).toBe('active'));
});
