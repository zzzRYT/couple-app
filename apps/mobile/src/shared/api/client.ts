import type { Api } from './api';
import { routes } from './routes';
import { reusePhotoUrls } from './photoUrls';
import type { Reauth } from '../auth/reauth';
export type Locale = 'ko-KR' | 'en-US' | 'ja-JP';
export type SceneDocument = { schemaVersion: 1; canvasProfile: 'room-portrait-v1'; objects: SceneObject[]; texts: SceneText[] };
export type SceneObject = { assetId: string; x: number; y: number; width: number; height: number; rotationDeg: number; zIndex: number; opacity: number; flipX?: boolean };
export type SceneText = { text: string; x: number; y: number; width: number; height: number; rotationDeg: number; zIndex: number; styleToken: 'text.primary' | 'text.accent' | 'text.soft' };
export type RoomPresentation = { schemaVersion: 1; visible: boolean; x: number; y: number; width: number; height: number; styleToken: string; textScale: number; surfaceToken?: string };
export type RoomThemeDocument = { schemaVersion: 1; mode: 'day' | 'night' | 'follow_time'; timeZone: string; day: unknown; night: unknown };
/** `warnAt`, `idleSeconds` and `warnSeconds` come from the server settings; a lease read from an older server lacks them. */
export type PromptSession = { sessionId: string; ownerUserId: string; expiresAt: string; status: 'occupied' | 'released' | 'expired'; warnAt?: string; idleSeconds?: number; warnSeconds?: number };
export type Birthday = { month: number; day: number };
export type CustomAnniversary = { id: string; title: string; memo: string | null; date: string; repeat: 'yearly' | 'once'; createdBy: string | null; createdAt: string; updatedBy: string | null; updatedAt: string; version: number; presetId?: string | null };
export type AnniversaryFields = Pick<CustomAnniversary, 'title' | 'memo' | 'date' | 'repeat'>;
/** Wall-clock times in the space time zone; no `time` means all-day, which allows only the `none`, `at` and `1d` alerts. */
export type EventAlert = 'none' | 'at' | '5m' | '15m' | '30m' | '1h' | '1d';
export type CalendarEvent = { id: string; title: string; date: string; /** Last day of a multi-day event; null = one day. A server from before multi-day events sends none. */ endDate: string | null; time: string | null; endTime: string | null; alert: EventAlert; /** Whose plan it is; null = 함께. */ ownerId: string | null; createdBy: string | null; createdAt: string; updatedBy: string | null; updatedAt: string; version: number };
export type EventFields = Pick<CalendarEvent, 'title' | 'date' | 'endDate' | 'time' | 'endTime' | 'alert' | 'ownerId'>;
/** One flat thread per event; `createdBy` is null once the writer's account is gone. */
export type EventReaction = { eventId: string; emoji: string; createdBy: string };
export type EventComment = { id: string; eventId: string; body: string; createdBy: string | null; createdAt: string };
export type Snapshot = {
  space: { spaceId: string; status: 'active'; anniversaryDate: string; timeZone: string; memberCount: number; updatedAt: string; invitation: { status: string; expiresAt: string } | null; anniversaryChangedBy: string | null; anniversaryChangedAt: string | null };
  features: { generation: boolean; generatedRender: boolean }; versionNumber: number; sceneDocument: SceneDocument; roomPresentation: RoomPresentation; roomThemeDocument: RoomThemeDocument;
  promptSession: PromptSession | null; catalogVersion: number | string; serverTime: string; members: { userId: string; aiConsentState: 'not_given' | 'granted' | 'revoked'; displayName: string | null; birthday: Birthday | null; hasBirthday: boolean; photo?: string | null }[]; me: { userId: string; displayName: string | null; birthday: (Birthday & { year: number | null }) | null; photo?: string | null }; anniversaries: CustomAnniversary[]; events: CalendarEvent[]; eventComments: EventComment[]; eventReactions: EventReaction[];
};
export type HomeCover = { status: 'none' | 'ready'; version: number; signedUrl?: string; signedUrlExpiresAt?: string; crop?: { x: number; y: number; width: number; height: number }; uploadedBy: string | null; updatedAt: string | null };
export type FeedWeather = 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'windy';
export type FeedMood = 'happy' | 'love' | 'calm' | 'excited' | 'tired' | 'sad';
export type FeedPhoto = { url: string; width: number; height: number };
/**
 * Photo URLs are signed and expire within hours; `next` is the cursor of the following page, null at the end.
 * `photoUrl`, `width` and `height` are the first photo's, and `thumbUrl` is a small copy of it for tiles and rows (the full photo when the post has none); `photos` and the fields after it are missing from a server older than several-photo posts.
 */
