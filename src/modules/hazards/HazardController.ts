import type { HazardConfig, HazardRect, HazardSnapshot } from './HazardTypes';

const EPSILON = 1e-8;

function validateRect(rect: HazardRect): void {
  if (
    ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    throw new RangeError('Invalid hazard rectangle');
  }
}

export class HazardController {
  private readonly config: HazardConfig;
  private elapsedMs = 0;
  private snapshot: HazardSnapshot;

  constructor(config: HazardConfig) {
    validateRect(config);
    if (!config.id.trim() || !Number.isSafeInteger(config.damage) || config.damage < 1) {
      throw new RangeError('Invalid hazard configuration');
    }
    if (config.kind === 'timed') {
      const times = [config.warningMs, config.activeMs, config.restMs];
      if (
        times.some((time) => !Number.isFinite(time) || time <= EPSILON) ||
        !Number.isFinite(times.reduce((total, time) => total + time, 0))
      ) {
        throw new RangeError('Invalid hazard timings');
      }
    } else if (config.kind !== 'static') {
      throw new RangeError('Invalid hazard kind');
    }
    this.config = Object.freeze({ ...config });
    this.snapshot = this.makeSnapshot();
  }

  private makeSnapshot(): HazardSnapshot {
    const { id, x, y, width, height, damage } = this.config;
    const rect = { id, x, y, width, height, damage };
    if (this.config.kind === 'static') {
      return Object.freeze({ ...rect, phase: 'active', remainingMs: null });
    }
    const { warningMs, activeMs, restMs } = this.config;
    const activeEnd = warningMs + activeMs;
    const cycle = activeEnd + restMs;
    const elapsed = this.elapsedMs;
    if (elapsed < warningMs) {
      return Object.freeze({ ...rect, phase: 'warning', remainingMs: warningMs - elapsed });
    }
    if (elapsed < activeEnd) {
      return Object.freeze({ ...rect, phase: 'active', remainingMs: activeEnd - elapsed });
    }
    return Object.freeze({ ...rect, phase: 'rest', remainingMs: cycle - elapsed });
  }

  update(stepMs: number): HazardSnapshot {
    if (!Number.isFinite(stepMs) || stepMs <= 0) throw new RangeError('Invalid hazard step');
    if (this.config.kind === 'static') return this.snapshot;
    const { warningMs, activeMs, restMs } = this.config;
    const activeEnd = warningMs + activeMs;
    const cycle = activeEnd + restMs;
    let elapsed = (this.elapsedMs + (stepMs % cycle)) % cycle;
    if (Math.abs(elapsed - warningMs) <= EPSILON) elapsed = warningMs;
    if (Math.abs(elapsed - activeEnd) <= EPSILON) elapsed = activeEnd;
    if (elapsed >= cycle - EPSILON) elapsed = 0;
    this.elapsedMs = elapsed;
    this.snapshot = this.makeSnapshot();
    return this.snapshot;
  }

  getSnapshot(): HazardSnapshot {
    return this.snapshot;
  }

  damageAt(player: HazardRect): number {
    validateRect(player);
    const hazard = this.snapshot;
    const overlaps =
      player.x < hazard.x + hazard.width &&
      player.x + player.width > hazard.x &&
      player.y < hazard.y + hazard.height &&
      player.y + player.height > hazard.y;
    return hazard.phase === 'active' && overlaps ? hazard.damage : 0;
  }

  reset(): HazardSnapshot {
    this.elapsedMs = 0;
    this.snapshot = this.makeSnapshot();
    return this.snapshot;
  }
}
