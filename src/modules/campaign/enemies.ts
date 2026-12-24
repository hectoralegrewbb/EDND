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

export type EnemyMode =
  | 'walk'
  | 'idle'
  | 'alert'
  | 'charge'
  | 'dizzy'
  | 'hop'
  | 'shell'
  | 'fly'
  | 'dive'
  | 'return'
  | 'swoop'
  | 'tired'
  | 'rise'
  | 'dead';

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
  /** Time before the enemy can notice Elio and act again. */
  cooldownMs: number;
  targetX: number;
  targetY: number;
}

export interface EnemyContext {
  readonly playerX: number;
  readonly playerY: number;
  readonly stepMs: number;
  readonly worldWidth: number;
  readonly spawnFireball: (x: number, y: number, vx: number) => void;
  /** Rock at a point, in world units; flyers stop their dive before it. */
  readonly isSolid?: (x: number, y: number) => boolean;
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
    cooldownMs: 600,
    targetX: spawn.x,
    targetY: homeY,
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

/** Moves along the walk span. Returns true when an end was reached this step. */
function patrol(enemy: EnemyState, speed: number, dt: number): boolean {
  enemy.x += enemy.dir * speed * dt;
  const right = enemy.maxX - enemy.width;
  if (enemy.x <= enemy.minX) {
    enemy.x = enemy.minX;
    enemy.dir = 1;
    return true;
  }
  if (enemy.x >= right) {
    enemy.x = right;
    enemy.dir = -1;
    return true;
  }
  return false;
}

function setMode(enemy: EnemyState, mode: EnemyMode): void {
  enemy.mode = mode;
  enemy.modeMs = 0;
}

/** Ground walkers stop for a moment at each end, look around, then turn. */
function stroll(enemy: EnemyState, speed: number, dt: number, pauseMs: number): void {
  if (enemy.mode === 'idle') {
    if (enemy.modeMs >= pauseMs) setMode(enemy, 'walk');
    return;
  }
  if (patrol(enemy, speed, dt) && pauseMs > 0) setMode(enemy, 'idle');
}

/** Elio is on the same ledge band, in front of the enemy (or right next to it). */
function seesOnGround(enemy: EnemyState, dx: number, dy: number, range: number): boolean {
  if (Math.abs(dy) > 28 || Math.abs(dx) > range) return false;
  const centre = enemy.x + enemy.width / 2;
  const inSpan = centre + dx >= enemy.minX - 8 && centre + dx <= enemy.maxX + 8;
  return inSpan && (dx * enemy.dir >= 0 || Math.abs(dx) < 24);
}

/**
 * Chargers see Elio, crouch for a beat (the tell), dash to the end of their
 * ledge and stay dizzy for a moment, which is the time to stomp them.
 */
function stepCharger(
  enemy: EnemyState,
  dx: number,
  dy: number,
  dt: number,
  chase: number,
  walk: number,
): void {
  switch (enemy.mode) {
    case 'alert':
      if (enemy.modeMs >= 380) setMode(enemy, 'charge');
      return;
    case 'charge':
      if (patrol(enemy, chase, dt) || enemy.modeMs >= 1600) setMode(enemy, 'dizzy');
      return;
    case 'dizzy':
      if (enemy.modeMs >= 800) {
        setMode(enemy, 'walk');
        enemy.cooldownMs = 900;
      }
      return;
    default:
      if (enemy.cooldownMs <= 0 && seesOnGround(enemy, dx, dy, 72)) {
        enemy.dir = dx < 0 ? -1 : 1;
        setMode(enemy, 'alert');
        return;
      }
      stroll(enemy, walk, dt, 500);
  }
}

/**
 * Flyers drift on their beat; when Elio passes below they stop, shake and dive
 * at where he was, then climb back home.
 */
function stepFlyer(
  enemy: EnemyState,
  ctx: EnemyContext,
  dx: number,
  dy: number,
  dt: number,
  speed: number,
): void {
  switch (enemy.mode) {
    case 'alert':
      enemy.y = enemy.homeY + (Math.floor(enemy.modeMs / 60) % 2);
      if (enemy.modeMs >= 420) setMode(enemy, 'dive');
      return;
    case 'dive': {
      const tx = enemy.targetX - enemy.width / 2;
      const ty = Math.min(enemy.targetY, enemy.homeY + 110);
      const ddx = tx - enemy.x;
      const ddy = ty - enemy.y;
      const length = Math.hypot(ddx, ddy) || 1;
      const step = Math.min(length, 150 * dt);
      const nx = enemy.x + (ddx / length) * step;
      const ny = enemy.y + (ddy / length) * step;
      const blocked =
        ctx.isSolid?.(nx + enemy.width / 2, ny + enemy.height) ||
        ctx.isSolid?.(nx + 1, ny + enemy.height / 2) ||
        ctx.isSolid?.(nx + enemy.width - 1, ny + enemy.height / 2);
      if (!blocked) {
        enemy.x = nx;
        enemy.y = ny;
      }
      if (blocked || length < 2 || enemy.modeMs >= 1200) setMode(enemy, 'return');
      return;
    }
    case 'return': {
      const ddx = enemy.homeX - enemy.width / 2 - enemy.x;
      const ddy = enemy.homeY - enemy.y;
      const length = Math.hypot(ddx, ddy) || 1;
      const step = Math.min(length, 60 * dt);
      enemy.x += (ddx / length) * step;
      enemy.y += (ddy / length) * step;
      if (length < 2) {
        setMode(enemy, 'fly');
        enemy.cooldownMs = 2200;
      }
      return;
    }
    default:
      patrol(enemy, speed, dt);
      enemy.y = enemy.homeY + Math.round(Math.sin(enemy.clockMs / 260) * 6);
      if (enemy.cooldownMs <= 0 && dy > 16 && dy < 110 && Math.abs(dx) < 44) {
        enemy.targetX = enemy.x + enemy.width / 2 + dx;
        enemy.targetY = enemy.y + dy;
        enemy.dir = dx < 0 ? -1 : 1;
        setMode(enemy, 'alert');
      }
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
  enemy.cooldownMs = Math.max(0, enemy.cooldownMs - ctx.stepMs);
  switch (enemy.kind) {
    case 'hopper': {
      // Hops more often, and towards Elio, once it has seen him.
      const sees = seesOnGround(enemy, dx, dy, 80);
      if (sees && enemy.mode !== 'hop') enemy.dir = dx < 0 ? -1 : 1;
      if (!hop(enemy, dt, sees ? 190 : 170, sees ? 850 : 1500)) stroll(enemy, stats.speed, dt, 300);
      else if (enemy.mode === 'hop') patrol(enemy, stats.speed * (sees ? 2.2 : 1), dt);
      break;
    }
    case 'heavyBoss':
      if (!hop(enemy, dt, 200, 2600)) patrol(enemy, stats.speed, dt);
      break;
    case 'chaser':
    case 'beetleBoss':
      stepCharger(enemy, dx, dy, dt, stats.chase ?? stats.speed * 2, stats.speed);
      break;
    case 'crawler': {
      // Scuttles faster towards Elio when he is close on its ledge.
      const near = enemy.mode !== 'idle' && seesOnGround(enemy, dx, dy, 56);
      if (near) enemy.dir = dx < 0 ? -1 : 1;
      stroll(enemy, near ? stats.speed * 1.7 : stats.speed, dt, 600);
      break;
    }
    case 'armored':
    case 'heavy': {
      // Turns to face Elio and pushes forward slowly, shield first.
      if (seesOnGround(enemy, dx, dy, 88) && Math.abs(dx) > 6) enemy.dir = dx < 0 ? -1 : 1;
      stroll(enemy, stats.speed, dt, 700);
      break;
    }
    case 'snail':
      if (enemy.mode === 'shell') {
        if (enemy.modeMs >= 2000) setMode(enemy, 'walk');
      } else {
        stroll(enemy, stats.speed, dt, 900);
      }
      break;
    case 'flyer':
      stepFlyer(enemy, ctx, dx, dy, dt, stats.speed);
      break;
    case 'ethereal':
      // Drifts towards Elio while it is solid, away from home only a little.
      if (Math.abs(dx) < 90 && Math.abs(dy) < 70 && isTangible(enemy)) enemy.dir = dx < 0 ? -1 : 1;
      patrol(enemy, stats.speed, dt);
      enemy.y = enemy.homeY + Math.round(Math.sin(enemy.clockMs / 260) * 6);
      break;
    case 'wraithBoss': {
      if (enemy.mode === 'alert') {
        if (enemy.modeMs >= 500) setMode(enemy, 'charge');
      } else if (enemy.mode === 'charge') {
        patrol(enemy, 110, dt);
        if (enemy.modeMs >= 600) {
          setMode(enemy, 'fly');
          enemy.cooldownMs = 2600;
        }
      } else {
        if (Math.abs(dx) > 4) enemy.dir = dx < 0 ? -1 : 1;
        patrol(enemy, stats.speed, dt);
        if (enemy.cooldownMs <= 0 && Math.abs(dy) < 40 && isTangible(enemy))
          setMode(enemy, 'alert');
      }
      enemy.y = enemy.homeY + Math.round(Math.sin(enemy.clockMs / 400) * 10);
      break;
    }
    case 'dragonBoss':
      stepDragon(enemy, ctx, dt);
      break;
    default:
      stroll(enemy, stats.speed, dt, 600);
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
