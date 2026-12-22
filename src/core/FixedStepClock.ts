export class FixedStepClock {
  private accumulated = 0;
  private readonly stepMs: number;

  constructor(
    hz: number,
    private readonly maxSteps: number,
  ) {
    if (!Number.isFinite(hz) || hz <= 0 || !Number.isSafeInteger(maxSteps) || maxSteps < 1) {
      throw new RangeError('Invalid fixed-step configuration');
    }
    this.stepMs = 1000 / hz;
  }

  reset(): void {
    this.accumulated = 0;
  }

  advance(deltaMs: number, step: () => boolean): number {
    if (!Number.isFinite(deltaMs) || deltaMs <= 0) return 0;
    this.accumulated = Math.min(this.accumulated + deltaMs, this.stepMs * this.maxSteps);
    let steps = 0;
    while (steps < this.maxSteps && this.accumulated + 1e-8 >= this.stepMs) {
      this.accumulated = Math.max(0, this.accumulated - this.stepMs);
      if (!step()) {
        this.reset();
        break;
      }
      steps += 1;
    }
    return steps;
  }
}
