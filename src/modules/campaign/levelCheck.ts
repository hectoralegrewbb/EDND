// Checks a section on the grid the way Elio moves through it: two cells wide,
// three tall, walking, falling with a little air control and short jumps. Used
// by the tests so no layout ships with a squeeze, a dead end or a trap.

const solidChars = new Set(['#', 'c', 'k']);
const BODY_W = 2;
const BODY_H = 3;
const JUMP_UP = 4;
const JUMP_SIDE = 2;

export interface NarrowGap {
  readonly row: number;
  readonly col: number;
  readonly width: number;
}

export interface TraversalReport {
  readonly reachable: boolean;
  /** Places Elio can get to but never leave towards the exit. */
  readonly traps: readonly { row: number; col: number }[];
  /** Gaps in a floor too narrow to fall through cleanly (1 or 2 cells). */
  readonly narrowGaps: readonly NarrowGap[];
}

/** Air runs of 1 or 2 cells between rock in a row, with air above them. */
export function findNarrowGaps(rows: readonly string[]): NarrowGap[] {
  const gaps: NarrowGap[] = [];
  rows.forEach((line, row) => {
    let col = 1;
    while (col < line.length - 1) {
      if (solidChars.has(line[col] ?? '#')) {
        col += 1;
        continue;
      }
      const start = col;
      while (col < line.length - 1 && !solidChars.has(line[col] ?? '#')) col += 1;
      const width = col - start;
      const walled = solidChars.has(line[start - 1] ?? '#') && solidChars.has(line[col] ?? '#');
      const rowHasRock = [...line.slice(1, -1)].some((char) => solidChars.has(char));
      if (walled && rowHasRock && width < 3 && width < line.length - 2)
        gaps.push({ row, col: start, width });
    }
  });
  return gaps;
}

export function checkTraversal(rows: readonly string[]): TraversalReport {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const solid = (c: number, r: number) =>
    c < 0 || c >= width || r >= height || (r >= 0 && solidChars.has(rows[r]?.[c] ?? '#'));
  const free = (c: number, feet: number) => {
    for (let r = feet - BODY_H; r < feet; r += 1)
      for (let d = 0; d < BODY_W; d += 1) if (solid(c + d, r)) return false;
    return true;
  };
  const grounded = (c: number, feet: number) => solid(c, feet) || solid(c + 1, feet);
  const atGoal = (c: number, feet: number) => {
    for (let r = feet - BODY_H; r <= feet; r += 1)
      for (let d = 0; d < BODY_W; d += 1) {
        const char = rows[r]?.[c + d];
        if (char === 'E' || char === 'K') return true;
      }
    return feet >= height - 1;
  };
  const key = (c: number, feet: number) => feet * width + c;
  const next = (c: number, feet: number): [number, number][] => {
    const out: [number, number][] = [];
    if (grounded(c, feet)) {
      for (const d of [-1, 1]) if (free(c + d, feet)) out.push([c + d, feet]);
      for (let up = 1; up <= JUMP_UP; up += 1) {
        if (!free(c, feet - up)) break;
        for (let side = -JUMP_SIDE; side <= JUMP_SIDE; side += 1) {
          let ok = true;
          const step = Math.sign(side);
          for (let s = step; ok && s !== side + step && side !== 0; s += step)
            ok = free(c + s, feet - up);
          if (ok && free(c + side, feet - up)) out.push([c + side, feet - up]);
        }
      }
    } else {
      for (const d of [0, -1, 1]) {
        if (free(c + d, feet) && free(c + d, feet + 1)) out.push([c + d, feet + 1]);
        else if (d === 0 && free(c, feet + 1)) out.push([c, feet + 1]);
      }
    }
    return out;
  };

  let spawnCol = 2;
  let spawnRow = 1;
  rows.forEach((line, r) => {
    const c = line.indexOf('S');
    if (c >= 0) {
      spawnCol = c;
      spawnRow = r;
    }
  });
  const start: [number, number] = [Math.min(spawnCol, width - 3), spawnRow + 1];
  const seen = new Set<number>([key(...start)]);
  const edges = new Map<number, number[]>();
  const queue: [number, number][] = [start];
  const goals: number[] = [];
  while (queue.length) {
    const [c, feet] = queue.shift() as [number, number];
    const k = key(c, feet);
    if (atGoal(c, feet)) {
      goals.push(k);
      continue;
    }
    for (const [nc, nf] of next(c, feet)) {
      const nk = key(nc, nf);
      const back = edges.get(nk) ?? [];
      back.push(k);
      edges.set(nk, back);
      if (seen.has(nk)) continue;
      seen.add(nk);
      queue.push([nc, nf]);
    }
  }
  const canExit = new Set<number>(goals);
  const stack = [...goals];
  while (stack.length) {
    const k = stack.pop() as number;
    for (const from of edges.get(k) ?? []) {
      if (canExit.has(from)) continue;
      canExit.add(from);
      stack.push(from);
    }
  }
  const traps: { row: number; col: number }[] = [];
  for (const k of seen) {
    if (canExit.has(k)) continue;
    traps.push({ row: Math.floor(k / width), col: k % width });
  }
  return { reachable: goals.length > 0, traps, narrowGaps: findNarrowGaps(rows) };
}
