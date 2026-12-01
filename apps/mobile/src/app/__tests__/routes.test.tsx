import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
it('defines the expected auth, onboarding and four tab routes', () => {
  const app = resolve(__dirname, '..');
  expect(readdirSync(resolve(app, '(auth)'))).toEqual(expect.arrayContaining(['index.tsx', 'login.tsx']));
  expect(readdirSync(resolve(app, '(onboarding)'))).toEqual(expect.arrayContaining(['index.tsx', 'choose-space.tsx', 'create-space.tsx', 'join.tsx']));
  expect(readdirSync(app)).toContain('invite.tsx');
  expect(readdirSync(resolve(app, '(tabs)')).filter((name) => !name.startsWith('_')).sort()).toEqual(['calendar', 'feed.tsx', 'home.tsx', 'index.tsx', 'room.tsx', 'settings']);
});
it('keeps the end-space, report and ended-notice screens outside the tab group so the tab bar is hidden', () => {
  const app = resolve(__dirname, '..');
  expect(readdirSync(resolve(app, 'settings')).sort()).toEqual(['appearance.tsx', 'change-password.tsx', 'connect.tsx', 'delete-account.tsx', 'disconnect.tsx', 'end-space.tsx', 'language.tsx', 'me.tsx', 'notifications.tsx', 'report.tsx', 'reset-password.tsx', 'security.tsx', 'set-password.tsx', 'start-date.tsx']);
  expect(readdirSync(app)).toContain('ended.tsx');
  expect(readdirSync(resolve(app, '(tabs)/settings'))).toEqual(['index.tsx']);
});

it('V0-F11-AC-08 keeps the routes the widget links open', () => {
  const app = resolve(__dirname, '..');
  expect(readdirSync(resolve(app, '(tabs)'))).toContain('home.tsx');
  expect(readdirSync(resolve(app, 'anniversary'))).toContain('[key].tsx');
});

it('V0-F03-AC-05 registers the four tab triggers in order: home, calendar, feed, settings', () => {
  const layout = readFileSync(resolve(__dirname, '../(tabs)/_layout.tsx'), 'utf8');
  const names = [...layout.matchAll(/<NativeTabs\.Trigger name="([^"]+)"/g)].map((match) => match[1]);
  expect(names).toEqual(['home', 'calendar/index', 'feed', 'settings/index']);
});

it('V0-F19-AC-11 keeps the anniversary list, detail and edit routes outside the tab group', () => {
  const app = resolve(__dirname, '..');
  expect(readdirSync(app)).toEqual(expect.arrayContaining(['anniversaries.tsx', 'anniversary-edit.tsx']));
  expect(readdirSync(resolve(app, 'anniversary'))).toEqual(['[key].tsx']);
});

// Every URL the app answers, deep links and widget links included: moving or renaming a route file changes a URL.
const routeFiles = (dir: string, prefix = ''): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? (entry.name === '__tests__' ? [] : routeFiles(resolve(dir, entry.name), `${prefix}${entry.name}/`)) : [`${prefix}${entry.name}`]);
it('keeps every route file, so every URL stays the same', () => {
  expect(routeFiles(resolve(__dirname, '..')).sort()).toEqual([
    '(auth)/_layout.tsx', '(auth)/email-code.tsx', '(auth)/email-login.tsx', '(auth)/index.tsx', '(auth)/login.tsx', '(auth)/reset.tsx', '(auth)/signup.tsx',
    '(onboarding)/_layout.tsx', '(onboarding)/choose-space.tsx', '(onboarding)/create-space.tsx', '(onboarding)/index.tsx', '(onboarding)/join.tsx', '(onboarding)/profile.tsx',
    '(tabs)/_layout.tsx', '(tabs)/calendar/index.tsx', '(tabs)/feed.tsx', '(tabs)/home.tsx', '(tabs)/index.tsx', '(tabs)/room.tsx', '(tabs)/settings/index.tsx',
    '_layout.tsx', 'anniversaries.tsx', 'anniversary-edit.tsx', 'anniversary/[key].tsx', 'auth-callback.tsx', 'connect-code.tsx', 'connected.tsx', 'ended.tsx', 'event-edit.tsx',
    'i/[code].tsx', 'invite.tsx', 'invite/[code].tsx', 'join-has-space.tsx', 'new-password.tsx', 'notify-intro.tsx', 'prompt/consent.tsx', 'prompt/index.tsx', 'set-password-prompt.tsx',
    'settings/appearance.tsx', 'settings/change-password.tsx', 'settings/connect.tsx', 'settings/delete-account.tsx', 'settings/disconnect.tsx', 'settings/end-space.tsx',
    'settings/language.tsx', 'settings/me.tsx', 'settings/notifications.tsx', 'settings/report.tsx', 'settings/reset-password.tsx', 'settings/security.tsx',
    'settings/set-password.tsx', 'settings/start-date.tsx',
  ]);
});
// The root layout sets up native modules on import; splash.test.tsx renders it with those mocked.
it('gives every route file a screen component to render', () => {
  for (const file of routeFiles(resolve(__dirname, '..')).filter((name) => name !== '_layout.tsx')) expect([file, typeof jest.requireActual<{ default: unknown }>(resolve(__dirname, '..', file)).default]).toEqual([file, 'function']);
});
