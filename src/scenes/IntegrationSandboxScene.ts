import Phaser from 'phaser';
import type { GameRuntime, RuntimeFrame, SandboxConfig } from '../core';
import type { Size } from '../modules/viewport';

export class IntegrationSandboxScene extends Phaser.Scene {
  private marker: Phaser.GameObjects.Rectangle | undefined;

  constructor(
    private readonly runtime: GameRuntime,
    private readonly logicalSize: Size,
    private readonly config: SandboxConfig,
    private readonly onReady: () => void,
    private readonly onFrame: (frame: RuntimeFrame) => void,
  ) {
    super({ key: 'IntegrationSandbox' });
  }

  create(): void {
    const { width, height } = this.logicalSize;
    const grid = this.add.graphics();
    grid.fillStyle(0x454c66, 0.65);
    const step = Math.max(1, this.config.gridStep);
    for (let x = 0; x < width; x += step) grid.fillRect(x, 0, 1, height);
    for (let y = 0; y < height; y += step) grid.fillRect(0, y, width, 1);

    const frame = this.runtime.getFrame();
    const size = Math.min(this.config.markerSize, width, height);
    this.marker = this.add.rectangle(frame.x, frame.y, size, size, 0xfff1d0);
    this.onFrame(frame);
    this.onReady();
  }

  update(_time: number, delta: number): void {
    const frame = this.runtime.update(delta);
    this.marker?.setPosition(frame.x, frame.y);
    this.marker?.setFillStyle(frame.jumpActive ? 0xb5d97a : 0xfff1d0);
    this.onFrame(frame);
  }
}
