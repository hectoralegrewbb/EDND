import type { EnemyKind } from '../../campaign';
import type { PixelPen } from '../art/pixelPen';
import { ink } from './worldArt';

// Enemy sprites from the concept art, built from shaded blobs and outlined in
// ink like Elio. Two art pixels per world unit; every sprite faces right.

export type EnemyPose = 'a' | 'b' | 'alt';
export const SPRITE_PAD = 4;

type Ramp = readonly [number, number, number, number];

const ramps = {
  grub: [0x8a4f5e, 0xc9878a, 0xeab7a4, 0xfff0d8],
  worm: [0x5e2a36, 0x9b4a5a, 0xd07a86, 0xf2b0b4],
  bone: [0x5e4f4a, 0x8f7e78, 0xc4b1a3, 0xf1e2c8],
  dirt: [0x2a1b24, 0x3d2833, 0x553741, 0x704a48],
  aphid: [0x2f5a2a, 0x4f8a36, 0x84b34c, 0xc6e27a],
  wasp: [0x6b3414, 0xd08a2a, 0xf5c04a, 0xfff0b0],
  waspDark: [0x1a1119, 0x2e2026, 0x463039, 0x5e4450],
  ant: [0x3a1416, 0x6e2622, 0x9e3c2e, 0xd06a4a],
  slug: [0x14306e, 0x2c64c4, 0x58a4ff, 0xc8ecff],
  bug: [0x2a2e33, 0x4a515a, 0x6f7884, 0xa3acb8],
  stone: [0x1d1a3d, 0x2c2859, 0x4a4484, 0x7a74b8],
  shell: [0x3a2a26, 0x6a5148, 0x9a7d6a, 0xcbb39a],
  snailBody: [0x4a2224, 0x7a3a34, 0xb05a44, 0xe08a5a],
  imp: [0x8e3424, 0xd4652f, 0xf7a441, 0xffd27a],
  ghost: [0x1f5a4c, 0x3f9a80, 0x7fd8b8, 0xcfffe8],
  beetle: [0x3a1418, 0x6e2a2c, 0x9e4442, 0xc8706a],
  horn: [0x6b4414, 0xb3782a, 0xe0b04a, 0xfff0a0],
  dragon: [0x1d1a52, 0x2f3a9c, 0x4a6ae0, 0x9ab8ff],
  flame: [0x1b3f9c, 0x2f6fe0, 0x56b6ff, 0xe8fbff],
} satisfies Record<string, Ramp>;

/** Shaded ellipse lit from the top left. */
function blob(pen: PixelPen, cx: number, cy: number, rx: number, ry: number, ramp: Ramp): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny > 1) continue;
      let i = 2;
      if (ny > 0.5 || nx > 0.75) i = 1;
      if (ny > 0.8) i = 0;
      if (ny < -0.35 && nx < 0.2 && nx > -0.7) i = 3;
      pen.px(x, y, ramp[i] ?? ink);
    }
  }
}

function line(pen: PixelPen, x0: number, y0: number, x1: number, y1: number, color: number) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s += 1) {
    pen.px(
      Math.round(x0 + ((x1 - x0) * s) / steps),
      Math.round(y0 + ((y1 - y0) * s) / steps),
      color,
    );
  }
}

/** Like line, but only over pixels already painted: grooves that stay inside a body. */
function groove(pen: PixelPen, x0: number, y0: number, x1: number, y1: number, color: number) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s += 1) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    if (pen.filled(x, y)) pen.px(x, y, color);
  }
}

function eye(pen: PixelPen, x: number, y: number, glow?: number): void {
  pen.rect(x, y, 2, 2, ink);
  pen.px(x, y, glow ?? 0xfff1d0);
}

/** Inner drawing box (hitbox in art pixels) inside the padded canvas. */
interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

type Painter = (pen: PixelPen, b: Box, pose: EnemyPose) => void;

const step = (pose: EnemyPose) => (pose === 'b' ? 1 : 0);

