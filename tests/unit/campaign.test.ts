import { describe, expect, it } from 'vitest';
import {
  buildSection,
  CampaignSim,
  campaignSteps,
  CELL,
  parseProgress,
  recordClear,
  MIN_HEADROOM_ROWS,
  sectionId,
  parseSettings,
  worlds,
} from '../../src/modules/campaign';
import type { SectionLayout } from '../../src/modules/campaign';
import { chunks } from '../../src/modules/campaign/chunks';
import { createEnemy, stepEnemy, stompEnemy } from '../../src/modules/campaign/enemies';

const layouts = campaignSteps.map((step) => buildSection(step));

/**
 * Coarse reachability on the 8 px grid with a 2×3-cell player box: falling,
 * walking and jumps of up to 4 cells. Crumbles count as floor; gates as open
 * (the boss falls first).
 */
function reachesExit(layout: SectionLayout): boolean {
  const { rows } = layout;
  const blocked = (row: number, col: number) => {
    const char = rows[row]?.[col];
    return char === undefined || char === '#' || char === 'c';
  };
  const floorAt = (row: number, col: number) => {
    const char = rows[row]?.[col];
    return char === '#' || char === 'c' || char === 'k';
  };
  const fits = (row: number, col: number) => {
    for (let r = row; r < row + 3; r += 1)
      for (let c = col; c < col + 2; c += 1) if (blocked(r, c)) return false;
    return true;
  };
  const target = layout.exit ?? layout.cat;
  if (!target) return false;
  const goalRow = Math.floor(target.y / CELL);
  const startRow = Math.floor(layout.spawn.y / CELL) - 1;
  const startCol = Math.floor(layout.spawn.x / CELL) - 1;
  const seen = new Set<string>();
  const queue: [number, number][] = [[startRow, startCol]];
  while (queue.length) {
    const [row, col] = queue.shift() ?? [0, 0];
    const key = `${row},${col}`;
    if (seen.has(key) || !fits(row, col)) continue;
    seen.add(key);
    if (row + 2 >= goalRow - 1) return true;
    const grounded = floorAt(row + 3, col) || floorAt(row + 3, col + 1);
    queue.push([row + 1, col], [row, col - 1], [row, col + 1]);
    if (grounded) for (let up = 1; up <= 4; up += 1) queue.push([row - up, col]);
  }
  return false;
}

