export interface GoalRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type RunStatus = 'running' | 'completed' | 'failed';

export interface RunSnapshot {
  readonly status: RunStatus;
}
