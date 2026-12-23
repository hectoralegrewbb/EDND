import type { PixelPen } from '../art/pixelPen';
import { hash2 } from '../art/pixelPen';
import { ink } from './worldArt';
import type { WorldArt } from './worldArt';

// Pickups, exit, cat, crumbling rock, gates, spikes and vents. Baked once per
// world; sizes are in art pixels (two per world unit).

const heartRamp = [0x8e2a2a, 0xd94a3f, 0xf07a5a, 0xffd0b0] as const;
const goldRamp = [0x854541, 0xc9862e, 0xffd078, 0xfff0b0] as const;
const catRamp = [0x8e3c1a, 0xd4702f, 0xf5a34c, 0xffd8a0] as const;
const portalRamp = [0x1c4a42, 0x2f7a66, 0x52c7ad, 0xa7f5cd, 0xe8fff2] as const;

function fromRows(
  pen: PixelPen,
  rows: readonly string[],
  colors: Record<string, number>,
  ox = 0,
  oy = 0,
) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      const color = colors[row[x] ?? '.'];
      if (color !== undefined) pen.px(ox + x, oy + y, color);
    }
  });
}

export const PICKUP_SIZE = 20;

export function drawHeart(pen: PixelPen, big: boolean): void {
  const rows = [
    '..ab..ab..',
    '.accbaccb.',
    'acdccccccb',
    'acdccccccb',
    'acccccccbb',
    '.accccccb.',
    '..accccb..',
    '...acb....',
    '....b.....',
  ];
  const ramp = big ? goldRamp : heartRamp;
  fromRows(pen, rows, { a: ramp[1], b: ramp[0], c: ramp[2], d: ramp[3] }, 5, 6);
  if (big) {
    fromRows(pen, ['.d.', 'ddd', '.d.'], { d: 0xfff1d0 }, 9, 1);
  }
  pen.outline(ink);
}

export function drawBell(pen: PixelPen, frame: number): void {
  const swing = frame % 2 === 0 ? 0 : 1;
  const rows = ['...bb...', '..cddc..', '.cddddc.', '.cdccdc.', '.cccccc.', 'accccccb', 'abbbbbbb'];
  fromRows(
    pen,
    rows,
    { a: goldRamp[1], b: goldRamp[0], c: goldRamp[2], d: goldRamp[3] },
    6 + swing,
    5,
  );
  fromRows(pen, ['bb'], { b: goldRamp[0] }, 9 + swing * 2, 12);
  pen.rect(9, 3, 2, 2, 0xd94a3f);
  pen.outline(ink);
}

export function drawFirefly(pen: PixelPen, frame: number): void {
  // Small amber body with a bright tail that pulses between frames.
  fromRows(pen, ['.ww.', 'wwww'], { w: frame ? 0xe8fff2 : 0xd8e6f0 }, 7, 6);
  pen.rect(8, 8, 3, 3, 0x6b4414);
  pen.rect(8, 11, 3, 3, frame ? 0xfff0a0 : 0xffd078);
  pen.px(9, 12, 0xffffff);
  pen.outline(ink);
}

export const EXIT_SIZE = { width: 40, height: 28 } as const;

/** Exit: a glowing hollow in the floor, swirling between frames. */
export function drawExit(pen: PixelPen, frame: number): void {
  const cx = EXIT_SIZE.width / 2;
  const cy = EXIT_SIZE.height - 8;
  for (let y = 0; y < EXIT_SIZE.height; y += 1) {
    for (let x = 0; x < EXIT_SIZE.width; x += 1) {
      const nx = (x + 0.5 - cx) / 17;
      const ny = (y + 0.5 - cy) / 7;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const swirl = Math.floor((Math.atan2(ny, nx) * 3 + d * 6 + frame * 1.5) % 3);
      pen.px(x, y, portalRamp[d > 0.75 ? 1 : swirl === 0 ? 4 : swirl === 1 ? 3 : 2]);
    }
  }
  // Motes rising out of it.
  for (let i = 0; i < 5; i += 1) {
    const x = 6 + Math.floor(hash2(i, frame, 3) * 28);
    const y = 2 + Math.floor(hash2(i, frame, 4) * 10);
    pen.px(x, y, portalRamp[i % 2 ? 3 : 4]);
  }
}

