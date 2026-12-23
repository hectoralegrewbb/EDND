import { describe, expect, it } from 'vitest';
import { campaignSteps, buildSection, worlds } from '../../src/modules/campaign';
import { decorFor } from '../../src/modules/presentation/campaign/decorArt';
import { planDecor } from '../../src/modules/presentation/campaign/decorPlan';
import { worldArt } from '../../src/modules/presentation/campaign/worldArt';

const CELL_PX = 16;

describe('level decorations', () => {
  it('gives every world plants on the ground, something hanging and a twinkle', () => {
    worlds.forEach((_, index) => {
      const kinds = decorFor(worldArt(index));
      for (const place of ['ground', 'hang', 'wall'] as const) {
        expect(
          kinds.some((kind) => kind.place === place),
          `${index} ${place}`,
        ).toBe(true);
      }
      for (const kind of kinds) expect(kind.h).toBeLessThanOrEqual(34);
    });
  });

  it('only grows on plain rock with air above and hangs where there is room below', () => {
    for (const step of campaignSteps) {
      const layout = buildSection(step);
      const kinds = decorFor(worldArt(layout.worldIndex));
      const spots = planDecor(layout.rows, kinds, CELL_PX, 3);
      expect(spots.length, layout.id).toBeGreaterThan(10);
      for (const spot of spots) {
        const c = Math.floor(spot.x / CELL_PX);
        if (spot.kind.place === 'ground') {
          const r = Math.floor((spot.y - 1) / CELL_PX);
          expect(layout.rows[r]?.[c], layout.id).toBe('#');
          expect(layout.rows[r - 1]?.[c], layout.id).toBe('.');
        } else if (spot.kind.place === 'hang') {
          const r = Math.floor((spot.y + 1) / CELL_PX);
          expect(layout.rows[r]?.[c], layout.id).toBe('.');
        }
      }
    }
  });
});
