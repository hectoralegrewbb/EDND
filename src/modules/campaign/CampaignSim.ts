import { HazardController } from '../hazards';
import type { HazardSnapshot } from '../hazards';
import { isStomp } from '../combat';
import type { Pickup, Rect, SectionLayout, TimedLook } from './CampaignTypes';
import {
  createEnemy,
  enemyRect,
  isBurning,
  isHarmful,
  isStompable,
  stepEnemy,
  stompEnemy,
} from './enemies';
import type { EnemyState } from './enemies';

export type CrumblePhase = 'solid' | 'shaking' | 'gone';

export interface CrumbleState extends Rect {
  readonly id: string;
  phase: CrumblePhase;
  timerMs: number;
}

export interface Projectile extends Rect {
  readonly id: string;
  readonly kind: 'spark' | 'fireball';
  vx: number;
  vy: number;
  x: number;
  y: number;
}

export type SimEvent =
  | {
      readonly type: 'stomp';
      readonly enemyId: string;
      readonly defeated: boolean;
      readonly boss: boolean;
      /** Stomps chained without touching the ground, this one included. */
      readonly combo: number;
    }
  | { readonly type: 'hurt'; readonly amount: number }
  | { readonly type: 'bounce'; readonly speed: number; readonly fromStomp: boolean }
  | { readonly type: 'pickup'; readonly pickup: Pickup }
  | { readonly type: 'gatesOpen' }
  | { readonly type: 'exit' }
  | { readonly type: 'cat' };

export interface PlayerStep {
  readonly before: Rect;
  readonly after: Rect;
  readonly grounded: boolean;
}

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

/**
 * Everything in a section except the player body: enemies, hazards, pickups,
 * crumbling rock, the boss gate and the exit. Pure logic, no Phaser.
 */
export class CampaignSim {
  readonly enemies: EnemyState[];
  readonly hazards: { readonly controller: HazardController; readonly look: TimedLook }[];
  readonly crumbles: CrumbleState[];
  readonly projectiles: Projectile[] = [];
  readonly pickups: Pickup[];
  private readonly sparkClock = new Map<string, number>();
  private projectileCount = 0;
  private gatesOpen: boolean;
  private finished = false;
  private combo = 0;

  constructor(readonly layout: SectionLayout) {
    this.enemies = layout.enemies.map(createEnemy);
    this.hazards = layout.timedHazards.map((config, index) => {
      const controller = new HazardController(config);
      const cycle =
        config.kind === 'timed' ? config.warningMs + config.activeMs + config.restMs : 0;
      if (cycle) controller.update(((index * 977) % cycle) + 1);
      return { controller, look: config.look };
    });
    this.crumbles = layout.crumbles.map((rect) => ({ ...rect, phase: 'solid', timerMs: 0 }));
    this.pickups = [...layout.pickups];
    for (const dropper of layout.sparks) this.sparkClock.set(dropper.id, dropper.offsetMs);
    this.gatesOpen = layout.gates.length === 0 || !this.enemies.some((enemy) => enemy.boss);
  }

  areGatesOpen(): boolean {
    return this.gatesOpen;
  }

  hazardSnapshots(): HazardSnapshot[] {
    return this.hazards.map((hazard) => hazard.controller.getSnapshot());
  }

  private isSolidAt(x: number, y: number): boolean {
    const { rows } = this.layout;
    const row = rows[Math.floor(y / 8)];
    const char = row?.[Math.floor(x / 8)];
    if (char === undefined) return true;
    if (char === 'X') return !this.gatesOpen;
    if (char === 'k') {
      const crumble = this.crumbles.find(
        (c) => x >= c.x && x < c.x + c.width && y >= c.y && y < c.y + c.height,
      );
      return crumble ? crumble.phase !== 'gone' : true;
    }
    return char === '#' || char === 'c';
  }

  private spawnProjectile(kind: Projectile['kind'], x: number, y: number, vx: number, vy: number) {
    this.projectileCount += 1;
    this.projectiles.push({
      id: `${kind}-${this.projectileCount}`,
      kind,
      x: x - 3,
      y,
      width: 6,
      height: 6,
      vx,
      vy,
    });
  }

  private stepCrumbles(player: PlayerStep, stepMs: number): void {
    const feet = player.after.y + player.after.height;
    for (const crumble of this.crumbles) {
      crumble.timerMs += stepMs;
      if (crumble.phase === 'solid') {
        const standing =
          player.grounded &&
          Math.abs(feet - crumble.y) < 1.5 &&
          player.after.x < crumble.x + crumble.width &&
          player.after.x + player.after.width > crumble.x;
        if (standing) {
          crumble.phase = 'shaking';
          crumble.timerMs = 0;
        }
      } else if (crumble.phase === 'shaking' && crumble.timerMs >= 450) {
        crumble.phase = 'gone';
        crumble.timerMs = 0;
      } else if (
        crumble.phase === 'gone' &&
        crumble.timerMs >= 3000 &&
        !overlaps(crumble, player.after)
      ) {
        crumble.phase = 'solid';
        crumble.timerMs = 0;
      }
    }
  }

