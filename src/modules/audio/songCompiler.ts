import type {
  BassStyle,
  CompiledSong,
  DrumStyle,
  Mode,
  NoteEvent,
  SongDef,
  SongPart,
} from './songTypes';

const SCALES: Record<Mode, readonly number[]> = {
  ionian: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
};

const BASS: Record<BassStyle, string> = {
  drive: 'r.r.o.r.r.r.o.r.',
  gallop: 'r.rrr.rrr.rrr.rr',
  walk: 'r...f...o...f...',
  pump: 'r.-.f.-.r.-.f.f.',
  octave16: 'rorororororororo',
  sync: 'r..r..r.r..r..o.',
};

const DRUMS: Record<DrumStyle, { k: string; s: string; h: string }> = {
  rock: { k: 'k.......k.k.....', s: '....s.......s...', h: 'h.h.h.h.h.h.h.h.' },
  drive: { k: 'k.....k.k.....k.', s: '....s.......s...', h: 'hhhhhhhhhhhhhhhh' },
  dbeat: { k: 'k.k.k.k.k.k.k.k.', s: '....s.......s...', h: 'h.h.h.h.h.h.h.h.' },
  halftime: { k: 'k.........k.....', s: '........s.......', h: 'h...h...h...h...' },
  march: { k: 'k.......k.......', s: '....s..s....s.ss', h: 'h.h.h.h.h.h.h.h.' },
  shuffle: { k: 'k.....k...k.....', s: '....s.......s...', h: 'h.h.h.h.h.h.h.h.' },
};

const ARPS = {
  up16: [0, 2, 4, 7, 0, 2, 4, 7, 0, 2, 4, 7, 0, 2, 4, 7],
  updown: [0, 2, 4, 7, 4, 2, 0, 2, 4, 7, 4, 2, 0, 2, 4, 7],
  eighths: [0, -1, 4, -1, 7, -1, 4, -1, 0, -1, 4, -1, 7, -1, 4, -1],
} as const;

const FILL = { k: 'k.k.', s: 'ssss' };

export const STEPS_PER_BAR = 16;

/** Degree in the song's scale to MIDI; degrees past 6 climb octaves, negatives go below. */
export function degreeToMidi(root: number, mode: Mode, degree: number): number {
  const scale = SCALES[mode];
  const octave = Math.floor(degree / 7);
  const index = ((degree % 7) + 7) % 7;
  return root + (scale[index] ?? 0) + 12 * octave;
}

function melodyDegree(char: string): number | undefined {
  if (char >= '0' && char <= '9') return char.charCodeAt(0) - 48;
  if (char >= 'a' && char <= 'e') return char.charCodeAt(0) - 87;
  const below = 'zyx'.indexOf(char);
  return below >= 0 ? -1 - below : undefined;
}

/** Splits a melody into its bars, each exactly 16 steps. */
export function melodyBars(melody: string): string[] {
  return melody.split('|').map((bar) => bar.trim());
}

/** Chord degree for every step of every bar of a part. */
function chordSteps(part: SongPart): number[][] {
  return part.chords
    .trim()
    .split(/\s+/)
    .map((token) =>
      Array.from({ length: STEPS_PER_BAR }, (_, step) => {
        const char = token.length > 1 && step >= 8 ? token[1] : token[0];
        return Number(char ?? 0);
      }),
    );
}

interface Writer {
  push(event: NoteEvent): void;
}

/** Writes a 16-step string of note tokens, holding a note across '.' characters. */
function writeLine(
  out: Writer,
  base: number,
  line: string,
  toNote: (char: string, step: number) => number | undefined,
  ch: NoteEvent['ch'],
  vol: number,
  gate = 1,
): void {
  for (let step = 0; step < line.length; step += 1) {
    const midi = toNote(line[step] ?? '-', step);
    if (midi === undefined) continue;
    let len = 1;
    while (line[step + len] === '.') len += 1;
    out.push({ step: base + step, len: Math.max(1, len * gate), ch, midi, vol });
  }
}

