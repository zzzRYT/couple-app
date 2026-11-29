import { useEffect, useState } from 'react';
import { useApp } from '../../lib/AppContext';
import type { FeedPost } from '../../lib/client';
import { useSpace } from '../space/SpaceContext';
import { monthCursor, monthLoaded, postsByDate, RELOAD_MAX } from './model';

// shortcut: reads at most 200 posts of one month; page further if a couple ever posts more in a month.
const MONTH_PAGES = 4;
const NONE: ReadonlyMap<string, readonly FeedPost[]> = new Map();
/** The feed posts of one calendar month by day, for the calendar. A failed read keeps the last result. `refresh` changes to read again. */
export function useMonthPosts(month: string | null, timeZone: string | undefined, refresh: number): ReadonlyMap<string, readonly FeedPost[]> {
  const { client } = useApp(); const { spaceId } = useSpace();
  const [byDate, setByDate] = useState(NONE);
  useEffect(() => {
    if (!spaceId || !month || !timeZone) return;
    let active = true;
    void (async () => {
      const posts: FeedPost[] = [];
      let before: string | null = monthCursor(month);
      for (let page = 0; page < MONTH_PAGES && before; page++) {
        const result = await client.feedPosts(spaceId, RELOAD_MAX, before);
        posts.push(...result.posts);
        before = monthLoaded(result, month, timeZone) ? null : result.next;
      }
      if (active) setByDate(postsByDate(posts, month, timeZone));
    })().catch(() => undefined);
    return () => { active = false; };
  }, [client, spaceId, month, timeZone, refresh]);
  return byDate;
}
