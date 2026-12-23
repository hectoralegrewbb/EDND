import type { PixelPen } from './pixelPen';
import { hudColors, ink } from './cavePalette';

export const GRIP_SEGMENTS = 6;
export const GRIP_SEGMENT = { width: 18, height: 8, gap: 2 } as const;

/** Bevelled HUD strip that holds hearts and the grip meter. */
export function drawHudPanel(pen: PixelPen): void {
  const { width, height } = pen;
  pen.rect(1, 1, width - 2, height - 2, hudColors.panel);
  pen.rect(2, 1, width - 4, 1, hudColors.bevel);
  pen.rect(1, 2, 1, height - 4, hudColors.bevel);
  pen.rect(2, height - 2, width - 4, 1, hudColors.shade);
  pen.rect(width - 2, 2, 1, height - 4, hudColors.shade);
  pen.outline(ink);
}

/** Recessed slot behind the grip segments. */
export function drawGripFrame(pen: PixelPen): void {
  const { width, height } = pen;
  pen.rect(1, 1, width - 2, height - 2, hudColors.shade);
  pen.rect(1, height - 2, width - 2, 1, hudColors.bevel);
  pen.outline(ink);
}

export type GripLook = 'empty' | 'full' | 'low';

/** One grip segment; `fill` is how many of its columns are lit. */
export function drawGripSegment(pen: PixelPen, look: GripLook): void {
  const { width, height } = pen;
  const base =
    look === 'empty'
      ? hudColors.gripEmpty
      : look === 'low'
        ? hudColors.gripLow
        : hudColors.gripFull;
  const light =
    look === 'empty'
      ? hudColors.gripEmpty
      : look === 'low'
        ? hudColors.gripLowLight
        : hudColors.gripFullLight;
  pen.rect(0, 0, width, height, base);
  pen.rect(0, 0, width, 2, light);
}