export type FeedPost = { id: string; authorId: string | null; caption: string; photoUrl: string; thumbUrl?: string; width: number; height: number; createdAt: string; postDate: string; likeCount: number; likedByMe: boolean; commentCount: number;
  photos?: FeedPhoto[]; tags?: string[]; place?: string | null; weather?: FeedWeather | null; mood?: FeedMood | null };
export type FeedPostFields = { caption: string; postDate: string; tags: string[]; place: string | null; weather: FeedWeather | null; mood: FeedMood | null };
/** One upload per photo, in order: a URL to PUT the JPEG to (R2), or a single-use token for the Storage bucket when the server has no R2. */
export type FeedUpload = { path: string; token?: string; url?: string };
export type FeedUploads = { id: string; bucket: string; uploads: FeedUpload[]; thumb?: FeedUpload };
export type FeedPage = { posts: FeedPost[]; next: string | null };
export type FeedComment = { id: string; authorId: string | null; body: string; createdAt: string };
export type MySpace = { active: { spaceId: string } | null; ended: { kind: 'ended' | 'disconnect' | 'account_deleted'; by: 'me' | 'partner'; at: string } | null };
export type Preview = { previewId: string; sceneDocument: SceneDocument; roomPresentation: RoomPresentation; roomThemeDocument: RoomThemeDocument; expiresAt: string; baseVersion?: number; placed?: number; requested?: number };
export type MilestoneItem = { key: string; kind: 'day' | 'anniversary'; milestoneDate: string; days?: number | null; anniversaryN?: number | null };
export type MilestoneCelebration = MilestoneItem & { id: string; daysAgo: number; seenByMe: boolean; presetAvailable: boolean; presetId: 'milestone-day' | 'milestone-anniversary' };
export type MilestoneResponse = { dayCount: number | null; timezone: string | null; celebration: MilestoneCelebration | null; upcoming: MilestoneItem[] };
export type Message = { id: string; kind: 'user_prompt' | 'preview' | 'status'; authorUserId: string | null; bodyText: string | null; previewId: string | null; state: string | null; stage?: 'generating' | 'repairing' | null; createdAt: string };
export type ReportTarget = 'partner' | 'shared_text' | 'room_scene';
export type ReportReason = 'harass' | 'inappropriate' | 'privacy' | 'other';
export type ReportInput = { target: ReportTarget; reason: ReportReason; detail?: string; messageId?: string };
export type Conversation = { messages: Message[]; session: PromptSession | null; currentPreview: Preview | null; serverTime?: string };
/** Generation can take a while; past this the app stops waiting and asks the server what happened. */
export const GENERATION_TIMEOUT_MS = 75_000;
const stablePage = async (page: FeedPage): Promise<FeedPage> => ({ ...page, posts: await reusePhotoUrls(page.posts) });
export function createClient(api: Api) {
  return {
    createSpace: (anniversaryDate: string, timeZone: string) => api.json<{ spaceId: string; memberCount: number }>(routes.createSpace(), { method: 'POST', body: { anniversaryDate, timeZone } }),
    mySpace: () => api.json<MySpace>(routes.mySpace()),
    // A server without the calendar (or comment) migration sends no events (or comments).
    snapshot: async (spaceId: string) => { const snapshot = await api.json<Snapshot>(routes.snapshot(spaceId)); return { ...snapshot, events: snapshot.events ?? [], eventComments: snapshot.eventComments ?? [], eventReactions: snapshot.eventReactions ?? [] }; },
    endSpace: (spaceId: string) => api.json<{ status: 'ended' }>(routes.endSpace(spaceId), { method: 'POST', body: { confirm: true } }),
    /** The screen says "disconnect"; the contract endpoint is still `block`. */
    disconnect: (spaceId: string) => api.json<{ status: 'ended' }>(routes.disconnect(spaceId), { method: 'POST', body: { confirm: true } }),
    ackEnded: () => api.json<void>(routes.ackEnded(), { method: 'POST', body: {} }),
    submitReport: (spaceId: string, input: ReportInput) => api.json<{ reportId: string }>(routes.report(spaceId), { method: 'POST', body: input }),
    updateAnniversary: (spaceId: string, anniversaryDate: string, expectedUpdatedAt: string) => api.json<{ anniversaryDate: string; updatedAt: string; milestonesReset: string[] }>(routes.anniversary(spaceId), { method: 'PATCH', body: { anniversaryDate, expectedUpdatedAt } }),
    createAnniversary: (spaceId: string, fields: AnniversaryFields & { presetId?: string }, idempotencyKey: string) => api.json<CustomAnniversary>(routes.anniversaries(spaceId), { method: 'POST', body: fields, keyInBody: true, idempotencyKey }),
    updateAnniversaryItem: (spaceId: string, id: string, fields: AnniversaryFields, expectedVersion: number, idempotencyKey: string) => api.json<CustomAnniversary>(routes.anniversaryItem(spaceId, id), { method: 'PATCH', body: { ...fields, expectedVersion }, keyInBody: true, idempotencyKey }),
    createEvent: (spaceId: string, fields: EventFields, idempotencyKey: string) => api.json<CalendarEvent>(routes.events(spaceId), { method: 'POST', body: fields, keyInBody: true, idempotencyKey }),
    updateEvent: (spaceId: string, id: string, fields: EventFields, expectedVersion: number, idempotencyKey: string) => api.json<CalendarEvent>(routes.eventItem(spaceId, id), { method: 'PATCH', body: { ...fields, expectedVersion }, keyInBody: true, idempotencyKey }),
    deleteEvent: (spaceId: string, id: string, expectedVersion: number, idempotencyKey: string) => api.json<void>(routes.eventItem(spaceId, id), { method: 'DELETE', body: { expectedVersion }, keyInBody: true, idempotencyKey }),
    toggleEventReaction: (spaceId: string, eventId: string, emoji: string, idempotencyKey: string) => api.json<void>(routes.eventReactions(spaceId, eventId), { method: 'POST', body: { emoji }, keyInBody: true, idempotencyKey }),
    createEventComment: (spaceId: string, eventId: string, body: string, idempotencyKey: string) => api.json<EventComment>(routes.eventComments(spaceId, eventId), { method: 'POST', body: { body }, keyInBody: true, idempotencyKey }),
    deleteEventComment: (spaceId: string, eventId: string, commentId: string, idempotencyKey: string) => api.json<void>(routes.eventComment(spaceId, eventId, commentId), { method: 'DELETE', body: {}, keyInBody: true, idempotencyKey }),
    deleteAnniversaryItem: (spaceId: string, id: string, expectedVersion: number, idempotencyKey: string) => api.json<void>(routes.anniversaryItem(spaceId, id), { method: 'DELETE', body: { expectedVersion }, keyInBody: true, idempotencyKey }),
    updateRoomMode: (spaceId: string, mode: RoomThemeDocument['mode'], timeZone: string, expectedCurrentVersion: number) => api.json<{ versionNumber: number; mode: RoomThemeDocument['mode']; timeZone: string }>(routes.roomMode(spaceId), { method: 'PATCH', body: { mode, timeZone, expectedCurrentVersion }, keyInBody: true }),
    createInvitation: (spaceId: string) => api.json<{ invitationId: string; code: string; expiresAt: string }>(routes.createInvitation(spaceId), { method: 'POST', body: { expiresInSeconds: 86400 } }),
    previewInvitation: (code: string) => api.json<{ anniversaryDate: string; memberCount: number; displayName: string | null; timeZone: string }>(routes.previewInvitation(), { method: 'POST', body: { code } }),
    acceptInvitation: (code: string) => api.json<{ spaceId: string; memberCount: number }>(routes.acceptInvitation(), { method: 'POST', body: { code } }),
    preferences: () => api.json<{ locale: Locale | null; uiTheme: 'system' | 'light' | 'dark' }>(routes.preferences()),
    savePreferences: (locale: Locale | null, uiTheme: 'system' | 'light' | 'dark') => api.json<void>(routes.preferences(), { method: 'PATCH', body: { locale, uiTheme } }),
    saveMemberProfile: (displayName: string, birthday: (Birthday & { year: number | null }) | null) => api.json<{ displayName: string; birthday: (Birthday & { year: number | null }) | null }>(routes.memberProfile(), { method: 'PUT', body: { displayName, birthday }, keyInBody: true }),
    /** `image` is a base64 JPEG without the `data:` prefix. */
    saveProfilePhoto: (image: string) => api.json<void>(routes.profilePhoto(), { method: 'PUT', body: { image }, keyInBody: true }),
    removeProfilePhoto: () => api.json<void>(routes.profilePhoto(), { method: 'DELETE', body: {}, keyInBody: true }),
    updateTimeZone: (spaceId: string, timeZone: string, expectedUpdatedAt: string) => api.json<{ timeZone: string; updatedAt: string }>(routes.timeZone(spaceId), { method: 'PATCH', body: { timeZone, expectedUpdatedAt }, keyInBody: true }),
    conversation: (spaceId: string) => api.json<Conversation>(routes.conversation(spaceId)),
    acquire: (spaceId: string) => api.json<PromptSession>(routes.acquire(spaceId), { method: 'POST', body: {}, keyInBody: true }),
    heartbeat: (spaceId: string, sessionId: string) => api.json<PromptSession>(routes.session(spaceId, sessionId, 'heartbeat'), { method: 'POST', body: {} }),
    takeover: (spaceId: string, sessionId: string, expectedOwnerUserId: string) => api.json<PromptSession>(routes.session(spaceId, sessionId, 'takeover'), { method: 'POST', body: { expectedOwnerUserId }, keyInBody: true }),
    release: (spaceId: string, sessionId: string) => api.json<void>(routes.session(spaceId, sessionId, 'release'), { method: 'POST', body: { reason: 'cancel' } }),
    undo: (spaceId: string, sessionId: string, expectedPreviewId: string) => api.json<{ previewId: string | null }>(routes.session(spaceId, sessionId, 'undo'), { method: 'POST', body: { expectedPreviewId }, keyInBody: true }),
    setConsent: (spaceId: string, state: 'granted' | 'revoked') => api.json<void>(routes.consent(spaceId), { method: 'PUT', body: { state, noticeVersion: 'ai-overseas-v1' } }),
    requestPreview: (spaceId: string, prompt: string, sessionId: string, baseVersion: number) => api.json<Preview>(routes.previews(spaceId), { method: 'POST', body: { prompt, sessionId, baseVersion }, keyInBody: true, retries: 0, timeoutMs: GENERATION_TIMEOUT_MS }),
    confirmPreview: (spaceId: string, previewId: string, sessionId: string, baseVersion: number) => api.json<{ appliedVersion: number; source: 'prompt' | 'milestone_preset'; updatedAt: string }>(routes.confirmPreview(spaceId, previewId), { method: 'POST', body: { baseVersion, sessionId }, keyInBody: true }),
    cancelPreview: (spaceId: string, previewId: string, sessionId: string) => api.json<void>(routes.cancelPreview(spaceId, previewId, sessionId), { method: 'DELETE' }),
    mascotRecall: (spaceId: string, expectedVersion: number) => api.json<{ versionNumber: number }>(routes.mascotRecall(spaceId), { method: 'POST', body: { expectedVersion }, keyInBody: true }),
    milestones: (spaceId: string) => api.json<MilestoneResponse>(routes.milestones(spaceId)),
    milestoneSeen: (spaceId: string, celebrationId: string, via: 'home' | 'room') => api.json<void>(routes.milestoneSeen(spaceId, celebrationId), { method: 'POST', body: { via }, keyInBody: true }),
    milestonePreview: (spaceId: string, sessionId: string, celebrationId: string, locale: Locale) => api.json<Preview & { placed: number; requested: number }>(routes.milestonePreview(spaceId, sessionId), { method: 'POST', body: { celebrationId, locale }, keyInBody: true }),
    homeCover: (spaceId: string) => api.json<HomeCover>(routes.homeCover(spaceId)),
    homeCoverUploadUrl: (spaceId: string, contentType: string, byteSize: number) => api.json<{ uploadId: string; uploadUrl: string; expiresAt: string }>(routes.homeCoverUploadUrl(spaceId), { method: 'POST', body: { contentType, byteSize }, keyInBody: true }),
    finishHomeCoverUpload: (spaceId: string, uploadId: string, crop: { x: number; y: number; width: number; height: number }) => api.json<HomeCover>(routes.homeCover(spaceId), { method: 'PUT', body: { uploadId, crop }, keyInBody: true }),
    removeHomeCover: (spaceId: string) => api.json<void>(routes.homeCover(spaceId), { method: 'DELETE', body: {}, keyInBody: true }),
    feedConsent: () => api.json<{ granted: boolean }>(routes.feedConsent),
    grantFeedConsent: () => api.json<{ granted: boolean }>(routes.feedConsent, { method: 'PUT', body: { notice: 'feed-photo-v1' } }),
    feedPosts: (spaceId: string, limit: number, before?: string | null) => api.json<FeedPage>(routes.feedPosts(spaceId, limit, before)).then(stablePage),
    datedFeedPosts: (spaceId: string, limit: number, before?: string | null, month?: string | null) => api.json<FeedPage>(`${routes.feedPosts(spaceId, limit, before)}&order=date${month ? `&month=${encodeURIComponent(month)}` : ''}`).then(stablePage),
    /** Starts a post of `photoCount` photos; it stays hidden until `finishFeedPost` after the uploads. */
    startFeedPost: (spaceId: string, fields: FeedPostFields, photoCount: number, idempotencyKey: string) => api.json<FeedUploads>(routes.feedPosts(spaceId), { method: 'POST', body: { ...fields, photoCount, uploadUrls: true }, idempotencyKey }),
    finishFeedPost: (spaceId: string, postId: string, idempotencyKey: string) => api.json<FeedPost>(routes.feedPostReady(spaceId, postId), { method: 'POST', body: {}, idempotencyKey, timeoutMs: 60_000 }),
    updateFeedPostDate: async (spaceId: string, postId: string, postDate: string) => (await reusePhotoUrls([await api.json<FeedPost>(routes.feedPost(spaceId, postId), { method: 'PATCH', body: { postDate } })]))[0]!,
    deleteFeedPost: (spaceId: string, postId: string) => api.json<void>(routes.feedPost(spaceId, postId), { method: 'DELETE' }),
    setFeedLike: (spaceId: string, postId: string, liked: boolean) => api.json<{ likeCount: number; likedByMe: boolean }>(routes.feedLike(spaceId, postId), { method: liked ? 'PUT' : 'DELETE' }),
    feedComments: (spaceId: string, postId: string) => api.json<{ comments: FeedComment[] }>(routes.feedComments(spaceId, postId)),
    createFeedComment: (spaceId: string, postId: string, body: string, idempotencyKey: string) => api.json<FeedComment>(routes.feedComments(spaceId, postId), { method: 'POST', body: { body }, idempotencyKey }),
    deleteFeedComment: (spaceId: string, postId: string, commentId: string) => api.json<void>(routes.feedComment(spaceId, postId, commentId), { method: 'DELETE' }),
    /** No automatic retry: a resent request after acceptance only meets a revoked session. */
    deleteAccount: (reauth: Reauth) => api.json<{ state: 'requested' }>(routes.deleteAccount(), { method: 'POST', body: { confirm: true, reauth }, retries: 0 }),
    storeAppleToken: (authorizationCode: string) => api.json<{ stored: boolean }>(routes.appleToken(), { method: 'POST', body: { authorizationCode }, retries: 0 }),
    passwordConfig: () => api.json<{ mail: boolean }>(routes.passwordConfig(), { timeoutMs: 8000 }),
    // Each password call runs once: a retry would spend another of the five attempts.
    passwordLogin: (email: string, password: string) => api.json<{ accessToken: string; refreshToken: string }>(routes.passwordLogin(), { method: 'POST', body: { email, password }, retries: 0 }),
    passwordSignup: (email: string, password: string, redirectTo: string) => api.json<{ state: 'sent' }>(routes.passwordSignup(), { method: 'POST', body: { email, password, termsAccepted: true, redirectTo }, retries: 0 }),
    passwordState: () => api.json<{ hasPassword: boolean; promptSeen: boolean; email: string | null }>(routes.passwordState()),
    passwordVerify: (password: string) => api.json<{ accessToken: string; refreshToken: string }>(routes.passwordVerify(), { method: 'POST', body: { password }, retries: 0 }),
    setPassword: (newPassword: string, currentPassword?: string) => api.json<{ state: 'saved' }>(routes.passwordSet(), { method: 'POST', body: { newPassword, ...(currentPassword === undefined ? {} : { currentPassword }) }, retries: 0 }),
    passwordPromptSeen: () => api.json<{ state: 'seen' }>(routes.passwordPromptSeen(), { method: 'POST', retries: 0 }),
  };
}
export type Client = ReturnType<typeof createClient>;
