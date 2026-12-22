import { describe, expect, it } from 'vitest';
import { GoalController } from '../../src/modules/progression';

const goal = { x: 64, y: 592, width: 32, height: 32 };
const player = { x: 70, y: 606, width: 12, height: 18 };

describe('goal controller', () => {
  it('requires a living grounded player overlapping the exit', () => {
    const controller = new GoalController(goal);
    const initial = controller.getSnapshot();
    expect(controller.update(player, false, true)).toBe(initial);
    expect(controller.update({ ...player, x: 52 }, true, true)).toBe(initial);
    expect(controller.update(player, true, true).status).toBe('completed');
    expect(Object.isFrozen(controller.getSnapshot())).toBe(true);
  });

  it('prioritizes fatal damage and keeps terminal results until reset', () => {
    const controller = new GoalController(goal);
    const failed = controller.update(player, true, false);
    expect(failed.status).toBe('failed');
    expect(controller.update(player, true, true)).toBe(failed);
    controller.reset();
    const completed = controller.update(player, true, true);
    expect(controller.update(player, true, false)).toBe(completed);
    expect(controller.reset().status).toBe('running');
  });

  it('rejects invalid goal and player rectangles', () => {
    expect(() => new GoalController({ ...goal, width: 0 })).toThrow(RangeError);
    const controller = new GoalController(goal);
    expect(() => controller.update({ ...player, x: NaN }, true, true)).toThrow(RangeError);
  });
});
