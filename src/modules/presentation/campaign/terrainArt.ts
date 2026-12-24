import { bandAt, bayer, hash2, valueNoise } from '../art/pixelPen';
import type { PixelPen } from '../art/pixelPen';
import { ink } from './worldArt';
import type { WorldArt } from './worldArt';

// Paints one whole section (back wall + rock) into a pen, two art pixels per
// world unit, which is Elio's density. Baked once when a section starts.

export const ART_PER_UNIT = 2;

type Grid = { readonly width: number; readonly height: number; readonly solid: Uint8Array };

function at(ramp: readonly number[], index: number): number {
  return ramp[Math.max(0, Math.min(ramp.length - 1, index))] ?? ink;
}

function buildGrid(rows: readonly string[], cell: number): Grid {
  const width = (rows[0]?.length ?? 0) * cell;
  const height = rows.length * cell;
  const solid = new Uint8Array(width * height);
  rows.forEach((line, row) => {
    for (let col = 0; col < line.length; col += 1) {
      const char = line[col];
      if (char !== '#' && char !== 'c') continue;
      for (let y = row * cell; y < (row + 1) * cell; y += 1) {
        solid.fill(1, y * width + col * cell, y * width + (col + 1) * cell);
      }
    }
  });
  return { width, height, solid };
}

function isSolid(grid: Grid, x: number, y: number): boolean {
  // Outside the shaft counts as rock so the side walls get no outline there.
  if (x < 0 || x >= grid.width || y >= grid.height) return true;
  if (y < 0) return false;
  return grid.solid[y * grid.width + x] === 1;
}

/** Back wall: soft bands plus one motif per world, always darker than the rock. */
function paintBack(pen: PixelPen, art: WorldArt, seed: number): void {
  const { width, height } = pen;
  const far = art.back.slice(0, 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const v =
        valueNoise(x / 46, y / 70, seed) * 0.75 + valueNoise(x / 12, y / 18, seed + 1) * 0.2;
      pen.px(x, y, bandAt(far, v, x, y));
    }
  }
  const style = art.backStyle;
  if (style === 'roots' || style === 'blueCave' || style === 'lavafall') {
    // Vertical trunks (roots), or falls of lava and blue fire.
    const count = style === 'roots' ? 5 : 3;
    for (let i = 0; i < count; i += 1) {
      const baseX = Math.floor(hash2(i, 3, seed) * width);
      const thick = style === 'roots' ? 5 + Math.floor(hash2(i, 4, seed) * 6) : 6;
      for (let y = 0; y < height; y += 1) {
        const sway = Math.round(Math.sin(y / 37 + i * 1.7) * 7 + valueNoise(i, y / 30, seed) * 6);
        for (let dx = 0; dx < thick; dx += 1) {
          const x = baseX + sway + dx;
          if (style === 'roots') pen.px(x, y, dx === 0 ? (art.back[3] ?? ink) : at(art.back, 0));
          else {
            const flow = Math.floor((y + dx * 3 - i * 11) / 6) % 3;
            pen.px(x, y, at(art.accent, flow === 0 ? 1 : 0));
          }
        }
      }
    }
  }
  if (style === 'shaft') {
    // A slanted shaft of light from the top, made of two flat bands.
    const start = Math.floor(width * 0.2);
    for (let y = 0; y < Math.min(height, 420); y += 1) {
      const cx = start + Math.floor(y * 0.35);
      const half = 10 + Math.floor(y / 30);
      for (let dx = -half; dx <= half; dx += 1) {
        const inner = Math.abs(dx) < half * 0.45;
        if (y > 300 && hash2(cx + dx, y, seed) > (420 - y) / 120) continue;
        pen.px(cx + dx, y, at(art.back, inner ? 4 : 3));
      }
    }
  }
  if (style === 'stalactites' || style === 'blueCave' || style === 'shaft') {
    for (let i = 0; i < Math.ceil(height / 90); i += 1) {
      const x0 = Math.floor(hash2(i, 9, seed) * width);
      const y0 = i * 90 + Math.floor(hash2(i, 10, seed) * 40);
      const len = 14 + Math.floor(hash2(i, 11, seed) * 26);
      for (let dy = 0; dy < len; dy += 1) {
        const half = Math.max(0, Math.round(((len - dy) / len) * 5));
        for (let dx = -half; dx <= half; dx += 1)
          pen.px(x0 + dx, y0 + dy, at(art.back, dx < 0 ? 0 : 1));
      }
    }
  }
  if (style === 'chimneys' || style === 'ruins') {
    // Far silhouettes: chimneys with a puff, or broken columns and arches.
    for (let i = 0; i < Math.ceil(height / 160); i += 1) {
      const x0 = 20 + Math.floor(hash2(i, 12, seed) * (width - 60));
      const y0 = i * 160 + 30;
      const w = style === 'chimneys' ? 16 : 12;
      const h = 70 + Math.floor(hash2(i, 13, seed) * 50);
      for (let y = y0; y < y0 + h; y += 1) {
        for (let x = x0; x < x0 + w; x += 1) {
          const seam = style === 'ruins' && (y - y0) % 10 === 0;
          pen.px(x, y, at(art.back, x === x0 || seam ? 3 : 2));
        }
      }
      if (style === 'chimneys') {
        for (let p = 0; p < 4; p += 1) {
          const py = y0 - 6 - p * 7;
          const px = x0 + w / 2 + p * 4;
          for (let dy = -3; dy <= 3; dy += 1)
            for (let dx = -5; dx <= 5; dx += 1)
              if (dx * dx * 0.36 + dy * dy <= 9) pen.px(px + dx, py + dy, at(art.back, 4));
        }
      } else {
        // An arch to the next column.
        for (let dx = 0; dx < 34; dx += 1) {
          const lift = Math.round(Math.sqrt(Math.max(0, 289 - (dx - 17) ** 2)));
          for (let t = 0; t < 4; t += 1) pen.px(x0 + w + dx, y0 + 20 - lift + t, at(art.back, 3));
        }
      }
    }
  }
}

