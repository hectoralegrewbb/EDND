import type { InputSnapshot } from '../input';
import type {
  PlayerBody,
  PlayerConfig,
  PlayerPosition,
  PlayerSnapshot,
  PlayerState,
} from './PlayerTypes';

export function validatePlayerConfig(config: PlayerConfig): void {
  if (Object.values(config).some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError('Invalid player configuration');
  }
}

export class PlayerController {
  private readonly config: PlayerConfig;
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
  }

  private readSnapshot(): PlayerSnapshot {
    const body = this.body.read();
    let state: PlayerState;
    if (body.grounded) state = Math.abs(body.velocityX) > 0 ? 'running' : 'idle';
    else state = body.velocityY < 0 ? 'jumping' : 'falling';
    return Object.freeze({ ...body, facing: this.facing, state });
  }

  update(input: InputSnapshot): void {
    if (this.disposed) return;
    const direction = input.moveX;
    if (direction !== 0) this.facing = direction;
    this.body.setVelocityX(direction * this.config.moveSpeed);
    if (input.actions.jump.pressed && this.snapshot.grounded) {
      this.body.setVelocityY(-this.config.jumpSpeed);
    }
  }

  syncContacts(): PlayerSnapshot {
    if (!this.disposed) this.snapshot = this.readSnapshot();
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
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.body.dispose();
  }
}
