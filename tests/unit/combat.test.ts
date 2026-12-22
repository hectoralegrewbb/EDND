import { describe, expect, it } from 'vitest';
import { isStomp, StompController } from '../../src/modules/combat';

const target = { id: 'enemy', x: 20, y: 60, width: 12, height: 16 };
const rect = (x: number, y: number) => ({ x, y, width: 12, height: 18 });

describe('stomp contact', () => {
  it('requires a descending top crossing, including exact contact', () => {
    expect(isStomp(rect(20, 35), rect(20, 42), target)).toBe(true);
    expect(isStomp(rect(20, 42), rect(20, 43), target)).toBe(true);
    expect(isStomp(rect(20, 42), rect(20, 42), target)).toBe(false);
  });

  it('rejects side contacts and upward motion', () => {
    expect(isStomp(rect(0, 61), rect(22, 61), target)).toBe(false);
    expect(isStomp(rect(20, 65), rect(20, 35), target)).toBe(false);
    expect(isStomp(rect(20, 50), rect(20, 65), target)).toBe(false);
  });

  it('checks horizontal overlap at the crossing rather than at the end of the step', () => {
    expect(isStomp(rect(0, 40), rect(25, 50), target)).toBe(false);
    expect(isStomp(rect(20, 40), rect(40, 50), target)).toBe(true);
    expect(isStomp(rect(8, 35), rect(8, 80), target)).toBe(false);
  });

  it('detects a crossing even when a fast fall passes completely through the target', () => {
    expect(isStomp(rect(20, 10), rect(20, 100), target)).toBe(true);
  });
});

describe('stomp controller', () => {
  it('defeats each target once and resets independently of player state', () => {
    const combat = new StompController([target]);
    const initial = combat.getSnapshot();
    const hit = combat.update(rect(20, 35), rect(20, 45));
    expect(hit).toEqual({ activeIds: [], defeatedIds: ['enemy'], stompCount: 1 });
    expect(combat.update(rect(20, 35), rect(20, 45))).toBe(hit);
    expect(initial.activeIds).toEqual(['enemy']);
    expect(Object.isFrozen(hit.defeatedIds)).toBe(true);
    expect(combat.reset()).toEqual(initial);
  });

  it('leaves a target alive on side contact', () => {
    const combat = new StompController([target]);
    const before = combat.getSnapshot();
    expect(combat.update(rect(0, 65), rect(20, 65))).toBe(before);
  });

  it('rejects invalid geometry and duplicate ids', () => {
    expect(() => new StompController([target, target])).toThrow(RangeError);
    expect(() => new StompController([{ ...target, width: 0 }])).toThrow(RangeError);
    expect(() => isStomp(rect(Infinity, 0), rect(20, 45), target)).toThrow(RangeError);
  });
});
