export interface WallConfig {
  readonly slideSpeed: number;
  readonly jumpSpeedX: number;
  readonly jumpSpeedY: number;
  readonly lockMs: number;
  readonly contactGraceMs?: number;
  readonly gripDurationMs?: number;
  readonly jumpCostMs?: number;
}

export interface PlayerConfig {
  readonly moveSpeed: number;
  readonly gravity: number;
  readonly jumpSpeed: number;
  readonly maxFallSpeed: number;
  readonly bodyWidth: number;
  readonly bodyHeight: number;
  readonly jumpCutSpeed?: number;
  readonly coyoteTimeMs?: number;
  /** Remembers an early jump press until landing; 0 disables it. */
  readonly jumpBufferMs?: number;
  /** Gravity multiplier near the top of a held jump (hang time); 1 disables it. */
  readonly apexGravityScale?: number;
  /** Vertical speed under which the apex multiplier applies. */
  readonly apexSpeed?: number;
  /** Gravity multiplier while falling, for a snappier descent; 1 disables it. */
  readonly fallGravityScale?: number;
  readonly wall?: WallConfig;
}

export type PlayerState = 'idle' | 'running' | 'jumping' | 'falling';

export interface PlayerPosition {
  readonly x: number;
  readonly y: number;
}

export interface BodySnapshot extends PlayerPosition {
  readonly velocityX: number;
  readonly velocityY: number;
  readonly grounded: boolean;
  readonly touchingLeft: boolean;
  readonly touchingRight: boolean;
  readonly touchingCeiling: boolean;
}

export interface PlayerSnapshot extends BodySnapshot {
  readonly facing: -1 | 1;
  readonly state: PlayerState;
  readonly wallSliding?: boolean;
  readonly wallJumping?: boolean;
  readonly wallGripRemainingMs?: number;
}

export interface PlayerBody {
  read(): BodySnapshot;
  setVelocityX(value: number): void;
  setVelocityY(value: number): void;
  setFallSpeedLimit?(value: number | null): void;
  setGravityScale?(scale: number): void;
  reset(position: PlayerPosition): void;
  dispose(): void;
}
