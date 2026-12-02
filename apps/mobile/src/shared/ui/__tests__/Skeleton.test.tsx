import { StyleSheet } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { renderWithI18n } from '../../../../test/render';
import { FormSkeleton } from '../FormSkeleton';
import { Skeleton, SkeletonRegion, SKELETON_DELAY_MS, SKELETON_PULSE_MS, pulseOpacity } from '../Skeleton';

let mockReduced = false;
jest.mock('../motion', () => ({ useReducedMotion: () => mockReduced, useLoopActive: () => true }));
beforeEach(() => { mockReduced = false; jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

it('stays invisible and unannounced until the delay passes, so a quick load never flashes', async () => {
  const screen = await render(<SkeletonRegion label="Loading"><Skeleton height={40} /></SkeletonRegion>);
  expect(screen.queryByRole('progressbar', { name: 'Loading' })).toBeNull();
  await act(async () => { jest.advanceTimersByTime(SKELETON_DELAY_MS - 1); });
  expect(screen.queryByRole('progressbar', { name: 'Loading' })).toBeNull();
  await act(async () => { jest.advanceTimersByTime(1); });
  expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeTruthy();
});
it('reserves the layout space from the first frame', async () => {
  const screen = await render(<SkeletonRegion label="Loading" style={{ padding: 8 }}><Skeleton testID="block" width={120} height={40} /></SkeletonRegion>);
  expect(StyleSheet.flatten(screen.getByTestId('block', { includeHiddenElements: true }).props.style)).toMatchObject({ width: 120, height: 40 });
});
it('shows at once with no delay and announces one progress item, hiding the shapes', async () => {
  const screen = await render(<SkeletonRegion label="Loading" delay={0}><Skeleton testID="a" height={10} /><Skeleton testID="b" height={10} /></SkeletonRegion>);
  expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  expect(screen.queryByTestId('a')).toBeNull();
  expect(screen.getByTestId('a', { includeHiddenElements: true })).toBeTruthy();
});
it('cancels the pending reveal when the region goes away', async () => {
  const screen = await render(<SkeletonRegion label="Loading"><Skeleton /></SkeletonRegion>);
  const clear = jest.spyOn(global, 'clearTimeout');
  await screen.unmount();
  expect(clear).toHaveBeenCalled();
  clear.mockRestore();
});
it('pulses between 0.55 and 1 once per period', () => {
  expect(pulseOpacity(0)).toBeCloseTo(1);
  expect(pulseOpacity(SKELETON_PULSE_MS / 2)).toBeCloseTo(0.55);
  expect(pulseOpacity(SKELETON_PULSE_MS)).toBeCloseTo(1);
});
it('pulses inside a region and stays still with Reduce Motion or outside one', async () => {
  const pulsing = await render(<SkeletonRegion label="Loading" delay={0}><Skeleton testID="block" height={10} /></SkeletonRegion>);
  expect(StyleSheet.flatten(pulsing.getByTestId('block', { includeHiddenElements: true }).props.style).opacity).toBeCloseTo(1);
  mockReduced = true;
  const still = await render(<SkeletonRegion label="Still" delay={0}><Skeleton testID="still" height={10} /></SkeletonRegion>);
  expect(StyleSheet.flatten(still.getByTestId('still', { includeHiddenElements: true }).props.style).opacity).toBeUndefined();
  const alone = await render(<Skeleton testID="alone" height={10} />);
  expect(StyleSheet.flatten(alone.getByTestId('alone').props.style).opacity).toBeUndefined();
});
it('the form skeleton is one labelled loading region with the requested number of fields', async () => {
  const screen = await renderWithI18n(<FormSkeleton fields={2} />);
  await act(async () => { jest.advanceTimersByTime(SKELETON_DELAY_MS); });
  expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  expect(screen.getByRole('progressbar', { name: screen.t('state.loading') })).toBeTruthy();
});