const painters: Record<EnemyKind, Painter> = {
  crawler(pen, b, pose) {
    // Root grub: four segments, the middle arches on the second frame.
    const lift = step(pose);
    const r = b.h / 2 - 1;
    for (let i = 0; i < 4; i += 1) {
      const arch = lift && (i === 1 || i === 2) ? 2 : 0;
      blob(
        pen,
        b.x + 3 + (i * (b.w - 7)) / 3,
        b.y + b.h - r - 1 - arch,
        r * 0.9 + i * 0.4,
        r,
        ramps.grub,
      );
    }
    eye(pen, b.x + b.w - 4, b.y + b.h - 2 * r + 2);
  },
  worm(pen, b, pose) {
    // Earthworm rising out of a dirt mound; underground only the mound shows.
    const cx = b.x + b.w / 2;
    blob(pen, cx, b.y + b.h - 2, b.w / 2 + 3, 3, ramps.dirt);
    if (pose === 'alt') {
      pen.px(Math.round(cx) - 1, b.y + b.h - 5, ramps.worm[2]);
      return;
    }
    const sway = pose === 'b' ? 1 : -1;
    for (let y = b.y + b.h - 3; y > b.y + 2; y -= 1) {
      const t = (b.y + b.h - y) / b.h;
      const x = Math.round(cx + Math.sin(t * 4) * 2 * sway);
      pen.rect(x - 2, y, 5, 1, (y + 40) % 4 === 0 ? ramps.worm[1] : ramps.worm[2]);
      pen.px(x - 2, y, ramps.worm[3]);
    }
    blob(pen, cx + sway, b.y + 3, 3, 3, ramps.worm);
    eye(pen, Math.round(cx + sway), b.y + 2);
    blob(pen, cx, b.y + b.h - 2, b.w / 2 + 3, 2, ramps.dirt);
  },
  hopper(pen, b, pose) {
    // Green aphid with long legs and antennae.
    const crouch = pose === 'b' ? 2 : 0;
    blob(pen, b.x + b.w / 2 - 2, b.y + b.h / 2 + 2 + crouch, b.w / 2 - 2, b.h / 2 - 3, ramps.aphid);
    blob(pen, b.x + b.w - 5, b.y + b.h / 2 + crouch, 4, 4, ramps.aphid);
    for (const lx of [b.x + 5, b.x + 11, b.x + 17]) {
      line(pen, lx, b.y + b.h - 6 + crouch, lx - 3, b.y + b.h - 1, ramps.aphid[0]);
    }
    line(pen, b.x + b.w - 4, b.y + b.h / 2 - 3 + crouch, b.x + b.w + 1, b.y + 1, ramps.aphid[0]);
    eye(pen, b.x + b.w - 4, b.y + b.h / 2 - 1 + crouch);
  },
  flyer(pen, b, pose) {
    // Wasp: striped body, sting, two flapping wings.
    const cy = b.y + b.h / 2 + 1;
    blob(pen, b.x + 7, cy + 1, 7, 5, ramps.wasp);
    for (const sx of [b.x + 4, b.x + 9]) pen.rect(sx, cy - 3, 2, 8, ramps.waspDark[1]);
    blob(pen, b.x + b.w - 5, cy - 1, 4, 4, ramps.waspDark);
    line(pen, b.x, cy + 2, b.x - 3, cy + 4, ink);
    const up = pose !== 'b';
    for (let i = 0; i < 6; i += 1) {
      pen.px(b.x + 6 + i, up ? cy - 6 - (i >> 1) : cy - 3 + (i >> 2), 0xd8e6f0);
      pen.px(b.x + 6 + i, up ? cy - 7 - (i >> 1) : cy - 4 + (i >> 2), 0xa9c4d8);
    }
    eye(pen, b.x + b.w - 4, cy - 2, 0xffd27a);
  },
  chaser(pen, b, pose) {
    // Ant: three body parts, six legs that alternate.
    const s = step(pose);
    blob(pen, b.x + 5, b.y + b.h - 8, 5, 5, ramps.ant);
    blob(pen, b.x + 12, b.y + b.h - 8, 3, 3, ramps.ant);
    blob(pen, b.x + b.w - 5, b.y + b.h - 10, 5, 5, ramps.ant);
    for (let i = 0; i < 3; i += 1) {
      const lx = b.x + 6 + i * 6;
      line(pen, lx, b.y + b.h - 6, lx + (i % 2 === s ? -3 : 3), b.y + b.h - 1, ink);
    }
    line(pen, b.x + b.w - 3, b.y + b.h - 14, b.x + b.w + 2, b.y + b.h - 19, ink);
    eye(pen, b.x + b.w - 4, b.y + b.h - 12, 0xffd27a);
  },
  glowSlug(pen, b, pose) {
    const stretch = step(pose);
    blob(pen, b.x + b.w / 2, b.y + b.h - 5, b.w / 2 + stretch, 5, ramps.slug);
    blob(pen, b.x + b.w - 5, b.y + b.h - 8, 5, 5, ramps.slug);
    line(pen, b.x + b.w - 5, b.y + b.h - 12, b.x + b.w - 7, b.y + 1, ramps.slug[2]);
    line(pen, b.x + b.w - 2, b.y + b.h - 12, b.x + b.w + 1, b.y + 2, ramps.slug[2]);
    pen.px(b.x + b.w - 7, b.y, ramps.slug[3]);
    pen.px(b.x + b.w + 1, b.y + 1, ramps.slug[3]);
    eye(pen, b.x + b.w - 4, b.y + b.h - 9);
  },
  armored(pen, b, pose) {
    paintIsopod(pen, b, pose, ramps.bug, false);
  },
  heavy(pen, b, pose) {
    // Stone beetle with glowing eyes (world 7 concept).
    paintIsopod(pen, b, pose, ramps.stone, true);
  },
  snail(pen, b, pose) {
    const hide = pose === 'alt';
    if (!hide) {
      blob(pen, b.x + b.w / 2 + 3, b.y + b.h - 4, b.w / 2, 4, ramps.snailBody);
      blob(pen, b.x + b.w - 3, b.y + b.h - 8, 3, 4, ramps.snailBody);
      eye(pen, b.x + b.w - 3, b.y + b.h - 10, 0xffd27a);
    }
    const cx = b.x + b.w / 2 - 2;
    const cy = b.y + b.h / 2 + 1;
    const r = Math.min(b.w, b.h) / 2;
    blob(pen, cx, cy, r, r, ramps.shell);
    // Spiral groove: two rings, open toward the head.
    for (let a = 0; a < 64; a += 1) {
      const t = (a / 64) * Math.PI * 2;
      if (Math.cos(t) > 0.7) continue;
      for (const k of [0.62, 0.3]) {
        const gx = Math.round(cx + Math.cos(t) * r * k);
        const gy = Math.round(cy + Math.sin(t) * r * k);
        if (pen.filled(gx, gy)) pen.px(gx, gy, ramps.shell[0]);
      }
    }
    pen.px(Math.round(cx - r * 0.4), Math.round(cy - r * 0.55), ramps.shell[3]);
  },
  fireBug(pen, b, pose) {
    // Fire imp: round ember body with a flickering flame crest.
    const hot = pose === 'alt';
    blob(pen, b.x + b.w / 2, b.y + b.h - 8, b.w / 2 - 1, 7, ramps.imp);
    const flick = step(pose);
    for (let i = 0; i < 5; i += 1) {
      const h = [5, 8, 6, 9, 4][(i + flick) % 5] ?? 5;
      line(
        pen,
        b.x + 5 + i * 3,
        b.y + b.h - 12,
        b.x + 5 + i * 3 + (i % 2),
        b.y + b.h - 12 - h - (hot ? 3 : 0),
        hot ? 0xffd27a : ramps.imp[1],
      );
    }
    eye(pen, b.x + b.w / 2 + 2, b.y + b.h - 10, hot ? 0xffffff : 0xffd27a);
    pen.px(b.x + 6, b.y + b.h - 1, ink);
    pen.px(b.x + b.w - 7, b.y + b.h - 1, ink);
  },
  ethereal(pen, b, pose) {
    paintGhost(pen, b, pose, 1);
  },
  beetleBoss(pen, b, pose) {
    // Stag beetle: wide shell, gold mandibles that open and close.
    const s = step(pose);
    blob(pen, b.x + b.w / 2 - 6, b.y + b.h / 2 + 2, b.w / 2 - 6, b.h / 2 - 2, ramps.beetle);
    line(pen, b.x + b.w / 2 - 6, b.y + 4, b.x + b.w / 2 - 6, b.y + b.h - 4, ramps.beetle[0]);
    blob(pen, b.x + b.w - 14, b.y + b.h / 2, 8, 7, ramps.beetle);
    for (let i = 0; i < 3; i += 1) {
      const lx = b.x + 10 + i * 12;
      line(pen, lx, b.y + b.h - 6, lx + (i % 2 === s ? -5 : 5), b.y + b.h - 1, ink);
    }
    const open = s ? 4 : 0;
    for (const dir of [-1, 1]) {
      const by = b.y + b.h / 2 + dir * 2;
      line(pen, b.x + b.w - 8, by, b.x + b.w + 6, by + dir * (6 + open), ramps.horn[2]);
      line(pen, b.x + b.w - 8, by + 1, b.x + b.w + 6, by + 1 + dir * (6 + open), ramps.horn[1]);
      line(
        pen,
        b.x + b.w + 6,
        by + dir * (6 + open),
        b.x + b.w + 2,
        by + dir * (9 + open),
        ramps.horn[3],
      );
    }
    eye(pen, b.x + b.w - 10, b.y + b.h / 2 - 3, 0xffd27a);
  },
  heavyBoss(pen, b, pose) {
    paintIsopod(pen, b, pose, ramps.bug, true);
  },
  wraithBoss(pen, b, pose) {
    paintGhost(pen, b, pose, 2);
  },
  dragonBoss(pen, b, pose) {
    // Blue dragon: a neck rising from the left into a horned head, jaw open when awake.
    const tired = pose === 'alt';
    const flick = step(pose);
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      blob(
        pen,
        b.x + 4 + t * b.w * 0.5,
        b.y + b.h - 8 - t * b.h * 0.3,
        9 - t * 2,
        8 - t * 2,
        ramps.dragon,
      );
    }
    const hx = b.x + b.w * 0.66;
    const hy = b.y + b.h * 0.4;
    for (const [ox, len] of [
      [-4, 14],
      [3, 11],
    ] as const) {
      line(pen, hx + ox, hy - 7, hx + ox - len, hy - 7 - len * 0.6, ramps.dragon[3]);
      line(pen, hx + ox + 1, hy - 7, hx + ox - len + 1, hy - 7 - len * 0.6, ramps.dragon[2]);
    }
    blob(pen, hx, hy, 13, 9, ramps.dragon);
    const jaw = tired ? 0 : 4 + flick * 2;
    blob(pen, b.x + b.w - 9, hy + 1, 10, 5, ramps.dragon);
    blob(pen, b.x + b.w - 11, hy + 6 + jaw, 9, 3, ramps.dragon);
    if (jaw) {
      for (let x = Math.round(hx); x < b.x + b.w; x += 1) {
        for (let t = 0; t < jaw; t += 1) pen.px(x, Math.round(hy + 6 + t), 0x0a0b22);
        if (x % 3 === 0) pen.px(x, Math.round(hy + 5), 0xe8fbff);
      }
    }
    for (let i = 0; i < 6; i += 1) {
      const t = i / 6;
      const sx = Math.round(b.x + 6 + t * b.w * 0.5);
      const sy = Math.round(b.y + b.h - 14 - t * b.h * 0.3);
      groove(pen, sx, sy + 4, sx + 3, sy + 6, ramps.dragon[0]);
      const h = tired ? 1 : ([5, 8, 6, 9][(i + flick) % 4] ?? 5);
      line(pen, sx, sy - 6, sx - 2, sy - 6 - h, ramps.flame[i % 2 ? 2 : 3]);
    }
    eye(pen, Math.round(hx + 4), Math.round(hy - 3), tired ? 0x9ab8ff : 0xe8fbff);
  },
};