  private stepProjectiles(stepMs: number): void {
    const dt = stepMs / 1000;
    for (const dropper of this.layout.sparks) {
      const clock = (this.sparkClock.get(dropper.id) ?? 0) + stepMs;
      if (clock >= dropper.periodMs) {
        this.spawnProjectile('spark', dropper.x, dropper.y, 0, 90);
        this.sparkClock.set(dropper.id, clock - dropper.periodMs);
      } else {
        this.sparkClock.set(dropper.id, clock);
      }
    }
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const shot = this.projectiles[i];
      if (!shot) continue;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      const hit = this.isSolidAt(shot.x + 3, shot.y + 6) || shot.y > this.layout.height;
      if (hit) this.projectiles.splice(i, 1);
    }
  }

  /** One fixed simulation step after the player body moved. */
  step(player: PlayerStep, stepMs: number): SimEvent[] {
    const events: SimEvent[] = [];
    if (this.finished) return events;
    const centreX = player.after.x + player.after.width / 2;
    const centreY = player.after.y + player.after.height / 2;
    this.stepCrumbles(player, stepMs);
    this.stepProjectiles(stepMs);
    for (const hazard of this.hazards) hazard.controller.update(stepMs);

    let damage = 0;
    let bounce = 0;
    let stomped = false;
    if (player.grounded) this.combo = 0;
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = this.enemies[i];
      if (!enemy) continue;
      const beforeX = enemy.x;
      const beforeY = enemy.y;
      const alive = stepEnemy(enemy, {
        playerX: centreX,
        playerY: centreY,
        stepMs,
        worldWidth: this.layout.width,
        spawnFireball: (x, y, vx) => this.spawnProjectile('fireball', x, y, vx, 110),
        isSolid: (x, y) => this.isSolidAt(x, y),
      });
      if (!alive) {
        this.enemies.splice(i, 1);
        continue;
      }
      const target = { x: beforeX, y: beforeY, width: enemy.width, height: enemy.height };
      const relative = {
        ...player.after,
        x: player.after.x - (enemy.x - beforeX),
        y: player.after.y - (enemy.y - beforeY),
      };
      if (isStompable(enemy) && isStomp(player.before, relative, target)) {
        if (isBurning(enemy)) {
          damage = Math.max(damage, 1);
          bounce = Math.max(bounce, 200);
          continue;
        }
        const defeated = stompEnemy(enemy);
        this.combo += 1;
        stomped = true;
        events.push({
          type: 'stomp',
          enemyId: enemy.id,
          defeated,
          boss: enemy.boss,
          combo: this.combo,
        });
        bounce = Math.max(bounce, 230);
        continue;
      }
      if (isHarmful(enemy) && overlaps(player.after, enemyRect(enemy)))
        damage = Math.max(damage, 1);
    }

    for (const hazard of this.layout.floorHazards) {
      if (!overlaps(player.after, hazard)) continue;
      damage = Math.max(damage, hazard.damage);
      if (hazard.bounce) bounce = Math.max(bounce, 260);
    }
    for (const hazard of this.hazards)
      damage = Math.max(damage, hazard.controller.damageAt(player.after));
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const shot = this.projectiles[i];
      if (shot && overlaps(player.after, shot)) {
        damage = Math.max(damage, 1);
        this.projectiles.splice(i, 1);
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = this.pickups[i];
      if (pickup && overlaps(player.after, pickup)) {
        this.pickups.splice(i, 1);
        events.push({ type: 'pickup', pickup });
      }
    }
    if (damage > 0) events.push({ type: 'hurt', amount: damage });
    if (bounce > 0)
      events.push({ type: 'bounce', speed: bounce, fromStomp: stomped && damage === 0 });

    if (!this.gatesOpen && !this.enemies.some((enemy) => enemy.boss && enemy.mode !== 'dead')) {
      this.gatesOpen = true;
      events.push({ type: 'gatesOpen' });
    }
    const { exit, cat } = this.layout;
    if (exit && overlaps(player.after, exit)) {
      this.finished = true;
      events.push({ type: 'exit' });
    } else if (cat && overlaps(player.after, cat)) {
      this.finished = true;
      events.push({ type: 'cat' });
    }
    return events;
  }
}
