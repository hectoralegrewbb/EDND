import { describe, expect, it, vi } from 'vitest';
import { playerConfig } from '../../src/config/player';
import { PlayerController } from '../../src/modules/player';
import type { BodySnapshot, PlayerBody } from '../../src/modules/player';
import { InputManager } from '../../src/modules/input';
import type { InputSnapshot } from '../../src/modules/input';

function fixture() {
  let state: BodySnapshot = {
    x: 64,
    y: 135,
    velocityX: 0,
    velocityY: 0,
    grounded: true,
    touchingLeft: false,
    touchingRight: false,
    touchingCeiling: false,
  };
  const body: PlayerBody = {
    read: () => state,
    setVelocityX: (velocityX) => {
      state = { ...state, velocityX };
    },
    setVelocityY: (velocityY) => {
      state = { ...state, velocityY };
    },
    reset: (position) => {
      state = { ...state, ...position, velocityX: 0, velocityY: 0, grounded: false };
    },
    dispose: vi.fn(),
  };
  const player = new PlayerController(body, playerConfig);
  const neutral = new InputManager().getSnapshot();
  const input = (
    moveX: -1 | 0 | 1,
    pressed = false,
    held = pressed,
    released = false,
  ): InputSnapshot => ({
    ...neutral,
    moveX,
    actions: { ...neutral.actions, jump: { pressed, held, released } },
  });
  return {
    player,
    body,
    input,
    patch(value: Partial<BodySnapshot>) {
      state = { ...state, ...value };
    },
  };
}

describe('player controller', () => {
  it('moves, faces direction and stops immediately', () => {
    const { player, input } = fixture();
    player.update(input(-1));
    expect(player.syncContacts()).toMatchObject({ velocityX: -120, facing: -1, state: 'running' });
    player.update(input(0));
    expect(player.syncContacts()).toMatchObject({ velocityX: 0, state: 'idle' });
    player.dispose();
  });

  it('jumps only on a new grounded press', () => {
    const { player, input, patch } = fixture();
    player.update(input(0, true));
    patch({ grounded: false });
    expect(player.syncContacts()).toMatchObject({ velocityY: -260, state: 'jumping' });
    patch({ velocityY: 80 });
    player.syncContacts();
    player.update(input(0, true));
    expect(player.syncContacts()).toMatchObject({ velocityY: 80, state: 'falling' });
    patch({ grounded: true, velocityY: 0 });
    player.syncContacts();
    player.update(input(0, false, true));
    expect(player.syncContacts().velocityY).toBe(0);
    player.dispose();
  });

  it('reports resolved contacts, resets and disposes only once', () => {
    const { player, body, patch } = fixture();
    patch({ touchingLeft: true, touchingCeiling: true });
    const snapshot = player.syncContacts();
    expect(snapshot.touchingLeft).toBe(true);
    expect(snapshot.touchingCeiling).toBe(true);
    expect(Object.isFrozen(snapshot)).toBe(true);
    player.reset({ x: 10, y: 20 });
    expect(player.getSnapshot()).toMatchObject({ x: 10, y: 20, velocityY: 0 });
    player.dispose();
    player.dispose();
    expect(body.dispose).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid configuration and reset coordinates', () => {
    const { player, body } = fixture();
    const config = { ...playerConfig, gravity: NaN };
    expect(() => new PlayerController(body, config)).toThrow(RangeError);
    expect(() => player.reset({ x: Infinity, y: 0 })).toThrow(RangeError);
    player.dispose();
  });
});

describe('variable jump and coyote time', () => {
  it('cuts an ascending jump once, without changing the falling velocity', () => {
    const { player, input, patch } = fixture();
    player.update(input(0, true));
    patch({ grounded: false, velocityY: -245 });
    player.syncContacts();
    player.update(input(0, false, false, true));
    expect(player.syncContacts().velocityY).toBe(-130);
    patch({ velocityY: 75 });
    player.syncContacts();
    player.update(input(0, false, false, true));
    expect(player.syncContacts().velocityY).toBe(75);
    player.dispose();
  });

  it('supports a press and release within the same simulation tick', () => {
    const { player, input, patch } = fixture();
    player.update(input(0, true, false, true));
    patch({ grounded: false });
    expect(player.syncContacts().velocityY).toBe(-130);
    player.dispose();
  });

  it.each([0, 5])('allows coyote jump after %i elapsed airborne steps', (elapsed) => {
    const { player, input, patch } = fixture();
    patch({ grounded: false, velocityY: 15 });
    player.syncContacts();
    for (let i = 0; i < elapsed; i += 1) player.update(input(0));
    player.update(input(0, true));
    expect(player.syncContacts().velocityY).toBe(-260);
    player.dispose();
  });

  it('expires coyote at six elapsed steps and never grants it on spawn', () => {
    const { player, input, patch } = fixture();
    patch({ grounded: false, velocityY: 15 });
    player.syncContacts();
    for (let i = 0; i < 6; i += 1) player.update(input(0));
    player.update(input(0, true));
    expect(player.syncContacts().velocityY).toBe(15);
    player.reset({ x: 30, y: 30 });
    player.update(input(0, true));
    expect(player.syncContacts().velocityY).toBe(0);
    player.dispose();
  });

  it('consumes the single jump even when pressing again during coyote time', () => {
    const { player, input, patch } = fixture();
    patch({ grounded: false, velocityY: 15 });
    player.syncContacts();
    player.update(input(0, true));
    patch({ velocityY: -200 });
    player.syncContacts();
    player.update(input(0, true));
    expect(player.syncContacts().velocityY).toBe(-200);
    player.dispose();
  });

  it('does not advance coyote time when the simulation is not stepping', () => {
    const { player, input, patch } = fixture();
    patch({ grounded: false, velocityY: 15 });
    player.syncContacts();
    for (let i = 0; i < 100; i += 1) player.getSnapshot();
    player.update(input(0, true));
    expect(player.syncContacts().velocityY).toBe(-260);
    player.dispose();
  });

  it('rejects an excessive cut speed and negative coyote duration', () => {
    const { body, player } = fixture();
    const invalidCut = { ...playerConfig, jumpCutSpeed: 300 };
    const invalidCoyote = { ...playerConfig, coyoteTimeMs: -1 };
    expect(() => new PlayerController(body, invalidCut)).toThrow(RangeError);
    expect(() => new PlayerController(body, invalidCoyote)).toThrow(RangeError);
    player.dispose();
  });
});
