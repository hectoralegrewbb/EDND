import { chunks } from './chunks';
import type { ChunkId } from './chunks';
import { CELL, SECTION_COLUMNS } from './CampaignTypes';
import type {
  ColumnHazardKind,
  TimedLook,
  WallJetKind,
  EnemyKind,
  EnemySpawn,
  FloorHazard,
  Pickup,
  Rect,
  SectionLayout,
  SparkDropper,
  WorldDef,
} from './CampaignTypes';
import type { HazardConfig } from '../hazards';
import { worlds } from './worlds';

/** Deterministic PRNG so a section is always built the same way. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CampaignStep {
  readonly worldIndex: number;
  readonly sectionIndex: number;
  readonly title: string;
}

/** The order of play: prologue, then every section of every world. */
export const campaignSteps: readonly CampaignStep[] = [
  { worldIndex: -1, sectionIndex: 0, title: 'Prólogo · Salto de fe' },
  ...worlds.flatMap((world) =>
    world.sections.map((_, sectionIndex) => ({
      worldIndex: world.index,
      sectionIndex,
      title: `Mundo ${world.index + 1}-${sectionIndex + 1} · ${world.name}`,
    })),
  ),
];

/** Short name of a step ("1-2"), or null for the prologue. */
export function sectionId(step: CampaignStep): string | null {
  return step.worldIndex < 0 ? null : `${step.worldIndex + 1}-${step.sectionIndex + 1}`;
}

const prologueWorld: WorldDef = {
  index: -1,
  name: 'Prólogo',
  blurb: 'Un salto de fe.',
  theme: {
    background: 0x30354d,
    backgroundAlt: 0x454c66,
    solid: 0x554038,
    solidTop: 0x87a653,
    darkness: 0,
  },
  ground: [],
  air: [],
  floorHazard: 'spikes',
  columnHazard: undefined,
  sparks: false,
  crumbles: false,
  fireflies: false,
  boss: undefined,
  sections: [['fall', 'fall', 'fall', 'fall', 'fall']],
  heartContainerSection: undefined,
};

const timedLooks: Record<
  ColumnHazardKind,
  { cells: [number, number]; warningMs: number; activeMs: number; restMs: number }
> = {
  steam: { cells: [1, 4], warningMs: 1600, activeMs: 900, restMs: 1300 },
  gas: { cells: [3, 3], warningMs: 1800, activeMs: 1400, restMs: 1600 },
  flame: { cells: [1, 5], warningMs: 700, activeMs: 700, restMs: 1200 },
};

const flyingKinds = new Set<EnemyKind>(['flyer', 'ethereal', 'wraithBoss', 'dragonBoss']);

export function isFlying(kind: EnemyKind): boolean {
  return flyingKinds.has(kind);
}

export function worldFor(step: CampaignStep): WorldDef {
  return step.worldIndex < 0 ? prologueWorld : (worlds[step.worldIndex] ?? prologueWorld);
}

const wallJets: Record<
  WallJetKind,
  { cells: number; warningMs: number; activeMs: number; restMs: number; gap: number; max: number }
> = {
  // The dragon's breath crosses the whole shaft.
  breath: {
    cells: SECTION_COLUMNS - 2,
    warningMs: 1400,
    activeMs: 900,
    restMs: 3000,
    gap: 11,
    max: 4,
  },
  steamJet: { cells: 6, warningMs: 1000, activeMs: 1200, restMs: 1800, gap: 7, max: 5 },
  flameJet: { cells: 6, warningMs: 1000, activeMs: 1000, restMs: 2200, gap: 8, max: 4 },
};

/**
 * Jets out of a side wall across the shaft. Rows are picked where the shaft is
 * mostly open, so the jet can be waited out above or below; sides alternate.
 */
