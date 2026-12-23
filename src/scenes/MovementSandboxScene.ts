import Phaser from 'phaser';
import { FixedStepClock } from '../core';
import type { GameRuntime } from '../core';
import { ArcadeBodyAdapter, PlayerController } from '../modules/player';
import type { PlayerConfig, PlayerSnapshot } from '../modules/player';
import { movementSandboxConfig } from '../config/movementSandbox';
import type { MovementSandboxLayout } from '../config/movementSandbox';
import { CameraController } from '../modules/camera';
import type { CameraSnapshot } from '../modules/camera';
import { HealthController, StompController } from '../modules/combat';
import { RootCaveView, ROOT_CAVE_RENDER_SCALE } from '../modules/presentation';
import { GoalController } from '../modules/progression';
import type { RunSnapshot } from '../modules/progression';
import { HazardController } from '../modules/hazards';
import type { HazardSnapshot } from '../modules/hazards';
import { PatrolController } from '../modules/enemies';
import type { EnemySnapshot } from '../modules/enemies';
import type { CombatRect, CombatSnapshot, HealthSnapshot } from '../modules/combat';

/** Everything the scene needs; optional callbacks turn on the matching diagnostics. */
export interface MovementSandboxOptions {
  readonly runtime: GameRuntime;
  readonly config: PlayerConfig;
  readonly layout?: MovementSandboxLayout;
  readonly showRootCave?: boolean;
  readonly onReady: () => void;
  readonly onFrame: (snapshot: PlayerSnapshot, ticks: number) => void;
  readonly onCamera?: ((snapshot: CameraSnapshot) => void) | undefined;
  readonly onCombat?: ((snapshot: CombatSnapshot) => void) | undefined;
  readonly onHealth?: ((snapshot: HealthSnapshot) => void) | undefined;
  readonly onEnemies?: ((snapshots: readonly EnemySnapshot[]) => void) | undefined;
  readonly onHazards?: ((snapshots: readonly HazardSnapshot[]) => void) | undefined;
  readonly onRun?: ((snapshot: RunSnapshot) => void) | undefined;
}

export class MovementSandboxScene extends Phaser.Scene {
  private readonly clock: FixedStepClock;
  private cameraController: CameraController | undefined;
  private combat: StompController | undefined;
  private health: HealthController | undefined;
  private goal: GoalController | undefined;
  private caveView: RootCaveView | undefined;
  private readonly targets = new Map<string, Phaser.GameObjects.Rectangle>();
  private readonly patrols = new Map<string, PatrolController>();
  private readonly hazards = new Map<string, HazardController>();
  private readonly hazardShapes = new Map<string, Phaser.GameObjects.Rectangle>();
  private player: PlayerController | undefined;
  private adapter: ArcadeBodyAdapter | undefined;
  private ticks = 0;

  private readonly runtime: GameRuntime;
  private readonly config: PlayerConfig;
  private readonly layout: MovementSandboxLayout;
  private readonly showRootCave: boolean;
  private readonly onReady: () => void;
  private readonly onFrame: (snapshot: PlayerSnapshot, ticks: number) => void;
  private readonly onCamera: ((snapshot: CameraSnapshot) => void) | undefined;
  private readonly onCombat: ((snapshot: CombatSnapshot) => void) | undefined;
  private readonly onHealth: ((snapshot: HealthSnapshot) => void) | undefined;
  private readonly onEnemies: ((snapshots: readonly EnemySnapshot[]) => void) | undefined;
  private readonly onHazards: ((snapshots: readonly HazardSnapshot[]) => void) | undefined;
  private readonly onRun: ((snapshot: RunSnapshot) => void) | undefined;

  constructor(options: MovementSandboxOptions) {
    super({ key: 'MovementSandbox' });
    this.runtime = options.runtime;
    this.config = options.config;
    this.layout = options.layout ?? movementSandboxConfig;
    this.showRootCave = options.showRootCave ?? false;
    this.onReady = options.onReady;
    this.onFrame = options.onFrame;
    this.onCamera = options.onCamera;
    this.onCombat = options.onCombat;
    this.onHealth = options.onHealth;
    this.onEnemies = options.onEnemies;
    this.onHazards = options.onHazards;
    this.onRun = options.onRun;
    this.clock = new FixedStepClock(this.layout.physicsHz, this.layout.maxSteps);
  }

  preload(): void {
    if (this.showRootCave) RootCaveView.preload(this);
  }