/** Rock body, outline, light from above, and each world's growth on the tops. */
function paintRock(pen: PixelPen, grid: Grid, art: WorldArt, seed: number): void {
  const { width, height } = grid;
  const deco = new Uint8Array(width * height);
  const mark = (x: number, y: number, color: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    pen.px(x, y, color);
    deco[y * width + x] = 1;
  };
  const brick = art.topStyle === 'brick';
  const CELL_PX = 16;
  const cols = Math.ceil(width / CELL_PX);
  const rowsN = Math.ceil(height / CELL_PX);
  const cellSolid = (cx: number, cy: number) => isSolid(grid, cx * CELL_PX + 1, cy * CELL_PX + 1);
  // Stone blocks one cell tall and one to three cells wide, so every ledge and
  // wall reads as stacked stones with their own bevel instead of a flat band.
  const blockStart = new Int16Array(cols * rowsN);
  const blockEnd = new Int16Array(cols * rowsN);
  for (let cy = 0; cy < rowsN; cy += 1) {
    let cx = 0;
    while (cx < cols) {
      if (!cellSolid(cx, cy)) {
        cx += 1;
        continue;
      }
      const first = cx;
      let length = 1 + Math.floor(hash2(cx, cy, seed + 31) * 3);
      if (cx === 0 || cx === cols - 1) length = 1;
      let last = cx;
      while (
        last + 1 < cols &&
        last + 1 - first < length &&
        cellSolid(last + 1, cy) &&
        last + 1 !== cols - 1
      )
        last += 1;
      for (let i = first; i <= last; i += 1) {
        blockStart[cy * cols + i] = first;
        blockEnd[cy * cols + i] = last + 1;
      }
      cx = last + 1;
    }
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isSolid(grid, x, y)) continue;
      const airUp = !isSolid(grid, x, y - 1);
      const airDown = !isSolid(grid, x, y + 1);
      const airLeft = !isSolid(grid, x - 1, y);
      const airRight = !isSolid(grid, x + 1, y);
      // Outer corners are cut so ledges read as chunky stone.
      if ((airUp || airDown) && (airLeft || airRight)) continue;
      if (airUp || airDown || airLeft || airRight) {
        pen.px(x, y, ink);
        continue;
      }
      const cx = Math.floor(x / CELL_PX);
      const cy = Math.floor(y / CELL_PX);
      const ly = y - cy * CELL_PX;
      const start = (blockStart[cy * cols + cx] ?? cx) * CELL_PX;
      const end = (blockEnd[cy * cols + cx] ?? cx + 1) * CELL_PX;
      const bx = x - start;
      const bw = end - start;
      const lid = !cellSolid(cx, cy - 1);
      const base = !cellSolid(cx, cy + 1);
      const v = valueNoise(x / 9, y / 7, seed) * 0.6 + valueNoise(x / 3, y / 3, seed + 2) * 0.4;
      let color = bandAt(art.rock.slice(1, 4), v, x, y);
      if (brick) {
        const shift = cy % 2 === 0 ? 0 : 8;
        const mortar = ly === 0 || ly === 8 || (x + shift + (ly >= 8 ? 8 : 0)) % 16 === 0;
        if (mortar && !lid) color = at(art.rock, 1);
      }
      // The top of a ledge is a lit lid seen from above, with a dark lip under it.
      if (lid && ly <= 5) {
        color =
          ly <= 1
            ? at(art.rock, 4)
            : ly <= 3
              ? at(art.rock, 3)
              : ly === 4
                ? at(art.rock, 2)
                : at(art.rock, 0);
        if (ly <= 1 && bayer(x, y) < 0.25) color = at(art.rock, 3);
      } else if (base && ly >= 13) {
        color = ly === 13 ? at(art.rock, 1) : at(art.rock, 0);
      } else if (
        bx === 0 &&
        start > 0 &&
        cellSolid(cx - (cx * CELL_PX === start ? 1 : 0), cy) &&
        x > 0
      ) {
        // Seam between two stones: a dark joint, lit on the right stone's edge.
        color = at(art.rock, 0);
      } else if (bx === 1) {
        color = at(art.rock, 3);
      } else if (bx === bw - 1) {
        color = at(art.rock, 1);
      } else if (!lid && ly === 0) {
        color = at(art.rock, 0);
      } else if (!lid && ly === 1) {
        color = at(art.rock, 3);
      } else if (ly === 15 && !base) {
        color = at(art.rock, 1);
      }
      pen.px(x, y, color);
    }
  }
  // Cracks and pebbles inside big rock so walls do not read as flat colour.
  if (!brick) {
    for (let i = 0; i < (width * height) / 900; i += 1) {
      const x = Math.floor(hash2(i, 20, seed) * width);
      const y = Math.floor(hash2(i, 21, seed) * height);
      if (!isSolid(grid, x, y) || !isSolid(grid, x + 6, y + 4) || !isSolid(grid, x, y - 4))
        continue;
      if (art.topStyle === 'ember') {
        for (let t = 0; t < 7; t += 1)
          pen.px(x + (t % 3 === 2 ? 1 : 0), y + t, at(art.top, t < 2 ? 1 : 0));
      } else {
        pen.px(x, y, at(art.rock, 0));
        pen.px(x + 1, y, at(art.rock, 0));
        pen.px(x, y - 1, at(art.rock, 4));
      }
    }
  }
  // Growth on every top surface and drips under every ceiling.
  for (let x = 0; x < width; x += 1) {
    for (let y = 1; y < height; y += 1) {
      const top = isSolid(grid, x, y) && !isSolid(grid, x, y - 1);
      const bottom = isSolid(grid, x, y) && !isSolid(grid, x, y + 1) && y + 1 < height;
      const r = hash2(x, y, seed + 5);
      if (top) paintTop(art, x, y, r, mark, seed);
      if (bottom) paintUnder(art, x, y, r, mark);
    }
  }
  // Ink around growth so it reads like the concept art.
  const edges: number[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!deco[y * width + x]) continue;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        if (!deco[ny * width + nx] && !isSolid(grid, nx, ny)) edges.push(nx, ny);
      }
    }
  }
  for (let i = 0; i < edges.length; i += 2) pen.px(edges[i] ?? 0, edges[i + 1] ?? 0, ink);
}

