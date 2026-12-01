import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { AppError } from '../_shared/errors.ts';
import { createHandler, defaultDeps, json, route, str, UUID, uuidParam, type Deps } from '../_shared/http.ts';
import { serviceClient } from '../_shared/db.ts';
import { parseCalendarDate } from '../_shared/dday.ts';
import { PROFILE_PHOTO_BUCKET } from '../_shared/spaceStorage.ts';

const PHOTO_URL_TTL_SECONDS = 6 * 60 * 60;
/** Signs profile photo paths in one call; the result maps each path that signed to its URL. */
type PhotoSigner = { sign(paths: string[], seconds: number): Promise<Record<string, string>> };
// The client is made on first use so tests whose members have no photo need no server environment.
function photoSigner(client: () => SupabaseClient): PhotoSigner {
  let made: SupabaseClient | undefined;
  return {
    async sign(paths, seconds) {
      const { data, error } = await (made ??= client()).storage.from(PROFILE_PHOTO_BUCKET).createSignedUrls(paths, seconds);
      if (error || !data) throw new Error('STORAGE_ERROR');
      return Object.fromEntries(data.filter((entry) => entry.path && !entry.error).map((entry) => [entry.path, entry.signedUrl]));
    },
  };
}
type Person = { userId: string; photo?: string | null };
async function memberPhotos(deps: Deps, photos: PhotoSigner, actor: string, target: string): Promise<Record<string, string>> {
  const paths = await deps.db.rpc<Record<string, string> | null>('space_member_photos', { actor, target }) ?? {};
  if (!Object.keys(paths).length) return {};
  const signed = await photos.sign(Object.values(paths), PHOTO_URL_TTL_SECONDS);
  return Object.fromEntries(Object.entries(paths).map(([userId, path]) => [userId, signed[path]]));
}

