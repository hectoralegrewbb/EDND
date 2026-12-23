import { createMusicPlayer, playSfx, setBusLevels, songById, unlockChip } from '../modules/audio';
import type { SfxName } from '../modules/audio';
import type { CampaignScreen } from './campaignUi';

// Hector's picks from the listening page (Dec 23): one take per world, title and ending.
export const chosenSongs = {
  title: 'titleA',
  worlds: ['world1A', 'world2A', 'world3B', 'world4A', 'world5A', 'world6B', 'world7A'],
  ending: 'finalA',
} as const;

export interface AudioSettings {
  readonly music: boolean;
  readonly sound: boolean;
}

/** Which song a screen plays; undefined keeps the current one. */
export function songFor(screen: CampaignScreen, worldIndex: number): string | undefined {
  switch (screen) {
    case 'title':
    case 'worlds':
    case 'options':
    case 'faq':
      return chosenSongs.title;
    case 'ending':
      return chosenSongs.ending;
    case 'playing':
    case 'paused':
      return chosenSongs.worlds[Math.max(0, Math.min(6, worldIndex))];
    case 'dead':
      return undefined;
  }
}

/**
 * Music and sounds for the campaign. The browser only lets audio start after a
 * tap or a key, so nothing plays until the first one.
 */
export function createGameAudio(initial: AudioSettings) {
  const player = createMusicPlayer();
  let settings = initial;
  let unlocked = false;
  let screen: CampaignScreen = 'title';
  let world = 0;

  const apply = () => {
    if (!unlocked) return;
    setBusLevels(settings.music, settings.sound, screen === 'paused' || screen === 'dead');
    const id = songFor(screen, world);
    if (id) player.play(songById.get(id));
  };

  const unlock = () => {
    if (unlocked) return;
    if (!unlockChip()) return;
    unlocked = true;
    apply();
  };
  for (const type of ['pointerdown', 'keydown', 'touchstart'] as const) {
    window.addEventListener(type, unlock, { passive: true });
  }

  return {
    setSettings(next: AudioSettings) {
      settings = next;
      apply();
    },
    setScreen(next: CampaignScreen, worldIndex: number) {
      screen = next;
      world = worldIndex;
      apply();
    },
    sfx(name: SfxName, level = 0) {
      if (unlocked && settings.sound) playSfx(name, level);
    },
  };
}
