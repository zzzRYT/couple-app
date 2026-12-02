import { useEffect, useRef } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EventEdit } from './EventEdit';
import { useSpace } from '../../../entities/space';
import { profilesOf } from '../../../entities/space';
import { useApp } from '../../../shared/api/AppContext';
import { todayIn } from '../../../shared/lib/calendarDate';
import { useNow } from '../../../shared/lib/useNow';
import { FormSkeleton } from '../../../shared/ui/FormSkeleton';
import { track } from '../../../shared/lib/analytics';
import { nightsOf } from '../model/calendar';
export function EventEditPage() {
  const { id, date } = useLocalSearchParams<{ id?: string; date?: string }>(); const { t } = useTranslation(); const { state, refresh } = useSpace(); const { client } = useApp(); const now = useNow();
  const snapshot = state.snapshot; const initial = useRef(snapshot?.events.find((item) => item.id === id));
  useEffect(() => { if (snapshot && id && !initial.current) router.back(); }, [snapshot, id]);
  if (!snapshot) return <FormSkeleton />;
  if (id && !initial.current) return null;
  const profiles = profilesOf(snapshot, t);
  const spaceId = snapshot.space.spaceId;
  return <EventEdit initial={initial.current} date={date ?? todayIn(now, snapshot.space.timeZone)} me={snapshot.me.userId} meName={profiles.me.name || t('cal.by.me')} partner={profiles.partner.userId ? profiles.partner.name : null} partnerId={profiles.partner.userId} timeZone={snapshot.space.timeZone} offline={state.offline}
    reactions={snapshot.eventReactions.filter((reaction) => reaction.eventId === id)}
    toggleReaction={async (emoji, key) => {
      if (!id) return;
      // The answer does not say whether the tap added or removed, so the snapshot before it decides.
      const adding = !snapshot.eventReactions.some((reaction) => reaction.eventId === id && reaction.emoji === emoji && reaction.createdBy === snapshot.me.userId);
      await client.toggleEventReaction(spaceId, id, emoji, key);
      if (adding) track('reaction_added', { target: 'event' });
      await refresh();
    }}
    comments={snapshot.eventComments.filter((comment) => comment.eventId === id)}
    onClose={() => router.back()} onGone={() => { router.dismissTo('/(tabs)/calendar'); void refresh(); }} onSaved={(toast, day) => router.dismissTo({ pathname: '/(tabs)/calendar', params: { toast, date: day, at: String(Date.now()) } })}
    save={async (fields, version, key) => { if (id && version) await client.updateEvent(spaceId, id, fields, version, key); else { await client.createEvent(spaceId, fields, key); track('event_created', { nights: nightsOf(fields) }); } await refresh(); }}
    remove={async (version, key) => { if (id) { await client.deleteEvent(spaceId, id, version, key); await refresh(); } }}
    addComment={async (body, key) => { if (id) { await client.createEventComment(spaceId, id, body, key); track('comment_added', { target: 'event' }); await refresh(); } }}
    // Refresh after a failed delete too: NOT_FOUND means the comment is already gone and the list should drop it.
    removeComment={async (commentId, key) => { if (id) { try { await client.deleteEventComment(spaceId, id, commentId, key); } finally { await refresh(); } } }}
    reload={async () => { const latest = await client.snapshot(spaceId); await refresh(); return latest.events.find((item) => item.id === id); }} />;
}