function paintIsopod(pen: PixelPen, b: Box, pose: EnemyPose, ramp: Ramp, glowEyes: boolean): void {
  const curled = pose === 'alt';
  if (curled) {
    const r = Math.min(b.w, b.h) / 2;
    blob(pen, b.x + b.w / 2, b.y + b.h - r, r, r, ramp);
    for (let i = -2; i <= 2; i += 1) {
      groove(
        pen,
        b.x + b.w / 2 + i * (r / 2.5),
        b.y + b.h - 2 * r + 2,
        b.x + b.w / 2 + i * (r / 3),
        b.y + b.h - 2,
        ramp[0],
      );
    }
    return;
  }
  blob(pen, b.x + b.w / 2, b.y + b.h - b.h / 2 + 1, b.w / 2, b.h / 2 - 1, ramp);
  const plates = Math.max(3, Math.round(b.w / 7));
  for (let i = 1; i < plates; i += 1) {
    const px = b.x + Math.round((b.w * i) / plates);
    groove(pen, px, b.y, px - 1, b.y + b.h, ramp[0]);
    groove(pen, px + 1, b.y, px, b.y + b.h - 3, ramp[3]);
  }
  const s = step(pose);
  for (let i = 0; i < plates; i += 1) {
    pen.rect(
      b.x + 3 + i * Math.round(b.w / plates) + (i % 2 === s ? 1 : 0),
      b.y + b.h - 3,
      2,
      3,
      ramp[0],
    );
  }
  const eyeColor = glowEyes ? 0xff7a3c : undefined;
  eye(pen, b.x + b.w - 6, b.y + b.h / 2, eyeColor);
  if (glowEyes) eye(pen, b.x + b.w - 10, b.y + b.h / 2 + 1, eyeColor);
}

