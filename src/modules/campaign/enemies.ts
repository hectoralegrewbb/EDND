import type { EnemyKind, EnemySpawn, Rect } from './CampaignTypes';
import { CELL } from './CampaignTypes';
import { isFlying } from './sectionBuilder';

interface EnemyStats {
  readonly width: number;
  readonly height: number;
  readonly hp: number;
  readonly speed: number;
  readonly chase?: number;
  readonly glow?: boolean;
  readonly boss?: boolean;
}

export const enemyStats: Record<EnemyKind, EnemyStats> = {
  crawler: { width: 12, height: 8, hp: 1, speed: 20 },
  worm: { width: 8, height: 12, hp: 1, speed: 0 },
  hopper: { width: 12, height: 10, hp: 1, speed: 22 },
  flyer: { width: 10, height: 8, hp: 1, speed: 30 },
  chaser: { width: 12, height: 10, hp: 1, speed: 22, chase: 48 },
  glowSlug: { width: 12, height: 8, hp: 1, speed: 12, glow: true },
  armored: { width: 14, height: 12, hp: 2, speed: 18 },
  heavy: { width: 20, height: 16, hp: 3, speed: 12 },
  snail: { width: 14, height: 12, hp: 2, speed: 10 },
  fireBug: { width: 12, height: 10, hp: 1, speed: 24, glow: true },
  ethereal: { width: 12, height: 12, hp: 1, speed: 18, glow: true },
  beetleBoss: { width: 28, height: 18, hp: 3, speed: 30, chase: 80, boss: true },
  heavyBoss: { width: 32, height: 22, hp: 4, speed: 16, boss: true },
  wraithBoss: { width: 26, height: 22, hp: 3, speed: 26, glow: true, boss: true },
  dragonBoss: { width: 36, height: 20, hp: 3, speed: 60, glow: true, boss: true },
};

export type EnemyMode = 'walk' | 'hop' | 'shell' | 'fly' | 'swoop' | 'tired' | 'rise' | 'dead';

export interface EnemyState {
  readonly id: string;
  readonly kind: EnemyKind;
  readonly boss: boolean;
  readonly glow: boolean;
  readonly width: number;
  readonly height: number;
  readonly maxHp: number;
  readonly floorY: number;
  readonly homeX: number;
  readonly homeY: number;
  readonly minX: number;
  readonly maxX: number;
  x: number;
  y: number;
  dir: -1 | 1;
  hp: number;
  mode: EnemyMode;
  modeMs: number;
  clockMs: number;
  hopVy: number;
  hurtMs: number;
  volley: number;
  fireMs: number;
}

export interface EnemyContext {
  readonly playerX: number;
  readonly playerY: number;
  readonly stepMs: number;
  readonly worldWidth: number;
  readonly spawnFireball: (x: number, y: number, vx: number) => void;
}

const HOP_GRAVITY = 700;

export function createEnemy(spawn: EnemySpawn): EnemyState {
  const stats = enemyStats[spawn.kind];
  const flying = isFlying(spawn.kind);
  const homeY = flying
    ? spawn.kind === 'dragonBoss'
      ? spawn.y - 72
      : spawn.kind === 'wraithBoss'
        ? spawn.y - 44
        : spawn.y - CELL / 2 - stats.height / 2
    : spawn.y - stats.height;
  const minX = flying ? Math.max(CELL, spawn.x - 40) : spawn.minX;
  const maxX = flying ? spawn.x + 40 : spawn.maxX;
  const bossFlyer = spawn.kind === 'dragonBoss' || spawn.kind === 'wraithBoss';
  return {
    id: spawn.id,
    kind: spawn.kind,
    boss: stats.boss ?? false,
    glow: stats.glow ?? false,
    width: stats.width,
    height: stats.height,
    maxHp: stats.hp,
    floorY: spawn.y,
    homeX: spawn.x,
    homeY,
    minX: bossFlyer ? spawn.minX : minX,
    maxX: bossFlyer ? spawn.maxX : maxX,
    x: Math.round(spawn.x - stats.width / 2),
    y: homeY,
    dir: 1,
    hp: stats.hp,
    mode: flying ? 'fly' : 'walk',
    modeMs: 0,
    clockMs: (spawn.x * 37) % 1000,
    hopVy: 0,
    hurtMs: 0,
    volley: 0,
    fireMs: 0,
  };
}

/** Phase-cycling enemies: is the enemy solid to the player right now? */
export function isTangible(enemy: EnemyState): boolean {
  if (enemy.mode === 'dead') return false;
  if (enemy.kind === 'ethereal') return enemy.clockMs % 3000 < 1700;
  // Worms pop out of the ground for a while, then dig back in.
  if (enemy.kind === 'worm') return (enemy.clockMs + enemy.homeX * 37) % 2600 < 1400;
  if (enemy.kind === 'wraithBoss') return enemy.clockMs % 3200 < 1800;
  return true;
}

/** Fire bugs burn for part of their cycle; stomping them then hurts. */
export function isBurning(enemy: EnemyState): boolean {
  return enemy.kind === 'fireBug' && enemy.clockMs % 2800 < 1300;
}

export function isStompable(enemy: EnemyState): boolean {
  if (!isTangible(enemy) || enemy.hurtMs > 0) return false;
  if (enemy.kind === 'dragonBoss') return enemy.mode === 'tired';
  return true;
}

export function isHarmful(enemy: EnemyState): boolean {
  if (!isTangible(enemy) || enemy.hurtMs > 0) return false;
  return enemy.mode !== 'shell';
}

export function enemyRect(enemy: EnemyState): Rect {
  return { x: enemy.x, y: enemy.y, width: enemy.width, height: enemy.height };
}

