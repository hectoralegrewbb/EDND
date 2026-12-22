import type Phaser from 'phaser';
import { validatePlayerConfig } from '../PlayerController';
import type { BodySnapshot, PlayerBody, PlayerConfig, PlayerPosition } from '../PlayerTypes';

export class ArcadeBodyAdapter implements PlayerBody {
  private disposed = false;
  private readonly config: PlayerConfig;

  constructor(
    private readonly body: Phaser.Physics.Arcade.Body,
    config: PlayerConfig,
    private readonly release: () => void,
  ) {
    validatePlayerConfig(config);
    this.config = Object.freeze({ ...config });
    body.setSize(config.bodyWidth, config.bodyHeight);
    body.setGravity(0, config.gravity);
    body.setMaxVelocity(config.moveSpeed, Math.max(config.jumpSpeed, config.maxFallSpeed));
    body.setBounce(0, 0);
    body.setCollideWorldBounds(true);
    body.allowRotation = false;
  }

  prepareStep(): void {
    const limit = this.body.velocity.y < 0 ? this.config.jumpSpeed : this.config.maxFallSpeed;
    this.body.setMaxVelocity(this.config.moveSpeed, limit);
  }

  read(): BodySnapshot {
    const { body } = this;
    return {
      x: body.center.x,
      y: body.center.y,
      velocityX: body.velocity.x,
      velocityY: body.velocity.y,
      grounded: body.blocked.down || body.touching.down,
      touchingLeft: body.blocked.left || body.touching.left,
      touchingRight: body.blocked.right || body.touching.right,
      touchingCeiling: body.blocked.up || body.touching.up,
    };
  }

  setVelocityX(value: number): void {
    this.body.setVelocityX(value);
  }

  setVelocityY(value: number): void {
    this.body.setVelocityY(value);
  }

  reset(position: PlayerPosition): void {
    this.body.reset(position.x, position.y);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.release();
  }
}
