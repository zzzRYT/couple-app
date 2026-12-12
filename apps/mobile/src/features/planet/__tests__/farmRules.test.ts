import { hoursMinutes, plotCapacity, plotLeftMs, plotStage, purchaseState, waterLeftMs, type FarmPlot } from '../farmRules';

const start = Date.parse('2026-12-13T00:00:00Z');
const at = (minutes: number) => start + minutes * 60000;
const planted = (minutes: number): FarmPlot => ({ id: 'p', yaw: 0, planted_at: new Date(start).toISOString(), ready_at: new Date(at(minutes)).toISOString(), watered: false, onboarding: false });

it('reads a potato through seeded, sprout, growing and ready from its planting time', () => {
  const potato = planted(120);
  expect(plotStage({ ...potato, planted_at: null, ready_at: null }, at(0))).toBe('tilled');
  expect(plotStage(potato, at(14))).toBe('seeded');
  expect(plotStage(potato, at(15))).toBe('sprout');
  expect(plotStage(potato, at(54))).toBe('growing');
  expect(plotStage(potato, at(119))).toBe('growing');
  expect(plotStage(potato, at(120))).toBe('ready');
});

it('scales the stages to a one-minute onboarding potato and to a watered ninety-minute one', () => {
  expect(plotStage(planted(1), at(0.5))).toBe('growing');
  expect(plotStage(planted(1), at(1))).toBe('ready');
  // Water moves ready_at from 120 to 90 minutes, so the same moment reads further along.
  expect(plotStage(planted(90), at(45))).toBe('growing');
  expect(plotStage(planted(120), at(45))).toBe('sprout');
});

it('counts down to ripeness and to the shared water cooldown, rounding up to whole minutes', () => {
  expect(hoursMinutes(plotLeftMs(planted(120), at(30)))).toEqual({ h: 1, m: 30 });
  expect(hoursMinutes(plotLeftMs(planted(120), at(119.9)))).toEqual({ h: 0, m: 1 });
  expect(plotLeftMs(planted(120), at(200))).toBe(0);
  expect(hoursMinutes(waterLeftMs(new Date(at(120)).toISOString(), at(0)))).toEqual({ h: 2, m: 0 });
  expect(waterLeftMs(null, at(0))).toBe(0);
  expect(waterLeftMs(new Date(at(0)).toISOString(), at(5))).toBe(0);
});

it('opens four, six, eight and ten plots by level', () => {
  expect([1, 2, 3, 4].map(plotCapacity)).toEqual([4, 6, 8, 10]);
  expect(plotCapacity(9)).toBe(10);
  expect(plotCapacity(0)).toBe(4);
});

it('sells an unowned priced item only when the potatoes cover it', () => {
  expect(purchaseState(12, 12, false)).toBe('buy');
  expect(purchaseState(12, 11, false)).toBe('short');
  expect(purchaseState(12, 100, true)).toBe('owned');
  expect(purchaseState(undefined, 0, false)).toBe('free');
});
