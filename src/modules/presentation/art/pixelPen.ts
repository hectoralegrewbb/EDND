/**
 * Minimal pixel canvas used to bake art once at load time.
 * Every write is a whole, opaque pixel: no alpha blending, no sub-pixels.
 */
export class PixelPen {
  readonly data: Uint8ClampedArray<ArrayBuffer>;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  px(x: number, y: number, color: number): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (!this.inside(ix, iy)) return;
    const i = (iy * this.width + ix) * 4;
    this.data[i] = (color >> 16) & 0xff;
    this.data[i + 1] = (color >> 8) & 0xff;
    this.data[i + 2] = color & 0xff;
    this.data[i + 3] = 0xff;
  }

  rect(x: number, y: number, w: number, h: number, color: number): void {
    for (let dy = 0; dy < h; dy += 1)
      for (let dx = 0; dx < w; dx += 1) this.px(x + dx, y + dy, color);
  }

  clear(x: number, y: number): void {
    if (!this.inside(x, y)) return;
    this.data[(y * this.width + x) * 4 + 3] = 0;
  }

  filled(x: number, y: number): boolean {
    if (!this.inside(x, y)) return false;
    return (this.data[(y * this.width + x) * 4 + 3] ?? 0) > 0;
  }

  color(x: number, y: number): number | undefined {
    if (!this.filled(x, y)) return undefined;
    const i = (y * this.width + x) * 4;
    return ((this.data[i] ?? 0) << 16) | ((this.data[i + 1] ?? 0) << 8) | (this.data[i + 2] ?? 0);
  }

  /** Filled ellipse centred on (cx, cy) with integer-snapped edges. */
  ellipse(cx: number, cy: number, rx: number, ry: number, color: number): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.px(x, y, color);
      }
    }
  }

  /** Draws a 1 px outline around every filled pixel (4-neighbourhood). */
  outline(color: number): void {
    const edge: number[] = [];
    for (let y = 0; y < this.height; y += 1) {
      for (let x = 0; x < this.width; x += 1) {
        if (this.filled(x, y)) continue;
        if (
          this.filled(x - 1, y) ||
          this.filled(x + 1, y) ||
          this.filled(x, y - 1) ||
          this.filled(x, y + 1)
        ) {
          edge.push(x, y);
        }
      }
    }
    for (let i = 0; i < edge.length; i += 2) this.px(edge[i] ?? 0, edge[i + 1] ?? 0, color);
  }

  /** Copies the pen into another pen, optionally mirrored horizontally. */
  stamp(target: PixelPen, ox: number, oy: number, flip = false): void {
    for (let y = 0; y < this.height; y += 1) {
      for (let x = 0; x < this.width; x += 1) {
        const color = this.color(flip ? this.width - 1 - x : x, y);
        if (color !== undefined) target.px(ox + x, oy + y, color);
      }
    }
  }
}

/** Deterministic 0..1 hash so baked art is identical on every device. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

/** Smooth value noise in 0..1 for organic shapes. */
export function valueNoise(x: number, y: number, seed = 0): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

const bayer4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Ordered-dither threshold in 0..1 for pixel-correct gradients. */
export function bayer(x: number, y: number): number {
  return ((bayer4[(y & 3) * 4 + (x & 3)] ?? 0) + 0.5) / 16;
}

/** Picks a colour from a ramp for a 0..1 value, dithering between neighbouring steps. */
export function rampAt(ramp: readonly number[], value: number, x: number, y: number): number {
  const scaled = Math.max(0, Math.min(0.999, value)) * (ramp.length - 1);
  const low = Math.floor(scaled);
  const step = scaled - low > bayer(x, y) ? low + 1 : low;
  return ramp[Math.min(ramp.length - 1, step)] ?? 0;
}

/**
 * Like rampAt, but keeps flat colour areas and dithers only in a narrow band
 * around each step: big readable shapes instead of an all-over noise texture.
 */
export function bandAt(
  ramp: readonly number[],
  value: number,
  x: number,
  y: number,
  soft = 0.18,
): number {
  const scaled = Math.max(0, Math.min(0.999, value)) * (ramp.length - 1);
  const low = Math.floor(scaled);
  const frac = scaled - low;
  let step = low;
  if (frac >= 0.5 + soft) step = low + 1;
  else if (frac > 0.5 - soft && (frac - (0.5 - soft)) / (soft * 2) > bayer(x, y)) step = low + 1;
  return ramp[Math.min(ramp.length - 1, step)] ?? 0;
}
