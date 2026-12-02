import { useCallback, useRef, useState } from 'react';
import { Alert, FlatList, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { FeedPost } from '../../../shared/api/client';
import { todayIn } from '../../../shared/lib/calendarDate';
import { DateWheel, fromIsoDate, toIsoDate } from '../../../shared/ui/DateWheel';
import { tokens } from '../../../shared/theme/tokens';
import { AppText, Banner, BottomSheet, Button, GUTTER, Screen, Toast, useTabBarClearance } from '../../../shared/ui/components';
import { PostSkeleton } from './FeedSkeleton';
import { OfflineBand } from '../../../shared/ui/OfflineBand';
import { DateTiles } from './DateTiles';
import { Comments, type CommentApi } from './Comments';
import type { FeedState } from '../../../entities/post';
import { PhotoConsent } from './PhotoConsent';
import { PostCard } from './PostCard';
import { track } from '../../../shared/lib/analytics';
import { MAX_PHOTOS, validDate, type Draft, type DraftPhoto } from '../model/compose';
import { Composer } from './Composer';

type Notice = 'feed.pick.err' | 'feed.delete.err' | 'feed.like.err';
/**
 * The couple's shared photo feed, newest first. Pull down to refresh, and the next page loads before the end is reached.
 * One opened post (`postId`) is full screen: the tab bar hides for it, so it alone has the back control.
 * A person who has not agreed to the photo notice sees the consent screen in place of the feed before the picker opens; the server refuses their upload either way.
 * Picked photos open the composer over the feed; `places` are the space's recent places to pick again.
 * It only draws and asks: the route owns the data and the calls.
 */
export function FeedScreen({ onBack, postId, onOpenPost, state, me, nameOf, timeZone, offline, syncedAt, onRefresh, onLatest, onMore, onLike, onDelete, onPhotoError, dated, datedStatus, onDatedRefresh, onDatedPhotoError, onEditDate, consented, onConsent, pick, onPost, places, comments, onCommentCount }: {
  onBack: () => void; postId?: string; onOpenPost: (id: string | null) => void; state: FeedState; me: string; nameOf: (authorId: string | null) => string; timeZone: string; offline: boolean; syncedAt: string | null;
  onRefresh: () => void; /** Set when the feed was opened on an older post: the way back to the newest. */ onLatest?: () => void; onMore: () => void; onLike: (post: FeedPost, liked: boolean) => Promise<void>; onDelete: (post: FeedPost) => Promise<void>; onPhotoError: () => void;
  dated: FeedPost[]; datedStatus: 'loading' | 'ready' | 'error'; onDatedRefresh: () => void; onDatedPhotoError: () => void; onEditDate: (post: FeedPost, date: string) => Promise<void>;
  consented: boolean; onConsent: () => Promise<void>; pick: (limit: number) => Promise<DraftPhoto[]>; onPost: (draft: Draft) => Promise<void>; places: string[]; comments: CommentApi; onCommentCount: (postId: string, delta: number) => void;
}) {
  const { t } = useTranslation(); const selected = postId ?? null;
  const tabBar = useTabBarClearance(); const inset = useSafeAreaInsets().bottom + tokens.spacing[3]; const clearance = selected ? inset : tabBar;
  // Posts run edge to edge, so a photo takes the full screen width.
  const width = useWindowDimensions().width; const bleed = { marginHorizontal: -GUTTER };
  const [composing, setComposing] = useState<DraftPhoto[] | null>(null);
  const [mode, setMode] = useState<'list' | 'tiles'>(postId ? 'tiles' : 'list'); const [day, setDay] = useState<string | null>(null);
  const [date, setDate] = useState(todayIn(new Date().toISOString(), timeZone)); const [editing, setEditing] = useState<FeedPost | null>(null);
  const [openPost, setOpenPost] = useState<string | null>(null); const [notice, setNotice] = useState<Notice | null>(null); const [asking, setAsking] = useState(false);
  const hideNotice = useCallback(() => setNotice(null), []);
  const list = useRef<FlatList<FeedPost>>(null);
  const choose = async () => {
    try { const picked = await pick(MAX_PHOTOS); if (picked.length) setComposing(picked); } catch { setNotice('feed.pick.err'); }
  };
  const start = () => { if (consented) void choose(); else setAsking(true); };
  // The new post leads the feed, so the list goes back to the top to show it.
  const send = async (draft: Draft) => { await onPost(draft); setComposing(null); list.current?.scrollToOffset({ offset: 0, animated: false }); };
  const like = useCallback((post: FeedPost, liked: boolean) => { onLike(post, liked).catch(() => setNotice('feed.like.err')); }, [onLike]);
  const openComments = useCallback((post: FeedPost) => setOpenPost(post.id), []);
  const remove = useCallback((post: FeedPost) => Alert.alert(t('feed.delete.title'), t('feed.delete.body'), [{ text: t('common.cancel'), style: 'cancel' }, { text: t('common.delete'), style: 'destructive', onPress: () => { onDelete(post).catch(() => setNotice('feed.delete.err')); } }]), [onDelete, t]);
  const editDate = useCallback((post: FeedPost) => { setDate(post.postDate); setEditing(post); }, []);
  // Every handler a card gets is stable, so the memoized card redraws only when its own post changes.
  const renderItem = useCallback(({ item }: { item: FeedPost }) => <PostCard post={item} width={width} mine={item.authorId === me} name={nameOf(item.authorId)} timeZone={timeZone} offline={offline} onLike={like} onComments={openComments} onDelete={remove} onEditDate={editDate} onPhotoError={onPhotoError} />,
    [width, me, nameOf, timeZone, offline, like, openComments, remove, editDate, onPhotoError]);
  const empty = <View style={{ alignItems: 'center', gap: tokens.spacing[2], paddingVertical: tokens.spacing[6], paddingHorizontal: GUTTER }}>
      <AppText variant="title" align="center" accessibilityRole="header">{t('feed.empty.title')}</AppText>
      <AppText tone="text2" align="center">{t('feed.empty.body')}</AppText>
      <View style={{ minWidth: 220, marginTop: tokens.spacing[1] }}><Button label={t('feed.empty.cta')} icon="image" disabled={offline} onPress={start} /></View>
    </View>;
  if (asking) return <PhotoConsent onAgree={async () => { await onConsent(); setAsking(false); void choose(); }} onClose={() => setAsking(false)} />;
  return <Screen onBack={selected ? onBack : undefined} title={t('feed.title')} trailing={{ label: t('feed.new'), onPress: start, disabled: offline }} scroll={false}>
    {offline && <OfflineBand syncedAt={syncedAt} />}
    <View style={{ flexDirection: 'row', gap: 8 }}><Button compact variant={mode === 'list' ? 'primary' : 'secondary'} label={t('feed.tiles.list')} onPress={() => { if (mode !== 'list') track('feed_view_changed', { view: 'list' }); setMode('list'); onOpenPost(null); }} /><Button compact variant={mode === 'tiles' ? 'primary' : 'secondary'} label={t('feed.tiles.title')} onPress={() => { if (mode !== 'tiles') track('feed_view_changed', { view: 'tiles' }); setMode('tiles'); onDatedRefresh(); }} /></View>
    {mode === 'tiles' && (selected && datedStatus === 'ready' ? <ScrollView style={bleed} contentContainerStyle={{ gap: 12, paddingBottom: clearance }}><View style={{ paddingHorizontal: GUTTER, alignSelf: 'flex-start' }}><Button compact variant="secondary" label={t('feed.tiles.back')} onPress={() => onOpenPost(null)} /></View>{dated.filter((post) => post.id === selected).map((item) => <View key={item.id}>{renderItem({ item })}</View>)}</ScrollView> : <DateTiles posts={dated} status={datedStatus} date={day} onDate={setDay} onPost={(post) => onOpenPost(post.id)} onRefresh={onDatedRefresh} onPhotoError={onDatedPhotoError} />)}
    {mode === 'list' && state.status === 'loading' && <PostSkeleton width={width} />}
    {mode === 'list' && state.status === 'error' && <Banner kind="danger" text={t('feed.error.title')} body={t('state.error.body')} action={{ label: t('common.retry'), onPress: onRefresh }} />}
    {mode === 'list' && state.status !== 'loading' && state.status !== 'error' && <FlatList ref={list} data={state.posts} keyExtractor={(post) => post.id} renderItem={renderItem} style={[{ flex: 1 }, bleed]}
      // A card is about a screen tall: a short window keeps few photos decoded, and the next page is asked for two screens early.
      initialNumToRender={3} maxToRenderPerBatch={3} windowSize={7} onEndReachedThreshold={2} onEndReached={onMore}
      refreshControl={<RefreshControl refreshing={state.status === 'refreshing'} onRefresh={onRefresh} />} showsVerticalScrollIndicator={false}
      contentContainerStyle={{ gap: tokens.spacing[3], paddingBottom: clearance }} ListEmptyComponent={empty}
      ListHeaderComponent={onLatest ? <View style={{ paddingHorizontal: GUTTER }}><Button compact variant="secondary" label={t('feed.latest')} onPress={onLatest} /></View> : undefined}
      ListFooterComponent={state.status === 'loadingMore' ? <PostSkeleton width={width} /> : state.next === null && state.posts.length > 0 ? <AppText tone="text2" align="center">{t('feed.end')}</AppText> : undefined} />}
    {notice && <View pointerEvents="box-none" style={{ position: 'absolute', left: GUTTER, right: GUTTER, bottom: clearance + tokens.spacing[2] }}><Toast key={notice} text={t(notice)} icon="warn" onHide={hideNotice} /></View>}
    <BottomSheet visible={editing !== null} title={t('feed.tiles.date')} onClose={() => setEditing(null)}>
      <DateWheel value={fromIsoDate(date)} onChange={(value) => setDate(toIsoDate(value))} minYear={1900} maxYear={2100} />
      <Button label={t('common.save')} disabled={!validDate(date)} onPress={() => { if (editing) void onEditDate(editing, date).then(() => setEditing(null)).catch(() => setNotice('feed.delete.err')); }} />
    </BottomSheet>
    {composing && <Composer initial={composing} date={todayIn(new Date().toISOString(), timeZone)} places={places} offline={offline} pick={pick} onPost={send} onClose={() => setComposing(null)} />}
    <Comments postId={openPost} me={me} nameOf={nameOf} offline={offline} api={comments} onCount={onCommentCount} onClose={() => setOpenPost(null)} />
  </Screen>;
}
