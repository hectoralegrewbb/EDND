import { describe, expect, it } from 'vitest';
import { allSongs, compileSong, melodyBars, STEPS_PER_BAR } from '../../src/modules/audio';

describe('chiptune songs', () => {
  it('has two takes for the title, the seven worlds and the ending', () => {
    expect(allSongs).toHaveLength(18);
    expect(new Set(allSongs.map((song) => song.id)).size).toBe(18);
  });

  it('writes every melody bar with 16 steps and one chord per bar', () => {
    for (const song of allSongs) {
      for (const [name, part] of Object.entries(song.parts)) {
        const chords = part.chords.trim().split(/\s+/);
        expect(
          chords.every((token) => /^[0-6]{1,2}$/.test(token)),
          `${song.id} ${name}`,
        ).toBe(true);
        if (!part.melody) continue;
        const bars = melodyBars(part.melody);
        expect(bars, `${song.id} ${name}`).toHaveLength(chords.length);
        for (const bar of bars) {
          expect(bar, `${song.id} ${name}`).toMatch(/^[0-9a-ezyx.-]{16}$/);
        }
      }
    }
  });

  it('compiles to a loop of whole bars with notes in a playable range', () => {
    for (const song of allSongs) {
      const compiled = compileSong(song);
      expect(compiled.steps % STEPS_PER_BAR).toBe(0);
      const seconds = (compiled.steps * 60) / song.bpm / 4;
      expect(seconds, song.id).toBeGreaterThan(25);
      for (const event of compiled.events) {
        expect(event.step).toBeLessThan(compiled.steps);
        if (event.midi === 0) continue;
        expect(event.midi, `${song.id} ${event.ch}`).toBeGreaterThanOrEqual(40);
        expect(event.midi, `${song.id} ${event.ch}`).toBeLessThanOrEqual(90);
      }
      expect(compiled.events.some((event) => event.ch === 'lead')).toBe(true);
      expect(compiled.events.some((event) => event.ch === 'kick')).toBe(true);
    }
  });
});

describe('game music choice', () => {
  it('plays Hector’s picks: a real song for every screen and world', async () => {
    const { chosenSongs, songFor } = await import('../../src/app/gameAudio');
    const { songById } = await import('../../src/modules/audio');
    for (const id of [chosenSongs.title, chosenSongs.ending, ...chosenSongs.worlds]) {
      expect(songById.has(id), id).toBe(true);
    }
    expect(songFor('title', 0)).toBe('titleA');
    expect(songFor('playing', 2)).toBe('world3B');
    expect(songFor('paused', 5)).toBe('world6B');
    expect(songFor('ending', 6)).toBe('finalA');
    expect(songFor('dead', 3)).toBeUndefined();
  });
});