function addWallJets(
  kind: WallJetKind,
  rows: readonly string[],
  safeRows: number,
  random: () => number,
  nextId: (prefix: string) => string,
  out: (HazardConfig & { look: TimedLook })[],
): void {
  const spec = wallJets[kind];
  let last = safeRows - spec.gap;
  let side = random() < 0.5 ? 0 : 1;
  let placed = 0;
  rows.forEach((line, row) => {
    if (placed >= spec.max) return;
    if (row < safeRows || row > rows.length - 6 || row - last < spec.gap) return;
    if (line[0] !== '#' || line[SECTION_COLUMNS - 1] !== '#') return;
    const next = side === 0 ? 1 : 0;
    // The cells the jet crosses must be open, and so must the row below it.
    const span = next === 0 ? line.slice(1, 1 + spec.cells) : line.slice(-1 - spec.cells, -1);
    if ([...span].some((c) => c === '#' || c === 'c' || c === 'k' || c === 'X')) return;
    const below = rows[row + 1] ?? '';
    const belowSpan =
      next === 0 ? below.slice(1, 1 + spec.cells) : below.slice(-1 - spec.cells, -1);
    if ([...belowSpan].filter((c) => c === '#').length > spec.cells / 2) return;
    last = row;
    side = next;
    placed += 1;
    const width = spec.cells * CELL;
    out.push({
      id: nextId(kind),
      kind: 'timed',
      look: `${kind}${side === 0 ? 'Left' : 'Right'}`,
      x: side === 0 ? CELL : (SECTION_COLUMNS - 1) * CELL - width,
      y: row * CELL + 1,
      width,
      height: CELL - 2,
      damage: 1,
      warningMs: spec.warningMs,
      activeMs: spec.activeMs,
      restMs: spec.restMs + Math.floor(random() * 1200),
    });
  });
}

/** Template rows for a step, before slots are resolved. */
/** Middle chunks per section: each section is several screens long. */
const SECTION_LENGTH = [9, 10, 11] as const;

/**
 * The section's own chunk list, then more chunks from the same world, seeded,
 * until it reaches its length. Rooms that must appear once (heart room) do not
 * repeat, and the same chunk never comes twice in a row.
 */
function lengthenSection(world: WorldDef, step: CampaignStep, base: readonly ChunkId[]): ChunkId[] {
  if (world.index < 0) return [...base];
  const pool = [...new Set(world.sections.flat() as ChunkId[])].filter((id) => id !== 'heartRoom');
  const random = seededRandom((world.index + 5) * 131 + step.sectionIndex * 17);
  const target = SECTION_LENGTH[step.sectionIndex] ?? base.length;
  const ids = [...base];
  for (let guard = 0; ids.length < target && pool.length > 1 && guard < 500; guard += 1) {
    const pick = pool[Math.floor(random() * pool.length)];
    if (!pick || pick === ids[ids.length - 1]) continue;
    // Insert spread through the section so the author's order still frames it.
    const at = 1 + Math.floor(random() * ids.length);
    if (ids[at - 1] === pick || ids[at] === pick) continue;
    ids.splice(at, 0, pick);
  }
  return ids;
}

export function sectionRows(step: CampaignStep): string[] {
  const world = worldFor(step);
  const middle = lengthenSection(
    world,
    step,
    (world.sections[step.sectionIndex] ?? []) as readonly ChunkId[],
  );
  const last = step.sectionIndex === world.sections.length - 1;
  const finalWorld = world.index === worlds.length - 1;
  const ids: ChunkId[] = ['start', ...middle];
  if (last && world.boss) ids.push('bossArena');
  ids.push(last && finalWorld ? 'catRoom' : 'end');
  // Half the middle chunks are mirrored, so the same piece reads new from one section to the next.
  const flip = seededRandom((world.index + 3) * 71 + step.sectionIndex * 29);
  const fixed = new Set<ChunkId>(['start', 'end', 'catRoom', 'bossArena']);
  return spaceOut(
    ids.flatMap((id) => {
      const rows = [...chunks[id]];
      return !fixed.has(id) && flip() < 0.5 ? rows.map((row) => [...row].reverse().join('')) : rows;
    }),
  );
}

/** Air rows Elio needs above any floor to jump; a ledge closer than this is a bug. */
export const MIN_HEADROOM_ROWS = 6;

const blocks = (char: string | undefined) =>
  char === '#' || char === 'c' || char === 'k' || char === 'X';

/**
 * Chunks stacked one on another can leave a floor right under a ledge, with no
 * room to jump or to walk under it. Wherever a floor has rock fewer than
 * MIN_HEADROOM_ROWS above it, empty rows are added just under that rock, so the
 * floor and everything standing on it move down together.
 */
