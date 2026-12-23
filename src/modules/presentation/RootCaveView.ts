import type Phaser from 'phaser';
import type { PlayerConfig, PlayerSnapshot } from '../player';
import type { EnemySnapshot } from '../enemies';
import type { HazardSnapshot } from '../hazards';
import type { HealthSnapshot } from '../combat';
import type { GoalRect } from '../progression';
import {
  ELIO_ATLAS_KEY,
  ELIO_FRAME_HEIGHT,
  ELIO_FRAME_WIDTH,
  ROOT_CAVE_RENDER_SCALE,
  selectElioFrame,
} from './RootCaveAssets';
import { hash2 } from './art/pixelPen';
import { glowRamp, mossRamp } from './art/cavePalette';
import { PLATFORM_BOTTOM_MARGIN, PLATFORM_TOP_MARGIN } from './art/caveTerrainArt';
import { VENT_SIZE } from './art/caveActorArt';
import { GRIP_SEGMENT, GRIP_SEGMENTS } from './art/caveHudArt';
import {
  bakeBackground,
  bakeCaveSprites,
  bakeGripFrame,
  bakeHudPanel,
  bakePlatform,
  caveKeys,
} from './art/caveTextures';

interface CaveLayout {
  readonly width: number;
  readonly height: number;
  readonly solids: readonly GoalRect[];
  readonly goal?: GoalRect;
}

interface HazardSprites {
  readonly base: Phaser.GameObjects.Image;
  readonly plume?: Phaser.GameObjects.Image;
}

const S = ROOT_CAVE_RENDER_SCALE;
const HUD = { x: 6, y: 6, width: 308, height: 26 } as const;
const GRIP_WIDTH = GRIP_SEGMENTS * GRIP_SEGMENT.width + (GRIP_SEGMENTS - 1) * GRIP_SEGMENT.gap;
const SPORE_COUNT = 14;

/**
 * Presentation of level 1. Every piece of art lives in art space (world × S) at
 * one art pixel per canvas pixel, the same density as Elio's atlas. Textures are
 * baked once; per frame the view only moves sprites and swaps frames.
 */
export class RootCaveView {
  private readonly scene: Phaser.Scene;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly larvae = new Map<string, Phaser.GameObjects.Image>();
  private readonly hazards = new Map<string, HazardSprites>();
  private readonly elio: Phaser.GameObjects.Image;
  private readonly hearts: readonly Phaser.GameObjects.Image[];
  private readonly grip: readonly Phaser.GameObjects.Image[];
  private readonly spores: Phaser.GameObjects.Graphics;
  private readonly goal: Phaser.GameObjects.Image | undefined;

  static preload(scene: Phaser.Scene): void {
    scene.load.spritesheet(
      ELIO_ATLAS_KEY,
      new URL('./assets/elio-atlas.png', import.meta.url).href,
      { frameWidth: ELIO_FRAME_WIDTH, frameHeight: ELIO_FRAME_HEIGHT },
    );
  }

