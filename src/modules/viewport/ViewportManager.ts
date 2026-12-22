import { calculateMetrics, validateLogicalSize } from './ViewportMath';
import type {
  ViewportConfig,
  ViewportListener,
  ViewportMetrics,
  ViewportOrientation,
  ViewportSource,
} from './ViewportTypes';

export class ViewportManager {
  private readonly config: ViewportConfig;
  private readonly listeners = new Set<ViewportListener>();
  private readonly unsubscribeSource: () => void;
  private metrics: ViewportMetrics;
  private disposed = false;

  constructor(config: ViewportConfig, source: ViewportSource) {
    validateLogicalSize(config.logicalSize);
    this.config = Object.freeze({
      logicalSize: Object.freeze({ ...config.logicalSize }),
      preferIntegerScale: config.preferIntegerScale,
    });
    this.metrics = calculateMetrics(source.read(), this.config);
    this.unsubscribeSource = source.subscribe(() => {
      if (this.disposed) return;
      const next = calculateMetrics(source.read(), this.config);
      if (JSON.stringify(next) === JSON.stringify(this.metrics)) return;
      this.metrics = next;
      for (const listener of [...this.listeners]) {
        if (this.disposed) break;
        if (this.listeners.has(listener)) listener(next);
      }
    });
  }

  getMetrics(): ViewportMetrics {
    return this.metrics;
  }

  getOrientation(): ViewportOrientation {
    return this.metrics.orientation;
  }

  /** Subscribe to changes; read the initial value via getMetrics(). */
  subscribe(listener: ViewportListener): () => void {
    if (this.disposed) throw new Error('ViewportManager has been disposed');
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.listeners.clear();
    this.unsubscribeSource();
  }
}

/** Browser adapter. The container is already inset by the layout's safe-area padding. */
export function createBrowserViewportSource(container: HTMLElement): ViewportSource {
  return {
    read() {
      const style = window.getComputedStyle(container);
      const inset = (side: string) => Number.parseFloat(style.getPropertyValue(side)) || 0;

      return {
        container: { width: container.clientWidth, height: container.clientHeight },
        viewport: { width: window.innerWidth, height: window.innerHeight },
        devicePixelRatio: window.devicePixelRatio,
        safeArea: {
          top: inset('--safe-area-top'),
          right: inset('--safe-area-right'),
          bottom: inset('--safe-area-bottom'),
          left: inset('--safe-area-left'),
        },
      };
    },
    subscribe(listener) {
      const observer = new ResizeObserver(listener);
      const visualViewport = window.visualViewport;
      let dprQuery: MediaQueryList | undefined;

      function watchDpr(): void {
        dprQuery?.removeEventListener('change', onDprChange);
        dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
        dprQuery.addEventListener('change', onDprChange);
      }

      function onDprChange(): void {
        watchDpr();
        listener();
      }

      observer.observe(container);
      window.addEventListener('resize', listener);
      visualViewport?.addEventListener('resize', listener);
      watchDpr();

      return () => {
        observer.disconnect();
        window.removeEventListener('resize', listener);
        visualViewport?.removeEventListener('resize', listener);
        dprQuery?.removeEventListener('change', onDprChange);
      };
    },
  };
}
