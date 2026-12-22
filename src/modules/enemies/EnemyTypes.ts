export interface PatrolConfig {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly minX: number;
  readonly maxX: number;
  readonly speed: number;
  readonly direction: -1 | 1;
}

export interface EnemySnapshot {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly direction: -1 | 1;
}
