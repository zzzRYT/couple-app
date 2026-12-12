import { act, renderHook } from '@testing-library/react-native';
import { usePlanetPresence } from '../usePlanetPresence';
import type { PartnerPresence } from '../playContract';

type Receiver = { key: string; sync?: () => void; status?: (value: string) => void };
function presenceBus() {
  const receivers = new Set<Receiver>(); const values = new Map<string, PartnerPresence>();
  const sync = () => { for (const receiver of receivers) receiver.sync?.(); };
  return {
    client() {
      return {
        channel(_topic: string, options: { config: { presence: { key: string } } }) {
          const receiver: Receiver = { key: options.config.presence.key };
          return {
            receiver,
            on(_type: string, _event: unknown, callback: () => void) { receiver.sync = callback; return this; },
            subscribe(callback: (status: string) => void) { receiver.status = callback; receivers.add(receiver); callback('SUBSCRIBED'); return this; },
            presenceState() { return Object.fromEntries([...values].map(([key, value]) => [key, [value]])); },
            async track(value: PartnerPresence) { values.set(receiver.key, value); sync(); },
          };
        },
        async removeChannel(channel: { receiver: Receiver }) { receivers.delete(channel.receiver); values.delete(channel.receiver.key); sync(); },
      };
    },
  };
}

it('shares two positions and removes the partner on disconnect', async () => {
  jest.useFakeTimers();
  const bus = presenceBus(); const first = bus.client(); const second = bus.client();
  const initial = { position: [0, 1, 0] as const, facing: 0, orientation: [0, 0, 0, 1] as const, action: 'idle' as const, carriedItemId: null };
  const a = await renderHook(() => usePlanetPresence(first as never, 'space', 'one', initial));
  const b = await renderHook(() => usePlanetPresence(second as never, 'space', 'two', { ...initial, position: [1, 0, 0], action: 'walk' }));
  await act(() => { jest.advanceTimersByTime(150); });
  expect(a.result.current[0]).toMatchObject({ userId: 'two', position: [1, 0, 0], action: 'walk' });
  expect(b.result.current[0]).toMatchObject({ userId: 'one', position: [0, 1, 0] });
  await b.unmount();
  expect(a.result.current).toEqual([]);
  await a.unmount(); jest.useRealTimers();
});
