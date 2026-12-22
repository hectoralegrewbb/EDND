import { describe, expect, it } from 'vitest';
import { CameraController } from '../../src/modules/camera';
import { descentSandboxConfig } from '../../src/config/descentSandbox';
import { FixedStepClock } from '../../src/core';

describe('camera with simulation clock', () => {
  it.each([30, 60, 120])('follows the same sequence at %i render FPS', (fps) => {
    const camera = new CameraController(descentSandboxConfig.camera, 20);
    const clock = new FixedStepClock(60, 4);
    let target = 20;
    for (let i = 0; i < fps * 2; i += 1) {
      clock.advance(1000 / fps, () => {
        target += 4;
        camera.update(target);
        return true;
      });
    }
    expect(camera.getSnapshot()).toMatchObject({ scrollY: 428, targetScreenY: 72 });
  });

  it('freezes while paused and discards accumulated time', () => {
    const camera = new CameraController(descentSandboxConfig.camera, 300);
    const clock = new FixedStepClock(60, 4);
    const before = camera.getSnapshot();
    clock.advance(5000, () => false);
    expect(camera.getSnapshot()).toBe(before);
    expect(clock.advance(8, () => true)).toBe(0);
  });
});
