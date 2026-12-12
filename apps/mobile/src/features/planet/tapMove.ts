import type { SurfaceVector } from './playContract';
import type { Walker } from './walk';

type Vec3 = readonly [number, number, number];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The screen angle `walk` takes to head from the walker towards a surface point, and the arc left between them in radians. */
export function headingTo(walker: Walker, target: SurfaceVector): { direction: number; arc: number } {
  // The walker's frame turns the planet so the walker stands at +Y; a step in screen angle d raises points along (sin d, -cos d).
  const [x, y, z, w] = walker.frame; const axis: Vec3 = [x, y, z]; const length = Math.hypot(...target);
  const twice = cross(axis, target).map((value) => 2 * value) as unknown as Vec3; const turned = cross(axis, twice);
  const local = target.map((value, i) => (value + w * twice[i]! + turned[i]!) / length);
  return { direction: Math.atan2(local[0]!, -local[2]!), arc: Math.acos(Math.max(-1, Math.min(1, local[1]!))) };
}

/** Where a ray in planet space first meets a sphere of the given radius, as a unit surface vector, or null when it misses. */
export function sphereHit(origin: Vec3, direction: Vec3, radius: number): SurfaceVector | null {
  const size = Math.hypot(...direction); const ray = direction.map((value) => value / size) as unknown as Vec3;
  const along = dot(origin, ray); const gap = along * along - (dot(origin, origin) - radius * radius);
  if (gap < 0) return null;
  const distance = -along - Math.sqrt(gap);
  if (distance < 0) return null;
  const point = origin.map((value, i) => value + ray[i]! * distance); const norm = Math.hypot(...point);
  return [point[0]! / norm, point[1]! / norm, point[2]! / norm];
}
