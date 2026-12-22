export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface SafeAreaInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export type ViewportOrientation = 'portrait' | 'landscape' | 'square';
export type ViewportScaleMode = 'integer' | 'fractional' | 'unavailable';

export interface ViewportConfig {
  readonly logicalSize: Size;
  readonly preferIntegerScale: boolean;
}

export interface ViewportEnvironment {
  readonly container: Size;
  readonly viewport: Size;
  readonly devicePixelRatio: number;
  readonly safeArea: SafeAreaInsets;
}

export interface ViewportScale {
  readonly factor: number;
  readonly mode: ViewportScaleMode;
  readonly displaySize: Size;
}

export interface ViewportMetrics extends ViewportEnvironment, ViewportScale {
  readonly logicalSize: Size;
  readonly orientation: ViewportOrientation;
}

export type ViewportListener = (metrics: ViewportMetrics) => void;

/** Measurement and subscription boundary; replaceable without DOM or Phaser. */
export interface ViewportSource {
  read(): ViewportEnvironment;
  subscribe(listener: () => void): () => void;
}