/** World 2: honeycomb on the back wall, like the concept art. */
/** Steps from (x, y) until air in a direction, up to max (max+1 when none). */

/**
 * Under each ledge, a rounded belly of rock hangs a few pixels into the air:
 * ledges read as chunky floating stone instead of flat strips.
 */
function paintBellies(pen: PixelPen, grid: Grid, art: WorldArt, seed: number): void {
  const { width, height } = grid;
  for (let y = 1; y < height - 1; y += 1) {
    let x = 0;
    while (x < width) {
      const under = isSolid(grid, x, y) && !isSolid(grid, x, y + 1);
      if (!under) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < width && isSolid(grid, x, y) && !isSolid(grid, x, y + 1)) x += 1;
      const run = x - start;
      if (run < 8) continue;
      // Only bellies that do not touch the walls (free-standing ledges).
      const free = !isSolid(grid, start - 1, y) && !isSolid(grid, x, y);
      const depthMax = Math.min(6, Math.floor(run / 5));
      for (let i = 0; i < run; i += 1) {
        const t = (i + 0.5) / run;
        const edgeFade = free ? Math.sin(Math.PI * t) ** 0.6 : Math.min(1, t * 3, (1 - t) * 3);
        const lump = Math.round(valueNoise((start + i) / 5, y, seed + 8) * 2);
        const d = Math.max(0, Math.round(depthMax * edgeFade) - lump);
        for (let k = 1; k <= d; k += 1) {
          if (isSolid(grid, start + i, y + k)) break;
          // Drips and moss stay on top of the belly.
          if (k < d && pen.filled(start + i, y + k) && pen.color(start + i, y + k) !== ink)
            continue;
          const shade = k <= 2 ? 1 : k <= 5 ? 0 : 0;
          pen.px(start + i, y + k, k === d ? ink : at(art.rock, shade));
        }
      }
    }
  }
}

