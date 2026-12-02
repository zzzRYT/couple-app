import * as Application from 'expo-application';
import { getAnalytics, logEvent, setConsent, setUserProperty as setGaUserProperty } from '@react-native-firebase/analytics';
import { PostHog, type PostHogOptions } from 'posthog-react-native';
import { analyticsEnvironment, POSTHOG_HOST, type AnalyticsEnvironment } from '../config/analytics';

type YesNo = 'yes' | 'no';
/**
 * Property values are string-literal unions or counts only, so a code, email, name or date cannot be typed in; counts are clamped to 0..COUNT_CAP.
 * The names are the PostHog ones, so the dual run (docs/analytics.md) compares like with like; gaEvent renames for GA4.
 */
export type AnalyticsEvents = {
  signup_completed: { method: 'apple' | 'email'; path: 'created_space' | 'joined_space' };
  invite_shared: { surface: 'invite_screen' | 'home_card'; method: 'share' | 'copy' };
  invite_opened: Record<string, never>;
  invite_accepted: { entry: 'link' | 'code' };
  couple_connected: { role: 'creator' | 'joiner' };
  anniversary_added: { kind: 'preset' | 'custom' };
  event_created: { nights: number };
  reaction_added: { target: 'event' };
  comment_added: { target: 'event' | 'post' };
  post_created: { photo_count: number; has_caption: YesNo; decorated: YesNo };
  feed_view_changed: { view: 'list' | 'tiles' };
  widget_opened: Record<string, never>;
};
export type UserProperties = { couple_state: 'solo' | 'connected' };
export const COUNT_CAP = 10;

/** GA4 recommended events where one fits (sign_up, share); every other event keeps its name. */
export function gaEvent(event: keyof AnalyticsEvents, properties: Record<string, string | number> = {}): { name: string; params: Record<string, string | number> } {
  const params = Object.fromEntries(Object.entries(properties).map(([key, value]) => [key, typeof value === 'number' ? Math.min(Math.max(Math.round(value), 0), COUNT_CAP) : value]));
  if (event === 'signup_completed') return { name: 'sign_up', params };
  if (event === 'invite_shared') return { name: 'share', params: { content_type: 'invite', ...params } };
  return { name: event, params };
}

export function postHogOptions(environment: AnalyticsEnvironment): PostHogOptions {
  return {
    host: POSTHOG_HOST, captureAppLifecycleEvents: true, enableSessionReplay: false, personProfiles: 'never', setDefaultPersonProperties: false, disableGeoip: true,
    preloadFeatureFlags: false, disableRemoteFeatureFlags: true, disableSurveys: true, capturePushNotificationSubscriptions: false, capturePushNotificationOpened: false, errorTracking: { autocapture: false },
    before_send: (event) => {
      // The SDK's `Application Opened` attaches the launch URL, which can be an invite link (/i/CODE, a bearer secret) or the auth callback carrying access tokens.
      const properties = { ...event.properties };
      delete properties.url; delete properties.$current_url;
      return { ...event, properties: { ...properties, environment } };
    },
  };
}

/** A binary built without GoogleService-Info.plist (docs/analytics.md) has no default Firebase app, so GA calls throw; it simply sends nothing to GA. */
function ga(send: (analytics: ReturnType<typeof getAnalytics>) => Promise<void> | void) {
  // The modular logEvent is typed void but returns the native call's promise; either way a failure stays here.
  try { void Promise.resolve(send(getAnalytics())).catch(() => undefined); } catch { /* no Firebase app in this build */ }
}

let client: PostHog | null = null;
let started = false;
export function startAnalytics() {
  if (started) return;
  started = true;
  // Ads are off in firebase.json too; denying them here as well keeps a later console mistake (an Ads link) from sending ad signals.
  ga((analytics) => setConsent(analytics, { analytics_storage: true, ad_storage: false, ad_user_data: false, ad_personalization: false }));
  const token = process.env.EXPO_PUBLIC_POSTHOG_TOKEN;
  if (token) client = new PostHog(token, postHogOptions(analyticsEnvironment(Application.applicationId)));
}

export function track<E extends keyof AnalyticsEvents>(event: E, ...properties: AnalyticsEvents[E] extends Record<string, never> ? [] : [AnalyticsEvents[E]]) {
  startAnalytics();
  client?.capture(event, properties[0]);
  const { name, params } = gaEvent(event, properties[0]);
  ga((analytics) => logEvent(analytics, name, params));
}

/** GA only: PostHog keeps no person profiles. */
export function setUserProperty<P extends keyof UserProperties>(name: P, value: UserProperties[P]) {
  startAnalytics();
  ga((analytics) => setGaUserProperty(analytics, name, value));
}
