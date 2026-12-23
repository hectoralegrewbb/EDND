import type Phaser from 'phaser';
import type { WorldArt } from './worldArt';

// Air that moves: spores, dust, steam, embers. Particles live in a box the size
// of the view and wrap around it, offset by the camera so they drift past as
// Elio falls instead of sticking to the screen. One art pixel per particle.

interface Mote {
  x: number;
  y: number;
  readonly vx: number;
  readonly vy: number;
  readonly phase: number;
  readonly color: number;
  readonly size: number;
}

interface Style {
  readonly count: number;
  readonly vy: readonly [number, number];
  readonly sway: number;
  readonly colors: readonly number[];
  readonly flicker: boolean;
}

function styleFor(art: WorldArt): Style {
  switch (art.topStyle) {
    case 'moss':
      return {
        count: 22,
        vy: [-0.15, -0.05],
        sway: 0.25,
        colors: [art.top[4] ?? 0, 0xf1e2c8],
        flicker: false,
      };
    case 'fungus':
      return {
        count: 26,
        vy: [0.03, 0.12],
        sway: 0.15,
        colors: [art.back[4] ?? 0, art.accent[3] ?? 0],
        flicker: true,
      };
    case 'glowMoss':
      return {
        count: 18,
        vy: [-0.12, -0.03],
        sway: 0.3,
        colors: [art.top[3] ?? 0, art.top[4] ?? 0],
        flicker: true,
      };
    case 'lichen':
      return {
        count: 20,
        vy: [-0.35, -0.15],
        sway: 0.4,
        colors: [art.accent[2] ?? 0, art.accent[3] ?? 0],
        flicker: false,
      };
    case 'ember':
      return {
        count: 30,
        vy: [-0.9, -0.4],
        sway: 0.35,
        colors: [art.top[2] ?? 0, art.top[3] ?? 0, art.top[1] ?? 0],
        flicker: true,
      };
    case 'brick':
      return {
        count: 16,
        vy: [0.08, 0.2],
        sway: 0.1,
        colors: [art.rock[3] ?? 0, art.rock[4] ?? 0],
        flicker: false,
      };
    case 'blueFire':
      return {
        count: 26,
        vy: [-0.8, -0.35],
        sway: 0.35,
        colors: [art.top[2] ?? 0, art.top[3] ?? 0, art.top[4] ?? 0],
        flicker: true,
      };
  }
}

export class AmbientLayer {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly motes: Mote[] = [];
  private readonly style: Style;

  constructor(
    private readonly scene: Phaser.Scene,
    art: WorldArt,
    depth: number,
  ) {
    this.style = styleFor(art);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(depth);
    const view = scene.cameras.main;
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < this.style.count; i += 1) {
      const [low, high] = this.style.vy;
      this.motes.push({
        x: rand() * view.width,
        y: rand() * view.height,
        vx: (rand() - 0.5) * this.style.sway,
        vy: low + rand() * (high - low),
        phase: rand() * 100,
        color: this.style.colors[i % this.style.colors.length] ?? 0,
        size: rand() < 0.25 ? 4 : 2,
      });
    }
  }

  update(ticks: number): void {
    const g = this.g;
    const view = this.scene.cameras.main;
    const w = view.width;
    const h = view.height;
    // Motes sit a little behind the rock: they slide past slower than the shaft.
    const drift = view.scrollY * 0.85;
    g.clear();
    for (const m of this.motes) {
      m.x += m.vx + Math.sin((ticks + m.phase) / 40) * 0.15;
      m.y += m.vy;
      if (this.style.flicker && Math.floor((ticks + m.phase) / 9) % 5 === 0) continue;
      const x = Math.round(((m.x % w) + w) % w);
      const y = Math.round((((m.y - drift) % h) + h) % h);
      g.fillStyle(m.color);
      g.fillRect(x - (x % 2), y - (y % 2), m.size, m.size);
    }
  }

  dispose(): void {
    this.g.destroy();
  }
}