/**
 * Shade cast onto the back wall under ledges and right of walls, as a dither of
 * opaque dark pixels (light comes from the top left).
 */
function paintShadows(pen: PixelPen, grid: Grid, art: WorldArt): void {
  const shade = at(art.back, 0);
  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      if (isSolid(grid, x, y) || pen.filled(x, y)) continue;
      let depth = 0;
      for (let d = 1; d <= 10; d += 1) {
        if (isSolid(grid, x - Math.floor(d / 3), y - d)) {
          depth = d;
          break;
        }
      }
      let level = depth === 0 ? 0 : depth <= 4 ? 0.5 : depth <= 10 ? 0.25 : 0;
      if (isSolid(grid, x - 1, y) || isSolid(grid, x - 2, y)) level = Math.max(level, 0.5);
      else if (isSolid(grid, x - 3, y) || isSolid(grid, x - 4, y)) level = Math.max(level, 0.25);
      if (level > 0 && bayer(x, y) < level) pen.px(x, y, shade);
    }
  }
}

function paintHoneycomb(pen: PixelPen, grid: Grid, art: WorldArt, seed: number): void {
  for (let i = 0; i < grid.height / 200; i += 1) {
    const cx = Math.floor(hash2(i, 30, seed) * grid.width);
    const cy = Math.floor(hash2(i, 31, seed) * grid.height);
    const r = 9 + Math.floor(hash2(i, 32, seed) * 5);
    for (let y = cy - r; y <= cy + r; y += 1) {
      for (let x = cx - r; x <= cx + r; x += 1) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
        const row = Math.floor((y - cy + 40) / 5);
        const col = Math.floor((x - cx + 40 + (row % 2) * 3) / 6);
        const lx = (x - cx + 40 + (row % 2) * 3) % 6;
        const ly = (y - cy + 40) % 5;
        const wallPx = lx === 0 || ly === 0;
        const filled = hash2(col, row, seed + 9) > 0.35;
        // On the back wall, so one step darker than the fungus on the ledges.
        pen.px(x, y, wallPx ? at(art.top, 0) : filled ? at(art.top, ly === 1 ? 2 : 1) : ink);
      }
    }
  }
}

type Mark = (x: number, y: number, color: number) => void;

