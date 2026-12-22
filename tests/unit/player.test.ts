import { describe, expect, it, vi } from 'vitest';
import { playerConfig } from '../../src/config/player';
import { PlayerController } from '../../src/modules/player';
import type { BodySnapshot, PlayerBody } from '../../src/modules/player';
import { InputManager } from '../../src/modules/input';
import type { InputSnapshot } from '../../src/modules/input';

function fixture(grounded = true) {
  let state: BodySnapshot = {
    x: 64,
    y: 135,
    velocityX: 0,
    velocityY: 0,
    grounded,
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
    setFallSpeedLimit: vi.fn(),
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

describe('wall mechanics', () => {
  it('caps a downward wall slide only when holding toward the wall', () => {
    const { player, body, input, patch } = fixture(false);
    patch({ touchingRight: true, velocityY: 200 });
    player.syncContacts();
    player.update(input(1));
    expect(player.syncContacts()).toMatchObject({ velocityY: 65, wallSliding: true });
    expect(body.setFallSpeedLimit).toHaveBeenLastCalledWith(65);
    player.update(input(-1));
    expect(body.setFallSpeedLimit).toHaveBeenLastCalledWith(null);
    expect(player.syncContacts().wallSliding).toBe(false);
    player.dispose();
  });

  it('jumps away from either side and preserves the launch for six steps', () => {
    const { player, input, patch } = fixture(false);
    patch({ touchingRight: true, velocityY: 100 });
    player.syncContacts();
    player.update(input(1, true));
    expect(player.syncContacts()).toMatchObject({
      velocityX: -140,
      velocityY: -260,
      facing: -1,
      wallJumping: true,
    });
    patch({ touchingRight: false });
    player.syncContacts();
    for (let i = 0; i < 5; i += 1) {
      player.update(input(1, false, true));
      expect(player.syncContacts().velocityX).toBe(-140);
    }
    player.update(input(1, false, true));
    expect(player.syncContacts().velocityX).toBe(120);
    patch({ touchingLeft: true, velocityY: 80 });
    player.syncContacts();
    player.update(input(-1, true));
    expect(player.syncContacts()).toMatchObject({ velocityX: 140, velocityY: -260 });
    player.dispose();
  });

  it('allows repeated jumps on the same side while grip remains', () => {
    const { player, input, patch } = fixture(false);
    patch({ touchingRight: true, velocityY: 80 });
    player.syncContacts();
    player.update(input(1, true));
    expect(player.syncContacts().wallGripRemainingMs).toBe(1000);
    patch({ touchingRight: false });
    player.syncContacts();
    for (let i = 0; i < 5; i += 1) player.update(input(0, false, true));
    patch({ touchingRight: true, velocityY: 50 });
    player.syncContacts();
    player.update(input(1, true));
    expect(player.syncContacts()).toMatchObject({
      velocityX: -140,
      velocityY: -260,
      wallGripRemainingMs: 800,
    });
    player.dispose();
  });

  it('keeps the normal jump when grounded at a wall', () => {
    const { player, input, patch } = fixture();
    patch({ touchingRight: true });
    player.syncContacts();
    player.update(input(1, true));
    expect(player.syncContacts()).toMatchObject({ velocityX: 120, velocityY: -260 });
    player.dispose();
  });

  it('cuts a short wall jump and rejects invalid wall speed', () => {
    const { player, body, input, patch } = fixture(false);
    patch({ touchingRight: true, velocityY: 80 });
    player.syncContacts();
    player.update(input(1, true, false, true));
    expect(player.syncContacts().velocityY).toBe(-130);
    const invalid = {
      ...playerConfig,
      wall: { slideSpeed: 500, jumpSpeedX: 140, jumpSpeedY: 260, lockMs: 100 },
    };
    expect(() => new PlayerController(body, invalid)).toThrow(RangeError);
    player.dispose();
  });
});

describe('wall contact grace', () => {
  it('allows a wall jump after releasing direction and losing lateral contact', () => {
    const { player, input, patch } = fixture(false);
    patch({ touchingRight: true, velocityY: 100 });
    player.syncContacts();
    player.update(input(0));
    patch({ touchingRight: false, velocityY: 115 });
    player.syncContacts();
    player.update(input(0, true));
    expect(player.syncContacts()).toMatchObject({
      velocityX: -140,
      velocityY: -260,
      wallJumping: true,
      wallSliding: false,
    });
    player.dispose();
  });

  it('expires the previous contact after six airborne steps', () => {
    const { player, input, patch } = fixture(false);
    patch({ touchingLeft: true, velocityY: 100 });
    player.syncContacts();
    player.update(input(-1));
    patch({ touchingLeft: false, velocityY: 80 });
    player.syncContacts();
    for (let i = 0; i < 6; i += 1) player.update(input(0));
    player.update(input(0, true));
    expect(player.syncContacts()).toMatchObject({ velocityY: 80, wallJumping: false });
    player.dispose();
  });

  it('does not slide or spend grip on remembered contact alone', () => {
    const { player, input, patch } = fixture(false);
    patch({ touchingRight: true, velocityY: 100 });
    player.syncContacts();
    player.update(input(0));
    patch({ touchingRight: false, velocityY: 50 });
    player.syncContacts();
    player.update(input(1));
    expect(player.syncContacts()).toMatchObject({
      velocityY: 50,
      wallSliding: false,
      wallGripRemainingMs: 1200,
    });
    player.dispose();
  });

  it('clears contact grace on reset and validates the duration', () => {
    const { player, body, input, patch } = fixture(false);
    patch({ touchingRight: true, velocityY: 100 });
    player.syncContacts();
    player.update(input(0));
    player.reset({ x: 70, y: 30 });
    patch({ touchingRight: false, velocityY: 30 });
    player.syncContacts();
    player.update(input(0, true));
    expect(player.syncContacts().velocityY).toBe(30);
    const invalid = {
      ...playerConfig,
      wall: { slideSpeed: 65, jumpSpeedX: 140, jumpSpeedY: 260, lockMs: 100, contactGraceMs: -1 },
    };
    expect(() => new PlayerController(body, invalid)).toThrow(RangeError);
    player.dispose();
  });
});

describe('wall grip stamina', () => {
  it('spends 72 slide steps, releases the fall cap and rejects jumps when exhausted', () => {
    const { player, body, input, patch } = fixture(false);
    patch({ touchingRight: true, velocityY: 65 });
    player.syncContacts();
    for (let i = 0; i < 72; i += 1) {
      player.update(input(1));
      player.syncContacts();
    }
    expect(player.getSnapshot().wallGripRemainingMs).toBe(0);
    player.update(input(1, true));
    expect(player.syncContacts()).toMatchObject({
      wallSliding: false,
      wallJumping: false,
      velocityY: 65,
      wallGripRemainingMs: 0,
    });
    expect(body.setFallSpeedLimit).toHaveBeenLastCalledWith(null);
    player.dispose();
  });

  it('shares grip across contacts and does not refill it when idle or paused', () => {
    const { player, input, patch } = fixture(false);
    patch({ touchingRight: true, velocityY: 65 });
    player.syncContacts();
    for (let i = 0; i < 12; i += 1) player.update(input(1));
    const before = player.syncContacts().wallGripRemainingMs;
    expect(before).toBeCloseTo(1000);
    patch({ touchingRight: false, velocityY: 100 });
    player.syncContacts();
    for (let i = 0; i < 120; i += 1) player.update(input(0));
    for (let i = 0; i < 120; i += 1) player.getSnapshot();
    expect(player.syncContacts().wallGripRemainingMs).toBe(before);
    patch({ touchingLeft: true });
    player.syncContacts();
    player.update(input(-1, true));
    expect(player.syncContacts().wallGripRemainingMs).toBeCloseTo(800);
    player.dispose();
  });

  it('charges every wall jump, blocks the seventh, and replenishes on landing', () => {
    const { player, input, patch } = fixture(false);
    for (let i = 0; i < 6; i += 1) {
      patch({ touchingRight: true, velocityY: 80 });
      player.syncContacts();
      player.update(input(1, true));
      expect(player.syncContacts().velocityY).toBe(-260);
      patch({ touchingRight: false });
      player.syncContacts();
      for (let j = 0; j < 5; j += 1) player.update(input(0, false, true));
    }
    patch({ touchingRight: true, velocityY: 80 });
    player.syncContacts();
    player.update(input(1, true));
    expect(player.syncContacts()).toMatchObject({ velocityY: 80, wallGripRemainingMs: 0 });
    patch({ grounded: true, velocityY: 0 });
    expect(player.syncContacts().wallGripRemainingMs).toBe(1200);
    player.dispose();
  });

  it('rejects invalid grip budgets and jump costs', () => {
    const { player, body } = fixture();
    const wall = {
      slideSpeed: 65,
      jumpSpeedX: 140,
      jumpSpeedY: 260,
      lockMs: 100,
      gripDurationMs: 100,
      jumpCostMs: 200,
    };
    expect(() => new PlayerController(body, { ...playerConfig, wall })).toThrow(RangeError);
    player.dispose();
  });
});
