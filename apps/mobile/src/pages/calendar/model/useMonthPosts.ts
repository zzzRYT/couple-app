import { useEffect, useState } from 'react';
import { useApp } from '../../../shared/api/AppContext';
import type { FeedPost } from '../../../shared/api/client';
import { useSpace } from '../../../entities/space';
import { postsByDate, RELOAD_MAX } from '../../../entities/post';

const NONE: ReadonlyMap<string, readonly FeedPost[]> = new Map();
type Result = { key: string; status: 'loading' | 'ready' | 'error'; posts: ReadonlyMap<string, readonly FeedPost[]> };
/** Load all pages for the requested month; obsolete responses cannot replace the current month. */
export function useMonthPosts(month: string | null, timeZone: string | undefined, refresh: number): Result {
  const { client } = useApp(); const { spaceId } = useSpace();
  const key = `${spaceId}:${month}:${timeZone}`;
  const [result, setResult] = useState<Result>({ key, status: 'loading', posts: NONE });
  useEffect(() => {
    if (!spaceId || !month || !timeZone) return;
    let active = true;
    setResult((previous) => ({ key, status: 'loading', posts: previous.key === key ? previous.posts : NONE }));
    void (async () => {
      const posts: FeedPost[] = []; let before: string | null = null;
      do {
        const page = await client.datedFeedPosts(spaceId, RELOAD_MAX, before, month);
        posts.push(...page.posts); before = page.next;
      } while (before && active);
      if (active) setResult({ key, status: 'ready', posts: postsByDate(posts, month) });
    })().catch(() => { if (active) setResult((previous) => ({ key, status: 'error', posts: previous.key === key ? previous.posts : NONE })); });
    return () => { active = false; };
  }, [client, spaceId, month, timeZone, refresh, key]);
  return result.key === key ? result : { key, status: 'loading', posts: NONE };
}
