import { useMemo, type ReactNode } from 'react';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { surfacePosition } from './model';

export function SurfaceAnchor({ latitude, longitude, heading = 0, surfaceScale = 1, children }: { latitude: number; longitude: number; heading?: number; surfaceScale?: number; children: ReactNode }) {
  const { position, orientation } = useMemo(() => {
    const lat = Math.max(-89.999, Math.min(89.999, latitude));
    const point = (a: number, b: number) => new Vector3(...surfacePosition(a, b));
    const northSlope = point(lat + 0.001, longitude).sub(point(lat - 0.001, longitude));
    const eastSlope = point(lat, longitude + 0.001).sub(point(lat, longitude - 0.001));
    const normal = eastSlope.cross(northSlope).normalize();
    // Yaw zero faces projected geographic north; poles use the X axis consistently.
    let north = Math.abs(latitude) >= 89.9999 ? new Vector3(1, 0, 0).addScaledVector(normal, -normal.x) : new Vector3(0, 1, 0).addScaledVector(normal, -normal.y);
    if (north.lengthSq() < 1e-8) north = new Vector3(1, 0, 0).addScaledVector(normal, -normal.x);
    north.normalize();
    const right = normal.clone().cross(north).normalize();
    return { position: surfacePosition(latitude, longitude), orientation: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, normal, north)) };
  }, [latitude, longitude]);
  return <group position={position.map((value) => value * surfaceScale) as [number, number, number]} quaternion={orientation}><group rotation={[0, heading * Math.PI / 180, 0]}>{children}</group></group>;
}
