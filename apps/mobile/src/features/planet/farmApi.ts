import type { createSupabase } from '../../lib/supabase';
import type { FarmPlot } from './farmRules';
import type { SurfaceVector } from './playContract';

type Client = ReturnType<typeof createSupabase>;
export type Wallet = { potatoes: number; star_pieces: number; water_ready_at: string | null; onboarding_left: number };
export type Price = { item: string; kind: 'object' | 'outfit'; potatoes: number };
export type Harvest = { potatoes: number; bumper: boolean };

/** Balances and timers are read back from the server after every write; nothing is applied optimistically. */
export function planetFarmApi(client: Client, spaceId: string) {
  async function rpc(name: string, params: Record<string, unknown>) {
    const { data, error } = await client.rpc(name, { target: spaceId, ...params });
    if (error) throw error;
    return data;
  }
  async function rows<T>(table: string, columns: string, scoped = true): Promise<T[]> {
    const query = client.from(table).select(columns);
    const { data, error } = await (scoped ? query.eq('space_id', spaceId) : query);
    if (error) throw error;
    return data as T[];
  }
  return {
    async load() {
      const [wallets, plots, prices, outfits, worn] = await Promise.all([
        rows<Wallet>('planet_wallet', 'potatoes,star_pieces,water_ready_at,onboarding_left'),
        rows<FarmPlot & { planet_surface_plot: { position: SurfaceVector } | null }>('planet_farm_plot', 'id,yaw,planted_at,ready_at,watered,onboarding,planet_surface_plot(position)'),
        rows<Price>('planet_price', 'item,kind,potatoes', false),
        rows<{ outfit: string }>('planet_outfit', 'outfit'),
        rows<{ user_id: string; outfit: string }>('planet_outfit_worn', 'user_id,outfit'),
      ]);
      // A plot's footprint row carries its position; both are written in one transaction.
      return { wallet: wallets[0] ?? null, plots: plots.flatMap(({ planet_surface_plot: surface, ...plot }) => surface ? [{ ...plot, position: surface.position }] : []), prices, outfits: outfits.map((row) => row.outfit), worn: Object.fromEntries(worn.map((row) => [row.user_id, row.outfit])) as Record<string, string> };
    },
    async till(position: SurfaceVector, yaw: number): Promise<string> { return await rpc('planet_farm_till', { new_position: position, new_yaw: yaw }) as string; },
    async plant(plot: string): Promise<void> { await rpc('planet_farm_plant', { plot }); },
    async water(): Promise<number> { return await rpc('planet_farm_water', {}) as number; },
    async harvest(plot: string): Promise<Harvest> { return await rpc('planet_farm_harvest', { plot }) as Harvest; },
    async clear(plot: string): Promise<void> { await rpc('planet_farm_clear', { plot }); },
    async buy(asset: string, requestId: string): Promise<string> { return await rpc('planet_shop_buy', { asset, request_id: requestId }) as string; },
    async buyOutfit(outfit: string, requestId: string): Promise<void> { await rpc('planet_outfit_buy', { outfit, request_id: requestId }); },
    async wear(outfit: string): Promise<void> { await rpc('planet_outfit_wear', { outfit }); },
    async exchange(requestId: string): Promise<void> { await rpc('planet_star_exchange', { pieces: 1, request_id: requestId }); },
    async testStar(): Promise<void> { await rpc('planet_test_star', {}); },
  };
}
