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
  const input = (moveX: -1 | 0 | 1, pressed = false, held = pressed): InputSnapshot => ({
    ...neutral,
    moveX,
    actions: { ...neutral.actions, jump: { pressed, held, released: false } },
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