function paintGhost(pen: PixelPen, b: Box, pose: EnemyPose, size: number): void {
  const faded = pose === 'alt';
  const sway = step(pose);
  const cx = Math.round(b.x + b.w / 2);
  const headR = size > 1 ? 9 : Math.max(4, b.w / 2 - 4);
  const headY = b.y + headR + (size > 1 ? 4 : 0);
  // Body tapers from the head into ragged wisps that drift with the pose.
  const bodyBottom = b.y + b.h + 3 * size;
  for (let y = headY; y <= bodyBottom; y += 1) {
    const t = (y - headY) / (bodyBottom - headY);
    const half = Math.round(
      (size > 1 ? 15 : headR + 2) *
        (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.4))) *
        (1 - t * 0.35),
    );
    const shift = Math.round(Math.sin(t * 5 + sway * 2) * 2 * t);
    for (let x = -half; x <= half; x += 1) {
      if (t > 0.7 && (x + 40) % 3 !== 0) continue;
      const shade = x < -half * 0.4 ? 3 : x > half * 0.5 ? 1 : 2;
      pen.px(cx + x + shift, y, ramps.ghost[t > 0.7 ? 1 : shade] ?? ink);
    }
  }
  blob(pen, cx, headY, headR, headR, ramps.ghost);
  if (size > 1) {
    for (const dir of [-1, 1]) {
      line(pen, cx + dir * 5, headY - 6, cx + dir * 9, headY - 12, ramps.ghost[3]);
      line(pen, cx + dir * 9, headY - 12, cx + dir * 7, headY - 16, ramps.ghost[3]);
    }
    for (const dir of [-1, 1]) {
      const sx = cx + dir * 11;
      const tx = cx + dir * 19;
      const ty = headY + (dir > 0 ? 2 - sway * 2 : 12 + sway * 2);
      line(pen, sx, headY + 8, tx, ty, ramps.ghost[2]);
      line(pen, sx, headY + 9, tx, ty + 1, ramps.ghost[1]);
      for (let f = -1; f <= 1; f += 1)
        line(pen, tx, ty, tx + dir * 3, ty + f * 2 - 1, ramps.ghost[3]);
    }
  }
  pen.rect(cx + 1, headY - 1, 3, 2, ink);
  pen.rect(cx - 5, headY - 1, 3, 2, ink);
  pen.px(cx + 2, headY - 1, 0xcfffe8);
  pen.px(cx - 4, headY - 1, 0xcfffe8);
  if (faded) {
    // Intangible: punch a checker of holes so it reads as see-through, no alpha.
    for (let y = 0; y < pen.height; y += 1)
      for (let x = 0; x < pen.width; x += 1) if ((x + y) % 2 === 0) pen.clear(x, y);
  }
}

