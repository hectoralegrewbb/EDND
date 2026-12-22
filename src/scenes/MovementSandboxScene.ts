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
import type { CombatRect, CombatSnapshot, HealthSnapshot } from '../modules/combat';

export class MovementSandboxScene extends Phaser.Scene {
  private readonly clock: FixedStepClock;
  private cameraController: CameraController | undefined;
  private combat: StompController | undefined;
  private health: HealthController | undefined;
  private readonly targets = new Map<string, Phaser.GameObjects.Rectangle>();
  private player: PlayerController | undefined;
  private adapter: ArcadeBodyAdapter | undefined;
  private ticks = 0;

  constructor(
    private readonly runtime: GameRuntime,
    private readonly config: PlayerConfig,
    private readonly onReady: () => void,
    private readonly onFrame: (snapshot: PlayerSnapshot, ticks: number) => void,
    private readonly layout: MovementSandboxLayout = movementSandboxConfig,
    private readonly onCamera?: (snapshot: CameraSnapshot) => void,
    private readonly onCombat?: (snapshot: CombatSnapshot) => void,
    private readonly onHealth?: (snapshot: HealthSnapshot) => void,
  ) {
    super({ key: 'MovementSandbox' });
    this.clock = new FixedStepClock(layout.physicsHz, layout.maxSteps);
  }

  create(): void {
    const { logicalSize, solids, spawn, camera } = this.layout;
    const { width, height } = this.layout.worldSize ?? logicalSize;
    this.cameraController = camera ? new CameraController(camera, spawn.y) : undefined;
    if (camera) this.cameras.main.setBounds(0, 0, width, height);
    this.physics.world.setBounds(0, 0, width, height);
    const grid = this.add.graphics();
    grid.fillStyle(0x454c66, 0.35);
    for (let x = 0; x < width; x += 16) grid.fillRect(x, 0, 1, height);
    for (let y = 0; y < height; y += 16) grid.fillRect(0, y, width, 1);

    const platforms = solids.map((solid) => {
      const rect = this.add
        .rectangle(solid.x, solid.y, solid.width, solid.height, 0x69758b)
        .setOrigin(0);
      this.physics.add.existing(rect, true);
      return rect;
    });
    if (this.layout.stompTargets) {
      this.combat = new StompController(this.layout.stompTargets);
      for (const target of this.layout.stompTargets) {
        const shape = this.add
          .rectangle(target.x, target.y, target.width, target.height, 0xb66b57)
          .setOrigin(0);
        this.targets.set(target.id, shape);
      }
      this.onCombat?.(this.combat.getSnapshot());
    }
    this.health = this.layout.health ? new HealthController(this.layout.health) : undefined;
    if (this.health) this.onHealth?.(this.health.getSnapshot());
    const shape = this.add.rectangle(
      spawn.x,
      spawn.y,
      this.config.bodyWidth,
      this.config.bodyHeight,
      0xfff1d0,
    );
    this.physics.add.existing(shape);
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

  private resolveCombat(before: PlayerSnapshot, after: PlayerSnapshot): void {
    if (!this.combat) return;
    const previous = this.combat.getSnapshot();
    const current = this.combat.update(this.combatRect(before), this.combatRect(after));
    if (current === previous) return;
    for (const id of current.defeatedIds) {
      const target = this.targets.get(id);
      if (target) target.destroy();
      this.targets.delete(id);
    }
    this.onCombat?.(current);
  }

  private resolveHealth(snapshot: PlayerSnapshot, stepMs: number): void {
    const health = this.health;
    if (!health) return;
    const before = health.getSnapshot();
    health.advance(stepMs);
    if (this.combat?.hasDamageContact(this.combatRect(snapshot))) health.applyDamage();
    const after = health.getSnapshot();
    if (after !== before) this.onHealth?.(after);
  }

  private presentCamera(targetY: number): void {
    const snapshot = this.cameraController?.update(targetY);
    if (!snapshot) return;
    this.cameras.main.setScroll(0, snapshot.scrollY);
    this.onCamera?.(snapshot);
  }

  resetClock(): void {
    this.clock.reset();
  }

  private release(): void {
    this.events.off('shutdown', this.release, this);
    this.events.off('destroy', this.release, this);
    this.clock.reset();
    this.player?.dispose();
    this.player = undefined;
    this.adapter = undefined;
    this.cameraController = undefined;
    this.combat = undefined;
    this.health = undefined;
    this.targets.clear();
  }

  update(_time: number, delta: number): void {
    const player = this.player;
    const adapter = this.adapter;
    if (!player || !adapter || this.health?.getSnapshot().dead) return;
    this.clock.advance(delta, () => {
      if (this.health?.getSnapshot().dead) return false;
      const input = this.runtime.samplePhysicsInput();
      if (!input) return false;
      const before = player.getSnapshot();
      const stepMs = 1000 / this.layout.physicsHz;
      player.update(input, stepMs);
      adapter.prepareStep();
      this.physics.world.singleStep();
      const snapshot = player.syncContacts();
      this.resolveCombat(before, snapshot);
      this.presentCamera(snapshot.y);
      this.ticks += 1;
      this.onFrame(snapshot, this.ticks);
      this.resolveHealth(snapshot, stepMs);
      return true;
    });
  }
}
