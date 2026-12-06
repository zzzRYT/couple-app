import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { safeMetrics } from '../../../../test/render';
import { PlanetDock } from '../PlanetDock';

const items = [
  { id: 'home', label: 'Home', icon: 'room' as const },
  { id: 'star', label: 'Stars', icon: 'sparkle' as const, badge: true },
  { id: 'people', label: 'People', icon: 'people' as const },
  { id: 'photo', label: 'Photos', icon: 'image' as const },
];

it('exposes selected tabs, badge and selection actions above the supplied tab bar height', async () => {
  const onSelect = jest.fn();
  const screen = await render(<SafeAreaProvider initialMetrics={safeMetrics}><PlanetDock items={items} selected="home" onSelect={onSelect} tabBarHeight={90} /></SafeAreaProvider>);
  expect(screen.getByRole('tab', { name: 'Home', selected: true })).toBeTruthy();
  expect(screen.getByTestId('badge-star', { includeHiddenElements: true })).toBeTruthy();
  expect(StyleSheet.flatten(screen.getByTestId('planet-dock').props.style).bottom).toBe(102);
  await fireEvent.press(screen.getByRole('tab', { name: 'Stars' }));
  expect(onSelect).toHaveBeenCalledWith('star');
  await screen.rerender(<SafeAreaProvider initialMetrics={safeMetrics}><PlanetDock items={items} selected="home" onSelect={onSelect} hidden /></SafeAreaProvider>);
  expect(screen.queryByRole('tab', { name: 'Home' })).toBeNull();
});


it('uses safe-area clearance when the native tab height is unavailable', async () => {
  const screen = await render(<SafeAreaProvider initialMetrics={safeMetrics}><PlanetDock items={items} selected="home" onSelect={() => {}} /></SafeAreaProvider>);
  expect(StyleSheet.flatten(screen.getByTestId('planet-dock').props.style).bottom).toBe(95);
});
