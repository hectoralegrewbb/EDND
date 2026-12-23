import type { SongDef } from '../songTypes';

const FORM = ['I', 'A', 'B', 'A:h', 'B:h', 'C'];

export const titleA: SongDef = {
  id: 'titleA',
  title: 'Título A · fanfarria',
  bpm: 132,
  root: 60,
  mode: 'ionian',
  bass: 'drive',
  drums: 'march',
  arp: 'up16',
  lead: 0.25,
  echo: 3,
  parts: {
    A: {
      chords: '0 5 3 4',
      melody: '0.2.4...7...4.5.|7.....5.4.2.4...|5.3.5.7...9.7.5.|8...6...4...1.2.',
    },
    B: {
      chords: '3 4 5 4',
      melody: '7.7.7.5.7...9...|8...6.8.b.....8.|9.....7.5...7.9.|b.......a.9.8.6.',
    },
    C: { chords: '5 3 0 4' },
  },
  form: FORM,
};

export const titleB: SongDef = {
  id: 'titleB',
  title: 'Título B · paseo',
  bpm: 116,
  root: 62,
  mode: 'mixolydian',
  bass: 'walk',
  drums: 'shuffle',
  arp: 'updown',
  lead: 0.5,
  swing: 0.14,
  echo: 3,
  parts: {
    A: {
      chords: '0 6 3 0',
      melody: '4...2.0.2...4...|6...8.6.5...3...|5...7.5.3...5.7.|4.......-...2.4.',
    },
    B: {
      chords: '3 4 6 0',
      melody: '7...7.9.a...9.7.|8...6...4...6...|a...8...6...8...|7.......-.......',
    },
    C: { chords: '3 6 0 0' },
  },
  form: FORM,
};

export const finalA: SongDef = {
  id: 'finalA',
  title: 'Final A · hogar',
  bpm: 108,
  root: 65,
  mode: 'ionian',
  bass: 'walk',
  drums: 'shuffle',
  arp: 'updown',
  lead: 0.5,
  swing: 0.12,
  echo: 4,
  parts: {
    A: {
      chords: '0 3 5 4',
      melody: '4.....2.0...2.4.|5.....7.5...3...|7.....9.7...5...|6.......4.......',
    },
    B: {
      chords: '3 4 2 5',
      melody: '7...9...a...9.7.|8...6...4...6.8.|9...6...4...2...|5.......-.......',
    },
    C: { chords: '3 4 0 0' },
  },
  form: FORM,
};

export const finalB: SongDef = {
  id: 'finalB',
  title: 'Final B · triunfo',
  bpm: 124,
  root: 62,
  mode: 'ionian',
  bass: 'drive',
  drums: 'march',
  arp: 'up16',
  lead: 0.25,
  echo: 3,
  parts: {
    A: {
      chords: '0 4 5 3',
      melody: '0.0.0.4.....2.4.|4.4.4.8.....6.4.|5.5.5.9.....7.5.|7...5...3...4...',
    },
    B: {
      chords: '3 4 0 0',
      melody: '7.7.7.a...9.7.5.|8.8.8.b...a.8.6.|7.....9.....b...|7.......-...4.6.',
    },
    C: { chords: '0 3 4 0' },
  },
  form: FORM,
};
