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
  recordClear,
  saveProgress,
  saveSettings,
  sectionId,
  SECTION_COUNT,
  worldFor,
  worlds,
} from '../modules/campaign';
import type { CampaignProgress, CampaignSettings, SimEvent } from '../modules/campaign';
import { CampaignScene } from '../scenes/CampaignScene';
import type { CampaignOutcome, SectionStats } from '../scenes/CampaignScene';
import { formatTime } from '../modules/presentation/ui/hudArt';
import { createCampaignUi } from './campaignUi';
import type { CampaignScreen, WorldEntry } from './campaignUi';
import { createGameAudio } from './gameAudio';
import { haptic, stompPattern, vibrate } from './haptics';
import '../styles/campaign.css';

const ART_SCALE = 2;
const gripDuration = playerConfig.wall?.gripDurationMs ?? 1200;
const WORLD_WIDTH = 160;

/**
 * Visible world height. The shaft is always 160 units wide; the view shows as
 * much of it downward as the screen allows at a whole-number pixel scale, so a
 * phone sees most of a screen's worth of the level at once.
 */
export function viewHeightFor(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 160;
  const artWidth = WORLD_WIDTH * ART_SCALE;
  // Bigger pixels only while the view still shows at least 180 units of shaft.
  const scale = Math.max(1, Math.min(Math.floor(width / artWidth), Math.floor(height / 360)));
  const units = Math.floor(height / (ART_SCALE * scale) / 8) * 8;
  return Math.max(160, Math.min(480, units));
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
  const audio = createGameAudio(settings);
  const worldIndexNow = () => Math.max(0, campaignSteps[stepIndex]?.worldIndex ?? 0);
  ui.onScreen((screen) => audio.setScreen(screen, worldIndexNow()));
  let lastVy = 0;
  let lastGrounded = true;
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
    ui.setPixelScale(metrics.displaySize.width / WORLD_WIDTH);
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

  const worldEntries = (): WorldEntry[] =>
    worlds.map((world) => ({
      name: world.name,
      sections: world.sections.map((_, sectionIndex) => {
        const step = campaignSteps.findIndex(
          (item) => item.worldIndex === world.index && item.sectionIndex === sectionIndex,
        );
        const label = `${world.index + 1}-${sectionIndex + 1}`;
        return {
          step,
          label,
          unlocked: step <= progress.furthest,
          bestMs: progress.records[label]?.bestMs ?? null,
          bell: progress.bells.includes(`bell-${label}`),
        };
      }),
    }));

  const persist = (next: CampaignProgress) => {
    progress = next;
    saveProgress(progress);
    ui.setContinue(progress.step > 0);
  };
  const refreshMenus = () => {
    ui.setWorlds(worldEntries());
    ui.setBellSummary(progress.bells.length, SECTION_COUNT);
  };

  const onEvent = (event: SimEvent) => {
    if (event.type === 'stomp') {
      const heals = event.combo > 0 && event.combo % 3 === 0;
      vibrate(settings.haptics, heals ? haptic.heal : stompPattern(event.combo, event.boss));
      audio.sfx(heals ? 'heart' : 'stomp', event.combo);
      ui.setCombo(event.combo);
      if (heals) ui.flashCard(`Combo x${event.combo} · +1 ♥`, 'gold');
    }
    if (event.type === 'hurt') {
      vibrate(settings.haptics, haptic.hurt);
      audio.sfx('hurt');
    }
    if (event.type === 'bounce' && !event.fromStomp) audio.sfx('spring');
    if (event.type === 'pickup') {
      vibrate(settings.haptics, event.pickup.kind === 'bell' ? haptic.bell : haptic.pickup);
      audio.sfx(
        event.pickup.kind === 'bell'
          ? 'bell'
          : event.pickup.kind === 'firefly'
            ? 'firefly'
            : event.pickup.kind === 'heartContainer'
              ? 'container'
              : 'heart',
      );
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
        ui.setSectionBell(true);
        ui.setBellSummary(progress.bells.length, SECTION_COUNT);
        ui.flashCard(`¡Cascabel! ${progress.bells.length}/${SECTION_COUNT}`, 'gold');
      }
    }
    if (event.type === 'gatesOpen') {
      vibrate(settings.haptics, haptic.gate);
      audio.sfx('gate');
      ui.flashCard('¡El paso se abrió!');
    }
  };

  const play = (index: number) => {
    stepIndex = index;
    persist({ ...progress, step: index, furthest: Math.max(progress.furthest, index) });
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

  /** Saves the record for a cleared section and says how it went. */
  const recordSection = (stats: SectionStats): string | null => {
    const step = campaignSteps[stepIndex];
    const id = step ? sectionId(step) : null;
    if (!id) return null;
    const { record, newTime, firstClear } = recordClear(progress.records[id], {
      elapsedMs: stats.elapsedMs,
      bestCombo: stats.bestCombo,
      hits: stats.hits,
      bell: stats.bell || progress.bells.includes(`bell-${id}`),
    });
    persist({ ...progress, records: { ...progress.records, [id]: record } });
    const time = formatTime(stats.elapsedMs);
    if (newTime) {
      vibrate(settings.haptics, haptic.record);
      audio.sfx('record');
      return `${id} · ${time} · ¡Récord!`;
    }
    vibrate(settings.haptics, haptic.clear);
    audio.sfx('clear');
    return firstClear && stats.hits === 0 ? `${id} · ${time} · ¡Sin golpes!` : `${id} · ${time}`;
  };

  const onOutcome = (outcome: CampaignOutcome, stats: SectionStats) => {
    if (outcome === 'dead') {
      vibrate(settings.haptics, haptic.death);
      audio.sfx('death');
      ui.show('dead');
      return;
    }
    if (outcome === 'cat') {
      vibrate(settings.haptics, haptic.ending);
      audio.sfx('ending');
      recordSection(stats);
      persist({ ...progress, step: 0 });
      refreshMenus();
      ui.show('ending');
      return;
    }
    const summary = recordSection(stats);
    const next = Math.min(campaignSteps.length - 1, stepIndex + 1);
    window.setTimeout(() => {
      play(next);
      // Shown after the next section's title so the player reads the result last.
      if (summary)
        window.setTimeout(
          () => ui.flashCard(summary, summary.includes('¡') ? 'gold' : 'plain'),
          900,
        );
    }, 250);
  };

  const scene = new CampaignScene({
    runtime,
    config: { ...playerConfig, ...campaignPlayerConfig },
    viewHeight,
    invincible: new URLSearchParams(window.location.search).get('inmortal') === '1',
    collected: () => new Set([...progress.containers, ...progress.bells]),
    maxHearts: () => progress.maxHearts,
    onReady: (step) => {
      const id = sectionId(step);
      ui.setWhere(
        id ?? 'Prólogo',
        id ? progress.bells.includes(`bell-${id}`) : null,
        worldFor(step).fireflies,
      );
      const best = id ? progress.records[id] : undefined;
      ui.setPauseRecord(best ? `Mejor tiempo ${formatTime(best.bestMs)}` : null);
      ui.flashCard(campaignSteps[stepIndex]?.title ?? '');
    },
    onHealth: (health) => ui.setHearts(health),
    onFrame: (player, ticks) => {
      // Jump and landing sounds read the body: a sharp rise off the ground, a hard stop.
      if (lastGrounded && !player.grounded && player.velocityY < -150) audio.sfx('jump');
      if (!lastGrounded && player.grounded && lastVy > 220) audio.sfx('land');
      lastGrounded = player.grounded;
      lastVy = player.velocityY;
      ui.setFrame(
        player,
        ticks,
        stepIndex,
        live.scene?.elapsedMs ?? 0,
        (player.wallGripRemainingMs ?? gripDuration) / gripDuration,
      );
    },
    onEvent,
    onOutcome,
  });

  ui.onMenu((action) => {
    switch (action) {
      case 'new':
        // A new run keeps records, bells and unlocked sections: only the route restarts.
        persist({ ...progress, step: 0, maxHearts: 3, containers: [] });
        play(0);
        break;
      case 'continue':
        play(progress.step);
        break;
      case 'worlds':
        refreshMenus();
        ui.show('worlds');
        break;
      case 'options':
      case 'faq':
        ui.show(action);
        break;
      case 'back':
        refreshMenus();
        ui.show('title');
        break;
      case 'reset':
        clearProgress();
        progress = newProgress;
        ui.setContinue(false);
        refreshMenus();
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
        refreshMenus();
        ui.show('title' satisfies CampaignScreen);
        break;
    }
  });
  ui.onSection((step) => {
    if (step < 0 || step > progress.furthest) return;
    vibrate(settings.haptics, haptic.menu);
    audio.sfx('menu');
    play(step);
  });
  ui.onSettings((next) => {
    settings = next;
    saveSettings(settings);
    updateTouch();
    audio.setSettings(settings);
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
  refreshMenus();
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
