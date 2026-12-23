// One AudioContext with a music bus, a sound bus and a shared SNES-style echo.
// The context can only start after a gesture, so everything waits for unlockChip().

type AudioCtor = typeof AudioContext;

export interface ChipEngine {
  ctx: BaseAudioContext;
  music: GainNode;
  sound: GainNode;
  echoIn: GainNode;
  echoDelay: DelayNode;
  noise: AudioBuffer;
  pulse(duty: number): PeriodicWave;
}

let engine: ChipEngine | undefined;

function pulseWave(ctx: BaseAudioContext, duty: number): PeriodicWave {
  const harmonics = 40;
  const real = new Float32Array(harmonics);
  const imag = new Float32Array(harmonics);
  for (let n = 1; n < harmonics; n += 1) {
    const amp = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
    real[n] = amp * Math.cos(n * Math.PI * duty);
    imag[n] = amp * Math.sin(n * Math.PI * duty);
  }
  return ctx.createPeriodicWave(real, imag);
}

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const length = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // A 15-bit shift register, like the NES noise channel.
  let lfsr = 1;
  for (let i = 0; i < length; i += 1) {
    if (i % 4 === 0) {
      const bit = (lfsr ^ (lfsr >> 1)) & 1;
      lfsr = (lfsr >> 1) | (bit << 14);
    }
    data[i] = lfsr & 1 ? 0.8 : -0.8;
  }
  return buffer;
}

/** Creates or resumes the context; call it from a tap or key press. */
export function unlockChip(): ChipEngine | undefined {
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctor) return undefined;
  engine ??= createChipEngine(new Ctor());
  const ctx = engine.ctx;
  if (ctx instanceof AudioContext && ctx.state === 'suspended') void ctx.resume();
  return engine;
}

/** Builds the buses on any context; an OfflineAudioContext renders songs to files. */
export function createChipEngine(ctx: BaseAudioContext): ChipEngine {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  const master = ctx.createGain();
  master.gain.value = 0.85;
  comp.connect(master);
  master.connect(ctx.destination);
  const music = ctx.createGain();
  const sound = ctx.createGain();
  music.connect(comp);
  sound.connect(comp);
  const echoIn = ctx.createGain();
  const echoDelay = ctx.createDelay(1);
  const feedback = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  feedback.gain.value = 0.32;
  echoIn.connect(echoDelay);
  echoDelay.connect(tone);
  tone.connect(feedback);
  feedback.connect(echoDelay);
  const echoOut = ctx.createGain();
  echoOut.gain.value = 0.5;
  tone.connect(echoOut);
  echoOut.connect(music);
  const waves = new Map<number, PeriodicWave>();
  return {
    ctx,
    music,
    sound,
    echoIn,
    echoDelay,
    noise: noiseBuffer(ctx),
    pulse(duty) {
      let wave = waves.get(duty);
      if (!wave) {
        wave = pulseWave(ctx, duty);
        waves.set(duty, wave);
      }
      return wave;
    },
  };
}

export function chipEngine(): ChipEngine | undefined {
  return engine;
}
