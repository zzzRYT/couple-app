import { interpolateSurface, reducePresence, surfaceDistance, validateItemEdit, validateSurfacePlacement, type PlanetItem, type SurfaceFootprint } from '../playContract';

const north: SurfaceFootprint = { id: 'a', position: [0, 1, 0], radius: 0.4 };
const east: SurfaceFootprint = { id: 'b', position: [1, 0, 0], radius: 0.4 };
const item: PlanetItem = { id: 'a', assetId: 'bench', version: 3, position: north.position, yaw: 0, radius: 0.4, reservation: { userId: 'one', expiresAt: 100 } };

it('uses great-circle distance including at the poles and opposite side', () => {
  expect(surfaceDistance(north.position, east.position, 3.2)).toBeCloseTo(Math.PI * 1.6);
  expect(surfaceDistance(north.position, [0, -1, 0], 3.2)).toBeCloseTo(Math.PI * 3.2);
});

it('shares spacing with plots and checks capacity without blocking a move', () => {
  expect(validateSurfacePlacement(east, [north], 1, 4, 3.2)).toBe('ok');
  expect(validateSurfacePlacement({ ...east, position: [0, 1, 0] }, [north], 1, 4, 3.2)).toBe('overlap');
  expect(validateSurfacePlacement(east, [north], 4, 4, 3.2)).toBe('capacity');
  expect(validateSurfacePlacement(north, [north], 4, 4, 3.2, true)).toBe('ok');
  expect(validateSurfacePlacement({ ...east, position: [0, 2, 0] }, [], 0, 4, 3.2)).toBe('invalid');
});

it('rejects stale versions, another editor and expired reservations', () => {
  expect(validateItemEdit(item, 'one', 3, 99)).toBe('ok');
  expect(validateItemEdit(item, 'one', 2, 99)).toBe('version-conflict');
  expect(validateItemEdit(item, 'two', 3, 99)).toBe('in-use');
  expect(validateItemEdit(item, 'one', 3, 100)).toBe('reservation-expired');
});

it('ignores stale updates and clears disconnected or expired presence', () => {
  const value = { userId: 'two', position: north.position, facing: 0, orientation: [0, 0, 0, 1] as const, action: 'walk' as const, carriedItemId: null, updatedAt: 10 };
  const first = reducePresence({}, { type: 'update', value });
  expect(reducePresence(first, { type: 'update', value: { ...value, updatedAt: 9 } })).toBe(first);
  expect(reducePresence(first, { type: 'leave', userId: 'two' })).toEqual({});
  expect(reducePresence(first, { type: 'expire', before: 11 })).toEqual({});
});


it('interpolates partner motion on the sphere even at opposite poles', () => {
  const halfway = interpolateSurface(north.position, [0, -1, 0], 0.5);
  expect(Math.hypot(...halfway)).toBeCloseTo(1);
  expect(halfway[1]).toBeCloseTo(0);
  interpolateSurface(north.position, east.position, 1).forEach((value, index) => expect(value).toBeCloseTo(east.position[index]!));
});
