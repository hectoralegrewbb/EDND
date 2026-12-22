import type { InputManager, InputSnapshot } from '../modules/input';
import type { ViewportManager, ViewportMetrics } from '../modules/viewport';
import type { LifecycleManager, LifecycleSnapshot } from '../platform/lifecycle';

export interface SandboxConfig {
  readonly markerSize: number;
  readonly speed: number;
  readonly gridStep: number;
  readonly maxDeltaMs: number;
}

export interface RuntimeFrame {
  readonly ticks: number;
  readonly x: number;
  readonly y: number;
  readonly jumpActive: boolean;
}

export interface RuntimeDependencies {
  readonly input: Pick<InputManager, 'sample' | 'getSnapshot' | 'reset'>;
  readonly viewport: Pick<ViewportManager, 'getMetrics' | 'subscribe'>;
  readonly lifecycle: Pick<
    LifecycleManager,
    'start' | 'getSnapshot' | 'subscribe' | 'pause' | 'resume'
  >;
}

export interface RuntimePresentation {
  onInput(snapshot: InputSnapshot): void;
  onViewport(metrics: ViewportMetrics): void;
  onLifecycle(snapshot: LifecycleSnapshot): void;
}
