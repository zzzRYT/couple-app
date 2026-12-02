import { PostHog } from 'posthog-react-native';
import * as firebase from '@react-native-firebase/analytics';
import { APP_IDENTITY } from '../../config/identity';
import { analyticsEnvironment, POSTHOG_HOST } from '../../config/analytics';
import { COUNT_CAP, gaEvent, postHogOptions, setUserProperty, track } from '../analytics';
jest.unmock('../analytics');
jest.mock('@react-native-firebase/analytics', () => ({ getAnalytics: jest.fn(() => ({ ga: true })), logEvent: jest.fn(async () => undefined), setConsent: jest.fn(async () => undefined), setUserProperty: jest.fn(async () => undefined) }));

type Sent = { batch: { event: string; properties: Record<string, unknown> }[] };
const inviteLink = 'https://aroom.jinjinstar.com/i/ABCD2345';
const token = 'phc_test';

it('sends the funnel without the launch URL, tagged with the environment, and asks for no flags or surveys', async () => {
  const fetch = jest.fn<Promise<unknown>, [string, { method: string; body?: string }]>(async () => ({ status: 200, ok: true, json: async () => ({}), text: async () => '{}' }));
  global.fetch = fetch as unknown as typeof global.fetch;
  const client = new PostHog(token, { ...postHogOptions('development'), persistence: 'memory', flushAt: 1, disableCompression: true });
  client.capture('Application Opened', { url: inviteLink, $current_url: inviteLink });
  client.capture('invite_shared', { surface: 'invite_screen', method: 'share' });
  await client.flush();
  await client.shutdown();
  const batches = fetch.mock.calls.filter(([url]) => url === `${POSTHOG_HOST}/batch/`);
  const events = batches.flatMap(([, init]) => (JSON.parse(init.body!) as Sent).batch);
  expect(events.map((event) => event.event)).toEqual(expect.arrayContaining(['Application Opened', 'invite_shared']));
  expect(events.find((event) => event.event === 'invite_shared')!.properties).toMatchObject({ surface: 'invite_screen', method: 'share' });
  for (const { properties } of events) {
    expect(properties.environment).toBe('development');
    expect(properties).not.toHaveProperty('url');
    expect(properties).not.toHaveProperty('$current_url');
  }
  for (const [url, init] of fetch.mock.calls) expect(`${url} ${init.body ?? ''}`).not.toContain('ABCD2345');
  // 4.84.3 always loads the remote config, a GET of the public project config that carries no event or device data. Nothing else may go out: no flags, no surveys.
  const others = fetch.mock.calls.filter(([url]) => url !== `${POSTHOG_HOST}/batch/`);
  expect(others.map(([url, init]) => [url, init.method, init.body])).toEqual([[`https://us-assets.i.posthog.com/array/${token}/config`, 'GET', undefined]]);
});

it('sends nothing from a build without a project token', () => {
  jest.isolateModules(() => {
    const PostHogClass = jest.fn();
    jest.doMock('posthog-react-native', () => ({ PostHog: PostHogClass }));
    const isolated = jest.requireActual<typeof import('../analytics')>('../analytics');
    delete process.env.EXPO_PUBLIC_POSTHOG_TOKEN;
    isolated.track('invite_opened');
    expect(PostHogClass).not.toHaveBeenCalled();
  });
});

it('calls only the store builds production', () => {
  expect(analyticsEnvironment(APP_IDENTITY.iosBundleId)).toBe('production');
  expect(analyticsEnvironment(APP_IDENTITY.androidApplicationId)).toBe('production');
  expect(analyticsEnvironment(APP_IDENTITY.devIosBundleId)).toBe('development');
  expect(analyticsEnvironment(APP_IDENTITY.devAndroidApplicationId)).toBe('development');
  expect(analyticsEnvironment(null)).toBe('development');
});

