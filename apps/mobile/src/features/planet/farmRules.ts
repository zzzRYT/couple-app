// Display math for the potato farm. The server (20261213000100_planet_farm.sql) owns timers, harvest rolls and balances.
export const PLOT_RADIUS = 0.62;
export const WATER_COOLDOWN_MS = 2 * 60 * 60 * 1000;
export const STAR_POTATOES = 30;
// The default scarf and "none" are free; the others are sold in planet_price.
export const outfitIds = ['scarf', 'none', 'pajama', 'prince'] as const;
const plotCapacities = [4, 6, 8, 10] as const;

export type FarmPlot = { id: string; yaw: number; planted_at: string | null; ready_at: string | null; watered: boolean; onboarding: boolean };
export type PlotStage = 'tilled' | 'seeded' | 'sprout' | 'growing' | 'ready';

export function plotCapacity(level: number): number {
  return plotCapacities[Math.min(plotCapacities.length, Math.max(1, Math.trunc(level))) - 1]!;
}

/** Growth thresholds from the farm design: under 12% seeded, under 45% sprout, then growing until ripe. */
export function plotStage(plot: FarmPlot, now: number): PlotStage {
  if (!plot.planted_at || !plot.ready_at) return 'tilled';
  const start = Date.parse(plot.planted_at); const end = Date.parse(plot.ready_at);
  if (now >= end) return 'ready';
  const grown = (now - start) / Math.max(1, end - start);
  return grown < 0.12 ? 'seeded' : grown < 0.45 ? 'sprout' : 'growing';
}

export function plotLeftMs(plot: FarmPlot, now: number): number {
  return plot.ready_at ? Math.max(0, Date.parse(plot.ready_at) - now) : 0;
}

export function waterLeftMs(waterReadyAt: string | null, now: number): number {
  return waterReadyAt ? Math.max(0, Date.parse(waterReadyAt) - now) : 0;
}

/** Whole hours and minutes, rounding up so a few seconds left still reads as one minute. */
export function hoursMinutes(ms: number): { h: number; m: number } {
  const minutes = Math.ceil(ms / 60000);
  return { h: Math.floor(minutes / 60), m: minutes % 60 };
}

export type PurchaseState = 'owned' | 'free' | 'short' | 'buy';
/** An item without a price is a free starter; owned items are never sold twice. */
export function purchaseState(price: number | undefined, potatoes: number, owned: boolean): PurchaseState {
  if (owned) return 'owned';
  if (price === undefined) return 'free';
  return potatoes >= price ? 'buy' : 'short';
}
