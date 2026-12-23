import { drawText, FONT_HEIGHT, LINE_HEIGHT, textWidth, wrapText } from './pixelFont';

// Menus and cards are DOM for accessibility, but their letters are drawn with the
// pixel font on a canvas so text keeps the same pixel grid as the game.
// The words stay in a visually hidden span for screen readers and tests.

const TOP_PAD = 2; // room for accents
const SHADOW = '#10121c';

function parts(element: HTMLElement): { label: HTMLSpanElement; canvas: HTMLCanvasElement } {
  let label = element.querySelector<HTMLSpanElement>(':scope > .pixel-label');
  let canvas = element.querySelector<HTMLCanvasElement>(':scope > canvas.pixel-text');
  if (!label || !canvas) {
    element.textContent = '';
    label = element.ownerDocument.createElement('span');
    label.className = 'pixel-label';
    canvas = element.ownerDocument.createElement('canvas');
    canvas.className = 'pixel-text';
    canvas.setAttribute('aria-hidden', 'true');
    element.append(label, canvas);
  }
  return { label, canvas };
}

function render(element: HTMLElement): void {
  const text = element.dataset.pixelText ?? '';
  const { canvas } = parts(element);
  const scale = Math.max(1, Math.round(Number(element.dataset.pixel) || 2));
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  const color = element.dataset.pixelColor ?? style?.color ?? '#fff1d0';
  const shadow = element.dataset.pixelShadow === 'none' ? null : SHADOW;
  const wraps = element.dataset.pixelWrap !== undefined;
  // Measure the box without the old drawing so a wide canvas never props it open.
  if (wraps) canvas.style.display = 'none';
  const available = Math.floor(element.clientWidth / scale) - 1;
  canvas.style.display = '';
  const lines = wraps && available > 8 ? wrapText(text, available) : text.split('\n');
  const width = Math.max(1, ...lines.map((line) => textWidth(line))) + 1;
  const height = TOP_PAD + (lines.length - 1) * LINE_HEIGHT + FONT_HEIGHT + 1;
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width * scale}px`;
  canvas.style.height = `${height * scale}px`;
  const g = canvas.getContext('2d');
  if (!g) return;
  const centered = style?.textAlign === 'center';
  lines.forEach((line, row) => {
    const x = centered ? Math.floor((width - 1 - textWidth(line)) / 2) : 0;
    drawText(g, line, x, TOP_PAD + row * LINE_HEIGHT, color, 1, shadow);
  });
}

/** Sets the words of a `[data-pixel]` element and redraws it. */
export function setPixelText(element: HTMLElement, text: string): void {
  element.dataset.pixelText = text;
  parts(element).label.textContent = text;
  render(element);
}

/** Converts every `[data-pixel]` element under `root` the first time, then redraws all. */
export function refreshPixelText(root: ParentNode): void {
  for (const element of root.querySelectorAll<HTMLElement>('[data-pixel]')) {
    if (element.dataset.pixelText === undefined) {
      setPixelText(element, (element.textContent ?? '').trim().replace(/\s+/g, ' '));
    } else if (element.offsetParent !== null) {
      render(element);
    }
  }
}
