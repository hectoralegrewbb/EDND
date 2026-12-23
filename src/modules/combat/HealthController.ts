import type { HealthConfig, HealthSnapshot } from './CombatTypes';

export class HealthController {
  private readonly config: HealthConfig;
  private snapshot: HealthSnapshot;
  private maxHearts: number;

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
    this.maxHearts = config.maxHearts;
    this.snapshot = this.makeSnapshot(config.maxHearts, 0);
  }

  private makeSnapshot(hearts: number, invulnerabilityRemainingMs: number): HealthSnapshot {
    return Object.freeze({
      hearts,
      maxHearts: this.maxHearts,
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

  /** Starts a grace period (for example after a checkpoint) without taking a heart. */
  grantInvulnerability(ms: number): HealthSnapshot {
    if (!Number.isFinite(ms) || ms < 0) throw new RangeError('Invalid invulnerability');
    const current = this.snapshot;
    if (current.dead || ms <= current.invulnerabilityRemainingMs) return current;
    this.snapshot = this.makeSnapshot(current.hearts, ms);
    return this.snapshot;
  }

  /** Restores hearts up to the current capacity; no effect once dead. */
  heal(amount = 1): HealthSnapshot {
    if (!Number.isSafeInteger(amount) || amount < 1) throw new RangeError('Invalid heal amount');
    const current = this.snapshot;
    if (current.dead) return current;
    const hearts = Math.min(this.maxHearts, current.hearts + amount);
    if (hearts === current.hearts) return current;
    this.snapshot = this.makeSnapshot(hearts, current.invulnerabilityRemainingMs);
    return this.snapshot;
  }

  /** Adds one heart of capacity (maximum eight) and fills it. */
  raiseMax(): HealthSnapshot {
    const current = this.snapshot;
    if (current.dead || this.maxHearts >= 8) return current;
    this.maxHearts += 1;
    this.snapshot = this.makeSnapshot(current.hearts + 1, current.invulnerabilityRemainingMs);
    return this.snapshot;
  }

  reset(): HealthSnapshot {
    this.snapshot = this.makeSnapshot(this.maxHearts, 0);
    return this.snapshot;
  }
}
