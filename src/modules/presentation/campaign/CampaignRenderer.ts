import type Phaser from 'phaser';
import type { HealthSnapshot } from '../../combat';
import type { HazardSnapshot } from '../../hazards';
import type { PlayerConfig, PlayerSnapshot } from '../../player';
import type { CampaignSim, EnemyKind, EnemyState, SectionLayout, WorldTheme } from '../../campaign';
import { CELL, isBurning, isTangible } from '../../campaign';
import {
  ELIO_ATLAS_KEY,
  ELIO_FRAME_HEIGHT,
  ELIO_FRAME_WIDTH,
  ROOT_CAVE_RENDER_SCALE,
  selectElioFrame,
} from '../RootCaveAssets';

const S = ROOT_CAVE_RENDER_SCALE;

// Placeholder colours: one per enemy kind so each reads apart until real art lands.
const enemyColors: Record<EnemyKind, number> = {
  crawler: 0xd9998f,
  hopper: 0x87a653,
  flyer: 0x56c6ff,
  chaser: 0xe96b49,
  glowSlug: 0xa7f5cd,
  armored: 0x8a8f9e,
  heavy: 0x6a738d,
  snail: 0xc98d55,
  fireBug: 0xf5a34c,
  ethereal: 0xcb9fba,
  beetleBoss: 0xba4848,
  heavyBoss: 0x7a8199,
  wraithBoss: 0x866398,
  dragonBoss: 0x487cdb,
};

const hazardColors = {
  spikes: 0xd5d9e2,
  lava: 0xe96b49,
  blueLava: 0x56c6ff,
  steam: 0xd5d9e2,
  gas: 0xb5d97a,
  flame: 0xf5a34c,
} as const;

export interface RenderState {
  readonly player: PlayerSnapshot;
  readonly health: HealthSnapshot;
  readonly ticks: number;
  readonly lightRadius: number;
}

/**
 * Flat-shape placeholder renderer for every world. Everything is drawn in world
 * units on Graphics scaled by S, so shapes snap to whole art pixels.
 */
export class CampaignRenderer {
  private readonly terrain: Phaser.GameObjects.Graphics;
  private readonly actors: Phaser.GameObjects.Graphics;
  private readonly dark: Phaser.GameObjects.Graphics;
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly elio: Phaser.GameObjects.Image;

  static preload(scene: Phaser.Scene): void {
    if (scene.textures.exists(ELIO_ATLAS_KEY)) return;
    scene.load.spritesheet(
      ELIO_ATLAS_KEY,
      new URL('../assets/elio-atlas.png', import.meta.url).href,
      { frameWidth: ELIO_FRAME_WIDTH, frameHeight: ELIO_FRAME_HEIGHT },
    );
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layout: SectionLayout,
    private readonly theme: WorldTheme,
    private readonly config: PlayerConfig,
  ) {
    this.terrain = scene.add.graphics().setDepth(-10).setScale(S);
    this.actors = scene.add.graphics().setDepth(10).setScale(S);
    this.dark = scene.add.graphics().setDepth(30).setScale(S);
    this.glow = scene.add.graphics().setDepth(31).setScale(S);
    this.elio = scene.add.image(0, 0, ELIO_ATLAS_KEY, 0).setOrigin(0.5, 1).setDepth(20);
    this.drawTerrain();
  }

  private drawTerrain(): void {
    const g = this.terrain;
    const { width, height, rows } = this.layout;
    for (let y = 0; y < height; y += 64) {
      g.fillStyle((y / 64) % 2 === 0 ? this.theme.background : this.theme.backgroundAlt);
      g.fillRect(0, y, width, 64);
    }
    for (const solid of this.layout.solids) {
      g.fillStyle(this.theme.solid);
      g.fillRect(solid.x, solid.y, solid.width, solid.height);
    }
    // Lit top edge wherever air sits on rock.
    g.fillStyle(this.theme.solidTop);
    rows.forEach((line, row) => {
      for (let col = 0; col < line.length; col += 1) {
        const solid = line[col] === '#' || line[col] === 'c';
        const above = rows[row - 1]?.[col];
        if (solid && above !== undefined && above !== '#' && above !== 'c') {
          g.fillRect(col * CELL, row * CELL, CELL, 2);
        }
      }
    });
    for (const dropper of this.layout.sparks) {
      g.fillStyle(0xffd078);
      g.fillRect(dropper.x - 2, dropper.y - 2, 4, 2);
    }
    for (const hazard of this.layout.floorHazards) {
      g.fillStyle(hazardColors[hazard.kind]);
      if (hazard.kind === 'spikes') {
        for (let dx = 0; dx < hazard.width; dx += 4) {
          g.fillRect(hazard.x + dx + 1, hazard.y, 2, hazard.height);
          g.fillRect(hazard.x + dx, hazard.y + 2, 4, hazard.height - 2);
        }
      } else {
        g.fillRect(hazard.x, hazard.y, hazard.width, hazard.height);
        g.fillStyle(0xfff0a0);
        g.fillRect(hazard.x + 1, hazard.y, hazard.width - 2, 1);
      }
    }
  }