export function spaceOut(input: readonly string[]): string[] {
  const rows = [...input];
  const empty = '#' + '.'.repeat(SECTION_COLUMNS - 2) + '#';
  for (let guard = 0; guard < 400; guard += 1) {
    let fix: { at: number; count: number } | undefined;
    for (let r = 1; r < rows.length && !fix; r += 1) {
      const line = rows[r] ?? '';
      for (let c = 1; c < SECTION_COLUMNS - 1; c += 1) {
        if (!blocks(line[c]) || blocks(rows[r - 1]?.[c])) continue;
        let air = 0;
        while (r - 1 - air >= 0 && !blocks(rows[r - 1 - air]?.[c])) air += 1;
        if (r - 1 - air < 0 || air >= MIN_HEADROOM_ROWS) continue;
        fix = { at: r - air, count: MIN_HEADROOM_ROWS - air };
        break;
      }
    }
    if (!fix) break;
    rows.splice(fix.at, 0, ...Array.from({ length: fix.count }, () => empty));
  }
  return rows;
}

function mergeRuns(cells: readonly (readonly boolean[])[]): Rect[] {
  const runs: { x: number; w: number; y: number; h: number }[] = [];
  cells.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x += 1;
        continue;
      }
      const start = x;
      while (row[x]) x += 1;
      const above = runs.find(
        (run) => run.x === start && run.w === x - start && run.y + run.h === y,
      );
      if (above) above.h += 1;
      else runs.push({ x: start, w: x - start, y, h: 1 });
    }
  });
  return runs.map((run) => ({
    x: run.x * CELL,
    y: run.y * CELL,
    width: run.w * CELL,
    height: run.h * CELL,
  }));
}

function walkSpan(rows: readonly string[], row: number, col: number): [number, number] {
  const free = (c: number) => {
    const char = rows[row]?.[c];
    return char !== undefined && char !== '#' && char !== 'c' && char !== 'k' && char !== 'X';
  };
  const floor = (c: number) => {
    const below = rows[row + 1]?.[c];
    return below === '#' || below === 'k' || below === 'X' || below === 'c';
  };
  let left = col;
  let right = col;
  while (free(left - 1) && floor(left - 1)) left -= 1;
  while (free(right + 1) && floor(right + 1)) right += 1;
  return [left * CELL, (right + 1) * CELL];
}

