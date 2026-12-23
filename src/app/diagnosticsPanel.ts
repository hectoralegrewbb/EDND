import type { CameraSnapshot } from '../modules/camera';
import type { CombatSnapshot, HealthSnapshot } from '../modules/combat';
import type { EnemySnapshot } from '../modules/enemies';
import type { HazardSnapshot } from '../modules/hazards';
import type { InputSnapshot } from '../modules/input';
import type { PlayerSnapshot } from '../modules/player';
import type { RunSnapshot } from '../modules/progression';
import type { RuntimeFrame } from '../core';
import type { ViewportMetrics } from '../modules/viewport';

export interface DiagnosticsElements {
  readonly inputStatus: HTMLElement;
  readonly inputButtons: readonly HTMLButtonElement[];
  readonly ticks: HTMLElement;
  readonly marker: HTMLElement;
  readonly viewport: HTMLElement;
}

/** DOM read-outs used by the E2E suite and by playtests. Holds no game state. */
export class DiagnosticsPanel {
  constructor(
    private readonly elements: DiagnosticsElements,
    private readonly root: Document = document,
  ) {}

  private reveal(selector: string, text: string): void {
    const label = this.root.querySelector<HTMLElement>(selector);
    if (!label) return;
    label.hidden = false;
    if (label.textContent !== text) label.textContent = text;
  }

  renderInput(snapshot: InputSnapshot): void {
    const { inputStatus, inputButtons } = this.elements;
    inputStatus.dataset.moveX = String(snapshot.moveX);
    const held: string[] = [];
    for (const [action, state] of Object.entries(snapshot.actions)) {
      const button = inputButtons.find((item) => item.dataset.inputAction === action);
      if (button) button.dataset.held = String(state.held);
      if (state.held) held.push(action);
    }
    const text = held.length ? `X: ${snapshot.moveX} · ${held.join(', ')}` : 'X: 0 · Sin acciones';
    if (inputStatus.textContent !== text) inputStatus.textContent = text;
  }

  renderFrame(frame: RuntimeFrame): void {
    const { marker, ticks } = this.elements;
    ticks.textContent = String(frame.ticks);
    marker.dataset.x = String(frame.x);
    marker.dataset.y = String(frame.y);
    marker.dataset.jump = String(frame.jumpActive);
    const text = `Marcador: ${frame.x.toFixed(1)}, ${frame.y.toFixed(1)}`;
    if (marker.textContent !== text) marker.textContent = text;
  }

  renderPlayer(snapshot: PlayerSnapshot, tickCount: number): void {
    const { marker, ticks } = this.elements;
    ticks.textContent = String(tickCount);
    const data = marker.dataset;
    data.x = String(snapshot.x);
    data.y = String(snapshot.y);
    data.vx = String(snapshot.velocityX);
    data.vy = String(snapshot.velocityY);
    data.grounded = String(snapshot.grounded);
    data.left = String(snapshot.touchingLeft);
    data.right = String(snapshot.touchingRight);
    data.ceiling = String(snapshot.touchingCeiling);
    if (snapshot.touchingCeiling) data.ceilingHit = 'true';
    data.state = snapshot.state;
    data.wallSliding = String(snapshot.wallSliding ?? false);
    data.wallJumping = String(snapshot.wallJumping ?? false);
    if (snapshot.wallGripRemainingMs !== undefined) {
      data.wallGripMs = String(snapshot.wallGripRemainingMs);
    }
    data.jump = String(snapshot.state === 'jumping');
    const position = `X ${snapshot.x.toFixed(1)} · Y ${snapshot.y.toFixed(1)}`;
    const velocity = `VX ${snapshot.velocityX.toFixed(0)} · VY ${snapshot.velocityY.toFixed(0)}`;
    const state = snapshot.wallSliding ? 'wall slide' : snapshot.state;
    const grip = snapshot.wallGripRemainingMs;
    const stamina = grip === undefined ? '' : ` · Agarre ${Math.ceil(grip)} ms`;
    marker.textContent = `${position} · ${velocity} · ${state}${stamina}`;
    const previousMax = Number(data.maxFallVy ?? 0);
    data.maxFallVy = String(Math.max(previousMax, snapshot.velocityY));
  }

  renderCamera(snapshot: CameraSnapshot): void {
    const data = this.elements.marker.dataset;
    data.cameraY = String(snapshot.scrollY);
    data.cameraMaxY = String(snapshot.maxScrollY);
    data.screenY = String(snapshot.targetScreenY);
    this.reveal(
      '#camera-state',
      `Cámara: ${snapshot.scrollY.toFixed(0)} / ${snapshot.maxScrollY} px`,
    );
  }

  renderCombat(snapshot: CombatSnapshot): void {
    const data = this.elements.marker.dataset;
    data.stompCount = String(snapshot.stompCount);
    data.activeTargets = String(snapshot.activeIds.length);
    this.reveal(
      '#combat-state',
      `Stomp: ${snapshot.stompCount} · Objetivos: ${snapshot.activeIds.length}`,
    );
  }

  renderHealth(snapshot: HealthSnapshot): void {
    const data = this.elements.marker.dataset;
    data.hearts = String(snapshot.hearts);
    data.maxHearts = String(snapshot.maxHearts);
    data.invulnerabilityMs = String(snapshot.invulnerabilityRemainingMs);
    data.dead = String(snapshot.dead);
    const hearts = '♥'.repeat(snapshot.hearts) + '♡'.repeat(snapshot.maxHearts - snapshot.hearts);
    this.reveal(
      '#health-state',
      snapshot.dead
        ? `${hearts} · Sin vida`
        : `${hearts} · ${snapshot.hearts}/${snapshot.maxHearts}`,
    );
  }

  renderEnemies(snapshots: readonly EnemySnapshot[]): void {
    const data = this.elements.marker.dataset;
    const patrol = snapshots.find((enemy) => enemy.id === 'ledge-patrol');
    data.patrolCount = String(snapshots.length);
    if (patrol) {
      data.patrolX = String(patrol.x);
      data.patrolDirection = String(patrol.direction);
    }
    this.reveal('#enemy-state', `Patrullas activas: ${snapshots.length}`);
  }

  renderHazards(snapshots: readonly HazardSnapshot[]): void {
    const steam = snapshots.find((hazard) => hazard.id === 'steam');
    if (!steam) return;
    const data = this.elements.marker.dataset;
    data.steamPhase = steam.phase;
    data.steamRemainingMs = String(steam.remainingMs ?? 0);
    const phases = { warning: 'Aviso', active: 'Activo', rest: 'Reposo' };
    this.reveal('#hazard-state', `Vapor: ${phases[steam.phase]}`);
  }

  renderRun(snapshot: RunSnapshot): void {
    this.elements.marker.dataset.runStatus = snapshot.status;
    const labels = {
      running: 'Objetivo: alcanzá la salida verde al fondo',
      completed: 'Recorrido completado',
      failed: 'Recorrido fallido',
    };
    this.reveal('#run-state', labels[snapshot.status]);
  }

  renderViewport(metrics: ViewportMetrics): void {
    const { width, height } = metrics.logicalSize;
    const { viewport } = this.elements;
    viewport.textContent = `${width}×${height} · ${metrics.factor.toFixed(2)}x · DPR ${metrics.devicePixelRatio}`;
    viewport.dataset.orientation = metrics.orientation;
  }
}
