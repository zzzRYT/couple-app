import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { FeedScreen } from './FeedScreen';
import { canLoadMore, cursorAt, feedReducer, initialFeed, PAGE_SIZE, RELOAD_MAX } from '../../../entities/post';
import { postStats, recentPlaces, type Draft } from '../model/compose';
import { createSender, uploadPhoto } from '../model/send';
import { pickPhotos } from '../model/upload';
import { renderPhoto } from './PhotoScene';
import { useProfiles } from '../../../entities/space';
import { useSpace } from '../../../entities/space';
import { useApp } from '../../../shared/api/AppContext';
import type { FeedPage as FeedPageData, FeedPost } from '../../../shared/api/client';
import { ApiError } from '../../../shared/api/errors';
import { serialQueue } from '../../../shared/lib/serialQueue';
import { track } from '../../../shared/lib/analytics';
import { FeedPageSkeleton } from './FeedSkeleton';
import { useFirstFocus } from '../../../shared/lib/useFirstFocus';

/** Signed photo URLs last five minutes; a photo that fails after this long is taken as expired, not broken. */
const URL_REFRESH_MS = 4 * 60 * 1000;
/** The feed's first page (posts only, no photos) is fetched this long after the app opens, once the home screen has had its turn. */
const PREFETCH_AFTER_MS = 2_000;
/** A first page fetched in the background shows at once on the first visit; older than this, it is asked for again behind it. */
const PREFETCH_FRESH_MS = 60_000;
type Prefetched = { page: FeedPageData; at: number };
/** A tab: nothing is drawn until it is first opened, but its first page is read quietly once the app has settled. */
export function FeedPage() {
  const opened = useFirstFocus();
  const { client } = useApp(); const { spaceId } = useSpace();
  const [prefetched, setPrefetched] = useState<Prefetched | null>(null);
  useEffect(() => {
    if (!spaceId || opened) return;
    let active = true;
    const timer = setTimeout(() => { client.feedPosts(spaceId, PAGE_SIZE, null).then((page) => { if (active) setPrefetched({ page, at: Date.now() }); }, () => undefined); }, PREFETCH_AFTER_MS);
    return () => { active = false; clearTimeout(timer); };
  }, [client, spaceId, opened]);
  return opened ? <Feed prefetched={prefetched} /> : null;
}
function Feed({ prefetched }: { prefetched: Prefetched | null }) {
  const { client, supabase } = useApp(); const { state: space, spaceId } = useSpace(); const profiles = useProfiles();
  const [feed, dispatch] = useReducer(feedReducer, initialFeed);
  // The calendar opens the feed on one post by passing that post's time, and a new `visit` per tap so the same post opens again from the top; without them the feed starts at the newest. `postId` is the opened post, kept in the route so the tab layout can hide the tab bar for it.
  const { at, visit, postId } = useLocalSearchParams<{ at?: string; visit?: string; postId?: string }>();
  const latest = useRef(feed); latest.current = feed;
  const run = useRef(0); const moreBusy = useRef(false); const loadedAt = useRef(0); const likes = useRef(serialQueue()).current;
  const snapshot = space.snapshot;
  const [dated, setDated] = useState<FeedPost[]>([]); const [datedStatus, setDatedStatus] = useState<'loading' | 'ready' | 'error'>('loading'); const datedRun = useRef(0); const datedLoadedAt = useRef(0);
  // Until the answer arrives the person counts as not agreed: asking again is harmless, and agreeing twice records once.
  const [consented, setConsented] = useState(false);
  useEffect(() => { let active = true; client.feedConsent().then(({ granted }) => { if (active) setConsented(granted); }, () => {}); return () => { active = false; }; }, [client]);
  const consent = useCallback(async () => { await client.grantFeedConsent(); setConsented(true); }, [client]);
  const loadDated = useCallback(async () => {
    if (!spaceId) return;
    const mine = ++datedRun.current; setDatedStatus('loading');
    try {
      const posts: FeedPost[] = []; let before: string | null = null;
      do { const page = await client.datedFeedPosts(spaceId, RELOAD_MAX, before); posts.push(...page.posts); before = page.next; } while (before && mine === datedRun.current);
      if (mine === datedRun.current) { datedLoadedAt.current = Date.now(); setDated(posts); setDatedStatus('ready'); }
    } catch { if (mine === datedRun.current) setDatedStatus('error'); }
  }, [client, spaceId]);
  useFocusEffect(useCallback(() => { void loadDated(); return () => { datedRun.current++; }; }, [loadDated]));
  // `keep` reloads what is on screen (fresh URLs, same place); otherwise the feed starts again from its first page. A newer load makes an older answer stale.
  const load = useCallback(async (keep: boolean) => {
    if (!spaceId) return;
    const mine = ++run.current; dispatch({ type: 'refresh' });
    try {
      const page = await client.feedPosts(spaceId, keep ? Math.min(Math.max(latest.current.posts.length, PAGE_SIZE), RELOAD_MAX) : PAGE_SIZE, at ? cursorAt(at) : null);
      if (mine !== run.current) return;
      loadedAt.current = Date.now(); dispatch({ type: 'loaded', page, append: false });
    } catch { if (mine === run.current) dispatch({ type: 'failed' }); }
  }, [client, spaceId, at]);
  const firstLoad = useRef(true);
  useEffect(() => {
    const first = firstLoad.current; firstLoad.current = false;
    if (first && prefetched && !at) {
      loadedAt.current = prefetched.at; dispatch({ type: 'loaded', page: prefetched.page, append: false });
      if (Date.now() - prefetched.at < PREFETCH_FRESH_MS) return;
    }
    void load(false);
  // `prefetched` never changes once the tab is open: the background read stops at the first visit.
  }, [load, visit, prefetched]);
  const more = useCallback(async () => {
    if (!spaceId || moreBusy.current || !canLoadMore(latest.current)) return;
    const mine = run.current; moreBusy.current = true; dispatch({ type: 'more' });
    try { const page = await client.feedPosts(spaceId, PAGE_SIZE, latest.current.next); if (mine === run.current) dispatch({ type: 'loaded', page, append: true }); }
    catch { if (mine === run.current) dispatch({ type: 'failed' }); } finally { moreBusy.current = false; }
  }, [client, spaceId]);
  // Leaving a calendar-opened post for the newest posts is a route change, which reloads through `at`.
  const newest = useCallback(() => { if (at) router.setParams({ at: undefined, visit: undefined, postId: undefined }); else void load(false); }, [at, load]);
  const refreshUrls = useCallback(() => { if (Date.now() - loadedAt.current > URL_REFRESH_MS) void load(true); if (Date.now() - datedLoadedAt.current > URL_REFRESH_MS) void loadDated(); }, [load, loadDated]);
  // The like shows at once and the calls run in order, so quick taps settle on the last one.
  const like = useCallback((post: FeedPost, liked: boolean) => {
    dispatch({ type: 'liked', id: post.id, liked });
    setDated((posts) => posts.map((p) => p.id === post.id ? { ...p, likedByMe: liked, likeCount: Math.max(0, p.likeCount + (p.likedByMe === liked ? 0 : liked ? 1 : -1)) } : p));
    return likes(async () => {
      try { const result = await client.setFeedLike(spaceId!, post.id, liked); dispatch({ type: 'liked', id: post.id, liked: result.likedByMe, count: result.likeCount }); setDated((posts) => posts.map((p) => p.id === post.id ? { ...p, ...result } : p)); }
      catch (error) { dispatch({ type: 'liked', id: post.id, liked: !liked }); void loadDated(); throw error; }
    });
  }, [client, spaceId, likes, loadDated]);
  const remove = useCallback(async (post: FeedPost) => {
    // A NOT_FOUND here means the post is already gone, which is what deleting wanted.
    try { await client.deleteFeedPost(spaceId!, post.id); } catch (error) { if (!(error instanceof ApiError && error.code === 'NOT_FOUND')) throw error; }
    dispatch({ type: 'removed', id: post.id }); setDated((posts) => posts.filter((p) => p.id !== post.id));
  }, [client, spaceId]);
  // Photos go straight to storage with the URLs or tokens the feed hands out; a photo already stored by a try whose answer was lost counts as uploaded (a PUT simply replaces it).
  const send = useMemo(() => createSender({
    render: renderPhoto, makeId: randomUUID,
    start: (fields, count, key) => client.startFeedPost(spaceId!, fields, count, key),
    upload: (bucket, upload, bytes) => uploadPhoto(upload, bytes, async (path, token) => {
      const { error } = await supabase.storage.from(bucket).uploadToSignedUrl(path, token, bytes, { contentType: 'image/jpeg' });
      if (error && !/exists|duplicate/i.test(error.message)) throw error;
    }),
    finish: (id, key) => client.finishFeedPost(spaceId!, id, key),
  }), [client, supabase, spaceId]);
  const post = useCallback(async (draft: Draft) => {
    // The server refuses an upload without consent whatever this screen believed, so the next try asks again.
    try { dispatch({ type: 'added', post: await send(draft) }); track('post_created', postStats(draft)); }
    catch (error) { if (error instanceof ApiError && error.code === 'CONSENT_REQUIRED') setConsented(false); throw error; }
    void loadDated();
  }, [send, loadDated]);
  const editDate = useCallback(async (post: FeedPost, date: string) => {
    const updated = await client.updateFeedPostDate(spaceId!, post.id, date); dispatch({ type: 'updated', post: updated }); void loadDated();
  }, [client, spaceId, loadDated]);
  const comments = useMemo(() => ({
    load: async (postId: string) => (await client.feedComments(spaceId!, postId)).comments,
    add: async (postId: string, body: string) => { const comment = await client.createFeedComment(spaceId!, postId, body, randomUUID()); track('comment_added', { target: 'post' }); return comment; },
    remove: (postId: string, commentId: string) => client.deleteFeedComment(spaceId!, postId, commentId),
  }), [client, spaceId]);
  const commentCount = useCallback((id: string, delta: number) => { dispatch({ type: 'commented', id, delta }); setDated((posts) => posts.map((p) => p.id === id ? { ...p, commentCount: Math.max(0, p.commentCount + delta) } : p)); }, []);
  const me = profiles?.me.userId ?? '';
  const nameOf = useCallback((authorId: string | null) => (authorId === profiles?.me.userId ? profiles.me.name : profiles?.partner.name) ?? '', [profiles]);
  if (!snapshot || !spaceId) return <FeedPageSkeleton />;
  // Back leaves the opened post for where it was opened from: the calendar, or the feed's own tiles.
  return <FeedScreen key={`${at}:${visit}`} onBack={() => { if (at) router.navigate('/calendar'); else router.setParams({ postId: undefined }); }} postId={postId} onOpenPost={(id) => router.setParams({ postId: id ?? undefined })} state={feed} me={me} nameOf={nameOf} timeZone={snapshot.space.timeZone} offline={space.offline} syncedAt={space.lastSyncedAt}
    onRefresh={newest} onLatest={at ? newest : undefined} onMore={() => void more()} onLike={like} onDelete={remove} onPhotoError={refreshUrls}
    dated={dated} datedStatus={datedStatus} onDatedRefresh={() => void loadDated()} onDatedPhotoError={refreshUrls} onEditDate={editDate} consented={consented} onConsent={consent} pick={pickPhotos} onPost={post} places={recentPlaces(dated)} comments={comments} onCommentCount={commentCount} />;
}
