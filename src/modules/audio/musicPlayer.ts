import { chipEngine, type ChipEngine } from './chipEngine';
import { hat, kick, pulseNote, snare, triangleNote } from './chipVoices';
import { compileSong } from './songCompiler';
import type { CompiledSong, NoteEvent, SongDef } from './songTypes';

const MIX = { lead: 0.16, harm: 0.09, arp: 0.055, bass: 0.34, kick: 0.42, snare: 0.22, hat: 0.07 };
const LOOKAHEAD = 0.18;

/** Sounds one note event; shared by the live player and the offline renderer. */
export function playEvent(
  e: ChipEngine,
  out: AudioNode,
  def: SongDef,
  event: NoteEvent,
  at: number,
  stepSec: number,
): void {
  const dur = event.len * stepSec * 0.95;
  const echo = def.echo ? 0.4 : 0;
  switch (event.ch) {
    case 'lead':
      pulseNote(e, out, event.midi, at, dur, def.lead, MIX.lead * event.vol, echo);
      break;
    case 'harm':
      pulseNote(e, out, event.midi, at, dur, 0.5, MIX.harm * event.vol, echo * 0.5);
      break;
    case 'arp':
      pulseNote(e, out, event.midi, at, dur * 0.8, 0.125, MIX.arp * event.vol, 0);
      break;
    case 'bass':
      triangleNote(e, out, event.midi, at, dur, MIX.bass * event.vol);
      break;
    case 'kick':
      kick(e, out, at, MIX.kick * event.vol);
      break;
    case 'snare':
      snare(e, out, at, MIX.snare * event.vol);
      break;
    case 'hat':
      hat(e, out, at, MIX.hat * event.vol);
      break;
  }
}

/** Time of a step inside the loop, with swing pushing the off-beats late. */
export function stepOffset(def: SongDef, step: number, stepSec: number): number {
  const swing = def.swing ?? 0;
  return step * stepSec + (step % 2 === 1 ? swing * stepSec : 0);
}

/** Plays one compiled song in a loop, scheduling notes a little ahead of time. */
export function createMusicPlayer() {
  const cache = new Map<string, CompiledSong>();
  let song: CompiledSong | undefined;
  let bus: GainNode | undefined;
  let timer = 0;
  let cursor = 0;
  let index = 0;
  let loopStart = 0;
  let stepSec = 0.1;

  const compiled = (def: SongDef) => {
    let found = cache.get(def.id);
    if (!found) {
      found = compileSong(def);
      cache.set(def.id, found);
    }
    return found;
  };

  const stepTime = (step: number) => (song ? loopStart + stepOffset(song.def, step, stepSec) : 0);

  const play = (event: NoteEvent, at: number, out: GainNode) => {
    const e = chipEngine();
    if (e && song) playEvent(e, out, song.def, event, at, stepSec);
  };

  const tick = () => {
    const e = chipEngine();
    if (!e || !song || !bus) return;
    const horizon = e.ctx.currentTime + LOOKAHEAD;
    for (;;) {
      const event = song.events[index];
      if (!event) {
        loopStart += song.steps * stepSec;
        index = 0;
        if (song.events.length === 0) return;
        continue;
      }
      const at = stepTime(event.step);
      if (at > horizon) break;
      if (at >= cursor - 0.01) play(event, at, bus);
      index += 1;
    }
    cursor = horizon;
  };

  const stop = () => {
    window.clearInterval(timer);
    timer = 0;
    const e = chipEngine();
    if (bus && e) {
      const old = bus;
      old.gain.setTargetAtTime(0, e.ctx.currentTime, 0.08);
      window.setTimeout(() => old.disconnect(), 600);
    }
    bus = undefined;
    song = undefined;
  };

  return {
    /** Starts a song from the top; the same song keeps playing untouched. */
    play(def: SongDef | undefined) {
      if (def && song?.def.id === def.id) return;
      stop();
      const e = chipEngine();
      if (!def || !e) return;
      song = compiled(def);
      stepSec = 60 / def.bpm / 4;
      e.echoDelay.delayTime.setValueAtTime(
        Math.min(0.9, (def.echo ?? 3) * stepSec),
        e.ctx.currentTime,
      );
      bus = e.ctx.createGain();
      bus.connect(e.music);
      loopStart = e.ctx.currentTime + 0.08;
      cursor = loopStart;
      index = 0;
      tick();
      timer = window.setInterval(tick, 40);
    },
    stop,
    get current() {
      return song?.def.id;
    },
    /** Seconds since the loop started and the loop's length, for a progress bar. */
    position(): { at: number; length: number } {
      const e = chipEngine();
      if (!e || !song) return { at: 0, length: 0 };
      const length = song.steps * stepSec;
      return { at: Math.max(0, e.ctx.currentTime - loopStart) % length, length };
    },
  };
}

export type MusicPlayer = ReturnType<typeof createMusicPlayer>;
