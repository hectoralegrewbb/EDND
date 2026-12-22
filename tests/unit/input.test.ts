import { describe, expect, it, vi } from 'vitest';
import { GamepadAdapter, InputManager } from '../../src/modules/input';
import type { InputAction, InputAdapter, InputSink } from '../../src/modules/input';
import { gamepadConfig } from '../../src/config/input';

function fixture() {
  let sink: InputSink | undefined;
  const adapter: InputAdapter = {
    connect(value) {
      sink = value;
    },
    reset: vi.fn(),
    dispose: vi.fn(),
  };
  const manager = new InputManager([adapter]);
  return {
    manager,
    adapter,
    set(source: string, actions: readonly InputAction[]) {
      sink?.setSourceActions(source, actions);
    },
  };
}

describe('input aggregation', () => {
  it('preserves a fast press and release between ticks', () => {
    const { manager, set } = fixture();
    set('key', ['jump']);
    set('key', []);
    expect(manager.sample().actions.jump).toEqual({
      held: false,
      pressed: true,
      released: true,
    });
    expect(manager.getSnapshot().actions.jump.pressed).toBe(true);
    expect(manager.sample().actions.jump).toEqual({
      held: false,
      pressed: false,
      released: false,
    });
    manager.dispose();
  });

  it('holds an action until all contributing sources release it', () => {
    const { manager, set } = fixture();
    set('keyboard', ['moveLeft']);
    set('touch', ['moveLeft', 'jump']);
    const first = manager.sample();
    expect(first.moveX).toBe(-1);
    expect(first.actions.jump.held).toBe(true);
    set('keyboard', []);
    expect(manager.sample().actions.moveLeft).toEqual({
      held: true,
      pressed: false,
      released: false,
    });
    set('touch', []);
    expect(manager.sample().actions.moveLeft.released).toBe(true);
    expect(first.actions.moveLeft.held).toBe(true);
    manager.dispose();
  });

  it('neutralizes conflicting directions and suppresses repeated edges', () => {
    const { manager, set } = fixture();
    set('left', ['moveLeft']);
    set('right', ['moveRight']);
    expect(manager.sample().moveX).toBe(0);
    set('right', ['moveRight']);
    expect(manager.sample().actions.moveRight.pressed).toBe(false);
    set('left', []);
    expect(manager.sample().moveX).toBe(1);
    manager.dispose();
  });

  it('resets without stale edges and disposes once', () => {
    const { manager, adapter, set } = fixture();
    set('key', ['jump']);
    manager.reset();
    expect(manager.sample().actions.jump).toEqual({
      held: false,
      pressed: false,
      released: false,
    });
    manager.dispose();
    manager.dispose();
    set('late', ['jump']);
    expect(manager.sample().actions.jump.held).toBe(false);
    expect(adapter.dispose).toHaveBeenCalledTimes(1);
  });
});

function pad(axis: number, pressed: readonly number[] = []): Gamepad {
  return {
    axes: [axis],
    buttons: Array.from({ length: 16 }, (_, index) => ({
      pressed: pressed.includes(index),
      touched: false,
      value: pressed.includes(index) ? 1 : 0,
    })),
    connected: true,
    id: 'test-standard',
    index: 0,
    mapping: 'standard',
    timestamp: 0,
    vibrationActuator: null,
  } as unknown as Gamepad;
}

describe('gamepad adapter', () => {
  it('applies dead zone and releases disconnected sources', () => {
    let pads: (Gamepad | null)[] = [pad(0.1)];
    const manager = new InputManager([new GamepadAdapter(gamepadConfig, () => pads)]);
    expect(manager.sample().moveX).toBe(0);
    pads = [pad(-0.8, [0])];
    expect(manager.sample().moveX).toBe(-1);
    expect(manager.getSnapshot().actions.jump.pressed).toBe(true);
    pads = [];
    const snapshot = manager.sample();
    expect(snapshot.moveX).toBe(0);
    expect(snapshot.actions.jump.released).toBe(true);
    manager.dispose();
  });

  it('requires neutral input after reset', () => {
    let pads = [pad(1, [0])];
    const manager = new InputManager([new GamepadAdapter(gamepadConfig, () => pads)]);
    expect(manager.sample().moveX).toBe(1);
    manager.reset();
    expect(manager.sample().moveX).toBe(0);
    expect(manager.getSnapshot().actions.jump.held).toBe(false);
    pads = [pad(0)];
    manager.sample();
    pads = [pad(1)];
    expect(manager.sample().actions.moveRight.pressed).toBe(true);
    manager.dispose();
  });

  it('handles unavailable gamepad APIs without throwing', () => {
    const adapter = new GamepadAdapter(gamepadConfig, () => {
      throw new Error('Unavailable');
    });
    const manager = new InputManager([adapter]);
    expect(manager.sample().moveX).toBe(0);
    manager.dispose();
  });
});
