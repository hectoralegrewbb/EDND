import type Phaser from 'phaser';
import { bayer } from '../art/pixelPen';

// Darkness as a dither of opaque pixels instead of a see-through veil, so the
// dark worlds keep the pixel-art rule. A light hole follows Elio; four tiled
// strips cover the rest. Everything snaps to the 4-pixel dither grid so the
// pattern never swims.

const SHADE = 0x05060a;
const GRID = 4;

function hex(color: number): [number, number, number] {
  return [(color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff];
}

function bakeDither(
  scene: Phaser.Scene,
  key: string,
  size: number,
  darkness: number,
  radius: number,
) {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, size, size);
  if (!texture) throw new Error(`Could not create ${key}`);
  const image = texture.context.createImageData(size, size);
  const [r, g, b] = hex(SHADE);
  const center = size / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let level = darkness;
      if (radius > 0) {
        const d = Math.hypot(x + 0.5 - center, y + 0.5 - center);
        const inner = radius * 0.72;
        level =
          d <= inner ? 0 : d >= radius ? darkness : (darkness * (d - inner)) / (radius - inner);
      }
      if (bayer(x, y) >= level) continue;
      const i = (y * size + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  texture.context.putImageData(image, 0, 0);
  texture.refresh();
  return key;
}

export class DarknessLayer {
  private readonly strips: Phaser.GameObjects.TileSprite[] = [];
  private hole: Phaser.GameObjects.Image | undefined;
  private holeRadius = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly darkness: number,
    depth: number,
  ) {
    if (darkness <= 0) return;
    const tile = bakeDither(scene, `campaign.dark.tile.${darkness}`, GRID * 4, darkness, 0);
    for (let i = 0; i < 4; i += 1) {
      this.strips.push(scene.add.tileSprite(0, 0, 1, 1, tile).setOrigin(0, 0).setDepth(depth));
    }
    this.depth = depth;
  }

  private depth = 0;

  /** Positions the light (art pixels) and covers the visible area around it. */
  update(lightX: number, lightY: number, radiusArt: number): void {
    if (this.darkness <= 0) return;
    const radius = Math.max(8, Math.round(radiusArt / GRID) * GRID);
    const size = radius * 2;
    if (radius !== this.holeRadius) {
      const key = bakeDither(
        this.scene,
        `campaign.dark.hole.${this.darkness}.${radius}`,
        size,
        this.darkness,
        radius,
      );
      this.hole?.destroy();
      this.hole = this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(this.depth);
      this.holeRadius = radius;
    }
    const view = this.scene.cameras.main;
    const left = Math.floor(view.scrollX / GRID) * GRID - GRID;
    const top = Math.floor(view.scrollY / GRID) * GRID - GRID;
    const right = left + Math.ceil(view.width / GRID) * GRID + GRID * 2;
    const bottom = top + Math.ceil(view.height / GRID) * GRID + GRID * 2;
    const hx = Math.round((lightX - radius) / GRID) * GRID;
    const hy = Math.round((lightY - radius) / GRID) * GRID;
    this.hole?.setPosition(hx, hy);
    const rects = [
      [left, top, right - left, Math.max(0, hy - top)],
      [left, hy + size, right - left, Math.max(0, bottom - hy - size)],
      [left, hy, Math.max(0, hx - left), size],
      [hx + size, hy, Math.max(0, right - hx - size), size],
    ] as const;
    this.strips.forEach((strip, i) => {
      const [x, y, w, h] = rects[i] ?? [0, 0, 0, 0];
      strip
        .setPosition(x, y)
        .setSize(Math.max(1, w), Math.max(1, h))
        .setVisible(w > 0 && h > 0);
      // Keep the tile pattern fixed to the world, not to the strip.
      strip.setTilePosition(x, y);
    });
  }

  dispose(): void {
    for (const strip of this.strips) strip.destroy();
    this.hole?.destroy();
  }
}
