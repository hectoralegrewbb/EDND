import { drawText, textWidth } from './pixelFont';
import type { PixelTarget } from './pixelFont';

// In-game HUD drawn on its own small canvas, one canvas pixel per world pixel,
// so hearts, numbers and icons sit on the same grid as Elio.

export const HUD_HEIGHT = 17;

export interface HudState {
  readonly hearts: number;
  readonly maxHearts: number;
  readonly where: string;
  readonly timeMs: number;
  readonly bells: number;
  readonly bellsTotal: number;
  /** Whether this section's bell is already found (null in the prologue). */
  readonly sectionBell: boolean | null;
  /** Fireflies carried, or null where the world has none. */
  readonly light: number | null;
  readonly combo: number;
  /** Wall grip left, 0 to 5 segments, like the bar in the concept art. */
  readonly grip: number;
  /** Frames since the last heart change, for a short blink. */
  readonly hurtAge: number;
}

const colors = {
  ink: '#10121c',
  text: '#fff1d0',
  muted: '#a2acc1',
  heart: '#e96b49',
  heartHi: '#ffd078',
  heartEmpty: '#3a2c3a',
  gold: '#ffd078',
  goldDark: '#854541',
  light: '#9fe7ff',
};

const heartShape = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const bellShape = ['..#..', '.###.', '.###.', '.###.', '#####', '..#..'];

function stamp(g: PixelTarget, shape: readonly string[], x: number, y: number, color: string) {
  g.fillStyle = color;
  shape.forEach((row, r) => {
    for (let c = 0; c < row.length; c += 1) if (row[c] === '#') g.fillRect(x + c, y + r, 1, 1);
  });
}

/** Shape with a one-pixel dark outline, the HUD's only kind of shadow. */
function icon(g: PixelTarget, shape: readonly string[], x: number, y: number, fill: string) {
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const) {
    stamp(g, shape, x + dx, y + dy, colors.ink);
  }
  stamp(g, shape, x, y, fill);
}

export function formatTime(ms: number): string {
  const tenths = Math.floor(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor(tenths / 10) % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths % 10}`;
}

export function drawHud(g: CanvasRenderingContext2D, width: number, state: HudState): void {
  g.clearRect(0, 0, width, HUD_HEIGHT);
  // Row 1: hearts, then the clock on the right.
  const blink = state.hurtAge < 24 && Math.floor(state.hurtAge / 4) % 2 === 0;
  for (let i = 0; i < state.maxHearts; i += 1) {
    const x = 1 + i * 8;
    const full = i < state.hearts;
    icon(g, heartShape, x, 1, full ? colors.heart : colors.heartEmpty);
    if (full) {
      g.fillStyle = blink ? colors.text : colors.heartHi;
      g.fillRect(x + 1, 2, 1, 1);
    }
  }
  // Wall grip: five gold segments after the hearts.
  const barX = 1 + state.maxHearts * 8 + 2;
  g.fillStyle = colors.ink;
  g.fillRect(barX - 1, 2, 5 * 4 + 1, 5);
  for (let i = 0; i < 5; i += 1) {
    g.fillStyle = i < state.grip ? colors.gold : colors.heartEmpty;
    g.fillRect(barX + i * 4, 3, 3, 3);
  }
  const clock = formatTime(state.timeMs);
  drawText(g, clock, width - 1 - textWidth(clock), 2, colors.text, 1, colors.ink);

  // Row 2: where we are, this section's bell, light and combo.
  let x = 1;
  x = drawText(g, state.where, x, 10, colors.muted, 1, colors.ink) + 3;
  if (state.sectionBell !== null) {
    icon(g, bellShape, x, 9, state.sectionBell ? colors.gold : colors.heartEmpty);
    x += 7;
    x = drawText(g, `${state.bells}/${state.bellsTotal}`, x, 10, colors.gold, 1, colors.ink) + 3;
  }
  if (state.light !== null) {
    g.fillStyle = colors.ink;
    g.fillRect(x - 1, 10, 5, 5);
    g.fillStyle = state.light > 0 ? colors.light : colors.heartEmpty;
    g.fillRect(x, 11, 3, 3);
    x = drawText(g, `${state.light}`, x + 5, 10, colors.light, 1, colors.ink) + 3;
  }
  if (state.combo >= 2) {
    const label = `x${state.combo}`;
    drawText(g, label, width - 1 - textWidth(label), 10, colors.gold, 1, colors.ink);
  }
}