export const CAT_SIZE = { width: 32, height: 26 } as const;

export function drawCat(pen: PixelPen, frame: number): void {
  const rows = [
    '...a.....a....',
    '..aca...aca...',
    '..acccccccca..',
    '..accdcccdca..',
    '..acckcccckca.',
    '..acccceccca..',
    '...accccccca..',
    '....accccca...',
    '...accccccca..',
    '..accccccccca.',
    '..acccccbccca.',
    '..accccbbccca.',
    '..aaccbbbbcaa.',
    '...aa.aa.aa...',
  ];
  fromRows(
    pen,
    rows,
    { a: catRamp[0], c: catRamp[2], d: catRamp[3], b: catRamp[1], k: ink, e: 0xd94a3f },
    8,
    10,
  );
  // The tail curls up and down.
  const tail =
    frame % 2 === 0
      ? ['....aa', '...a..', '..a...', '.a....']
      : ['......', '.aaa..', 'a...a.', '......'];
  fromRows(pen, tail, { a: catRamp[1] }, 18, 19);
  pen.rect(11, 18, 8, 1, 0xd94a3f); // red collar, where the bells came from
  pen.px(15, 19, goldRamp[2]);
  pen.outline(ink);
}

export const TILE = 16;

export function drawCrumble(pen: PixelPen, art: WorldArt, frame: number): void {
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      const edge = x === 0 || y === 0 || x === TILE - 1 || y === TILE - 1;
      const tone = y < 3 ? 4 : y > TILE - 4 ? 1 : 2;
      pen.px(x, y, edge ? ink : (art.rock[tone] ?? ink));
    }
  }
  // Cracks widen on the shaking frame.
  const crack = [
    [7, 1],
    [7, 2],
    [6, 3],
    [6, 4],
    [7, 5],
    [8, 6],
    [8, 7],
    [7, 8],
    [6, 9],
    [6, 10],
    [5, 11],
    [9, 7],
    [10, 8],
    [11, 8],
    [12, 9],
  ];
  for (const [x, y] of crack) {
    pen.px(x ?? 0, y ?? 0, ink);
    if (frame) pen.px((x ?? 0) + 1, y ?? 0, art.rock[0] ?? ink);
  }
}

export function drawGate(pen: PixelPen, art: WorldArt): void {
  // Carved bars with a rune band, the same stone as the world.
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      let color = art.rock[3] ?? ink;
      if (x % 8 === 0 || x % 8 === 7) color = ink;
      else if (x % 8 === 1) color = art.rock[4] ?? ink;
      else if (x % 8 === 6) color = art.rock[1] ?? ink;
      if (y % 16 === 7 || y % 16 === 8)
        color = x % 8 === 0 || x % 8 === 7 ? ink : (art.accent[2] ?? ink);
      pen.px(x, y, color);
    }
  }
}

export function drawSpikes(pen: PixelPen, width: number, height: number): void {
  // Bone thorns, like the world 4 concept: cream with a dark side.
  for (let tx = 0; tx < width; tx += 8) {
    for (let y = 0; y < height; y += 1) {
      const half = Math.floor(((y + 1) / height) * 3.5);
      for (let dx = -half; dx <= half; dx += 1) {
        const x = tx + 4 + dx;
        pen.px(x, y, dx < 0 ? 0xf1e2c8 : dx === 0 ? 0xc4b1a3 : 0x8f7e78);
      }
    }
  }
  pen.outline(ink);
}

export const VENT_SIZE = { width: 24, height: 8 } as const;

export function drawVent(pen: PixelPen, art: WorldArt, hot: boolean): void {
  // A grate set in the floor; it glows when about to blow.
  fromRows(
    pen,
    [
      '.aaaaaaaaaaaaaaaaaaaaaa.',
      'abbbbbbbbbbbbbbbbbbbbbbc',
      'abkbkbkbkbkbkbkbkbkbkbbc',
      'abkbkbkbkbkbkbkbkbkbkbbc',
      'acccccccccccccccccccccc.',
    ],
    {
      a: art.rock[4] ?? ink,
      b: art.rock[2] ?? ink,
      c: art.rock[1] ?? ink,
      k: hot ? (art.accent[2] ?? ink) : ink,
    },
    0,
    2,
  );
  pen.outline(ink);
}
