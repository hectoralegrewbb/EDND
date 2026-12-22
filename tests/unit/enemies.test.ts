import { describe, expect, it } from 'vitest';
import { PatrolController } from '../../src/modules/enemies';
import { StompController } from '../../src/modules/combat';

const config = {
  id: 'enemy',
  x: 10,
  y: 60,
  width: 12,
  height: 16,
  minX: 10,
  maxX: 20,
  speed: 60,
  direction: 1 as const,
};

describe('patrol controller', () => {
  it('turns at platform edges without overshooting', () => {
    const enemy = new PatrolController(config);
    for (let i = 0; i < 10; i += 1) enemy.update(1000 / 60);
    expect(enemy.getSnapshot()).toMatchObject({ x: 20, direction: -1 });
    for (let i = 0; i < 10; i += 1) enemy.update(1000 / 60);
    expect(enemy.getSnapshot()).toMatchObject({ x: 10, direction: 1 });
    expect(enemy.update(1000)).toMatchObject({ x: 20, direction: -1 });
  });

  it('freezes while not stepping and resets explicitly', () => {
    const enemy = new PatrolController(config);
    const initial = enemy.getSnapshot();
    const moved = enemy.update(1000 / 60);
    expect(moved.x).toBe(11);
    expect(initial.x).toBe(10);
    expect(Object.isFrozen(moved)).toBe(true);
    for (let i = 0; i < 60; i += 1) expect(enemy.getSnapshot()).toBe(moved);
    expect(enemy.reset()).toEqual(initial);
  });

  it('validates positions, range, speed and step', () => {
    expect(() => new PatrolController({ ...config, minX: 30 })).toThrow(RangeError);
    expect(() => new PatrolController({ ...config, speed: 0 })).toThrow(RangeError);
    expect(() => new PatrolController({ ...config, x: 30 })).toThrow(RangeError);
    expect(() => new PatrolController(config).update(NaN)).toThrow(RangeError);
  });
});

describe('moving stomp targets', () => {
  const target = { id: 'enemy', x: 20, y: 60, width: 12, height: 16 };
  const before = { x: 20, y: 40, width: 12, height: 18 };
  const after = { ...before, y: 50 };

  it('uses target-relative horizontal movement at impact', () => {
    const combat = new StompController([target]);
    expect(combat.update(before, after, [{ id: 'enemy', x: 25 }]).stompCount).toBe(1);
    expect(combat.update(before, after, [{ id: 'enemy', x: 20 }]).stompCount).toBe(1);
    const escaping = new StompController([target]);
    expect(escaping.update(before, after, [{ id: 'enemy', x: 100 }]).stompCount).toBe(0);
  });

  it('uses current target position for damage, and restores initial position on reset', () => {
    const combat = new StompController([target]);
    const player = { x: 50, y: 62, width: 12, height: 18 };
    expect(combat.hasDamageContact(player)).toBe(false);
    combat.update(player, player, [{ id: 'enemy', x: 50 }]);
    expect(combat.hasDamageContact(player)).toBe(true);
    combat.reset();
    expect(combat.hasDamageContact(player)).toBe(false);
  });

  it('rejects unknown, duplicate and invalid target positions before applying them', () => {
    const combat = new StompController([target]);
    expect(() => combat.update(before, after, [{ id: 'unknown', x: 20 }])).toThrow(RangeError);
    expect(() => combat.update(before, after, [{ id: 'enemy', x: NaN }])).toThrow(RangeError);
    expect(() =>
      combat.update(before, after, [
        { id: 'enemy', x: 25 },
        { id: 'enemy', x: 30 },
      ]),
    ).toThrow(RangeError);
    expect(combat.getSnapshot().stompCount).toBe(0);
  });
});
