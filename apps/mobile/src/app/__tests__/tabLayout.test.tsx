import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactNode } from 'react';
import { renderWithI18n } from '../../../test/render';
import TabLayout from '../(tabs)/_layout';

type Asset = { testUri: string };
type IconProps = { src?: { default: Asset; selected: Asset }; sf?: unknown; renderingMode?: string; drawable?: string };
const mockIcons: IconProps[] = [];
const mockTriggers: { name: string; accessibilityLabel?: string }[] = [];
let mockPath = '/home'; let mockParams: { postId?: string } = {}; let mockHidden: boolean | undefined;
jest.mock('expo-router', () => ({ usePathname: () => mockPath, useGlobalSearchParams: () => mockParams }));
jest.mock('expo-router/native-tabs', () => {
  const NativeTabs = ({ children, hidden }: { children: ReactNode; hidden?: boolean }) => { mockHidden = hidden; return children; };
  NativeTabs.Trigger = Object.assign(({ children, name, accessibilityLabel }: { children: ReactNode; name: string; accessibilityLabel?: string }) => { mockTriggers.push({ name, accessibilityLabel }); return children; }, {
    Label: () => null,
    Icon: (props: IconProps) => { mockIcons.push(props); return null; },
  });
  return { NativeTabs };
});

it('V0-F03-AC-05 V0-F20-AC-01 draws the tab icons (house, calendar, stacked albums, sun-gear) as tinted template images, heavier when selected, and reads each tab as its place out of four', async () => {
  const screen = await renderWithI18n(<TabLayout />);
  const file = (asset: Asset) => asset.testUri.split('/').at(-1);
  expect(mockIcons.map((icon) => [file(icon.src!.default), file(icon.src!.selected), icon.renderingMode, icon.drawable, icon.sf])).toEqual([
    ['home.png', 'home-selected.png', 'template', 'home', undefined],
    ['calendar.png', 'calendar-selected.png', 'template', 'calendar', undefined],
    ['feed.png', 'feed-selected.png', 'template', undefined, undefined],
    ['settings.png', 'settings-selected.png', 'template', 'settings', undefined],
  ]);
  expect(mockTriggers.map((trigger) => trigger.accessibilityLabel)).toEqual(['tab.home', 'tab.cal', 'feed.title', 'tab.settings'].map((key, index) => screen.t('a11y.tab', { name: screen.t(key), total: 4, n: index + 1, sel: index === 0 ? screen.t('a11y.tab.sel') : '' })));
});

it('V0-F03-AC-05 ships every tab glyph at the 25 pt tab size for 1x, 2x and 3x screens', () => {
  const width = (name: string) => readFileSync(join(__dirname, '../../../assets/tabs', name)).readUInt32BE(16);
  for (const glyph of ['home', 'home-selected', 'calendar', 'calendar-selected', 'feed', 'feed-selected', 'settings', 'settings-selected']) {
    expect([width(`${glyph}.png`), width(`${glyph}@2x.png`), width(`${glyph}@3x.png`)]).toEqual([25, 50, 75]);
  }
});

it('V0-F20-AC-01 keeps the tab bar on the feed tab and hides it only while one post is open', async () => {
  await renderWithI18n(<TabLayout />);
  expect(mockHidden).toBe(false);
  mockPath = '/feed';
  await renderWithI18n(<TabLayout />);
  expect(mockHidden).toBe(false);
  mockParams = { postId: 'p1' };
  await renderWithI18n(<TabLayout />);
  expect(mockHidden).toBe(true);
  mockPath = '/home';
  await renderWithI18n(<TabLayout />);
  expect(mockHidden).toBe(false);
  mockParams = {};
});
