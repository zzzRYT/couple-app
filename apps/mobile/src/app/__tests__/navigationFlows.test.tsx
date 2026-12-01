import { Text } from 'react-native';
import { router, Stack, Tabs } from 'expo-router';
import { act, renderRouter, testRouter, waitFor } from 'expo-router/testing-library';

const screen = (name: string) => () => <Text>{name}</Text>;
const tabsLayout = () => <Tabs><Tabs.Screen name="home" /><Tabs.Screen name="calendar/index" /><Tabs.Screen name="feed" /><Tabs.Screen name="room" /><Tabs.Screen name="settings/index" /></Tabs>;
const routes = {
  _layout: () => <Stack />,
  '(auth)/_layout': () => <Stack />,
  '(auth)/index': screen('intro'),
  '(auth)/login': screen('login'),
  '(auth)/email-code': screen('code'),
  '(onboarding)/_layout': () => <Stack />,
  '(onboarding)/index': screen('choice'),
  '(onboarding)/choose-space': screen('choice'),
  '(onboarding)/create-space': screen('create'),
  '(onboarding)/join': screen('join'),
  '(tabs)/_layout': tabsLayout,
  '(tabs)/index': screen('home'),
  '(tabs)/home': screen('home'),
  '(tabs)/calendar/index': screen('calendar'),
  '(tabs)/feed': screen('feed'),
  anniversaries: screen('anniversaries'),
  '(tabs)/room': screen('room'),
  'event-edit': screen('event edit'),
  'anniversary-edit': screen('anniversary edit'),
  'anniversary/[key]': screen('anniversary'),
  '(tabs)/settings/index': screen('settings'),
  invite: screen('invite'),
  'settings/connect': screen('connect'),
  'prompt/index': screen('prompt'),
};

type NavState = { routes?: { name: string; state?: NavState }[] };
function countTabs(state: NavState | undefined): number {
  return (state?.routes ?? []).reduce((total, route) => total + (route.name === '(tabs)' ? 1 : 0) + countTabs(route.state), 0);
}

const cases = [
  { name: '1 signed-out start after a session expiry has no back', start: '/login', actions: [], back: false, tabs: 0, path: '/login' },
  { name: '2 sign-in success discards auth history', start: '/login', actions: [['push', '/email-code'], ['replace', '/home']], back: false, tabs: 1, path: '/home' },
  { name: '3 created space then invite keeps Home below it', start: '/choose-space', actions: [['push', '/create-space'], ['replace', '/home'], ['push', '/invite']], back: true, tabs: 1, path: '/invite' },
  { name: '4 invite later returns to one Home root', start: '/home', actions: [['push', '/invite'], ['back']], back: false, tabs: 1, path: '/home' },
  { name: '5 Home opens invite above the existing tabs', start: '/home', actions: [['push', '/invite']], back: true, tabs: 1, path: '/invite' },
  { name: '6 invite close does not add a second tabs navigator', start: '/home', actions: [['push', '/invite'], ['back']], back: false, tabs: 1, path: '/home' },
  { name: '7 logout removes the previous tabs tree', start: '/home', actions: [['replace', '/login']], back: false, tabs: 0, path: '/login' },
  { name: '8 re-login starts a clean tabs tree', start: '/home', actions: [['replace', '/login'], ['replace', '/home']], back: false, tabs: 1, path: '/home' },
  { name: '9 clean logout has no back stack', start: '/settings', actions: [['replace', '/login']], back: false, tabs: 0, path: '/login' },
  { name: '10 warm invite link backs to Home', start: '/home', actions: [['push', '/join'], ['back']], back: false, tabs: 1, path: '/home' },
  { name: '11 cold invite Join back goes to choice anchor', start: '/join', actions: [['dismissTo', '/choose-space']], back: false, tabs: 0, path: '/choose-space' },
  { name: '12 cold email code returns safely to login', start: '/email-code', actions: [['dismissTo', '/login']], back: false, tabs: 0, path: '/login' },
  { name: '13 create with empty history returns to choice', start: '/create-space', actions: [['dismissTo', '/choose-space']], back: false, tabs: 0, path: '/choose-space' },
  { name: '14 repeated prompt navigation resolves to one modal route', start: '/room', actions: [['navigate', '/prompt'], ['navigate', '/prompt']], back: true, tabs: 1, path: '/prompt' },
  { name: '15 invite opened from Settings › Connect waits at Home', start: '/settings', actions: [['push', '/settings/connect'], ['push', '/invite'], ['dismissTo', '/home']], back: false, tabs: 1, path: '/home' },
  // The edit sheets and the detail sit above the tabs; replace there stacked one more tabs tree per save (the calendar pile-up).
  { name: '16 saving two events returns to the one calendar tab', start: '/calendar', actions: [['push', '/event-edit'], ['dismissTo', '/calendar'], ['push', '/event-edit'], ['dismissTo', '/calendar']], back: true, tabs: 1, path: '/calendar' },
  // The anniversaries list is a screen pushed from the calendar or home; saving or deleting lands on the one list, with the tabs still below it.
  { name: '17 saving from an anniversary detail returns to the one anniversaries list', start: '/calendar', actions: [['push', '/anniversaries'], ['push', '/anniversary/x'], ['push', '/anniversary-edit'], ['dismissTo', '/anniversaries'], ['back']], back: true, tabs: 1, path: '/calendar' },
  { name: '18 deleting from an anniversary detail returns to the one anniversaries list', start: '/calendar', actions: [['push', '/anniversaries'], ['push', '/anniversary/x'], ['dismissTo', '/anniversaries']], back: true, tabs: 1, path: '/anniversaries' },
  { name: '19 saving or deleting an anniversary opened from a calendar day leaves the list over the calendar, with no detail under it', start: '/calendar', actions: [['push', '/anniversary/x'], ['push', '/anniversary-edit'], ['dismissAll'], ['push', '/anniversaries'], ['back']], back: true, tabs: 1, path: '/calendar' },
  { name: '20 a calendar post opens the feed tab without stacking a screen', start: '/calendar', actions: [['navigate', '/feed?at=x']], back: true, tabs: 1, path: '/feed' },
] as const;

it.each(cases)('$name', async ({ start, actions, back, tabs, path }) => {
  const result = await renderRouter(routes, { initialUrl: start });
  for (const [method, target] of actions) {
    if (method === 'back') await testRouter.back();
    else if (method === 'dismissTo') await act(async () => { router.dismissTo(target!); });
    else if (method === 'dismissAll') await act(async () => { router.dismissAll(); });
    else if (method === 'push') await testRouter.push(target!);
    else if (method === 'replace') await testRouter.replace(target!);
    else await testRouter.navigate(target!);
  }
  await waitFor(() => expect(result.getPathname()).toBe(path));
  expect(testRouter.canGoBack()).toBe(back);
  expect(countTabs(result.getRouterState() as NavState)).toBe(tabs);
});