  create(): void {
    const { logicalSize, solids, spawn, camera } = this.layout;
    const { width, height } = this.layout.worldSize ?? logicalSize;
    this.cameraController = camera ? new CameraController(camera, spawn.y) : undefined;
    const scale = this.showRootCave ? ROOT_CAVE_RENDER_SCALE : 1;
    if (camera) this.cameras.main.setBounds(0, 0, width * scale, height * scale);
    this.physics.world.setBounds(0, 0, width, height);
    if (this.showRootCave) {
      const layout = {
        width,
        height,
        solids,
        ...(this.layout.goal ? { goal: this.layout.goal } : {}),
      };
      this.caveView = new RootCaveView(this, layout, this.config);
    }
    const grid = this.add.graphics().setVisible(!this.showRootCave);
    grid.fillStyle(0x454c66, 0.35);
    for (let x = 0; x < width; x += 16) grid.fillRect(x, 0, 1, height);
    for (let y = 0; y < height; y += 16) grid.fillRect(0, y, width, 1);

    const platforms = solids.map((solid) => {
      const rect = this.add
        .rectangle(solid.x, solid.y, solid.width, solid.height, 0x69758b)
        .setOrigin(0);
      this.physics.add.existing(rect, true);
      rect.setVisible(!this.showRootCave);
      return rect;
    });
    if (this.layout.stompTargets) {
      this.combat = new StompController(this.layout.stompTargets);
      for (const target of this.layout.stompTargets) {
        const shape = this.add
          .rectangle(target.x, target.y, target.width, target.height, 0xb66b57)
          .setOrigin(0);
        shape.setVisible(!this.showRootCave);
        this.targets.set(target.id, shape);
      }
      this.onCombat?.(this.combat.getSnapshot());
    }
    for (const patrol of this.layout.patrols ?? []) {
      const target = this.layout.stompTargets?.find((item) => item.id === patrol.id);
      const supported = solids.some(
        (solid) =>
          patrol.y + patrol.height === solid.y &&
          patrol.minX >= solid.x &&
          patrol.maxX + patrol.width <= solid.x + solid.width,
      );
      if (
        !target ||
        target.x !== patrol.x ||
        target.y !== patrol.y ||
        target.width !== patrol.width ||
        target.height !== patrol.height ||
        !supported ||
        this.patrols.has(patrol.id)
      ) {
        throw new RangeError('Patrol requires a matching target and continuous platform');
      }
      this.patrols.set(patrol.id, new PatrolController(patrol));
    }
    this.presentEnemies();
    this.health = this.layout.health ? new HealthController(this.layout.health) : undefined;
    if (this.health) this.onHealth?.(this.health.getSnapshot());
    this.createHazards();
    const goal = this.layout.goal;
    if (goal) {
      if (
        !this.health ||
        goal.x < 0 ||
        goal.y < 0 ||
        goal.x + goal.width > width ||
        goal.y + goal.height > height
      ) {
        throw new RangeError('Goal requires health and valid world bounds');
      }
      this.goal = new GoalController(goal);
      this.add
        .rectangle(goal.x, goal.y, goal.width, goal.height, 0x579b80, 0.65)
        .setOrigin(0)
        .setVisible(!this.showRootCave);
      this.onRun?.(this.goal.getSnapshot());
    }
    const shape = this.add.rectangle(
      spawn.x,
      spawn.y,
      this.config.bodyWidth,
      this.config.bodyHeight,
      0xfff1d0,
    );
    this.physics.add.existing(shape);
    shape.setVisible(!this.showRootCave);
    const body = shape.body as Phaser.Physics.Arcade.Body;
    const collider = this.physics.add.collider(shape, platforms);
    const adapter = new ArcadeBodyAdapter(body, this.config, () => {
      if (collider.active) collider.destroy();
      shape.destroy();
    });
    this.adapter = adapter;
    this.player = new PlayerController(adapter, this.config);
    this.ticks = 0;
    this.clock.reset();
    this.events.once('shutdown', this.release, this);
    this.events.once('destroy', this.release, this);
    const initial = this.player.getSnapshot();
    this.presentCamera(initial.y);
    this.onFrame(initial, this.ticks);
    this.presentCave(initial);
    this.onReady();
  }

  private combatRect(snapshot: PlayerSnapshot): CombatRect {
    return {
      x: snapshot.x - this.config.bodyWidth / 2,
      y: snapshot.y - this.config.bodyHeight / 2,
      width: this.config.bodyWidth,
      height: this.config.bodyHeight,
    };
  }

  private presentEnemies(): void {
    if (!this.onEnemies) return;
    this.onEnemies(Object.freeze([...this.patrols.values()].map((patrol) => patrol.getSnapshot())));
  }

  private resolveCombat(before: PlayerSnapshot, after: PlayerSnapshot, stepMs: number): void {
    if (!this.combat) return;
    const previous = this.combat.getSnapshot();
    const positions = [...this.patrols.values()].map((patrol) => patrol.update(stepMs));
    for (const position of positions) this.targets.get(position.id)?.setX(position.x);
    const current = this.combat.update(this.combatRect(before), this.combatRect(after), positions);
    if (current === previous) {
      this.presentEnemies();
      return;
    }
    for (const id of current.defeatedIds) {
      const target = this.targets.get(id);
      if (target) target.destroy();
      this.targets.delete(id);
      this.patrols.delete(id);
    }
    this.onCombat?.(current);
    this.presentEnemies();
  }