  constructor(
    scene: Phaser.Scene,
    layout: CaveLayout,
    private readonly config: PlayerConfig,
  ) {
    if (!scene.textures.exists(ELIO_ATLAS_KEY)) throw new Error('Elio atlas was not loaded');
    this.scene = scene;
    bakeCaveSprites(scene, 16 * S);
    this.buildTerrain(layout);
    this.spores = this.track(scene.add.graphics().setDepth(-15));
    this.goal = layout.goal
      ? this.track(
          scene.add
            .image(
              (layout.goal.x + layout.goal.width / 2) * S,
              (layout.goal.y + layout.goal.height) * S,
              caveKeys.goal(0),
            )
            .setOrigin(0.5, 1)
            .setDepth(-5),
        )
      : undefined;
    this.elio = this.track(scene.add.image(0, 0, ELIO_ATLAS_KEY, 0).setOrigin(0.5, 1).setDepth(11));
    this.track(
      scene.add
        .image(HUD.x, HUD.y, bakeHudPanel(scene, HUD.width, HUD.height))
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(20),
    );
    this.hearts = Array.from({ length: 8 }, (_, i) =>
      this.track(
        scene.add
          .image(12 + i * 18, 10, ELIO_ATLAS_KEY, 16)
          .setOrigin(0)
          .setScrollFactor(0)
          .setDepth(21)
          .setVisible(false),
      ),
    );
    const gripX = HUD.x + HUD.width - GRIP_WIDTH - 10;
    const gripY = HUD.y + (HUD.height - GRIP_SEGMENT.height) / 2;
    this.track(
      scene.add
        .image(gripX - 2, gripY - 2, bakeGripFrame(scene, GRIP_WIDTH + 4, GRIP_SEGMENT.height + 4))
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(21),
    );
    this.grip = Array.from({ length: GRIP_SEGMENTS }, (_, i) =>
      this.track(
        scene.add
          .image(gripX + i * (GRIP_SEGMENT.width + GRIP_SEGMENT.gap), gripY, caveKeys.grip('full'))
          .setOrigin(0)
          .setScrollFactor(0)
          .setDepth(22),
      ),
    );
  }

