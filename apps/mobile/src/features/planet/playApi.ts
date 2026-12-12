import type { createSupabase } from '../../lib/supabase';
import type { SurfaceVector } from './playContract';

type Client = ReturnType<typeof createSupabase>;
export type SharedPlanetItem = {
  id: string;
  asset_id: string;
  position: SurfaceVector | null;
  yaw: number;
  version: number;
  reserved_by: string | null;
  reserved_until: string | null;
  enabled: boolean;
};
export type SharedPlanetPlot = { id: string; position: SurfaceVector; radius: number };
export type PlanetTrace = { id: number; item_id: string; actor: string | null; action: string; created_at: string };
export type Reservation = { token: string; expiresAt: string };

/** Never optimistically mutate ownership: confirmed rows are the sole source of truth. */
export function planetPlayApi(client: Client, spaceId: string) {
  async function rpc(name: string, params: Record<string, unknown>) {
    const { data, error } = await client.rpc(name, params);
    if (error) throw error;
    return data;
  }
  return {
    async load(): Promise<SharedPlanetItem[]> {
      await rpc('planet_initialize', { target: spaceId });
      const result: SharedPlanetItem[] = []; let after: string | null = null;
      for (;;) {
        let query = client.from('planet_item').select('id,asset_id,position,yaw,version,reserved_by,reserved_until,enabled').eq('space_id', spaceId).order('id').limit(500);
        if (after) query = query.gt('id', after);
        const { data, error } = await query;
        if (error) throw error;
        const page = data as SharedPlanetItem[]; result.push(...page);
        if (page.length < 500) return result;
        after = page[page.length - 1]!.id;
      }
    },
    async plots(): Promise<SharedPlanetPlot[]> {
      const { data, error } = await client.from('planet_surface_plot').select('id,position,radius').eq('space_id', spaceId);
      if (error) throw error;
      return data as SharedPlanetPlot[];
    },
    async level(): Promise<number> {
      const { data, error } = await client.from('planet_progress').select('max_level').eq('space_id', spaceId).maybeSingle();
      if (error) throw error;
      return data?.max_level ?? 1;
    },
    async testLevel(): Promise<void> { await rpc('planet_test_level', { target: spaceId }); },
    async traces(): Promise<PlanetTrace[]> {
      const { data, error } = await client.from('planet_trace').select('id,item_id,actor,action,created_at').eq('space_id', spaceId).order('id', { ascending: false }).limit(10);
      if (error) throw error;
      return data as PlanetTrace[];
    },
    async createTestSample(requestId: string): Promise<string> { return await rpc('planet_test_sample', { target: spaceId, request_id: requestId }) as string; },
    async leaveSeat(): Promise<void> { await rpc('planet_leave_seat', { target: spaceId }); },
    async reserve(item: SharedPlanetItem): Promise<Reservation> {
      return await rpc('planet_reserve', { target: spaceId, item: item.id, expected_version: item.version }) as Reservation;
    },
    async renew(item: SharedPlanetItem, reservation: Reservation): Promise<string> {
      return await rpc('planet_renew', { target: spaceId, item: item.id, token: reservation.token }) as string;
    },
    async commit(item: SharedPlanetItem, reservation: Reservation, position: SurfaceVector | null, yaw: number): Promise<void> {
      await rpc('planet_edit', { target: spaceId, item: item.id, token: reservation.token, expected_version: item.version, new_position: position, new_yaw: yaw });
    },
    async release(item: SharedPlanetItem, reservation: Reservation): Promise<void> {
      await rpc('planet_release', { target: spaceId, item: item.id, token: reservation.token });
    },
    async interact(item: SharedPlanetItem, action: string): Promise<{ action: string; seat: number | null; enabled: boolean | null }> {
      return await rpc('planet_interact', { target: spaceId, item: item.id, requested_action: action }) as { action: string; seat: number | null; enabled: boolean | null };
    },
  };
}
