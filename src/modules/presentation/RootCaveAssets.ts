import type { HealthSnapshot } from '../combat';
import type { PlayerSnapshot } from '../player';

export const ROOT_CAVE_RENDER_SCALE = 2;
export const ELIO_ATLAS_KEY = 'elio-concept-v2';
export const ELIO_FRAME_WIDTH = 40;
export const ELIO_FRAME_HEIGHT = 48;

export function selectElioFrame(
  player: PlayerSnapshot,
  health: HealthSnapshot | undefined,
  ticks: number,
): number {
  if (health?.dead) return 15;
  if ((health?.invulnerabilityRemainingMs ?? 0) > 800) return 14;
  if (player.wallSliding) return 12;
  if (player.wallJumping) return 13;
  if (player.state === 'jumping') return 10;
  if (player.state === 'falling') return 11;
  if (player.state === 'running') return 4 + (Math.floor(ticks / 5) % 6);
  return Math.floor(ticks / 16) % 4;
}
