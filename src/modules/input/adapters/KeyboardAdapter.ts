import type { InputAdapter, InputSink, KeyboardConfig } from '../InputTypes';

export class KeyboardAdapter implements InputAdapter {
  private sink: InputSink | undefined;
  private readonly keys = new Set<string>();

  constructor(
    private readonly target: Window,
    private readonly config: KeyboardConfig,
  ) {}

  private readonly onDown = (event: KeyboardEvent): void => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    const action = this.config[event.code];
    if (!action || !this.sink) return;
    const target = event.target;
    if (target instanceof HTMLElement) {
      const editable = target.closest('input, textarea, select, [contenteditable]');
      if (target.isContentEditable || editable) {
        return;
      }
      if (target.closest('button, a') && (event.code === 'Space' || event.code === 'Enter')) {
        return;
      }
    }
    event.preventDefault();
    if (event.repeat || this.keys.has(event.code)) return;
    this.keys.add(event.code);
    this.sink.setSourceActions(event.code, [action]);
  };

  private readonly onUp = (event: KeyboardEvent): void => {
    if (!this.keys.delete(event.code)) return;
    this.sink?.setSourceActions(event.code, []);
  };

  connect(sink: InputSink): void {
    if (this.sink) throw new Error('KeyboardAdapter is already connected');
    this.sink = sink;
    this.target.addEventListener('keydown', this.onDown);
    this.target.addEventListener('keyup', this.onUp);
  }

  reset(): void {
    for (const code of this.keys) this.sink?.setSourceActions(code, []);
    this.keys.clear();
  }

  dispose(): void {
    this.reset();
    this.target.removeEventListener('keydown', this.onDown);
    this.target.removeEventListener('keyup', this.onUp);
    this.sink = undefined;
  }
}
