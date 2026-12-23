import type { InputAction, InputAdapter, InputSink } from '../InputTypes';

export interface StickView {
  readonly active: boolean;
  readonly originX: number;
  readonly originY: number;
  readonly x: number;
  readonly y: number;
}

/**
 * Touch layout borrowed from Iluminary: the left half of the screen is a
 * floating stick that appears where the thumb lands, the right half jumps.
 * Elements marked data-input-action (pause) keep their own action.
 */
export class StickAdapter implements InputAdapter {
  private sink: InputSink | undefined;
  private stickPointer: number | null = null;
  private readonly jumpPointers = new Set<number>();
  private stick = { active: false, originX: 0, originY: 0, x: 0, y: 0 };
  private onUse: (() => void) | undefined;

  constructor(
    private readonly root: HTMLElement,
    private readonly onStick: (view: StickView) => void = () => {},
    private readonly deadZone = 6,
    private readonly radius = 28,
  ) {}

  /** Called the first time the surface is touched. */
  whenUsed(callback: () => void): void {
    this.onUse = callback;
  }

  private moveActions(): InputAction[] {
    if (!this.stick.active) return [];
    const dx = this.stick.x - this.stick.originX;
    if (dx < -this.deadZone) return ['moveLeft'];
    if (dx > this.deadZone) return ['moveRight'];
    return [];
  }

  private publishStick(): void {
    this.sink?.setSourceActions('stick', this.moveActions());
    this.onStick({ ...this.stick });
  }

  private readonly onDown = (event: PointerEvent): void => {
    if (!this.sink || event.pointerType === 'mouse') return;
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest<HTMLElement>('[data-input-action]');
    if (button && this.root.contains(button)) return;
    event.preventDefault();
    this.onUse?.();
    this.onUse = undefined;
    const bounds = this.root.getBoundingClientRect();
    const leftHalf = event.clientX - bounds.left < bounds.width / 2;
    try {
      this.root.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic events have no native pointer to capture.
    }
    if (leftHalf && this.stickPointer === null) {
      this.stickPointer = event.pointerId;
      this.stick = {
        active: true,
        originX: event.clientX,
        originY: event.clientY,
        x: event.clientX,
        y: event.clientY,
      };
      this.publishStick();
      return;
    }
    if (!leftHalf) {
      this.jumpPointers.add(event.pointerId);
      this.sink.setSourceActions('touchJump', ['jump']);
    }
  };

  private readonly onMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.stickPointer) return;
    let { originX, originY } = this.stick;
    const dx = event.clientX - originX;
    const dy = event.clientY - originY;
    const distance = Math.hypot(dx, dy);
    if (distance > this.radius) {
      originX += (dx / distance) * (distance - this.radius);
      originY += (dy / distance) * (distance - this.radius);
    }
    this.stick = { active: true, originX, originY, x: event.clientX, y: event.clientY };
    this.publishStick();
  };

  private readonly onUp = (event: PointerEvent): void => {
    if (event.pointerId === this.stickPointer) {
      this.stickPointer = null;
      this.stick = { ...this.stick, active: false };
      this.publishStick();
    }
    if (this.jumpPointers.delete(event.pointerId) && this.jumpPointers.size === 0) {
      this.sink?.setSourceActions('touchJump', []);
    }
  };

  connect(sink: InputSink): void {
    if (this.sink) throw new Error('StickAdapter is already connected');
    this.sink = sink;
    this.root.addEventListener('pointerdown', this.onDown);
    this.root.addEventListener('pointermove', this.onMove);
    this.root.addEventListener('pointerup', this.onUp);
    this.root.addEventListener('pointercancel', this.onUp);
    this.root.addEventListener('lostpointercapture', this.onUp);
  }

  reset(): void {
    this.stickPointer = null;
    this.jumpPointers.clear();
    this.stick = { ...this.stick, active: false };
    this.sink?.setSourceActions('stick', []);
    this.sink?.setSourceActions('touchJump', []);
    this.onStick({ ...this.stick });
  }

  dispose(): void {
    this.reset();
    this.root.removeEventListener('pointerdown', this.onDown);
    this.root.removeEventListener('pointermove', this.onMove);
    this.root.removeEventListener('pointerup', this.onUp);
    this.root.removeEventListener('pointercancel', this.onUp);
    this.root.removeEventListener('lostpointercapture', this.onUp);
    this.sink = undefined;
  }
}
