import { gamepadConfig, keyboardConfig } from '../config/input';
import { ROOT_CAVE_RENDER_SCALE } from '../modules/presentation';
import { playerConfig } from '../config/player';
import { sandboxConfig } from '../config/sandbox';
import { GameRuntime } from '../core';
import { viewportConfig } from '../config/viewport';
import { createBrowserViewportSource, ViewportManager } from '../modules/viewport';
import type { ViewportMetrics } from '../modules/viewport';
import { GamepadAdapter, InputManager, KeyboardAdapter, TouchAdapter } from '../modules/input';
import { createBrowserLifecycleSource, LifecycleManager } from '../platform/lifecycle';
import type { LifecycleSnapshot } from '../platform/lifecycle';
import { DiagnosticsPanel } from './diagnosticsPanel';
import { resolveGameMode } from './modeRouter';

/** Diagnostic sandboxes (?mode=integration, movement, …, level1). */
export function startSandbox(): void {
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

  const panel = new DiagnosticsPanel({
    inputStatus,
    inputButtons,
    ticks: ticksElement,
    marker: markerElement,
    viewport: viewportElement,
  });
  const renderInput = panel.renderInput.bind(panel);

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
    panel.renderViewport(metrics);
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
      const { IntegrationSandboxScene } = await import('../scenes/IntegrationSandboxScene');
      if (disposed) return;

      const mode = resolveGameMode(window.location.search);
      const { rootCave, slice, descent, enemies, hazards, health, combat, movement, layout } = mode;
      document.body.dataset.rootCave = String(rootCave);
      const movementModule = movement ? await import('../scenes/MovementSandboxScene') : null;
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
        statusElement.textContent = mode.statusLabel;
        window.clearTimeout(timeout);
        runtime.start();
      };

      let scene: import('phaser').Scene;
      if (movementModule) {
        const movementScene = new movementModule.MovementSandboxScene({
          runtime,
          config: playerConfig,
          layout,
          showRootCave: rootCave,
          onReady,
          onFrame: (snapshot, ticks) => panel.renderPlayer(snapshot, ticks),
          onCamera: descent ? (snapshot) => panel.renderCamera(snapshot) : undefined,
          onCombat: combat ? (snapshot) => panel.renderCombat(snapshot) : undefined,
          onHealth: health
            ? (snapshot) => {
                panel.renderHealth(snapshot);
                if (snapshot.dead && !gameOver) {
                  gameOver = true;
                  retryButton.textContent = 'Reiniciar prueba';
                  retryButton.hidden = false;
                  lifecycle.pause();
                }
              }
            : undefined,
          onEnemies: enemies ? (snapshots) => panel.renderEnemies(snapshots) : undefined,
          onHazards: hazards ? (snapshots) => panel.renderHazards(snapshots) : undefined,
          onRun: slice
            ? (snapshot) => {
                panel.renderRun(snapshot);
                if (snapshot.status === 'completed' && !runComplete) {
                  runComplete = true;
                  retryButton.textContent = 'Volver a jugar';
                  retryButton.hidden = false;
                  lifecycle.pause();
                }
              }
            : undefined,
        });
        resetMovementClock = () => movementScene.resetClock();
        scene = movementScene;
      } else {
        scene = new IntegrationSandboxScene(
          runtime,
          initialMetrics.logicalSize,
          sandboxConfig,
          onReady,
          (frame) => panel.renderFrame(frame),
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
}
