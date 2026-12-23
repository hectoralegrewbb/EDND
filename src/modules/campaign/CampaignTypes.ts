import type { HazardConfig } from '../hazards';

/** World grid cell in pixels. Sections are 20 cells wide. */
export const CELL = 8;
export const SECTION_COLUMNS = 20;

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type EnemyKind =
  | 'crawler'
  | 'worm'
  | 'hopper'
  | 'flyer'
  | 'chaser'
  | 'glowSlug'
  | 'armored'
  | 'heavy'
  | 'snail'
  | 'fireBug'
  | 'ethereal'
  | 'beetleBoss'
  | 'heavyBoss'
  | 'wraithBoss'
  | 'dragonBoss';

export type FloorHazardKind = 'spikes' | 'lava' | 'blueLava';
export type ColumnHazardKind = 'steam' | 'gas' | 'flame';
/** Timed hazards: columns from the floor, or the dragon breathing out of a side wall. */
export type WallJetKind = 'breath' | 'steamJet' | 'flameJet';
export type TimedLook = ColumnHazardKind | `${WallJetKind}${'Left' | 'Right'}`;
export type PickupKind = 'heart' | 'heartContainer' | 'firefly' | 'bell';

export interface EnemySpawn {
  readonly id: string;
  readonly kind: EnemyKind;
  /** Bottom-centre of the cell the enemy starts in. */
  readonly x: number;
  readonly y: number;
  /** Walkable span under the enemy, for patrols. */
  readonly minX: number;
  readonly maxX: number;
}

export interface FloorHazard extends Rect {
  readonly id: string;
  readonly kind: FloorHazardKind;
  readonly damage: number;
  /** Lava throws the player up instead of only hurting. */
  readonly bounce: boolean;
}

export interface SparkDropper {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly periodMs: number;
  readonly offsetMs: number;
}

export interface Pickup extends Rect {
  readonly id: string;
  readonly kind: PickupKind;
}

export interface SectionLayout {
  readonly id: string;
  readonly worldIndex: number;
  readonly sectionIndex: number;
  readonly width: number;
  readonly height: number;
  readonly rows: readonly string[];
  readonly solids: readonly Rect[];
  readonly crumbles: readonly (Rect & { readonly id: string })[];
  readonly gates: readonly Rect[];
  readonly spawn: { readonly x: number; readonly y: number };
  readonly exit: Rect | undefined;
  readonly cat: Rect | undefined;
  readonly enemies: readonly EnemySpawn[];
  readonly floorHazards: readonly FloorHazard[];
  readonly timedHazards: readonly (HazardConfig & { readonly look: TimedLook })[];
  readonly sparks: readonly SparkDropper[];
  readonly pickups: readonly Pickup[];
}

export interface WorldTheme {
  readonly background: number;
  readonly backgroundAlt: number;
  readonly solid: number;
  readonly solidTop: number;
  /** 0 = full light, 1 = pitch black outside the player's light. */
  readonly darkness: number;
}

export interface WorldDef {
  readonly index: number;
  readonly name: string;
  readonly blurb: string;
  readonly theme: WorldTheme;
  /** Ground enemies picked for 'm' slots, from easy to hard. */
  readonly ground: readonly EnemyKind[];
  /** Flying enemies for 'f' slots; empty leaves those slots open. */
  readonly air: readonly EnemyKind[];
  readonly floorHazard: FloorHazardKind;
  readonly columnHazard: ColumnHazardKind | undefined;
  readonly sparks: boolean;
  /**
   * Something blows across the shaft from a side wall: the dragon's breath
   * (world 7), or steam and flame from pipes (worlds 4 and 5).
   */
  readonly wallJet?: WallJetKind;
  readonly crumbles: boolean;
  readonly fireflies: boolean;
  readonly boss: EnemyKind | undefined;
  /** Chunk ids per section; the builder adds the start and the ending. */
  readonly sections: readonly (readonly string[])[];
  /** Section (0-2) that hides a heart container, if any. */
  readonly heartContainerSection: number | undefined;
}