describe('campaign sections', () => {
  it('runs prologue, 21 sections and the reunion', () => {
    expect(worlds).toHaveLength(7);
    expect(campaignSteps).toHaveLength(22);
    expect(layouts.at(-1)?.cat).toBeDefined();
    expect(layouts.filter((layout) => layout.cat)).toHaveLength(1);
  });

  it('keeps every chunk 20 cells wide', () => {
    for (const rows of Object.values(chunks)) for (const row of rows) expect(row).toHaveLength(20);
  });

  for (const [index, layout] of layouts.entries()) {
    it(`section ${index} (${layout.id}) can be descended to its end`, () => {
      expect(reachesExit(layout)).toBe(true);
    });
  }

  it('stands ground enemies and floor hazards on rock', () => {
    for (const layout of layouts) {
      for (const enemy of layout.enemies) {
        expect(enemy.maxX - enemy.minX).toBeGreaterThanOrEqual(CELL);
      }
      for (const hazard of layout.floorHazards) {
        const row = Math.floor((hazard.y + hazard.height) / CELL);
        expect(layout.rows[row]?.[hazard.x / CELL]).toMatch(/[#ck]/);
      }
    }
  });

  it('hides exactly five heart containers, one per section that asks for it', () => {
    const containers = layouts.flatMap((layout) =>
      layout.pickups.filter((p) => p.kind === 'heartContainer'),
    );
    expect(containers).toHaveLength(5);
    const again = buildSection(
      campaignSteps[3] ?? campaignSteps[0]!,
      new Set([containers[0]?.id ?? '']),
    );
    expect(again.pickups.some((p) => p.id === containers[0]?.id)).toBe(false);
  });

  it('hides one bell in every section after the prologue', () => {
    for (const layout of layouts.slice(1)) {
      expect(layout.pickups.filter((p) => p.kind === 'bell')).toHaveLength(1);
    }
    const first = layouts[1]!;
    const again = buildSection(campaignSteps[1]!, new Set([`bell-${first.id}`]));
    expect(again.pickups.some((p) => p.kind === 'bell')).toBe(false);
  });

  it('leaves room to jump above every floor', () => {
    const solid = (c: string | undefined) => c === '#' || c === 'c' || c === 'k' || c === 'X';
    for (const layout of layouts) {
      const { rows } = layout;
      rows.forEach((line, r) => {
        for (let c = 1; c < line.length - 1; c += 1) {
          if (!solid(line[c]) || solid(rows[r - 1]?.[c])) continue;
          let air = 0;
          while (r - 1 - air >= 0 && !solid(rows[r - 1 - air]?.[c])) air += 1;
          if (r - 1 - air < 0) continue;
          expect(air, `${layout.id} row ${r} col ${c}`).toBeGreaterThanOrEqual(MIN_HEADROOM_ROWS);
        }
      });
    }
  });

  it('lets the dragon breathe out of the side walls in world 7 only', () => {
    for (const layout of layouts) {
      const breaths = layout.timedHazards.filter(
        (h) => h.look === 'breathLeft' || h.look === 'breathRight',
      );
      if (layout.worldIndex !== 6) {
        expect(breaths).toHaveLength(0);
        continue;
      }
      expect(breaths.length).toBeGreaterThan(0);
      expect(breaths.length).toBeLessThanOrEqual(4);
      for (const breath of breaths) {
        expect(breath.kind).toBe('timed');
        const row = Math.floor(breath.y / 8);
        expect(layout.rows[row]?.[0]).toBe('#');
        expect(layout.rows[row]?.at(-1)).toBe('#');
      }
    }
  });

  it('puts a boss behind a gate in worlds 2, 4, 6 and 7', () => {
    const bosses = layouts.filter((layout) =>
      layout.enemies.some((enemy) => enemy.kind.endsWith('Boss')),
    );
    expect(bosses.map((layout) => layout.id)).toEqual(['2-3', '4-3', '6-3', '7-3']);
    for (const layout of bosses) expect(layout.gates.length).toBeGreaterThan(0);
  });

  it('builds the same section every time', () => {
    expect(buildSection(campaignSteps[5] ?? campaignSteps[0]!)).toEqual(layouts[5]);
  });
});

const rect = (x: number, y: number) => ({ x, y, width: 12, height: 18 });

describe('campaign simulation', () => {
  const layout = layouts[1] as SectionLayout;

  it('defeats a crawler with a stomp and bounces the player', () => {
    const spawn = { id: 'c1', kind: 'crawler' as const, x: 80, y: 120, minX: 40, maxX: 120 };
    const sim = new CampaignSim({
      ...layout,
      enemies: [spawn],
      pickups: [],
      floorHazards: [],
      exit: undefined,
    });
    const enemy = sim.enemies[0]!;
    const top = enemy.y;
    const events = sim.step(
      { before: rect(enemy.x, top - 20), after: rect(enemy.x, top - 16), grounded: false },
      1000 / 60,
    );
    expect(events.some((e) => e.type === 'stomp' && e.defeated && e.combo === 1)).toBe(true);
    expect(events.some((e) => e.type === 'bounce' && e.fromStomp)).toBe(true);
    expect(events.some((e) => e.type === 'bounce')).toBe(true);
    expect(events.some((e) => e.type === 'hurt')).toBe(false);
  });

  it('hurts on side contact and on burning fire bugs', () => {
    const crawler = { id: 'c1', kind: 'crawler' as const, x: 80, y: 120, minX: 40, maxX: 120 };
    const sim = new CampaignSim({
      ...layout,
      enemies: [crawler],
      pickups: [],
      floorHazards: [],
      exit: undefined,
    });
    const enemy = sim.enemies[0]!;
    const side = rect(enemy.x - 6, enemy.y - 8);
    expect(
      sim.step({ before: side, after: side, grounded: true }, 16).some((e) => e.type === 'hurt'),
    ).toBe(true);
    const bug = createEnemy({ id: 'b', kind: 'fireBug', x: 80, y: 120, minX: 40, maxX: 120 });
    bug.clockMs = 100;
    const fire = new CampaignSim({
      ...layout,
      enemies: [],
      pickups: [],
      floorHazards: [],
      exit: undefined,
    });
    fire.enemies.push(bug);
    const events = fire.step(
      { before: rect(bug.x, bug.y - 20), after: rect(bug.x, bug.y - 16), grounded: false },
      16,
    );
    expect(events.some((e) => e.type === 'hurt')).toBe(true);
    expect(events.some((e) => e.type === 'stomp')).toBe(false);
  });

  it('needs two stomps for a snail and three for the beetle boss', () => {
    const snail = createEnemy({ id: 's', kind: 'snail', x: 80, y: 120, minX: 40, maxX: 120 });
    expect(stompEnemy(snail)).toBe(false);
    expect(snail.mode).toBe('shell');
    expect(stompEnemy(snail)).toBe(true);
    const boss = createEnemy({ id: 'b', kind: 'beetleBoss', x: 80, y: 120, minX: 24, maxX: 136 });
    expect([stompEnemy(boss), stompEnemy(boss), stompEnemy(boss)]).toEqual([false, false, true]);
  });

  it('lets the dragon be stomped only while it rests on the floor', () => {
    const dragon = createEnemy({ id: 'd', kind: 'dragonBoss', x: 80, y: 120, minX: 24, maxX: 136 });
    const shots: number[] = [];
    const ctx = {
      playerX: 80,
      playerY: 100,
      stepMs: 50,
      worldWidth: 160,
      spawnFireball: (x: number) => shots.push(x),
    };
    let tired = false;
    for (let i = 0; i < 400 && !tired; i += 1) {
      stepEnemy(dragon, ctx);
      tired = dragon.mode === 'tired';
    }
    expect(shots.length).toBeGreaterThanOrEqual(6);
    expect(tired).toBe(true);
    expect(dragon.y + dragon.height).toBe(120);
  });

  it('collapses crumbling rock under the player and brings it back', () => {
    const crumbleLayout = layouts.find((l) => l.crumbles.length > 0) as SectionLayout;
    const sim = new CampaignSim(crumbleLayout);
    const crumble = sim.crumbles[0]!;
    const standing = rect(crumble.x, crumble.y - 18);
    sim.step({ before: standing, after: standing, grounded: true }, 16);
    expect(crumble.phase).toBe('shaking');
    const away = rect(8, 8);
    for (let i = 0; i < 30; i += 1) sim.step({ before: away, after: away, grounded: false }, 16);
    expect(crumble.phase).toBe('gone');
    for (let i = 0; i < 200; i += 1) sim.step({ before: away, after: away, grounded: false }, 16);
    expect(crumble.phase).toBe('solid');
  });

  it('opens the gate once the boss is defeated', () => {
    const bossLayout = layouts.find((l) => l.id === '2-3') as SectionLayout;
    const sim = new CampaignSim(bossLayout);
    expect(sim.areGatesOpen()).toBe(false);
    const boss = sim.enemies.find((e) => e.boss)!;
    stompEnemy(boss);
    stompEnemy(boss);
    stompEnemy(boss);
    const far = rect(8, 8);
    const events: string[] = [];
    for (let i = 0; i < 40; i += 1)
      events.push(...sim.step({ before: far, after: far, grounded: false }, 16).map((e) => e.type));
    expect(events).toContain('gatesOpen');
    expect(sim.areGatesOpen()).toBe(true);
  });

  it('reports the exit and pickups', () => {
    const sim = new CampaignSim(layouts[0] as SectionLayout);
    const exit = layouts[0]!.exit!;
    const at = rect(exit.x + 4, exit.y - 10);
    expect(
      sim.step({ before: at, after: at, grounded: true }, 16).some((e) => e.type === 'exit'),
    ).toBe(true);
  });
});

describe('section records', () => {
  it('keeps the best of every attempt and reports a new best time', () => {
    const first = recordClear(undefined, { elapsedMs: 50_000, bestCombo: 2, hits: 1, bell: false });
    expect(first.firstClear).toBe(true);
    expect(first.newTime).toBe(false);
    const second = recordClear(first.record, {
      elapsedMs: 42_000,
      bestCombo: 1,
      hits: 3,
      bell: true,
    });
    expect(second.newTime).toBe(true);
    expect(second.record).toEqual({
      bestMs: 42_000,
      bestCombo: 2,
      fewestHits: 1,
      bell: true,
      clears: 2,
    });
    const slower = recordClear(second.record, {
      elapsedMs: 60_000,
      bestCombo: 0,
      hits: 0,
      bell: false,
    });
    expect(slower.newTime).toBe(false);
    expect(slower.record.bestMs).toBe(42_000);
    expect(slower.record.fewestHits).toBe(0);
  });

  it('names sections like the HUD does', () => {
    expect(sectionId(campaignSteps[0]!)).toBeNull();
    expect(sectionId(campaignSteps[1]!)).toBe('1-1');
    expect(sectionId(campaignSteps[21]!)).toBe('7-3');
  });
});

describe('campaign save data', () => {
  it('accepts a valid save and rejects tampered ones', () => {
    expect(parseProgress({ step: 4, maxHearts: 4, containers: ['container-2-2'] })).toEqual({
      step: 4,
      maxHearts: 4,
      containers: ['container-2-2'],
      bells: [],
      furthest: 4,
      records: {},
    });
    const withRecords = parseProgress({
      step: 2,
      maxHearts: 3,
      containers: [],
      furthest: 9,
      records: {
        '1-1': { bestMs: 41_200, bestCombo: 3, fewestHits: 0, bell: true, clears: 2 },
        '9-9': { bestMs: 1, bestCombo: 0, fewestHits: 0, bell: false, clears: 1 },
        '1-2': { bestMs: -5, bestCombo: 0, fewestHits: 0, bell: false, clears: 1 },
      },
    });
    expect(withRecords.furthest).toBe(9);
    expect(Object.keys(withRecords.records)).toEqual(['1-1']);
    expect(
      parseProgress({ step: 2, maxHearts: 3, containers: [], bells: ['bell-1-1', 'x', 'bell-1-1'] })
        .bells,
    ).toEqual(['bell-1-1']);
    expect(parseProgress({ step: 99, maxHearts: 3, containers: [] }).step).toBe(0);
    expect(parseProgress({ step: 1, maxHearts: 8, containers: [] }).maxHearts).toBe(3);
    expect(parseProgress({ step: 1, maxHearts: 4, containers: ['<script>'] }).step).toBe(0);
    expect(parseProgress('nope').step).toBe(0);
    expect(parseSettings({ haptics: false, music: false, touchControls: 'weird' })).toEqual({
      haptics: false,
      music: false,
      sound: true,
      touchControls: 'auto',
    });
  });
});

describe('enemy behaviour', () => {
  const ctxAt = (playerX: number, playerY: number) => ({
    playerX,
    playerY,
    stepMs: 16,
    worldWidth: 160,
    spawnFireball: () => undefined,
  });

  it('a chaser spots Elio, shows its tell, charges and ends up dizzy', () => {
    const chaser = createEnemy({ id: 'c', kind: 'chaser', x: 60, y: 120, minX: 16, maxX: 150 });
    chaser.cooldownMs = 0;
    const modes = new Set<string>();
    for (let i = 0; i < 200; i += 1) {
      stepEnemy(chaser, ctxAt(120, 112));
      modes.add(chaser.mode);
    }
    expect([...modes]).toEqual(expect.arrayContaining(['alert', 'charge', 'dizzy']));
  });

  it('a flyer dives at Elio below and climbs back home', () => {
    const flyer = createEnemy({ id: 'f', kind: 'flyer', x: 80, y: 40, minX: 8, maxX: 152 });
    flyer.cooldownMs = 0;
    const modes = new Set<string>();
    let lowest = flyer.y;
    for (let i = 0; i < 300; i += 1) {
      stepEnemy(flyer, ctxAt(flyer.x + 6, flyer.y + 60));
      modes.add(flyer.mode);
      lowest = Math.max(lowest, flyer.y);
    }
    expect([...modes]).toEqual(expect.arrayContaining(['alert', 'dive', 'return']));
    expect(lowest).toBeGreaterThan(flyer.homeY + 20);
  });

  it('walkers pause at the end of their ledge before turning', () => {
    const crawler = createEnemy({ id: 'w', kind: 'crawler', x: 30, y: 120, minX: 16, maxX: 64 });
    const modes = new Set<string>();
    for (let i = 0; i < 300; i += 1) {
      stepEnemy(crawler, ctxAt(150, 20));
      modes.add(crawler.mode);
    }
    expect(modes.has('idle')).toBe(true);
  });
});
