import { campaignSteps } from './sectionBuilder';

export interface SectionRecord {
  readonly bestMs: number;
  readonly bestCombo: number;
  readonly fewestHits: number;
  readonly bell: boolean;
  readonly clears: number;
}

export interface CampaignProgress {
  /** Index into campaignSteps of the checkpoint to continue from. */
  readonly step: number;
  readonly maxHearts: number;
  readonly containers: readonly string[];
  /** One bell hides in each section; collecting them all is the long-term goal. */
  readonly bells: readonly string[];
  /** Furthest step ever reached; every step up to it can be replayed. */
  readonly furthest: number;
  /** Best results per section id ("1-1" … "7-3"). */
  readonly records: Readonly<Record<string, SectionRecord>>;
}

export interface CampaignSettings {
  readonly haptics: boolean;
  readonly music: boolean;
  readonly sound: boolean;
  /** auto: show touch controls once the screen is touched. */
  readonly touchControls: 'auto' | 'on' | 'off';
}

const PROGRESS_KEY = 'ednd.progress.v1';
const SETTINGS_KEY = 'ednd.settings.v1';

export const newProgress: CampaignProgress = Object.freeze({
  step: 0,
  maxHearts: 3,
  containers: [],
  bells: [],
  furthest: 0,
  records: {},
});
export const defaultSettings: CampaignSettings = Object.freeze({
  haptics: true,
  music: true,
  sound: true,
  touchControls: 'auto',
});

function read(key: string): unknown {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : undefined;
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: progress just isn't kept.
  }
}

const finite = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;

function parseRecords(value: unknown): Record<string, SectionRecord> {
  if (typeof value !== 'object' || value === null) return {};
  const records: Record<string, SectionRecord> = {};
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!/^[1-7]-[1-3]$/.test(id) || typeof raw !== 'object' || raw === null) continue;
    const r = raw as Record<string, unknown>;
    if (
      !finite(r.bestMs, 3_600_000) ||
      !finite(r.bestCombo, 999) ||
      !finite(r.fewestHits, 999) ||
      !finite(r.clears, 1_000_000)
    ) {
      continue;
    }
    records[id] = {
      bestMs: r.bestMs,
      bestCombo: Math.floor(r.bestCombo),
      fewestHits: Math.floor(r.fewestHits),
      bell: r.bell === true,
      clears: Math.floor(r.clears),
    };
  }
  return records;
}

export interface ClearResult {
  readonly elapsedMs: number;
  readonly bestCombo: number;
  readonly hits: number;
  readonly bell: boolean;
}

/** Folds one cleared attempt into the record; reports what improved. */
export function recordClear(previous: SectionRecord | undefined, result: ClearResult) {
  const record: SectionRecord = previous
    ? {
        bestMs: Math.min(previous.bestMs, result.elapsedMs),
        bestCombo: Math.max(previous.bestCombo, result.bestCombo),
        fewestHits: Math.min(previous.fewestHits, result.hits),
        bell: previous.bell || result.bell,
        clears: previous.clears + 1,
      }
    : {
        bestMs: result.elapsedMs,
        bestCombo: result.bestCombo,
        fewestHits: result.hits,
        bell: result.bell,
        clears: 1,
      };
  return {
    record,
    newTime: previous !== undefined && result.elapsedMs < previous.bestMs,
    firstClear: previous === undefined,
  };
}

/** Accepts only well-formed saves; anything else starts a new game. */
export function parseProgress(value: unknown): CampaignProgress {
  if (typeof value !== 'object' || value === null) return newProgress;
  const data = value as Record<string, unknown>;
  const step = data.step;
  const maxHearts = data.maxHearts;
  const containers = data.containers;
  if (
    !Number.isSafeInteger(step) ||
    (step as number) < 0 ||
    (step as number) >= campaignSteps.length ||
    !Number.isSafeInteger(maxHearts) ||
    (maxHearts as number) < 3 ||
    (maxHearts as number) > 8 ||
    !Array.isArray(containers) ||
    containers.length > 5 ||
    !containers.every((id) => typeof id === 'string' && /^container-\d-\d$/.test(id))
  ) {
    return newProgress;
  }
  const unique = [...new Set(containers as string[])];
  // Saves from before bells existed have none; a malformed list is dropped, not the save.
  const rawBells = Array.isArray(data.bells) ? (data.bells as unknown[]) : [];
  const bells = [
    ...new Set(
      rawBells.filter((id): id is string => typeof id === 'string' && /^bell-\d-\d$/.test(id)),
    ),
  ].slice(0, 21);
  const furthest = Number.isSafeInteger(data.furthest)
    ? Math.min(campaignSteps.length - 1, Math.max(step as number, data.furthest as number))
    : (step as number);
  return {
    step: step as number,
    maxHearts: Math.min(maxHearts as number, 3 + unique.length),
    containers: unique,
    bells,
    furthest,
    records: parseRecords(data.records),
  };
}

export function parseSettings(value: unknown): CampaignSettings {
  if (typeof value !== 'object' || value === null) return defaultSettings;
  const data = value as Record<string, unknown>;
  const touch = data.touchControls;
  return {
    haptics: data.haptics !== false,
    music: data.music !== false,
    sound: data.sound !== false,
    touchControls: touch === 'on' || touch === 'off' ? touch : 'auto',
  };
}

export const loadProgress = () => parseProgress(read(PROGRESS_KEY));
export const saveProgress = (progress: CampaignProgress) => write(PROGRESS_KEY, progress);
export const clearProgress = () => write(PROGRESS_KEY, newProgress);
export const loadSettings = () => parseSettings(read(SETTINGS_KEY));
export const saveSettings = (settings: CampaignSettings) => write(SETTINGS_KEY, settings);
