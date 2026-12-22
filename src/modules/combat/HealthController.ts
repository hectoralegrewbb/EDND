import type { HealthConfig, HealthSnapshot } from './CombatTypes';

export class HealthController {
  private readonly config: HealthConfig;
  private snapshot: HealthSnapshot;

  constructor(config: HealthConfig) {
    if (
      !Number.isSafeInteger(config.maxHearts) ||
      config.maxHearts < 1 ||
      config.maxHearts > 8 ||
      !Number.isFinite(config.invulnerabilityMs) ||
      config.invulnerabilityMs < 0 ||
      !Number.isSafeInteger(config.contactDamage) ||
      config.contactDamage < 1
    ) {
      throw new RangeError('Invalid health configuration');
    }
    this.config = Object.freeze({ ...config });
    this.snapshot = this.makeSnapshot(config.maxHearts, 0);
  }

  private makeSnapshot(hearts: number, invulnerabilityRemainingMs: number): HealthSnapshot {
    return Object.freeze({
      hearts,
      maxHearts: this.config.maxHearts,
      invulnerabilityRemainingMs,
      dead: hearts === 0,
    });
  }

  getSnapshot(): HealthSnapshot {
    return this.snapshot;
  }

  advance(stepMs: number): HealthSnapshot {
    if (!Number.isFinite(stepMs) || stepMs <= 0) throw new RangeError('Invalid health step');
    const current = this.snapshot;
    if (current.dead || current.invulnerabilityRemainingMs === 0) return current;
    const remaining = current.invulnerabilityRemainingMs - stepMs;
    this.snapshot = this.makeSnapshot(current.hearts, remaining <= 1e-8 ? 0 : remaining);
    return this.snapshot;
  }

  applyDamage(amount = this.config.contactDamage): HealthSnapshot {
    if (!Number.isSafeInteger(amount) || amount < 1) throw new RangeError('Invalid damage amount');
    const current = this.snapshot;
    if (current.dead || current.invulnerabilityRemainingMs > 0) return current;
    const hearts = Math.max(0, current.hearts - amount);
    this.snapshot = this.makeSnapshot(hearts, hearts === 0 ? 0 : this.config.invulnerabilityMs);
    return this.snapshot;
  }

  reset(): HealthSnapshot {
    this.snapshot = this.makeSnapshot(this.config.maxHearts, 0);
    return this.snapshot;
  }
}
