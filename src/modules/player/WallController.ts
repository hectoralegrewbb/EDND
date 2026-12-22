import type { MoveX } from '../input';
import type { BodySnapshot, WallConfig } from './PlayerTypes';

interface WallDecision {
  readonly velocityX?: number;
  readonly jumpDirection?: -1 | 1;
  readonly sliding: boolean;
  readonly launching: boolean;
}

/** Internal wall policy. A wall is identified by contact side, not collider identity. */
export class WallController {
  private lastJumpSide: -1 | 0 | 1 = 0;
  private launchDirection: -1 | 1 = 1;
  private remainingMs = 0;
  private contactSide: -1 | 0 | 1 = 0;
  private contactRemainingMs = 0;

  constructor(private readonly config: WallConfig) {}

  reset(): void {
    this.lastJumpSide = 0;
    this.remainingMs = 0;
    this.contactSide = 0;
    this.contactRemainingMs = 0;
  }

  update(body: BodySnapshot, direction: MoveX, jump: boolean, stepMs: number): WallDecision {
    if (body.grounded) {
      this.reset();
      return { sliding: false, launching: false };
    }

    if (this.remainingMs > 1e-8) {
      this.remainingMs = Math.max(0, this.remainingMs - stepMs);
      return {
        velocityX: this.launchDirection * this.config.jumpSpeedX,
        sliding: false,
        launching: true,
      };
    }

    let side: -1 | 0 | 1 = 0;
    if (body.touchingLeft && body.touchingRight) side = direction;
    else if (body.touchingLeft) side = -1;
    else if (body.touchingRight) side = 1;

    if (side !== 0) {
      this.contactSide = side;
      this.contactRemainingMs = this.config.contactGraceMs ?? 0;
    }
    const jumpSide = side !== 0 ? side : this.contactRemainingMs > 1e-8 ? this.contactSide : 0;

    if (jump && jumpSide !== 0 && jumpSide !== this.lastJumpSide) {
      this.lastJumpSide = jumpSide;
      this.launchDirection = jumpSide === -1 ? 1 : -1;
      this.contactSide = 0;
      this.contactRemainingMs = 0;
      this.remainingMs = Math.max(0, this.config.lockMs - stepMs);
      return {
        velocityX: this.launchDirection * this.config.jumpSpeedX,
        jumpDirection: this.launchDirection,
        sliding: false,
        launching: true,
      };
    }

    if (side === 0) {
      this.contactRemainingMs = Math.max(0, this.contactRemainingMs - stepMs);
    }

    return {
      sliding: side !== 0 && direction === side && body.velocityY >= 0,
      launching: false,
    };
  }
}
