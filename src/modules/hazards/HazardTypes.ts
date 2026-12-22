export interface HazardRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface HazardBase extends HazardRect {
  readonly id: string;
  readonly damage: number;
}

export type HazardConfig =
  | (HazardBase & { readonly kind: 'static' })
  | (HazardBase & {
      readonly kind: 'timed';
      readonly warningMs: number;
      readonly activeMs: number;
      readonly restMs: number;
    });

export type HazardPhase = 'warning' | 'active' | 'rest';

export interface HazardSnapshot extends HazardRect {
  readonly id: string;
  readonly damage: number;
  readonly phase: HazardPhase;
  readonly remainingMs: number | null;
}
