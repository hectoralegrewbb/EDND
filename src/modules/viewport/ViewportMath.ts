import type {
  Size,
  ViewportConfig,
  ViewportEnvironment,
  ViewportMetrics,
  ViewportOrientation,
  ViewportScale,
} from './ViewportTypes';

export function validateLogicalSize(size: Size): void {
  if (
    !Number.isSafeInteger(size.width) ||
    !Number.isSafeInteger(size.height) ||
    size.width <= 0 ||
    size.height <= 0
  ) {
    throw new RangeError('Logical viewport dimensions must be positive safe integers');
  }
}

function nonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function normalizeSize(size: Size): Size {
  return Object.freeze({
    width: nonNegative(size.width),
    height: nonNegative(size.height),
  });
}

export function getOrientation(size: Size): ViewportOrientation {
  if (size.width === size.height) return 'square';
  return size.width > size.height ? 'landscape' : 'portrait';
}

/** Scale presentation in CSS pixels, not the logical canvas or physics. */
export function calculateScale(available: Size, config: ViewportConfig): ViewportScale {
  validateLogicalSize(config.logicalSize);
  const width = nonNegative(available.width);
  const height = nonNegative(available.height);
  const fit = Math.min(width / config.logicalSize.width, height / config.logicalSize.height);

  if (fit <= 0) {
    return Object.freeze({
      factor: 0,
      mode: 'unavailable',
      displaySize: Object.freeze({ width: 0, height: 0 }),
    });
  }

  const factor = config.preferIntegerScale && fit >= 1 ? Math.floor(fit) : fit;
  return Object.freeze({
    factor,
    mode: Number.isInteger(factor) ? 'integer' : 'fractional',
    displaySize: Object.freeze({
      width: config.logicalSize.width * factor,
      height: config.logicalSize.height * factor,
    }),
  });
}

export function calculateMetrics(
  environment: ViewportEnvironment,
  config: ViewportConfig,
): ViewportMetrics {
  const container = normalizeSize(environment.container);
  const viewport = normalizeSize(environment.viewport);
  const dpr = environment.devicePixelRatio;
  return Object.freeze({
    container,
    viewport,
    devicePixelRatio: Number.isFinite(dpr) && dpr > 0 ? dpr : 1,
    safeArea: Object.freeze({
      top: nonNegative(environment.safeArea.top),
      right: nonNegative(environment.safeArea.right),
      bottom: nonNegative(environment.safeArea.bottom),
      left: nonNegative(environment.safeArea.left),
    }),
    logicalSize: Object.freeze({ ...config.logicalSize }),
    orientation: getOrientation(viewport),
    ...calculateScale(container, config),
  });
}
