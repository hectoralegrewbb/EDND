import type { GoalRect, RunSnapshot } from './ProgressionTypes';

function validateRect(rect: GoalRect): void {
  if (
    ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    throw new RangeError('Invalid goal rectangle');
  }
}

/** Session-only exit trigger. A fatal hit takes priority over completion. */
export class GoalController {
  private readonly goal: GoalRect;
  private snapshot: RunSnapshot = Object.freeze({ status: 'running' });

  constructor(goal: GoalRect) {
    validateRect(goal);
    this.goal = Object.freeze({ ...goal });
  }

  update(player: GoalRect, grounded: boolean, alive: boolean): RunSnapshot {
    validateRect(player);
    if (this.snapshot.status !== 'running') return this.snapshot;
    if (!alive) {
      this.snapshot = Object.freeze({ status: 'failed' });
    } else if (
      grounded &&
      player.x < this.goal.x + this.goal.width &&
      player.x + player.width > this.goal.x &&
      player.y < this.goal.y + this.goal.height &&
      player.y + player.height > this.goal.y
    ) {
      this.snapshot = Object.freeze({ status: 'completed' });
    }
    return this.snapshot;
  }

  getSnapshot(): RunSnapshot {
    return this.snapshot;
  }

  reset(): RunSnapshot {
    this.snapshot = Object.freeze({ status: 'running' });
    return this.snapshot;
  }
}
