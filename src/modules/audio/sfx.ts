import { chipEngine } from './chipEngine';
import { hat, kick, pulseNote, snare, triangleNote } from './chipVoices';

// Short chip sounds for what happens in play. They go to the sound bus, so the
// Sonidos option mutes them without touching the music.

export type SfxName =
  | 'jump'
  | 'land'
  | 'spring'
  | 'stomp'
  | 'hurt'
  | 'heart'
  | 'container'
  | 'bell'
  | 'firefly'
  | 'gate'
  | 'clear'
  | 'record'
  | 'death'
  | 'ending'
  | 'menu';

type Note = readonly [midi: number, start: number, length: number];

function notes(list: readonly Note[], duty: number, peak: number, step: number): void {
  const e = chipEngine();
  if (!e) return;
  const now = e.ctx.currentTime + 0.01;
  for (const [midi, start, length] of list) {
    pulseNote(e, e.sound, midi, now + start * step, length * step, duty, peak, 0);
  }
}

/** Plays one sound; `level` raises stomps with the combo. */
export function playSfx(name: SfxName, level = 0): void {
  const e = chipEngine();
  if (!e) return;
  const now = e.ctx.currentTime + 0.01;
  switch (name) {
    case 'jump':
      notes(
        [
          [67, 0, 1],
          [74, 1, 1.4],
        ],
        0.25,
        0.06,
        0.035,
      );
      break;
    case 'land':
      kick(e, e.sound, now, 0.2);
      break;
    case 'spring':
      notes(
        [
          [60, 0, 1],
          [67, 1, 1],
          [72, 2, 1],
          [79, 3, 2],
        ],
        0.125,
        0.07,
        0.03,
      );
      break;
    case 'stomp': {
      const base = 64 + Math.min(level, 8) * 2;
      notes(
        [
          [base, 0, 1],
          [base + 7, 1, 2],
        ],
        0.5,
        0.09,
        0.04,
      );
      snare(e, e.sound, now, 0.12);
      break;
    }
    case 'hurt':
      notes(
        [
          [58, 0, 2],
          [53, 2, 2],
          [50, 4, 3],
        ],
        0.5,
        0.09,
        0.035,
      );
      hat(e, e.sound, now, 0.2);
      break;
    case 'heart':
      notes(
        [
          [72, 0, 1],
          [76, 1, 1],
          [79, 2, 2],
        ],
        0.25,
        0.08,
        0.045,
      );
      break;
    case 'container':
      notes(
        [
          [72, 0, 1],
          [76, 1, 1],
          [79, 2, 1],
          [84, 3, 4],
        ],
        0.25,
        0.09,
        0.045,
      );
      break;
    case 'bell':
      notes(
        [
          [84, 0, 1],
          [88, 1, 1],
          [91, 2, 1],
          [96, 3, 5],
        ],
        0.125,
        0.08,
        0.05,
      );
      break;
    case 'firefly':
      notes(
        [
          [88, 0, 1],
          [91, 1, 2],
        ],
        0.125,
        0.05,
        0.04,
      );
      break;
    case 'gate':
      notes(
        [
          [60, 0, 2],
          [64, 2, 2],
          [67, 4, 2],
          [72, 6, 6],
        ],
        0.5,
        0.08,
        0.06,
      );
      kick(e, e.sound, now, 0.3);
      break;
    case 'clear':
      notes(
        [
          [72, 0, 1],
          [74, 1, 1],
          [76, 2, 1],
          [79, 3, 1],
          [84, 4, 5],
        ],
        0.25,
        0.08,
        0.06,
      );
      break;
    case 'record':
      notes(
        [
          [79, 0, 1],
          [84, 1, 1],
          [88, 2, 1],
          [91, 3, 1],
          [96, 4, 6],
        ],
        0.25,
        0.08,
        0.06,
      );
      break;
    case 'death':
      notes(
        [
          [67, 0, 2],
          [63, 2, 2],
          [60, 4, 2],
          [55, 6, 8],
        ],
        0.5,
        0.09,
        0.07,
      );
      triangleNote(e, e.sound, 36, now, 0.6, 0.2);
      break;
    case 'ending':
      notes(
        [
          [72, 0, 2],
          [76, 2, 2],
          [79, 4, 2],
          [84, 6, 2],
          [83, 8, 2],
          [84, 10, 8],
        ],
        0.25,
        0.08,
        0.08,
      );
      break;
    case 'menu':
      notes([[81, 0, 1]], 0.125, 0.05, 0.04);
      break;
  }
}

/** Mutes or ducks the two buses; music drops low while paused. */
export function setBusLevels(music: boolean, sound: boolean, ducked = false): void {
  const e = chipEngine();
  if (!e) return;
  const t = e.ctx.currentTime;
  e.music.gain.setTargetAtTime(music ? (ducked ? 0.22 : 0.7) : 0, t, 0.05);
  e.sound.gain.setTargetAtTime(sound ? 1 : 0, t, 0.02);
}
