import type { MovementSandboxLayout } from './movementSandbox';

export const combatSandboxConfig = {
  logicalSize: { width: 160, height: 160 },
  spawn: { x: 80, y: 12 },
  physicsHz: 60,
  maxSteps: 4,
  solids: [{ x: 0, y: 144, width: 160, height: 16 }],
  stompTargets: [
    { id: 'drop-target', x: 74, y: 128, width: 12, height: 16 },
    { id: 'side-target', x: 116, y: 126, width: 32, height: 18 },
  ],
} satisfies MovementSandboxLayout;
