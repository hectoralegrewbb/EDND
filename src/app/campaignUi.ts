import type { HealthSnapshot } from '../modules/combat';
import type { StickView } from '../modules/input';
import type { PlayerSnapshot } from '../modules/player';
import type { CampaignSettings } from '../modules/campaign';
import { drawHud, formatTime, HUD_HEIGHT } from '../modules/presentation/ui/hudArt';
import type { HudState } from '../modules/presentation/ui/hudArt';
import { refreshPixelText, setPixelText } from '../modules/presentation/ui/pixelText';

export type CampaignScreen =
  'title' | 'worlds' | 'options' | 'faq' | 'playing' | 'paused' | 'dead' | 'ending';

export type MenuAction =
  | 'new'
  | 'continue'
  | 'worlds'
  | 'options'
  | 'faq'
  | 'back'
  | 'reset'
  | 'resume'
  | 'restart'
  | 'retry'
  | 'quit';

const menuActions: readonly MenuAction[] = [
  'new',
  'continue',
  'worlds',
  'options',
  'faq',
  'back',
  'reset',
  'resume',
  'restart',
  'retry',
  'quit',
];

const panels: Partial<Record<CampaignScreen, string>> = {
  title: '#campaign-title',
  worlds: '#campaign-worlds',
  options: '#campaign-options',
  faq: '#campaign-faq',
  paused: '#campaign-paused',
  dead: '#campaign-dead',
  ending: '#campaign-ending',
};

const touchModes: readonly CampaignSettings['touchControls'][] = ['auto', 'on', 'off'];
const touchNames: Record<CampaignSettings['touchControls'], string> = {
  auto: 'automático',
  on: 'siempre',
  off: 'nunca',
};

export interface WorldEntry {
  readonly name: string;
  readonly sections: readonly {
    readonly step: number;
    readonly label: string;
    readonly unlocked: boolean;
    readonly bestMs: number | null;
    readonly bell: boolean;
  }[];
}

