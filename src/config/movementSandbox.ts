import type { GoalRect } from '../modules/progression';
import type { HazardConfig } from '../modules/hazards';
import type { PatrolConfig } from '../modules/enemies';
import type { HealthConfig, StompTarget } from '../modules/combat';
import type { VerticalCameraConfig } from '../modules/camera';
import type { Size } from '../modules/viewport';
import type { PlayerPosition } from '../modules/player';

export interface SolidRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface MovementSandboxLayout {
  readonly logicalSize: Size;
  readonly worldSize?: Size;
  readonly spawn: PlayerPosition;
  readonly physicsHz: number;
  readonly maxSteps: number;
  readonly solids: readonly SolidRect[];
  readonly camera?: VerticalCameraConfig;
  readonly stompTargets?: readonly StompTarget[];
  readonly health?: HealthConfig;
  readonly patrols?: readonly PatrolConfig[];
  readonly hazards?: readonly HazardConfig[];
  readonly goal?: GoalRect;
}

export const movementSandboxConfig = {
  logicalSize: { width: 160, height: 160 } satisfies Size,
  spawn: { x: 96, y: 12 } satisfies PlayerPosition,
  physicsHz: 60,
  maxSteps: 4,
  solids: [
    { x: 0, y: 144, width: 160, height: 16 },
    { x: 112, y: 80, width: 12, height: 64 },
    { x: 8, y: 100, width: 40, height: 8 },
    { x: 52, y: 64, width: 34, height: 8 },
    { x: 112, y: 40, width: 48, height: 8 },
  ] satisfies readonly SolidRect[],
};
