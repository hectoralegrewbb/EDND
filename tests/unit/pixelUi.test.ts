import { describe, expect, it } from 'vitest';
import { formatTime } from '../../src/modules/presentation/ui/hudArt';
import { drawText, textWidth, wrapText } from '../../src/modules/presentation/ui/pixelFont';

function recorder() {
  const cells = new Set<string>();
  return {
    cells,
    target: {
      fillStyle: '' as string | CanvasGradient | CanvasPattern,
      fillRect(x: number, y: number, width: number, height: number) {
        // Every stroke of the font is one whole pixel at scale 1.
        expect([width, height]).toEqual([1, 1]);
        expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
        cells.add(`${x},${y}`);
      },
    },
  };
}

describe('pixel font', () => {
  it('draws whole pixels only, accents and Spanish signs included', () => {
    const { target, cells } = recorder();
    const end = drawText(target, '¡Cascabel! ¿Sí? Ñandú · ♥ ¤ 1/21', 0, 2, '#fff');
    expect(end).toBe(textWidth('¡Cascabel! ¿Sí? Ñandú · ♥ ¤ 1/21') + 1);
    expect(cells.size).toBeGreaterThan(100);
  });

  it('wraps by measured width', () => {
    const lines = wrapText('Un salto de fe. Siete mundos. Un gato perdido.', 60);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(textWidth(line)).toBeLessThanOrEqual(60);
  });

  it('formats the clock as minutes, seconds and tenths', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(42_370)).toBe('0:42.3');
    expect(formatTime(125_900)).toBe('2:05.9');
  });
});
