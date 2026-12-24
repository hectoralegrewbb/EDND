import { describe, expect, it } from 'vitest';
import {
  buildSection,
  campaignSteps,
  checkTraversal,
  findNarrowGaps,
} from '../../src/modules/campaign';
import { chunks } from '../../src/modules/campaign/chunks';

describe('level layout check', () => {
  it('flags a one or two cell gap in a floor', () => {
    const gaps = findNarrowGaps(['#..................#', '#.#####...#######..#']);
    expect(gaps.map((gap) => gap.width)).toEqual([1, 2]);
  });

  it('finds a pocket Elio could fall into and never leave', () => {
    const rows = [
      '#..S...............#',
      '#..................#',
      '#..................#',
      '#####.....##########',
      '#####.....##########',
      '####################',
      '#EEEEEEEEEEEEEEEEEE#',
    ];
    const report = checkTraversal(rows);
    expect(report.reachable).toBe(false);
    expect(report.traps.length).toBeGreaterThan(0);
  });

  it('keeps every chunk free of squeezes', () => {
    for (const [id, rows] of Object.entries(chunks)) {
      expect(findNarrowGaps(rows), id).toEqual([]);
    }
  });

  it('lets Elio reach the exit of every section with no squeeze or trap', () => {
    for (const step of campaignSteps) {
      const layout = buildSection(step);
      const report = checkTraversal(layout.rows);
      expect(report.reachable, layout.id).toBe(true);
      expect(report.traps, layout.id).toEqual([]);
      expect(report.narrowGaps, layout.id).toEqual([]);
      expect(layout.rows.length * 16, layout.id).toBeLessThanOrEqual(3072);
    }
  });
});
