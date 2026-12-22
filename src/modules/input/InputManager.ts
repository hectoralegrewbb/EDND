import { INPUT_ACTIONS } from './InputTypes';
import type { ActionState, InputAction, InputAdapter, InputSnapshot } from './InputTypes';

export class InputManager {
  private readonly sources = new Map<string, Set<InputAction>>();
  private readonly pressed = new Set<InputAction>();
  private readonly released = new Set<InputAction>();
  private readonly adapters: InputAdapter[] = [];
  private snapshot: InputSnapshot = this.makeSnapshot();
  private disposed = false;

  constructor(adapters: readonly InputAdapter[] = []) {
    try {
      for (const [index, adapter] of adapters.entries()) {
        this.adapters.push(adapter);
        adapter.connect({
          setSourceActions: (source, actions) => {
            this.setSourceActions(`${index}:${source}`, actions);
          },
        });
      }
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  private held(action: InputAction): boolean {
    return [...this.sources.values()].some((actions) => actions.has(action));
  }

  private setSourceActions(source: string, actions: readonly InputAction[]): void {
    if (this.disposed) return;
    const before = new Set(INPUT_ACTIONS.filter((action) => this.held(action)));
    const next = new Set(actions.filter((action) => INPUT_ACTIONS.includes(action)));
    if (next.size) this.sources.set(source, next);
    else this.sources.delete(source);

    for (const action of INPUT_ACTIONS) {
      const held = this.held(action);
      if (held && !before.has(action)) this.pressed.add(action);
      if (!held && before.has(action)) this.released.add(action);
    }
  }

  private makeSnapshot(): InputSnapshot {
    const actions = Object.fromEntries(
      INPUT_ACTIONS.map((action) => [
        action,
        Object.freeze({
          held: this.held(action),
          pressed: this.pressed.has(action),
          released: this.released.has(action),
        }),
      ]),
    ) as Record<InputAction, ActionState>;
    const left = actions.moveLeft.held;
    const right = actions.moveRight.held;
    const moveX = left === right ? 0 : left ? -1 : 1;
    return Object.freeze({ moveX, actions: Object.freeze(actions) });
  }

  sample(): InputSnapshot {
    if (this.disposed) return this.snapshot;
    for (const adapter of this.adapters) adapter.poll?.();
    this.snapshot = this.makeSnapshot();
    this.pressed.clear();
    this.released.clear();
    return this.snapshot;
  }

  getSnapshot(): InputSnapshot {
    return this.snapshot;
  }

  reset(): void {
    if (this.disposed) return;
    for (const adapter of this.adapters) adapter.reset();
    this.sources.clear();
    this.pressed.clear();
    this.released.clear();
    this.snapshot = this.makeSnapshot();
  }

  dispose(): void {
    if (this.disposed) return;
    this.reset();
    this.disposed = true;
    for (const adapter of this.adapters) adapter.dispose();
    this.adapters.length = 0;
  }
}
