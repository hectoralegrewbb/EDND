import { describe, expect, it, vi } from 'vitest';
import { calculateScale, getOrientation, ViewportManager } from '../../src/modules/viewport';
import type {
  ViewportConfig,
  ViewportEnvironment,
  ViewportSource,
} from '../../src/modules/viewport';

const config: ViewportConfig = {
  logicalSize: { width: 160, height: 160 },
  preferIntegerScale: true,
};

describe('viewport scaling', () => {
  it.each([
    [320, 568, 2],
    [800, 360, 2],
    [768, 1024, 4],
    [1920, 1080, 6],
    [3840, 2160, 13],
  ])('fits %ix%i using integer scale %i', (width, height, factor) => {
    expect(calculateScale({ width, height }, config)).toEqual({
      factor,
      mode: 'integer',
      displaySize: { width: 160 * factor, height: 160 * factor },
    });
  });

  it('falls back to proportional fractional scaling below 1x', () => {
    const result = calculateScale({ width: 120, height: 80 }, config);
    expect(result).toEqual({
      factor: 0.5,
      mode: 'fractional',
      displaySize: { width: 80, height: 80 },
    });
  });

  it('preserves a configurable non-square logical aspect ratio', () => {
    const result = calculateScale(
      { width: 500, height: 500 },
      { logicalSize: { width: 240, height: 320 }, preferIntegerScale: false },
    );
    expect(result).toEqual({
      factor: 1.5625,
      mode: 'fractional',
      displaySize: { width: 375, height: 500 },
    });
  });

  it.each([0, -1, NaN, Infinity])('treats invalid available width %s as unavailable', (width) => {
    expect(calculateScale({ width, height: 300 }, config)).toEqual({
      factor: 0,
      mode: 'unavailable',
      displaySize: { width: 0, height: 0 },
    });
  });

  it.each([0, -1, 1.5, NaN, Infinity])('rejects invalid logical width %s', (width) => {
    expect(() =>
      calculateScale({ width: 320, height: 568 }, { ...config, logicalSize: { width, height: 160 } }),
    ).toThrow(RangeError);
  });

  it('reports portrait, landscape and square orientation', () => {
    expect(getOrientation({ width: 320, height: 568 })).toBe('portrait');
    expect(getOrientation({ width: 800, height: 360 })).toBe('landscape');
    expect(getOrientation({ width: 320, height: 320 })).toBe('square');
  });
});

describe('viewport manager', () => {
  function fixture() {
    let environment: ViewportEnvironment = {
      container: { width: 320, height: 480 },
      viewport: { width: 320, height: 568 },
      devicePixelRatio: 2,
      safeArea: { top: 20, right: 0, bottom: 12, left: 0 },
    };
    let notify: (() => void) | undefined;
    const unsubscribeSource = vi.fn();
    const source: ViewportSource = {
      read: () => environment,
      subscribe(listener) {
        notify = listener;
        return unsubscribeSource;
      },
    };
    return {
      manager: new ViewportManager(config, source),
      unsubscribeSource,
      update(patch: Partial<ViewportEnvironment>) {
        environment = { ...environment, ...patch };
        notify?.();
      },
    };
  }

  it('reports safe areas and DPR without changing the logical resolution', () => {
    const { manager, update } = fixture();
    const initial = manager.getMetrics();
    expect(initial.safeArea).toEqual({ top: 20, right: 0, bottom: 12, left: 0 });
    expect(initial.devicePixelRatio).toBe(2);
    expect(manager.getOrientation()).toBe('portrait');
    update({
      container: { width: 800, height: 320 },
      viewport: { width: 800, height: 360 },
      devicePixelRatio: 3,
    });
    expect(manager.getOrientation()).toBe('landscape');
    expect(manager.getMetrics().logicalSize).toEqual(initial.logicalSize);
    expect(manager.getMetrics().devicePixelRatio).toBe(3);
    manager.dispose();
  });

  it('deduplicates unchanged measurements and supports unsubscription', () => {
    const { manager, update } = fixture();
    const listener = vi.fn();
    const unsubscribe = manager.subscribe(listener);
    update({});
    expect(listener).not.toHaveBeenCalled();
    update({ devicePixelRatio: 3 });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    update({ devicePixelRatio: 2 });
    expect(listener).toHaveBeenCalledTimes(1);
    manager.dispose();
  });

  it('cleans up the source once and ignores late notifications', () => {
    const { manager, update, unsubscribeSource } = fixture();
    const listener = vi.fn();
    manager.subscribe(listener);
    manager.dispose();
    manager.dispose();
    update({ devicePixelRatio: 4 });
    expect(listener).not.toHaveBeenCalled();
    expect(unsubscribeSource).toHaveBeenCalledTimes(1);
    expect(() => manager.subscribe(listener)).toThrow('disposed');
  });
});
