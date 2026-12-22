import type { PatrolConfig } from '../modules/enemies';
import { healthConfig } from './healthSandbox';
import type { MovementSandboxLayout } from './movementSandbox';

const patrols = [
  {
    id: 'ledge-patrol',
    x: 4,
    y: 80,
    width: 12,
    height: 16,
    minX: 4,
    maxX: 36,
    speed: 24,
    direction: 1,
  },
  {
    id: 'floor-patrol',
    x: 116,
    y: 128,
    width: 12,
    height: 16,
    minX: 112,
    maxX: 140,
    speed: 36,
    direction: 1,
  },
  {
    id: 'drop-patrol',
    x: 74,
    y: 128,
    width: 12,
    height: 16,
    minX: 70,
    maxX: 80,
    speed: 20,
    direction: 1,
  },
] satisfies readonly PatrolConfig[];

export const enemySandboxConfig = {
  logicalSize: { width: 160, height: 160 },
  spawn: { x: 80, y: 12 },
  physicsHz: 60,
  maxSteps: 4,
  solids: [
    { x: 0, y: 144, width: 160, height: 16 },
    { x: 0, y: 96, width: 48, height: 16 },
  ],
  stompTargets: patrols,
  patrols,
  health: healthConfig,
} satisfies MovementSandboxLayout;
