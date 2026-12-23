import type Phaser from 'phaser';
import type { HealthSnapshot } from '../../combat';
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
import { DarknessLayer } from './darknessLayer';
import { PropLayer } from './propLayer';
import { paintSection } from './terrainArt';
import { worldArt } from './worldArt';
import type { WorldArt } from './worldArt';

const S = ROOT_CAVE_RENDER_SCALE;

export interface RenderState {
  readonly player: PlayerSnapshot;
  readonly health: HealthSnapshot;
  readonly ticks: number;
  readonly lightRadius: number;
}

/**
 * Draws a section at Elio's pixel density: a baked back wall and rock, sprite
 * enemies, props and hazards, and dithered darkness for the dark worlds.
 */
export class CampaignRenderer {
  private readonly actors: Phaser.GameObjects.Graphics;
  private readonly props: PropLayer;
  private readonly darkness: DarknessLayer;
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
    this.actors = scene.add.graphics().setDepth(13).setScale(S);
    this.props = new PropLayer(scene, layout, this.art, S, theme.darkness > 0.5);
    // Only truly dark worlds get the dither; dim ones read dark through their palette.
    this.darkness = new DarknessLayer(scene, theme.darkness >= 0.5 ? theme.darkness : 0, 30);
    this.elio = scene.add.image(0, 0, ELIO_ATLAS_KEY, 0).setOrigin(0.5, 1).setDepth(20);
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

  render(sim: CampaignSim, state: RenderState): void {
    const g = this.actors;
    g.clear();
    const { ticks } = state;
    this.props.update(sim, ticks);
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
    this.darkness.update(state.player.x * S, state.player.y * S, state.lightRadius * S);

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
    this.actors.destroy();
    this.props.dispose();
    this.darkness.dispose();
    this.elio.destroy();
  }
}
