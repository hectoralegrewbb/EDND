export interface VerticalCameraConfig {
  readonly worldHeight: number;
  readonly viewportHeight: number;
  readonly upperAnchor: number;
  readonly lowerAnchor: number;
}

export interface CameraSnapshot {
  readonly scrollY: number;
  readonly maxScrollY: number;
  readonly targetScreenY: number;
}