  private track<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.objects.push(object);
    return object;
  }

  private buildTerrain(layout: CaveLayout): void {
    const { scene } = this;
    const bgKey = `cave.bg.${layout.width}x${layout.height}`;
    this.track(
      scene.add
        .image(0, 0, bakeBackground(scene, bgKey, layout.width * S, layout.height * S))
        .setOrigin(0)
        .setDepth(-20),
    );
    for (const solid of layout.solids) {
      const key = `cave.platform.${solid.x}.${solid.y}.${solid.width}x${solid.height}`;
      const edges = {
        openLeft: solid.x > 0,
        openRight: solid.x + solid.width < layout.width,
        originX: solid.x * S,
      };
      const margins = { top: PLATFORM_TOP_MARGIN, bottom: PLATFORM_BOTTOM_MARGIN };
      bakePlatform(scene, key, solid.width * S, solid.height * S, edges, margins);
      this.track(
        scene.add
          .image(solid.x * S, solid.y * S - PLATFORM_TOP_MARGIN, key)
          .setOrigin(0)
          .setDepth(-10),
      );
    }
  }

  private hazardSprites(hazard: HazardSnapshot): HazardSprites {
    const existing = this.hazards.get(hazard.id);
    if (existing) return existing;
    const { scene } = this;
    let sprites: HazardSprites;
    if (hazard.remainingMs === null) {
      const base = scene.add
        .image(hazard.x * S, (hazard.y + hazard.height) * S, caveKeys.spikes)
        .setOrigin(0, 1)
        .setDepth(5);
      sprites = { base: this.track(base) };
    } else {
      const cx = (hazard.x + hazard.width / 2) * S;
      const bottom = (hazard.y + hazard.height) * S;
      const plume = scene.add
        .image(cx, bottom - VENT_SIZE.height + 3, caveKeys.steam('warning', 0))
        .setOrigin(0.5, 1)
        .setDepth(12);
      const base = scene.add.image(cx, bottom, caveKeys.vent(false)).setOrigin(0.5, 1).setDepth(6);
      sprites = { base: this.track(base), plume: this.track(plume) };
    }
    this.hazards.set(hazard.id, sprites);
    return sprites;
  }

  private renderHazard(hazard: HazardSnapshot, ticks: number): void {
    const { base, plume } = this.hazardSprites(hazard);
    if (!plume) return;
    base.setTexture(caveKeys.vent(hazard.phase !== 'rest'));
    if (hazard.phase === 'rest') {
      plume.setVisible(false);
      return;
    }
    const active = hazard.phase === 'active';
    const frame = Math.floor(ticks / (active ? 6 : 12)) % 2;
    plume.setVisible(true).setTexture(caveKeys.steam(hazard.phase, frame));
  }

  private renderLarvae(enemies: readonly EnemySnapshot[], ticks: number): void {
    const alive = new Set<string>();
    const frame = Math.floor(ticks / 10) % 2;
    for (const enemy of enemies) {
      alive.add(enemy.id);
      let sprite = this.larvae.get(enemy.id);
      if (!sprite) {
        sprite = this.track(this.scene.add.image(0, 0, caveKeys.larva(0)).setOrigin(0.5, 1));
        sprite.setDepth(9);
        this.larvae.set(enemy.id, sprite);
      }
      sprite
        .setTexture(caveKeys.larva(frame))
        .setPosition(Math.round((enemy.x + enemy.width / 2) * S), (enemy.y + enemy.height) * S)
        .setFlipX(enemy.direction === -1);
    }
    for (const [id, sprite] of this.larvae) {
      if (alive.has(id)) continue;
      this.objects.splice(this.objects.indexOf(sprite), 1);
      sprite.destroy();
      this.larvae.delete(id);
    }
  }

  /** Spores drifting up in whole-pixel steps; purely decorative. */
  private renderSpores(ticks: number): void {
    const g = this.spores;
    g.clear();
    const view = this.scene.cameras.main;
    const span = view.height + 40;
    for (let i = 0; i < SPORE_COUNT; i += 1) {
      const speed = 1 + Math.floor(hash2(i, 1, 81) * 3);
      const drift = Math.floor(((ticks * speed) / 8 + hash2(i, 2, 81) * span) % span);
      const y = Math.round(view.scrollY + view.height + 20 - drift);
      const sway = Math.floor((ticks + i * 7) / 30) % 2;
      const x = 20 + Math.floor(hash2(i, 3, 81) * 280) + sway;
      if ((Math.floor(ticks / 20) + i) % 5 === 0) continue;
      g.fillStyle(i % 3 === 0 ? glowRamp[3] : mossRamp[4]);
      g.fillRect(x, y, 1, 1);
      if (i % 4 === 0) g.fillRect(x, y - 1, 1, 1);
    }
  }

  private renderHud(player: PlayerSnapshot, health: HealthSnapshot | undefined): void {
    for (const [index, heart] of this.hearts.entries()) {
      heart.setVisible(index < (health?.maxHearts ?? 0));
      heart.setFrame(index < (health?.hearts ?? 0) ? 16 : 17);
    }
    const budget = this.config.wall?.gripDurationMs ?? 1200;
    const remaining = player.wallGripRemainingMs ?? budget;
    const ratio = Math.max(0, Math.min(1, remaining / budget));
    const lit = Math.ceil(ratio * GRIP_SEGMENTS - 0.5);
    const look = ratio < 0.25 ? 'low' : 'full';
    for (const [index, segment] of this.grip.entries()) {
      segment.setTexture(caveKeys.grip(index < lit ? look : 'empty'));
    }
  }

  render(
    player: PlayerSnapshot,
    enemies: readonly EnemySnapshot[],
    hazards: readonly HazardSnapshot[],
    health: HealthSnapshot | undefined,
    ticks: number,
  ): void {
    for (const hazard of hazards) this.renderHazard(hazard, ticks);
    this.renderLarvae(enemies, ticks);
    this.renderSpores(ticks);
    this.goal?.setTexture(caveKeys.goal(Math.floor(ticks / 15) % 2));
    const x = Math.round(player.x * S);
    const y = Math.round((player.y + this.config.bodyHeight / 2) * S);
    const invulnerable = (health?.invulnerabilityRemainingMs ?? 0) > 0 && !health?.dead;
    this.elio
      .setFrame(selectElioFrame(player, health, ticks))
      .setPosition(x, y)
      .setFlipX(player.wallSliding ? player.touchingLeft : player.facing === -1)
      .setVisible(!invulnerable || Math.floor(ticks / 4) % 2 === 0);
    this.renderHud(player, health);
  }

  dispose(): void {
    for (const object of this.objects) object.destroy();
    this.objects.length = 0;
    this.larvae.clear();
    this.hazards.clear();
  }
}