function patrol(enemy: EnemyState, speed: number, dt: number): void {
  enemy.x += enemy.dir * speed * dt;
  const right = enemy.maxX - enemy.width;
  if (enemy.x <= enemy.minX) {
    enemy.x = enemy.minX;
    enemy.dir = 1;
  } else if (enemy.x >= right) {
    enemy.x = right;
    enemy.dir = -1;
  }
}

function hop(enemy: EnemyState, dt: number, impulse: number, periodMs: number): boolean {
  if (enemy.mode === 'hop') {
    enemy.hopVy += HOP_GRAVITY * dt;
    enemy.y += enemy.hopVy * dt;
    if (enemy.y >= enemy.homeY) {
      enemy.y = enemy.homeY;
      enemy.mode = 'walk';
      enemy.modeMs = 0;
    }
    return true;
  }
  if (enemy.modeMs >= periodMs) {
    enemy.mode = 'hop';
    enemy.hopVy = -impulse;
    enemy.modeMs = 0;
    return true;
  }
  return false;
}

function stepDragon(enemy: EnemyState, ctx: EnemyContext, dt: number): void {
  const floorTop = enemy.floorY - enemy.height;
  if (enemy.mode === 'fly') {
    patrol(enemy, 60, dt);
    enemy.y = enemy.homeY + Math.round(Math.sin(enemy.clockMs / 300) * 3);
    enemy.fireMs += ctx.stepMs;
    if (enemy.fireMs >= 1100) {
      enemy.fireMs = 0;
      enemy.volley += 1;
      const aim = Math.sign(ctx.playerX - (enemy.x + enemy.width / 2)) * 20;
      ctx.spawnFireball(enemy.x + enemy.width / 2, enemy.y + enemy.height, aim);
    }
    if (enemy.volley >= 6) {
      enemy.mode = 'swoop';
      enemy.modeMs = 0;
      enemy.volley = 0;
    }
  } else if (enemy.mode === 'swoop') {
    enemy.y = Math.min(floorTop, enemy.y + 120 * dt);
    if (enemy.y >= floorTop) {
      enemy.mode = 'tired';
      enemy.modeMs = 0;
    }
  } else if (enemy.mode === 'tired') {
    if (enemy.modeMs >= 2200) {
      enemy.mode = 'rise';
      enemy.modeMs = 0;
    }
  } else if (enemy.mode === 'rise') {
    enemy.y = Math.max(enemy.homeY, enemy.y - 90 * dt);
    if (enemy.y <= enemy.homeY) {
      enemy.mode = 'fly';
      enemy.modeMs = 0;
    }
  }
}

/** Advances one enemy by a fixed step. Returns false once it can be removed. */
export function stepEnemy(enemy: EnemyState, ctx: EnemyContext): boolean {
  const dt = ctx.stepMs / 1000;
  enemy.clockMs += ctx.stepMs;
  enemy.modeMs += ctx.stepMs;
  enemy.hurtMs = Math.max(0, enemy.hurtMs - ctx.stepMs);
  if (enemy.mode === 'dead') return enemy.modeMs < 400;
  const stats = enemyStats[enemy.kind];
  const dx = ctx.playerX - (enemy.x + enemy.width / 2);
  const dy = ctx.playerY - (enemy.y + enemy.height / 2);
  switch (enemy.kind) {
    case 'hopper':
      if (!hop(enemy, dt, 170, 1500)) patrol(enemy, stats.speed, dt);
      break;
    case 'heavyBoss':
      if (!hop(enemy, dt, 200, 2600)) patrol(enemy, stats.speed, dt);
      break;
    case 'chaser':
    case 'beetleBoss': {
      const chasing = Math.abs(dx) < 64 && Math.abs(dy) < 24;
      if (chasing) enemy.dir = dx < 0 ? -1 : 1;
      patrol(enemy, chasing ? (stats.chase ?? stats.speed) : stats.speed, dt);
      break;
    }
    case 'snail':
      if (enemy.mode === 'shell') {
        if (enemy.modeMs >= 2000) {
          enemy.mode = 'walk';
          enemy.modeMs = 0;
        }
      } else {
        patrol(enemy, stats.speed, dt);
      }
      break;
    case 'flyer':
    case 'ethereal':
      patrol(enemy, stats.speed, dt);
      enemy.y = enemy.homeY + Math.round(Math.sin(enemy.clockMs / 260) * 6);
      break;
    case 'wraithBoss': {
      if (Math.abs(dx) > 4) enemy.dir = dx < 0 ? -1 : 1;
      patrol(enemy, stats.speed, dt);
      enemy.y = enemy.homeY + Math.round(Math.sin(enemy.clockMs / 400) * 10);
      break;
    }
    case 'dragonBoss':
      stepDragon(enemy, ctx, dt);
      break;
    default:
      patrol(enemy, stats.speed, dt);
  }
  return true;
}

/** Applies a stomp. Returns whether the enemy was defeated. */
export function stompEnemy(enemy: EnemyState): boolean {
  if (enemy.kind === 'snail' && enemy.mode !== 'shell') {
    enemy.hp -= 1;
    if (enemy.hp > 0) {
      enemy.mode = 'shell';
      enemy.modeMs = 0;
      enemy.hurtMs = 300;
      return false;
    }
  } else {
    enemy.hp -= 1;
  }
  if (enemy.hp <= 0) {
    enemy.mode = 'dead';
    enemy.modeMs = 0;
    return true;
  }
  enemy.hurtMs = enemy.boss ? 800 : 300;
  if (enemy.kind === 'dragonBoss') {
    enemy.mode = 'rise';
    enemy.modeMs = 0;
  }
  return false;
}
