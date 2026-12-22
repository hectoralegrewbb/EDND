import { describe, expect, it } from 'vitest';
import { HealthController, StompController } from '../../src/modules/combat';

const config = { maxHearts: 3, invulnerabilityMs: 1000, contactDamage: 1 };

describe('health controller', () => {
  it('starts with three hearts and ignores damage during immunity', () => {
    const health = new HealthController(config);
    const initial = health.getSnapshot();
    const hurt = health.applyDamage();
    expect(hurt).toEqual({
      hearts: 2,
      maxHearts: 3,
      invulnerabilityRemainingMs: 1000,
      dead: false,
    });
    expect(health.applyDamage()).toBe(hurt);
    expect(initial.hearts).toBe(3);
    expect(Object.isFrozen(hurt)).toBe(true);
  });

  it('expires immunity at 60 physical steps and does not advance when paused', () => {
    const health = new HealthController(config);
    health.applyDamage();
    for (let i = 0; i < 59; i += 1) health.advance(1000 / 60);
    const before = health.getSnapshot();
    expect(before.invulnerabilityRemainingMs).toBeGreaterThan(0);
    expect(health.applyDamage()).toBe(before);
    for (let i = 0; i < 120; i += 1) health.getSnapshot();
    expect(health.getSnapshot()).toBe(before);
    health.advance(1000 / 60);
    expect(health.applyDamage().hearts).toBe(1);
  });

  it('clamps at zero, stays dead, and resets explicitly', () => {
    const health = new HealthController({ ...config, invulnerabilityMs: 0 });
    health.applyDamage(2);
    const dead = health.applyDamage(8);
    expect(dead).toMatchObject({ hearts: 0, dead: true, invulnerabilityRemainingMs: 0 });
    expect(health.advance(1000)).toBe(dead);
    expect(health.applyDamage()).toBe(dead);
    expect(health.reset()).toMatchObject({ hearts: 3, dead: false });
  });

  it('validates configuration and damage inputs', () => {
    expect(() => new HealthController({ ...config, maxHearts: 9 })).toThrow(RangeError);
    expect(() => new HealthController({ ...config, contactDamage: 0 })).toThrow(RangeError);
    expect(() => new HealthController({ ...config, invulnerabilityMs: NaN })).toThrow(RangeError);
    const health = new HealthController(config);
    expect(() => health.applyDamage(-1)).toThrow(RangeError);
    expect(() => health.advance(Infinity)).toThrow(RangeError);
    expect(health.getSnapshot().hearts).toBe(3);
  });

  it('only damages against live targets, with stomp taking priority', () => {
    const combat = new StompController([{ id: 'enemy', x: 20, y: 60, width: 12, height: 16 }]);
    const before = { x: 20, y: 35, width: 12, height: 18 };
    const after = { ...before, y: 45 };
    expect(combat.hasDamageContact(after)).toBe(true);
    expect(combat.hasDamageContact({ ...after, x: 8 })).toBe(false);
    combat.update(before, after);
    expect(combat.hasDamageContact(after)).toBe(false);
  });
});
