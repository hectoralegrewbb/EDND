/** Axis-aligned world rectangle, using top-left coordinates. */
export interface CombatRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface StompTarget extends CombatRect {
  readonly id: string;
}

export interface CombatSnapshot {
  readonly activeIds: readonly string[];
  readonly defeatedIds: readonly string[];
  readonly stompCount: number;
}

export interface HealthConfig {
  readonly maxHearts: number;
  readonly invulnerabilityMs: number;
  readonly contactDamage: number;
}

export interface HealthSnapshot {
  readonly hearts: number;
  readonly maxHearts: number;
  readonly invulnerabilityRemainingMs: number;
  readonly dead: boolean;
}

/** Horizontal movement of a registered target during the current simulation step. */
export interface TargetPosition {
  readonly id: string;
  readonly x: number;
}