/** World 6 skin for the crawler: a fossil skull that shuffles on bone legs. */
function paintSkull(pen: PixelPen, b: Box, pose: EnemyPose): void {
  const s = step(pose);
  blob(pen, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w / 2, b.h / 2 - 1, ramps.bone);
  pen.rect(b.x + b.w - 9, b.y + b.h / 2 - 2, 4, 3, ink);
  pen.px(b.x + b.w - 8, b.y + b.h / 2 - 2, 0xff7a3c);
  for (let i = 0; i < 4; i += 1) pen.px(b.x + b.w - 4 - i * 2, b.y + b.h - 4, ink);
  for (let i = 0; i < 3; i += 1) {
    groove(pen, b.x + 4 + i * 5, b.y + 3, b.x + 6 + i * 5, b.y + b.h / 2, ramps.bone[1]);
    pen.rect(b.x + 4 + i * 7 + (i % 2 === s ? 1 : 0), b.y + b.h - 1, 2, 2, ramps.bone[1]);
  }
}

/** Canvas size for a kind's sprite: its hitbox in art pixels plus padding. */
export function spriteSize(width: number, height: number): { width: number; height: number } {
  return { width: width * 2 + SPRITE_PAD * 2 + 8, height: height * 2 + SPRITE_PAD * 2 + 8 };
}

/** Some kinds change look by world, like the crawler that is a skull in the ruins. */
export function enemySkin(kind: EnemyKind, worldIndex: number): string {
  return kind === 'crawler' && worldIndex === 5 ? 'skull' : kind;
}

export function drawEnemy(
  pen: PixelPen,
  kind: EnemyKind,
  pose: EnemyPose,
  width: number,
  height: number,
  skin: string = kind,
): void {
  const box: Box = { x: SPRITE_PAD + 4, y: SPRITE_PAD + 4, w: width * 2, h: height * 2 };
  if (skin === 'skull') paintSkull(pen, box, pose);
  else painters[kind](pen, box, pose);
  if (!(pose === 'alt' && (kind === 'ethereal' || kind === 'wraithBoss'))) pen.outline(ink);
}
