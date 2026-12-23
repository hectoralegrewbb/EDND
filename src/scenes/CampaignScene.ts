import Phaser from 'phaser';
import { FixedStepClock } from '../core';
import type { GameRuntime } from '../core';
import { ArcadeBodyAdapter, PlayerController } from '../modules/player';
import type { PlayerConfig, PlayerSnapshot } from '../modules/player';
import { CameraController } from '../modules/camera';
import { HealthController } from '../modules/combat';
import type { HealthSnapshot } from '../modules/combat';
import { buildSection, CampaignSim, campaignSteps, worldFor } from '../modules/campaign';
import type { CampaignStep, SectionLayout, SimEvent } from '../modules/campaign';
import { CampaignRenderer } from '../modules/presentation/campaign/CampaignRenderer';
import { ROOT_CAVE_RENDER_SCALE } from '../modules/presentation';

const S = ROOT_CAVE_RENDER_SCALE;
const PHYSICS_HZ = 60;

export type CampaignOutcome = 'exit' | 'cat' | 'dead';

/** What happened in one attempt at a section, for records and feedback. */
export interface SectionStats {
  readonly elapsedMs: number;
  readonly stomps: number;
  readonly bestCombo: number;
  readonly hits: number;
  readonly bell: boolean;
}

const SPAWN_GRACE_MS = 1200;
const STOMP_BOOST = 300;
const HURT_HOP = 150;

export interface CampaignHooks {
  readonly runtime: GameRuntime;
  readonly config: PlayerConfig;
  /** Visible world height in world pixels (the width is always the section's). */
  readonly viewHeight: number;
  /** Playtest switch (?inmortal=1): damage is ignored. */
  readonly invincible: boolean;
  readonly collected: () => ReadonlySet<string>;
  readonly maxHearts: () => number;
  readonly onReady: (step: CampaignStep, layout: SectionLayout) => void;
  readonly onHealth: (health: HealthSnapshot) => void;
  readonly onFrame: (player: PlayerSnapshot, ticks: number) => void;
  readonly onEvent: (event: SimEvent) => void;
  readonly onOutcome: (outcome: CampaignOutcome, stats: SectionStats) => void;
}

interface SceneData {
  readonly stepIndex?: number;
}

/** Plays one campaign section; the app restarts it for the next one or a retry. */
export class CampaignScene extends Phaser.Scene {
  private readonly clock = new FixedStepClock(PHYSICS_HZ, 4);
  private stepIndex = 0;
  private sim: CampaignSim | undefined;
  private view: CampaignRenderer | undefined;
  private player: PlayerController | undefined;
  private adapter: ArcadeBodyAdapter | undefined;
  private health: HealthController | undefined;
  private camera: CameraController | undefined;
  private crumbleBodies = new Map<string, Phaser.GameObjects.Rectangle>();
  private gateBodies: Phaser.GameObjects.Rectangle[] = [];
  private fireflies = 0;
  private ticks = 0;
  private finished = false;
  private jumpHeld = false;
  private stats = { elapsedMs: 0, stomps: 0, bestCombo: 0, hits: 0, bell: false };

  /** Time spent in the current attempt, for the HUD clock. */
  get elapsedMs(): number {
    return this.stats.elapsedMs;
  }

  constructor(private readonly hooks: CampaignHooks) {
    super({ key: 'Campaign' });
  }

  init(data: SceneData): void {
    const index = data.stepIndex ?? 0;
    this.stepIndex = Math.max(0, Math.min(campaignSteps.length - 1, index));
  }

  preload(): void {
    CampaignRenderer.preload(this);
  }

  create(): void {
    const step = campaignSteps[this.stepIndex] ?? campaignSteps[0];
    if (!step) throw new Error('Campaign has no steps');
    const layout = buildSection(step, this.hooks.collected());
    const world = worldFor(step);
    const { config, viewHeight } = this.hooks;
    this.finished = false;
    this.ticks = 0;
    this.fireflies = 0;
    this.jumpHeld = false;
    this.stats = { elapsedMs: 0, stomps: 0, bestCombo: 0, hits: 0, bell: false };
    this.clock.reset();
    this.physics.world.setBounds(0, 0, layout.width, layout.height);
    this.cameras.main.setBounds(0, 0, layout.width * S, layout.height * S);

    const solids = layout.solids.map((rect) =>
      this.staticRect(rect.x, rect.y, rect.width, rect.height),
    );
    this.crumbleBodies = new Map(
      layout.crumbles.map((rect) => [
        rect.id,
        this.staticRect(rect.x, rect.y, rect.width, rect.height),
      ]),
    );
    this.gateBodies = layout.gates.map((rect) =>
      this.staticRect(rect.x, rect.y, rect.width, rect.height),
    );

    const shape = this.add.rectangle(
      layout.spawn.x,
      layout.spawn.y,
      config.bodyWidth,
      config.bodyHeight,
    );
    shape.setVisible(false);
    this.physics.add.existing(shape);
    const body = shape.body as Phaser.Physics.Arcade.Body;
    const colliders = [
      this.physics.add.collider(shape, solids),
      this.physics.add.collider(shape, [...this.crumbleBodies.values()]),
      this.physics.add.collider(shape, this.gateBodies),
    ];
    this.adapter = new ArcadeBodyAdapter(body, config, () => {
      for (const collider of colliders) if (collider.active) collider.destroy();
      shape.destroy();
    });
    this.player = new PlayerController(this.adapter, config);
    this.health = new HealthController({
      maxHearts: this.hooks.maxHearts(),
      invulnerabilityMs: 1000,
      contactDamage: 1,
    });
    this.health.grantInvulnerability(SPAWN_GRACE_MS);
    this.camera = new CameraController(
      {
        worldHeight: Math.max(layout.height, viewHeight),
        viewportHeight: viewHeight,
        upperAnchor: Math.round(viewHeight * 0.3),
        lowerAnchor: Math.round(viewHeight * 0.45),
      },
      layout.spawn.y,
    );
    this.sim = new CampaignSim(layout);
    this.view = new CampaignRenderer(this, layout, world.theme, config);
    this.events.once('shutdown', this.release, this);
    this.events.once('destroy', this.release, this);
    this.hooks.onHealth(this.health.getSnapshot());
    this.present(this.player.getSnapshot());
    this.hooks.onReady(step, layout);
  }

