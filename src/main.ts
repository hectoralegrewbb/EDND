import { gamepadConfig, keyboardConfig } from './config/input';
import { viewportConfig } from './config/viewport';
import { createBrowserViewportSource, ViewportManager } from './modules/viewport';
import type { ViewportMetrics } from './modules/viewport';
import { GamepadAdapter, InputManager, KeyboardAdapter, TouchAdapter } from './modules/input';
import type { InputSnapshot } from './modules/input';
import './styles/global.css';

const status = document.querySelector<HTMLParagraphElement>('#status');
const retry = document.querySelector<HTMLButtonElement>('#retry');
const parent = document.querySelector<HTMLDivElement>('#game');
const surface = document.querySelector<HTMLDivElement>('#game-surface');

const controls = document.querySelector<HTMLElement>('#input-controls');
const inputState = document.querySelector<HTMLParagraphElement>('#input-state');

if (!status || !retry || !parent || !surface || !controls || !inputState) {
  throw new Error('Bootstrap markup is incomplete');
}

const statusElement = status;
const retryButton = retry;
const gameParent = parent;
const gameSurface = surface;
const inputControls = controls;
const inputStatus = inputState;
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
}

const handleRetry = () => window.location.reload();
retryButton.addEventListener('click', handleRetry);

async function bootstrap(): Promise<void> {
  let disposed = false;
  let timeout: number | undefined;
  let disposeViewport: (() => void) | undefined;
  let destroyGame: (() => void) | undefined;
  let disposeInput: (() => void) | undefined;

  function cleanup(): void {
    if (disposed) return;
    disposed = true;
    window.clearTimeout(timeout);
    window.removeEventListener('pagehide', onPageHide);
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
    if (disposed) return;

    const viewport = new ViewportManager(viewportConfig, createBrowserViewportSource(gameParent));
    disposeViewport = () => viewport.dispose();
    const initialMetrics = viewport.getMetrics();
    applyViewport(initialMetrics);

    const input = new InputManager([
      new KeyboardAdapter(window, keyboardConfig),
      new TouchAdapter(inputControls),
      new GamepadAdapter(gamepadConfig),
    ]);
    let inputActive = !document.hidden;

    function resetInput(): void {
      input.reset();
      renderInput(input.getSnapshot());
    }

    function suspendInput(): void {
      inputActive = false;
      resetInput();
    }

    function resumeInput(): void {
      resetInput();
      inputActive = !document.hidden;
    }

    function onVisibility(): void {
      if (document.hidden) suspendInput();
      else resumeInput();
    }

    window.addEventListener('blur', suspendInput);
    window.addEventListener('focus', resumeInput);
    window.addEventListener('pagehide', suspendInput);
    window.addEventListener('pageshow', resumeInput);
    document.addEventListener('visibilitychange', onVisibility);
    disposeInput = () => {
      window.removeEventListener('blur', suspendInput);
      window.removeEventListener('focus', resumeInput);
      window.removeEventListener('pagehide', suspendInput);
      window.removeEventListener('pageshow', resumeInput);
      document.removeEventListener('visibilitychange', onVisibility);
      input.dispose();
      renderInput(input.getSnapshot());
      for (const button of inputButtons) button.disabled = true;
    };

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
      scene: {
        create() {
          if (disposed) return;
          statusElement.dataset.state = 'ready';
          statusElement.textContent = 'Motor gráfico listo · prueba técnica';
          window.clearTimeout(timeout);
          for (const button of inputButtons) button.disabled = false;
          renderInput(input.getSnapshot());
        },
        update() {
          if (!disposed && inputActive) renderInput(input.sample());
        },
      },
    });
    destroyGame = () => game.destroy(true);

    const unsubscribe = viewport.subscribe((metrics) => {
      applyViewport(metrics);
      if (metrics.factor > 0 && statusElement.dataset.state === 'ready') {
        game.scale.getParentBounds();
        game.scale.refresh();
      }
    });
    disposeViewport = () => {
      unsubscribe();
      viewport.dispose();
    };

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
