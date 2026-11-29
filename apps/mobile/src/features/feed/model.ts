import type { FeedPage, FeedPost } from '../../lib/client';
import { todayIn } from '../../lib/dday';
import { monthOf, shiftMonth } from '../calendar/model';

export const PAGE_SIZE = 10;
/** The server keeps a page under this, so a reload that restores what was on screen asks for no more. */
export const RELOAD_MAX = 50;
export const UPLOAD_WIDTH = 1080;
/** Width over height: the tallest photo is 3:4 and the widest 1.91:1. */
export const MIN_ASPECT = 3 / 4;
export const MAX_ASPECT = 1.91;
export const DOUBLE_TAP_MS = 300;

/** A missing or broken size falls back to a square so the card still reserves its place. */
export function clampAspect(width: number, height: number): number {
  const aspect = width / height;
  return Number.isFinite(aspect) && aspect > 0 ? Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect)) : 1;
}
/** The photo box height, known from the stored size before the image arrives, so the list never shifts. */
export function mediaHeight(cardWidth: number, width: number, height: number): number {
  return Math.round(cardWidth / clampAspect(width, height));
}
export type UploadPlan = { crop?: { originX: number; originY: number; width: number; height: number }; resize?: { width: number } };
/** Center-crops a photo outside the supported shapes, then shrinks it to the upload width; a small photo is never enlarged. */
export function uploadPlan(width: number, height: number): UploadPlan {
  const aspect = clampAspect(width, height);
  const cropWidth = Math.min(width, Math.round(height * aspect)), cropHeight = Math.min(height, Math.round(width / aspect));
  const plan: UploadPlan = {};
  if (cropWidth !== width || cropHeight !== height) plan.crop = { originX: Math.floor((width - cropWidth) / 2), originY: Math.floor((height - cropHeight) / 2), width: cropWidth, height: cropHeight };
  if (cropWidth > UPLOAD_WIDTH) plan.resize = { width: UPLOAD_WIDTH };
  return plan;
}
export const CAPTION_PREVIEW = 125;
export const CAPTION_MAX = 300;
export const COMMENT_MAX = 200;
/** Code points after trimming, the unit the server's limits use. */
export const length = (text: string) => [...text.trim()].length;
/** A long caption shows its first part until the reader asks for the rest. */
export function captionPreview(caption: string): { text: string; more: boolean } {
  const chars = [...caption];
  return chars.length > CAPTION_PREVIEW ? { text: `${chars.slice(0, CAPTION_PREVIEW).join('').trimEnd()}…`, more: true } : { text: caption, more: false };
}
export function isDoubleTap(previous: number | null, now: number): boolean {
  return previous !== null && now - previous <= DOUBLE_TAP_MS;
}

export type FeedState = { status: 'loading' | 'ready' | 'refreshing' | 'loadingMore' | 'error'; posts: FeedPost[]; next: string | null };
export type FeedAction =
  | { type: 'refresh' } | { type: 'more' } | { type: 'failed' }
  | { type: 'loaded'; page: FeedPage; append: boolean }
  | { type: 'added'; post: FeedPost } | { type: 'removed'; id: string }
  | { type: 'liked'; id: string; liked: boolean; count?: number }
  | { type: 'commented'; id: string; delta: number };
export const initialFeed: FeedState = { status: 'loading', posts: [], next: null };

/** A post already shown is not added again when a new post has pushed it onto the next page. */
export function mergePage(posts: FeedPost[], page: FeedPost[]): FeedPost[] {
  const shown = new Set(posts.map((post) => post.id));
  return [...posts, ...page.filter((post) => !shown.has(post.id))];
}
export function canLoadMore(state: FeedState): boolean {
  return state.status === 'ready' && state.next !== null;
}
const update = (state: FeedState, id: string, change: (post: FeedPost) => FeedPost): FeedState => ({ ...state, posts: state.posts.map((post) => post.id === id ? change(post) : post) });
export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'refresh': return { ...state, status: state.posts.length ? 'refreshing' : 'loading' };
    case 'more': return canLoadMore(state) ? { ...state, status: 'loadingMore' } : state;
    // A failed refresh or next page keeps what is already on screen.
    case 'failed': return { ...state, status: state.posts.length ? 'ready' : 'error' };
    case 'loaded': return { status: 'ready', posts: action.append ? mergePage(state.posts, action.page.posts) : action.page.posts, next: action.page.next };
    case 'added': return { ...state, status: 'ready', posts: [action.post, ...state.posts] };
    case 'removed': return { ...state, posts: state.posts.filter((post) => post.id !== action.id) };
    // Shown at once; `count` arrives with the server's answer, and a failure sends the opposite `liked`.
    case 'liked': return update(state, action.id, (post) => ({ ...post, likedByMe: action.liked, likeCount: action.count ?? Math.max(0, post.likeCount + (action.liked === post.likedByMe ? 0 : action.liked ? 1 : -1)) }));
    case 'commented': return update(state, action.id, (post) => ({ ...post, commentCount: Math.max(0, post.commentCount + action.delta) }));
  }
}

/** The feed reads newest first from a cursor `<id>@<time>`; the highest id makes the cursor mean "from this moment back". */
const ANY_ID = 'ffffffff-ffff-4fff-bfff-ffffffffffff';
/** A cursor whose first post is the newest one made at or before `at`, so a post's own `createdAt` opens the feed on that post. */
export const cursorAt = (at: string) => `${ANY_ID}@${at}`;
/** A cursor that covers all of `month` (`YYYY-MM`) in any time zone: it starts a day into the next month (UTC). */
export const monthCursor = (month: string) => cursorAt(`${shiftMonth(month, 1)}-02T00:00:00.000Z`);
/** The calendar day a post belongs to, in the space time zone. */
export const postDate = (post: Pick<FeedPost, 'createdAt'>, timeZone: string) => todayIn(post.createdAt, timeZone);
/** The posts of `month` by calendar day, newest first within a day; posts from the days around the month are dropped. */
export function postsByDate(posts: readonly FeedPost[], month: string, timeZone: string): Map<string, FeedPost[]> {
  const byDate = new Map<string, FeedPost[]>(); const seen = new Set<string>();
  for (const post of posts) {
    const date = postDate(post, timeZone);
    if (monthOf(date) !== month || seen.has(post.id)) continue;
    seen.add(post.id);
    const day = byDate.get(date);
    if (day) day.push(post); else byDate.set(date, [post]);
  }
  return byDate;
}
/** Whether a page read back from `monthCursor` has reached the start of the month, or the end of the feed. */
export function monthLoaded(page: FeedPage, month: string, timeZone: string): boolean {
  const oldest = page.posts[page.posts.length - 1];
  return page.next === null || !oldest || postDate(oldest, timeZone) < `${month}-01`;
}
