import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { FeedComment } from '../../../shared/api/client';
import { useType } from '../../../shared/theme/typography';
import { AppText, Banner, BottomSheet, IconButton, TextField } from '../../../shared/ui/components';
import { CommentsSkeleton } from './FeedSkeleton';
import { Avatar } from '../../../entities/space';
import { COMMENT_MAX, length } from '../../../entities/post';

export type CommentApi = { load: (postId: string) => Promise<FeedComment[]>; add: (postId: string, body: string) => Promise<FeedComment>; remove: (postId: string, commentId: string) => Promise<void> };
/** One flat thread per post. Each writer deletes only their own comment; `onCount` keeps the card's count in step. */
export function Comments({ postId, me, nameOf, offline, api, onCount, onClose }: { postId: string | null; me: string; nameOf: (authorId: string | null) => string; offline: boolean; api: CommentApi; onCount: (postId: string, delta: number) => void; onClose: () => void }) {
  const { t } = useTranslation(); const { emphasis } = useType();
  const [comments, setComments] = useState<FeedComment[] | 'loading' | 'error'>('loading');
  const [draft, setDraft] = useState(''); const [sending, setSending] = useState(false); const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!postId) return;
    let active = true;
    setComments('loading'); setDraft(''); setFailed(false);
    api.load(postId).then((items) => { if (active) setComments(items); }, () => { if (active) setComments('error'); });
    return () => { active = false; };
  }, [postId, api, attempt]);
  if (!postId) return null;
  const list = Array.isArray(comments) ? comments : [];
  const size = length(draft);
  const send = async () => {
    setSending(true); setFailed(false);
    try { const comment = await api.add(postId, draft.trim()); setComments([...list, comment]); setDraft(''); onCount(postId, 1); } catch { setFailed(true); } finally { setSending(false); }
  };
  const remove = (commentId: string) => Alert.alert(t('feed.comment.delete.title'), '', [{ text: t('common.cancel'), style: 'cancel' }, { text: t('common.delete'), style: 'destructive', onPress: () => {
    void api.remove(postId, commentId).then(() => { setComments((current) => Array.isArray(current) ? current.filter((comment) => comment.id !== commentId) : current); onCount(postId, -1); }, () => setFailed(true));
  } }]);
  return <BottomSheet visible title={t('feed.comments.title')} onClose={onClose}>
    {comments === 'loading' && <CommentsSkeleton />}
    {comments === 'error' && <Banner kind="danger" text={t('feed.error.title')} action={{ label: t('common.retry'), onPress: () => setAttempt((n) => n + 1) }} />}
    {Array.isArray(comments) && list.length === 0 && <AppText tone="text2">{t('feed.comments.empty')}</AppText>}
    {list.map((comment) => {
      const mine = comment.authorId === me, name = nameOf(comment.authorId);
      return <View key={comment.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <Avatar owner={mine ? 'me' : 'partner'} name={name} size={28} />
        <View accessible style={{ flex: 1 }}><AppText style={emphasis(14)}>{name}</AppText><AppText>{comment.body}</AppText></View>
        {mine && <IconButton plain compact icon="trash" label={t('feed.comment.delete')} disabled={offline} onPress={() => remove(comment.id)} />}
      </View>;
    })}
    {failed && <Banner kind="danger" text={t('feed.comment.err')} />}
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <View style={{ flex: 1 }}><TextField hideLabel label={t('feed.comment.ph')} placeholder={t('feed.comment.ph')} value={draft} onChangeText={setDraft} editable={!offline} error={size > COMMENT_MAX ? t('feed.comment.long') : undefined} /></View>
      <IconButton tone="primary" icon="send" label={t('feed.comment.send')} disabled={offline || sending || size < 1 || size > COMMENT_MAX || !Array.isArray(comments)} onPress={() => void send()} />
    </View>
  </BottomSheet>;
}