function paintTop(art: WorldArt, x: number, y: number, r: number, mark: Mark, seed: number): void {
  const t = art.top;
  switch (art.topStyle) {
    case 'moss':
    case 'glowMoss':
    case 'lichen': {
      // Cap over the lip, blades above, drips into the rock face.
      mark(x, y, at(t, 2));
      mark(x, y + 1, at(t, 1));
      if (hash2(x >> 1, y, seed) > 0.35) mark(x, y + 2, at(t, 1));
      mark(x, y - 1, at(t, 3));
      if (r > 0.72) mark(x, y - 2, at(t, r > 0.93 ? 4 : 3));
      if (r > 0.9 && art.topStyle === 'moss') mark(x, y - 3, at(t, 4));
      if (art.topStyle === 'glowMoss' && r > 0.985) {
        // A small glowing mushroom.
        for (let s = 1; s < 5; s += 1) mark(x, y - s, at(t, 2));
        for (let dx = -2; dx <= 2; dx += 1) mark(x + dx, y - 5, at(t, Math.abs(dx) < 2 ? 4 : 3));
        for (let dx = -1; dx <= 1; dx += 1) mark(x + dx, y - 6, at(t, 3));
      }
      if (art.topStyle === 'moss' && r > 0.99) {
        // A little white flower.
        mark(x, y - 2, at(t, 3));
        mark(x, y - 3, 0xf1e2c8);
        mark(x - 1, y - 4, 0xf1e2c8);
        mark(x + 1, y - 4, 0xf1e2c8);
        mark(x, y - 4, 0xffd27a);
      }
      return;
    }
    case 'fungus': {
      mark(x, y, at(t, 2));
      mark(x, y - 1, at(t, r > 0.5 ? 3 : 2));
      if (r > 0.975) {
        // Honey eggs in a small heap.
        for (const [dx, dy] of [
          [0, -2],
          [2, -2],
          [1, -4],
          [-2, -2],
        ] as const) {
          mark(x + dx, y + dy, at(t, 3));
          mark(x + dx + 1, y + dy, at(t, 3));
          mark(x + dx, y + dy - 1, at(t, 4));
        }
      }
      return;
    }
    case 'ember': {
      mark(x, y, at(t, r > 0.6 ? 2 : 1));
      if (r > 0.96) mark(x, y - 1, at(t, 3));
      return;
    }
    case 'brick': {
      mark(x, y - 1, at(t, x % 16 < 2 ? 2 : 4));
      mark(x, y, at(t, 3));
      return;
    }
    case 'blueFire': {
      mark(x, y, at(t, 1));
      if (r > 0.94) {
        const tall = 3 + (Math.floor(r * 100) % 5);
        for (let s = 1; s <= tall; s += 1) mark(x, y - s, at(t, s > tall - 2 ? 4 : 2));
      }
      return;
    }
  }
}

function paintUnder(art: WorldArt, x: number, y: number, r: number, mark: Mark): void {
  if (r > 0.6 && r < 0.72) {
    // Lumps of rock hanging under every ledge.
    mark(x, y + 1, at(art.rock, 1));
    if (r > 0.66) mark(x, y + 2, at(art.rock, 0));
  }
  if (art.topStyle === 'moss' || art.topStyle === 'glowMoss' || art.topStyle === 'lichen') {
    if (r > 0.86) {
      const len = 2 + (Math.floor(r * 37) % 6);
      for (let s = 1; s <= len; s += 1) mark(x, y + s, at(art.top, s === len ? 3 : 1));
    }
    return;
  }
  if (art.topStyle === 'fungus' && r > 0.9) {
    const len = 3 + (Math.floor(r * 53) % 8);
    for (let s = 1; s <= len; s += 1) mark(x, y + s, at(art.top, 1));
    return;
  }
  if (r > 0.88) {
    // Small stalactites of the rock itself.
    const len = 2 + (Math.floor(r * 31) % 4);
    for (let s = 1; s <= len; s += 1) mark(x, y + s, at(art.rock, s === 1 ? 2 : 1));
  }
}

/** Far layer: the back wall with its motif, honeycomb in world 2. */
export function paintFarLayer(pen: PixelPen, art: WorldArt, seed: number): void {
  paintBack(pen, art, seed);
  // Darker toward the side walls, like light that only reaches the middle.
  const dark = at(art.back, 0);
  for (let y = 0; y < pen.height; y += 1) {
    for (let x = 0; x < pen.width; x += 1) {
      const edge = Math.min(x, pen.width - 1 - x);
      const level = edge < 24 ? 0.75 : edge < 48 ? 0.5 : edge < 72 ? 0.25 : 0;
      if (level > 0 && bayer(x, y) < level) pen.px(x, y, dark);
    }
  }
  if (art.topStyle === 'fungus') {
    paintHoneycomb(
      pen,
      { width: pen.width, height: pen.height, solid: new Uint8Array(0) },
      art,
      seed,
    );
  }
}

/** Near layer: rock with its growth over transparent air, plus cast shade. */
export function paintTerrainLayer(
  pen: PixelPen,
  rows: readonly string[],
  cellUnits: number,
  art: WorldArt,
  seed: number,
): void {
  const grid = buildGrid(rows, cellUnits * ART_PER_UNIT);
  paintRock(pen, grid, art, seed);
  paintBellies(pen, grid, art, seed);
  paintShadows(pen, grid, art);
}
