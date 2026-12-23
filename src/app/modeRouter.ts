import { combatSandboxConfig } from '../config/combatSandbox';
import { descentSandboxConfig } from '../config/descentSandbox';
import { enemySandboxConfig } from '../config/enemySandbox';
import { hazardSandboxConfig } from '../config/hazardSandbox';
import { healthSandboxConfig } from '../config/healthSandbox';
import { movementSandboxConfig } from '../config/movementSandbox';
import type { MovementSandboxLayout } from '../config/movementSandbox';
import { verticalSliceConfig } from '../config/verticalSlice';

const layouts = {
  level1: verticalSliceConfig,
  slice: verticalSliceConfig,
  hazards: hazardSandboxConfig,
  enemies: enemySandboxConfig,
  health: healthSandboxConfig,
  combat: combatSandboxConfig,
  descent: descentSandboxConfig,
  movement: movementSandboxConfig,
} satisfies Record<string, MovementSandboxLayout>;

export type GameModeName = keyof typeof layouts | 'integration' | 'campaign';

/** Capabilities a mode turns on. Each mode inherits everything of the simpler modes it builds on. */
export interface GameMode {
  readonly name: GameModeName;
  readonly rootCave: boolean;
  readonly slice: boolean;
  readonly descent: boolean;
  readonly enemies: boolean;
  readonly hazards: boolean;
  readonly health: boolean;
  readonly combat: boolean;
  readonly movement: boolean;
  readonly layout: MovementSandboxLayout;
  readonly statusLabel: string;
}

const statusLabels: Record<GameModeName, string> = {
  level1: 'Nivel 1 · Cavernas de raíces',
  slice: 'Vertical Slice 4.1 · recorrido técnico',
  hazards: 'Hazard Sandbox 3.4 · peligros',
  enemies: 'Enemy Sandbox 3.3 · patrullaje',
  health: 'Combat Sandbox 3.2 · salud y daño',
  combat: 'Combat Sandbox 3.1 · stomp',
  descent: 'Descent Sandbox · cámara vertical',
  movement: 'Movement Sandbox 2.3.2 · resistencia de agarre',
  integration: 'Motor gráfico listo · prueba técnica',
  campaign: 'Every Day a New Day',
};

function isLayoutMode(value: string | null): value is keyof typeof layouts {
  return value !== null && Object.hasOwn(layouts, value);
}

/** Resolves the `?mode=` query; no mode plays the campaign. Also resolves into the capabilities the scene must enable. */
export function resolveGameMode(search: string): GameMode {
  const query = new URLSearchParams(search).get('mode');
  const name: GameModeName = isLayoutMode(query)
    ? query
    : query === 'integration'
      ? 'integration'
      : 'campaign';
  const rootCave = name === 'level1';
  const slice = name === 'slice' || rootCave;
  const descent = name === 'descent' || slice;
  const enemies = name === 'enemies' || slice;
  const hazards = name === 'hazards' || slice;
  const health = name === 'health' || enemies || hazards;
  const combat = name === 'combat' || health;
  const movement = name === 'movement' || descent || combat;
  const layout =
    name === 'integration' || name === 'campaign' ? movementSandboxConfig : layouts[name];
  return {
    name,
    rootCave,
    slice,
    descent,
    enemies,
    hazards,
    health,
    combat,
    movement,
    layout,
    statusLabel: statusLabels[name],
  };
}
