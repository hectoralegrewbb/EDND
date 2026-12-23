import type Phaser from 'phaser';
import { bakeTexture } from '../art/caveTextures';
import type { PixelPen } from '../art/pixelPen';
import { ink } from './worldArt';
import type { WorldArt } from './worldArt';

// Little creatures that live in the shaft: butterflies, moths, jellies, wisps.
// They drift on their own and come back from the edge of the view as Elio falls.

type Shape = 'butterfly' | 'jelly' | 'wisp' | 'bubble';

interface CritterStyle {
  readonly shape: Shape;
  readonly colors: readonly [number, number, number];
  readonly count: number;
  readonly rise: readonly [number, number];
  readonly glow: boolean;
}

const SHAPES: Record<Shape, readonly (readonly string[])[]> = {
  butterfly: [
    ['.11...11.', '1221.1221', '12221222.', '.122i221.', '..21i12..', '..1.i.1..'],
    ['....i....', '...1i1...', '..12i21..', '..12i21..', '...1i1...', '....i....'],
  ],
  jelly: [
    ['.111.', '12321', '11111', '2.2.2', '.2.2.', '2...2'],
    ['.111.', '12321', '11111', '.2.2.', '.2.2.', '.2.2.'],
  ],
  wisp: [
    ['..1..', '.131.', '13331', '.121.', '..2..', '.2...'],
    ['..1..', '.131.', '13331', '.121.', '..2..', '...2.'],
  ],
  bubble: [
    ['.111.', '1..31', '1...1', '1...1', '.111.'],
    ['.111.', '1.3.1', '1...1', '1...1', '.111.'],
  ],
};

function styleFor(art: WorldArt): CritterStyle {
  const { top, accent } = art;
  const c = (ramp: readonly number[], i: number) => ramp[i] ?? 0xffffff;
  switch (art.topStyle) {
    case 'moss':
      return {
        shape: 'butterfly',
        colors: [0xffe58a, 0xfff8d8, 0xffffff],
        count: 5,
        rise: [-0.25, 0.15],
        glow: false,
      };
    case 'fungus':
      return {
        shape: 'butterfly',
        colors: [0xb59ad8, 0xe8dcff, 0xffffff],
        count: 6,
        rise: [-0.2, 0.2],
        glow: false,
      };
    case 'glowMoss':
      return {
        shape: 'jelly',
        colors: [c(top, 2), c(top, 3), c(top, 4)],
        count: 6,
        rise: [-0.3, -0.12],
        glow: true,
      };
    case 'lichen':
      return {
        shape: 'bubble',
        colors: [0xbfe0dc, 0x7a9494, 0xffffff],
        count: 7,
        rise: [-0.5, -0.25],
        glow: false,
      };
    case 'ember':
      return {
        shape: 'butterfly',
        colors: [c(top, 2), c(top, 3), 0xfff0b0],
        count: 5,
        rise: [-0.35, 0],
        glow: false,
      };
    case 'brick':
      return {
        shape: 'wisp',
        colors: [0x7a4fb0, 0xb98cf0, 0xf0dcff],
        count: 5,
        rise: [-0.3, -0.1],
        glow: true,
      };
    case 'blueFire':
      return {
        shape: 'wisp',
        colors: [c(accent, 1), c(accent, 2), c(accent, 4)],
        count: 6,
        rise: [-0.4, -0.15],
        glow: false,
      };
  }
}

function paintShape(pen: PixelPen, rows: readonly string[], colors: readonly number[]): void {
  rows.forEach((row, y) =>
    [...row].forEach((char, x) => {
      if (char === 'i') pen.px(x, y, ink);
      else if (char !== '.') pen.px(x, y, colors[Number(char) - 1] ?? ink);
    }),
  );
}

interface Critter {
  readonly image: Phaser.GameObjects.Image;
  baseX: number;
  y: number;
  vx: number;
  vy: number;
  readonly phase: number;
}

export class CritterLayer {
  private readonly critters: Critter[] = [];
  private readonly keys: string[];
  private seed: number;

  constructor(
    private readonly scene: Phaser.Scene,
    art: WorldArt,
    worldIndex: number,
    private readonly width: number,
    darkWorld: boolean,
    seed: number,
  ) {
    this.seed = seed * 7919 + 13;
    const style = styleFor(art);
    const frames = SHAPES[style.shape];
    this.keys = frames.map((rows, i) =>
      bakeTexture(
        scene,
        `campaign.critter.${worldIndex}.${i}`,
        rows[0]?.length ?? 1,
        rows.length,
        (pen) => paintShape(pen, rows, style.colors),
      ),
    );
    const view = scene.cameras.main;
    for (let i = 0; i < style.count; i += 1) {
      const image = scene.add
        .image(0, 0, this.keys[0] ?? '')
        .setOrigin(0.5, 0.5)
        .setDepth(darkWorld && style.glow ? 31 : 14);
      const [low, high] = style.rise;
      this.critters.push({
        image,
        baseX: 24 + this.rand() * (width - 48),
        y: view.scrollY + this.rand() * view.height,
        vx: (this.rand() - 0.5) * 0.3,
        vy: low + this.rand() * (high - low),
        phase: Math.floor(this.rand() * 600),
      });
    }
  }

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  update(ticks: number): void {
    const view = this.scene.cameras.main;
    const top = view.scrollY - 40;
    const bottom = view.scrollY + view.height + 40;
    for (const c of this.critters) {
      c.baseX += c.vx;
      if (c.baseX < 24 || c.baseX > this.width - 24) c.vx = -c.vx;
      c.y += c.vy + Math.sin((ticks + c.phase) / 23) * 0.25;
      if (c.y < top) c.y = bottom - this.rand() * 30;
      else if (c.y > bottom) c.y = top + this.rand() * 30;
      const x = c.baseX + Math.sin((ticks + c.phase) / 37) * 14;
      const frame = Math.floor((ticks + c.phase) / 7) % this.keys.length;
      c.image
        .setTexture(this.keys[frame] ?? '')
        .setPosition(Math.round(x), Math.round(c.y))
        .setFlipX(Math.cos((ticks + c.phase) / 37) < 0);
    }
  }

  dispose(): void {
    for (const c of this.critters) c.image.destroy();
    this.critters.length = 0;
  }
}
