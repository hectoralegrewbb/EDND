import { describe, expect, it } from 'vitest';
import { pixelFrames, pixelPalette } from '../../src/modules/presentation/RootCavePixels';

describe('root cave native pixel art', () => {
  it('uses complete native frames with defined palette entries', () => {
    for (const [key, frame] of Object.entries(pixelFrames)) {
      const width = key === 'heart' ? 8 : 16;
      const height = key === 'heart' ? 8 : key.startsWith('larva') || key === 'tile' ? 16 : 24;
      expect(frame.length).toBe(height);
      for (const row of frame) {
        expect(row.length).toBe(width);
        expect([...row].every((pixel) => pixel === '.' || pixelPalette[pixel] !== undefined)).toBe(
          true,
        );
      }
    }
  });
});
