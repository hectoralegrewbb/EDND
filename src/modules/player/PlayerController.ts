import type { InputSnapshot } from '../input';
import { JumpController } from './JumpController';
import {
  DEFAULT_GRIP_DURATION_MS,
  DEFAULT_WALL_JUMP_COST_MS,
  WallController,
} from './WallController';
import type {
  PlayerBody,
  PlayerConfig,
  PlayerPosition,
  PlayerSnapshot,
  PlayerState,
} from './PlayerTypes';

export function validatePlayerConfig(config: PlayerConfig): void {
  const required = [
    config.moveSpeed,
    config.gravity,
    config.jumpSpeed,
    config.maxFallSpeed,
    config.bodyWidth,
    config.bodyHeight,
  ];
  const cut = config.jumpCutSpeed ?? config.jumpSpeed;
  const coyote = config.coyoteTimeMs ?? 0;
  const buffer = config.jumpBufferMs ?? 0;
  const shaping = [
    config.apexGravityScale ?? 1,
    config.fallGravityScale ?? 1,
    config.apexSpeed ?? 0,
  ];
  const wall = config.wall;
  const gripDuration = wall?.gripDurationMs ?? DEFAULT_GRIP_DURATION_MS;
  const jumpCost = wall?.jumpCostMs ?? DEFAULT_WALL_JUMP_COST_MS;
  if (
    required.some((value) => !Number.isFinite(value) || value <= 0) ||
    !Number.isFinite(cut) ||
    cut <= 0 ||
    cut > config.jumpSpeed ||
    !Number.isFinite(coyote) ||
    coyote < 0 ||
    !Number.isFinite(buffer) ||
    buffer < 0 ||
    shaping.some((value) => !Number.isFinite(value) || value < 0) ||
    (wall !== undefined &&
      (!Number.isFinite(wall.slideSpeed) ||
        wall.slideSpeed <= 0 ||
        wall.slideSpeed > config.maxFallSpeed ||
        !Number.isFinite(wall.jumpSpeedX) ||
        wall.jumpSpeedX <= 0 ||
        !Number.isFinite(wall.jumpSpeedY) ||
        wall.jumpSpeedY <= 0 ||
        !Number.isFinite(wall.lockMs) ||
        wall.lockMs < 0 ||
        !Number.isFinite(wall.contactGraceMs ?? 0) ||
        (wall.contactGraceMs ?? 0) < 0 ||
        !Number.isFinite(gripDuration) ||
        gripDuration <= 0 ||
        !Number.isFinite(jumpCost) ||
        jumpCost <= 0 ||
        jumpCost > gripDuration))
  ) {
    throw new RangeError('Invalid player configuration');
  }
}

export class PlayerController {
  private readonly config: PlayerConfig;
  private readonly jump: JumpController;
  private readonly wall: WallController | undefined;
  private wallSliding = false;
  private wallJumping = false;
  private facing: -1 | 1 = 1;
  private snapshot: PlayerSnapshot;
  private disposed = false;

  constructor(
    private readonly body: PlayerBody,
    config: PlayerConfig,
  ) {
    validatePlayerConfig(config);
    this.config = Object.freeze({
      ...config,
      ...(config.wall ? { wall: Object.freeze({ ...config.wall }) } : {}),
    });
    this.wall = config.wall ? new WallController(Object.freeze({ ...config.wall })) : undefined;
    this.snapshot = this.readSnapshot();
    this.jump = new JumpController(
      config.jumpSpeed,
      config.jumpCutSpeed ?? config.jumpSpeed,
      config.coyoteTimeMs ?? 0,
      this.snapshot.grounded,
      config.jumpBufferMs ?? 0,
    );
  }

  private readSnapshot(): PlayerSnapshot {
    const body = this.body.read();
    if (body.grounded && body.velocityY >= 0) this.wall?.reset();
    let state: PlayerState;
    if (body.grounded) state = Math.abs(body.velocityX) > 0 ? 'running' : 'idle';
    else state = body.velocityY < 0 ? 'jumping' : 'falling';
    return Object.freeze({
      ...body,
      facing: this.facing,
      state,
      wallSliding:
        this.wallSliding &&
        !body.grounded &&
        body.velocityY >= 0 &&
        (body.touchingLeft || body.touchingRight),
      wallJumping: this.wallJumping && !body.grounded,
      ...(this.wall ? { wallGripRemainingMs: this.wall.getGripRemainingMs() } : {}),
    });
  }

  private shapeGravity(held: boolean): void {
    const { apexGravityScale = 1, fallGravityScale = 1, apexSpeed = 0 } = this.config;
    if (apexGravityScale === 1 && fallGravityScale === 1) return;
    const { grounded, velocityY } = this.snapshot;
    let scale = 1;
    if (!grounded && held && Math.abs(velocityY) < apexSpeed) scale = apexGravityScale;
    else if (!grounded && velocityY > apexSpeed && !this.wallSliding) scale = fallGravityScale;
    this.body.setGravityScale?.(scale);
  }

  update(input: InputSnapshot, stepMs = 1000 / 60): void {
    if (this.disposed) return;
    if (!Number.isFinite(stepMs) || stepMs <= 0) return;
    this.shapeGravity(input.actions.jump.held);
    const direction = input.moveX;
    const action = input.actions.jump;
    const wall = this.wall?.update(
      this.snapshot,
      direction,
      action.pressed && !this.jump.canJump(),
      stepMs,
    );
    this.wallSliding = wall?.sliding ?? false;
    this.wallJumping = wall?.launching ?? false;
    const vx = wall?.velocityX ?? direction * this.config.moveSpeed;
    if (vx !== 0) this.facing = vx < 0 ? -1 : 1;
    this.body.setVelocityX(vx);

    const settings = this.config.wall;
    this.body.setFallSpeedLimit?.(this.wallSliding && settings ? settings.slideSpeed : null);
    if (wall?.jumpDirection !== undefined && settings) {
      this.body.setVelocityY(this.jump.beginExternalJump(settings.jumpSpeedY, action.held));
      return;
    }
    const velocity = this.jump.update(action, this.snapshot.velocityY, stepMs);
    if (velocity !== undefined) {
      this.wallSliding = false;
      this.body.setFallSpeedLimit?.(null);
      this.body.setVelocityY(velocity);
    } else if (this.wallSliding && settings && this.snapshot.velocityY > settings.slideSpeed) {
      this.body.setVelocityY(settings.slideSpeed);
    }
  }

  syncContacts(): PlayerSnapshot {
    if (!this.disposed) {
      this.snapshot = this.readSnapshot();
      this.jump.sync(this.snapshot);
    }
    return this.snapshot;
  }

  getSnapshot(): PlayerSnapshot {
    return this.snapshot;
  }

  reset(position: PlayerPosition): void {
    if (this.disposed) return;
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
      throw new RangeError('Invalid player position');
    }
    this.body.reset(position);
    this.body.setFallSpeedLimit?.(null);
    this.wall?.reset();
    this.wallSliding = false;
    this.wallJumping = false;
    this.facing = 1;
    this.snapshot = this.readSnapshot();
    this.jump.reset(false);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.body.dispose();
  }
}
