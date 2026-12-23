import type { ActionState } from '../input';
import type { BodySnapshot } from './PlayerTypes';

/** Internal jump policy; time advances only on actual simulation steps. */
export class JumpController {
  private grounded: boolean;
  private available: boolean;
  private remainingMs = 0;
  private risingFromJump = false;
  private bufferedMs = 0;

  constructor(
    private readonly jumpSpeed: number,
    private readonly cutSpeed: number,
    private readonly coyoteMs: number,
    grounded: boolean,
    private readonly bufferMs = 0,
  ) {
    this.grounded = grounded;
    this.available = grounded;
  }

  canJump(): boolean {
    return this.available && (this.grounded || this.remainingMs > 1e-8);
  }

  beginExternalJump(speed: number, held: boolean): number {
    this.available = false;
    this.bufferedMs = 0;
    this.remainingMs = 0;
    this.risingFromJump = held;
    return held ? -speed : -Math.min(speed, this.cutSpeed);
  }

  update(action: ActionState, velocityY: number, stepMs: number): number | undefined {
    let next: number | undefined;
    if (action.pressed && !this.canJump()) this.bufferedMs = this.bufferMs;
    const buffered = this.bufferedMs > 1e-8 && action.held;
    if ((action.pressed || buffered) && this.canJump()) {
      this.available = false;
      this.remainingMs = 0;
      this.bufferedMs = 0;
      this.risingFromJump = true;
      next = -this.jumpSpeed;
    } else {
      this.bufferedMs = Math.max(0, this.bufferedMs - stepMs);
    }

    const velocity = next ?? velocityY;
    if (this.risingFromJump && !action.held && velocity < -this.cutSpeed) {
      next = -this.cutSpeed;
      this.risingFromJump = false;
    }

    if (!this.grounded) {
      this.remainingMs = Math.max(0, this.remainingMs - stepMs);
      if (this.remainingMs <= 1e-8) this.available = false;
    }
    return next;
  }

  sync(body: BodySnapshot): void {
    const grounded = body.grounded && body.velocityY >= 0;
    if (grounded) {
      if (!this.grounded) this.available = true;
      this.remainingMs = 0;
      this.risingFromJump = false;
    } else if (this.grounded && this.available) {
      this.remainingMs = this.coyoteMs;
    }

    if (body.touchingCeiling || body.velocityY >= 0) this.risingFromJump = false;
    this.grounded = grounded;
  }

  reset(grounded: boolean): void {
    this.grounded = grounded;
    this.available = grounded;
    this.remainingMs = 0;
    this.risingFromJump = false;
    this.bufferedMs = 0;
  }
}
