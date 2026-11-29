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
