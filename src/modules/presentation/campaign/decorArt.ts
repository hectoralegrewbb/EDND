import type { PixelPen } from '../art/pixelPen';
import { ink } from './worldArt';
import type { WorldArt } from './worldArt';

// Small animated decorations that make each world feel alive: plants on the
// ledges, things hanging under them and twinkles on the back wall. Every frame is
// baked once; animation swaps frames, nothing rotates or fades.

export type DecorPlace = 'ground' | 'hang' | 'wall';

export interface DecorKind {
  readonly id: string;
  readonly place: DecorPlace;
  readonly w: number;
  readonly h: number;
  readonly frames: number;
  /** Ticks each frame stays on screen. */
  readonly period: number;
  /** Shows through the darkness in the dark world. */
  readonly glow?: boolean;
  /** Relative chance against the other kinds of the same place. */
  readonly weight: number;
  readonly paint: (pen: PixelPen, frame: number) => void;
}

const ember3 = [0x8e3424, 0xd4652f, 0xf7a441, 0xffd27a] as const;

const at = (ramp: readonly number[], i: number) =>
  ramp[Math.max(0, Math.min(ramp.length - 1, i))] ?? ink;

// ---------- ground ----------

function tuft(ramp: readonly number[], id: string, weight: number): DecorKind {
  const blades = [
    [1, 5],
    [2, 8],
    [4, 6],
    [5, 11],
    [6, 7],
    [8, 9],
    [9, 5],
    [11, 7],
  ] as const;
  return {
    id,
    place: 'ground',
    w: 13,
    h: 12,
    frames: 4,
    period: 14,
    weight,
    paint(pen, frame) {
      const sway = [0, 1, 0, -1][frame] ?? 0;
      for (const [x, height] of blades) {
        for (let i = 0; i < height; i += 1) {
          const bend = i >= height - 3 && height > 6 ? sway : 0;
          const color =
            i < 3 ? at(ramp, 1) : i < height - 2 ? at(ramp, 2) : at(ramp, i < height - 1 ? 3 : 4);
          pen.px(x + bend, 11 - i, color);
        }
      }
    },
  };
}

