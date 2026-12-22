import type { PatrolConfig } from '../modules/enemies';
import { healthConfig } from './healthSandbox';
import type { MovementSandboxLayout } from './movementSandbox';

const patrols = [
  {
    id: 'drop-patrol',
    x: 74,
    y: 96,
    width: 12,
    height: 16,
    minX: 70,
    maxX: 80,
    speed: 20,
    direction: 1,
  },
  {
    id: 'ledge-patrol',
    x: 16,
    y: 352,
    width: 12,
    height: 16,
    minX: 8,
    maxX: 24,
    speed: 24,
    direction: 1,
  },
  {
    id: 'lower-patrol',
    x: 70,
    y: 480,
    width: 12,
    height: 16,
    minX: 64,
    maxX: 80,
    speed: 24,
    direction: 1,
  },
] satisfies readonly PatrolConfig[];

// Diagnostic course, not the production design of level 1.
export const verticalSliceConfig = {
  logicalSize: { width: 160, height: 160 },
  worldSize: { width: 160, height: 640 },
  spawn: { x: 80, y: 20 },
  physicsHz: 60,
  maxSteps: 4,
  camera: {
    worldHeight: 640,
    viewportHeight: 160,
    upperAnchor: 40,
    lowerAnchor: 72,
  },
  solids: [
    { x: 0, y: 112, width: 104, height: 16 },
    { x: 64, y: 240, width: 96, height: 16 },
    { x: 0, y: 368, width: 104, height: 16 },
    { x: 64, y: 496, width: 96, height: 16 },
    { x: 0, y: 624, width: 160, height: 16 },
  ],
  stompTargets: patrols,
  patrols,
  health: healthConfig,
  hazards: [
    { id: 'spikes', kind: 'static', x: 0, y: 100, width: 16, height: 12, damage: 1 },
    {
      id: 'steam',
      kind: 'timed',
      x: 8,
      y: 332,
      width: 16,
      height: 36,
      damage: 1,
      warningMs: 2000,
      activeMs: 800,
      restMs: 1200,
    },
  ],
  goal: { x: 64, y: 592, width: 32, height: 32 },
} satisfies MovementSandboxLayout;
