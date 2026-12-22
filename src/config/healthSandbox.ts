import type { HealthConfig } from '../modules/combat';
import { combatSandboxConfig } from './combatSandbox';
import type { MovementSandboxLayout } from './movementSandbox';

// Diagnostic values; production contact damage and immunity remain subject to balance.
export const healthConfig = {
  maxHearts: 3,
  contactDamage: 1,
  invulnerabilityMs: 1000,
} satisfies HealthConfig;

export const healthSandboxConfig = {
  ...combatSandboxConfig,
  health: healthConfig,
} satisfies MovementSandboxLayout;
