import type { CameraSnapshot, VerticalCameraConfig } from './CameraTypes';

export class CameraController {
  private readonly config: VerticalCameraConfig;
  private readonly maxScrollY: number;
  private snapshot: CameraSnapshot;

  constructor(config: VerticalCameraConfig, targetY = 0) {
    const { worldHeight, viewportHeight, upperAnchor, lowerAnchor } = config;
    if (
      ![worldHeight, viewportHeight, upperAnchor, lowerAnchor].every(Number.isFinite) ||
      viewportHeight <= 0 ||
      worldHeight < viewportHeight ||
      upperAnchor < 0 ||
      lowerAnchor < upperAnchor ||
      lowerAnchor > viewportHeight
    ) {
      throw new RangeError('Invalid vertical camera configuration');
    }
    this.config = Object.freeze({ ...config });
    this.maxScrollY = worldHeight - viewportHeight;
    this.snapshot = this.makeSnapshot(targetY - lowerAnchor, targetY);
  }

  private makeSnapshot(scrollY: number, targetY: number): CameraSnapshot {
    if (!Number.isFinite(targetY)) throw new RangeError('Invalid camera target');
    const bounded = Math.max(0, Math.min(this.maxScrollY, scrollY));
    return Object.freeze({
      scrollY: bounded,
      maxScrollY: this.maxScrollY,
      targetScreenY: targetY - bounded,
    });
  }

  update(targetY: number): CameraSnapshot {
    const { upperAnchor, lowerAnchor } = this.config;
    const current = this.snapshot.scrollY;
    const relative = targetY - current;
    let next = current;
    if (relative < upperAnchor) next = targetY - upperAnchor;
    else if (relative > lowerAnchor) next = targetY - lowerAnchor;
    this.snapshot = this.makeSnapshot(next, targetY);
    return this.snapshot;
  }

  reset(targetY: number): CameraSnapshot {
    this.snapshot = this.makeSnapshot(targetY - this.config.lowerAnchor, targetY);
    return this.snapshot;
  }

  getSnapshot(): CameraSnapshot {
    return this.snapshot;
  }
}