function writeBar(
  out: Writer,
  def: SongDef,
  base: number,
  chords: number[],
  melody: string | undefined,
  flags: { harmony: boolean; lead: boolean; fill: boolean; pad: boolean; drumsLight: boolean },
): void {
  const { root, mode } = def;
  const chordOf = (step: number) => chords[step] ?? 0;

  const bassRoot = (step: number, offset: number) => {
    let midi = degreeToMidi(root - 12, mode, chordOf(step) + offset);
    while (midi > root - 1) midi -= 12;
    while (midi < root - 17) midi += 12;
    return midi;
  };
  writeLine(
    out,
    base,
    BASS[def.bass],
    (char, step) => {
      if (char === 'r') return bassRoot(step, 0);
      if (char === 'o') return bassRoot(step, 0) + 12;
      if (char === 'f') return bassRoot(step, 4);
      return undefined;
    },
    'bass',
    1,
    0.85,
  );

  if (melody && flags.lead) {
    writeLine(
      out,
      base,
      melody,
      (char) => {
        const degree = melodyDegree(char);
        return degree === undefined ? undefined : degreeToMidi(root, mode, degree);
      },
      'lead',
      1,
    );
  }

  if (melody && flags.lead && flags.harmony) {
    writeLine(
      out,
      base,
      melody,
      (char) => {
        const degree = melodyDegree(char);
        return degree === undefined ? undefined : degreeToMidi(root, mode, degree - 2);
      },
      'harm',
      0.7,
    );
  } else if (def.arp !== 'none') {
    const pattern = ARPS[def.arp];
    pattern.forEach((offset, step) => {
      if (offset < 0) return;
      const midi = degreeToMidi(root, mode, chordOf(step) + offset);
      out.push({ step: base + step, len: def.arp === 'eighths' ? 2 : 1, ch: 'arp', midi, vol: 1 });
    });
  }

  if (flags.pad) {
    // Bridges keep the lead singing long chord tones so the section is not empty.
    for (const half of [0, 8]) {
      const midi = degreeToMidi(root, mode, chordOf(half) + 4);
      out.push({ step: base + half, len: 8, ch: 'lead', midi, vol: 0.6 });
    }
  }

  const drums = DRUMS[def.drums];
  const kick = flags.fill ? drums.k.slice(0, 12) + FILL.k : drums.k;
  const snare = flags.fill ? drums.s.slice(0, 12) + FILL.s : drums.s;
  for (let step = 0; step < STEPS_PER_BAR; step += 1) {
    if (kick[step] === 'k') out.push({ step: base + step, len: 1, ch: 'kick', midi: 0, vol: 1 });
    if (!flags.drumsLight && snare[step] === 's') {
      const vol = flags.fill && step >= 12 ? 0.55 + (step - 12) * 0.15 : 1;
      out.push({ step: base + step, len: 1, ch: 'snare', midi: 0, vol });
    }
    if (drums.h[step] === 'h') {
      out.push({ step: base + step, len: 1, ch: 'hat', midi: 0, vol: step % 4 === 0 ? 1 : 0.6 });
    }
  }
}

/** Turns a song definition into timed note events on a sixteenth-note grid. */
export function compileSong(def: SongDef): CompiledSong {
  const events: NoteEvent[] = [];
  const out: Writer = { push: (event) => events.push(event) };
  let bar = 0;
  for (const entry of def.form) {
    const [name = 'A', flag = ''] = entry.split(':');
    const intro = name === 'I';
    const part = def.parts[(intro ? 'A' : name) as 'A' | 'B' | 'C'];
    const chords = chordSteps(part);
    const melody = part.melody ? melodyBars(part.melody) : [];
    const bars = intro ? 2 : chords.length;
    for (let i = 0; i < bars; i += 1) {
      writeBar(out, def, bar * STEPS_PER_BAR, chords[i] ?? chords[0] ?? [], melody[i], {
        harmony: flag === 'h',
        lead: !intro && flag !== 'x',
        fill: i === bars - 1,
        pad: name === 'C',
        drumsLight: intro && i === 0,
      });
      bar += 1;
    }
  }
  events.sort((a, b) => a.step - b.step);
  return { def, steps: bar * STEPS_PER_BAR, events };
}
