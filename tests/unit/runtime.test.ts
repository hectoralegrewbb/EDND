import { describe, expect, it, vi } from 'vitest';
import { GameRuntime } from '../../src/core';
import { sandboxConfig } from '../../src/config/sandbox';
import type { RuntimeDependencies, RuntimePresentation } from '../../src/core';
import { InputManager } from '../../src/modules/input';
import { ViewportManager } from '../../src/modules/viewport';
import { LifecycleManager } from '../../src/platform/lifecycle';

function fixture() {
  const input = new InputManager();
  const viewport = new ViewportManager(
    { logicalSize: { width: 160, height: 160 }, preferIntegerScale: true },
    {
      read: () => ({
        container: { width: 320, height: 480 },
        viewport: { width: 320, height: 568 },
        devicePixelRatio: 2,
        safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
      }),
      subscribe: () => vi.fn(),
    },
  );
  const lifecycle = new LifecycleManager({
    read: () => ({ focused: true, visible: true, pagePresent: true }),
    subscribe: () => vi.fn(),
  });
  const dependencies: RuntimeDependencies = { input, viewport, lifecycle };
  const presentation: RuntimePresentation = {
    onInput: vi.fn(),
    onViewport: vi.fn(),
    onLifecycle: vi.fn(),
  };
  const runtime = new GameRuntime(dependencies, presentation, sandboxConfig);
  return {
    runtime,
    dependencies,
    presentation,
    input,
    lifecycle,
    dispose() {
      runtime.dispose();
      input.dispose();
      viewport.dispose();
      lifecycle.dispose();
    },
  };
}

describe('runtime diagnostic', () => {
  it('samples only once per running update and never while paused', () => {
    const app = fixture();
    const sample = vi.spyOn(app.input, 'sample');
    app.runtime.update(16);
    expect(sample).not.toHaveBeenCalled();
    app.runtime.start();
    app.runtime.update(16);
    expect(sample).toHaveBeenCalledTimes(1);
    app.lifecycle.pause();
    app.runtime.update(16);
    expect(sample).toHaveBeenCalledTimes(1);
    app.dispose();
  });

  it('keeps immutable frames and disconnects subscriptions on disposal', () => {
    const app = fixture();
    app.runtime.start();
    const first = app.runtime.getFrame();
    const next = app.runtime.update(16);
    expect(next.ticks).toBe(first.ticks + 1);
    expect(Object.isFrozen(next)).toBe(true);
    app.runtime.dispose();
    app.runtime.dispose();
    app.lifecycle.pause();
    expect(app.presentation.onLifecycle).toHaveBeenCalledTimes(1);
    expect(app.runtime.update(16)).toBe(next);
    expect(app.runtime.resume()).toBe(false);
    app.dispose();
  });

  it('rejects invalid diagnostic config', () => {
    const app = fixture();
    const config = { ...sandboxConfig, speed: NaN };
    expect(() => new GameRuntime(app.dependencies, app.presentation, config)).toThrow(RangeError);
    app.dispose();
  });
});
