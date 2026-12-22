import { describe, expect, it } from 'vitest';
import { HazardController } from '../../src/modules/hazards';

const rect = { x: 10, y: 10, width: 12, height: 12 };
const timed = {
  ...rect,
  id: 'steam',
  kind: 'timed' as const,
  damage: 1,
  warningMs: 1000,
  activeMs: 500,
  restMs: 1000,
};

describe('hazard controller', () => {
  it('damages only on strict overlap with an active static hazard', () => {
    const hazard = new HazardController({ ...rect, id: 'spikes', kind: 'static', damage: 1 });
    expect(hazard.damageAt(rect)).toBe(1);
    expect(hazard.damageAt({ ...rect, x: 22 })).toBe(0);
    expect(hazard.update(1000)).toBe(hazard.getSnapshot());
    expect(hazard.getSnapshot().phase).toBe('active');
  });

  it('cycles warning, active and rest on exact physical ticks', () => {
    const hazard = new HazardController(timed);
    expect(hazard.damageAt(rect)).toBe(0);
    for (let i = 0; i < 60; i += 1) hazard.update(1000 / 60);
    expect(hazard.getSnapshot()).toMatchObject({ phase: 'active', remainingMs: 500 });
    expect(hazard.damageAt(rect)).toBe(1);
    for (let i = 0; i < 30; i += 1) hazard.update(1000 / 60);
    expect(hazard.getSnapshot()).toMatchObject({ phase: 'rest', remainingMs: 1000 });
    expect(hazard.damageAt(rect)).toBe(0);
    for (let i = 0; i < 60; i += 1) hazard.update(1000 / 60);
    expect(hazard.getSnapshot()).toMatchObject({ phase: 'warning', remainingMs: 1000 });
  });

  it('does not advance while paused and resets explicitly', () => {
    const hazard = new HazardController(timed);
    const initial = hazard.getSnapshot();
    const active = hazard.update(1100);
    expect(active.phase).toBe('active');
    for (let i = 0; i < 60; i += 1) expect(hazard.getSnapshot()).toBe(active);
    expect(Object.isFrozen(active)).toBe(true);
    expect(hazard.reset()).toEqual(initial);
  });

  it('validates damage, geometry, phase durations and steps', () => {
    expect(() => new HazardController({ ...timed, width: 0 })).toThrow(RangeError);
    expect(() => new HazardController({ ...timed, damage: -1 })).toThrow(RangeError);
    expect(() => new HazardController({ ...timed, activeMs: 0 })).toThrow(RangeError);
    expect(() => new HazardController(timed).update(NaN)).toThrow(RangeError);
  });
});
