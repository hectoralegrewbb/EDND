import { describe, expect, it } from 'vitest';
import { verticalSliceConfig as layout } from '../../src/config/verticalSlice';

describe('vertical slice geometry', () => {
  const { width, height } = layout.worldSize;

  it('keeps platforms and hazards within the world', () => {
    for (const rect of [...layout.solids, ...layout.hazards, layout.goal]) {
      expect(rect.width).toBeGreaterThan(0);
      expect(rect.height).toBeGreaterThan(0);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(height);
    }
  });

  it('supports every patrol over its entire range', () => {
    for (const patrol of layout.patrols) {
      expect(patrol.minX).toBeLessThanOrEqual(patrol.x);
      expect(patrol.maxX).toBeGreaterThanOrEqual(patrol.x);
      expect(
        layout.solids.some(
          (solid) =>
            patrol.y + patrol.height === solid.y &&
            patrol.minX >= solid.x &&
            patrol.maxX + patrol.width <= solid.x + solid.width,
        ),
      ).toBe(true);
    }
  });

  it('aligns the exit with the final floor and camera bounds', () => {
    const goal = layout.goal;
    expect(
      layout.solids.some(
        (solid) =>
          goal.y + goal.height === solid.y &&
          goal.x >= solid.x &&
          goal.x + goal.width <= solid.x + solid.width &&
          solid.y + solid.height === height,
      ),
    ).toBe(true);
    expect(layout.camera.worldHeight).toBe(height);
    expect(layout.camera.viewportHeight).toBe(layout.logicalSize.height);
  });
});
