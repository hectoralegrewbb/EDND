import { gamepadConfig, keyboardConfig } from './config/input';
import { combatSandboxConfig } from './config/combatSandbox';
import type { CombatSnapshot, HealthSnapshot } from './modules/combat';
import { enemySandboxConfig } from './config/enemySandbox';
import type { EnemySnapshot } from './modules/enemies';
import { verticalSliceConfig } from './config/verticalSlice';
import { ROOT_CAVE_RENDER_SCALE } from './modules/presentation';
import type { RunSnapshot } from './modules/progression';
import { hazardSandboxConfig } from './config/hazardSandbox';
import type { HazardSnapshot } from './modules/hazards';
import { healthSandboxConfig } from './config/healthSandbox';
import { descentSandboxConfig } from './config/descentSandbox';
import type { CameraSnapshot } from './modules/camera';
import { movementSandboxConfig } from './config/movementSandbox';
import { playerConfig } from './config/player';
import type { PlayerSnapshot } from './modules/player';
import { sandboxConfig } from './config/sandbox';
import { GameRuntime } from './core';
import type { RuntimeFrame } from './core';
import { viewportConfig } from './config/viewport';
import { createBrowserViewportSource, ViewportManager } from './modules/viewport';
import type { ViewportMetrics } from './modules/viewport';
import { GamepadAdapter, InputManager, KeyboardAdapter, TouchAdapter } from './modules/input';
import type { InputSnapshot } from './modules/input';
import { createBrowserLifecycleSource, LifecycleManager } from './platform/lifecycle';
import type { LifecycleSnapshot } from './platform/lifecycle';
import './styles/global.css';

const status = document.querySelector<HTMLParagraphElement>('#status');
const retry = document.querySelector<HTMLButtonElement>('#retry');
const parent = document.querySelector<HTMLDivElement>('#game');
const surface = document.querySelector<HTMLDivElement>('#game-surface');

const controls = document.querySelector<HTMLElement>('#input-controls');
const inputState = document.querySelector<HTMLParagraphElement>('#input-state');

const lifecyclePanel = document.querySelector<HTMLElement>('#lifecycle-panel');
const lifecycleState = document.querySelector<HTMLParagraphElement>('#lifecycle-state');
const resume = document.querySelector<HTMLButtonElement>('#resume-game');
const tickCounter = document.querySelector<HTMLElement>('#simulation-ticks');
const markerState = document.querySelector<HTMLElement>('#marker-state');
const viewportState = document.querySelector<HTMLElement>('#viewport-state');

if (
  !status ||
  !retry ||
  !parent ||
  !surface ||
  !controls ||
  !inputState ||
  !lifecyclePanel ||
  !lifecycleState ||
  !resume ||
  !tickCounter ||
  !markerState ||
  !viewportState
) {
  throw new Error('Bootstrap markup is incomplete');
}

const statusElement = status;
const retryButton = retry;
const gameParent = parent;
const gameSurface = surface;
const inputControls = controls;
const inputStatus = inputState;
const lifecycleRoot = lifecyclePanel;
const lifecycleStatus = lifecycleState;
const resumeButton = resume;
const ticksElement = tickCounter;
const markerElement = markerState;
const viewportElement = viewportState;
const inputButtons = [...inputControls.querySelectorAll<HTMLButtonElement>('button')];

