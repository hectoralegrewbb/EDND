import type { Size } from '../modules/viewport';
import type { PlayerPosition } from '../modules/player';

export interface SolidRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export const movementSandboxConfig = {
  logicalSize: { width: 160, height: 160 } satisfies Size,
  spawn: { x: 64, y: 120 } satisfies PlayerPosition,
  physicsHz: 60,
  maxSteps: 4,
  solids: [
    { x: 0, y: 144, width: 160, height: 16 },
    { x: 112, y: 112, width: 12, height: 32 },
    { x: 8, y: 100, width: 40, height: 8 },
    { x: 52, y: 64, width: 34, height: 8 },
    { x: 112, y: 40, width: 48, height: 8 },
  ] satisfies readonly SolidRect[],
};
