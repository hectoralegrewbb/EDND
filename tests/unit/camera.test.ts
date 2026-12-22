import { describe, expect, it } from 'vitest';
import { CameraController } from '../../src/modules/camera';
import { descentSandboxConfig } from '../../src/config/descentSandbox';

const config = descentSandboxConfig.camera;

describe('vertical camera', () => {
  it('keeps a fixed dead zone and follows both directions', () => {
    const camera = new CameraController(config, 20);
    expect(camera.update(100)).toMatchObject({ scrollY: 28, targetScreenY: 72 });
    expect(camera.update(90).scrollY).toBe(28);
    expect(camera.update(50)).toMatchObject({ scrollY: 10, targetScreenY: 40 });
  });

  it('clamps to the top and bottom without changing the target', () => {
    const camera = new CameraController(config, 20);
    expect(camera.update(951)).toEqual({
      scrollY: 800,
      maxScrollY: 800,
      targetScreenY: 151,
    });
    expect(camera.update(9)).toMatchObject({ scrollY: 0, targetScreenY: 9 });
  });

  it('preserves frozen snapshots and supports resetting to a new position', () => {
    const camera = new CameraController(config, 20);
    const before = camera.getSnapshot();
    expect(camera.reset(400).scrollY).toBe(328);
    expect(before.scrollY).toBe(0);
    expect(Object.isFrozen(before)).toBe(true);
    expect(camera.getSnapshot()).toBe(camera.getSnapshot());
  });

  it('does not scroll a world that fits the viewport', () => {
    const camera = new CameraController({ ...config, worldHeight: 160 }, 100);
    expect(camera.update(150).scrollY).toBe(0);
  });

  it('rejects invalid bounds and non-finite targets', () => {
    expect(() => new CameraController({ ...config, worldHeight: 100 })).toThrow(RangeError);
    expect(() => new CameraController({ ...config, upperAnchor: 80 })).toThrow(RangeError);
    const camera = new CameraController(config);
    expect(() => camera.update(Infinity)).toThrow(RangeError);
    expect(camera.getSnapshot().scrollY).toBe(0);
  });
});
