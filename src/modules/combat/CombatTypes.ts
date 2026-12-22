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
