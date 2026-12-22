export const INPUT_ACTIONS = ['moveLeft', 'moveRight', 'jump', 'pause', 'confirm'] as const;

export type InputAction = (typeof INPUT_ACTIONS)[number];
export type MoveX = -1 | 0 | 1;

export interface ActionState {
  readonly held: boolean;
  readonly pressed: boolean;
  readonly released: boolean;
}

export interface InputSnapshot {
  readonly moveX: MoveX;
  readonly actions: Readonly<Record<InputAction, ActionState>>;
}

export interface InputSink {
  setSourceActions(source: string, actions: readonly InputAction[]): void;
}

export interface InputAdapter {
  connect(sink: InputSink): void;
  poll?(): void;
  reset(): void;
  dispose(): void;
}

export interface GamepadConfig {
  readonly deadZone: number;
  readonly axis: number;
  readonly buttons: Readonly<Partial<Record<InputAction, readonly number[]>>>;
}

export type KeyboardConfig = Readonly<Record<string, InputAction>>;
