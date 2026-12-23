import Phaser from 'phaser';
import { campaignKeyboardConfig, campaignPlayerConfig, gamepadConfig } from '../config/input';
import { playerConfig } from '../config/player';
import { sandboxConfig } from '../config/sandbox';
import { GameRuntime } from '../core';
import {
  GamepadAdapter,
  InputManager,
  KeyboardAdapter,
  StickAdapter,
  TouchAdapter,
} from '../modules/input';
import { createBrowserViewportSource, ViewportManager } from '../modules/viewport';
import type { ViewportMetrics } from '../modules/viewport';
import { createBrowserLifecycleSource, LifecycleManager } from '../platform/lifecycle';
import {
  campaignSteps,
  clearProgress,
  loadProgress,
  loadSettings,
  newProgress,
  saveProgress,
  saveSettings,
} from '../modules/campaign';
import type { CampaignProgress, CampaignSettings, SimEvent } from '../modules/campaign';
import { CampaignScene } from '../scenes/CampaignScene';
import type { CampaignOutcome } from '../scenes/CampaignScene';
import { createCampaignUi } from './campaignUi';
import type { CampaignScreen } from './campaignUi';
import '../styles/campaign.css';

const ART_SCALE = 2;
const WORLD_WIDTH = 160;

/** Visible world height: taller on portrait phones so more of the shaft shows. */
export function viewHeightFor(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 160;
  const ideal = (WORLD_WIDTH * height) / width;
  return Math.max(160, Math.min(288, Math.floor(ideal / 8) * 8));
}

function vibrate(settings: CampaignSettings, pattern: number | number[]): void {
  if (!settings.haptics) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Some browsers refuse vibration without a recent gesture.
  }
}

function debugStep(search: string): number | undefined {
  const raw = new URLSearchParams(search).get('seccion');
  if (raw === null || !/^\d+$/.test(raw)) return undefined;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 && value < campaignSteps.length
    ? value
    : undefined;
}