  private createHazards(): void {
    for (const config of this.layout.hazards ?? []) {
      if (!this.health || this.hazards.has(config.id)) {
        throw new RangeError('Hazards require health and unique ids');
      }
      const hazard = new HazardController(config);
      this.hazards.set(config.id, hazard);
      const shape = this.add
        .rectangle(config.x, config.y, config.width, config.height, 0xd99a42)
        .setOrigin(0);
      shape.setVisible(!this.showRootCave);
      this.hazardShapes.set(config.id, shape);
    }
    this.presentHazards();
  }

  private presentHazards(): void {
    if (this.hazards.size === 0) return;
    const snapshots = [...this.hazards.values()].map((hazard) => hazard.getSnapshot());
    for (const snapshot of snapshots) {
      const shape = this.hazardShapes.get(snapshot.id);
      const color = snapshot.phase === 'active' ? 0xc65d52 : 0xd99a42;
      const alpha = snapshot.phase === 'active' ? 0.85 : snapshot.phase === 'warning' ? 0.35 : 0.1;
      shape?.setFillStyle(color, alpha);
    }
    this.onHazards?.(Object.freeze(snapshots));
  }

  private resolveHealth(snapshot: PlayerSnapshot, stepMs: number): void {
    const health = this.health;
    if (!health) return;
    const before = health.getSnapshot();
    health.advance(stepMs);
    const rect = this.combatRect(snapshot);
    let damage = this.combat?.hasDamageContact(rect) ? (this.layout.health?.contactDamage ?? 1) : 0;
    for (const hazard of this.hazards.values()) {
      hazard.update(stepMs);
      damage = Math.max(damage, hazard.damageAt(rect));
    }
    this.presentHazards();
    if (damage > 0) health.applyDamage(damage);
    const after = health.getSnapshot();
    if (after !== before) this.onHealth?.(after);
  }

  private resolveGoal(snapshot: PlayerSnapshot): void {
    if (!this.goal) return;
    const before = this.goal.getSnapshot();
    const alive = this.health?.getSnapshot().dead === false;
    const current = this.goal.update(this.combatRect(snapshot), snapshot.grounded, alive);
    if (current !== before) this.onRun?.(current);
  }

  private isTerminal(): boolean {
    return (
      this.health?.getSnapshot().dead === true || this.goal?.getSnapshot().status === 'completed'
    );
  }

  private presentCave(player: PlayerSnapshot): void {
    this.caveView?.render(
      player,
      [...this.patrols.values()].map((patrol) => patrol.getSnapshot()),
      [...this.hazards.values()].map((hazard) => hazard.getSnapshot()),
      this.health?.getSnapshot(),
      this.ticks,
    );
  }

  private presentCamera(targetY: number): void {
    const snapshot = this.cameraController?.update(targetY);
    if (!snapshot) return;
    const scale = this.showRootCave ? ROOT_CAVE_RENDER_SCALE : 1;
    this.cameras.main.setScroll(0, snapshot.scrollY * scale);
    this.onCamera?.(snapshot);
  }

  resetClock(): void {
    this.clock.reset();
  }

  private release(): void {
    this.events.off('shutdown', this.release, this);
    this.events.off('destroy', this.release, this);
    this.clock.reset();
    this.caveView?.dispose();
    this.caveView = undefined;
    this.player?.dispose();
    this.player = undefined;
    this.adapter = undefined;
    this.cameraController = undefined;
    this.combat = undefined;
    this.health = undefined;
    this.goal = undefined;
    this.targets.clear();
    this.patrols.clear();
    this.hazards.clear();
    this.hazardShapes.clear();
  }

  update(_time: number, delta: number): void {
    const player = this.player;
    const adapter = this.adapter;
    if (!player || !adapter || this.isTerminal()) return;
    this.clock.advance(delta, () => {
      if (this.isTerminal()) return false;
      const input = this.runtime.samplePhysicsInput();
      if (!input) return false;
      const before = player.getSnapshot();
      const stepMs = 1000 / this.layout.physicsHz;
      player.update(input, stepMs);
      adapter.prepareStep();
      this.physics.world.singleStep();
      const snapshot = player.syncContacts();
      this.resolveCombat(before, snapshot, stepMs);
      this.presentCamera(snapshot.y);
      this.ticks += 1;
      this.onFrame(snapshot, this.ticks);
      this.resolveHealth(snapshot, stepMs);
      this.resolveGoal(snapshot);
      return !this.isTerminal();
    });
    this.presentCave(player.getSnapshot());
  }
}