function renderInput(snapshot: InputSnapshot): void {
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

function renderFrame(frame: RuntimeFrame): void {
  ticksElement.textContent = String(frame.ticks);
  markerElement.dataset.x = String(frame.x);
  markerElement.dataset.y = String(frame.y);
  markerElement.dataset.jump = String(frame.jumpActive);
  const text = `Marcador: ${frame.x.toFixed(1)}, ${frame.y.toFixed(1)}`;
  if (markerElement.textContent !== text) markerElement.textContent = text;
}

function renderPlayer(snapshot: PlayerSnapshot, ticks: number): void {
  ticksElement.textContent = String(ticks);
  markerElement.dataset.x = String(snapshot.x);
  markerElement.dataset.y = String(snapshot.y);
  markerElement.dataset.vx = String(snapshot.velocityX);
  markerElement.dataset.vy = String(snapshot.velocityY);
  markerElement.dataset.grounded = String(snapshot.grounded);
  markerElement.dataset.left = String(snapshot.touchingLeft);
  markerElement.dataset.right = String(snapshot.touchingRight);
  markerElement.dataset.ceiling = String(snapshot.touchingCeiling);
  if (snapshot.touchingCeiling) markerElement.dataset.ceilingHit = 'true';
  markerElement.dataset.state = snapshot.state;
  markerElement.dataset.wallSliding = String(snapshot.wallSliding ?? false);
  markerElement.dataset.wallJumping = String(snapshot.wallJumping ?? false);
  if (snapshot.wallGripRemainingMs !== undefined) {
    markerElement.dataset.wallGripMs = String(snapshot.wallGripRemainingMs);
  }
  markerElement.dataset.jump = String(snapshot.state === 'jumping');
  const position = `X ${snapshot.x.toFixed(1)} · Y ${snapshot.y.toFixed(1)}`;
  const velocity = `VX ${snapshot.velocityX.toFixed(0)} · VY ${snapshot.velocityY.toFixed(0)}`;
  const state = snapshot.wallSliding ? 'wall slide' : snapshot.state;
  const grip = snapshot.wallGripRemainingMs;
  const stamina = grip === undefined ? '' : ` · Agarre ${Math.ceil(grip)} ms`;
  markerElement.textContent = `${position} · ${velocity} · ${state}${stamina}`;
  const previousMax = Number(markerElement.dataset.maxFallVy ?? 0);
  markerElement.dataset.maxFallVy = String(Math.max(previousMax, snapshot.velocityY));
}

function renderCamera(snapshot: CameraSnapshot): void {
  markerElement.dataset.cameraY = String(snapshot.scrollY);
  markerElement.dataset.cameraMaxY = String(snapshot.maxScrollY);
  markerElement.dataset.screenY = String(snapshot.targetScreenY);
  const cameraLabel = document.querySelector<HTMLElement>('#camera-state');
  if (cameraLabel) {
    cameraLabel.hidden = false;
    const depth = snapshot.scrollY.toFixed(0);
    cameraLabel.textContent = `Cámara: ${depth} / ${snapshot.maxScrollY} px`;
  }
}

function renderCombat(snapshot: CombatSnapshot): void {
  markerElement.dataset.stompCount = String(snapshot.stompCount);
  markerElement.dataset.activeTargets = String(snapshot.activeIds.length);
  const label = document.querySelector<HTMLElement>('#combat-state');
  if (label) {
    label.hidden = false;
    label.textContent = `Stomp: ${snapshot.stompCount} · Objetivos: ${snapshot.activeIds.length}`;
  }
}

function renderHealth(snapshot: HealthSnapshot): void {
  markerElement.dataset.hearts = String(snapshot.hearts);
  markerElement.dataset.maxHearts = String(snapshot.maxHearts);
  markerElement.dataset.invulnerabilityMs = String(snapshot.invulnerabilityRemainingMs);
  markerElement.dataset.dead = String(snapshot.dead);
  const label = document.querySelector<HTMLElement>('#health-state');
  if (label) {
    label.hidden = false;
    const hearts = '♥'.repeat(snapshot.hearts) + '♡'.repeat(snapshot.maxHearts - snapshot.hearts);
    label.textContent = snapshot.dead
      ? `${hearts} · Sin vida`
      : `${hearts} · ${snapshot.hearts}/${snapshot.maxHearts}`;
  }
}

function renderEnemies(snapshots: readonly EnemySnapshot[]): void {
  const patrol = snapshots.find((enemy) => enemy.id === 'ledge-patrol');
  markerElement.dataset.patrolCount = String(snapshots.length);
  if (patrol) {
    markerElement.dataset.patrolX = String(patrol.x);
    markerElement.dataset.patrolDirection = String(patrol.direction);
  }
  const label = document.querySelector<HTMLElement>('#enemy-state');
  if (label) {
    label.hidden = false;
    label.textContent = `Patrullas activas: ${snapshots.length}`;
  }
}

function renderHazards(snapshots: readonly HazardSnapshot[]): void {
  const steam = snapshots.find((hazard) => hazard.id === 'steam');
  if (!steam) return;
  markerElement.dataset.steamPhase = steam.phase;
  markerElement.dataset.steamRemainingMs = String(steam.remainingMs ?? 0);
  const label = document.querySelector<HTMLElement>('#hazard-state');
  if (label) {
    label.hidden = false;
    const phases = { warning: 'Aviso', active: 'Activo', rest: 'Reposo' };
    label.textContent = `Vapor: ${phases[steam.phase]}`;
  }
}

function renderRun(snapshot: RunSnapshot): void {
  markerElement.dataset.runStatus = snapshot.status;
  const label = document.querySelector<HTMLElement>('#run-state');
  if (label) {
    label.hidden = false;
    const labels = {
      running: 'Objetivo: alcanzá la salida verde al fondo',
      completed: 'Recorrido completado',
      failed: 'Recorrido fallido',
    };
    label.textContent = labels[snapshot.status];
  }
}

function fail(): void {
  statusElement.dataset.state = 'error';
  statusElement.textContent = 'No se pudo iniciar el motor gráfico.';
  retryButton.hidden = false;
}

function applyViewport(metrics: ViewportMetrics): void {
  gameSurface.style.width = `${metrics.displaySize.width}px`;
  gameSurface.style.height = `${metrics.displaySize.height}px`;
  gameSurface.dataset.orientation = metrics.orientation;
  gameSurface.dataset.dpr = String(metrics.devicePixelRatio);
  gameSurface.dataset.scaleMode = metrics.mode;
  const { width, height } = metrics.logicalSize;
  viewportElement.textContent = `${width}×${height} · ${metrics.factor.toFixed(2)}x · DPR ${metrics.devicePixelRatio}`;
  viewportElement.dataset.orientation = metrics.orientation;
}

const handleRetry = () => window.location.reload();
retryButton.addEventListener('click', handleRetry);

async function bootstrap(): Promise<void> {
  let disposed = false;
  let timeout: number | undefined;
  let disposeViewport: (() => void) | undefined;
  let destroyGame: (() => void) | undefined;
  let disposeInput: (() => void) | undefined;
  let disposeLifecycle: (() => void) | undefined;
  let disposeRuntime: (() => void) | undefined;

  function cleanup(): void {
    if (disposed) return;
    disposed = true;
    window.clearTimeout(timeout);
    window.removeEventListener('pagehide', onPageHide);
    disposeRuntime?.();
    disposeLifecycle?.();
    disposeInput?.();
    disposeViewport?.();
    destroyGame?.();
  }

  function onPageHide(event: PageTransitionEvent): void {
    if (!event.persisted) cleanup();
  }

  window.addEventListener('pagehide', onPageHide);

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      cleanup();
      retryButton.removeEventListener('click', handleRetry);
    });
  }

  try {
    const { default: Phaser } = await import('phaser');
    const { IntegrationSandboxScene } = await import('./scenes/IntegrationSandboxScene');
    if (disposed) return;

    const mode = new URLSearchParams(window.location.search).get('mode');
    const rootCave = mode === 'level1';
    const slice = mode === 'slice' || rootCave;
    document.body.dataset.rootCave = String(rootCave);
    const descent = mode === 'descent' || slice;
    const enemies = mode === 'enemies' || slice;
    const hazards = mode === 'hazards' || slice;
    const health = mode === 'health' || enemies || hazards;
    const combat = mode === 'combat' || health;
    const movement = mode === 'movement' || descent || combat;
    const layouts = {
      level1: verticalSliceConfig,
      slice: verticalSliceConfig,
      hazards: hazardSandboxConfig,
      enemies: enemySandboxConfig,
      health: healthSandboxConfig,
      combat: combatSandboxConfig,
      descent: descentSandboxConfig,
    };
    const isLayout =
      mode === 'level1' ||
      mode === 'slice' ||
      mode === 'hazards' ||
      mode === 'enemies' ||
      mode === 'health' ||
      mode === 'combat' ||
      mode === 'descent';
    const layout = isLayout ? layouts[mode] : movementSandboxConfig;
    const movementModule = movement ? await import('./scenes/MovementSandboxScene') : null;
    if (disposed) return;
    const renderScale = rootCave ? ROOT_CAVE_RENDER_SCALE : 1;
    const displayConfig = movement
      ? {
          ...viewportConfig,
          logicalSize: {
            width: layout.logicalSize.width * renderScale,
            height: layout.logicalSize.height * renderScale,
          },
        }
      : viewportConfig;
    const viewport = new ViewportManager(displayConfig, createBrowserViewportSource(gameParent));
    disposeViewport = () => viewport.dispose();
    const initialMetrics = viewport.getMetrics();
    applyViewport(initialMetrics);

    const input = new InputManager([
      new KeyboardAdapter(window, keyboardConfig),
      new TouchAdapter(inputControls),
      new GamepadAdapter(gamepadConfig),
    ]);
    disposeInput = () => {
      input.dispose();
      renderInput(input.getSnapshot());
      for (const button of inputButtons) button.disabled = true;
    };

    const lifecycle = new LifecycleManager(createBrowserLifecycleSource(window, document));
    disposeLifecycle = () => lifecycle.dispose();
    let gameOver = false;
    let runComplete = false;
    function renderLifecycle(snapshot: LifecycleSnapshot): void {
      lifecycleRoot.dataset.state = snapshot.state;
      const terminal = gameOver || runComplete;
      const running = snapshot.state === 'running' && !terminal;
      for (const button of inputButtons) button.disabled = !running;
      resumeButton.hidden = terminal || running || snapshot.state === 'booting';
      resumeButton.disabled = terminal || !snapshot.canResume;
      const labels = {
        booting: 'Inicializando',
        running: 'Simulación activa',
        paused: snapshot.canResume ? 'En pausa. Confirmá para continuar.' : 'Esperando foco',
        suspended: 'Simulación suspendida',
        disposed: 'Simulación finalizada',
      };
      if (runComplete) {
        lifecycleStatus.textContent = 'Salida alcanzada. Recorrido completado.';
      } else if (gameOver) {
        lifecycleStatus.textContent = 'Sin vida. Reiniciá la prueba.';
      } else {
        lifecycleStatus.textContent = labels[snapshot.state];
      }
    }

    let resetMovementClock: (() => void) | undefined;
    function applyLifecycle(snapshot: LifecycleSnapshot): void {
      resetMovementClock?.();
      if (snapshot.state === 'running') {
        if (game.isPaused) {
          game.loop.resetDelta();
          game.resume();
        }
      } else if (snapshot.state !== 'booting' && !game.isPaused) {
        game.pause();
      }
      renderLifecycle(snapshot);
    }

    const handleResume = () => {
      if (!gameOver && !runComplete) runtime.resume();
    };

    const runtime = new GameRuntime(
      { input, viewport, lifecycle },
      {
        onInput: renderInput,
        onLifecycle: applyLifecycle,
        onViewport(metrics) {
          applyViewport(metrics);
          if (metrics.factor > 0 && statusElement.dataset.state === 'ready') {
            game.scale.getParentBounds();
            game.scale.refresh();
          }
        },
      },
      sandboxConfig,
    );
    disposeRuntime = () => runtime.dispose();

    const onReady = () => {
      if (disposed) return;
      statusElement.dataset.state = 'ready';
      if (rootCave) {
        statusElement.textContent = 'Nivel 1 · Cavernas de raíces';
      } else if (slice) {
        statusElement.textContent = 'Vertical Slice 4.1 · recorrido técnico';
      } else if (hazards) {
        statusElement.textContent = 'Hazard Sandbox 3.4 · peligros';
      } else if (enemies) {
        statusElement.textContent = 'Enemy Sandbox 3.3 · patrullaje';
      } else if (health) {
        statusElement.textContent = 'Combat Sandbox 3.2 · salud y daño';
      } else if (combat) {
        statusElement.textContent = 'Combat Sandbox 3.1 · stomp';
      } else if (descent) {
        statusElement.textContent = 'Descent Sandbox · cámara vertical';
      } else if (movement) {
        statusElement.textContent = 'Movement Sandbox 2.3.2 · resistencia de agarre';
      } else {
        statusElement.textContent = 'Motor gráfico listo · prueba técnica';
      }
      window.clearTimeout(timeout);
      runtime.start();
    };

    let scene: import('phaser').Scene;
    if (movementModule) {
      const movementScene = new movementModule.MovementSandboxScene(
        runtime,
        playerConfig,
        onReady,
        renderPlayer,
        layout,
        descent ? renderCamera : undefined,
        combat ? renderCombat : undefined,
        health
          ? (snapshot) => {
              renderHealth(snapshot);
              if (snapshot.dead && !gameOver) {
                gameOver = true;
                retryButton.textContent = 'Reiniciar prueba';
                retryButton.hidden = false;
                lifecycle.pause();
              }
            }
          : undefined,
        enemies ? renderEnemies : undefined,
        hazards ? renderHazards : undefined,
        slice
          ? (snapshot) => {
              renderRun(snapshot);
              if (snapshot.status === 'completed' && !runComplete) {
                runComplete = true;
                retryButton.textContent = 'Volver a jugar';
                retryButton.hidden = false;
                lifecycle.pause();
              }
            }
          : undefined,
        rootCave,
      );
      resetMovementClock = () => movementScene.resetClock();
      scene = movementScene;
    } else {
      scene = new IntegrationSandboxScene(
        runtime,
        initialMetrics.logicalSize,
        sandboxConfig,
        onReady,
        renderFrame,
      );
    }

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: gameSurface,
      width: initialMetrics.logicalSize.width,
      height: initialMetrics.logicalSize.height,
      backgroundColor: '#1d2030',
      pixelArt: true,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      ...(movement
        ? {
            physics: {
              default: 'arcade',
              arcade: {
                gravity: { x: 0, y: 0 },
                fps: layout.physicsHz,
                fixedStep: true,
                customUpdate: true,
              },
            },
          }
        : {}),
      scene,
    });
    destroyGame = () => game.destroy(true);
    resumeButton.addEventListener('click', handleResume);
    disposeLifecycle = () => {
      resumeButton.removeEventListener('click', handleResume);
      lifecycle.dispose();
      renderLifecycle(lifecycle.getSnapshot());
    };
    renderLifecycle(lifecycle.getSnapshot());

    if (statusElement.dataset.state !== 'ready') {
      timeout = window.setTimeout(() => {
        cleanup();
        fail();
      }, 15_000);
    }
  } catch {
    if (!disposed) {
      cleanup();
      fail();
    }
  }
}

void bootstrap();
