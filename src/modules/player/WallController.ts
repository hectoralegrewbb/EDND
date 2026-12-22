import type { MoveX } from '../input';
import type { BodySnapshot, WallConfig } from './PlayerTypes';

export const DEFAULT_GRIP_DURATION_MS = 1200;
export const DEFAULT_WALL_JUMP_COST_MS = 200;
const EPSILON = 1e-8;

interface WallDecision {
  readonly velocityX?: number;
  readonly jumpDirection?: -1 | 1;
  readonly sliding: boolean;
  readonly launching: boolean;
}

/** Internal wall policy. Grip is shared by all walls until the next landing. */
export class WallController {
  private readonly gripDurationMs: number;
  private readonly jumpCostMs: number;
  private gripRemainingMs: number;
  private launchDirection: -1 | 1 = 1;
  private remainingMs = 0;
  private contactSide: -1 | 0 | 1 = 0;
  private contactRemainingMs = 0;

  constructor(private readonly config: WallConfig) {
    this.gripDurationMs = config.gripDurationMs ?? DEFAULT_GRIP_DURATION_MS;
    this.jumpCostMs = config.jumpCostMs ?? DEFAULT_WALL_JUMP_COST_MS;
    this.gripRemainingMs = this.gripDurationMs;
  }

  getGripRemainingMs(): number {
    return this.gripRemainingMs;
  }

  private spendGrip(amount: number): void {
    const remaining = this.gripRemainingMs - amount;
    this.gripRemainingMs = remaining <= EPSILON ? 0 : remaining;
  }

  reset(): void {
    this.gripRemainingMs = this.gripDurationMs;
    this.remainingMs = 0;
    this.contactSide = 0;
    this.contactRemainingMs = 0;
  }

  update(body: BodySnapshot, direction: MoveX, jump: boolean, stepMs: number): WallDecision {
    if (body.grounded && body.velocityY >= 0) {
      this.reset();
      return { sliding: false, launching: false };
    }

    if (this.remainingMs > EPSILON) {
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
    const jumpSide = side !== 0 ? side : this.contactRemainingMs > EPSILON ? this.contactSide : 0;

    if (jump && jumpSide !== 0 && this.gripRemainingMs + EPSILON >= this.jumpCostMs) {
      this.spendGrip(this.jumpCostMs);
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

    const sliding =
      side !== 0 && direction === side && body.velocityY >= 0 && this.gripRemainingMs > EPSILON;
    if (sliding) this.spendGrip(stepMs);
    return { sliding, launching: false };
  }
}
