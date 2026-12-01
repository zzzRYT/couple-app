import type { Snapshot } from '../../../shared/api/client';
/**
 * What screens read from the space sync hook: the last good snapshot survives errors and offline periods. `cached` is a
 * snapshot read from the device at start-up that the server has not confirmed yet; it is not offline, so no banner shows.
 */
export type SpaceState = { status: 'loading' | 'ready' | 'error'; snapshot: Snapshot | null; offline: boolean; cached?: boolean; lastSyncedAt: string | null };
