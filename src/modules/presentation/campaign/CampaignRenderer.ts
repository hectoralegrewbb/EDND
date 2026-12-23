import type Phaser from 'phaser';
import type { HealthSnapshot } from '../../combat';
import type { HazardSnapshot } from '../../hazards';
import type { PlayerConfig, PlayerSnapshot } from '../../player';
import type { CampaignSim, EnemyState, SectionLayout, WorldTheme } from '../../campaign';
import { CELL, isBurning, isTangible } from '../../campaign';
import {
  ELIO_ATLAS_KEY,
  ELIO_FRAME_HEIGHT,
  ELIO_FRAME_WIDTH,
  ROOT_CAVE_RENDER_SCALE,
  selectElioFrame,
} from '../RootCaveAssets';
import { bakeTexture } from '../art/caveTextures';
import { drawEnemy, spriteSize } from './enemyArt';
import type { EnemyPose } from './enemyArt';
import { paintSection } from './terrainArt';
import { worldArt } from './worldArt';
import type { WorldArt } from './worldArt';

const S = ROOT_CAVE_RENDER_SCALE;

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
  private readonly art: WorldArt;
  private readonly backdrop: Phaser.GameObjects.Image;
  private readonly enemySprites = new Map<string, Phaser.GameObjects.Image>();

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
    this.art = worldArt(layout.worldIndex);
    const key = bakeTexture(
      scene,
      `campaign.section.${layout.id}`,
      layout.width * S,
      layout.height * S,
      (pen) =>
        paintSection(
          pen,
          layout.rows,
          CELL,
          this.art,
          layout.worldIndex * 31 + layout.sectionIndex + 7,
        ),
    );
    this.backdrop = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(-11);
    this.terrain = scene.add.graphics().setDepth(-10).setScale(S);
    this.actors = scene.add.graphics().setDepth(10).setScale(S);
    this.dark = scene.add.graphics().setDepth(30).setScale(S);
    this.glow = scene.add.graphics().setDepth(31).setScale(S);
    this.elio = scene.add.image(0, 0, ELIO_ATLAS_KEY, 0).setOrigin(0.5, 1).setDepth(20);
    this.drawTerrain();
  }

  private drawTerrain(): void {
    const g = this.terrain;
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

  private enemyPose(enemy: EnemyState, ticks: number): EnemyPose {
    if (enemy.mode === 'shell') return 'alt';
    if (enemy.kind === 'fireBug' && isBurning(enemy)) return 'alt';
    if (enemy.kind === 'dragonBoss' && enemy.mode === 'tired') return 'alt';
    if (!isTangible(enemy)) return 'alt';
    const pace = enemy.mode === 'fly' || enemy.mode === 'swoop' ? 6 : 12;
    return Math.floor((ticks + enemy.x) / pace) % 2 === 0 ? 'a' : 'b';
  }

  private enemyTexture(enemy: EnemyState, pose: EnemyPose): string {
    const size = spriteSize(enemy.width, enemy.height);
    return bakeTexture(
      this.scene,
      `campaign.enemy.${enemy.kind}.${pose}`,
      size.width,
      size.height,
      (pen) => drawEnemy(pen, enemy.kind, pose, enemy.width, enemy.height),
    );
  }

  private drawEnemy(enemy: EnemyState, g: Phaser.GameObjects.Graphics, ticks: number): void {
    let sprite = this.enemySprites.get(enemy.id);
    const pose = this.enemyPose(enemy, ticks);
    const key = this.enemyTexture(enemy, pose);
    if (!sprite) {
      sprite = this.scene.add.image(0, 0, key);
      this.enemySprites.set(enemy.id, sprite);
    }
    const dark = this.theme.darkness > 0.5;
    sprite
      .setTexture(key)
      .setPosition(
        Math.round((enemy.x + enemy.width / 2) * S),
        Math.round((enemy.y + enemy.height / 2) * S),
      )
      .setFlipX(enemy.dir === -1)
      .setFlipY(enemy.mode === 'dead')
      .setDepth(dark && enemy.glow ? 32 : 12)
      .setVisible(
        enemy.mode === 'dead' || enemy.hurtMs > 0 ? Math.floor(ticks / 3) % 2 === 1 : true,
      );
    if (enemy.boss && enemy.mode !== 'dead') {
      const x = Math.round(enemy.x);
      const y = Math.round(enemy.y);
      for (let i = 0; i < enemy.maxHp; i += 1) {
        g.fillStyle(0x07070d);
        g.fillRect(x + enemy.width / 2 - enemy.maxHp * 3 + i * 6 - 1, y - 9, 6, 5);
        g.fillStyle(i < enemy.hp ? 0xe96b49 : 0x30354d);
        g.fillRect(x + enemy.width / 2 - enemy.maxHp * 3 + i * 6, y - 8, 4, 3);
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
    const alive = new Set<string>();
    for (const enemy of sim.enemies) {
      alive.add(enemy.id);
      this.drawEnemy(enemy, g, ticks);
    }
    for (const [id, sprite] of this.enemySprites) {
      if (alive.has(id)) continue;
      sprite.destroy();
      this.enemySprites.delete(id);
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
    this.backdrop.destroy();
    for (const sprite of this.enemySprites.values()) sprite.destroy();
    this.enemySprites.clear();
    this.terrain.destroy();
    this.actors.destroy();
    this.dark.destroy();
    this.glow.destroy();
    this.elio.destroy();
  }
}
