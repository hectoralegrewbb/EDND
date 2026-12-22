import type { EnemySnapshot, PatrolConfig } from './EnemyTypes';

/** Patrol on a prevalidated, continuous platform. Positions use top-left coordinates. */
export class PatrolController {
  private readonly config: PatrolConfig;
  private snapshot: EnemySnapshot;

  constructor(config: PatrolConfig) {
    const { x, y, width, height, minX, maxX, speed, direction, id } = config;
    if (
      !id.trim() ||
      ![x, y, width, height, minX, maxX, speed].every(Number.isFinite) ||
      width <= 0 ||
      height <= 0 ||
      speed <= 0 ||
      minX >= maxX ||
      x < minX ||
      x > maxX ||
      (direction !== -1 && direction !== 1)
    ) {
      throw new RangeError('Invalid patrol configuration');
    }
    this.config = Object.freeze({ ...config });
    this.snapshot = this.makeSnapshot(x, direction);
  }

  private makeSnapshot(x: number, direction: -1 | 1): EnemySnapshot {
    const { id, y, width, height } = this.config;
    return Object.freeze({ id, x, y, width, height, direction });
  }

  update(stepMs: number): EnemySnapshot {
    if (!Number.isFinite(stepMs) || stepMs <= 0) throw new RangeError('Invalid patrol step');
    const { minX, maxX, speed } = this.config;
    const { x, direction } = this.snapshot;
    const distance = (speed * stepMs) / 1000;
    if (!Number.isFinite(distance)) throw new RangeError('Invalid patrol distance');
    const next = Math.max(minX, Math.min(maxX, x + direction * distance));
    const facing = next >= maxX ? -1 : next <= minX ? 1 : direction;
    this.snapshot = this.makeSnapshot(next, facing);
    return this.snapshot;
  }

  getSnapshot(): EnemySnapshot {
    return this.snapshot;
  }

  reset(): EnemySnapshot {
    this.snapshot = this.makeSnapshot(this.config.x, this.config.direction);
    return this.snapshot;
  }
}
