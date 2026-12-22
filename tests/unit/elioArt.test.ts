import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PlayerSnapshot } from '../../src/modules/player';
import {
  ELIO_FRAME_HEIGHT,
  ELIO_FRAME_WIDTH,
  ROOT_CAVE_RENDER_SCALE,
  selectElioFrame,
} from '../../src/modules/presentation/RootCaveAssets';

const player: PlayerSnapshot = {
  x: 80,
  y: 103,
  velocityX: 0,
  velocityY: 0,
  grounded: true,
  touchingLeft: false,
  touchingRight: false,
  touchingCeiling: false,
  state: 'idle',
  facing: 1,
};

describe('Elio approved concept atlas', () => {
  it('contains the verified transparent source extraction at native resolution', () => {
    const bytes = readFileSync(
      new URL('../../src/modules/presentation/assets/elio-atlas.png', import.meta.url),
    );
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      'aae45ba0279b5a7aa00fa0452fbcd0ce15f751d3b19d7d4078ccb36af6cbb6f0',
    );
    expect(bytes.readUInt32BE(16)).toBe(ELIO_FRAME_WIDTH * 6);
    expect(bytes.readUInt32BE(20)).toBe(ELIO_FRAME_HEIGHT * 3);
    expect(ROOT_CAVE_RENDER_SCALE).toBe(2);
  });

  it('selects poses using existing simulation snapshots', () => {
    expect(selectElioFrame(player, undefined, 0)).toBe(0);
    expect(selectElioFrame(player, undefined, 48)).toBe(3);
    expect(selectElioFrame({ ...player, state: 'running' }, undefined, 25)).toBe(9);
    expect(selectElioFrame({ ...player, state: 'jumping' }, undefined, 0)).toBe(10);
    expect(selectElioFrame({ ...player, state: 'falling' }, undefined, 0)).toBe(11);
    expect(selectElioFrame({ ...player, wallSliding: true }, undefined, 0)).toBe(12);
    expect(selectElioFrame({ ...player, wallJumping: true }, undefined, 0)).toBe(13);
    const health = { hearts: 2, maxHearts: 3, invulnerabilityRemainingMs: 1000, dead: false };
    expect(selectElioFrame(player, health, 0)).toBe(14);
    expect(selectElioFrame(player, { ...health, hearts: 0, dead: true }, 0)).toBe(15);
  });
});
