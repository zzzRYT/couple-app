import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useTranslation } from 'react-i18next';
import { FeedScreen } from '../../features/feed/FeedScreen';
import { canLoadMore, cursorAt, feedReducer, initialFeed, PAGE_SIZE, RELOAD_MAX } from '../../features/feed/model';
import { pickPhoto, type PickedPhoto } from '../../features/feed/upload';
import { useProfiles } from '../../features/space/profiles';
import { useSpace } from '../../features/space/SpaceContext';
import { useApp } from '../../lib/AppContext';
import type { FeedPost } from '../../lib/client';
import { ApiError } from '../../lib/errors';
import { serialQueue } from '../../lib/serialQueue';
import { Screen, Skeleton } from '../../ui/components';

/** Signed photo URLs last five minutes; a photo that fails after this long is taken as expired, not broken. */
const URL_REFRESH_MS = 4 * 60 * 1000;
export default function FeedRoute() {
  const { client } = useApp(); const { state: space, spaceId } = useSpace(); const { t } = useTranslation(); const profiles = useProfiles();
  const [feed, dispatch] = useReducer(feedReducer, initialFeed);
  // The calendar opens the feed on one post by passing that post's time, and a new `visit` per tap so the same post opens again from the top; without them the feed starts at the newest.
  const { at, visit } = useLocalSearchParams<{ at?: string; visit?: string }>();
  const latest = useRef(feed); latest.current = feed;
  const run = useRef(0); const moreBusy = useRef(false); const loadedAt = useRef(0); const likes = useRef(serialQueue()).current; const postKey = useRef<{ uri: string; key: string } | null>(null);
  const snapshot = space.snapshot;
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
  useEffect(() => { void load(false); }, [load, visit]);
  const more = useCallback(async () => {
    if (!spaceId || moreBusy.current || !canLoadMore(latest.current)) return;
    const mine = run.current; moreBusy.current = true; dispatch({ type: 'more' });
    try { const page = await client.feedPosts(spaceId, PAGE_SIZE, latest.current.next); if (mine === run.current) dispatch({ type: 'loaded', page, append: true }); }
    catch { if (mine === run.current) dispatch({ type: 'failed' }); } finally { moreBusy.current = false; }
  }, [client, spaceId]);
  // Leaving a calendar-opened post for the newest posts is a route change, which reloads through `at`.
  const newest = useCallback(() => { if (at) router.setParams({ at: undefined, visit: undefined }); else void load(false); }, [at, load]);
  const refreshUrls = useCallback(() => { if (Date.now() - loadedAt.current > URL_REFRESH_MS) void load(true); }, [load]);
  // The like shows at once and the calls run in order, so quick taps settle on the last one.
  const like = useCallback((post: FeedPost, liked: boolean) => {
    dispatch({ type: 'liked', id: post.id, liked });
    return likes(async () => {
      try { const result = await client.setFeedLike(spaceId!, post.id, liked); dispatch({ type: 'liked', id: post.id, liked: result.likedByMe, count: result.likeCount }); }
      catch (error) { dispatch({ type: 'liked', id: post.id, liked: !liked }); throw error; }
    });
  }, [client, spaceId, likes]);
  const remove = useCallback(async (post: FeedPost) => {
    // A NOT_FOUND here means the post is already gone, which is what deleting wanted.
    try { await client.deleteFeedPost(spaceId!, post.id); } catch (error) { if (!(error instanceof ApiError && error.code === 'NOT_FOUND')) throw error; }
    dispatch({ type: 'removed', id: post.id });
  }, [client, spaceId]);
  const post = useCallback(async (photo: PickedPhoto, caption: string) => {
    // One key per picked photo, so trying again after a lost answer cannot post it twice.
    if (postKey.current?.uri !== photo.uri) postKey.current = { uri: photo.uri, key: randomUUID() };
    dispatch({ type: 'added', post: await client.createFeedPost(spaceId!, photo.base64, caption, postKey.current.key) });
  }, [client, spaceId]);
  const comments = useMemo(() => ({
    load: async (postId: string) => (await client.feedComments(spaceId!, postId)).comments,
    add: (postId: string, body: string) => client.createFeedComment(spaceId!, postId, body, randomUUID()),
    remove: (postId: string, commentId: string) => client.deleteFeedComment(spaceId!, postId, commentId),
  }), [client, spaceId]);
  const commentCount = useCallback((id: string, delta: number) => dispatch({ type: 'commented', id, delta }), []);
  const me = profiles?.me.userId ?? '';
  const nameOf = useCallback((authorId: string | null) => (authorId === profiles?.me.userId ? profiles.me.name : profiles?.partner.name) ?? '', [profiles]);
  if (!snapshot || !spaceId) return <Screen><Skeleton label={t('state.loading')} height={72} /></Screen>;
  return <FeedScreen key={`${at}:${visit}`} state={feed} me={me} nameOf={nameOf} timeZone={snapshot.space.timeZone} offline={space.offline} syncedAt={space.lastSyncedAt}
    onRefresh={newest} onLatest={at ? newest : undefined} onMore={() => void more()} onLike={like} onDelete={remove} onPhotoError={refreshUrls}
    pick={pickPhoto} onPost={post} comments={comments} onCommentCount={commentCount} />;
}
