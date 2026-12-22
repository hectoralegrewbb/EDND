import type { InputSnapshot } from '../modules/input';
import type { LifecycleSnapshot } from '../platform/lifecycle';
import type {
  RuntimeDependencies,
  RuntimeFrame,
  RuntimePresentation,
  SandboxConfig,
} from './RuntimeTypes';

export class GameRuntime {
  private readonly stopLifecycle: () => void;
  private readonly stopViewport: () => void;
  private readonly logicalWidth: number;
  private readonly logicalHeight: number;
  private readonly half: number;
  private readonly config: SandboxConfig;
  private frame: RuntimeFrame;
  private disposed = false;

  constructor(
    private readonly dependencies: RuntimeDependencies,
    private readonly presentation: RuntimePresentation,
    config: SandboxConfig,
  ) {
    if (Object.values(config).some((value) => !Number.isFinite(value) || value <= 0)) {
      throw new RangeError('Invalid sandbox configuration');
    }
    this.config = Object.freeze({ ...config });
    const metrics = dependencies.viewport.getMetrics();
    this.logicalWidth = metrics.logicalSize.width;
    this.logicalHeight = metrics.logicalSize.height;
    this.half = Math.min(config.markerSize, this.logicalWidth, this.logicalHeight) / 2;
    this.frame = Object.freeze({
      ticks: 0,
      x: this.logicalWidth / 2,
      y: this.baseY(),
      jumpActive: false,
    });
    this.stopLifecycle = dependencies.lifecycle.subscribe((snapshot) => {
      this.applyLifecycle(snapshot);
    });
    try {
      this.stopViewport = dependencies.viewport.subscribe((next) => {
        if (!this.disposed) presentation.onViewport(next);
      });
    } catch (error) {
      this.stopLifecycle();
      throw error;
    }
  }

  private baseY(): number {
    return Math.max(this.half, this.logicalHeight - this.half * 3);
  }

  private applyLifecycle(snapshot: LifecycleSnapshot): void {
    if (this.disposed) return;
    this.dependencies.input.reset();
    this.presentation.onInput(this.dependencies.input.getSnapshot());
    this.presentation.onLifecycle(snapshot);
  }

  start(): void {
    if (this.disposed) return;
    this.dependencies.lifecycle.start();
  }

  resume(): boolean {
    return !this.disposed && this.dependencies.lifecycle.resume();
  }

  getFrame(): RuntimeFrame {
    return this.frame;
  }

  samplePhysicsInput(): InputSnapshot | null {
    if (this.disposed || this.dependencies.lifecycle.getSnapshot().state !== 'running') {
      return null;
    }
    const input = this.dependencies.input.sample();
    this.presentation.onInput(input);
    if (input.actions.pause.pressed) {
      this.dependencies.lifecycle.pause();
      return null;
    }
    return input;
  }

  update(deltaMs: number): RuntimeFrame {
    if (this.disposed) return this.frame;
    const ticks = this.frame.ticks + 1;
    if (this.dependencies.lifecycle.getSnapshot().state !== 'running') {
      this.frame = Object.freeze({ ...this.frame, ticks });
      return this.frame;
    }

    const input = this.dependencies.input.sample();
    this.presentation.onInput(input);
    if (input.actions.pause.pressed) {
      this.dependencies.lifecycle.pause();
      this.frame = Object.freeze({ ...this.frame, ticks });
      return this.frame;
    }

    const finiteDelta = Number.isFinite(deltaMs) ? deltaMs : 0;
    const delta = Math.max(0, Math.min(finiteDelta, this.config.maxDeltaMs));
    const x = this.frame.x + (input.moveX * this.config.speed * delta) / 1000;
    const jumpActive = input.actions.jump.held || input.actions.jump.pressed;
    this.frame = Object.freeze({
      ticks,
      x: Math.max(this.half, Math.min(this.logicalWidth - this.half, x)),
      y: jumpActive ? Math.max(this.half, this.baseY() - this.logicalHeight / 4) : this.baseY(),
      jumpActive,
    });
    return this.frame;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLifecycle();
    this.stopViewport();
  }
}
