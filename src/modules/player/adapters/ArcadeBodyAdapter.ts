import type Phaser from 'phaser';
import { validatePlayerConfig } from '../PlayerController';
import type { BodySnapshot, PlayerBody, PlayerConfig, PlayerPosition } from '../PlayerTypes';

export class ArcadeBodyAdapter implements PlayerBody {
  private disposed = false;
  private fallLimit: number | null = null;
  private readonly config: PlayerConfig;

  constructor(
    private readonly body: Phaser.Physics.Arcade.Body,
    config: PlayerConfig,
    private readonly release: () => void,
  ) {
    validatePlayerConfig(config);
    this.config = Object.freeze({
      ...config,
      ...(config.wall ? { wall: Object.freeze({ ...config.wall }) } : {}),
    });
    body.setSize(config.bodyWidth, config.bodyHeight);
    body.setGravity(0, config.gravity);
    this.prepareStep();
    body.setBounce(0, 0);
    body.setCollideWorldBounds(true);
    body.allowRotation = false;
  }

  prepareStep(): void {
    const upward = Math.max(this.config.jumpSpeed, this.config.wall?.jumpSpeedY ?? 0);
    const downward = this.fallLimit ?? this.config.maxFallSpeed;
    const horizontal = Math.max(this.config.moveSpeed, this.config.wall?.jumpSpeedX ?? 0);
    this.body.setMaxVelocity(horizontal, this.body.velocity.y < 0 ? upward : downward);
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

  setGravityScale(scale: number): void {
    this.body.setGravity(0, this.config.gravity * scale);
  }

  setFallSpeedLimit(value: number | null): void {
    this.fallLimit = value;
  }

  reset(position: PlayerPosition): void {
    this.fallLimit = null;
    this.body.reset(position.x, position.y);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.release();
  }
}
