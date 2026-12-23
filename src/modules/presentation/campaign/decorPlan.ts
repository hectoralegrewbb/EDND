import { hash2 } from '../art/pixelPen';
import type { DecorKind, DecorPlace } from './decorArt';

export interface DecorSpot {
  readonly kind: DecorKind;
  /** Texture pixels: bottom-centre for ground, top-centre for hanging, centre for wall. */
  readonly x: number;
  readonly y: number;
  readonly phase: number;
}

const solid = (char: string | undefined) => char === '#';
const air = (char: string | undefined) => char === '.';

function pick(kinds: readonly DecorKind[], place: DecorPlace, roll: number): DecorKind | undefined {
  const pool = kinds.filter((kind) => kind.place === place);
  const total = pool.reduce((sum, kind) => sum + kind.weight, 0);
  let left = roll * total;
  for (const kind of pool) {
    left -= kind.weight;
    if (left <= 0) return kind;
  }
  return pool[pool.length - 1];
}

/**
 * Where decorations go: on bare rock tops, under ledges with room below and on
 * open back wall. Only plain rock counts, so nothing grows on crumbling blocks,
 * gates, hazards or spawn marks, and the inner side walls stay clean.
 */
export function planDecor(
  rows: readonly string[],
  kinds: readonly DecorKind[],
  cellPx: number,
  seed: number,
): DecorSpot[] {
  const spots: DecorSpot[] = [];
  const width = rows[0]?.length ?? 0;
  for (let r = 1; r < rows.length; r += 1) {
    const line = rows[r] ?? '';
    const above = rows[r - 1] ?? '';
    const below = rows[r + 1] ?? '';
    const below2 = rows[r + 2] ?? '';
    for (let c = 1; c < width - 1; c += 1) {
      const roll = hash2(c, r, seed);
      const jitter =
        Math.floor(hash2(r, c, seed + 9) * (cellPx - 8)) - Math.floor((cellPx - 8) / 2);
      const phase = Math.floor(hash2(c, r, seed + 4) * 997);
      if (solid(line[c]) && air(above[c]) && roll < 0.58) {
        const kind = pick(kinds, 'ground', hash2(c, r, seed + 1));
        if (kind)
          spots.push({ kind, x: c * cellPx + cellPx / 2 + jitter, y: r * cellPx + 1, phase });
      }
      if (
        solid(line[c]) &&
        air(below[c]) &&
        air(below2[c]) &&
        c > 1 &&
        c < width - 2 &&
        roll > 0.66
      ) {
        const kind = pick(kinds, 'hang', hash2(c, r, seed + 2));
        if (kind)
          spots.push({ kind, x: c * cellPx + cellPx / 2 + jitter, y: (r + 1) * cellPx - 1, phase });
      }
      if (air(line[c]) && air(above[c]) && air(below[c]) && roll > 0.965) {
        const kind = pick(kinds, 'wall', hash2(c, r, seed + 3));
        if (kind)
          spots.push({ kind, x: c * cellPx + cellPx / 2, y: r * cellPx + cellPx / 2, phase });
      }
    }
  }
  return spots;
}
