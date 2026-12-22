import { describe, expect, it } from 'vitest';
import { FixedStepClock } from '../../src/core';

describe('fixed-step movement scheduling', () => {
  it.each([30, 60, 120])('runs 120 steps in two seconds at %i FPS', (fps) => {
    const clock = new FixedStepClock(60, 4);
    let steps = 0;
    for (let frame = 0; frame < fps * 2; frame += 1) {
      clock.advance(1000 / fps, () => {
        steps += 1;
        return true;
      });
    }
    expect(steps).toBe(120);
  });

  it('caps catch-up and discards paused time', () => {
    const clock = new FixedStepClock(60, 4);
    expect(clock.advance(5000, () => true)).toBe(4);
    expect(clock.advance(0, () => true)).toBe(0);
    expect(clock.advance(50, () => false)).toBe(0);
    expect(clock.advance(8, () => true)).toBe(0);
    clock.reset();
    expect(clock.advance(8, () => true)).toBe(0);
  });

  it('rejects invalid clock settings', () => {
    expect(() => new FixedStepClock(0, 4)).toThrow(RangeError);
    expect(() => new FixedStepClock(60, 1.5)).toThrow(RangeError);
  });
});
