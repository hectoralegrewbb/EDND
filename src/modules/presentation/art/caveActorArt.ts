import { bayer, hash2 } from './pixelPen';
import type { PixelPen } from './pixelPen';
import { boneRamp, earthRamp, emberRamp, ink, larvaRamp, rootRamp, steamRamp } from './cavePalette';

export const LARVA_SIZE = { width: 32, height: 24 } as const;
export const SPIKES_SIZE = { width: 32, height: 24 } as const;
export const VENT_SIZE = { width: 32, height: 12 } as const;

interface Segment {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

const larvaPoses: readonly (readonly Segment[])[] = [
  [
    { x: 6, y: 16, rx: 5, ry: 5 },
    { x: 12, y: 15, rx: 5.5, ry: 6 },
    { x: 18, y: 15, rx: 5.5, ry: 6 },
    { x: 24, y: 14, rx: 6, ry: 6.5 },
  ],
  [
    { x: 8, y: 16, rx: 5, ry: 5 },
    { x: 13, y: 12, rx: 5.5, ry: 6 },
    { x: 19, y: 12, rx: 5.5, ry: 6 },
    { x: 25, y: 14, rx: 6, ry: 6.5 },
  ],
];

/** Root grub, facing right. Frame 1 arches the middle like an inchworm. */
export function drawLarva(pen: PixelPen, frame: number): void {
  const pose = larvaPoses[frame % larvaPoses.length] ?? [];
  for (const seg of pose) {
    for (let y = Math.floor(seg.y - seg.ry); y <= Math.ceil(seg.y + seg.ry); y += 1) {
      for (let x = Math.floor(seg.x - seg.rx); x <= Math.ceil(seg.x + seg.rx); x += 1) {
        const nx = (x + 0.5 - seg.x) / seg.rx;
        const ny = (y + 0.5 - seg.y) / seg.ry;
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        let color: number = larvaRamp[2];
        if (ny > 0.45) color = larvaRamp[1];
        else if (ny < -0.35 && nx < 0.4) color = larvaRamp[3];
        if (nx < -0.78) color = larvaRamp[1];
        pen.px(x, y, color);
      }
    }
    pen.px(Math.round(seg.x - 2), Math.round(seg.y - seg.ry + 2), larvaRamp[4]);
  }
  const head = pose[pose.length - 1];
  if (head) {
    const ex = Math.round(head.x + 2);
    const ey = Math.round(head.y - 2);
    pen.rect(ex, ey, 2, 2, ink);
    pen.px(ex, ey, larvaRamp[4]);
    pen.px(Math.round(head.x + 6), Math.round(head.y + 2), ink);
    pen.px(Math.round(head.x + 5), Math.round(head.y + 3), ink);
  }
  const step = frame % 2;
  for (const seg of pose.slice(0, -1)) {
    const lx = Math.round(seg.x) + (step ? 1 : -1);
    pen.px(lx, 22, ink);
  }
  pen.outline(ink);
}

/** Three bone-white thorns on a root mound. */
export function drawSpikes(pen: PixelPen): void {
  const { width, height } = pen;
  pen.ellipse(width / 2, height, width / 2, 5, rootRamp[1]);
  for (let x = 2; x < width - 2; x += 1) pen.px(x, height - 4, rootRamp[2]);
  const thorns = [
    { x: 6, lean: -2, h: 15 },
    { x: 16, lean: 0, h: 19 },
    { x: 26, lean: 2, h: 15 },
  ];
  for (const thorn of thorns) {
    const base = height - 4;
    for (let t = 0; t < thorn.h; t += 1) {
      const k = t / thorn.h;
      const half = (1 - k) * 4;
      const cx = thorn.x + thorn.lean * k;
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x += 1) {
        let color: number = x < cx ? boneRamp[1] : boneRamp[0];
        if (t > thorn.h - 5) color = boneRamp[2];
        pen.px(x, base - t, color);
      }
    }
  }
  pen.outline(ink);
}

/** Rock vent the steam comes from; `hot` lights the crack before and during a burst. */
export function drawVent(pen: PixelPen, hot: boolean): void {
  const { width, height } = pen;
  pen.ellipse(width / 2, height, width / 2 - 1, 9, earthRamp[2]);
  for (let x = 4; x < width - 4; x += 1) if (bayer(x, 6) > 0.4) pen.px(x, 5, earthRamp[3]);
  for (let y = 4; y < height; y += 1) {
    const w = y < 6 ? 1 : 2;
    for (let x = width / 2 - w; x < width / 2 + w; x += 1) {
      pen.px(x, y, hot ? (y < 7 ? emberRamp[3] : emberRamp[2]) : ink);
    }
    if (hot) {
      pen.px(width / 2 - w - 1, y, emberRamp[1]);
      pen.px(width / 2 + w, y, emberRamp[0]);
    }
  }
  pen.outline(ink);
}

export type SteamLook = 'warning' | 'active';

/** Steam plume over the vent; drawn with solid pixels and dithered, wispy edges. */
export function drawSteam(pen: PixelPen, look: SteamLook, frame: number): void {
  const { width, height } = pen;
  if (look === 'warning') {
    const rise = frame * 4;
    const puffs = [
      { x: 12, y: height - 6 - rise, r: 3 },
      { x: 20, y: height - 12 - rise, r: 2.5 },
      { x: 15, y: height - 19 - rise, r: 2 },
    ];
    for (const puff of puffs) {
      pen.ellipse(puff.x, puff.y, puff.r, puff.r, steamRamp[1]);
      pen.px(Math.round(puff.x - 1), Math.round(puff.y - 1), steamRamp[2]);
    }
    pen.px(9 + frame * 3, height - 10 - frame * 5, emberRamp[3]);
    pen.px(22 - frame * 2, height - 15, emberRamp[2]);
    pen.outline(steamRamp[0]);
    return;
  }
  const puffs = 8;
  for (let i = 0; i < puffs; i += 1) {
    const cy = height - 6 - i * 7.5;
    const cx = width / 2 + Math.round(Math.sin(i * 1.3 + frame * 1.7) * 3);
    const r = 7.5 - i * 0.45 + hash2(i, frame, 71);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y += 1) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x += 1) {
        const nx = (x + 0.5 - cx) / r;
        const ny = (y + 0.5 - cy) / r;
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        if (d > 0.72 && bayer(x + frame, y) > 0.6) continue;
        let color: number = steamRamp[2];
        if (nx + ny > 0.7) color = steamRamp[1];
        else if (nx + ny < -0.8) color = steamRamp[3];
        pen.px(x, y, color);
      }
    }
  }
  pen.outline(steamRamp[0]);
}
