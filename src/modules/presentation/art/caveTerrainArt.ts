import { bandAt, bayer, hash2, rampAt, valueNoise } from './pixelPen';
import type { PixelPen } from './pixelPen';
import { caveRamp, earthRamp, glowRamp, ink, mossRamp, rootRamp } from './cavePalette';

/** Rows of moss tufts drawn above a platform's walkable surface. */
export const PLATFORM_TOP_MARGIN = 4;
/** Rows of hanging rootlets drawn below a platform. */
export const PLATFORM_BOTTOM_MARGIN = 8;

const interior = caveRamp.slice(0, 5);
const wallRock = earthRamp.slice(0, 4);

function hangingRoot(pen: PixelPen, startX: number, startY: number, length: number, seed: number) {
  let x = startX;
  for (let i = 0; i < length; i += 1) {
    const y = startY + i;
    if (i > 0 && hash2(i, seed, 41) > 0.82) x += hash2(i, seed, 42) > 0.5 ? 1 : -1;
    const thick = i < length * 0.6;
    pen.px(x, y, earthRamp[2]);
    if (thick) pen.px(x + 1, y, earthRamp[1]);
    if (thick && hash2(i, seed, 43) > 0.6) pen.px(x - 1, y, earthRamp[3]);
    if (hash2(i, seed, 44) > 0.93) {
      const dir = hash2(i, seed, 45) > 0.5 ? 1 : -1;
      for (let k = 1; k < 5; k += 1) pen.px(x + dir * k, y + k, earthRamp[2]);
    }
  }
}

/** Static cave backdrop for the whole level, baked once. */
export function drawCaveBackground(pen: PixelPen): void {
  const { width, height } = pen;
  for (let y = 0; y < height; y += 1) {
    const wallL = 10 + Math.floor(valueNoise(0, y / 24, 3) * 8);
    const wallR = width - 10 - Math.floor(valueNoise(5, y / 24, 4) * 8);
    for (let x = 0; x < width; x += 1) {
      if (x < wallL || x >= wallR) {
        const v = valueNoise(x / 5, y / 7, 7);
        const edge = x === wallL - 1 || x === wallR;
        pen.px(x, y, edge ? earthRamp[3] : bandAt(wallRock, 0.2 + v * 0.55, x, y));
        continue;
      }
      const n = valueNoise(x / 48, y / 56, 1) * 0.6 + valueNoise(x / 14, y / 14, 2) * 0.4;
      const centre = 1 - Math.abs(x - width / 2) / (width / 2);
      const value = 0.18 + n * 0.55 + centre * 0.12 - (y / height) * 0.12;
      pen.px(x, y, bandAt(interior, value, x, y, 0.12));
    }
  }
  // Short strata cracks with a lit lower lip.
  for (let i = 0; i < height / 30; i += 1) {
    const x0 = 24 + Math.floor(hash2(i, 1, 21) * (width - 90));
    const y0 = Math.floor(hash2(i, 2, 21) * height);
    const length = 18 + Math.floor(hash2(i, 3, 21) * 40);
    const slope = hash2(i, 4, 21) > 0.5 ? 0.12 : -0.12;
    for (let k = 0; k < length; k += 1) {
      const y = y0 + Math.round(Math.sin(k / 7 + i) * 1.5 + k * slope);
      pen.px(x0 + k, y, caveRamp[0]);
      if (k % 3 !== 0) pen.px(x0 + k, y + 1, caveRamp[4]);
    }
  }
  // Pebbles embedded in the rock.
  for (let i = 0; i < height / 18; i += 1) {
    const x = 24 + Math.floor(hash2(i, 1, 31) * (width - 48));
    const y = Math.floor(hash2(i, 2, 31) * height);
    const rx = 2 + Math.floor(hash2(i, 3, 31) * 2);
    pen.ellipse(x, y, rx, rx - 1, caveRamp[3]);
    pen.px(x - 1, y - 1, caveRamp[5]);
    pen.px(x, y + rx - 1, caveRamp[0]);
  }
  for (let i = 0; i < height / 36; i += 1) {
    const x = 20 + Math.floor(hash2(i, 5, 51) * (width - 40));
    const y = i * 36 + Math.floor(hash2(i, 6, 51) * 20);
    hangingRoot(pen, x, y, 24 + Math.floor(hash2(i, 7, 51) * 70), i);
  }
  for (let i = 0; i < height / 24; i += 1) {
    const x = 20 + Math.floor(hash2(i, 8, 61) * (width - 40));
    const y = Math.floor(hash2(i, 9, 61) * height);
    pen.px(x, y, hash2(i, 10, 61) > 0.5 ? glowRamp[1] : mossRamp[1]);
  }
}

export interface PlatformEdges {
  readonly openLeft: boolean;
  readonly openRight: boolean;
  /** Art-space x of the platform, so neighbouring platforms never repeat. */
  readonly originX: number;
}

