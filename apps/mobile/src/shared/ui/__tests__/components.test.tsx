import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { safeMetrics } from '../../../../test/render';
import { Button, Card, TextField, Banner, Chip, Toast, Skeleton, SkeletonRegion, Dialog, BottomSheet, ListRow, OccupancyChip } from '../components';
it('exposes labelled controls', async () => {
  const onPress = jest.fn();
  const screen = await render(<><Button label="Continue" onPress={onPress} /><TextField label="Email" /><Banner text="Offline" kind="offline" /></>);
  const button = screen.getByRole('button', { name: 'Continue' });
  await fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Email')).toBeTruthy();
  expect(screen.getByRole('alert')).toBeTruthy();
});

it('draws the button face inside a 48pt touch area: 52 tall, 36 compact, radius 18, scaled labels', async () => {
  const noop = () => {};
  const screen = await render(<><Button label="Go" onPress={noop} /><Button compact label="Small" onPress={noop} /><Button variant="ghost" label="Skip" onPress={noop} /></>);
  for (const [name, height] of [['Go', 52], ['Small', 36], ['Skip', 52]] as const) {
    const touch = StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
    expect(touch.minHeight).toBeGreaterThanOrEqual(48);
    expect(touch.minWidth).toBeGreaterThanOrEqual(48);
    const label = screen.getByText(name);
    const text = StyleSheet.flatten(label.props.style);
    expect(text).toMatchObject(name === 'Small' ? { fontSize: 13, lineHeight: 17 } : { fontSize: 16, lineHeight: 21 });
    const face = StyleSheet.flatten(label.parent!.props.style);
    expect(face).toMatchObject({ minHeight: height, borderRadius: 18 });
    expect(2 * (Number(face.paddingVertical) + Number(face.borderWidth ?? 0)) + Number(text.lineHeight)).toBe(height);
  }
});

it('renders each shared primitive and names its actions', async () => {
  const noop = () => {};
  const screen = await render(<SafeAreaProvider initialMetrics={safeMetrics}><Chip label="Status" /><OccupancyChip label="Owner" /><Toast text="Saved" /><SkeletonRegion label="Loading" delay={0}><Skeleton /></SkeletonRegion><Dialog visible title="Confirm" onClose={noop}><Button label="OK" onPress={noop} /></Dialog><BottomSheet visible title="Details" onClose={noop}><ListRow label="Open" onPress={noop} /></BottomSheet></SafeAreaProvider>);
  expect(screen.getByLabelText('Status')).toBeTruthy();
  expect(screen.getByLabelText('Owner')).toBeTruthy();
  expect(screen.getByLabelText('Loading')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
  expect(screen.toJSON()).toMatchSnapshot();
});


it('groups rows without padding while keeping their actions accessible', async () => {
  const onPress = jest.fn();
  const screen = await render(<Card group><ListRow label="Open" onPress={onPress} /></Card>);
  await fireEvent.press(screen.getByRole('button', { name: 'Open' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});
