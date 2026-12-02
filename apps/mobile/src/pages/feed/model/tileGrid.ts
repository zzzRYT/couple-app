/** Hairline between tiles: a photo grid, not cards. */
export const TILE_GAP = 2;
const MIN_TILE = 120;

/** Square tiles that fill `width` edge to edge: three across on phones (125pt on an SE to 146pt on a Pro Max), more on a wider window. */
export function tileGrid(width: number): { columns: number; size: number } {
  const columns = Math.max(3, Math.floor((width + TILE_GAP) / (MIN_TILE + TILE_GAP)));
  return { columns, size: Math.floor((width - TILE_GAP * (columns - 1)) / columns) };
}
