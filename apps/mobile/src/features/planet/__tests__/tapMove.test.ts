import { headingTo, sphereHit } from '../tapMove';
import { initialWalker, walk, walkerCoordinates } from '../walk';

const point = (latitude: number, longitude: number) => {
  const lat = latitude * Math.PI / 180; const lon = longitude * Math.PI / 180;
  return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)] as const;
};

it('heads away from the camera for a spot behind the pole and to screen right for +x', () => {
  expect(headingTo(initialWalker, [0, Math.cos(0.3), -Math.sin(0.3)])).toEqual({ direction: expect.closeTo(0), arc: expect.closeTo(0.3) });
  expect(headingTo(initialWalker, [Math.sin(0.3), Math.cos(0.3), 0]).direction).toBeCloseTo(Math.PI / 2);
});

it('walks onto a tapped spot anywhere on the planet by following the heading', () => {
  for (const [latitude, longitude] of [[40, 30], [-20, 150], [70, -100]] as const) {
    const target = point(latitude, longitude); let walker = initialWalker;
    for (let step = 0; step < 400 && headingTo(walker, target).arc > 0.01; step += 1) {
      const { direction, arc } = headingTo(walker, target);
      walker = walk(walker, direction, Math.min(0.1, arc), 1, []);
    }
    const reached = walkerCoordinates(walker);
    expect(headingTo(walker, target).arc).toBeLessThan(0.02);
    expect(reached.latitude).toBeCloseTo(latitude, 0);
  }
});

it('finds where a camera ray meets the planet and misses beside it', () => {
  expect(sphereHit([0, 0, 5], [0, 0, -1], 1.3)).toEqual([0, 0, 1]);
  expect(sphereHit([0, 0, 5], [1, 0, 0], 1.3)).toBeNull();
});
