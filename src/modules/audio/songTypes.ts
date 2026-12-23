// Chiptune songs written as data. A melody is 16 steps per bar (sixteenth notes):
// '0'-'9' and 'a'-'e' are scale degrees 0-14 above the tonic, 'z' 'y' 'x' go below it,
// '.' holds the previous note and '-' is silence. Bars are separated with '|'.

export type Mode =
  'ionian' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'aeolian' | 'harmonicMinor';

export type BassStyle = 'drive' | 'gallop' | 'walk' | 'pump' | 'octave16' | 'sync';
export type DrumStyle = 'rock' | 'drive' | 'dbeat' | 'halftime' | 'march' | 'shuffle';
export type ArpStyle = 'up16' | 'updown' | 'eighths' | 'none';
export type Duty = 0.125 | 0.25 | 0.5;

export interface SongPart {
  /** One chord degree per bar (space separated); two characters split the bar in halves. */
  chords: string;
  melody?: string;
}

export interface SongDef {
  id: string;
  title: string;
  bpm: number;
  /** MIDI note of the tonic in the melody's octave. */
  root: number;
  mode: Mode;
  bass: BassStyle;
  drums: DrumStyle;
  arp: ArpStyle;
  lead: Duty;
  swing?: number;
  /** Delay of the echo in sixteenths (SNES style); 0 turns it off. */
  echo?: number;
  parts: { A: SongPart; B: SongPart; C: SongPart };
  /** Section order. 'I' is an intro on A's chords; ':h' adds a harmony voice, ':x' drops the melody. */
  form: string[];
}

export type Channel = 'lead' | 'harm' | 'arp' | 'bass' | 'kick' | 'snare' | 'hat';

export interface NoteEvent {
  step: number;
  len: number;
  ch: Channel;
  midi: number;
  vol: number;
}

export interface CompiledSong {
  def: SongDef;
  steps: number;
  events: NoteEvent[];
}
