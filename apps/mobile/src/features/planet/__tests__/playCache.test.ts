import * as SecureStore from 'expo-secure-store';
import { readPlayCache, writePlayCache } from '../playCache';

const mockValues = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockValues.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => { mockValues.set(key, value); }),
  deleteItemAsync: jest.fn(async (key: string) => { mockValues.delete(key); }),
}));
beforeEach(() => { mockValues.clear(); jest.clearAllMocks(); });

it('reopens only the last complete confirmed snapshot', async () => {
  const snapshot = { maxLevel: 1, items: [], plots: [], traces: [] };
  await writePlayCache('space', snapshot);
  expect(await readPlayCache('space')).toEqual(snapshot);
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('disk full'));
  await expect(writePlayCache('space', { ...snapshot, traces: [{ id: 1, item_id: 'one', actor: null, action: 'look', created_at: 'now' }] })).rejects.toThrow();
  expect(await readPlayCache('space')).toEqual(snapshot);
});

it('ignores a corrupt manifest rather than rendering unconfirmed data', async () => {
  mockValues.set('v1.sharedPlanet.space.manifest', '{broken');
  expect(await readPlayCache('space')).toBeNull();
});
