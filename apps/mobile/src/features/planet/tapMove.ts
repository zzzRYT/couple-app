import type { Object3D } from 'three';
import type { SurfaceVector } from './playContract';
import type { Walker } from './walk';

type Vec3 = readonly [number, number, number];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The screen angle `walk` takes to head from the walker towards a surface point, and the arc left between them in radians. */
export function headingTo(walker: Walker, target: SurfaceVector): { direction: number; arc: number } {
  // The walker's frame turns the planet so the walker stands at +Y; a step in screen angle d raises points along (sin d, -cos d).
  const [x, y, z, w] = walker.frame; const axis: Vec3 = [x, y, z]; const length = Math.hypot(...target);
  const twice = cross(axis, target).map((value) => 2 * value) as unknown as Vec3; const turned = cross(axis, twice);
  const local = target.map((value, i) => (value + w * twice[i]! + turned[i]!) / length);
  return { direction: Math.atan2(local[0]!, -local[2]!), arc: Math.acos(Math.max(-1, Math.min(1, local[1]!))) };
}

export type TapTarget = { itemId: string } | { plotId: string } | { arumi: string } | { position: SurfaceVector };

/**
 * The tapped target from hits ordered nearest first: a placed item, farm plot or Aroomi in front of the ground, otherwise the visible ground point.
 * The first terrain hit hides everything behind it; anything else (previews) lets the tap fall through.
 */
export function pickTarget<P>(hits: ReadonlyArray<{ object: Object3D; point: P }>, toPlanet: (point: P) => Vec3): TapTarget | null {
  for (const hit of hits) {
    for (let node: Object3D | null = hit.object; node; node = node.parent) {
      if (typeof node.userData.itemId === 'string') return { itemId: node.userData.itemId };
      if (typeof node.userData.plotId === 'string') return { plotId: node.userData.plotId };
      if (typeof node.userData.arumi === 'string') return { arumi: node.userData.arumi };
    }
    if (hit.object.userData.ground) {
      const [x, y, z] = toPlanet(hit.point); const length = Math.hypot(x, y, z);
      return { position: [x / length, y / length, z / length] };
    }
  }
  return null;
}