/** Builds the playable layout for a campaign step. Same input, same section. */
export function buildSection(step: CampaignStep, collected: ReadonlySet<string> = new Set()) {
  const world = worldFor(step);
  const rows = sectionRows(step);
  const random = seededRandom((world.index + 2) * 97 + step.sectionIndex * 13);
  const id = `${world.index + 1}-${step.sectionIndex + 1}`;
  const density = [0.5, 0.65, 0.8][step.sectionIndex] ?? 0.65;
  const ground = world.ground.slice(0, Math.min(world.ground.length, step.sectionIndex + 2));
  const solidCells: boolean[][] = [];
  const crumbles: (Rect & { id: string })[] = [];
  const gateCells: boolean[][] = [];
  const enemies: EnemySpawn[] = [];
  const floorHazards: FloorHazard[] = [];
  const timedHazards: (HazardConfig & { look: TimedLook })[] = [];
  const sparks: SparkDropper[] = [];
  const pickups: Pickup[] = [];
  const exitCells: Rect[] = [];
  let spawn = { x: SECTION_COLUMNS * CELL * 0.25, y: CELL * 2 };
  let cat: Rect | undefined;
  let count = 0;
  const nextId = (prefix: string) => `${prefix}-${id}-${(count += 1)}`;
  const pick = <T>(list: readonly T[]): T | undefined =>
    list.length ? list[Math.floor(random() * list.length)] : undefined;

  const bellSpots: [number, number][] = [];
  rows.forEach((line, row) => {
    for (let col = 0; col < line.length; col += 1)
      if (line[col] === 'g') bellSpots.push([row, col]);
  });
  const bellSpot = bellSpots[Math.floor(random() * bellSpots.length)];
  // Keep the first landing below the start ledge free of enemies.
  const safeRows = chunks.start.length + 6;
  rows.forEach((line, row) => {
    const solids: boolean[] = [];
    const gates: boolean[] = [];
    for (let col = 0; col < SECTION_COLUMNS; col += 1) {
      const char = line[col] ?? '#';
      const x = col * CELL;
      const y = row * CELL;
      const floorY = (row + 1) * CELL;
      const crumble = char === 'k' && world.crumbles;
      solids.push(char === '#' || char === 'c' || (char === 'k' && !world.crumbles));
      gates.push(char === 'X');
      if (crumble) crumbles.push({ id: nextId('crumble'), x, y, width: CELL, height: CELL });
      if (char === 'S') spawn = { x: x + CELL / 2, y: y + CELL / 2 };
      if (char === 'E') exitCells.push({ x, y, width: CELL, height: CELL });
      if (char === 'K') cat = { x: x - 2, y: floorY - 10, width: 12, height: 10 };
      const roll = random();
      if (char === 'm' && row >= safeRows && roll < density) {
        const kind = pick(ground);
        if (kind) {
          const [minX, maxX] = walkSpan(rows, row, col);
          enemies.push({ id: nextId(kind), kind, x: x + CELL / 2, y: floorY, minX, maxX });
        }
      }
      if (char === 'f' && row >= safeRows && roll < density * 0.8) {
        const kind = pick(world.air);
        if (kind) {
          enemies.push({
            id: nextId(kind),
            kind,
            x: x + CELL / 2,
            y: floorY,
            minX: CELL,
            maxX: (SECTION_COLUMNS - 1) * CELL,
          });
        }
      }
      if (char === 'B' && world.boss) {
        const [minX, maxX] = walkSpan(rows, row, col);
        enemies.push({
          id: nextId(world.boss),
          kind: world.boss,
          x: x + CELL / 2,
          y: floorY,
          minX,
          maxX,
        });
      }
      if (char === 'z') {
        const kind = world.floorHazard;
        const lava = kind !== 'spikes';
        floorHazards.push({
          id: nextId(kind),
          kind,
          x,
          y: floorY - (lava ? 6 : 5),
          width: CELL,
          height: lava ? 6 : 5,
          damage: kind === 'blueLava' ? 2 : 1,
          bounce: lava,
        });
      }
      if (char === 'v' && world.columnHazard) {
        const look = timedLooks[world.columnHazard];
        const [cellsWide, cellsTall] = look.cells;
        const width = cellsWide === 1 ? CELL - 2 : cellsWide * CELL;
        timedHazards.push({
          id: nextId(world.columnHazard),
          kind: 'timed',
          look: world.columnHazard,
          x: x + CELL / 2 - width / 2,
          y: floorY - cellsTall * CELL,
          width,
          height: cellsTall * CELL,
          damage: 1,
          warningMs: look.warningMs,
          activeMs: look.activeMs,
          restMs: look.restMs,
        });
      }
      if (char === 'c' && world.sparks) {
        sparks.push({
          id: nextId('spark'),
          x: x + CELL / 2,
          y: floorY,
          periodMs: 1700,
          offsetMs: Math.floor(random() * 1700),
        });
      }
      if (char === 'p' && random() < 0.5) {
        pickups.push({ id: nextId('heart'), kind: 'heart', x, y, width: CELL, height: CELL });
      }
      if (char === 'H' && world.heartContainerSection === step.sectionIndex) {
        const containerId = `container-${id}`;
        if (!collected.has(containerId)) {
          pickups.push({
            id: containerId,
            kind: 'heartContainer',
            x,
            y,
            width: CELL,
            height: CELL,
          });
        }
      }
      if (char === 'g' && bellSpot && bellSpot[0] === row && bellSpot[1] === col) {
        const bellId = `bell-${id}`;
        if (!collected.has(bellId)) {
          pickups.push({ id: bellId, kind: 'bell', x, y, width: CELL, height: CELL });
        }
      }
      if (char === 'F' && world.fireflies) {
        pickups.push({ id: nextId('firefly'), kind: 'firefly', x, y, width: CELL, height: CELL });
      }
    }
    solidCells.push(solids);
    gateCells.push(gates);
  });

  if (world.wallJet) addWallJets(world.wallJet, rows, safeRows, random, nextId, timedHazards);

  const exit = exitCells.length
    ? {
        x: Math.min(...exitCells.map((c) => c.x)),
        y: Math.min(...exitCells.map((c) => c.y)),
        width:
          Math.max(...exitCells.map((c) => c.x + c.width)) - Math.min(...exitCells.map((c) => c.x)),
        height: CELL,
      }
    : undefined;

  const layout: SectionLayout = {
    id,
    worldIndex: world.index,
    sectionIndex: step.sectionIndex,
    width: SECTION_COLUMNS * CELL,
    height: rows.length * CELL,
    rows,
    solids: mergeRuns(solidCells),
    crumbles,
    gates: mergeRuns(gateCells),
    spawn,
    exit,
    cat,
    enemies,
    floorHazards,
    timedHazards,
    sparks,
    pickups,
  };
  return layout;
}
