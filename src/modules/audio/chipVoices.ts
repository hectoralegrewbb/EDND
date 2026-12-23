import type { ChipEngine } from './chipEngine';

const freqOf = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

interface Envelope {
  at: number;
  dur: number;
  peak: number;
  sustain: number;
}

function envelope(e: ChipEngine, { at, dur, peak, sustain }: Envelope): GainNode {
  const gain = e.ctx.createGain();
  const level = Math.max(0.0001, peak);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.004);
  gain.gain.linearRampToValueAtTime(level * sustain, at + Math.min(0.09, dur * 0.5));
  gain.gain.setValueAtTime(level * sustain, at + Math.max(0.005, dur - 0.025));
  gain.gain.linearRampToValueAtTime(0.0001, at + dur);
  return gain;
}

/** A pulse-wave note (lead, harmony, arpeggio) with an optional echo send and vibrato. */
export function pulseNote(
  e: ChipEngine,
  out: AudioNode,
  midi: number,
  at: number,
  dur: number,
  duty: number,
  peak: number,
  echo: number,
): void {
  const osc = e.ctx.createOscillator();
  osc.setPeriodicWave(e.pulse(duty));
  const freq = freqOf(midi);
  osc.frequency.setValueAtTime(freq, at);
  if (dur > 0.3) {
    // Late vibrato on long notes, like the SNES leads.
    const lfo = e.ctx.createOscillator();
    const depth = e.ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(freq * 0.008, at + dur);
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(at);
    lfo.stop(at + dur + 0.02);
  }
  const gain = envelope(e, { at, dur, peak, sustain: 0.72 });
  osc.connect(gain);
  gain.connect(out);
  if (echo > 0) {
    const send = e.ctx.createGain();
    send.gain.value = echo;
    gain.connect(send);
    send.connect(e.echoIn);
  }
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

export function triangleNote(
  e: ChipEngine,
  out: AudioNode,
  midi: number,
  at: number,
  dur: number,
  peak: number,
): void {
  const osc = e.ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freqOf(midi), at);
  const gain = envelope(e, { at, dur, peak, sustain: 0.85 });
  osc.connect(gain);
  gain.connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

function noiseHit(
  e: ChipEngine,
  out: AudioNode,
  at: number,
  dur: number,
  peak: number,
  type: BiquadFilterType,
  freq: number,
): void {
  const src = e.ctx.createBufferSource();
  src.buffer = e.noise;
  const filter = e.ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const gain = e.ctx.createGain();
  gain.gain.setValueAtTime(peak, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  src.start(at, Math.random() * 0.5);
  src.stop(at + dur + 0.02);
}

/** NES-style kick: a triangle dropping fast, plus a click. */
export function kick(e: ChipEngine, out: AudioNode, at: number, peak: number): void {
  const osc = e.ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(170, at);
  osc.frequency.exponentialRampToValueAtTime(42, at + 0.11);
  const gain = e.ctx.createGain();
  gain.gain.setValueAtTime(peak, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
  osc.connect(gain);
  gain.connect(out);
  osc.start(at);
  osc.stop(at + 0.18);
  noiseHit(e, out, at, 0.02, peak * 0.3, 'highpass', 3000);
}

export function snare(e: ChipEngine, out: AudioNode, at: number, peak: number): void {
  noiseHit(e, out, at, 0.13, peak, 'bandpass', 1900);
  const osc = e.ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(220, at);
  osc.frequency.exponentialRampToValueAtTime(140, at + 0.05);
  const gain = e.ctx.createGain();
  gain.gain.setValueAtTime(peak * 0.7, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
  osc.connect(gain);
  gain.connect(out);
  osc.start(at);
  osc.stop(at + 0.08);
}

export function hat(e: ChipEngine, out: AudioNode, at: number, peak: number): void {
  noiseHit(e, out, at, 0.035, peak, 'highpass', 7200);
}