  private drawEnemy(enemy: EnemyState, g: Phaser.GameObjects.Graphics, ticks: number): void {
    if (enemy.mode === 'dead') {
      if (Math.floor(ticks / 3) % 2 === 0) return;
      g.fillStyle(0xfff1d0);
      g.fillRect(Math.round(enemy.x), Math.round(enemy.y + enemy.height - 3), enemy.width, 3);
      return;
    }
    const x = Math.round(enemy.x);
    const y = Math.round(enemy.y);
    const { width: w, height: h } = enemy;
    if (enemy.hurtMs > 0 && Math.floor(ticks / 3) % 2 === 0) return;
    let color = enemyColors[enemy.kind];
    if (isBurning(enemy)) color = Math.floor(ticks / 4) % 2 ? 0xff5a3c : 0xffd078;
    if (enemy.kind === 'dragonBoss' && enemy.mode === 'tired') color = 0x9fc4ff;
    if (!isTangible(enemy)) {
      g.lineStyle(1, color);
      g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      return;
    }
    g.fillStyle(color);
    g.fillRect(x, y, w, h);
    g.fillStyle(0x10121c, 0.35);
    g.fillRect(x, y + h - 2, w, 2);
    if (enemy.kind === 'snail' || enemy.kind === 'armored' || enemy.kind === 'heavy') {
      g.fillStyle(enemy.kind === 'snail' ? 0x854541 : 0x454c66);
      const shell = enemy.mode === 'shell' ? h : Math.ceil(h * 0.6);
      g.fillRect(x + 2, y + h - shell, w - 4, shell - 1);
    }
    if (enemy.mode !== 'shell') {
      const eyeX = enemy.dir === 1 ? x + w - 4 : x + 2;
      g.fillStyle(0xfff1d0);
      g.fillRect(eyeX, y + 2, 2, 2);
      g.fillStyle(0x10121c);
      g.fillRect(eyeX + (enemy.dir === 1 ? 1 : 0), y + 3, 1, 1);
    }
    if (enemy.boss) {
      for (let i = 0; i < enemy.maxHp; i += 1) {
        g.fillStyle(i < enemy.hp ? 0xe96b49 : 0x30354d);
        g.fillRect(x + w / 2 - enemy.maxHp * 3 + i * 6, y - 5, 4, 3);
      }
    }
  }

  private drawHazard(hazard: HazardSnapshot, look: keyof typeof hazardColors, ticks: number): void {
    const g = this.actors;
    const { x, y, width, height } = hazard;
    g.fillStyle(0x30354d);
    g.fillRect(x - 1, y + height - 2, width + 2, 2);
    if (hazard.phase === 'rest') return;
    if (hazard.phase === 'warning') {
      if (Math.floor(ticks / 8) % 2 === 0) {
        g.fillStyle(0xf5a34c);
        g.fillRect(x, y + height - 5, width, 3);
      }
      return;
    }
    g.fillStyle(hazardColors[look]);
    const wobble = Math.floor(ticks / 4) % 2;
    g.fillRect(x + wobble, y, width - wobble, height - 2);
  }

  private drawDarkness(state: RenderState): void {
    const g = this.dark;
    g.clear();
    if (this.theme.darkness <= 0) return;
    const view = this.scene.cameras.main;
    const top = Math.floor(view.scrollY / S) - 4;
    const bottom = top + Math.ceil(view.height / S) + 8;
    const width = this.layout.width;
    const cx = Math.round(state.player.x);
    const cy = Math.round(state.player.y);
    const r = state.lightRadius;
    g.fillStyle(0x05060a, this.theme.darkness);
    g.fillRect(0, top, width, Math.max(0, cy - r - top));
    g.fillRect(0, cy + r, width, Math.max(0, bottom - cy - r));
    for (let dy = -r; dy < r; dy += 2) {
      const half = Math.round(Math.sqrt(Math.max(0, r * r - (dy + 1) * (dy + 1))));
      g.fillRect(0, cy + dy, Math.max(0, cx - half), 2);
      g.fillRect(cx + half, cy + dy, Math.max(0, width - cx - half), 2);
    }
  }