describe('GA4 (Firebase) during the PostHog dual run', () => {
  it('maps to GA4 recommended events where one fits and keeps every other name', () => {
    expect(gaEvent('signup_completed', { method: 'apple', path: 'joined_space' })).toEqual({ name: 'sign_up', params: { method: 'apple', path: 'joined_space' } });
    expect(gaEvent('invite_shared', { surface: 'home_card', method: 'copy' })).toEqual({ name: 'share', params: { content_type: 'invite', surface: 'home_card', method: 'copy' } });
    expect(gaEvent('invite_opened')).toEqual({ name: 'invite_opened', params: {} });
    expect(gaEvent('widget_opened')).toEqual({ name: 'widget_opened', params: {} });
    expect(gaEvent('couple_connected', { role: 'joiner' })).toEqual({ name: 'couple_connected', params: { role: 'joiner' } });
  });

  it('clamps counts so no id or timestamp can pass as a number', () => {
    expect(gaEvent('post_created', { photo_count: 3, has_caption: 'yes', decorated: 'no' }).params).toEqual({ photo_count: 3, has_caption: 'yes', decorated: 'no' });
    expect(gaEvent('event_created', { nights: 1733000000000 }).params).toEqual({ nights: COUNT_CAP });
    expect(gaEvent('event_created', { nights: -2 }).params).toEqual({ nights: 0 });
    expect(gaEvent('event_created', { nights: 2.6 }).params).toEqual({ nights: 3 });
  });

  it('keeps every name and parameter inside GA4 limits and off its reserved names', () => {
    const names = ['signup_completed', 'invite_shared', 'invite_opened', 'invite_accepted', 'couple_connected', 'anniversary_added', 'event_created', 'reaction_added', 'comment_added', 'post_created', 'feed_view_changed', 'widget_opened'] as const;
    const reserved = ['app_remove', 'first_open', 'session_start', 'screen_view', 'user_engagement', 'app_update', 'os_update', 'app_exception', 'error'];
    for (const event of names) {
      const { name } = gaEvent(event);
      expect(name).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
      expect(name).not.toMatch(/^(firebase_|google_|ga_|notification_)/);
      expect(reserved).not.toContain(name);
    }
  });

  it('sends each event to PostHog under its own name and to GA under the GA4 one', () => {
    jest.isolateModules(() => {
      const capture = jest.fn();
      jest.doMock('posthog-react-native', () => ({ PostHog: jest.fn(() => ({ capture })) }));
      process.env.EXPO_PUBLIC_POSTHOG_TOKEN = token;
      const isolated = jest.requireActual<typeof import('../analytics')>('../analytics');
      jest.mocked(firebase.logEvent).mockClear();
      isolated.track('signup_completed', { method: 'email', path: 'created_space' });
      isolated.track('widget_opened');
      expect(capture.mock.calls).toEqual([['signup_completed', { method: 'email', path: 'created_space' }], ['widget_opened', undefined]]);
      expect(jest.mocked(firebase.logEvent).mock.calls).toEqual([[{ ga: true }, 'sign_up', { method: 'email', path: 'created_space' }], [{ ga: true }, 'widget_opened', {}]]);
      delete process.env.EXPO_PUBLIC_POSTHOG_TOKEN;
    });
  });

  it('denies every ad consent once, before the first event', () => {
    jest.isolateModules(() => {
      const isolated = jest.requireActual<typeof import('../analytics')>('../analytics');
      jest.mocked(firebase.setConsent).mockClear();
      isolated.startAnalytics();
      isolated.track('invite_opened');
      expect(jest.mocked(firebase.setConsent).mock.calls).toEqual([[{ ga: true }, { analytics_storage: true, ad_storage: false, ad_user_data: false, ad_personalization: false }]]);
    });
  });

  it('sets user properties in GA only', () => {
    setUserProperty('couple_state', 'connected');
    expect(firebase.setUserProperty).toHaveBeenCalledWith({ ga: true }, 'couple_state', 'connected');
  });

  it('keeps the app running and PostHog sending in a build without GoogleService-Info.plist', () => {
    jest.isolateModules(() => {
      const capture = jest.fn();
      jest.doMock('posthog-react-native', () => ({ PostHog: jest.fn(() => ({ capture })) }));
      process.env.EXPO_PUBLIC_POSTHOG_TOKEN = token;
      jest.mocked(firebase.getAnalytics).mockImplementation(() => { throw new Error("No Firebase App '[DEFAULT]' has been created"); });
      const isolated = jest.requireActual<typeof import('../analytics')>('../analytics');
      expect(() => isolated.track('invite_opened')).not.toThrow();
      expect(() => isolated.setUserProperty('couple_state', 'solo')).not.toThrow();
      expect(capture).toHaveBeenCalledWith('invite_opened', undefined);
      jest.mocked(firebase.getAnalytics).mockImplementation(() => ({ ga: true }) as unknown as ReturnType<typeof firebase.getAnalytics>);
      delete process.env.EXPO_PUBLIC_POSTHOG_TOKEN;
    });
  });
});

export const rejectsFreeformProperties = () => {
  // @ts-expect-error an invite code is not an invite_shared property
  track('invite_shared', { surface: 'invite_screen', method: 'share', code: 'X' });
  // @ts-expect-error invite_opened carries no properties
  track('invite_opened', { code: 'X' });
  // @ts-expect-error a caption is not a post_created property
  track('post_created', { photo_count: 1, has_caption: 'yes', decorated: 'no', caption: 'hi' });
  // @ts-expect-error a count is a number, never a string
  track('event_created', { nights: 'two' });
  // @ts-expect-error only declared user properties exist
  setUserProperty('user_id', 'x');
};
