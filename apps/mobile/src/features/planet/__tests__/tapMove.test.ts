import type { Object3D } from 'three';
import { headingTo, pickTarget } from '../tapMove';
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

describe('a tap ray', () => {
  type Vec = [number, number, number];
  const node = (userData: Record<string, unknown>, parent: Object3D | null = null) => ({ userData, parent }) as unknown as Object3D;
  const pick = (...hits: { object: Object3D; point: Vec }[]) => pickTarget(hits, (point) => point);
  const ground = { object: node({ ground: true }), point: [0, 0, 1] as Vec };

  it('stops at the ground instead of picking an object hidden behind it', () => {
    // The review's counterexample: from z=6 the centre ray meets the ground at distance 5, then a box behind the planet at distance 7.
    expect(pick(ground, { object: node({}, node({ itemId: 'behind' })), point: [0, 0, -1] })).toEqual({ position: [0, 0, 1] });
  });

  it('picks an item, plot or Aroomi in front of the ground and passes through untagged meshes', () => {
    expect(pick({ object: node({}, node({ itemId: 'front' })), point: [0, 0, 1.2] }, ground)).toEqual({ itemId: 'front' });
    expect(pick({ object: node({ plotId: 'plot' }), point: [0, 0, 1.2] }, ground)).toEqual({ plotId: 'plot' });
    expect(pick({ object: node({}, node({ arumi: 'me' })), point: [0, 0, 1.2] }, ground)).toEqual({ arumi: 'me' });
    expect(pick({ object: node({}), point: [0, 0, 1.5] }, { object: ground.object, point: [0, 0, 1.3] })).toEqual({ position: [0, 0, 1] });
  });

  it('misses beside the planet', () => {
    expect(pick()).toBeNull();
  });
});
