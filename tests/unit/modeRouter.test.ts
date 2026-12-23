import { describe, expect, it } from 'vitest';
import { resolveGameMode } from '../../src/app/modeRouter';
import { movementSandboxConfig } from '../../src/config/movementSandbox';
import { verticalSliceConfig } from '../../src/config/verticalSlice';

describe('mode router', () => {
  it('plays the campaign for missing or unknown modes', () => {
    for (const search of ['', '?mode=', '?mode=toString', '?mode=nope']) {
      const mode = resolveGameMode(search);
      expect(mode.name).toBe('campaign');
      expect(mode.movement).toBe(false);
    }
  });

  it('keeps the integration sandbox reachable', () => {
    const mode = resolveGameMode('?mode=integration');
    expect(mode.name).toBe('integration');
    expect(mode.layout).toBe(movementSandboxConfig);
  });

  it('turns level 1 into the full slice with the root cave art', () => {
    const mode = resolveGameMode('?mode=level1');
    expect(mode).toMatchObject({
      rootCave: true,
      slice: true,
      descent: true,
      enemies: true,
      hazards: true,
      health: true,
      combat: true,
      movement: true,
    });
    expect(mode.layout).toBe(verticalSliceConfig);
  });

  it('keeps simpler modes isolated', () => {
    const combat = resolveGameMode('?mode=combat');
    expect(combat.combat).toBe(true);
    expect(combat.health).toBe(false);
    expect(resolveGameMode('?mode=movement').descent).toBe(false);
  });
});
