import { describe, expect, it, vi } from 'vitest';
import { GameRuntime } from '../../src/core';
import { sandboxConfig } from '../../src/config/sandbox';
import { gamepadConfig } from '../../src/config/input';
import { GamepadAdapter, InputManager } from '../../src/modules/input';
import type { InputAction, InputSink } from '../../src/modules/input';
import { ViewportManager } from '../../src/modules/viewport';
import type { ViewportEnvironment } from '../../src/modules/viewport';
import { LifecycleManager } from '../../src/platform/lifecycle';
import type { HostState } from '../../src/platform/lifecycle';

function fixture() {
  let sink: InputSink | undefined;
  let host: HostState = { focused: true, visible: true, pagePresent: true };
  let environment: ViewportEnvironment = {
    container: { width: 320, height: 480 },
    viewport: { width: 320, height: 568 },
    devicePixelRatio: 2,
    safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
  };
  let notifyHost: ((state: HostState) => void) | undefined;
  let notifyViewport: (() => void) | undefined;
  let pads: (Gamepad | null)[] = [];
  const input = new InputManager([
    {
      connect(value) {
        sink = value;
      },
      reset: vi.fn(),
      dispose: vi.fn(),
    },
    new GamepadAdapter(gamepadConfig, () => pads),
  ]);
  const viewport = new ViewportManager(
    { logicalSize: { width: 160, height: 160 }, preferIntegerScale: true },
    {
      read: () => environment,
      subscribe(listener) {
        notifyViewport = listener;
        return vi.fn();
      },
    },
  );
  const lifecycle = new LifecycleManager({
    read: () => host,
    subscribe(listener) {
      notifyHost = listener;
      return vi.fn();
    },
  });
  const presentation = { onInput: vi.fn(), onViewport: vi.fn(), onLifecycle: vi.fn() };
  const runtime = new GameRuntime({ input, viewport, lifecycle }, presentation, sandboxConfig);
  runtime.start();
  return {
    runtime,
    input,
    lifecycle,
    presentation,
    actions(source: string, actions: readonly InputAction[]) {
      sink?.setSourceActions(source, actions);
    },
    setHost(patch: Partial<HostState>) {
      host = { ...host, ...patch };
      notifyHost?.(host);
    },
    setViewport(patch: Partial<ViewportEnvironment>) {
      environment = { ...environment, ...patch };
      notifyViewport?.();
    },
    setGamepads(value: (Gamepad | null)[]) {
      pads = value;
    },
    dispose() {
      runtime.dispose();
      lifecycle.dispose();
      input.dispose();
      viewport.dispose();
    },
  };
}

describe('cross-platform composition', () => {
  it('preserves logical coordinates across orientation and DPR changes', () => {
    const app = fixture();
    app.actions('keyboard', ['moveRight']);
    const moved = app.runtime.update(50);
    expect(moved.x).toBeGreaterThan(80);
    app.setViewport({
      container: { width: 800, height: 320 },
      viewport: { width: 800, height: 360 },
      devicePixelRatio: 3,
    });
    expect(app.runtime.getFrame()).toBe(moved);
    expect(app.presentation.onViewport).toHaveBeenCalledTimes(1);
    app.dispose();
  });

  it('clears input on suspension and requires confirmation before movement', () => {
    const app = fixture();
    app.actions('left', ['moveLeft']);
    app.actions('finger', ['jump']);
    const moved = app.runtime.update(50);
    expect(moved.jumpActive).toBe(true);
    app.setHost({ focused: false, visible: false });
    expect(app.input.getSnapshot().moveX).toBe(0);
    expect(app.runtime.resume()).toBe(false);
    expect(app.runtime.update(5000).x).toBe(moved.x);
    app.setHost({ focused: true, visible: true });
    expect(app.lifecycle.getSnapshot().state).toBe('paused');
    expect(app.runtime.update(50).x).toBe(moved.x);
    expect(app.runtime.resume()).toBe(true);
    const resumed = app.runtime.update(5000);
    expect(resumed.x).toBe(moved.x);
    expect(resumed.jumpActive).toBe(false);
    app.dispose();
  });

  it('moves equivalently with simulated gamepad and caps excessive delta', () => {
    const keyboard = fixture();
    const gamepad = fixture();
    keyboard.actions('key', ['moveRight']);
    gamepad.setGamepads([
      {
        connected: true,
        mapping: 'standard',
        index: 0,
        axes: [1],
        buttons: [],
      } as unknown as Gamepad,
    ]);
    const moved = gamepad.runtime.update(5000);
    expect(moved.x).toBe(keyboard.runtime.update(50).x);
    gamepad.setGamepads([]);
    expect(gamepad.runtime.update(50).x).toBe(moved.x);
    expect(gamepad.input.getSnapshot().moveX).toBe(0);
    keyboard.dispose();
    gamepad.dispose();
  });

  it('stops movement at bounds and does not move during a pause command', () => {
    const app = fixture();
    app.actions('key', ['moveRight']);
    for (let i = 0; i < 100; i += 1) app.runtime.update(50);
    const before = app.runtime.getFrame();
    expect(before.x).toBe(154);
    app.actions('key', ['moveLeft', 'pause']);
    expect(app.runtime.update(50).x).toBe(before.x);
    expect(app.lifecycle.getSnapshot().state).toBe('paused');
    app.dispose();
  });
});