function need<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Campaign markup is missing ${selector}`);
  return element;
}

/** DOM shell around the canvas: menus, HUD, touch visuals and the title card. */
export function createCampaignUi(doc: Document) {
  const root = need<HTMLElement>(doc, '#campaign');
  const stage = need<HTMLDivElement>(root, '#campaign-stage');
  const touchRoot = need<HTMLDivElement>(root, '#campaign-touch');
  const hudRoot = need<HTMLDivElement>(root, '#campaign-hud');
  const hudCanvas = need<HTMLCanvasElement>(root, '#campaign-hud-art');
  const hudText = need<HTMLParagraphElement>(root, '#campaign-hud-text');
  const card = need<HTMLParagraphElement>(root, '#campaign-card');
  const stickRing = need<HTMLDivElement>(root, '#stick-ring');
  const stickKnob = need<HTMLDivElement>(root, '#stick-knob');
  const hapticsButton = need<HTMLButtonElement>(root, '#option-haptics');
  const musicButton = need<HTMLButtonElement>(root, '#option-music');
  const soundButton = need<HTMLButtonElement>(root, '#option-sound');
  const touchButton = need<HTMLButtonElement>(root, '#option-touch');
  const continueButton = need<HTMLButtonElement>(root, '[data-menu="continue"]');
  const worldsButton = need<HTMLButtonElement>(root, '[data-menu="worlds"]');
  const resetButton = need<HTMLButtonElement>(root, '[data-menu="reset"]');
  const worldList = need<HTMLDivElement>(root, '#campaign-world-list');
  const titleBells = need<HTMLParagraphElement>(root, '#campaign-bells');
  const endingBells = need<HTMLParagraphElement>(root, '#campaign-ending-bells');
  const pauseRecord = need<HTMLParagraphElement>(root, '#campaign-pause-record');
  root.hidden = false;
  refreshPixelText(root);

  let screen: CampaignScreen = 'title';
  let cardTimer: number | undefined;
  let comboTimer: number | undefined;
  let resetTimer: number | undefined;
  let settings: CampaignSettings = {
    haptics: true,
    music: true,
    sound: true,
    touchControls: 'auto',
  };
  let screenListener: ((screen: CampaignScreen) => void) | undefined;
  let settingsListener: ((settings: CampaignSettings) => void) | undefined;
  let pixelScale = 2;
  let hurtAge = 99;
  let hud: HudState = {
    hearts: 3,
    maxHearts: 3,
    where: '',
    timeMs: 0,
    bells: 0,
    bellsTotal: 21,
    sectionBell: null,
    light: null,
    combo: 0,
    grip: 5,
    hurtAge,
  };

  const drawHudNow = () => {
    const width = Math.max(48, Math.floor(hudCanvas.clientWidth / pixelScale));
    if (hudCanvas.width !== width || hudCanvas.height !== HUD_HEIGHT) {
      hudCanvas.width = width;
      hudCanvas.height = HUD_HEIGHT;
      hudCanvas.style.height = `${HUD_HEIGHT * pixelScale}px`;
    }
    const g = hudCanvas.getContext('2d');
    if (g) drawHud(g, width, { ...hud, hurtAge });
  };
  const updateHud = (patch: Partial<HudState>) => {
    hud = { ...hud, ...patch };
    hudText.textContent = `Vida ${hud.hearts} de ${hud.maxHearts}. ${hud.where}.`;
    drawHudNow();
  };

  const renderSettings = () => {
    musicButton.setAttribute('aria-pressed', String(settings.music));
    setPixelText(musicButton, `Música: ${settings.music ? 'sí' : 'no'}`);
    soundButton.setAttribute('aria-pressed', String(settings.sound));
    setPixelText(soundButton, `Sonidos: ${settings.sound ? 'sí' : 'no'}`);
    hapticsButton.setAttribute('aria-pressed', String(settings.haptics));
    setPixelText(hapticsButton, `Vibración: ${settings.haptics ? 'sí' : 'no'}`);
    touchButton.dataset.value = settings.touchControls;
    setPixelText(touchButton, `Táctil: ${touchNames[settings.touchControls]}`);
  };
  const toggle = (key: 'music' | 'sound') => () => {
    settings = { ...settings, [key]: !settings[key] };
    renderSettings();
    settingsListener?.(settings);
  };
  musicButton.addEventListener('click', toggle('music'));
  soundButton.addEventListener('click', toggle('sound'));
  hapticsButton.addEventListener('click', () => {
    settings = { ...settings, haptics: !settings.haptics };
    renderSettings();
    settingsListener?.(settings);
  });
  touchButton.addEventListener('click', () => {
    const next = touchModes[(touchModes.indexOf(settings.touchControls) + 1) % touchModes.length];
    settings = { ...settings, touchControls: next ?? 'auto' };
    renderSettings();
    settingsListener?.(settings);
  });

  const disarmReset = () => {
    window.clearTimeout(resetTimer);
    if (resetButton.dataset.armed !== 'true') return;
    resetButton.dataset.armed = 'false';
    setPixelText(resetButton, 'Borrar progreso');
  };

  return {
    root,
    stage,
    touchRoot,
    hudRoot,
    get screen() {
      return screen;
    },
    /** Called after every screen change (music follows it). */
    onScreen(listener: (screen: CampaignScreen) => void) {
      screenListener = listener;
    },
    show(next: CampaignScreen) {
      screen = next;
      root.dataset.screen = next;
      screenListener?.(next);
      for (const [name, selector] of Object.entries(panels)) {
        need<HTMLElement>(root, selector).hidden = name !== next;
      }
      const inGame = next === 'playing' || next === 'paused' || next === 'dead';
      hudRoot.hidden = !inGame;
      touchRoot.hidden = next !== 'playing';
      if (next !== 'options') disarmReset();
      const panel = panels[next];
      if (panel) {
        const element = need<HTMLElement>(root, panel);
        refreshPixelText(element);
        element.querySelector<HTMLElement>('button:not([hidden]):not(:disabled)')?.focus();
      }
      if (inGame) drawHudNow();
    },
    onMenu(listener: (action: MenuAction) => void) {
      root.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const button = target?.closest<HTMLElement>('[data-menu]');
        const action = menuActions.find((item) => item === button?.dataset.menu);
        if (!action) return;
        if (action === 'reset' && resetButton.dataset.armed !== 'true') {
          // Deleting progress takes two taps so a slip never wipes a save.
          resetButton.dataset.armed = 'true';
          setPixelText(resetButton, '¿Seguro? Tocá de nuevo');
          window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(disarmReset, 3000);
          return;
        }
        if (action === 'reset') disarmReset();
        listener(action);
      });
    },
    onSection(listener: (step: number) => void) {
      worldList.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const step = Number(target?.closest<HTMLElement>('[data-section]')?.dataset.section);
        if (Number.isSafeInteger(step)) listener(step);
      });
    },
    onSettings(listener: (settings: CampaignSettings) => void) {
      settingsListener = listener;
    },
    setSettings(next: CampaignSettings) {
      settings = next;
      renderSettings();
    },
    setContinue(available: boolean) {
      continueButton.hidden = !available;
    },
    setWorlds(entries: readonly WorldEntry[]) {
      const anyOpen = entries.some((world) => world.sections.some((s) => s.unlocked));
      worldsButton.hidden = !anyOpen;
      worldList.textContent = '';
      entries.forEach((world, index) => {
        const row = doc.createElement('section');
        row.className = 'world-row';
        const locked = !world.sections.some((s) => s.unlocked);
        row.dataset.locked = String(locked);
        const heading = doc.createElement('h3');
        heading.dataset.pixel = '2';
        const found = world.sections.filter((s) => s.bell).length;
        heading.textContent = locked
          ? `${index + 1} · ???`
          : `${index + 1} · ${world.name}   ¤ ${found}/${world.sections.length}`;
        const grid = doc.createElement('div');
        grid.className = 'world-sections';
        for (const section of world.sections) {
          const button = doc.createElement('button');
          button.type = 'button';
          button.dataset.section = String(section.step);
          button.dataset.pixel = '2';
          button.disabled = !section.unlocked;
          const time = section.bestMs === null ? '-:--' : formatTime(section.bestMs);
          button.textContent = section.unlocked
            ? `${section.label}${section.bell ? ' ¤' : ''}\n${time}`
            : `${section.label}\n?`;
          grid.append(button);
        }
        row.append(heading, grid);
        worldList.append(row);
      });
      for (const element of worldList.querySelectorAll<HTMLElement>('[data-pixel]')) {
        setPixelText(element, element.textContent ?? '');
      }
    },
    setBellSummary(found: number, total: number) {
      titleBells.hidden = found === 0;
      setPixelText(titleBells, `¤ Cascabeles ${found}/${total}`);
      setPixelText(endingBells, `Cascabeles del gato: ${found}/${total}`);
      updateHud({ bells: found, bellsTotal: total });
    },
    setPauseRecord(text: string | null) {
      pauseRecord.hidden = text === null;
      if (text !== null) setPixelText(pauseRecord, text);
    },
    setTouchVisible(visible: boolean) {
      touchRoot.dataset.visible = String(visible);
    },
    setJumpHeld(held: boolean) {
      root.dataset.jump = String(held);
    },
    /** CSS pixels per world pixel, so the HUD shares the game's grid. */
    setPixelScale(scale: number) {
      pixelScale = Math.max(2, Math.floor(scale));
      drawHudNow();
      refreshPixelText(root);
    },
    showStick(view: StickView) {
      stickRing.hidden = !view.active;
      if (!view.active) return;
      const bounds = touchRoot.getBoundingClientRect();
      stickRing.style.left = `${view.originX - bounds.left}px`;
      stickRing.style.top = `${view.originY - bounds.top}px`;
      const dx = Math.max(-20, Math.min(20, view.x - view.originX));
      const dy = Math.max(-20, Math.min(20, view.y - view.originY));
      stickKnob.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
    },
    setHearts(health: HealthSnapshot) {
      if (health.hearts < hud.hearts) hurtAge = 0;
      root.dataset.hearts = String(health.hearts);
      root.dataset.maxHearts = String(health.maxHearts);
      updateHud({ hearts: health.hearts, maxHearts: health.maxHearts });
    },
    setWhere(label: string, sectionBell: boolean | null, hasLight: boolean) {
      updateHud({ where: label, sectionBell, light: hasLight ? 0 : null, combo: 0, timeMs: 0 });
    },
    setSectionBell(found: boolean) {
      updateHud({ sectionBell: found });
    },
    setLight(count: number) {
      if (hud.light !== null) updateHud({ light: count });
    },
    setCombo(combo: number) {
      updateHud({ combo });
      window.clearTimeout(comboTimer);
      comboTimer = window.setTimeout(() => updateHud({ combo: 0 }), 1500);
    },
    setFrame(
      player: PlayerSnapshot,
      ticks: number,
      stepIndex: number,
      timeMs: number,
      gripRatio: number,
    ) {
      const data = root.dataset;
      data.step = String(stepIndex);
      data.x = player.x.toFixed(1);
      data.y = player.y.toFixed(1);
      data.grounded = String(player.grounded);
      data.ticks = String(ticks);
      hurtAge += 1;
      const grip = Math.ceil(Math.max(0, Math.min(1, gripRatio)) * 5);
      // Redraw only when something on screen changes (the clock moves every 100 ms).
      if (
        Math.floor(timeMs / 100) !== Math.floor(hud.timeMs / 100) ||
        grip !== hud.grip ||
        hurtAge < 26
      ) {
        hud = { ...hud, timeMs, grip };
        drawHudNow();
      }
    },
    flashCard(text: string, tone: 'plain' | 'gold' = 'plain') {
      if (!text) return;
      card.dataset.tone = tone;
      card.hidden = false;
      setPixelText(card, text);
      window.clearTimeout(cardTimer);
      cardTimer = window.setTimeout(() => {
        card.hidden = true;
      }, 1600);
    },
  };
}

export type CampaignUi = ReturnType<typeof createCampaignUi>;
