import { INPUT_ACTIONS } from '../InputTypes';
import type { InputAction, InputAdapter, InputSink } from '../InputTypes';

export class TouchAdapter implements InputAdapter {
  private sink: InputSink | undefined;
  private readonly pointers = new Map<number, HTMLButtonElement>();

  constructor(private readonly root: HTMLElement) {}

  private getButton(target: EventTarget | null): HTMLButtonElement | null {
    if (!(target instanceof Element)) return null;
    const button = target.closest<HTMLButtonElement>('button[data-input-action]');
    return button && this.root.contains(button) && !button.disabled ? button : null;
  }

  private getAction(button: HTMLButtonElement): InputAction | undefined {
    return INPUT_ACTIONS.find((action) => action === button.dataset.inputAction);
  }

  private readonly onDown = (event: PointerEvent): void => {
    const button = this.getButton(event.target);
    if (!button || !this.sink || event.button !== 0 || this.pointers.has(event.pointerId)) return;
    const action = this.getAction(button);
    if (!action) return;
    event.preventDefault();
    this.pointers.set(event.pointerId, button);
    this.sink.setSourceActions(String(event.pointerId), [action]);
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events may not have an active native pointer.
    }
  };

  private release(pointerId: number): void {
    const button = this.pointers.get(pointerId);
    if (!button) return;
    this.pointers.delete(pointerId);
    this.sink?.setSourceActions(String(pointerId), []);
    if (button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
  }

  private readonly onEnd = (event: PointerEvent): void => {
    this.release(event.pointerId);
  };

  private readonly onClick = (event: MouseEvent): void => {
    // Native keyboard/assistive activation; pointer clicks already have down/up edges.
    if (event.detail !== 0 || !this.sink) return;
    const button = this.getButton(event.target);
    if (!button) return;
    const action = this.getAction(button);
    if (!action) return;
    this.sink.setSourceActions('activation', [action]);
    this.sink.setSourceActions('activation', []);
  };

  connect(sink: InputSink): void {
    if (this.sink) throw new Error('TouchAdapter is already connected');
    this.sink = sink;
    this.root.addEventListener('pointerdown', this.onDown);
    this.root.addEventListener('lostpointercapture', this.onEnd);
    this.root.addEventListener('click', this.onClick);
    window.addEventListener('pointerup', this.onEnd);
    window.addEventListener('pointercancel', this.onEnd);
  }

  reset(): void {
    for (const pointer of [...this.pointers.keys()]) this.release(pointer);
  }

  dispose(): void {
    this.reset();
    this.root.removeEventListener('pointerdown', this.onDown);
    this.root.removeEventListener('lostpointercapture', this.onEnd);
    this.root.removeEventListener('click', this.onClick);
    window.removeEventListener('pointerup', this.onEnd);
    window.removeEventListener('pointercancel', this.onEnd);
    this.sink = undefined;
  }
}
