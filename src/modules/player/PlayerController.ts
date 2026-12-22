import type { InputSnapshot } from '../input';
import { JumpController } from './JumpController';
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
  if (
    required.some((value) => !Number.isFinite(value) || value <= 0) ||
    !Number.isFinite(cut) ||
    cut <= 0 ||
    cut > config.jumpSpeed ||
    !Number.isFinite(coyote) ||
    coyote < 0
  ) {
    throw new RangeError('Invalid player configuration');
  }
}

export class PlayerController {
  private readonly config: PlayerConfig;
  private readonly jump: JumpController;
  private facing: -1 | 1 = 1;
  private snapshot: PlayerSnapshot;
  private disposed = false;

  constructor(
    private readonly body: PlayerBody,
    config: PlayerConfig,
  ) {
    validatePlayerConfig(config);
    this.config = Object.freeze({ ...config });
    this.snapshot = this.readSnapshot();
    this.jump = new JumpController(
      config.jumpSpeed,
      config.jumpCutSpeed ?? config.jumpSpeed,
      config.coyoteTimeMs ?? 0,
      this.snapshot.grounded,
    );
  }

  private readSnapshot(): PlayerSnapshot {
    const body = this.body.read();
    let state: PlayerState;
    if (body.grounded) state = Math.abs(body.velocityX) > 0 ? 'running' : 'idle';
    else state = body.velocityY < 0 ? 'jumping' : 'falling';
    return Object.freeze({ ...body, facing: this.facing, state });
  }

  update(input: InputSnapshot, stepMs = 1000 / 60): void {
    if (this.disposed) return;
    if (!Number.isFinite(stepMs) || stepMs <= 0) return;
    const direction = input.moveX;
    if (direction !== 0) this.facing = direction;
    this.body.setVelocityX(direction * this.config.moveSpeed);
    const velocity = this.jump.update(input.actions.jump, this.snapshot.velocityY, stepMs);
    if (velocity !== undefined) this.body.setVelocityY(velocity);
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
