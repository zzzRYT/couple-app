import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AnniversaryEdit } from './AnniversaryEdit';
import { useReturnToList } from '../model/useReturnToList';
import { notifyDefaultLabel } from '../../../entities/notification';
import { getAnniversaryNotify, setAnniversaryNotify } from '../../../entities/notification';
import { useNotifyPrefs } from '../../../entities/notification';
import { useSpace } from '../../../entities/space';
import { profilesOf } from '../../../entities/space';
import { useApp } from '../../../shared/api/AppContext';
import { todayIn } from '../../../shared/lib/calendarDate';
import { useNow } from '../../../shared/lib/useNow';
import { track } from '../../../shared/lib/analytics';
import { FormSkeleton } from '../../../shared/ui/FormSkeleton';
export function AnniversaryEditPage() {
  const { id } = useLocalSearchParams<{ id?: string }>(); const { t, i18n } = useTranslation(); const { state, refresh } = useSpace(); const { client, userId } = useApp(); const now = useNow(); const prefs = useNotifyPrefs(userId); const toList = useReturnToList();
  const snapshot = state.snapshot; const initial = useRef(snapshot?.anniversaries.find((item) => item.id === id));
  const [notify, setNotify] = useState<'default' | 'off' | null>(id ? null : 'default');
  useEffect(() => { if (snapshot && id) void getAnniversaryNotify(snapshot.me.userId, id).then(setNotify).catch(() => setNotify('default')); }, [snapshot?.me.userId, id]);
  useEffect(() => { if (snapshot && id && !initial.current) router.back(); }, [snapshot, id]);
  if (!snapshot || !notify) return <FormSkeleton />;
  if (id && !initial.current) return null;
  const { partner: profile } = profilesOf(snapshot, t); const partner = profile.userId ? profile.name : null;
  const spaceId = snapshot.space.spaceId;
  return <AnniversaryEdit initial={initial.current} customs={snapshot.anniversaries} today={todayIn(now, snapshot.space.timeZone)} partner={partner} offline={state.offline} initialNotify={notify} notifyDefault={notifyDefaultLabel(prefs, i18n.language, t)} onClose={() => router.back()} onGone={() => { toList(); void refresh(); }} onSaved={(toast) => toList({ toast, at: String(Date.now()) })}
    save={async (fields, version, key, choice) => { const editing = !!(id && version); const item = editing ? await client.updateAnniversaryItem(spaceId, id, fields, version, key) : await client.createAnniversary(spaceId, fields, key); if (!editing) track('anniversary_added', { kind: fields.presetId ? 'preset' : 'custom' }); await setAnniversaryNotify(snapshot.me.userId, item.id, choice); await refresh(); }}
    remove={async (version, key) => { if (id) { await client.deleteAnniversaryItem(spaceId, id, version, key); await refresh(); } }}
    reload={async () => { const latest = await client.snapshot(spaceId); await refresh(); return latest.anniversaries.find((item) => item.id === id); }} />;
}
