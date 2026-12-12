import * as SecureStore from 'expo-secure-store';
import type { PlanetTrace, SharedPlanetItem, SharedPlanetPlot } from './playApi';

type Snapshot = { maxLevel: number; items: SharedPlanetItem[]; plots: SharedPlanetPlot[]; traces: PlanetTrace[] };
type Manifest = { generation: string; count: number };
const prefix = (spaceId: string) => `v1.sharedPlanet.${spaceId}`;
const partKey = (spaceId: string, generation: string, index: number) => `${prefix(spaceId)}.${generation}.${index}`;

/** Cache is a read-only, last-confirmed snapshot, never an offline write queue. */
export async function readPlayCache(spaceId: string): Promise<Snapshot | null> {
  try {
    const manifest = JSON.parse(await SecureStore.getItemAsync(`${prefix(spaceId)}.manifest`) ?? 'null') as Manifest | null;
    if (!manifest || !/^[a-z0-9]+$/.test(manifest.generation) || !Number.isInteger(manifest.count) || manifest.count < 1 || manifest.count > 1000) return null;
    const parts = await Promise.all(Array.from({ length: manifest.count }, (_, index) => SecureStore.getItemAsync(partKey(spaceId, manifest.generation, index))));
    if (parts.some((part) => part === null)) return null;
    const snapshot = JSON.parse(parts.join('')) as Snapshot;
    return snapshot && Number.isInteger(snapshot.maxLevel) && snapshot.maxLevel >= 1 && snapshot.maxLevel <= 4 && Array.isArray(snapshot.items) && Array.isArray(snapshot.plots) && Array.isArray(snapshot.traces) ? snapshot : null;
  } catch { return null; }
}
async function persistPlayCache(spaceId: string, snapshot: Snapshot): Promise<void> {
  const text = JSON.stringify(snapshot); const count = Math.ceil(text.length / 1200);
  if (count > 1000) return;
  const generation = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const previous = JSON.parse(await SecureStore.getItemAsync(`${prefix(spaceId)}.manifest`) ?? 'null') as Manifest | null;
  await Promise.all(Array.from({ length: count }, (_, index) => SecureStore.setItemAsync(partKey(spaceId, generation, index), text.slice(index * 1200, (index + 1) * 1200))));
  await SecureStore.setItemAsync(`${prefix(spaceId)}.manifest`, JSON.stringify({ generation, count }));
  if (previous && /^[a-z0-9]+$/.test(previous.generation) && Number.isInteger(previous.count) && previous.count > 0 && previous.count <= 1000) {
    await Promise.all(Array.from({ length: previous.count }, (_, index) => SecureStore.deleteItemAsync(partKey(spaceId, previous.generation, index))));
  }
}

const pendingWrites = new Map<string, Promise<void>>();
export async function writePlayCache(spaceId: string, snapshot: Snapshot): Promise<void> {
  const previous = pendingWrites.get(spaceId) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(() => persistPlayCache(spaceId, snapshot));
  pendingWrites.set(spaceId, next);
  try { await next; } finally { if (pendingWrites.get(spaceId) === next) pendingWrites.delete(spaceId); }
}
