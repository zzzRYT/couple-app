import { AppError } from '../_shared/errors.ts';
import { UUID } from '../_shared/http.ts';

export const PAGE_DEFAULT = 10;
export const PAGE_MAX = 50;
export type Cursor = { at: string; id: string };

export function pageLimit(value: string | null): number {
  if (value === null) return PAGE_DEFAULT;
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1) throw new AppError('INVALID_REQUEST');
  return Math.min(limit, PAGE_MAX);
}
/** The cursor is the last shown post, `<id>@<createdAt>`. The app passes it back untouched, or builds one from a time with the highest id to read back from that moment. */
export function parseCursor(value: string | null): Cursor | null {
  if (value === null) return null;
  const split = value.indexOf('@');
  const id = value.slice(0, split), at = value.slice(split + 1);
  if (split < 0 || !UUID.test(id) || Number.isNaN(Date.parse(at))) throw new AppError('INVALID_REQUEST');
  return { at, id };
}
/** `rows` holds one more than `limit` when a next page exists; a short page alone never means the end. */
export function pageOf<T extends { id: string; createdAt: string }>(rows: T[], limit: number): { items: T[]; next: string | null } {
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  return { items, next: rows.length > limit && last ? `${last.id}@${last.createdAt}` : null };
}
