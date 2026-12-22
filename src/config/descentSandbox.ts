import type { MovementSandboxLayout } from './movementSandbox';

export const descentSandboxConfig = {
  logicalSize: { width: 160, height: 160 },
  worldSize: { width: 160, height: 960 },
  spawn: { x: 80, y: 20 },
  physicsHz: 60,
  maxSteps: 4,
  camera: {
    worldHeight: 960,
    viewportHeight: 160,
    upperAnchor: 40,
    lowerAnchor: 72,
  },
  solids: [
    { x: 0, y: 112, width: 104, height: 16 },
    { x: 64, y: 240, width: 96, height: 16 },
    { x: 0, y: 368, width: 104, height: 16 },
    { x: 64, y: 496, width: 96, height: 16 },
    { x: 0, y: 624, width: 104, height: 16 },
    { x: 64, y: 752, width: 96, height: 16 },
    { x: 0, y: 880, width: 104, height: 16 },
    { x: 0, y: 944, width: 160, height: 16 },
  ],
} satisfies MovementSandboxLayout;
