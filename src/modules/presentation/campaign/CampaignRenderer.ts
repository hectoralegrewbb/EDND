import type Phaser from 'phaser';
import type { HealthSnapshot } from '../../combat';
import type { PlayerConfig, PlayerSnapshot } from '../../player';
import type { CampaignSim, EnemyState, SectionLayout, SimEvent, WorldTheme } from '../../campaign';
import { CELL, isBurning, isTangible } from '../../campaign';
import {
  ELIO_ATLAS_KEY,
  ELIO_FRAME_HEIGHT,
  ELIO_FRAME_WIDTH,
  ROOT_CAVE_RENDER_SCALE,
  selectElioFrame,
} from '../RootCaveAssets';
import { bakeTexture } from '../art/caveTextures';
import { drawEnemy, enemySkin, spriteSize } from './enemyArt';
import type { EnemyPose } from './enemyArt';
import { DarknessLayer } from './darknessLayer';
import { FxLayer } from './fxLayer';
import { PropLayer } from './propLayer';
import { AmbientLayer } from './ambientLayer';
import { CritterLayer } from './critterLayer';
import { DecorLayer } from './decorLayer';
import { paintForeLayer, paintMidLayer } from './depthArt';
import { paintFarLayer, paintTerrainLayer } from './terrainArt';
import type { PixelPen } from '../art/pixelPen';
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
  private readonly fx: FxLayer;
  private wasGrounded = true;
  private fallSpeed = 0;
  private elioX = 0;
  private elioFeet = 0;
  private readonly elio: Phaser.GameObjects.Image;
  private readonly art: WorldArt;
  private readonly backdrop: Phaser.GameObjects.Image;
  private readonly layers: Phaser.GameObjects.Image[];
  private readonly fore: Phaser.GameObjects.TileSprite;
  private readonly ambient: AmbientLayer;
  private readonly decor: DecorLayer;
  private readonly critters: CritterLayer;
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
    const seed = layout.worldIndex * 31 + layout.sectionIndex + 7;
    const width = layout.width * S;
    const viewH = scene.cameras.main.height;
    // A layer scrolled at factor f must be tall enough to cover the view at the bottom.
    const layer = (name: string, factor: number, depth: number, paint: (pen: PixelPen) => void) => {
      const h = Math.ceil(viewH + Math.max(0, layout.height * S - viewH) * factor);
      const key = bakeTexture(scene, `campaign.${name}.${layout.id}.${h}`, width, h, paint);
      return scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(1, factor).setDepth(depth);
    };
    this.layers = [
      layer('far', 0.55, -14, (pen) => paintFarLayer(pen, this.art, seed)),
      layer('mid', 0.8, -12, (pen) => paintMidLayer(pen, this.art, seed + 3)),
    ];
    // The foreground moves faster than the shaft, so a full-length texture would
    // pass the size phones allow; it repeats a 640-pixel strip instead.
    const foreKey = bakeTexture(scene, `campaign.fore.${layout.worldIndex}`, width, 640, (pen) =>
      paintForeLayer(pen, this.art, seed + 5),
    );
    this.fore = scene.add
      .tileSprite(0, 0, width, viewH, foreKey)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(26);
    const key = bakeTexture(
      scene,
      `campaign.section.${layout.id}`,
      width,
      layout.height * S,
      (pen) => paintTerrainLayer(pen, layout.rows, CELL, this.art, seed),
    );
    this.backdrop = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(-11);
    this.actors = scene.add.graphics().setDepth(13).setScale(S);
    this.props = new PropLayer(scene, layout, this.art, S, theme.darkness > 0.5);
    // Only truly dark worlds get the dither; dim ones read dark through their palette.
    this.darkness = new DarknessLayer(scene, theme.darkness >= 0.5 ? theme.darkness : 0, 30);
    this.elio = scene.add.image(0, 0, ELIO_ATLAS_KEY, 0).setOrigin(0.5, 1).setDepth(20);
    this.fx = new FxLayer(scene, 34);
    this.ambient = new AmbientLayer(scene, this.art, theme.darkness > 0.5 ? 33 : 15);
    const dark = theme.darkness > 0.5;
    this.decor = new DecorLayer(
      scene,
      layout.rows,
      this.art,
      layout.worldIndex,
      CELL * S,
      seed,
      dark,
    );
    this.critters = new CritterLayer(scene, this.art, layout.worldIndex, width, dark, seed);
  }

  /** Effects for things the simulation reports. */
  effect(event: SimEvent): void {
    if (event.type === 'stomp') {
      const sprite = this.enemySprites.get(event.enemyId);
      const x = sprite?.x ?? this.elioX;
      const y = sprite ? sprite.y - 8 : this.elioFeet;
      const colors = event.combo >= 2 ? [0xffd078, 0xfff0b0, 0xe96b49] : [0xfff1d0, 0xd5d9e2];
      this.fx.burst(x, y, colors, event.boss ? 18 : 8 + Math.min(event.combo, 4) * 2);
    } else if (event.type === 'hurt') {
      this.fx.burst(this.elioX, this.elioFeet - 20, [0xe96b49, 0x8e2a2a], 8);
    } else if (event.type === 'pickup') {
      const color =
        event.pickup.kind === 'bell'
          ? 0xffd078
          : event.pickup.kind === 'firefly'
            ? 0xfff0a0
            : 0xf07a5a;
      this.fx.sparkle((event.pickup.x + 4) * S, (event.pickup.y + 2) * S, color);
    }
  }

  private enemyPose(enemy: EnemyState, ticks: number): EnemyPose {
    if (enemy.mode === 'shell' || enemy.mode === 'alert' || enemy.mode === 'dizzy') return 'alt';
    if (enemy.kind === 'fireBug' && isBurning(enemy)) return 'alt';
    if (enemy.kind === 'dragonBoss' && enemy.mode === 'tired') return 'alt';
    if (!isTangible(enemy)) return 'alt';
    const fast = ['fly', 'swoop', 'charge', 'dive'].includes(enemy.mode);
    const pace = enemy.mode === 'idle' ? 30 : fast ? 5 : 12;
    return Math.floor((ticks + enemy.x) / pace) % 2 === 0 ? 'a' : 'b';
  }

  private enemyTexture(enemy: EnemyState, pose: EnemyPose): string {
    const size = spriteSize(enemy.width, enemy.height);
    const skin = enemySkin(enemy.kind, this.layout.worldIndex);
    return bakeTexture(
      this.scene,
      `campaign.enemy.${skin}.${pose}`,
      size.width,
      size.height,
      (pen) => drawEnemy(pen, enemy.kind, pose, enemy.width, enemy.height, skin),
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
    this.drawMood(enemy, g, ticks);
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

  /** A "!" when an enemy spots Elio, little stars while it is dizzy. */
  private drawMood(enemy: EnemyState, g: Phaser.GameObjects.Graphics, ticks: number): void {
    const cx = Math.round(enemy.x + enemy.width / 2);
    const top = Math.round(enemy.y) - 3;
    if (enemy.mode === 'alert') {
      const lift = Math.min(3, Math.floor(enemy.modeMs / 60));
      g.fillStyle(0x07070d);
      g.fillRect(cx - 1.5, top - 6 - lift, 3, 7);
      g.fillStyle(0xffd078);
      g.fillRect(cx - 1, top - 5.5 - lift, 2, 3.5);
      g.fillRect(cx - 1, top - 1.5 - lift, 2, 1.5);
    } else if (enemy.mode === 'dizzy') {
      const turn = Math.floor(ticks / 6) % 4;
      const spots = [
        [-4, 0],
        [0, -2],
        [4, 0],
        [0, 1],
      ];
      for (const k of [0, 2]) {
        const [ox, oy] = spots[(turn + k) % 4] ?? [0, 0];
        g.fillStyle(0xfff0b0);
        g.fillRect(cx + (ox ?? 0) - 0.5, top - 3 + (oy ?? 0), 1, 1);
      }
    }
  }

  render(sim: CampaignSim, state: RenderState): void {
    const g = this.actors;
    g.clear();
    const { ticks } = state;
    this.props.update(sim, ticks);
    const { player: me } = state;
    this.elioX = Math.round(me.x * S);
    this.elioFeet = Math.round((me.y + this.config.bodyHeight / 2) * S);
    // Dust when Elio lands, more after a long fall.
    if (me.grounded && !this.wasGrounded && this.fallSpeed > 80) {
      this.fx.dust(
        this.elioX,
        this.elioFeet,
        this.art.rock[4] ?? 0xffffff,
        this.fallSpeed > 220 ? 8 : 4,
      );
    }
    this.wasGrounded = me.grounded;
    this.fallSpeed = me.velocityY;
    this.fx.update();
    this.ambient.update(ticks);
    this.decor.update(ticks);
    this.critters.update(ticks);
    this.fore.setTilePosition(0, Math.round(this.scene.cameras.main.scrollY * 1.2));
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
    for (const image of this.layers) image.destroy();
    this.fore.destroy();
    this.ambient.dispose();
    this.decor.dispose();
    this.critters.dispose();
    for (const sprite of this.enemySprites.values()) sprite.destroy();
    this.enemySprites.clear();
    this.actors.destroy();
    this.props.dispose();
    this.darkness.dispose();
    this.fx.dispose();
    this.elio.destroy();
  }
}
