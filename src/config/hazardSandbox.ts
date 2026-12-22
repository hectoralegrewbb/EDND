import { healthConfig } from './healthSandbox';
import type { MovementSandboxLayout } from './movementSandbox';

export const hazardSandboxConfig = {
  logicalSize: { width: 160, height: 160 },
  spawn: { x: 80, y: 12 },
  physicsHz: 60,
  maxSteps: 4,
  solids: [{ x: 0, y: 144, width: 160, height: 16 }],
  health: healthConfig,
  hazards: [
    { id: 'spikes', kind: 'static', x: 16, y: 132, width: 24, height: 12, damage: 1 },
    {
      id: 'steam',
      kind: 'timed',
      x: 108,
      y: 108,
      width: 32,
      height: 36,
      damage: 1,
      warningMs: 2000,
      activeMs: 800,
      restMs: 1200,
    },
  ],
} satisfies MovementSandboxLayout;