export function startCampaign(): void {
  const ui = createCampaignUi(document);
  let progress: CampaignProgress = loadProgress();
  let settings: CampaignSettings = loadSettings();
  let stepIndex = progress.step;
  let touchUsed = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const viewHeight = viewHeightFor(window.innerWidth, window.innerHeight);

  const updateTouch = () => {
    const visible =
      settings.touchControls === 'on' || (settings.touchControls === 'auto' && touchUsed);
    ui.setTouchVisible(visible);
  };
  updateTouch();
  ui.setSettings(settings);
  ui.setContinue(progress.step > 0);

  const stick = new StickAdapter(ui.touchRoot, (view) => ui.showStick(view));
  stick.whenUsed(() => {
    touchUsed = true;
    updateTouch();
  });
  const input = new InputManager([
    new KeyboardAdapter(window, campaignKeyboardConfig),
    stick,
    new TouchAdapter(ui.hudRoot),
    new GamepadAdapter(gamepadConfig),
  ]);
  const viewport = new ViewportManager(
    {
      logicalSize: { width: WORLD_WIDTH * ART_SCALE, height: viewHeight * ART_SCALE },
      preferIntegerScale: true,
    },
    createBrowserViewportSource(ui.root),
  );
  const applyViewport = (metrics: ViewportMetrics) => {
    ui.stage.style.width = `${metrics.displaySize.width}px`;
    ui.stage.style.height = `${metrics.displaySize.height}px`;
  };
  applyViewport(viewport.getMetrics());
  const lifecycle = new LifecycleManager(createBrowserLifecycleSource(window, document));

  // Filled in below; callbacks created earlier read them lazily.
  const live: { game?: Phaser.Game; scene?: CampaignScene } = {};
  const runtime = new GameRuntime(
    { input, viewport, lifecycle },
    {
      onInput: (snapshot) => ui.setJumpHeld(snapshot.actions.jump.held),
      onLifecycle: (snapshot) => {
        live.scene?.resetClock();
        if (snapshot.state === 'running') {
          if (live.game?.isPaused) {
            live.game.loop.resetDelta();
            live.game.resume();
          }
          if (ui.screen === 'paused') ui.show('playing');
        } else if (snapshot.state !== 'booting') {
          if (live.game && !live.game.isPaused) live.game.pause();
          if (ui.screen === 'playing') ui.show('paused');
        }
      },
      onViewport(metrics) {
        applyViewport(metrics);
        live.game?.scale.refresh();
      },
    },
    sandboxConfig,
  );

  const persist = (next: CampaignProgress) => {
    progress = next;
    saveProgress(progress);
    ui.setContinue(progress.step > 0);
  };

  const onEvent = (event: SimEvent) => {
    if (event.type === 'stomp') {
      vibrate(settings, event.boss ? 40 : 15 + Math.min(event.combo, 4) * 5);
      if (event.combo >= 2)
        ui.flashCard(
          event.combo % 3 === 0 ? `Combo x${event.combo} · +1 ♥` : `Combo x${event.combo}`,
        );
    }
    if (event.type === 'hurt') vibrate(settings, [40, 30, 40]);
    if (event.type === 'pickup') {
      vibrate(settings, 10);
      if (
        event.pickup.kind === 'heartContainer' &&
        !progress.containers.includes(event.pickup.id)
      ) {
        persist({
          ...progress,
          maxHearts: Math.min(8, progress.maxHearts + 1),
          containers: [...progress.containers, event.pickup.id],
        });
      }
      if (event.pickup.kind === 'firefly') ui.setLight(live.scene?.fireflyCount ?? 0);
      if (event.pickup.kind === 'bell' && !progress.bells.includes(event.pickup.id)) {
        persist({ ...progress, bells: [...progress.bells, event.pickup.id] });
        ui.flashCard(`¡Cascabel! ${progress.bells.length}/${campaignSteps.length - 1}`);
      }
    }
    if (event.type === 'gatesOpen') ui.flashCard('¡El paso se abrió!');
  };

  const play = (index: number) => {
    stepIndex = index;
    persist({ ...progress, step: index });
    ui.show('playing');
    ui.setLight(0);
    if (lifecycle.getSnapshot().state !== 'running') runtime.resume();
    const game = live.game;
    if (!game) return;
    if (game.scene.isActive('Campaign') || game.scene.isPaused('Campaign')) {
      game.scene.stop('Campaign');
    }
    game.scene.start('Campaign', { stepIndex: index });
  };

  const onOutcome = (outcome: CampaignOutcome) => {
    if (outcome === 'dead') {
      vibrate(settings, [80, 40, 80]);
      ui.show('dead');
      return;
    }
    if (outcome === 'cat') {
      vibrate(settings, [30, 30, 30, 30, 120]);
      persist({ ...progress, step: 0 });
      ui.show('ending');
      return;
    }
    vibrate(settings, 20);
    const next = Math.min(campaignSteps.length - 1, stepIndex + 1);
    window.setTimeout(() => play(next), 250);
  };

  const scene = new CampaignScene({
    runtime,
    config: { ...playerConfig, ...campaignPlayerConfig },
    viewHeight,
    invincible: new URLSearchParams(window.location.search).get('inmortal') === '1',
    collected: () => new Set([...progress.containers, ...progress.bells]),
    maxHearts: () => progress.maxHearts,
    onReady: (step) => {
      ui.setWhere(step);
      ui.flashCard(campaignSteps[stepIndex]?.title ?? '');
    },
    onHealth: (health) => ui.setHearts(health),
    onFrame: (player, ticks) => ui.setFrame(player, ticks, stepIndex),
    onEvent,
    onOutcome,
  });

  ui.onMenu((action) => {
    switch (action) {
      case 'new':
        persist({ ...newProgress, containers: [], bells: [] });
        play(0);
        break;
      case 'continue':
        play(progress.step);
        break;
      case 'options':
      case 'faq':
        ui.show(action);
        break;
      case 'back':
        ui.show('title');
        break;
      case 'reset':
        clearProgress();
        progress = newProgress;
        ui.setContinue(false);
        ui.flashCard('Progreso borrado');
        break;
      case 'resume':
        runtime.resume();
        break;
      case 'restart':
      case 'retry':
        play(stepIndex);
        break;
      case 'quit':
        if (live.game?.scene.isActive('Campaign') || live.game?.scene.isPaused('Campaign')) {
          live.game.scene.stop('Campaign');
        }
        if (lifecycle.getSnapshot().state !== 'running') runtime.resume();
        ui.show('title' satisfies CampaignScreen);
        break;
    }
  });
  ui.onSettings((next) => {
    settings = next;
    saveSettings(settings);
    updateTouch();
  });

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: ui.stage,
    width: WORLD_WIDTH * ART_SCALE,
    height: viewHeight * ART_SCALE,
    backgroundColor: '#10121c',
    pixelArt: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: {
      default: 'arcade',
      arcade: { gravity: { x: 0, y: 0 }, fps: 60, fixedStep: true, customUpdate: true },
    },
  });
  live.game = game;
  live.scene = scene;
  game.scene.add('Campaign', scene, false);
  runtime.start();
  ui.show('title');
  ui.root.dataset.ready = 'true';
  const direct = debugStep(window.location.search);
  if (direct !== undefined) play(direct);

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    runtime.dispose();
    lifecycle.dispose();
    input.dispose();
    viewport.dispose();
    game.destroy(true);
  });
}
