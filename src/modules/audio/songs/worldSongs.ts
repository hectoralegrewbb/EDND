import type { SongDef } from '../songTypes';

// Two takes per world. A is the driving adventure take, B another mood of the same place.
const FORM = ['I', 'A', 'B', 'A:h', 'B:h', 'C'];

type Take = Omit<SongDef, 'form'>;
const song = (take: Take): SongDef => ({ ...take, form: FORM });

export const worldSongs: SongDef[] = [
  song({
    id: 'world1A',
    title: 'Cavernas de raíces A',
    bpm: 144,
    root: 62,
    mode: 'dorian',
    bass: 'drive',
    drums: 'rock',
    arp: 'up16',
    lead: 0.25,
    echo: 3,
    parts: {
      A: {
        chords: '0 6 3 0',
        melody: '0.0.2.4.....2.4.|6.....4.6.8...6.|7...5...3.5.7.9.|7.......4.-.2.4.',
      },
      B: {
        chords: '3 3 6 4',
        melody: '5.7.5.3.5...-.3.|5.7.9...7...5.7.|8.....6.8.a.....|8...6...4.6.4.1.',
      },
      C: { chords: '0 2 6 4' },
    },
  }),
  song({
    id: 'world1B',
    title: 'Cavernas de raíces B',
    bpm: 126,
    root: 64,
    mode: 'aeolian',
    bass: 'gallop',
    drums: 'rock',
    arp: 'eighths',
    lead: 0.125,
    echo: 4,
    parts: {
      A: {
        chords: '0 5 2 6',
        melody: '0..2..4.7...4.2.|5..7..9.b...9.7.|6...4.2.4...6.4.|8.......6.-.5.6.',
      },
      B: {
        chords: '3 0 3 4',
        melody: '7.7.5.3.5...7.9.|b.....9.7.....4.|5.7.9.7.5.3.2.3.|4.......-...2.3.',
      },
      C: { chords: '5 6 0 0' },
    },
  }),
  song({
    id: 'world2A',
    title: 'Penumbra A',
    bpm: 138,
    root: 64,
    mode: 'aeolian',
    bass: 'sync',
    drums: 'drive',
    arp: 'up16',
    lead: 0.25,
    echo: 3,
    parts: {
      A: {
        chords: '0 3 5 4',
        melody: '4.-.4.5.4.2.0.2.|3.....5.7...5.3.|7.-.7.9.7.5.4.5.|4.........-.6.8.',
      },
      B: {
        chords: '5 6 2 4',
        melody: '9.....7.....5.7.|8.....a.8...6.8.|9...7...6...4...|4.6.8.b...8.6.4.',
      },
      C: { chords: '0 5 0 4' },
    },
  }),
  song({
    id: 'world2B',
    title: 'Penumbra B',
    bpm: 120,
    root: 65,
    mode: 'lydian',
    bass: 'walk',
    drums: 'halftime',
    arp: 'updown',
    lead: 0.5,
    echo: 4,
    parts: {
      A: {
        chords: '0 1 0 1',
        melody: '7...6...4.....3.|5...3...1...3.5.|7.9.b...9...7...|8.......5...3.4.',
      },
      B: {
        chords: '5 4 5 1',
        melody: '9...7...5.7.9.b.|b.......8...6...|7.9.7.5.4.5.7...|5.......-.......',
      },
      C: { chords: '0 4 5 1' },
    },
  }),
  song({
    id: 'world3A',
    title: 'Oscuridad A',
    bpm: 128,
    root: 59,
    mode: 'phrygian',
    bass: 'pump',
    drums: 'halftime',
    arp: 'none',
    lead: 0.125,
    echo: 4,
    parts: {
      A: {
        chords: '0 1 0 6',
        melody: '4.4.5.4.2...1.0.|1.....3.5...3.1.|4.4.5.4.7...5.4.|6.......8.6.5.4.',
      },
      B: {
        chords: '5 6 1 0',
        melody: '7.....9.7.5...7.|8.....a.8.6...8.|8...7...5...3...|1.......0.......',
      },
      C: { chords: '0 0 1 1' },
    },
  }),
  song({
    id: 'world3B',
    title: 'Oscuridad B',
    bpm: 112,
    root: 64,
    mode: 'harmonicMinor',
    bass: 'walk',
    drums: 'shuffle',
    arp: 'up16',
    lead: 0.25,
    swing: 0.1,
    echo: 4,
    parts: {
      A: {
        chords: '0 3 4 0',
        melody: '0...2...4...7...|5.....7.5...3...|6...4...6...8...|7.......-...4.6.',
      },
      B: {
        chords: '5 3 5 4',
        melody: '9...7...5...7.9.|a.......7...5...|9.7.5.7.9...b...|a...8...6...4...',
      },
      C: { chords: '0 4 0 4' },
    },
  }),
  song({
    id: 'world4A',
    title: 'Vapores A',
    bpm: 150,
    root: 67,
    mode: 'dorian',
    bass: 'octave16',
    drums: 'drive',
    arp: 'none',
    lead: 0.25,
    echo: 2,
    parts: {
      A: {
        chords: '0 0 6 3',
        melody: '0.0.-.0.2.-.4.-.|4.4.-.4.5.4.2.0.|6.6.-.6.8.-.a.-.|7.....5.3.....2.',
      },
      B: {
        chords: '3 3 4 6',
        melody: '7...7.9.7...5.3.|5...3...5...7...|8.....6.4.....6.|8.......6.......',
      },
      C: { chords: '0 6 0 4' },
    },
  }),
  song({
    id: 'world4B',
    title: 'Vapores B',
    bpm: 134,
    root: 65,
    mode: 'mixolydian',
    bass: 'gallop',
    drums: 'shuffle',
    arp: 'eighths',
    lead: 0.25,
    swing: 0.12,
    echo: 3,
    parts: {
      A: {
        chords: '0 6 3 0',
        melody: '4.2.0.2.4...4.4.|6.....8.6...4...|5.3.5.7...7.9.7.|4.......2.4.-.0.',
      },
      B: {
        chords: '3 0 3 4',
        melody: '7...7...5.7.9...|7.....4.....2.4.|5.7.9.a.9.7.5.3.|4.......6...8...',
      },
      C: { chords: '0 0 6 6' },
    },
  }),
  song({
    id: 'world5A',
    title: 'Calor A',
    bpm: 156,
    root: 64,
    mode: 'phrygian',
    bass: 'octave16',
    drums: 'dbeat',
    arp: 'none',
    lead: 0.25,
    echo: 2,
    parts: {
      A: {
        chords: '0 1 0 1',
        melody: '0.0.0.1.0...4.2.|1.1.1.3.1...5.3.|4.4.4.5.4...7.5.|3.......1...0...',
      },
      B: {
        chords: '5 6 5 1',
        melody: '7.....9.7.....5.|8.....a.8.....6.|9.7.5.7.9.7.5.4.|3.......1.......',
      },
      C: { chords: '0 0 6 1' },
    },
  }),
  song({
    id: 'world5B',
    title: 'Calor B',
    bpm: 140,
    root: 62,
    mode: 'harmonicMinor',
    bass: 'gallop',
    drums: 'rock',
    arp: 'up16',
    lead: 0.125,
    echo: 3,
    parts: {
      A: {
        chords: '0 5 3 4',
        melody: '4..4..4.5.4.2.0.|5..5..5.7.5.4.2.|3..3..3.5.7.9.7.|6.......4...6.8.',
      },
      B: {
        chords: '3 0 3 4',
        melody: '7.....5.7.9...7.|7.....4.2.4...7.|9.....7.5.7...9.|8.......6.......',
      },
      C: { chords: '5 4 5 4' },
    },
  }),
  song({
    id: 'world6A',
    title: 'Ruinas A',
    bpm: 124,
    root: 57,
    mode: 'dorian',
    bass: 'walk',
    drums: 'march',
    arp: 'updown',
    lead: 0.5,
    echo: 4,
    parts: {
      A: {
        chords: '0 3 0 4',
        melody: '0...4...2.0.4...|5...3...5.7.5...|4...2...4.0.2...|1.......-.......',
      },
      B: {
        chords: '6 3 6 4',
        melody: '8...6...8.a.8...|7...5...3.5.7...|6...8...a...8...|8.......6.......',
      },
      C: { chords: '0 6 3 0' },
    },
  }),
  song({
    id: 'world6B',
    title: 'Ruinas B',
    bpm: 132,
    root: 66,
    mode: 'aeolian',
    bass: 'drive',
    drums: 'rock',
    arp: 'up16',
    lead: 0.25,
    echo: 3,
    parts: {
      A: {
        chords: '0 5 6 0',
        melody: '4.2.4.7...4.2.0.|5.4.5.9...7.5.4.|6.5.6.a...8.6.5.|4.......2.-.0.2.',
      },
      B: {
        chords: '3 5 3 4',
        melody: '7.5.7.a...7.5.3.|7.5.7.9...b.9.7.|a.9.7.5.3.5.7.9.|8.......-.6.8.b.',
      },
      C: { chords: '5 6 0 0' },
    },
  }),
  song({
    id: 'world7A',
    title: 'Fuego azul A',
    bpm: 160,
    root: 60,
    mode: 'harmonicMinor',
    bass: 'octave16',
    drums: 'dbeat',
    arp: 'none',
    lead: 0.25,
    echo: 2,
    parts: {
      A: {
        chords: '0 5 3 4',
        melody: '0.2.4.7.6.4.2.0.|5.7.9.c.b.9.7.5.|3.5.7.a.9.7.5.3.|4.......6...8.b.',
      },
      B: {
        chords: '5 3 5 4',
        melody: 'c.....b.9...7.9.|a.....9.7...5.7.|9.....7.5...4.5.|6.......4.......',
      },
      C: { chords: '0 0 5 4' },
    },
  }),
  song({
    id: 'world7B',
    title: 'Fuego azul B',
    bpm: 148,
    root: 62,
    mode: 'aeolian',
    bass: 'drive',
    drums: 'dbeat',
    arp: 'up16',
    lead: 0.125,
    echo: 3,
    parts: {
      A: {
        chords: '0 6 5 6',
        melody: '0...0.2.4...2.0.|6...6.8.a...8.6.|5...5.7.9...7.5.|6.......8.6.8.a.',
      },
      B: {
        chords: '3 0 3 4',
        melody: 'a.....7.5.7.a.c.|b.....9.7.4.7.9.|a.....c.a.7.5.3.|4.......8.......',
      },
      C: { chords: '0 5 6 0' },
    },
  }),
];
