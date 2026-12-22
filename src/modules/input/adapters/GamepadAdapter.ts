import { INPUT_ACTIONS } from '../InputTypes';
import type { GamepadConfig, InputAction, InputAdapter, InputSink } from '../InputTypes';

export type GamepadReader = () => readonly (Gamepad | null)[];

export class GamepadAdapter implements InputAdapter {
  private sink: InputSink | undefined;
  private readonly active = new Set<number>();
  private readonly blocked = new Set<number>();

  constructor(
    private readonly config: GamepadConfig,
    private readonly read: GamepadReader = () => navigator.getGamepads?.() ?? [],
  ) {
    if (!Number.isFinite(config.deadZone) || config.deadZone < 0 || config.deadZone >= 1) {
      throw new RangeError('Invalid gamepad dead zone');
    }
    if (!Number.isSafeInteger(config.axis) || config.axis < 0) {
      throw new RangeError('Invalid gamepad axis');
    }
  }

  private pads(): Gamepad[] {
    try {
      return this.read().filter(
        (pad): pad is Gamepad => !!pad?.connected && pad.mapping === 'standard',
      );
    } catch {
      // Gamepad access may be restricted by browser policy.
      return [];
    }
  }

  private actions(pad: Gamepad): InputAction[] {
    const actions = INPUT_ACTIONS.filter((action) =>
      this.config.buttons[action]?.some((index) => pad.buttons[index]?.pressed),
    );
    const axis = pad.axes[this.config.axis] ?? 0;
    if (Number.isFinite(axis)) {
      if (axis < -this.config.deadZone) actions.push('moveLeft');
      if (axis > this.config.deadZone) actions.push('moveRight');
    }
    return actions;
  }

  connect(sink: InputSink): void {
    if (this.sink) throw new Error('GamepadAdapter is already connected');
    this.sink = sink;
  }

  poll(): void {
    if (!this.sink) return;
    const seen = new Set<number>();
    for (const pad of this.pads()) {
      seen.add(pad.index);
      const actions = this.actions(pad);
      if (this.blocked.has(pad.index)) {
        if (actions.length === 0) this.blocked.delete(pad.index);
        continue;
      }
      this.active.add(pad.index);
      this.sink.setSourceActions(String(pad.index), actions);
    }
    for (const index of [...this.active]) {
      if (!seen.has(index)) {
        this.sink.setSourceActions(String(index), []);
        this.active.delete(index);
      }
    }
    for (const index of [...this.blocked]) {
      if (!seen.has(index)) this.blocked.delete(index);
    }
  }

  reset(): void {
    for (const index of this.active) this.sink?.setSourceActions(String(index), []);
    this.active.clear();
    this.blocked.clear();
    for (const pad of this.pads()) {
      if (this.actions(pad).length) this.blocked.add(pad.index);
    }
  }

  dispose(): void {
    this.reset();
    this.blocked.clear();
    this.sink = undefined;
  }
}
