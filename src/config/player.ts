import type { PlayerConfig } from '../modules/player';

// Experimental movement parameters from the GDD, not final balance.
export const playerConfig: PlayerConfig = {
  moveSpeed: 120,
  gravity: 900,
  jumpSpeed: 260,
  jumpCutSpeed: 130,
  coyoteTimeMs: 100,
  maxFallSpeed: 320,
  bodyWidth: 12,
  bodyHeight: 18,
  wall: {
    slideSpeed: 65,
    jumpSpeedX: 140,
    jumpSpeedY: 260,
    lockMs: 100,
    contactGraceMs: 100,
    gripDurationMs: 1200,
    jumpCostMs: 200,
  },
};
