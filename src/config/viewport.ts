import type { ViewportConfig } from '../modules/viewport';

// Diagnostic only. The production gameplay resolution is not approved yet.
export const viewportConfig: ViewportConfig = {
  logicalSize: { width: 160, height: 160 },
  preferIntegerScale: true,
};
