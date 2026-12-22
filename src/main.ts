import './styles/global.css';

const status = document.querySelector<HTMLParagraphElement>('#status');
const retry = document.querySelector<HTMLButtonElement>('#retry');
const parent = document.querySelector<HTMLDivElement>('#game');

if (!status || !retry || !parent) {
  throw new Error('Bootstrap markup is incomplete');
}

const statusElement = status;
const retryButton = retry;
const gameParent = parent;

function fail(): void {
  statusElement.dataset.state = 'error';
  statusElement.textContent = 'No se pudo iniciar el motor gráfico.';
  retryButton.hidden = false;
}

retryButton.addEventListener('click', () => window.location.reload());

async function bootstrap(): Promise<void> {
  try {
    const { default: Phaser } = await import('phaser');
    // Temporary diagnostic dimensions, not a gameplay resolution.
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: gameParent,
      width: 160,
      height: 160,
      backgroundColor: '#1d2030',
      pixelArt: true,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: {
        create() {
          statusElement.dataset.state = 'ready';
          statusElement.textContent = 'Motor gráfico listo · prueba técnica';
        },
      },
    });

    const timeout = window.setTimeout(() => {
      if (statusElement.dataset.state !== 'ready') {
        game.destroy(true);
        fail();
      }
    }, 15_000);

    window.addEventListener(
      'pagehide',
      (event) => {
        if (!event.persisted) {
          window.clearTimeout(timeout);
          game.destroy(true);
        }
      },
      { once: true },
    );

    if (import.meta.hot) {
      import.meta.hot.dispose(() => {
        window.clearTimeout(timeout);
        game.destroy(true);
      });
    }
  } catch {
    fail();
  }
}

void bootstrap();
