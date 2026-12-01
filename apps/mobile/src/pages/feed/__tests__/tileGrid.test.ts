import { TILE_GAP, tileGrid } from '../model/tileGrid';

it.each([[375, 3, 123], [402, 3, 132], [440, 3, 145], [768, 6, 126]])('fills a %ipt window with %i columns of %ipt tiles', (width, columns, size) => {
  expect(tileGrid(width)).toEqual({ columns, size });
  expect(columns * size + TILE_GAP * (columns - 1)).toBeLessThanOrEqual(width);
  expect(width - (columns * size + TILE_GAP * (columns - 1))).toBeLessThan(columns);
});
