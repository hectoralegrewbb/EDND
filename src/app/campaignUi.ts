import type { HealthSnapshot } from '../modules/combat';
import type { StickView } from '../modules/input';
import type { PlayerSnapshot } from '../modules/player';
import type { CampaignSettings, CampaignStep } from '../modules/campaign';
import { worldFor } from '../modules/campaign';

export type CampaignScreen = 'title' | 'options' | 'faq' | 'playing' | 'paused' | 'dead' | 'ending';

export type MenuAction =
  | 'new'
  | 'continue'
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
  options: '#campaign-options',
  faq: '#campaign-faq',
  paused: '#campaign-paused',
  dead: '#campaign-dead',
  ending: '#campaign-ending',
};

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
  const hearts = need<HTMLParagraphElement>(root, '#campaign-hearts');
  const where = need<HTMLParagraphElement>(root, '#campaign-where');
  const light = need<HTMLParagraphElement>(root, '#campaign-light');
  const card = need<HTMLParagraphElement>(root, '#campaign-card');
  const stickRing = need<HTMLDivElement>(root, '#stick-ring');
  const stickKnob = need<HTMLDivElement>(root, '#stick-knob');
  const haptics = need<HTMLInputElement>(root, '#option-haptics');
  const touchSelect = need<HTMLSelectElement>(root, '#option-touch');
  const continueButton = need<HTMLButtonElement>(root, '[data-menu="continue"]');
  root.hidden = false;
  let screen: CampaignScreen = 'title';
  let cardTimer: number | undefined;
  let settingsListener: ((settings: CampaignSettings) => void) | undefined;

  const readSettings = (): CampaignSettings => {
    const value = touchSelect.value;
    return {
      haptics: haptics.checked,
      touchControls: value === 'on' || value === 'off' ? value : 'auto',
    };
  };
  haptics.addEventListener('change', () => settingsListener?.(readSettings()));
  touchSelect.addEventListener('change', () => settingsListener?.(readSettings()));

  return {
    root,
    stage,
    touchRoot,
    hudRoot,
    get screen() {
      return screen;
    },
    show(next: CampaignScreen) {
      screen = next;
      root.dataset.screen = next;
      for (const [name, selector] of Object.entries(panels)) {
        need<HTMLElement>(root, selector).hidden = name !== next;
      }
      const inGame = next === 'playing' || next === 'paused' || next === 'dead';
      hudRoot.hidden = !inGame;
      touchRoot.hidden = next !== 'playing';
      const panel = panels[next];
      if (panel)
        need<HTMLElement>(root, panel).querySelector<HTMLElement>('button:not([hidden])')?.focus();
    },
    onMenu(listener: (action: MenuAction) => void) {
      root.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const button = target?.closest<HTMLElement>('[data-menu]');
        const action = menuActions.find((item) => item === button?.dataset.menu);
        if (action) listener(action);
      });
    },
    onSettings(listener: (settings: CampaignSettings) => void) {
      settingsListener = listener;
    },
    setSettings(settings: CampaignSettings) {
      haptics.checked = settings.haptics;
      touchSelect.value = settings.touchControls;
    },
    setContinue(available: boolean) {
      continueButton.hidden = !available;
    },
    setTouchVisible(visible: boolean) {
      touchRoot.dataset.visible = String(visible);
    },
    setJumpHeld(held: boolean) {
      root.dataset.jump = String(held);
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
      hearts.textContent =
        '♥'.repeat(health.hearts) + '♡'.repeat(Math.max(0, health.maxHearts - health.hearts));
      root.dataset.hearts = String(health.hearts);
      root.dataset.maxHearts = String(health.maxHearts);
    },
    setWhere(step: CampaignStep) {
      const world = worldFor(step);
      where.textContent =
        step.worldIndex < 0 ? 'Prólogo' : `${world.index + 1}-${step.sectionIndex + 1}`;
      light.hidden = !world.fireflies;
    },
    setLight(count: number) {
      light.textContent = `Luz ${'✦'.repeat(count) || '·'}`;
    },
    setFrame(player: PlayerSnapshot, ticks: number, stepIndex: number) {
      const data = root.dataset;
      data.step = String(stepIndex);
      data.x = player.x.toFixed(1);
      data.y = player.y.toFixed(1);
      data.grounded = String(player.grounded);
      data.ticks = String(ticks);
    },
    flashCard(text: string) {
      if (!text) return;
      card.textContent = text;
      card.hidden = false;
      window.clearTimeout(cardTimer);
      cardTimer = window.setTimeout(() => {
        card.hidden = true;
      }, 1600);
    },
  };
}

export type CampaignUi = ReturnType<typeof createCampaignUi>;