/** A root-and-moss ledge; the walkable surface is row PLATFORM_TOP_MARGIN. */
export function drawPlatform(pen: PixelPen, bodyHeight: number, edges: PlatformEdges): void {
  const top = PLATFORM_TOP_MARGIN;
  const { width } = pen;
  const earth = earthRamp.slice(0, 5);
  for (let x = 0; x < width; x += 1) {
    const wx = edges.originX + x;
    const mossDepth = 3 + Math.floor(valueNoise(wx / 5, 0, 11) * 4);
    for (let y = 0; y < bodyHeight; y += 1) {
      let color: number;
      if (y === 0) color = hash2(wx, 0, 12) > 0.25 ? mossRamp[4] : mossRamp[3];
      else if (y === 1) color = mossRamp[3];
      else if (y < mossDepth) color = rampAt(mossRamp.slice(1, 4), 1 - y / mossDepth, wx, y);
      else if (y === bodyHeight - 1) color = earthRamp[0];
      else {
        const v = valueNoise(wx / 7, y / 5, 13);
        color = rampAt(earth, 0.72 - (y / bodyHeight) * 0.5 + (v - 0.5) * 0.35, wx, y);
      }
      pen.px(x, top + y, color);
    }
    if (hash2(wx, 1, 14) > 0.68) {
      const tuft = 1 + Math.floor(hash2(wx, 2, 14) * 3);
      for (let k = 1; k <= tuft; k += 1) pen.px(x, top - k, k === tuft ? mossRamp[4] : mossRamp[3]);
    }
    if (hash2(wx, 3, 14) > 0.86) {
      const length = 2 + Math.floor(hash2(wx, 4, 14) * 6);
      for (let k = 0; k < length; k += 1) {
        pen.px(x, top + bodyHeight + k, k === length - 1 ? rootRamp[2] : rootRamp[1]);
      }
    }
  }
  // Root strands running through the earth.
  for (let k = 0; k < 2; k += 1) {
    const base = 12 + k * 9;
    for (let x = 0; x < width; x += 1) {
      const wx = edges.originX + x;
      if (valueNoise(wx / 11, k, 15) < 0.3) continue;
      const y = top + base + Math.round(Math.sin(wx / 9 + k * 2) * 2);
      pen.px(x, y, rootRamp[2]);
      pen.px(x, y + 1, rootRamp[1]);
      if (bayer(wx, y) > 0.5) pen.px(x, y - 1, rootRamp[3]);
    }
  }
  // Stones.
  for (let x = 6; x < width - 6; x += 1) {
    const wx = edges.originX + x;
    if (hash2(wx, 5, 16) < 0.95) continue;
    const y = top + 16 + Math.floor(hash2(wx, 6, 16) * 9);
    pen.ellipse(x, y, 3, 2, caveRamp[4]);
    pen.px(x - 1, y - 1, caveRamp[5]);
    pen.rect(x - 1, y + 1, 3, 1, earthRamp[0]);
  }
  const carve = (x: number) => {
    pen.clear(x, top);
    pen.clear(x, top + bodyHeight - 1);
    for (let y = top + 1; y < top + bodyHeight - 1; y += 1) {
      pen.px(x, y, y < top + 4 ? mossRamp[1] : earthRamp[0]);
    }
  };
  if (edges.openLeft) carve(0);
  if (edges.openRight) carve(width - 1);
}

/** Root archway that leads deeper; two frames make the glow shimmer. */
export function drawGoal(pen: PixelPen, frame: number): void {
  const { width, height } = pen;
  const cx = width / 2;
  const cy = height - 20;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (x + 0.5 - cx) / 30;
      const dy = (y + 0.5 - cy) / 40;
      const outer = dx * dx + dy * dy;
      if (outer > 1) continue;
      const ix = (x + 0.5 - cx) / 19;
      const iy = (y + 0.5 - (cy + 6)) / 28;
      const inner = ix * ix + iy * iy;
      if (inner <= 1) {
        const glow = 1 - Math.sqrt(inner) * 0.85 - Math.max(0, iy) * 0.25;
        pen.px(x, y, rampAt(glowRamp.slice(0, 4), glow, x + frame * 2, y + frame));
        continue;
      }
      const twist = valueNoise(Math.atan2(dy, dx) * 5, outer * 6, 17);
      pen.px(x, y, rampAt(rootRamp.slice(1, 5), 0.25 + twist * 0.7, x, y));
    }
  }
  for (let y = 0; y < 6; y += 1) pen.px(cx - 1 + (y % 2), 10 - y, mossRamp[3]);
  pen.px(cx + 1, 6, mossRamp[4]);
  pen.px(cx - 2, 7, mossRamp[4]);
  pen.outline(ink);
}
