import type Phaser from 'phaser';
import type { PlayerConfig, PlayerSnapshot } from '../player';
import type { EnemySnapshot } from '../enemies';
import type { HazardSnapshot } from '../hazards';
import type { HealthSnapshot } from '../combat';
import type { GoalRect } from '../progression';
import { pixelFrames, pixelPalette } from './RootCavePixels';
import type { PixelFrame } from './RootCavePixels';

interface CaveLayout {
  readonly width: number;
  readonly height: number;
  readonly solids: readonly GoalRect[];
  readonly goal?: GoalRect;
}

function paint(
  graphics: Phaser.GameObjects.Graphics,
  frame: PixelFrame,
  x: number,
  y: number,
  flip = false,
  maxWidth = Infinity,
): void {
  frame.forEach((row, dy) => {
    for (let dx = 0; dx < Math.min(row.length, maxWidth); dx += 1) {
      const color = pixelPalette[row[flip ? row.length - 1 - dx : dx] ?? '.'];
      if (color === undefined) continue;
      graphics.fillStyle(color);
      graphics.fillRect(Math.round(x) + dx, Math.round(y) + dy, 1, 1);
    }
  });
}

export class RootCaveView {
  private readonly terrain: Phaser.GameObjects.Graphics;
  private readonly actors: Phaser.GameObjects.Graphics;
  private readonly hud: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    layout: CaveLayout,
    private readonly config: PlayerConfig,
  ) {
    this.terrain = scene.add.graphics().setDepth(-10);
    this.actors = scene.add.graphics().setDepth(10);
    this.hud = scene.add.graphics().setDepth(20).setScrollFactor(0);
    this.drawTerrain(layout);
  }

  private drawTerrain(layout: CaveLayout): void {
    const g = this.terrain;
    const { width, height } = layout;
    g.fillStyle(0x172a3a);
    g.fillRect(0, 0, width, height);
    for (let y = 0; y < height; y += 16) {
      const depth = Math.floor(y / 128);
      g.fillStyle(depth % 2 === 0 ? 0x203e4e : 0x1d3545);
      const offset = (y * 13) % 22;
      g.fillRect(28 + offset, y, 80 - offset, 16);
      g.fillStyle(0x233142);
      g.fillRect(0, y, 12 + ((y * 7) % 20), 16);
      g.fillRect(width - 22 - ((y * 3) % 12), y, 34, 16);
      g.fillStyle(0x5c4651);
      g.fillRect(0, y, 3, 16);
      g.fillRect(width - 3, y, 3, 16);
      if (y % 48 === 0) {
        g.fillStyle(0x9b8f57, 0.6);
        g.fillRect(24 + ((y * 17) % 108), y + 7, 1, 1);
      }
    }
    for (const solid of layout.solids) {
      for (let x = 0; x < solid.width; x += 16) {
        paint(g, pixelFrames.tile, solid.x + x, solid.y, false, solid.width - x);
      }
    }
    if (layout.goal) {
      const { x, y, width: w, height: h } = layout.goal;
      g.fillStyle(0x355e55);
      g.fillRect(x, y + 4, w, h - 4);
      g.fillStyle(0x79b78c);
      g.fillRect(x + 3, y + 2, w - 6, 2);
      g.fillRect(x + 1, y + 4, 3, h - 4);
      g.fillRect(x + w - 4, y + 4, 3, h - 4);
      g.fillStyle(0xb5d97a);
      g.fillRect(x + 9, y + 8, w - 18, 2);
      g.fillRect(x + 12, y + 10, w - 24, 4);
    }
  }

  private drawHazard(hazard: HazardSnapshot): void {
    const g = this.actors;
    const { x, y, width, height } = hazard;
    if (hazard.id === 'spikes') {
      for (let dx = 0; dx < width; dx += 5) {
        const w = Math.min(5, width - dx);
        g.fillStyle(0x55374a);
        g.fillRect(x + dx, y + height - 3, w, 3);
        for (let dy = 0; dy < height - 3; dy += 1) {
          const inset = Math.floor((1 - dy / (height - 3)) * (w / 2));
          g.fillStyle(dy < 4 ? 0xffe1b3 : 0xb9a4a0);
          g.fillRect(x + dx + inset, y + dy, Math.max(1, w - inset * 2), 1);
        }
      }
      return;
    }
    g.fillStyle(0x55374a);
    g.fillRect(x + 2, y + height - 4, width - 4, 4);
    g.fillStyle(0x9b8a91);
    g.fillRect(x + 4, y + height - 5, width - 8, 2);
    if (hazard.phase === 'rest') return;
    const active = hazard.phase === 'active';
    g.fillStyle(active ? 0xe2ded1 : 0xf5ad47, active ? 0.3 : 0.15);
    g.fillRect(x, y, width, height - 5);
    for (let dy = 2; dy < height - 5; dy += 7) {
      g.fillStyle(active ? 0xffe1b3 : 0xf5ad47, active ? 0.85 : 0.65);
      const offset = dy % 3;
      g.fillRect(x + 2 + offset, y + dy, Math.max(1, width - 6), active ? 4 : 1);
    }
  }

  render(
    player: PlayerSnapshot,
    enemies: readonly EnemySnapshot[],
    hazards: readonly HazardSnapshot[],
    health: HealthSnapshot | undefined,
    ticks: number,
  ): void {
    const g = this.actors;
    g.clear();
    for (const hazard of hazards) this.drawHazard(hazard);
    for (const enemy of enemies) {
      const frame = Math.floor(ticks / 8) % 2 === 0 ? pixelFrames.larva1 : pixelFrames.larva2;
      paint(g, frame, enemy.x + enemy.width / 2 - 8, enemy.y, enemy.direction === -1);
    }
    let frame: PixelFrame = pixelFrames.idle;
    if (player.wallSliding) frame = pixelFrames.wall;
    else if (player.wallJumping || player.state === 'jumping') frame = pixelFrames.jump;
    else if (player.state === 'falling') frame = pixelFrames.fall;
    else if (player.state === 'running') {
      frame = Math.floor(ticks / 5) % 2 === 0 ? pixelFrames.run1 : pixelFrames.run2;
    } else if (Math.floor(ticks / 24) % 2 === 1) {
      frame = pixelFrames.idle2;
    }
    const x = player.x - 8;
    const y = player.y + this.config.bodyHeight / 2 - 24;
    const invulnerable = (health?.invulnerabilityRemainingMs ?? 0) > 0;
    if (!invulnerable || Math.floor(ticks / 6) % 2 === 0) {
      paint(g, frame, x, y, player.facing === -1);
    }
    this.drawHud(player, health);
  }

  private drawHud(player: PlayerSnapshot, health: HealthSnapshot | undefined): void {
    const g = this.hud;
    g.clear();
    g.fillStyle(0x10121c, 0.85);
    g.fillRect(3, 3, 154, 13);
    if (health) {
      for (let i = 0; i < health.maxHearts; i += 1) {
        if (i < health.hearts) {
          paint(g, pixelFrames.heart, 6 + i * 9, 5);
        } else {
          g.fillStyle(0x55374a);
          g.fillRect(7 + i * 9, 6, 6, 5);
        }
      }
    }
    const budget = this.config.wall?.gripDurationMs ?? 1200;
    const grip = player.wallGripRemainingMs ?? budget;
    const ratio = Math.max(0, Math.min(1, grip / budget));
    g.fillStyle(0xa2acc1);
    g.fillRect(91, 6, 62, 7);
    g.fillStyle(0x262033);
    g.fillRect(92, 7, 60, 5);
    g.fillStyle(ratio < 0.25 ? 0xc65d52 : 0x91b34e);
    g.fillRect(92, 7, Math.round(ratio * 60), 5);
  }

  dispose(): void {
    this.terrain.destroy();
    this.actors.destroy();
    this.hud.destroy();
  }
}
