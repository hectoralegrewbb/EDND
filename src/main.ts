import { viewportConfig } from './config/viewport';
import { createBrowserViewportSource, ViewportManager } from './modules/viewport';
import type { ViewportMetrics } from './modules/viewport';
import './styles/global.css';

const status = document.querySelector<HTMLParagraphElement>('#status');
const retry = document.querySelector<HTMLButtonElement>('#retry');
const parent = document.querySelector<HTMLDivElement>('#game');
const surface = document.querySelector<HTMLDivElement>('#game-surface');

if (!status || !retry || !parent || !surface) {
  throw new Error('Bootstrap markup is incomplete');
}

const statusElement = status;
const retryButton = retry;
const gameParent = parent;
const gameSurface = surface;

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

  function cleanup(): void {
    if (disposed) return;
    disposed = true;
    window.clearTimeout(timeout);
    window.removeEventListener('pagehide', onPageHide);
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
