// Pixel font recycled from Iluminary: 5 rows, variable width, uppercase.
// Every text in the game is drawn with it, so letters keep the pixel-art rule.

const glyphs: Record<string, readonly string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '#.#', '.##'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'],
  '0': ['.#.', '#.#', '#.#', '#.#', '.#.'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  ' ': ['..', '..', '..', '..', '..'],
  '.': ['.', '.', '.', '.', '#'],
  ',': ['..', '..', '..', '.#', '#.'],
  ':': ['.', '#', '.', '#', '.'],
  '!': ['#', '#', '#', '.', '#'],
  '¡': ['#', '.', '#', '#', '#'],
  '?': ['##.', '..#', '.#.', '...', '.#.'],
  '¿': ['.#.', '...', '.#.', '#..', '.##'],
  '-': ['...', '...', '###', '...', '...'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
  '(': ['.#', '#.', '#.', '#.', '.#'],
  ')': ['#.', '.#', '.#', '.#', '#.'],
  "'": ['#', '#', '.', '.', '.'],
  '%': ['#.#', '..#', '.#.', '#..', '#.#'],
  x: ['...', '#.#', '.#.', '#.#', '...'],
  '<': ['..#', '.#.', '#..', '.#.', '..#'],
  '>': ['#..', '.#.', '..#', '.#.', '#..'],
  '*': ['...', '#.#', '.#.', '#.#', '...'],
  // Additions for Every Day a New Day: heart, middle dot and the cat's bell.
  '♥': ['.#.#.', '#####', '#####', '.###.', '..#..'],
  '·': ['.', '.', '#', '.', '.'],
  '¤': ['..#..', '.###.', '.###.', '#####', '..#..'],
  '=': ['...', '###', '...', '###', '...'],
};

const accents: Record<string, string> = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U', Ü: 'U' };

export const FONT_HEIGHT = 5;
export const LINE_HEIGHT = 8;

interface Glyph {
  readonly rows: readonly string[];
  readonly accent: 'acute' | 'tilde' | null;
}

const fallback = glyphs['?'] ?? ['#'];

function glyphOf(char: string): Glyph {
  if (char === 'Ñ') return { rows: glyphs.N ?? fallback, accent: 'tilde' };
  const base = accents[char];
  if (base) return { rows: glyphs[base] ?? fallback, accent: 'acute' };
  return { rows: glyphs[char] ?? fallback, accent: null };
}

function normalize(text: string): string {
  return text
    .replace(/×/g, 'x')
    .toUpperCase()
    .replace(/X(?=\d)/g, 'x');
}

export function textWidth(text: string, scale = 1): number {
  let width = 0;
  for (const char of normalize(text)) width += ((glyphOf(char).rows[0]?.length ?? 1) + 1) * scale;
  return Math.max(0, width - scale);
}

export interface PixelTarget {
  fillStyle: string | CanvasGradient | CanvasPattern;
  fillRect(x: number, y: number, width: number, height: number): void;
}

function paint(
  g: PixelTarget,
  text: string,
  x: number,
  y: number,
  color: string,
  s: number,
): number {
  g.fillStyle = color;
  let cx = Math.round(x);
  const cy = Math.round(y);
  for (const char of text) {
    const { rows, accent } = glyphOf(char);
    const width = rows[0]?.length ?? 1;
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c += 1)
        if (row[c] === '#') g.fillRect(cx + c * s, cy + r * s, s, s);
    });
    const mid = Math.floor(width / 2);
    if (accent === 'acute') g.fillRect(cx + mid * s, cy - 2 * s, s, s);
    if (accent === 'tilde') {
      g.fillRect(cx, cy - 2 * s, s, s);
      g.fillRect(cx + s, cy - s, s, s);
      g.fillRect(cx + 2 * s, cy - 2 * s, s, s);
    }
    cx += (width + 1) * s;
  }
  return cx;
}

export function drawText(
  g: PixelTarget,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
  shadow: string | null = null,
): number {
  const normalized = normalize(text);
  if (shadow) paint(g, normalized, x + scale, y + scale, shadow, scale);
  return paint(g, normalized, x, y, color, scale);
}

export function drawTextCentered(
  g: PixelTarget,
  text: string,
  cx: number,
  y: number,
  color: string,
  scale = 1,
  shadow: string | null = null,
): void {
  drawText(g, text, Math.round(cx - textWidth(text, scale) / 2), y, color, scale, shadow);
}

/** Splits text into lines that fit `maxWidth` pixels. */
export function wrapText(text: string, maxWidth: number, scale = 1): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, scale) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}