function flower(petal: number, heart: number, stem: number, id: string, weight: number): DecorKind {
  return {
    id,
    place: 'ground',
    w: 9,
    h: 15,
    frames: 4,
    period: 18,
    weight,
    paint(pen, frame) {
      const bob = frame === 1 ? 1 : frame === 3 ? -1 : 0;
      for (let y = 6; y < 15; y += 1) pen.px(4 + (y < 9 ? bob : 0), y, stem);
      pen.rect(2, 11, 2, 1, stem);
      pen.px(1, 10, stem);
      pen.rect(5, 9, 2, 1, stem);
      pen.px(7, 8, stem);
      const cx = 4 + bob;
      const cy = 3;
      // Five-pixel petals around a two-pixel heart, outlined in ink like the props.
      for (const [dx, dy] of [
        [-2, 0],
        [2, 0],
        [0, -2],
        [0, 2],
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        pen.px(cx + dx, cy + dy, petal);
      }
      pen.px(cx - 1, cy, petal);
      pen.px(cx + 1, cy, petal);
      pen.px(cx, cy - 1, petal);
      pen.px(cx, cy + 1, petal);
      pen.px(cx, cy, heart);
      if (frame === 2) pen.px(cx + 2, cy - 2, 0xffffff);
    },
  };
}

function glowCap(
  ramp: readonly number[],
  stem: number,
  id: string,
  weight: number,
  glow: boolean,
): DecorKind {
  return {
    id,
    place: 'ground',
    w: 15,
    h: 13,
    frames: 6,
    period: 10,
    glow,
    weight,
    paint(pen, frame) {
      const level = [2, 3, 4, 4, 3, 2][frame] ?? 2;
      const cap = (cx: number, top: number, half: number, stemH: number, lift: number) => {
        pen.rect(cx - 1, top + 3, 2, stemH, stem);
        pen.rect(cx - half, top + 2, half * 2, 1, at(ramp, lift - 1));
        pen.rect(cx - half, top + 1, half * 2, 1, at(ramp, lift));
        pen.rect(cx - half + 1, top, half * 2 - 2, 1, at(ramp, lift));
        pen.px(cx - half + 1, top + 1, at(ramp, 4));
        pen.px(cx + 1, top, at(ramp, 4));
      };
      cap(5, 2, 4, 8, level);
      cap(11, 7, 2, 3, Math.max(1, level - 1));
      if (level === 4) {
        // A ring of single bright pixels when the cap is brightest.
        for (const [x, y] of [
          [0, 3],
          [10, 3],
          [5, 0],
          [2, 0],
          [8, 0],
          [14, 7],
        ] as const) {
          pen.px(x, y, at(ramp, 3));
        }
      }
    },
  };
}

function crystal(
  ramp: readonly number[],
  id: string,
  place: DecorPlace,
  weight: number,
  glow: boolean,
): DecorKind {
  const down = place === 'hang';
  return {
    id,
    place,
    w: 11,
    h: 15,
    frames: 8,
    period: 9,
    glow,
    weight,
    paint(pen, frame) {
      // A tall shard and a short one, lit from the upper left.
      const shard = (x: number, height: number) => {
        for (let i = 0; i < height; i += 1) {
          const y = down ? i : 14 - i;
          const half = i >= height - 2 ? 0 : 1;
          for (let dx = -half; dx <= half; dx += 1) {
            pen.px(x + dx, y, dx < 0 ? at(ramp, 3) : dx > 0 ? at(ramp, 1) : at(ramp, 2));
          }
        }
        pen.px(x, down ? height - 1 : 15 - height, at(ramp, 4));
      };
      shard(4, 13);
      shard(8, 7);
      shard(1, 5);
      if (frame === 0 || frame === 1) {
        const gx = 4;
        const gy = down ? 9 : 5;
        pen.px(gx, gy, 0xffffff);
        if (frame === 0) {
          pen.px(gx - 1, gy, at(ramp, 4));
          pen.px(gx + 1, gy, at(ramp, 4));
          pen.px(gx, gy - 1, at(ramp, 4));
          pen.px(gx, gy + 1, at(ramp, 4));
        }
      }
    },
  };
}

function flame(ramp: readonly number[], id: string, weight: number, glow: boolean): DecorKind {
  const shapes = [
    ['..2..', '.232.', '.343.', '23432', '.212.'],
    ['.2...', '.32..', '.343.', '23432', '.212.'],
    ['...2.', '..23.', '.343.', '23432', '.212.'],
  ];
  return {
    id,
    place: 'ground',
    w: 5,
    h: 6,
    frames: 3,
    period: 6,
    glow,
    weight,
    paint(pen, frame) {
      const rows = shapes[frame] ?? shapes[0] ?? [];
      rows.forEach((row, y) => {
        [...row].forEach((c, x) => {
          if (c !== '.') pen.px(x, y, at(ramp, Number(c) - 1));
        });
      });
      pen.rect(1, 5, 3, 1, at(ramp, 0));
    },
  };
}

function candle(wax: number, fire: readonly number[], id: string, weight: number): DecorKind {
  return {
    id,
    place: 'ground',
    w: 11,
    h: 15,
    frames: 3,
    period: 7,
    glow: true,
    weight,
    paint(pen, frame) {
      const one = (x: number, top: number, lean: number) => {
        pen.rect(x - 1, top + 4, 3, 15 - top - 4, ink);
        pen.rect(x, top + 4, 1, 15 - top - 5, wax);
        pen.px(x - 1, top + 5, wax);
        pen.px(x, top + 3, ink);
        pen.px(x + lean, top, at(fire, 2));
        pen.px(x, top + 1, at(fire, 3));
        pen.px(x + lean, top + 1, at(fire, 2));
        pen.px(x, top + 2, at(fire, 1));
      };
      const lean = [0, -1, 1][frame] ?? 0;
      one(3, 1, lean);
      one(8, 5, -lean);
      if (frame === 0) pen.px(3, 0, at(fire, 3));
    },
  };
}

function rune(
  stone: readonly number[],
  light: readonly number[],
  id: string,
  weight: number,
): DecorKind {
  return {
    id,
    place: 'ground',
    w: 8,
    h: 9,
    frames: 6,
    period: 12,
    glow: true,
    weight,
    paint(pen, frame) {
      pen.rect(1, 1, 6, 8, ink);
      pen.rect(2, 2, 4, 7, at(stone, 2));
      pen.rect(2, 2, 4, 1, at(stone, 3));
      pen.clear(1, 1);
      pen.clear(6, 1);
      const level = [1, 2, 3, 3, 2, 1][frame] ?? 1;
      const c = at(light, level);
      for (const [x, y] of [
        [3, 4],
        [4, 4],
        [3, 5],
        [4, 6],
        [3, 7],
      ] as const) {
        pen.px(x, y, c);
      }
    },
  };
}

function valve(brass: readonly number[], id: string, weight: number): DecorKind {
  return {
    id,
    place: 'ground',
    w: 9,
    h: 9,
    frames: 2,
    period: 40,
    weight,
    paint(pen, frame) {
      pen.rect(3, 4, 3, 5, ink);
      pen.rect(4, 4, 1, 5, at(brass, 2));
      pen.rect(1, 0, 7, 5, ink);
      pen.rect(2, 1, 5, 3, at(brass, 1));
      pen.px(4, 2, at(brass, 4));
      const spokes =
        frame === 0
          ? [
              [4, 1],
              [4, 3],
              [2, 2],
              [6, 2],
            ]
          : [
              [3, 1],
              [5, 3],
              [3, 3],
              [5, 1],
            ];
      for (const [x, y] of spokes) pen.px(x ?? 0, y ?? 0, at(brass, 3));
    },
  };
}

// ---------- hanging ----------

function vine(
  ramp: readonly number[],
  bulb: readonly number[] | undefined,
  id: string,
  weight: number,
  glow: boolean,
): DecorKind {
  return {
    id,
    place: 'hang',
    w: 7,
    h: 28,
    frames: 4,
    period: 16,
    glow,
    weight,
    paint(pen, frame) {
      const sway = [0, 1, 0, -1][frame] ?? 0;
      const length = 23;
      for (let y = 0; y < length; y += 1) {
        const x = 3 + (y > 10 ? sway : 0) + (y > 17 ? sway : 0) * 0 + (y % 7 === 4 ? 1 : 0);
        pen.px(x, y, at(ramp, y < 4 ? 1 : 2));
        if (y % 4 === 2) pen.px(x - 1, y, at(ramp, 3));
      }
      if (bulb) {
        const level = frame % 2 === 0 ? 3 : 4;
        pen.rect(2 + sway, 23, 3, 3, at(bulb, level - 1));
        pen.px(3 + sway, 23, at(bulb, level));
        pen.px(2 + sway, 24, at(bulb, level));
        pen.px(3 + sway, 26, at(bulb, level - 2));
      }
    },
  };
}

function drip(
  stone: number,
  liquid: readonly number[],
  id: string,
  weight: number,
  glow: boolean,
): DecorKind {
  return {
    id,
    place: 'hang',
    w: 3,
    h: 26,
    frames: 12,
    period: 6,
    glow,
    weight,
    paint(pen, frame) {
      pen.rect(0, 0, 3, 1, stone);
      pen.px(1, 1, stone);
      if (frame < 5) {
        // The drop swells at the tip, then lets go.
        pen.px(1, 2, at(liquid, 2));
        if (frame >= 3) pen.px(1, 3, at(liquid, 3));
      } else if (frame < 10) {
        const y = 3 + (frame - 5) * (frame - 4);
        pen.px(1, Math.min(24, y), at(liquid, 3));
        pen.px(1, Math.min(25, y + 1), at(liquid, 2));
      }
    },
  };
}

function glowThread(ramp: readonly number[], id: string, weight: number): DecorKind {
  return {
    id,
    place: 'hang',
    w: 3,
    h: 34,
    frames: 5,
    period: 8,
    glow: true,
    weight,
    paint(pen, frame) {
      for (let y = 0; y < 32; y += 1) pen.px(1, y, at(ramp, 0));
      for (let i = 0; i < 8; i += 1) {
        const y = 2 + i * 4;
        const lit = (i + frame) % 5 === 0 || i === 7;
        pen.px(1, y, at(ramp, lit ? 4 : 2));
        if (lit) {
          pen.px(0, y, at(ramp, 3));
          pen.px(2, y, at(ramp, 3));
        }
      }
    },
  };
}

function lantern(
  metal: readonly number[],
  fire: readonly number[],
  id: string,
  weight: number,
): DecorKind {
  return {
    id,
    place: 'hang',
    w: 9,
    h: 18,
    frames: 4,
    period: 18,
    glow: true,
    weight,
    paint(pen, frame) {
      const sway = [0, 1, 0, -1][frame] ?? 0;
      for (let y = 0; y < 9; y += 1)
        pen.px(4 + (y > 5 ? sway : 0), y, y % 2 === 0 ? at(metal, 1) : at(metal, 3));
      const x = 2 + sway;
      pen.rect(x, 9, 5, 7, ink);
      pen.rect(x + 1, 10, 3, 5, at(fire, frame % 2 === 0 ? 2 : 3));
      pen.px(x + 2, 12, at(fire, 3));
      pen.rect(x, 16, 5, 1, at(metal, 1));
    },
  };
}

// ---------- back wall ----------

function twinkle(colors: readonly number[], id: string, weight: number, glow: boolean): DecorKind {
  return {
    id,
    place: 'wall',
    w: 5,
    h: 5,
    frames: 14,
    period: 5,
    glow,
    weight,
    paint(pen, frame) {
      const a = colors[0] ?? ink;
      const b = colors[1] ?? a;
      if (frame === 0 || frame === 4) pen.px(2, 2, a);
      if (frame === 1 || frame === 3) {
        pen.px(2, 2, b);
        for (const [x, y] of [
          [1, 2],
          [3, 2],
          [2, 1],
          [2, 3],
        ] as const) {
          pen.px(x, y, a);
        }
      }
      if (frame === 2) {
        pen.px(2, 2, 0xffffff);
        for (const [x, y] of [
          [0, 2],
          [4, 2],
          [2, 0],
          [2, 4],
          [1, 2],
          [3, 2],
          [2, 1],
          [2, 3],
        ] as const) {
          pen.px(x, y, Math.abs(x - 2) + Math.abs(y - 2) === 2 ? a : b);
        }
      }
    },
  };
}

/** The decorations of one world, picked from its concept art. */
export function decorFor(art: WorldArt): DecorKind[] {
  const { top, accent, rock } = art;
  switch (art.topStyle) {
    case 'moss':
      return [
        tuft(top, 'tuft', 5),
        flower(0xf2a3c4, 0xffe58a, at(top, 1), 'flowerPink', 2),
        flower(0xf4f0e0, 0xffd04a, at(top, 1), 'flowerWhite', 2),
        glowCap([0x5b3a1e, 0xa05a2c, 0xe0913f, 0xffc76a, 0xfff0b0], 0xe8d9b8, 'cap', 1.5, false),
        vine(accent, [0x7a5a10, 0xb08a1a, 0xe8c64a, 0xfff2a0, 0xffffff], 'rootBulb', 2, false),
        vine(top, undefined, 'vine', 2, false),
        drip(at(rock, 2), [0x2d6a8a, 0x5aa6c8, 0x9fdcf0, 0xe8fbff], 'drip', 1.2, false),
        twinkle([at(top, 3), 0xfff2a0], 'spark', 1, false),
      ];
    case 'fungus':
      return [
        glowCap(accent, 0xd9c7e8, 'cap', 3, false),
        tuft([0x2a1f3d, 0x3c2f5e, 0x6a4f8c, 0x9a7cc0, 0xd0b8f0], 'fern', 3),
        glowCap(
          [0x2a1f3d, 0x6b3a8c, 0xa45cc8, 0xd896f0, 0xf6d8ff],
          0xd9c7e8,
          'capViolet',
          1.2,
          false,
        ),
        vine([0x1f1733, 0x3c2f5e, 0x524278, 0x6f5a9a], accent, 'pod', 2, false),
        drip(at(rock, 2), [0x6b3414, 0xa85a1c, 0xffc65a, 0xfff0b0], 'drip', 1, false),
        twinkle([at(accent, 3), 0xfff0b0], 'spark', 1, false),
      ];
    case 'glowMoss':
      return [
        glowCap(top, 0x76dcc0, 'cap', 3, true),
        crystal(accent, 'crystal', 'ground', 2, true),
        tuft(top, 'tuft', 2),
        glowThread(top, 'thread', 3),
        crystal(accent, 'icicle', 'hang', 1, true),
        twinkle([at(top, 3), 0xe8fff8], 'spark', 1, true),
      ];
    case 'lichen':
      return [
        tuft(top, 'lichen', 4),
        valve(top, 'valve', 1.5),
        glowCap([0x3a3410, 0x6b5f14, 0xbd981d, 0xe8c637, 0xfff08a], 0xcfc4ae, 'cap', 1, false),
        drip(at(rock, 2), [0x4a5a5a, 0x7a9494, 0xbfe0dc, 0xf2fffc], 'drip', 3, false),
        vine([0x3a3a2a, 0x5a5a40, 0x7a7a52, 0x9a9a6a], undefined, 'cable', 1, false),
        twinkle([at(top, 3), 0xfff08a], 'spark', 1, false),
      ];
    case 'ember':
      return [
        flame(top, 'flame', 3, false),
        crystal([0x5a1a10, 0x8e3424, 0xd4652f, 0xf7a441, 0xffd27a], 'coal', 'ground', 1.5, false),
        drip(at(rock, 1), [0x8e3424, 0xd4652f, 0xf7a441, 0xffd27a], 'lavaDrip', 3, false),
        twinkle([at(top, 2), 0xffd27a], 'spark', 1, false),
      ];
    case 'brick':
      return [
        candle(0xf0e2c0, ember3, 'candle', 2.5),
        rune(rock, [0x3a2858, 0x7a4fb0, 0xb98cf0, 0xf0dcff], 'rune', 1.5),
        tuft([0x1f2a1a, 0x2f4a2a, 0x4a6a3a, 0x6f9050, 0xa0c070], 'ivy', 2.5),
        lantern(rock, ember3, 'lantern', 1.5),
        vine([0x1f2a1a, 0x2f4a2a, 0x4a6a3a, 0x6f9050], undefined, 'ivyHang', 2, false),
        twinkle([0xb98cf0, 0xf0dcff], 'spark', 1, false),
      ];
    case 'blueFire':
      return [
        crystal(top, 'crystal', 'ground', 3, false),
        flame(top, 'flame', 2, false),
        crystal(top, 'icicle', 'hang', 2.5, false),
        drip(at(rock, 2), top, 'drip', 1, false),
        twinkle([at(top, 3), 0xe8fbff], 'spark', 1, false),
      ];
  }
}
