// One place for every vibration so the game "feels" consistent: short taps for
// small good things, rising pulses for rewards, double knocks for damage.

export const haptic = {
  pickup: 10,
  stomp: 15,
  bossStomp: 40,
  heal: [15, 25, 15],
  bell: [12, 40, 12, 40, 30],
  hurt: [40, 30, 40],
  death: [80, 40, 80],
  gate: [30, 50, 30],
  clear: 20,
  record: [20, 30, 20, 30, 60],
  ending: [30, 30, 30, 30, 120],
  menu: 6,
} as const satisfies Record<string, number | readonly number[]>;

export type HapticPattern = (typeof haptic)[keyof typeof haptic];

/** Stronger stomp buzz as a combo grows, capped so it never drones. */
export function stompPattern(combo: number, boss: boolean): number {
  return boss ? haptic.bossStomp : haptic.stomp + Math.min(combo, 4) * 5;
}

export function vibrate(enabled: boolean, pattern: HapticPattern | number): void {
  if (!enabled) return;
  try {
    navigator.vibrate?.(typeof pattern === 'number' ? pattern : [...pattern]);
  } catch {
    // Some browsers refuse vibration without a recent gesture.
  }
}