  render(sim: CampaignSim, state: RenderState): void {
    const g = this.actors;
    const glow = this.glow;
    g.clear();
    glow.clear();
    const { ticks } = state;
    for (const crumble of sim.crumbles) {
      if (crumble.phase === 'gone') continue;
      const shake = crumble.phase === 'shaking' ? (Math.floor(ticks / 2) % 2 ? 1 : -1) : 0;
      g.fillStyle(this.theme.solid);
      g.fillRect(crumble.x + shake, crumble.y, crumble.width, crumble.height);
      g.fillStyle(0x10121c, 0.5);
      g.fillRect(crumble.x + shake + 3, crumble.y + 1, 1, 6);
    }
    if (!sim.areGatesOpen()) {
      for (const gate of this.layout.gates) {
        for (let x = gate.x; x < gate.x + gate.width; x += 8) {
          g.fillStyle(0x9b8a91);
          g.fillRect(x, gate.y, 8, gate.height);
          g.fillStyle(0x55374a);
          g.fillRect(x + 3, gate.y, 2, gate.height);
        }
      }
    }
    const { exit, cat } = this.layout;
    if (exit) {
      const target = this.theme.darkness > 0.5 ? glow : g;
      target.fillStyle(Math.floor(ticks / 15) % 2 ? 0x52c7ad : 0x3c8375);
      target.fillRect(exit.x, exit.y, exit.width, exit.height);
      target.fillStyle(0xa7f5cd);
      target.fillRect(exit.x + exit.width / 2 - 1, exit.y + 1, 2, 5);
      target.fillRect(exit.x + exit.width / 2 - 3, exit.y + 4, 6, 1);
    }
    if (cat) {
      g.fillStyle(0xf5a34c);
      g.fillRect(cat.x, cat.y + 3, cat.width, cat.height - 3);
      g.fillRect(cat.x + 1, cat.y, 3, 3);
      g.fillRect(cat.x + cat.width - 4, cat.y, 3, 3);
      g.fillRect(cat.x - 3 + (Math.floor(ticks / 20) % 2), cat.y + 4, 3, 2);
      g.fillStyle(0x10121c);
      g.fillRect(cat.x + 3, cat.y + 5, 1, 1);
      g.fillRect(cat.x + cat.width - 4, cat.y + 5, 1, 1);
    }
    const hazards = sim.hazardSnapshots();
    sim.hazards.forEach((hazard, index) => {
      const snapshot = hazards[index];
      if (snapshot) this.drawHazard(snapshot, hazard.look, ticks);
    });
    for (const pickup of sim.pickups) {
      const bob = Math.floor(ticks / 15) % 2;
      if (pickup.kind === 'firefly') {
        glow.fillStyle(Math.floor(ticks / 6) % 3 ? 0xfff0a0 : 0xb5d97a);
        glow.fillRect(pickup.x + 3, pickup.y + 2 + bob, 2, 2);
        continue;
      }
      if (pickup.kind === 'bell') {
        const target = this.theme.darkness > 0.5 ? glow : g;
        const swing = Math.floor(ticks / 12) % 2;
        target.fillStyle(0xffd078);
        target.fillRect(pickup.x + 2, pickup.y + 1 + bob, 4, 5);
        target.fillRect(pickup.x + 1, pickup.y + 4 + bob, 6, 2);
        target.fillStyle(0xfff0a0);
        target.fillRect(pickup.x + 3, pickup.y + 2 + bob, 1, 2);
        target.fillStyle(0x854541);
        target.fillRect(pickup.x + 3 + swing, pickup.y + 6 + bob, 2, 1);
        continue;
      }
      const big = pickup.kind === 'heartContainer';
      const target = this.theme.darkness > 0.5 ? glow : g;
      target.fillStyle(big ? 0xffd078 : 0xe96b49);
      target.fillRect(pickup.x + 1, pickup.y + 1 + bob, 2, 2);
      target.fillRect(pickup.x + 5, pickup.y + 1 + bob, 2, 2);
      target.fillRect(pickup.x, pickup.y + 2 + bob, 8, 3);
      target.fillRect(pickup.x + 2, pickup.y + 5 + bob, 4, 2);
      if (big) {
        target.fillStyle(0xfff1d0);
        target.fillRect(pickup.x + 3, pickup.y - 3 + bob, 2, 2);
      }
    }
    for (const enemy of sim.enemies) {
      this.drawEnemy(enemy, this.theme.darkness > 0.5 && enemy.glow ? glow : g, ticks);
    }
    for (const shot of sim.projectiles) {
      const target = this.theme.darkness > 0 ? glow : g;
      target.fillStyle(shot.kind === 'spark' ? 0xffd078 : 0xff5a3c);
      target.fillRect(Math.round(shot.x), Math.round(shot.y), shot.width, shot.height);
    }
    this.drawDarkness(state);

    const { player, health } = state;
    const invulnerable = health.invulnerabilityRemainingMs > 0 && !health.dead;
    this.elio
      .setFrame(selectElioFrame(player, health, ticks))
      .setPosition(
        Math.round(player.x * S),
        Math.round((player.y + this.config.bodyHeight / 2) * S),
      )
      .setFlipX(player.wallSliding ? player.touchingLeft : player.facing === -1)
      .setVisible(!invulnerable || Math.floor(ticks / 4) % 2 === 0);
  }

  dispose(): void {
    this.terrain.destroy();
    this.actors.destroy();
    this.dark.destroy();
    this.glow.destroy();
    this.elio.destroy();
  }
}