  private staticRect(x: number, y: number, width: number, height: number) {
    const rect = this.add.rectangle(x, y, width, height).setOrigin(0).setVisible(false);
    this.physics.add.existing(rect, true);
    return rect;
  }

  get fireflyCount(): number {
    return this.fireflies;
  }

  resetClock(): void {
    this.clock.reset();
  }

  private lightRadius(): number {
    return Math.min(84, 30 + this.fireflies * 14);
  }

  private apply(event: SimEvent): void {
    const health = this.health;
    const adapter = this.adapter;
    if (!health || !adapter) return;
    switch (event.type) {
      case 'hurt': {
        if (this.hooks.invincible) break;
        const before = health.getSnapshot();
        const after = health.applyDamage(event.amount);
        if (after === before) return;
        this.stats.hits += 1;
        this.hooks.onHealth(after);
        if (!after.dead) adapter.setVelocityY(-HURT_HOP);
        break;
      }
      case 'bounce':
        adapter.setVelocityY(-(event.fromStomp && this.jumpHeld ? STOMP_BOOST : event.speed));
        break;
      case 'stomp':
        this.stats.stomps += 1;
        this.stats.bestCombo = Math.max(this.stats.bestCombo, event.combo);
        // Every third chained stomp gives a heart back.
        if (event.combo > 0 && event.combo % 3 === 0) this.hooks.onHealth(health.heal(1));
        break;
      case 'pickup':
        if (event.pickup.kind === 'heart') this.hooks.onHealth(health.heal(1));
        if (event.pickup.kind === 'heartContainer') this.hooks.onHealth(health.raiseMax());
        if (event.pickup.kind === 'firefly') this.fireflies += 1;
        if (event.pickup.kind === 'bell') this.stats.bell = true;
        break;
      case 'gatesOpen':
        for (const gate of this.gateBodies)
          (gate.body as Phaser.Physics.Arcade.StaticBody).enable = false;
        break;
      default:
        break;
    }
    this.view?.effect(event);
    this.hooks.onEvent(event);
  }

  private syncCrumbles(): void {
    for (const crumble of this.sim?.crumbles ?? []) {
      const rect = this.crumbleBodies.get(crumble.id);
      const body = rect?.body as Phaser.Physics.Arcade.StaticBody | undefined;
      if (body) body.enable = crumble.phase !== 'gone';
    }
  }

  private rect(snapshot: PlayerSnapshot) {
    const { bodyWidth, bodyHeight } = this.hooks.config;
    return {
      x: snapshot.x - bodyWidth / 2,
      y: snapshot.y - bodyHeight / 2,
      width: bodyWidth,
      height: bodyHeight,
    };
  }

  private present(snapshot: PlayerSnapshot): void {
    const cam = this.camera?.update(snapshot.y);
    if (cam) this.cameras.main.setScroll(0, Math.round(cam.scrollY * S));
    if (this.sim && this.health) {
      this.view?.render(this.sim, {
        player: snapshot,
        health: this.health.getSnapshot(),
        ticks: this.ticks,
        lightRadius: this.lightRadius(),
      });
    }
    this.hooks.onFrame(snapshot, this.ticks);
  }

  private finish(outcome: CampaignOutcome): void {
    if (this.finished) return;
    this.finished = true;
    this.hooks.onOutcome(outcome, { ...this.stats });
  }

  private release(): void {
    this.events.off('shutdown', this.release, this);
    this.events.off('destroy', this.release, this);
    this.view?.dispose();
    this.view = undefined;
    this.player?.dispose();
    this.player = undefined;
    this.adapter = undefined;
    this.sim = undefined;
    this.health = undefined;
    this.camera = undefined;
    this.crumbleBodies.clear();
    this.gateBodies = [];
  }

  update(_time: number, delta: number): void {
    const { player, adapter, sim, health } = this;
    if (!player || !adapter || !sim || !health || this.finished) return;
    const stepMs = 1000 / PHYSICS_HZ;
    this.clock.advance(delta, () => {
      if (this.finished) return false;
      const input = this.hooks.runtime.samplePhysicsInput();
      if (!input) return false;
      this.jumpHeld = input.actions.jump.held;
      this.stats.elapsedMs += stepMs;
      const before = player.getSnapshot();
      player.update(input, stepMs);
      adapter.prepareStep();
      this.physics.world.singleStep();
      const after = player.syncContacts();
      health.advance(stepMs);
      this.ticks += 1;
      const events = sim.step(
        { before: this.rect(before), after: this.rect(after), grounded: after.grounded },
        stepMs,
      );
      for (const event of events) this.apply(event);
      this.syncCrumbles();
      if (health.getSnapshot().dead) this.finish('dead');
      else if (events.some((event) => event.type === 'exit')) this.finish('exit');
      else if (events.some((event) => event.type === 'cat')) this.finish('cat');
      return !this.finished;
    });
    this.present(player.getSnapshot());
  }
}
