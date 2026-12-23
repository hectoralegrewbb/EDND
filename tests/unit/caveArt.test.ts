import { describe, expect, it } from 'vitest';
import { PixelPen } from '../../src/modules/presentation/art/pixelPen';
import { cavePalette } from '../../src/modules/presentation/art/cavePalette';
import {
  drawCaveBackground,
  drawGoal,
  drawPlatform,
  PLATFORM_BOTTOM_MARGIN,
  PLATFORM_TOP_MARGIN,
} from '../../src/modules/presentation/art/caveTerrainArt';
import {
  drawLarva,
  drawSpikes,
  drawSteam,
  drawVent,
  LARVA_SIZE,
  SPIKES_SIZE,
  VENT_SIZE,
} from '../../src/modules/presentation/art/caveActorArt';
import {
  drawGripFrame,
  drawGripSegment,
  drawHudPanel,
} from '../../src/modules/presentation/art/caveHudArt';

const palette = new Set(cavePalette);

function pixels(pen: PixelPen) {
  const colors = new Set<number>();
  let filled = 0;
  for (let i = 3; i < pen.data.length; i += 4) {
    const alpha = pen.data[i] ?? 0;
    expect(alpha === 0 || alpha === 255).toBe(true);
    if (alpha === 0) continue;
    filled += 1;
    colors.add(
      ((pen.data[i - 3] ?? 0) << 16) | ((pen.data[i - 2] ?? 0) << 8) | (pen.data[i - 1] ?? 0),
    );
  }
  return { colors, filled };
}

function bake(width: number, height: number, draw: (pen: PixelPen) => void) {
  const pen = new PixelPen(width, height);
  draw(pen);
  return pixels(pen);
}

describe('baked cave art', () => {
  const cases: Record<string, () => ReturnType<typeof bake>> = {
    background: () => bake(320, 640, drawCaveBackground),
    platform: () =>
      bake(208, 32 + PLATFORM_TOP_MARGIN + PLATFORM_BOTTOM_MARGIN, (pen) =>
        drawPlatform(pen, 32, { openLeft: false, openRight: true, originX: 0 }),
      ),
    goal: () => bake(64, 64, (pen) => drawGoal(pen, 1)),
    larva: () => bake(LARVA_SIZE.width, LARVA_SIZE.height, (pen) => drawLarva(pen, 1)),
    spikes: () => bake(SPIKES_SIZE.width, SPIKES_SIZE.height, drawSpikes),
    vent: () => bake(VENT_SIZE.width, VENT_SIZE.height, (pen) => drawVent(pen, true)),
    steamWarning: () => bake(32, 60, (pen) => drawSteam(pen, 'warning', 1)),
    steamActive: () => bake(32, 60, (pen) => drawSteam(pen, 'active', 0)),
    hud: () => bake(308, 26, drawHudPanel),
    gripFrame: () => bake(122, 12, drawGripFrame),
    grip: () => bake(18, 8, (pen) => drawGripSegment(pen, 'low')),
  };

  for (const [name, run] of Object.entries(cases)) {
    it(`${name} uses only opaque pixels from the cave palette`, () => {
      const { colors, filled } = run();
      expect(filled).toBeGreaterThan(0);
      for (const color of colors) expect(palette.has(color)).toBe(true);
    });
  }

  it('bakes identical art on every run', () => {
    const a = new PixelPen(64, 64);
    const b = new PixelPen(64, 64);
    drawGoal(a, 0);
    drawGoal(b, 0);
    expect(a.data).toEqual(b.data);
  });
});
