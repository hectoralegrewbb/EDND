import { hash2 } from '../art/pixelPen';
import type { PixelPen } from '../art/pixelPen';
import { ink } from './worldArt';
import type { WorldArt } from './worldArt';

// The two layers that give a section depth: a middle layer of rock shapes that
// scrolls slower than the shaft, and a dark foreground at the edges that
// scrolls faster and passes in front of Elio. Both are drawn on transparent
// pens so the layers behind show through.

function at(ramp: readonly number[], index: number): number {
  return ramp[Math.max(0, Math.min(ramp.length - 1, index))] ?? ink;
}

/** A tapering spike, downward (dir 1) from a ceiling or upward (-1) from a floor. */
function spike(
  pen: PixelPen,
  x: number,
  y: number,
  length: number,
  half: number,
  dir: 1 | -1,
  body: number,
  rim: number,
  dark: number,
) {
  for (let t = 0; t < length; t += 1) {
    const w = Math.max(0, Math.round(half * (1 - t / length)));
    const bend = Math.round(Math.sin(t / 9) * 1.5);
    for (let dx = -w; dx <= w; dx += 1) {
      const color = dx === -w ? rim : dx >= w - 1 ? dark : body;
      pen.px(x + dx + bend, y + t * dir, color);
    }
  }
}

/** A column with stone bands, for ruins and pipes. */
function column(
  pen: PixelPen,
  x: number,
  y: number,
  w: number,
  h: number,
  art: WorldArt,
  pipe: boolean,
) {
  for (let dy = 0; dy < h; dy += 1) {
    const band = pipe ? dy % 24 < 3 : dy % 12 === 0;
    for (let dx = 0; dx < w; dx += 1) {
      let color = at(art.back, 2);
      if (dx === 0) color = at(art.back, 3);
      else if (dx >= w - 2) color = at(art.back, 1);
      if (band) color = dx === 0 ? at(art.back, 4) : at(art.back, 3);
      pen.px(x + dx, y + dy, color);
    }
  }
  // Capital and base.
  for (const cy of [y, y + h - 3]) {
    for (let dx = -2; dx < w + 2; dx += 1)
      for (let dy = 0; dy < 3; dy += 1) pen.px(x + dx, cy + dy, at(art.back, dy === 0 ? 4 : 2));
  }
}

/** Middle layer: shapes between the back wall and the rock. */
export function paintMidLayer(pen: PixelPen, art: WorldArt, seed: number): void {
  const { width, height } = pen;
  const body = at(art.back, 2);
  const rim = at(art.back, 3);
  const dark = at(art.back, 1);
  const step = 150;
  for (let i = 0; i * step < height; i += 1) {
    const left = i % 2 === 0;
    const x = Math.round((left ? 0.18 : 0.78) * width + (hash2(i, 1, seed) - 0.5) * 40);
    const y = i * step + Math.floor(hash2(i, 2, seed) * 60);
    switch (art.backStyle) {
      case 'ruins':
        column(pen, x - 6, y, 13, 70 + Math.floor(hash2(i, 3, seed) * 50), art, false);
        break;
      case 'chimneys':
        column(pen, x - 5, y, 10, 90, art, true);
        break;
      case 'roots': {
        // A hanging root bundle with side shoots.
        spike(pen, x, y, 70, 6, 1, body, rim, dark);
        spike(pen, x + 8, y + 20, 40, 3, 1, body, rim, dark);
        spike(pen, x - 7, y + 30, 30, 2, 1, body, rim, dark);
        break;
      }
      default: {
        // Stalactite above, stalagmite below: cave pillars that nearly meet.
        spike(pen, x, y, 50 + Math.floor(hash2(i, 4, seed) * 30), 7, 1, body, rim, dark);
        spike(pen, x + 4, y + 130, 40, 8, -1, body, rim, dark);
      }
    }
  }
}

/** Foreground: dark rock spurs and vines at both edges, in front of everything. */
export function paintForeLayer(pen: PixelPen, art: WorldArt, seed: number): void {
  const { width, height } = pen;
  const fill = at(art.rock, 0);
  const edge = ink;
  const vines = art.topStyle === 'moss' || art.topStyle === 'glowMoss' || art.topStyle === 'lichen';
  for (let i = 0; i * 110 < height; i += 1) {
    const left = hash2(i, 7, seed) < 0.5;
    const y0 = i * 110 + Math.floor(hash2(i, 8, seed) * 50);
    const reach = 26 + Math.floor(hash2(i, 9, seed) * 22);
    const tall = 40 + Math.floor(hash2(i, 10, seed) * 40);
    // A lumpy spur growing out of the side wall.
    for (let dy = 0; dy < tall; dy += 1) {
      const t = dy / tall;
      const w = Math.round(reach * Math.sin(Math.PI * t) * (0.7 + 0.3 * Math.sin(dy / 5)));
      for (let dx = 0; dx <= w; dx += 1) {
        const x = left ? dx : width - 1 - dx;
        pen.px(x, y0 + dy, dx >= w - 1 ? edge : fill);
      }
    }
    if (vines) {
      // A vine with leaves hanging off the spur.
      const vx = left ? Math.round(reach * 0.6) : width - 1 - Math.round(reach * 0.6);
      const len = 30 + Math.floor(hash2(i, 11, seed) * 40);
      for (let dy = 0; dy < len; dy += 1) {
        const x = vx + Math.round(Math.sin(dy / 7) * 2);
        pen.px(x, y0 + tall / 2 + dy, edge);
        if (dy % 9 === 4) {
          for (const [lx, ly] of [
            [1, 0],
            [2, 0],
            [2, 1],
            [3, 1],
            [-1, 1],
            [-2, 1],
          ] as const)
            pen.px(x + lx, y0 + tall / 2 + dy + ly, fill);
        }
      }
    }
  }
}