function calendarDate(value: unknown): string {
  const date = str(value, 10);
  if (parseCalendarDate(date) === null) throw new AppError('INVALID_REQUEST');
  return date;
}
const count = (value: string) => [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(value)].length;
function title(value: unknown): string {
  if (typeof value !== 'string') throw new AppError('INVALID_REQUEST');
  const trimmed = value.trim();
  if (!trimmed || count(trimmed) > 20 || [...trimmed].length > 40) throw new AppError('INVALID_REQUEST');
  return trimmed;
}
function anniversaryBody(body: Record<string, unknown>) {
  if (body.memo !== null && typeof body.memo !== 'string') throw new AppError('INVALID_REQUEST');
  const p_title = title(body.title);
  if (typeof body.memo === 'string' && (count(body.memo) > 100 || [...body.memo].length > 200)) throw new AppError('INVALID_REQUEST');
  if (body.repeat !== 'yearly' && body.repeat !== 'once') throw new AppError('INVALID_REQUEST');
  return { p_title, p_memo: body.memo, p_date: calendarDate(body.date), p_repeat: body.repeat };
}
function clockTime(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new AppError('INVALID_REQUEST');
  return value;
}
function eventBody(body: Record<string, unknown>) {
  const p_date = calendarDate(body.date);
  // An app from before multi-day events sends no endDate; that is a one-day event.
  const endDate = body.endDate === undefined || body.endDate === null ? p_date : calendarDate(body.endDate);
  if (endDate < p_date) throw new AppError('INVALID_REQUEST');
  const p_time = clockTime(body.time), p_end_time = clockTime(body.endTime);
  if (p_end_time !== null && (p_time === null || (endDate === p_date && p_end_time <= p_time))) throw new AppError('INVALID_REQUEST');
  const alerts = p_time === null ? ['none', 'at', '1d'] : ['none', 'at', '5m', '15m', '30m', '1h', '1d'];
  if (!alerts.includes(body.alert as string)) throw new AppError('INVALID_REQUEST');
  if (body.ownerId !== null && (typeof body.ownerId !== 'string' || !UUID.test(body.ownerId))) throw new AppError('INVALID_REQUEST');
  return { p_title: title(body.title), p_date, p_end_date: endDate === p_date ? null : endDate, p_time, p_end_time, p_alert: body.alert, p_owner: body.ownerId };
}
function commentBody(value: unknown): string {
  if (typeof value !== 'string') throw new AppError('INVALID_REQUEST');
  const trimmed = value.trim();
  if (!trimmed || count(trimmed) > 200 || [...trimmed].length > 400) throw new AppError('INVALID_REQUEST');
  return trimmed;
}
function reactionEmoji(value: unknown): string {
  if (typeof value !== 'string' || value.length > 64 || !/^\p{RGI_Emoji}$(?![\s\S])/v.test(value)) throw new AppError('INVALID_REQUEST');
  return value;
}
function presetId(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !/^[A-Za-z]{1,32}$/.test(value)) throw new AppError('INVALID_REQUEST');
  return value;
}
function expectedVersion(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 1) throw new AppError('INVALID_REQUEST');
  return value as number;
}
function requireConfirm(body: Record<string, unknown>) {
  if (body.confirm !== true) throw new AppError('INVALID_REQUEST');
}
function roomMode(body: Record<string, unknown>) {
  if (body.mode !== 'day' && body.mode !== 'night' && body.mode !== 'follow_time') throw new AppError('INVALID_REQUEST');
  const timeZone = str(body.timeZone, 64);
  try { new Intl.DateTimeFormat('en-US', { timeZone }).format(0); } catch { throw new AppError('INVALID_REQUEST'); }
  if (!Number.isInteger(body.expectedCurrentVersion) || (body.expectedCurrentVersion as number) < 1) throw new AppError('INVALID_REQUEST');
  return { mode: body.mode, timeZone, expected: body.expectedCurrentVersion as number };
}
export function spacesHandler(deps: Deps, photos: PhotoSigner = photoSigner(serviceClient)) {
  return createHandler([
    route('POST', '/spaces', async ({ userId, body, deps }) =>
      json(await deps.db.rpc('create_space', { actor: userId, anniversary: calendarDate(body.anniversaryDate), tz: str(body.timeZone ?? 'UTC', 64) }), 201)),
    route('GET', '/spaces/mine', ({ userId, deps }) => deps.db.rpc('my_spaces', { actor: userId })),
    route('POST', '/spaces/mine/ended/ack', async ({ userId, deps }) => {
      await deps.db.rpc('ack_ended_notice', { actor: userId });
      return new Response(null, { status: 204 });
    }),
    route('GET', '/spaces/:spaceId/snapshot', async ({ userId, params, deps }) => {
      const target = uuidParam(params.spaceId);
      const snapshot = await deps.db.rpc<{ members: Person[]; me: Person } | null>('space_snapshot', { actor: userId, target });
      if (!snapshot) throw new AppError('NOT_FOUND');
      // Photos are decoration: when the lookup or signing fails, the snapshot still loads with no photos.
      const urls = await memberPhotos(deps, photos, userId, target).catch(() => ({} as Record<string, string>));
      for (const person of [...snapshot.members, snapshot.me]) person.photo = urls[person.userId] ?? null;
      return snapshot;
    }),
    // "Disconnect" is the screen name; the endpoint keeps the contract name `block`. Both are the same soft delete with a different reason.
    route('POST', '/spaces/:spaceId/end', ({ userId, params, body, deps }) => {
      requireConfirm(body);
      return deps.db.rpc('end_space', { actor: userId, target: uuidParam(params.spaceId), reason: 'ended' });
    }),
    route('POST', '/spaces/:spaceId/block', ({ userId, params, body, deps }) => {
      requireConfirm(body);
      return deps.db.rpc('end_space', { actor: userId, target: uuidParam(params.spaceId), reason: 'disconnect' });
    }),
    route('PATCH', '/spaces/:spaceId/anniversary', ({ userId, params, body, deps }) =>
      deps.db.rpc('update_anniversary', { actor: userId, target: uuidParam(params.spaceId), anniversary: calendarDate(body.anniversaryDate), expected: str(body.expectedUpdatedAt, 64) })),
    route('POST', '/spaces/:spaceId/anniversaries', async ({ userId, params, body, deps }) =>
      json(await deps.db.rpc('create_custom_anniversary', { actor: userId, target: uuidParam(params.spaceId), ...anniversaryBody(body), p_preset: presetId(body.presetId) }), 201)),
    route('PATCH', '/spaces/:spaceId/anniversaries/:anniversaryId', ({ userId, params, body, deps }) =>
      deps.db.rpc('update_custom_anniversary', { actor: userId, target: uuidParam(params.spaceId), p_id: uuidParam(params.anniversaryId), p_expected_version: expectedVersion(body.expectedVersion), ...anniversaryBody(body) })),
    route('DELETE', '/spaces/:spaceId/anniversaries/:anniversaryId', async ({ userId, params, body, deps }) => {
      await deps.db.rpc('delete_custom_anniversary', { actor: userId, target: uuidParam(params.spaceId), p_id: uuidParam(params.anniversaryId), p_expected_version: expectedVersion(body.expectedVersion) });
      return new Response(null, { status: 204 });
    }),
    route('POST', '/spaces/:spaceId/events', async ({ userId, params, body, deps }) =>
      json(await deps.db.rpc('create_space_event', { actor: userId, target: uuidParam(params.spaceId), ...eventBody(body) }), 201)),
    route('PATCH', '/spaces/:spaceId/events/:eventId', ({ userId, params, body, deps }) =>
      deps.db.rpc('update_space_event', { actor: userId, target: uuidParam(params.spaceId), p_id: uuidParam(params.eventId), p_expected_version: expectedVersion(body.expectedVersion), ...eventBody(body) })),
    route('DELETE', '/spaces/:spaceId/events/:eventId', async ({ userId, params, body, deps }) => {
      await deps.db.rpc('delete_space_event', { actor: userId, target: uuidParam(params.spaceId), p_id: uuidParam(params.eventId), p_expected_version: expectedVersion(body.expectedVersion) });
      return new Response(null, { status: 204 });
    }),
    route('POST', '/spaces/:spaceId/events/:eventId/reactions', async ({ userId, params, body, deps }) => {
      await deps.db.rpc('toggle_space_event_reaction', { actor: userId, target: uuidParam(params.spaceId), p_event: uuidParam(params.eventId), p_emoji: reactionEmoji(body.emoji) });
      return new Response(null, { status: 204 });
    }),
    route('POST', '/spaces/:spaceId/events/:eventId/comments', async ({ userId, params, body, deps }) =>
      json(await deps.db.rpc('create_space_event_comment', { actor: userId, target: uuidParam(params.spaceId), p_event: uuidParam(params.eventId), p_body: commentBody(body.body) }), 201)),
    route('DELETE', '/spaces/:spaceId/events/:eventId/comments/:commentId', async ({ userId, params, deps }) => {
      await deps.db.rpc('delete_space_event_comment', { actor: userId, target: uuidParam(params.spaceId), p_event: uuidParam(params.eventId), p_id: uuidParam(params.commentId) });
      return new Response(null, { status: 204 });
    }),
    route('PATCH', '/spaces/:spaceId/time-zone', ({ userId, params, body, deps }) => {
      const timeZone = str(body.timeZone, 64);
      try { new Intl.DateTimeFormat('en-US', { timeZone }).format(0); } catch { throw new AppError('INVALID_REQUEST'); }
      return deps.db.rpc('update_space_time_zone', { actor: userId, target: uuidParam(params.spaceId), tz: timeZone, expected: str(body.expectedUpdatedAt, 64) });
    }),
    route('PATCH', '/spaces/:spaceId/room-mode', ({ userId, params, body, deps }) => {
      const change = roomMode(body);
      return deps.db.rpc('update_room_mode', { actor: userId, target: uuidParam(params.spaceId), new_mode: change.mode, new_time_zone: change.timeZone, expected_version: change.expected });
    }),
  ], deps);
}
if (import.meta.main) Deno.serve(spacesHandler(defaultDeps()));
