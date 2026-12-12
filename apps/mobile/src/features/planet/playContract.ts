/** The shared surface uses unit vectors; distances and footprints use planet world units. */
export type SurfaceVector = readonly [number, number, number];
export type SurfaceFootprint = { id: string; position: SurfaceVector; radius: number };
export type PlanetItem = {
  id: string;
  assetId: string;
  version: number;
  position: SurfaceVector | null;
  yaw: number;
  radius: number;
  reservation: { userId: string; expiresAt: number } | null;
};
export type PlacementResult = 'ok' | 'invalid' | 'capacity' | 'overlap';
export const SURFACE_CLEARANCE = 0.12;

export function surfaceDistance(a: SurfaceVector, b: SurfaceVector, planetRadius: number): number {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.acos(Math.max(-1, Math.min(1, dot))) * planetRadius;
}

export function isSurfaceVector(value: SurfaceVector): boolean {
  return value.length === 3 && value.every(Number.isFinite) && Math.abs(Math.hypot(...value) - 1) < 0.0001;
}

/** Pass both object and plot footprints. Moving an existing item does not consume a new slot. */
export function validateSurfacePlacement(candidate: SurfaceFootprint, occupied: readonly SurfaceFootprint[], placedObjectCount: number, capacity: number, planetRadius: number, alreadyPlaced = false): PlacementResult {
  if (!candidate.id || !isSurfaceVector(candidate.position) || !Number.isFinite(candidate.radius) || candidate.radius <= 0 || !Number.isFinite(planetRadius) || planetRadius <= 0 || !Number.isInteger(capacity) || capacity < 0 || !Number.isInteger(placedObjectCount) || placedObjectCount < 0 || occupied.some((other) => !other.id || !isSurfaceVector(other.position) || !Number.isFinite(other.radius) || other.radius <= 0)) return 'invalid';
  if (!alreadyPlaced && placedObjectCount >= capacity) return 'capacity';
  if (occupied.some((other) => other.id !== candidate.id && surfaceDistance(candidate.position, other.position, planetRadius) < candidate.radius + other.radius + SURFACE_CLEARANCE)) return 'overlap';
  return 'ok';
}

export type EditResult = 'ok' | 'version-conflict' | 'in-use' | 'reservation-expired';
export function validateItemEdit(item: PlanetItem, userId: string, expectedVersion: number, now: number): EditResult {
  if (item.version !== expectedVersion) return 'version-conflict';
  if (!item.reservation || item.reservation.expiresAt <= now) return 'reservation-expired';
  return item.reservation.userId === userId ? 'ok' : 'in-use';
}

import type { LiveEmote } from './emotes';

/** Cosmetic action hook for the emotes task. These events never grant rewards. */
export type ArumiAction = 'idle' | 'walk' | 'carry' | 'sit' | 'happy';
// emote comes from the other device; read it through parseEmote.
export type PartnerPresence = { userId: string; position: SurfaceVector; facing: number; orientation: readonly [number, number, number, number]; action: ArumiAction; carriedItemId: string | null; updatedAt: number; emote?: LiveEmote | null };
export type PresenceState = Readonly<Record<string, PartnerPresence>>;
export type PresenceEvent = { type: 'update'; value: PartnerPresence } | { type: 'leave'; userId: string } | { type: 'expire'; before: number };
export function reducePresence(state: PresenceState, event: PresenceEvent): PresenceState {
  if (event.type === 'update') {
    const value = event.value;
    if (!value.userId || !isSurfaceVector(value.position) || !Number.isFinite(value.facing) || !Array.isArray(value.orientation) || value.orientation.length !== 4 || !value.orientation.every(Number.isFinite) || Math.abs(Math.hypot(...value.orientation) - 1) > 0.001 || !Number.isFinite(value.updatedAt) || (state[value.userId]?.updatedAt ?? -Infinity) >= value.updatedAt) return state;
    return { ...state, [value.userId]: value };
  }
  const next = { ...state };
  if (event.type === 'leave') delete next[event.userId];
  else for (const [userId, value] of Object.entries(next)) if (value.updatedAt < event.before) delete next[userId];
  return next;
}

/** Interpolate along the sphere, including an unambiguous path for antipodal samples. */
export function interpolateSurface(from: SurfaceVector, to: SurfaceVector, fraction: number): SurfaceVector {
  const t = Math.max(0, Math.min(1, fraction));
  const dot = Math.max(-1, Math.min(1, from[0] * to[0] + from[1] * to[1] + from[2] * to[2]));
  if (dot < -0.999999) {
    const axis: SurfaceVector = Math.abs(from[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const projection = from[0] * axis[0] + from[1] * axis[1] + from[2] * axis[2];
    const tangent = axis.map((value, i) => value - projection * from[i]!) as unknown as SurfaceVector;
    const length = Math.hypot(...tangent); const angle = Math.PI * t;
    return from.map((value, i) => value * Math.cos(angle) + tangent[i]! / length * Math.sin(angle)) as unknown as SurfaceVector;
  }
  const angle = Math.acos(dot);
  const a = angle < 0.000001 ? 1 - t : Math.sin((1 - t) * angle) / Math.sin(angle);
  const b = angle < 0.000001 ? t : Math.sin(t * angle) / Math.sin(angle);
  const vector = from.map((value, i) => value * a + to[i]! * b) as unknown as SurfaceVector;
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length) as unknown as SurfaceVector;
}
