import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { createSupabase } from '../../lib/supabase';
import type { RealtimePort } from '../../lib/realtime';
import { planetFarmApi, type Harvest, type Price, type Wallet } from './farmApi';
import type { FarmPlot } from './farmRules';
import type { SurfaceVector } from './playContract';

const errorKeys: Record<string, string> = {
  OVERLAP: 'planet.farm.overlap', PLOT_CAPACITY: 'planet.farm.full', WATER_COOLDOWN: 'planet.farm.waterWait', NOTHING_TO_WATER: 'planet.farm.nothingToWater',
  NOT_READY: 'planet.farm.notReady', PLOT_BUSY: 'planet.farm.busy', INSUFFICIENT: 'planet.shop.short', ALREADY_OWNED: 'planet.shop.owned',
};

/** Shared farm state for both partners: a `planet` broadcast only triggers a refetch of the confirmed rows. */
export function usePlanetFarm(client: ReturnType<typeof createSupabase>, realtime: RealtimePort, spaceId: string) {
  const api = useMemo(() => planetFarmApi(client, spaceId), [client, spaceId]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [plots, setPlots] = useState<Array<FarmPlot & { position: SurfaceVector }>>([]);
  const [prices, setPrices] = useState<Record<string, Price>>({});
  const [outfits, setOutfits] = useState<string[]>([]);
  const [worn, setWorn] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const state = await api.load();
      if (request !== sequence.current) return;
      setWallet(state.wallet); setPlots(state.plots); setPrices(Object.fromEntries(state.prices.map((price) => [price.item, price])));
      setOutfits(state.outfits); setWorn(state.worn);
    } catch { /* The play hook reports offline; farm controls stay disabled without a wallet. */ }
  }, [api]);
  useEffect(() => {
    void refresh();
    const unsubscribe = realtime.subscribe(spaceId, (event) => { if (event.event === 'planet') void refresh(); }, (status) => { if (status === 'SUBSCRIBED') void refresh(); });
    return () => { sequence.current += 1; unsubscribe(); };
  }, [realtime, refresh, spaceId]);
  async function run<T>(write: () => Promise<T>): Promise<T | null> {
    try { const result = await write(); setError(''); await refresh(); return result; }
    catch (cause) {
      const message = typeof cause === 'object' && cause && 'message' in cause ? String(cause.message) : '';
      setError(Object.entries(errorKeys).find(([code]) => message.includes(code))?.[1] ?? 'planet.playConflict');
      await refresh(); return null;
    }
  }
  return {
    wallet, plots, prices, outfits, worn, error, refresh, clearError: () => setError(''),
    till: (position: SurfaceVector, yaw: number) => run(() => api.till(position, yaw)),
    plant: (plot: string) => run(() => api.plant(plot).then(() => true)),
    water: () => run(() => api.water()),
    harvest: (plot: string): Promise<Harvest | null> => run(() => api.harvest(plot)),
    clear: (plot: string) => run(() => api.clear(plot).then(() => true)),
    buy: (asset: string, requestId: string) => run(() => api.buy(asset, requestId)),
    buyOutfit: (outfit: string, requestId: string) => run(() => api.buyOutfit(outfit, requestId).then(() => true)),
    wear: (outfit: string) => run(() => api.wear(outfit).then(() => true)),
    exchange: (requestId: string) => run(() => api.exchange(requestId).then(() => true)),
    testStar: () => run(() => api.testStar().then(() => true)),
  };
}
export type PlanetFarm = ReturnType<typeof usePlanetFarm>;
