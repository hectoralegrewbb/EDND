import { createChipEngine } from './chipEngine';
import { playEvent, stepOffset } from './musicPlayer';
import { compileSong } from './songCompiler';
import type { SongDef } from './songTypes';

/** Renders one pass of a song (plus a short tail) to an AudioBuffer, for listening outside the game. */
export async function renderSong(def: SongDef, sampleRate = 44100): Promise<AudioBuffer> {
  const song = compileSong(def);
  const stepSec = 60 / def.bpm / 4;
  const seconds = song.steps * stepSec + 1.5;
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const e = createChipEngine(ctx);
  e.echoDelay.delayTime.value = Math.min(0.9, (def.echo ?? 3) * stepSec);
  for (const event of song.events) {
    playEvent(e, e.music, def, event, 0.05 + stepOffset(def, event.step, stepSec), stepSec);
  }
  return ctx.startRendering();
}
