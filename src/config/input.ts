import type { GamepadConfig, KeyboardConfig } from '../modules/input';

// Diagnostic mappings; production remapping and menu context are future work.
export const keyboardConfig: KeyboardConfig = {
  KeyA: 'moveLeft',
  ArrowLeft: 'moveLeft',
  KeyD: 'moveRight',
  ArrowRight: 'moveRight',
  Space: 'jump',
  Escape: 'pause',
  Enter: 'confirm',
};

export const gamepadConfig: GamepadConfig = {
  deadZone: 0.2,
  axis: 0,
  buttons: {
    moveLeft: [14],
    moveRight: [15],
    jump: [0],
    pause: [9],
    confirm: [1],
  },
};

// Campaign keys, matching Iluminary: arrows or WASD, Space/Z/K/W/Up to jump, Esc or P to pause.
export const campaignKeyboardConfig: KeyboardConfig = {
  ...keyboardConfig,
  ArrowUp: 'jump',
  KeyW: 'jump',
  KeyZ: 'jump',
  KeyK: 'jump',
  KeyP: 'pause',
};

export const campaignPlayerConfig = {
  jumpBufferMs: 120,
  apexGravityScale: 0.55,
  apexSpeed: 45,
  fallGravityScale: 1.2,
} as const;
