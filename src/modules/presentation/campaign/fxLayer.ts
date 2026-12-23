import type Phaser from 'phaser';
import { ink } from './worldArt';

// Small pixel effects: dust when Elio lands, a burst when he stomps, red chips
// when he is hit, sparkles on pickups. Each particle is a 2x2 art-pixel square
// that moves in whole pixels and vanishes at once (no fading).

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly gravity: number;
  readonly color: number;
}

const MAX = 160;

export class FxLayer {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly particles: Particle[] = [];
  private seed = 1;

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private add(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    color: number,
    gravity = 0,
  ) {
    if (this.particles.length >= MAX) this.particles.shift();
    this.particles.push({ x, y, vx, vy, life, color, gravity });
  }

  /** Dust puffs left and right of the feet; more for a hard landing. */
  dust(x: number, y: number, color: number, amount: number): void {
    for (let i = 0; i < amount; i += 1) {
      const dir = i % 2 === 0 ? -1 : 1;
      this.add(
        x + dir * 4,
        y - 2,
        dir * (0.6 + this.rand() * 1.2),
        -0.3 - this.rand() * 0.5,
        10 + i * 2,
        color,
      );
    }
  }

  /** A ring of sparks thrown out from a stomp, bigger for a combo. */
  burst(x: number, y: number, colors: readonly number[], amount: number): void {
    for (let i = 0; i < amount; i += 1) {
      const angle = (i / amount) * Math.PI * 2 + this.rand() * 0.4;
      const speed = 1.6 + this.rand() * 1.4;
      this.add(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 0.6,
        14 + Math.floor(this.rand() * 8),
        colors[i % colors.length] ?? ink,
        0.12,
      );
    }
  }

  /** Sparkles rising from a pickup. */
  sparkle(x: number, y: number, color: number): void {
    for (let i = 0; i < 6; i += 1) {
      this.add(x + (i - 3) * 3, y, 0, -0.6 - this.rand() * 0.8, 12 + i * 2, color);
    }
  }

  update(): void {
    const g = this.g;
    g.clear();
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      if (!p) continue;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life -= 1;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      g.fillStyle(p.color);
      g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    }
  }

  dispose(): void {
    this.g.destroy();
  }
}
