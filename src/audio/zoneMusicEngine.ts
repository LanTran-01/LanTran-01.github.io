import type { ZoneId } from '../types/portfolio';

export interface ZoneTrackMeta {
  title: string;
  mood: string;
  bpm: number;
}

export interface ZoneAudioState {
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
  currentZone: ZoneId;
}

export const ZONE_TRACKS: Record<ZoneId, ZoneTrackMeta> = {
  hero: {
    title: 'Silicon Phonk',
    mood: 'Dark Drift Phonk',
    bpm: 130,
  },
  viettel: {
    title: 'Mach-4 Anthem',
    mood: 'Hardstyle Hip-Hop',
    bpm: 150,
  },
  renesas: {
    title: 'R-Car Midtempo',
    mood: 'Cyberpunk Electro',
    bpm: 102,
  },
  konicaminolta: {
    title: 'Tokyo Future Bass',
    mood: 'Bright Future Bass',
    bpm: 146,
  },
  korotu: {
    title: 'Canopy Liquid DnB',
    mood: 'Liquid Drum & Bass',
    bpm: 174,
  },
  ubc: {
    title: 'M68K 8-Bit Rave',
    mood: 'Chiptune Electro',
    bpm: 140,
  },
  contact: {
    title: 'Afterglow Trance',
    mood: 'Progressive Trance',
    bpm: 126,
  },
};

const DEFAULT_VOLUME = 0.42;
const CROSSFADE_SECONDS = 0.42;
const SCHEDULER_INTERVAL_MS = 35;
const SCHEDULE_AHEAD_SECONDS = 0.16;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createStereoPanner(ctx: AudioContext, pan: number): StereoPannerNode | GainNode {
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -1, 1);
    return panner;
  }
  return ctx.createGain();
}

function safeNoiseOffset(buffer: AudioBuffer, seedTime: number, dur: number): number {
  const maxOffset = Math.max(0.02, buffer.duration - dur - 0.04);
  const raw = Math.abs(seedTime * 2.137) % maxOffset;
  return clamp(raw, 0, maxOffset);
}

/* ============================================================================
   PRECOMPUTED BUFFERS, PERIODIC WAVES & SATURATION CURVES
   ============================================================================ */

interface SynthResources {
  whiteNoise: AudioBuffer;
  pinkNoise: AudioBuffer;
  softGlueCurve: Float32Array<ArrayBuffer>;
  cowbellDriveCurve: Float32Array<ArrayBuffer>;
  subTubeCurve: Float32Array<ArrayBuffer>;
  acidClipCurve: Float32Array<ArrayBuffer>;
  hardstyleClipCurve: Float32Array<ArrayBuffer>;
  bitcrushCurve: Float32Array<ArrayBuffer>;
  pulse25Wave: PeriodicWave;
  pulse12Wave: PeriodicWave;
}

function createSoftSaturationCurve(drive: number, samples = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i += 1) {
    const x = (i / (samples - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

function createAsymmetricTubeCurve(drive: number, samples = 1024): Float32Array<ArrayBuffer> {
  // Asymmetric tube-style distortion adds rich 2nd + 3rd harmonics so 808s punch on all speakers
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i += 1) {
    const x = (i / (samples - 1)) * 2 - 1;
    const biased = x + 0.14 * x * x;
    const shaped = Math.tanh(biased * drive);
    curve[i] = clamp(shaped, -0.98, 0.98);
  }
  return curve;
}

function createHardClipDriveCurve(drive: number, samples = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i += 1) {
    const x = (i / (samples - 1)) * 2 - 1;
    const y = x * drive;
    // Smooth knee hard clip for gritty Phonk cowbells, acid lines, and Cyberpunk growls
    curve[i] = clamp(Math.tanh(y) * 0.82 + clamp(y, -1, 1) * 0.18, -0.98, 0.98);
  }
  return curve;
}

function createHardstyleClipCurve(drive = 6.2, samples = 1024): Float32Array<ArrayBuffer> {
  // Asymmetric aggressive clip + subtle fold for raw Hardstyle kick crunch & screech bite
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i += 1) {
    const x = (i / (samples - 1)) * 2 - 1;
    const biased = x * drive + 0.22 * x * x * drive;
    const clipped = clamp(Math.tanh(biased * 0.9) * 0.65 + clamp(biased, -1, 1) * 0.35, -0.98, 0.98);
    curve[i] = clipped;
  }
  return curve;
}

function createBitcrushCurve(steps = 10, samples = 1024): Float32Array<ArrayBuffer> {
  // Quantized staircase transfer curve for authentic 8-bit/16-bit M68K digital crunch
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i += 1) {
    const x = (i / (samples - 1)) * 2 - 1;
    const q = Math.round(x * steps) / steps;
    curve[i] = clamp(q * 0.88 + x * 0.12, -0.98, 0.98);
  }
  return curve;
}

function createPulsePeriodicWave(ctx: AudioContext, duty: number, harmonics = 32): PeriodicWave {
  const len = harmonics + 1;
  const real = new Float32Array(new ArrayBuffer(len * 4));
  const imag = new Float32Array(new ArrayBuffer(len * 4));
  real[0] = 0;
  imag[0] = 0;
  for (let n = 1; n <= harmonics; n += 1) {
    // Band-limited Fourier series for rectangular pulse wave of given duty cycle (0..1)
    real[n] = 0;
    imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

function createWhiteNoiseBuffer(ctx: AudioContext, durationSec = 2.6): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const rand = createMulberry32(0x9e3779b9);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      data[i] = rand() * 2 - 1;
    }
  }
  return buffer;
}

function createPinkNoiseBuffer(ctx: AudioContext, durationSec = 2.6): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const rand = createMulberry32(0x1337beef);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = rand() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.095;
      b6 = white * 0.115926;
      data[i] = clamp(pink, -1, 1);
    }
  }
  return buffer;
}

function createWarmPlateReverbImpulse(ctx: AudioContext, durationSec = 1.45): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const rand = createMulberry32(0x5a17c0de);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    const preDelay = Math.floor(sampleRate * (ch === 0 ? 0.014 : 0.019));
    const fadeInSamples = Math.floor(sampleRate * 0.018);
    for (let i = 0; i < length; i += 1) {
      if (i < preDelay) {
        data[i] = 0;
        continue;
      }
      const white = rand() * 2 - 1;
      const idx = i - preDelay;
      const progress = idx / Math.max(1, length - preDelay);
      const coeff = 0.34 - progress * 0.22;
      lp += coeff * (white - lp);
      const decay = Math.pow(1 - progress, 2.85);
      const fadeIn = idx < fadeInSamples ? idx / fadeInSamples : 1;
      data[i] = lp * decay * fadeIn * 0.92;
    }
  }
  return buffer;
}

/* ============================================================================
   DJ TRANSITION SWEEP + SUB-IMPACT DROP FX
   ============================================================================ */

/**
 * Crisp, electric DJ zone-switch transition:
 * 0.25s filtered white-noise air-whoosh + tight 60Hz sub-impact drop.
 */
function playDjTransitionFx(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number
): void {
  const whooshDur = 0.25;
  const impactDur = 0.24;

  // 1. Crisp 0.25s filtered white-noise air-whoosh
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = res.whiteNoise;
  const noiseOffset = safeNoiseOffset(res.whiteNoise, startTime, whooshDur + 0.05);

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(420, startTime);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.9;
  bp.frequency.setValueAtTime(680, startTime);
  bp.frequency.exponentialRampToValueAtTime(5400, startTime + 0.085);
  bp.frequency.exponentialRampToValueAtTime(1100, startTime + whooshDur);

  const whooshEnv = ctx.createGain();
  whooshEnv.gain.setValueAtTime(0.0001, startTime);
  whooshEnv.gain.linearRampToValueAtTime(0.18, startTime + 0.045);
  whooshEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + whooshDur);

  noiseSrc.connect(hp);
  hp.connect(bp);
  bp.connect(whooshEnv);
  whooshEnv.connect(dest);
  noiseSrc.start(startTime, noiseOffset, whooshDur + 0.03);

  // 2. Tight 60Hz sub-impact drop right on the switch downbeat
  const subOsc = ctx.createOscillator();
  subOsc.type = 'sine';
  subOsc.frequency.setValueAtTime(135, startTime + 0.025);
  subOsc.frequency.exponentialRampToValueAtTime(60, startTime + 0.068);
  subOsc.frequency.exponentialRampToValueAtTime(44, startTime + 0.025 + impactDur);

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.softGlueCurve;

  const subEnv = ctx.createGain();
  subEnv.gain.setValueAtTime(0.0001, startTime + 0.025);
  subEnv.gain.linearRampToValueAtTime(0.32, startTime + 0.031);
  subEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.025 + impactDur);

  subOsc.connect(shaper);
  shaper.connect(subEnv);
  subEnv.connect(dest);
  subOsc.start(startTime + 0.025);
  subOsc.stop(startTime + 0.025 + impactDur + 0.02);
}

/* ============================================================================
   CORE & GENRE-BESPOKE PROCEDURAL SYNTHESIS VOICES
   ============================================================================ */

/**
 * Authentic pitchable TR-808 Phonk Cowbell (HERO zone signature):
 * Dual detuned square oscillators (~1.4815x metallic frequency ratio) ->
 * resonant bandpass filter -> overdrive WaveShaper -> snappy percussive envelope.
 */
function playPhonkCowbell(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  options?: {
    pan?: number;
    drive?: number;
    bright?: number;
    q?: number;
  }
): void {
  const f1 = midiToFreq(midi);
  const f2 = f1 * 1.4815; // Classic TR-808 540Hz : 800Hz metallic ratio
  const endTime = startTime + duration + 0.05;
  const pan = options?.pan ?? 0;
  const drive = options?.drive ?? 1.5;
  const q = options?.q ?? 2.6;
  const bright = options?.bright ?? 6200;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = 'square';
  osc2.type = 'square';
  osc1.frequency.setValueAtTime(f1, startTime);
  osc2.frequency.setValueAtTime(f2, startTime);
  osc2.detune.setValueAtTime(5, startTime);

  const oscMix = ctx.createGain();
  oscMix.gain.value = drive;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(clamp(f1 * 1.52, 260, 4800), startTime);
  bp.Q.value = q;

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.cowbellDriveCurve;
  shaper.oversample = '2x';

  const toneLpf = ctx.createBiquadFilter();
  toneLpf.type = 'lowpass';
  toneLpf.frequency.setValueAtTime(bright, startTime);
  toneLpf.Q.value = 0.8;

  const env = ctx.createGain();
  const safeGain = Math.max(0.001, gain);
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.0025);
  env.gain.exponentialRampToValueAtTime(
    Math.max(0.0002, safeGain * 0.48),
    startTime + Math.min(0.042, duration * 0.45)
  );
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  const panner = createStereoPanner(ctx, pan);

  osc1.connect(oscMix);
  osc2.connect(oscMix);
  oscMix.connect(bp);
  bp.connect(shaper);
  shaper.connect(toneLpf);
  toneLpf.connect(env);
  env.connect(panner);
  panner.connect(dest);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(endTime + 0.02);
  osc2.stop(endTime + 0.02);
}

interface Sub808Options {
  gain: number;
  drive?: number;
  cutoff?: number;
  glideFromMidi?: number;
  glideTime?: number;
  pitchPunch?: number;
  cleanSubMix?: number;
  triangleMix?: number;
  pitchDropEndMidi?: number;
}

/**
 * Distorted or Clean 808 Sub Bass / Glide Bass:
 * Pitch-enveloped sine + triangle driven through asymmetric tube saturation,
 * blended with a clean phase-locked fundamental sub for deep club weight.
 */
function play808Bass(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  opts: Sub808Options
): void {
  const freq = midiToFreq(midi);
  const drive = opts.drive ?? 1.8;
  const cutoff = opts.cutoff ?? 520;
  const release = Math.min(0.11, Math.max(0.04, duration * 0.25));
  const endTime = startTime + duration + release;
  const cleanSubMix = opts.cleanSubMix ?? 0.42;
  const triangleMix = opts.triangleMix ?? 0.3;

  const coreOsc = ctx.createOscillator();
  coreOsc.type = 'sine';
  const gritOsc = ctx.createOscillator();
  gritOsc.type = 'triangle';

  const schedulePitch = (osc: OscillatorNode): void => {
    if (opts.glideFromMidi !== undefined) {
      const fromFreq = midiToFreq(opts.glideFromMidi);
      const glideDur = Math.min(duration * 0.85, opts.glideTime ?? 0.085);
      osc.frequency.setValueAtTime(Math.max(24, fromFreq), startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, freq), startTime + glideDur);
    } else {
      const punch = opts.pitchPunch ?? 1.85;
      osc.frequency.setValueAtTime(Math.max(24, freq * punch), startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, freq), startTime + 0.024);
    }
    if (opts.pitchDropEndMidi !== undefined) {
      const dropFreq = Math.max(24, midiToFreq(opts.pitchDropEndMidi));
      osc.frequency.setValueAtTime(Math.max(24, freq), startTime + duration * 0.35);
      osc.frequency.exponentialRampToValueAtTime(dropFreq, startTime + duration);
    }
  };

  schedulePitch(coreOsc);
  schedulePitch(gritOsc);

  const gritMix = ctx.createGain();
  gritMix.gain.value = triangleMix;

  const preDrive = ctx.createGain();
  preDrive.gain.value = drive;

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.subTubeCurve;
  shaper.oversample = '2x';

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(Math.max(120, cutoff * 1.35), startTime);
  lpf.frequency.exponentialRampToValueAtTime(Math.max(95, cutoff), startTime + Math.min(0.18, duration));
  lpf.Q.value = 1.1;

  const wetEnv = ctx.createGain();
  const safeGain = Math.max(0.001, opts.gain);
  wetEnv.gain.setValueAtTime(0.0001, startTime);
  wetEnv.gain.linearRampToValueAtTime(safeGain, startTime + 0.005);
  wetEnv.gain.setValueAtTime(safeGain * 0.86, startTime + duration);
  wetEnv.gain.linearRampToValueAtTime(0.0001, endTime);

  coreOsc.connect(preDrive);
  gritOsc.connect(gritMix);
  gritMix.connect(preDrive);
  preDrive.connect(shaper);
  shaper.connect(lpf);
  lpf.connect(wetEnv);
  wetEnv.connect(dest);

  if (cleanSubMix > 0) {
    const subEnv = ctx.createGain();
    const subGain = safeGain * cleanSubMix;
    subEnv.gain.setValueAtTime(0.0001, startTime);
    subEnv.gain.linearRampToValueAtTime(subGain, startTime + 0.006);
    subEnv.gain.setValueAtTime(subGain * 0.9, startTime + duration);
    subEnv.gain.linearRampToValueAtTime(0.0001, endTime);

    coreOsc.connect(subEnv);
    subEnv.connect(dest);
  }

  coreOsc.start(startTime);
  gritOsc.start(startTime);
  coreOsc.stop(endTime + 0.02);
  gritOsc.stop(endTime + 0.02);
}

/**
 * Punchy Trap / EDM / Midtempo / DnB / Trance Kick
 */
function playPunchyKick(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  gain: number,
  options?: {
    pitchStart?: number;
    pitchEnd?: number;
    decay?: number;
    clickGain?: number;
    drive?: number;
    clickFreq?: number;
  }
): void {
  const pitchStart = options?.pitchStart ?? 165;
  const pitchEnd = options?.pitchEnd ?? 46;
  const decay = options?.decay ?? 0.24;
  const clickGain = options?.clickGain ?? 0.28;
  const drive = options?.drive ?? 1.25;
  const clickFreq = options?.clickFreq ?? 2700;
  const endTime = startTime + decay;

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(pitchStart, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(pitchEnd + 18, pitchStart * 0.44), startTime + 0.022);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, pitchEnd), startTime + Math.min(0.11, decay * 0.55));

  const bodyDrive = ctx.createGain();
  bodyDrive.gain.value = drive;

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.softGlueCurve;

  const env = ctx.createGain();
  const safeGain = Math.max(0.001, gain);
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.003);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, safeGain * 0.36), startTime + decay * 0.45);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc.connect(bodyDrive);
  bodyDrive.connect(shaper);
  shaper.connect(env);
  env.connect(dest);

  osc.start(startTime);
  osc.stop(endTime + 0.02);

  if (clickGain > 0) {
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = res.whiteNoise;
    const offset = safeNoiseOffset(res.whiteNoise, startTime, 0.025);

    const clickBp = ctx.createBiquadFilter();
    clickBp.type = 'bandpass';
    clickBp.frequency.setValueAtTime(clickFreq, startTime);
    clickBp.Q.value = 1.4;

    const clickEnv = ctx.createGain();
    clickEnv.gain.setValueAtTime(0.0001, startTime);
    clickEnv.gain.linearRampToValueAtTime(safeGain * clickGain, startTime + 0.0015);
    clickEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.011);

    clickSrc.connect(clickBp);
    clickBp.connect(clickEnv);
    clickEnv.connect(dest);
    clickSrc.start(startTime, offset, 0.018);
  }
}

/**
 * RAW HARDSTYLE DISTORTED CRUNCH-KICK + REVERSE-BASS (VIETTEL zone signature):
 * Iconic 150 BPM Hardstyle hollow "TOK" punch + aggressively clipped, pitch-tuned
 * mid-tail crunch reverse-bass swell!
 */
function playHardstyleKick(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  tailMidi: number,
  startTime: number,
  beatDur: number,
  gain: number,
  hasReverseTail = true
): void {
  const safeGain = Math.max(0.001, gain);
  const tailFreq = clamp(midiToFreq(tailMidi), 40, 110);

  // 1. Hollow Hardstyle "TOK" transient punch (0..0.065s)
  const tokOsc = ctx.createOscillator();
  tokOsc.type = 'triangle';
  tokOsc.frequency.setValueAtTime(760, startTime);
  tokOsc.frequency.exponentialRampToValueAtTime(215, startTime + 0.016);
  tokOsc.frequency.exponentialRampToValueAtTime(68, startTime + 0.055);

  const tokPeak = ctx.createBiquadFilter();
  tokPeak.type = 'peaking';
  tokPeak.frequency.setValueAtTime(620, startTime);
  tokPeak.Q.value = 3.2;
  tokPeak.gain.value = 9.5;

  const tokShaper = ctx.createWaveShaper();
  tokShaper.curve = res.hardstyleClipCurve;

  const tokEnv = ctx.createGain();
  tokEnv.gain.setValueAtTime(0.0001, startTime);
  tokEnv.gain.linearRampToValueAtTime(safeGain * 0.92, startTime + 0.002);
  tokEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.068);

  tokOsc.connect(tokPeak);
  tokPeak.connect(tokShaper);
  tokShaper.connect(tokEnv);
  tokEnv.connect(dest);
  tokOsc.start(startTime);
  tokOsc.stop(startTime + 0.085);

  // Sharp punch click
  const clickSrc = ctx.createBufferSource();
  clickSrc.buffer = res.whiteNoise;
  const clickBp = ctx.createBiquadFilter();
  clickBp.type = 'bandpass';
  clickBp.frequency.setValueAtTime(1950, startTime);
  clickBp.Q.value = 2.1;
  const clickEnv = ctx.createGain();
  clickEnv.gain.setValueAtTime(0.0001, startTime);
  clickEnv.gain.linearRampToValueAtTime(safeGain * 0.48, startTime + 0.0015);
  clickEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.016);
  clickSrc.connect(clickBp);
  clickBp.connect(clickEnv);
  clickEnv.connect(dest);
  clickSrc.start(startTime, safeNoiseOffset(res.whiteNoise, startTime, 0.025), 0.02);

  if (!hasReverseTail) return;

  // 2. Pitched Distorted Mid-Tail Crunch + Reverse-Bass Swell (0.04s .. beatDur*0.95)
  const tailStart = startTime + 0.036;
  const tailDur = Math.max(0.14, beatDur * 0.92 - 0.036);
  const tailEnd = tailStart + tailDur;

  const crunchOsc = ctx.createOscillator();
  crunchOsc.type = 'sawtooth';
  crunchOsc.frequency.setValueAtTime(tailFreq * 1.06, tailStart);
  crunchOsc.frequency.exponentialRampToValueAtTime(tailFreq, tailStart + 0.055);

  const subTailOsc = ctx.createOscillator();
  subTailOsc.type = 'sine';
  subTailOsc.frequency.setValueAtTime(tailFreq, tailStart);

  // Signature Hardstyle mid-range distorted "bark" EQ into hard clip
  const preBark = ctx.createBiquadFilter();
  preBark.type = 'peaking';
  preBark.frequency.setValueAtTime(780, tailStart);
  preBark.frequency.exponentialRampToValueAtTime(1250, tailStart + tailDur * 0.65);
  preBark.Q.value = 2.4;
  preBark.gain.value = 10;

  const preDrive = ctx.createGain();
  preDrive.gain.value = 2.8;

  const crunchShaper = ctx.createWaveShaper();
  crunchShaper.curve = res.hardstyleClipCurve;
  crunchShaper.oversample = '2x';

  const postLpf = ctx.createBiquadFilter();
  postLpf.type = 'lowpass';
  postLpf.frequency.setValueAtTime(2200, tailStart);
  postLpf.frequency.exponentialRampToValueAtTime(3400, tailStart + tailDur * 0.6);
  postLpf.frequency.exponentialRampToValueAtTime(1100, tailEnd);

  // Reverse-bass envelope: dips briefly after TOK then surges powerfully on the offbeat!
  const tailEnv = ctx.createGain();
  tailEnv.gain.setValueAtTime(0.0001, tailStart);
  tailEnv.gain.linearRampToValueAtTime(safeGain * 0.42, tailStart + 0.035);
  tailEnv.gain.linearRampToValueAtTime(safeGain * 0.72, tailStart + tailDur * 0.62);
  tailEnv.gain.exponentialRampToValueAtTime(0.0001, tailEnd);

  crunchOsc.connect(preBark);
  preBark.connect(preDrive);
  preDrive.connect(crunchShaper);
  crunchShaper.connect(postLpf);
  postLpf.connect(tailEnv);
  tailEnv.connect(dest);

  // Clean phase-locked sub reinforcement
  const subEnv = ctx.createGain();
  subEnv.gain.setValueAtTime(0.0001, tailStart);
  subEnv.gain.linearRampToValueAtTime(safeGain * 0.52, tailStart + 0.03);
  subEnv.gain.linearRampToValueAtTime(safeGain * 0.64, tailStart + tailDur * 0.6);
  subEnv.gain.exponentialRampToValueAtTime(0.0001, tailEnd);
  subTailOsc.connect(subEnv);
  subEnv.connect(dest);

  crunchOsc.start(tailStart);
  subTailOsc.start(tailStart);
  crunchOsc.stop(tailEnd + 0.02);
  subTailOsc.stop(tailEnd + 0.02);
}

/**
 * DARK CINEMATIC HIP-HOP BELL-KEYS / MELODIC TRAP LEAD (VIETTEL zone signature):
 * Lush stereo dark-piano + glassy FM bell transient + warm lowpass bloom — zero harsh
 * screech clipping so the melodic hip-hop hook sings cleanly over the pounding 150 BPM beat.
 */
function playViettelHipHopLead(
  ctx: AudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  options?: {
    glideFromMidi?: number;
    bright?: boolean;
    pan?: number;
  }
): void {
  const freq = midiToFreq(midi);
  const fromFreq =
    options?.glideFromMidi !== undefined ? midiToFreq(options.glideFromMidi) : freq;
  const bright = options?.bright ?? false;
  const release = Math.max(0.16, duration * 0.55);
  const endTime = startTime + duration + release;
  const safeGain = Math.max(0.001, gain);

  const bus = ctx.createGain();
  bus.gain.value = 1;

  // Layer 1: Warm detuned triangle + soft sawbody (dark Metro Boomin / Drake keys body)
  const bodySpecs: readonly { type: OscillatorType; detune: number; mult: number; vol: number; pan: number }[] = [
    { type: 'triangle', detune: -5, mult: 1, vol: 0.52, pan: -0.28 },
    { type: 'triangle', detune: 5, mult: 1, vol: 0.52, pan: 0.28 },
    { type: 'sawtooth', detune: 0, mult: 1, vol: 0.2, pan: 0 },
    { type: 'sine', detune: 2, mult: 0.5, vol: 0.26, pan: 0 }, // Warm sub-octave richness
  ];

  for (let i = 0; i < bodySpecs.length; i += 1) {
    const spec = bodySpecs[i];
    const osc = ctx.createOscillator();
    osc.type = spec.type;
    osc.detune.setValueAtTime(spec.detune, startTime);
    osc.frequency.setValueAtTime(fromFreq * spec.mult, startTime);
    if (options?.glideFromMidi !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        freq * spec.mult,
        startTime + Math.min(0.045, duration * 0.35)
      );
    }

    const vGain = ctx.createGain();
    vGain.gain.value = spec.vol;
    const panner = createStereoPanner(ctx, clamp((options?.pan ?? 0) + spec.pan, -0.85, 0.85));

    osc.connect(vGain);
    vGain.connect(panner);
    panner.connect(bus);
    osc.start(startTime);
    osc.stop(endTime + 0.02);
  }

  // Layer 2: Glassy hip-hop bell-chime transient (2x harmonic FM shimmer on attack)
  const bellCarrier = ctx.createOscillator();
  bellCarrier.type = 'sine';
  bellCarrier.frequency.setValueAtTime(freq * 2, startTime);

  const bellMod = ctx.createOscillator();
  bellMod.type = 'sine';
  bellMod.frequency.setValueAtTime(freq * 3, startTime);

  const bellModDepth = ctx.createGain();
  bellModDepth.gain.setValueAtTime(freq * (bright ? 1.15 : 0.72), startTime);
  bellModDepth.gain.exponentialRampToValueAtTime(0.5, startTime + 0.14);

  const bellEnv = ctx.createGain();
  bellEnv.gain.setValueAtTime(0.0001, startTime);
  bellEnv.gain.linearRampToValueAtTime(bright ? 0.3 : 0.2, startTime + 0.004);
  bellEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.28, duration + 0.12));

  bellMod.connect(bellModDepth);
  bellModDepth.connect(bellCarrier.frequency);
  bellCarrier.connect(bellEnv);
  bellEnv.connect(bus);

  bellCarrier.start(startTime);
  bellMod.start(startTime);
  bellCarrier.stop(endTime + 0.02);
  bellMod.stop(endTime + 0.02);

  // Smooth warm lowpass filter bloom (silky, zero harshness)
  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.setValueAtTime(220, startTime);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.Q.value = 1.25;
  lpf.frequency.setValueAtTime(bright ? 5200 : 3900, startTime);
  lpf.frequency.exponentialRampToValueAtTime(bright ? 2100 : 1450, endTime);

  // Expressive plucked-keys amplitude contour
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.009);
  env.gain.exponentialRampToValueAtTime(safeGain * 0.42, startTime + Math.max(0.08, duration * 0.72));
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  bus.connect(hpf);
  hpf.connect(lpf);
  lpf.connect(env);
  env.connect(dest);
}

/**
 * WARM CINEMATIC HIP-HOP STRINGS / BRASS PAD (VIETTEL harmonic bed):
 * Velvety low-passed stereo chord cushion that gives the E Minor hip-hop progression
 * emotional depth beneath the pounding Hardstyle kick & bell-keys hook.
 */
function playViettelHipHopChordPad(
  ctx: AudioContext,
  dest: AudioNode,
  notes: readonly number[],
  startTime: number,
  duration: number,
  gain: number
): void {
  const endTime = startTime + duration + 0.24;
  const safeGain = Math.max(0.001, gain);
  const perNoteGain = 0.26 / Math.max(1, Math.sqrt(notes.length));

  const bus = ctx.createGain();
  bus.gain.value = 1;

  for (let n = 0; n < notes.length; n += 1) {
    const freq = midiToFreq(notes[n]);
    const detunes = [-8, 8];
    for (let d = 0; d < detunes.length; d += 1) {
      const osc = ctx.createOscillator();
      osc.type = d === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(detunes[d], startTime);

      const vGain = ctx.createGain();
      vGain.gain.value = perNoteGain;
      const pan = createStereoPanner(ctx, d === 0 ? -0.45 : 0.45);

      osc.connect(vGain);
      vGain.connect(pan);
      pan.connect(bus);
      osc.start(startTime);
      osc.stop(endTime + 0.02);
    }
  }

  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.setValueAtTime(240, startTime);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.Q.value = 0.9;
  lpf.frequency.setValueAtTime(780, startTime);
  lpf.frequency.exponentialRampToValueAtTime(1650, startTime + Math.min(0.45, duration * 0.45));
  lpf.frequency.exponentialRampToValueAtTime(920, endTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.09);
  env.gain.setValueAtTime(safeGain * 0.85, startTime + duration * 0.82);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  bus.connect(hpf);
  hpf.connect(lpf);
  lpf.connect(env);
  env.connect(dest);
}

/**
 * GROWLING CYBERPUNK MIDTEMPO FM/BANDPASS WOBBLE BASS STAB (RENESAS zone signature):
 * Snarling Rezz / Gesaffelstein industrial bass stab with metallic FM growl,
 * resonant bandpass+lowpass filter sweep, and hard-clipped sub punch.
 */
function playMidtempoWobbleBass(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  options?: {
    wobbleRateHz?: number;
    growl?: number;
    pan?: number;
  }
): void {
  const freq = midiToFreq(midi);
  const growl = options?.growl ?? 1.0;
  const endTime = startTime + duration + 0.06;
  const safeGain = Math.max(0.001, gain);

  // FM metallic growl carrier + modulator (1.5x ratio gives evil Cyberpunk formant snarl)
  const carrier = ctx.createOscillator();
  carrier.type = 'sawtooth';
  carrier.frequency.setValueAtTime(freq, startTime);

  const mod = ctx.createOscillator();
  mod.type = 'sine';
  mod.frequency.setValueAtTime(freq * 1.5, startTime);

  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(freq * (2.2 + growl * 2.4), startTime);
  modGain.gain.exponentialRampToValueAtTime(Math.max(15, freq * 0.65), startTime + Math.min(0.22, duration));

  const subSaw = ctx.createOscillator();
  subSaw.type = 'sawtooth';
  subSaw.frequency.setValueAtTime(freq * 0.5, startTime);
  const subSawMix = ctx.createGain();
  subSawMix.gain.value = 0.45;

  const mix = ctx.createGain();
  mix.gain.value = 1.65;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 3.2;
  bp.frequency.setValueAtTime(240, startTime);
  bp.frequency.exponentialRampToValueAtTime(1600 + growl * 1100, startTime + Math.min(0.09, duration * 0.42));
  bp.frequency.exponentialRampToValueAtTime(260, endTime);

  // Optional wobble LFO for rhythmic Cyberpunk midtempo throat-wobble
  if (options?.wobbleRateHz && options.wobbleRateHz > 0) {
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(options.wobbleRateHz, startTime);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 720;
    lfo.connect(lfoDepth);
    lfoDepth.connect(bp.frequency);
    lfo.start(startTime);
    lfo.stop(endTime + 0.02);
  }

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.acidClipCurve;
  shaper.oversample = '2x';

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(3400, startTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.007);
  env.gain.setValueAtTime(safeGain * 0.85, startTime + duration);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  const panner = createStereoPanner(ctx, options?.pan ?? 0);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(mix);
  subSaw.connect(subSawMix);
  subSawMix.connect(mix);
  mix.connect(bp);
  bp.connect(shaper);
  shaper.connect(lpf);
  lpf.connect(env);
  env.connect(panner);
  panner.connect(dest);

  // Phase-locked clean sub punch underneath
  const cleanSub = ctx.createOscillator();
  cleanSub.type = 'sine';
  cleanSub.frequency.setValueAtTime(freq, startTime);
  const subEnv = ctx.createGain();
  subEnv.gain.setValueAtTime(0.0001, startTime);
  subEnv.gain.linearRampToValueAtTime(safeGain * 0.62, startTime + 0.008);
  subEnv.gain.setValueAtTime(safeGain * 0.55, startTime + duration);
  subEnv.gain.exponentialRampToValueAtTime(0.0001, endTime);
  cleanSub.connect(subEnv);
  subEnv.connect(dest);

  carrier.start(startTime);
  mod.start(startTime);
  subSaw.start(startTime);
  cleanSub.start(startTime);
  carrier.stop(endTime + 0.02);
  mod.stop(endTime + 0.02);
  subSaw.stop(endTime + 0.02);
  cleanSub.stop(endTime + 0.02);
}

/**
 * INDUSTRIAL METALLIC CLANG SNARE (RENESAS Cyberpunk Midtempo signature):
 * Inharmonic steel partials + slammed industrial noise burst + heavy chest thump.
 */
function playIndustrialClangSnare(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  gain: number
): void {
  const safeGain = Math.max(0.001, gain);

  // 1. Metallic steel clang partials (inharmonic ratios)
  const freqs = [334, 542, 861, 1390];
  for (let i = 0; i < freqs.length; i += 1) {
    const osc = ctx.createOscillator();
    osc.type = i % 2 === 0 ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(freqs[i], startTime);
    osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.92, startTime + 0.19);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeGain * (0.22 / (i + 1)), startTime + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.21);

    osc.connect(env);
    env.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.23);
  }

  // 2. Heavy slammed noise crack
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = res.whiteNoise;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1950, startTime);
  bp.Q.value = 1.1;

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.acidClipCurve;

  const nEnv = ctx.createGain();
  nEnv.gain.setValueAtTime(0.0001, startTime);
  nEnv.gain.linearRampToValueAtTime(safeGain * 0.78, startTime + 0.002);
  nEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.22);

  noiseSrc.connect(bp);
  bp.connect(shaper);
  shaper.connect(nEnv);
  nEnv.connect(dest);
  noiseSrc.start(startTime, safeNoiseOffset(res.whiteNoise, startTime, 0.26), 0.25);

  // 3. Low industrial punch body
  const body = ctx.createOscillator();
  body.type = 'sine';
  body.frequency.setValueAtTime(215, startTime);
  body.frequency.exponentialRampToValueAtTime(98, startTime + 0.06);
  const bEnv = ctx.createGain();
  bEnv.gain.setValueAtTime(0.0001, startTime);
  bEnv.gain.linearRampToValueAtTime(safeGain * 0.56, startTime + 0.002);
  bEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.12);
  body.connect(bEnv);
  bEnv.connect(dest);
  body.start(startTime);
  body.stop(startTime + 0.14);
}

/**
 * ROBOTIC 16TH-NOTE MODULAR ARPEGGIO (RENESAS Cyberpunk Midtempo signature)
 */
function playModularArp(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  cutoffHz: number,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const endTime = startTime + duration + 0.03;
  const safeGain = Math.max(0.001, gain);

  const osc = ctx.createOscillator();
  osc.setPeriodicWave(res.pulse25Wave);
  osc.frequency.setValueAtTime(freq, startTime);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 5.4;
  filter.frequency.setValueAtTime(clamp(cutoffHz * 1.9, 450, 7200), startTime);
  filter.frequency.exponentialRampToValueAtTime(clamp(cutoffHz * 0.45, 220, 2600), endTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  const panner = createStereoPanner(ctx, pan);
  osc.connect(filter);
  filter.connect(env);
  env.connect(panner);
  panner.connect(dest);

  osc.start(startTime);
  osc.stop(endTime + 0.015);
}

/**
 * Gritty TB-303 Acid Bassline / Snarling Filter Sweep
 */
function playAcid303Bass(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  options?: {
    accent?: boolean;
    glideFromMidi?: number;
    wave?: OscillatorType;
  }
): void {
  const freq = midiToFreq(midi);
  const accent = options?.accent ?? false;
  const endTime = startTime + duration + 0.04;
  const safeGain = Math.max(0.001, gain);

  const osc = ctx.createOscillator();
  osc.type = options?.wave ?? 'sawtooth';
  if (options?.glideFromMidi !== undefined) {
    osc.frequency.setValueAtTime(midiToFreq(options.glideFromMidi), startTime);
    osc.frequency.exponentialRampToValueAtTime(freq, startTime + Math.min(0.065, duration * 0.65));
  } else {
    osc.frequency.setValueAtTime(freq, startTime);
  }

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = accent ? 11.5 : 7.2;
  filter.frequency.setValueAtTime(accent ? 3600 : 1750, startTime);
  filter.frequency.exponentialRampToValueAtTime(accent ? 320 : 210, startTime + Math.min(0.18, duration * 0.95));

  const preDrive = ctx.createGain();
  preDrive.gain.value = accent ? 2.1 : 1.45;

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.acidClipCurve;
  shaper.oversample = '2x';

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.004);
  env.gain.setValueAtTime(safeGain * 0.78, startTime + duration);
  env.gain.linearRampToValueAtTime(0.0001, endTime);

  osc.connect(filter);
  filter.connect(preDrive);
  preDrive.connect(shaper);
  shaper.connect(env);
  env.connect(dest);

  osc.start(startTime);
  osc.stop(endTime + 0.02);
}

/**
 * BRIGHT SHIMMERING FUTURE BASS LFO-FLUTTERING MAJOR-9TH SUPERSAW CHORD SWELLS
 * (KONICA MINOLTA zone signature):
 * Wide detuned saw chord + airy shimmer -> BOTH filter cutoff LFO AND amplitude tremolo flutter!
 */
function playFutureBassFlutterChord(
  ctx: AudioContext,
  dest: AudioNode,
  notes: readonly number[],
  startTime: number,
  duration: number,
  opts: {
    gain: number;
    flutterRateHz: number;
    flutterDepth?: number;
    cutoffPeak?: number;
    attack?: number;
    release?: number;
  }
): void {
  const attack = opts.attack ?? 0.024;
  const release = opts.release ?? 0.18;
  const endTime = startTime + duration + release;
  const safeGain = Math.max(0.001, opts.gain);
  const flutterDepth = clamp(opts.flutterDepth ?? 0.55, 0, 0.82);
  const cutoffPeak = opts.cutoffPeak ?? 6800;

  const chordBus = ctx.createGain();
  chordBus.gain.value = 1;

  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.setValueAtTime(190, startTime);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.Q.value = 1.9;
  lpf.frequency.setValueAtTime(950, startTime);
  lpf.frequency.exponentialRampToValueAtTime(cutoffPeak, startTime + Math.min(0.11, duration * 0.35));
  lpf.frequency.exponentialRampToValueAtTime(Math.max(1200, cutoffPeak * 0.55), endTime);

  // Dual LFO flutter: filter sweep shimmer + amplitude tremolo wobble!
  const tremoloNode = ctx.createGain();
  tremoloNode.gain.setValueAtTime(1 - flutterDepth * 0.5, startTime);

  if (opts.flutterRateHz > 0) {
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(opts.flutterRateHz, startTime);

    const filterMod = ctx.createGain();
    filterMod.gain.value = Math.min(2600, cutoffPeak * 0.42);
    lfo.connect(filterMod);
    filterMod.connect(lpf.frequency);

    const ampMod = ctx.createGain();
    ampMod.gain.value = flutterDepth * 0.48;
    lfo.connect(ampMod);
    ampMod.connect(tremoloNode.gain);

    lfo.start(startTime);
    lfo.stop(endTime + 0.02);
  }

  const ampEnv = ctx.createGain();
  ampEnv.gain.setValueAtTime(0.0001, startTime);
  ampEnv.gain.linearRampToValueAtTime(safeGain, startTime + attack);
  ampEnv.gain.setValueAtTime(safeGain * 0.94, startTime + duration);
  ampEnv.gain.linearRampToValueAtTime(0.0001, endTime);

  chordBus.connect(hpf);
  hpf.connect(lpf);
  lpf.connect(tremoloNode);
  tremoloNode.connect(ampEnv);
  ampEnv.connect(dest);

  const voiceCount = 4;
  const detuneSpread = 24;
  const perOscGain = 1 / Math.max(1, Math.sqrt(notes.length * voiceCount));

  for (let n = 0; n < notes.length; n += 1) {
    const freq = midiToFreq(notes[n]);
    for (let v = 0; v < voiceCount; v += 1) {
      const ratio = (v / (voiceCount - 1)) * 2 - 1;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(ratio * detuneSpread, startTime);

      const vGain = ctx.createGain();
      vGain.gain.value = perOscGain;
      const panner = createStereoPanner(ctx, ratio * 0.84);

      osc.connect(vGain);
      vGain.connect(panner);
      panner.connect(chordBus);

      osc.start(startTime);
      osc.stop(endTime + 0.02);
    }
  }
}

/**
 * SPARKLING HIGH KOTO / MUSIC-BOX FM BELL ARPEGGIO (KONICA MINOLTA Tokyo Future Bass signature):
 * Crisp Japanese koto string pluck transient + crystalline music-box harmonic bell shimmer.
 */
function playKotoMusicBoxBell(
  ctx: AudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const endTime = startTime + duration + 0.24;
  const safeGain = Math.max(0.001, gain);
  const panner = createStereoPanner(ctx, pan);
  panner.connect(dest);

  // Carrier + fast koto/bell FM pluck modulator (3x ratio for bright glassy sparkle)
  const carrier = ctx.createOscillator();
  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(freq, startTime);

  const mod = ctx.createOscillator();
  mod.type = 'triangle';
  mod.frequency.setValueAtTime(freq * 3.0, startTime);

  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(freq * 2.4, startTime);
  modGain.gain.exponentialRampToValueAtTime(2, startTime + 0.042);

  // Sparkling music-box octave+fifth overtone
  const sparkle = ctx.createOscillator();
  sparkle.type = 'sine';
  sparkle.frequency.setValueAtTime(freq * 2.0, startTime);
  const sparkleEnv = ctx.createGain();
  sparkleEnv.gain.setValueAtTime(0.0001, startTime);
  sparkleEnv.gain.linearRampToValueAtTime(safeGain * 0.32, startTime + 0.002);
  sparkleEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.22, duration + 0.1));

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.002);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(env);
  sparkle.connect(sparkleEnv);
  env.connect(panner);
  sparkleEnv.connect(panner);

  carrier.start(startTime);
  mod.start(startTime);
  sparkle.start(startTime);
  carrier.stop(endTime + 0.02);
  mod.stop(startTime + 0.06);
  sparkle.stop(endTime + 0.02);
}

/**
 * SILKY DEEP ROLLING LIQUID DNB REESE SUB-BASS (KOROTU zone signature):
 * 3 detuned saws + clean low sub-sine -> smooth sweeping resonant warm lowpass.
 */
function playReeseBass(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  glideFromMidi?: number
): void {
  const freq = midiToFreq(midi);
  const fromFreq = glideFromMidi !== undefined ? midiToFreq(glideFromMidi) : freq;
  const endTime = startTime + duration + 0.14;
  const safeGain = Math.max(0.001, gain);

  const detunes = [-18, 0, 18];
  const sawSum = ctx.createGain();
  sawSum.gain.value = 0.44;

  for (let i = 0; i < detunes.length; i += 1) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.detune.setValueAtTime(detunes[i], startTime);
    if (glideFromMidi !== undefined) {
      osc.frequency.setValueAtTime(fromFreq, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.085);
    } else {
      osc.frequency.setValueAtTime(freq, startTime);
    }
    osc.connect(sawSum);
    osc.start(startTime);
    osc.stop(endTime + 0.02);
  }

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 2.0;
  filter.frequency.setValueAtTime(240, startTime);
  filter.frequency.exponentialRampToValueAtTime(640, startTime + Math.min(0.28, duration * 0.45));
  filter.frequency.exponentialRampToValueAtTime(210, endTime);

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.softGlueCurve;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.018);
  env.gain.setValueAtTime(safeGain * 0.88, startTime + duration);
  env.gain.linearRampToValueAtTime(0.0001, endTime);

  sawSum.connect(filter);
  filter.connect(shaper);
  shaper.connect(env);
  env.connect(dest);

  const sub = ctx.createOscillator();
  sub.type = 'sine';
  const subFreq = freq > 76 ? freq * 0.5 : freq;
  const subFromFreq = fromFreq > 76 ? fromFreq * 0.5 : fromFreq;
  if (glideFromMidi !== undefined) {
    sub.frequency.setValueAtTime(subFromFreq, startTime);
    sub.frequency.exponentialRampToValueAtTime(subFreq, startTime + 0.085);
  } else {
    sub.frequency.setValueAtTime(subFreq, startTime);
  }
  const subEnv = ctx.createGain();
  subEnv.gain.setValueAtTime(0.0001, startTime);
  subEnv.gain.linearRampToValueAtTime(safeGain * 0.68, startTime + 0.014);
  subEnv.gain.setValueAtTime(safeGain * 0.62, startTime + duration);
  subEnv.gain.linearRampToValueAtTime(0.0001, endTime);

  sub.connect(subEnv);
  subEnv.connect(dest);
  sub.start(startTime);
  sub.stop(endTime + 0.02);
}

/**
 * BRIGHT ORGANIC WOODEN MARIMBA / KALIMBA PLUCK (KOROTU Liquid DnB signature):
 * Warm resonant rosewood fundamental + characteristic 4x marimba mallet harmonic + subtle wood click.
 */
function playWoodMarimbaPluck(
  ctx: AudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const endTime = startTime + duration + 0.18;
  const safeGain = Math.max(0.001, gain);
  const panner = createStereoPanner(ctx, pan);
  panner.connect(dest);

  // Fundamental rosewood bar sine
  const barOsc = ctx.createOscillator();
  barOsc.type = 'sine';
  barOsc.frequency.setValueAtTime(freq, startTime);

  // Marimba characteristic 4th harmonic (2 octaves up) decaying quickly like a yarn mallet strike
  const woodOver = ctx.createOscillator();
  woodOver.type = 'sine';
  woodOver.frequency.setValueAtTime(freq * 4.0, startTime);

  // Kalimba metallic/woody tine attack (2.756x inharmonic tine partial, super short!)
  const tineOsc = ctx.createOscillator();
  tineOsc.type = 'triangle';
  tineOsc.frequency.setValueAtTime(freq * 2.756, startTime);

  const barEnv = ctx.createGain();
  barEnv.gain.setValueAtTime(0.0001, startTime);
  barEnv.gain.linearRampToValueAtTime(safeGain, startTime + 0.003);
  barEnv.gain.exponentialRampToValueAtTime(0.0001, endTime);

  const overEnv = ctx.createGain();
  overEnv.gain.setValueAtTime(0.0001, startTime);
  overEnv.gain.linearRampToValueAtTime(safeGain * 0.28, startTime + 0.002);
  overEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.065);

  const tineEnv = ctx.createGain();
  tineEnv.gain.setValueAtTime(0.0001, startTime);
  tineEnv.gain.linearRampToValueAtTime(safeGain * 0.18, startTime + 0.0015);
  tineEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.026);

  barOsc.connect(barEnv);
  woodOver.connect(overEnv);
  tineOsc.connect(tineEnv);
  barEnv.connect(panner);
  overEnv.connect(panner);
  tineEnv.connect(panner);

  barOsc.start(startTime);
  woodOver.start(startTime);
  tineOsc.start(startTime);
  barOsc.stop(endTime + 0.02);
  woodOver.stop(startTime + 0.08);
  tineOsc.stop(startTime + 0.04);
}

/**
 * AIRY FLUTE-SINE PACIFIC NORTHWEST MELODY (KOROTU Liquid DnB signature):
 * Smooth sine with gentle 5.4Hz vibrato + delicate breathy pink-noise embouchure chiff.
 */
function playAiryFluteSine(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const endTime = startTime + duration + 0.16;
  const safeGain = Math.max(0.001, gain);
  const panner = createStereoPanner(ctx, pan);
  panner.connect(dest);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  // Subtle expressive flute vibrato
  const vib = ctx.createOscillator();
  vib.type = 'sine';
  vib.frequency.setValueAtTime(5.4, startTime);
  const vibGain = ctx.createGain();
  vibGain.gain.setValueAtTime(0.0001, startTime);
  vibGain.gain.linearRampToValueAtTime(freq * 0.011, startTime + Math.min(0.18, duration * 0.6));
  vib.connect(vibGain);
  vibGain.connect(osc.frequency);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.045);
  env.gain.setValueAtTime(safeGain * 0.85, startTime + duration);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc.connect(env);
  env.connect(panner);
  osc.start(startTime);
  vib.start(startTime);
  osc.stop(endTime + 0.02);
  vib.stop(endTime + 0.02);

  // Gentle breath chiff on attack
  const breath = ctx.createBufferSource();
  breath.buffer = res.pinkNoise;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(clamp(freq * 2.0, 1200, 5200), startTime);
  bp.Q.value = 3.5;

  const bEnv = ctx.createGain();
  bEnv.gain.setValueAtTime(0.0001, startTime);
  bEnv.gain.linearRampToValueAtTime(safeGain * 0.22, startTime + 0.032);
  bEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.14, duration * 0.55));

  breath.connect(bp);
  bp.connect(bEnv);
  bEnv.connect(panner);
  breath.start(startTime, safeNoiseOffset(res.pinkNoise, startTime, 0.18), 0.16);
}

/**
 * CONTINUOUS SHIMMERING LIQUID DNB RIDE + ORGANIC SHAKER SHUFFLE (KOROTU zone)
 */
function playRideShaker(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  gain: number,
  accent: boolean,
  pan = 0
): void {
  const safeGain = Math.max(0.001, gain);
  const decay = accent ? 0.095 : 0.038;
  const panner = createStereoPanner(ctx, pan);
  panner.connect(dest);

  // Organic airy shaker noise
  const src = ctx.createBufferSource();
  src.buffer = res.whiteNoise;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(accent ? 8800 : 7400, startTime);
  bp.Q.value = accent ? 1.8 : 2.5;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

  src.connect(bp);
  bp.connect(env);
  env.connect(panner);
  src.start(startTime, safeNoiseOffset(res.whiteNoise, startTime, decay + 0.04), decay + 0.02);

  // Subtle shimmering metallic ride ping on accented 8th notes
  if (accent) {
    const ping = ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(5320, startTime);
    const pingEnv = ctx.createGain();
    pingEnv.gain.setValueAtTime(0.0001, startTime);
    pingEnv.gain.linearRampToValueAtTime(safeGain * 0.18, startTime + 0.002);
    pingEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.085);
    ping.connect(pingEnv);
    pingEnv.connect(panner);
    ping.start(startTime);
    ping.stop(startTime + 0.1);
  }
}

/**
 * PURE PWM SQUARE-WAVE NES / GENESIS M68K CHIPTUNE ARP & LEAD (UBC zone signature):
 * Uses precomputed band-limited 25% & 12.5% duty cycle PeriodicWaves for unmistakable
 * retro 8-bit/16-bit tracker sound!
 */
function playPwmChiptuneArp(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  options?: {
    thinDuty?: boolean;
    vibrato?: boolean;
    pan?: number;
  }
): void {
  const freq = midiToFreq(midi);
  const endTime = startTime + duration + 0.02;
  const safeGain = Math.max(0.001, gain);

  const osc = ctx.createOscillator();
  osc.setPeriodicWave(options?.thinDuty ? res.pulse12Wave : res.pulse25Wave);
  osc.frequency.setValueAtTime(freq, startTime);

  if (options?.vibrato) {
    const vib = ctx.createOscillator();
    vib.type = 'sine';
    vib.frequency.setValueAtTime(7.5, startTime);
    const vibDepth = ctx.createGain();
    vibDepth.gain.value = freq * 0.014;
    vib.connect(vibDepth);
    vibDepth.connect(osc.frequency);
    vib.start(startTime);
    vib.stop(endTime + 0.015);
  }

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(7200, startTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.002);
  env.gain.setValueAtTime(safeGain * 0.78, startTime + duration * 0.85);
  env.gain.linearRampToValueAtTime(0.0001, endTime);

  const panner = createStereoPanner(ctx, options?.pan ?? 0);
  osc.connect(lpf);
  lpf.connect(env);
  env.connect(panner);
  panner.connect(dest);

  osc.start(startTime);
  osc.stop(endTime + 0.015);
}

/**
 * BOUNCY NES TRIANGLE + PULSE CHIPTUNE BASSLINE (UBC zone signature)
 */
function playChiptuneBass(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number
): void {
  const freq = midiToFreq(midi);
  const endTime = startTime + duration + 0.025;
  const safeGain = Math.max(0.001, gain);

  // Classic NES triangle bass body
  const tri = ctx.createOscillator();
  tri.type = 'triangle';
  tri.frequency.setValueAtTime(freq, startTime);

  // Snappy 25% pulse octave harmonic bite
  const pulse = ctx.createOscillator();
  pulse.setPeriodicWave(res.pulse25Wave);
  pulse.frequency.setValueAtTime(freq, startTime);

  const pulseLpf = ctx.createBiquadFilter();
  pulseLpf.type = 'lowpass';
  pulseLpf.frequency.setValueAtTime(1650, startTime);
  pulseLpf.frequency.exponentialRampToValueAtTime(420, endTime);

  const pulseMix = ctx.createGain();
  pulseMix.gain.value = 0.34;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.003);
  env.gain.setValueAtTime(safeGain * 0.85, startTime + duration);
  env.gain.linearRampToValueAtTime(0.0001, endTime);

  tri.connect(env);
  pulse.connect(pulseLpf);
  pulseLpf.connect(pulseMix);
  pulseMix.connect(env);
  env.connect(dest);

  tri.start(startTime);
  pulse.start(startTime);
  tri.stop(endTime + 0.015);
  pulse.stop(endTime + 0.015);
}

/**
 * GRITTY DUBSTEP WOBBLE GROWL (UBC 8-Bit Rave drop fill signature):
 * Bit-crushed / clipped LFO-wobbling bass growl!
 */
function playDubstepWobbleGrowl(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  wobbleRateHz: number
): void {
  const freq = midiToFreq(midi);
  const endTime = startTime + duration + 0.05;
  const safeGain = Math.max(0.001, gain);

  const osc1 = ctx.createOscillator();
  osc1.type = 'sawtooth';
  osc1.frequency.setValueAtTime(freq, startTime);

  const osc2 = ctx.createOscillator();
  osc2.setPeriodicWave(res.pulse25Wave);
  osc2.frequency.setValueAtTime(freq * 2.0, startTime);
  osc2.detune.setValueAtTime(14, startTime);
  const osc2Mix = ctx.createGain();
  osc2Mix.gain.value = 0.45;

  const bp = ctx.createBiquadFilter();
  bp.type = 'lowpass';
  bp.Q.value = 6.5;
  bp.frequency.setValueAtTime(920, startTime);

  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(wobbleRateHz, startTime);
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 720;
  lfo.connect(lfoGain);
  lfoGain.connect(bp.frequency);

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.acidClipCurve;

  const crush = ctx.createWaveShaper();
  crush.curve = res.bitcrushCurve;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.006);
  env.gain.setValueAtTime(safeGain * 0.9, startTime + duration);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc1.connect(bp);
  osc2.connect(osc2Mix);
  osc2Mix.connect(bp);
  bp.connect(shaper);
  shaper.connect(crush);
  crush.connect(env);
  env.connect(dest);

  osc1.start(startTime);
  osc2.start(startTime);
  lfo.start(startTime);
  osc1.stop(endTime + 0.02);
  osc2.stop(endTime + 0.02);
  lfo.stop(endTime + 0.02);
}

/**
 * BIT-CRUSHED 8-BIT METALLIC NOISE SNARE (UBC zone signature)
 */
function playBitcrushedSnare(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  gain: number
): void {
  const safeGain = Math.max(0.001, gain);
  const dur = 0.135;

  // 8-bit quantized noise burst
  const src = ctx.createBufferSource();
  src.buffer = res.whiteNoise;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(2600, startTime);
  bp.Q.value = 1.4;

  const crush = ctx.createWaveShaper();
  crush.curve = res.bitcrushCurve;

  const nEnv = ctx.createGain();
  nEnv.gain.setValueAtTime(0.0001, startTime);
  nEnv.gain.linearRampToValueAtTime(safeGain * 0.85, startTime + 0.002);
  nEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

  src.connect(bp);
  bp.connect(crush);
  crush.connect(nEnv);
  nEnv.connect(dest);
  src.start(startTime, safeNoiseOffset(res.whiteNoise, startTime, dur + 0.04), dur + 0.02);

  // Retro descending 8-bit triangle pitch pop
  const pop = ctx.createOscillator();
  pop.type = 'triangle';
  pop.frequency.setValueAtTime(420, startTime);
  pop.frequency.exponentialRampToValueAtTime(115, startTime + 0.048);
  const pEnv = ctx.createGain();
  pEnv.gain.setValueAtTime(0.0001, startTime);
  pEnv.gain.linearRampToValueAtTime(safeGain * 0.52, startTime + 0.002);
  pEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.06);
  pop.connect(pEnv);
  pEnv.connect(dest);
  pop.start(startTime);
  pop.stop(startTime + 0.075);
}

/**
 * ARCADE COIN PICKUP & RETRO LASER FX FILLS (UBC zone signature)
 */
function playArcadeFx(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  gain: number,
  kind: 'coin' | 'arcadeLaser'
): void {
  const safeGain = Math.max(0.001, gain);

  if (kind === 'coin') {
    // Classic bright two-note arcade coin chime (B5 -> E6)
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(res.pulse25Wave);
    osc.frequency.setValueAtTime(midiToFreq(83), startTime); // B5
    osc.frequency.setValueAtTime(midiToFreq(88), startTime + 0.068); // E6

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeGain, startTime + 0.003);
    env.gain.setValueAtTime(safeGain * 0.9, startTime + 0.072);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.32);

    const panner = createStereoPanner(ctx, 0.32);
    osc.connect(env);
    env.connect(panner);
    panner.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.34);
    return;
  }

  // Retro 8-bit arcade laser zap (stepped square pitch drop!)
  const osc = ctx.createOscillator();
  osc.setPeriodicWave(res.pulse12Wave);
  osc.frequency.setValueAtTime(2200, startTime);
  osc.frequency.exponentialRampToValueAtTime(180, startTime + 0.22);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.23);

  const panner = createStereoPanner(ctx, -0.3);
  osc.connect(env);
  env.connect(panner);
  panner.connect(dest);
  osc.start(startTime);
  osc.stop(startTime + 0.25);
}

/**
 * ROLLING 16TH-NOTE PLUCKY PROGRESSIVE TRANCE BASS (CONTACT zone signature):
 * Tight deadmau5 / Eric Prydz rolling saw+sub bass pluck!
 */
function playTranceRollingBass(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  accent = 1.0
): void {
  const freq = midiToFreq(midi);
  const endTime = startTime + duration + 0.03;
  const safeGain = Math.max(0.001, gain);

  const saw = ctx.createOscillator();
  saw.type = 'sawtooth';
  saw.frequency.setValueAtTime(freq, startTime);

  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq, startTime);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.Q.value = 2.4;
  lpf.frequency.setValueAtTime(980 + accent * 1050, startTime);
  lpf.frequency.exponentialRampToValueAtTime(180, startTime + Math.min(0.095, duration));

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.softGlueCurve;

  const sawEnv = ctx.createGain();
  sawEnv.gain.setValueAtTime(0.0001, startTime);
  sawEnv.gain.linearRampToValueAtTime(safeGain * 0.72, startTime + 0.003);
  sawEnv.gain.exponentialRampToValueAtTime(0.0001, endTime);

  const subEnv = ctx.createGain();
  subEnv.gain.setValueAtTime(0.0001, startTime);
  subEnv.gain.linearRampToValueAtTime(safeGain * 0.56, startTime + 0.004);
  subEnv.gain.exponentialRampToValueAtTime(0.0001, endTime);

  saw.connect(lpf);
  lpf.connect(shaper);
  shaper.connect(sawEnv);
  sawEnv.connect(dest);

  sub.connect(subEnv);
  subEnv.connect(dest);

  saw.start(startTime);
  sub.start(startTime);
  saw.stop(endTime + 0.015);
  sub.stop(endTime + 0.015);
}

/**
 * WARM RESONANT FILTER-OPENING PROGRESSIVE TRANCE CHORD PLUCK (CONTACT zone signature):
 * Classic deadmau5 / Prydz emotional resonant chord stab whose cutoff blooms open across 4 bars!
 */
function playProgressiveChordPluck(
  ctx: AudioContext,
  dest: AudioNode,
  notes: readonly number[],
  startTime: number,
  duration: number,
  gain: number,
  openness: number // 0..1 slowly opening over the 4-bar phrase!
): void {
  const safeGain = Math.max(0.001, gain);
  const endTime = startTime + duration + 0.16;
  const open = clamp(openness, 0, 1);

  const chordBus = ctx.createGain();
  chordBus.gain.value = 1;

  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.setValueAtTime(175, startTime);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.Q.value = 2.6 + open * 1.4;
  const peakCutoff = 920 + open * 4900;
  const floorCutoff = 260 + open * 680;
  lpf.frequency.setValueAtTime(peakCutoff, startTime);
  lpf.frequency.exponentialRampToValueAtTime(floorCutoff, startTime + Math.min(0.24, duration + 0.08));

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  chordBus.connect(hpf);
  hpf.connect(lpf);
  lpf.connect(env);
  env.connect(dest);

  const perOscGain = 1 / Math.max(1, Math.sqrt(notes.length * 2));
  for (let i = 0; i < notes.length; i += 1) {
    const freq = midiToFreq(notes[i]);
    const pan = notes.length > 1 ? ((i / (notes.length - 1)) * 2 - 1) * 0.65 : 0;
    const panner = createStereoPanner(ctx, pan);
    panner.connect(chordBus);

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, startTime);
    oscB.frequency.setValueAtTime(freq, startTime);
    oscA.detune.setValueAtTime(-9, startTime);
    oscB.detune.setValueAtTime(9, startTime);

    const vGain = ctx.createGain();
    vGain.gain.value = perOscGain;
    oscA.connect(vGain);
    oscB.connect(vGain);
    vGain.connect(panner);

    oscA.start(startTime);
    oscB.start(startTime);
    oscA.stop(endTime + 0.02);
    oscB.stop(endTime + 0.02);
  }
}

type SnareStyle = 'trapClap' | 'hardstyleClap' | 'dnbAcoustic' | 'futureSnare' | 'tranceClap';

/**
 * Multi-genre Snare / Clap Voice (Trap Clap, Hardstyle Military Clap, Acoustic DnB Snare,
 * Bright Future Bass Snare, Silky Trance Clap)
 */
function playTrapClapSnare(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  gain: number,
  style: SnareStyle = 'trapClap',
  pan = 0
): void {
  const safeGain = Math.max(0.001, gain);
  const panner = createStereoPanner(ctx, pan);
  panner.connect(dest);

  const isDnb = style === 'dnbAcoustic';
  const isFuture = style === 'futureSnare';
  const isHardstyle = style === 'hardstyleClap';
  const isClap = style === 'trapClap' || isHardstyle || style === 'tranceClap';

  // 1. Pitched drum body
  const body = ctx.createOscillator();
  body.type = isDnb ? 'sine' : 'triangle';
  const bodyStart = isDnb ? 295 : isFuture ? 265 : 220;
  const bodyEnd = isDnb ? 185 : isFuture ? 148 : 118;
  const bodyDur = isDnb ? 0.075 : 0.11;
  body.frequency.setValueAtTime(bodyStart, startTime);
  body.frequency.exponentialRampToValueAtTime(bodyEnd, startTime + 0.032);

  const bodyEnv = ctx.createGain();
  const bodyLevel = isDnb ? safeGain * 0.78 : isClap ? safeGain * 0.36 : safeGain * 0.64;
  bodyEnv.gain.setValueAtTime(0.0001, startTime);
  bodyEnv.gain.linearRampToValueAtTime(bodyLevel, startTime + 0.002);
  bodyEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + bodyDur);

  body.connect(bodyEnv);
  bodyEnv.connect(panner);
  body.start(startTime);
  body.stop(startTime + bodyDur + 0.02);

  // 2. Micro-flam clap / snare wire bursts
  const flamOffsets = isHardstyle
    ? [0, 0.008, 0.016, 0.024]
    : isClap
      ? [0, 0.01, 0.021]
      : isFuture
        ? [0, 0.008]
        : [0];
  for (let i = 0; i < flamOffsets.length; i += 1) {
    const t0 = startTime + flamOffsets[i];
    const isLast = i === flamOffsets.length - 1;
    const burstDecay = isLast ? (isFuture ? 0.22 : isDnb ? 0.11 : isHardstyle ? 0.14 : 0.155) : 0.02;

    const src = ctx.createBufferSource();
    src.buffer = res.whiteNoise;
    const offset = safeNoiseOffset(res.whiteNoise, startTime + i * 0.19, burstDecay + 0.04);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(isDnb ? 1100 : isHardstyle ? 950 : 720, t0);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isDnb ? 2800 : isFuture ? 2400 : isHardstyle ? 2050 : 1680, t0);
    bp.Q.value = isClap ? 1.35 : 0.9;

    const env = ctx.createGain();
    const burstLevel = isLast ? safeGain * 0.88 : safeGain * 0.56;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(burstLevel, t0 + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + burstDecay);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(env);
    env.connect(panner);
    src.start(t0, offset, burstDecay + 0.03);
  }

  // 3. Crisp top-end sizzle crack
  const crackSrc = ctx.createBufferSource();
  crackSrc.buffer = res.whiteNoise;
  const crackHp = ctx.createBiquadFilter();
  crackHp.type = 'highpass';
  crackHp.frequency.setValueAtTime(4400, startTime);

  const crackEnv = ctx.createGain();
  const crackDecay = isFuture ? 0.16 : isDnb ? 0.07 : 0.08;
  crackEnv.gain.setValueAtTime(0.0001, startTime);
  crackEnv.gain.linearRampToValueAtTime(safeGain * 0.34, startTime + 0.0015);
  crackEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + crackDecay);

  crackSrc.connect(crackHp);
  crackHp.connect(crackEnv);
  crackEnv.connect(panner);
  crackSrc.start(startTime, safeNoiseOffset(res.whiteNoise, startTime + 0.7, crackDecay + 0.04), crackDecay + 0.02);
}

/**
 * Crisp Metallic Hi-Hat (closed or open)
 */
function playHiHat(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  gain: number,
  options?: {
    open?: boolean;
    freq?: number;
    decay?: number;
    pan?: number;
  }
): void {
  const isOpen = options?.open ?? false;
  const freq = options?.freq ?? (isOpen ? 8400 : 9400);
  const decay = options?.decay ?? (isOpen ? 0.19 : 0.032);
  const pan = options?.pan ?? 0;
  const safeGain = Math.max(0.001, gain);

  const src = ctx.createBufferSource();
  src.buffer = res.whiteNoise;
  const offset = safeNoiseOffset(res.whiteNoise, startTime, decay + 0.04);

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(Math.max(4200, freq * 0.72), startTime);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(freq, startTime);
  bp.Q.value = isOpen ? 1.4 : 2.2;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.0015);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

  const panner = createStereoPanner(ctx, pan);

  src.connect(hp);
  hp.connect(bp);
  bp.connect(env);
  env.connect(panner);
  panner.connect(dest);
  src.start(startTime, offset, decay + 0.025);
}

/**
 * Rapid 32nd-note / Triplet Trap Hi-Hat Roll Fill with velocity & pitch sweep
 */
function playTrapHatRoll(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  totalDuration: number,
  hits: number,
  gain: number,
  pitchSweepHz = -1600
): void {
  const subStep = totalDuration / Math.max(1, hits);
  for (let i = 0; i < hits; i += 1) {
    const progress = hits > 1 ? i / (hits - 1) : 0;
    const t = startTime + i * subStep;
    const vel = gain * (0.62 + 0.42 * progress);
    const freq = clamp(9800 + pitchSweepHz * progress, 5400, 12500);
    const pan = (progress * 2 - 1) * 0.42;
    playHiHat(ctx, dest, res, t, vel, {
      freq,
      decay: Math.min(0.026, subStep * 0.85),
      pan,
    });
  }
}

interface SupersawOptions {
  gain: number;
  beatDur: number;
  sidechainDepth?: number;
  cutoffStart?: number;
  cutoffPeak?: number;
  q?: number;
  detuneSpread?: number;
  voices?: number;
  attack?: number;
  release?: number;
  panSpread?: number;
}

/**
 * Sidechain-Pumped Lush Supersaw Atmosphere Pad (used cleanly in Liquid DnB & Progressive Trance)
 */
function playSupersawChord(
  ctx: AudioContext,
  dest: AudioNode,
  notes: readonly number[],
  startTime: number,
  duration: number,
  opts: SupersawOptions
): void {
  const voiceCount = clamp(Math.round(opts.voices ?? 3), 3, 5);
  const detuneSpread = opts.detuneSpread ?? 18;
  const attack = opts.attack ?? 0.025;
  const release = opts.release ?? 0.22;
  const endTime = startTime + duration + release;
  const panSpread = opts.panSpread ?? 0.72;
  const sidechainDepth = clamp(opts.sidechainDepth ?? 0.65, 0, 0.92);

  const chordBus = ctx.createGain();
  chordBus.gain.value = 1;

  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.setValueAtTime(175, startTime);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.Q.value = opts.q ?? 1.2;
  const cutStart = Math.max(220, opts.cutoffStart ?? 900);
  const cutPeak = Math.max(400, opts.cutoffPeak ?? 4200);
  lpf.frequency.setValueAtTime(cutStart, startTime);
  lpf.frequency.exponentialRampToValueAtTime(cutPeak, startTime + Math.min(duration * 0.5, attack + 0.14));
  lpf.frequency.exponentialRampToValueAtTime(Math.max(280, cutPeak * 0.6), endTime);

  const ampEnv = ctx.createGain();
  const safeGain = Math.max(0.001, opts.gain);
  ampEnv.gain.setValueAtTime(0.0001, startTime);
  ampEnv.gain.linearRampToValueAtTime(safeGain, startTime + attack);
  ampEnv.gain.setValueAtTime(safeGain * 0.92, startTime + duration);
  ampEnv.gain.linearRampToValueAtTime(0.0001, endTime);

  const pumpGain = ctx.createGain();
  pumpGain.gain.setValueAtTime(1.0, startTime);
  if (sidechainDepth > 0.02 && opts.beatDur > 0.08) {
    const duckFloor = Math.max(0.08, 1 - sidechainDepth);
    const recoverTime = opts.beatDur * 0.56;
    for (let t = startTime; t < startTime + duration - 0.01; t += opts.beatDur) {
      pumpGain.gain.setValueAtTime(duckFloor, t);
      pumpGain.gain.linearRampToValueAtTime(1.0, Math.min(endTime, t + recoverTime));
    }
  }

  chordBus.connect(hpf);
  hpf.connect(lpf);
  lpf.connect(ampEnv);
  ampEnv.connect(pumpGain);
  pumpGain.connect(dest);

  const perOscGain = 1 / Math.max(1, Math.sqrt(notes.length * voiceCount));

  for (let n = 0; n < notes.length; n += 1) {
    const freq = midiToFreq(notes[n]);
    for (let v = 0; v < voiceCount; v += 1) {
      const ratio = voiceCount > 1 ? (v / (voiceCount - 1)) * 2 - 1 : 0;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(ratio * detuneSpread + ((n % 2) * 2 - 1) * 2.5, startTime);

      const vGain = ctx.createGain();
      vGain.gain.value = perOscGain;
      const panner = createStereoPanner(ctx, ratio * panSpread);

      osc.connect(vGain);
      vGain.connect(panner);
      panner.connect(chordBus);

      osc.start(startTime);
      osc.stop(endTime + 0.02);
    }
  }
}

/**
 * Dark Phonk Minor Stab & Soaring Trance Shimmer Pluck
 */
function playAccentSynth(
  ctx: AudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  style: 'darkStab' | 'tranceLead',
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const safeGain = Math.max(0.001, gain);
  const panner = createStereoPanner(ctx, pan);
  panner.connect(dest);

  const endTime = startTime + duration + (style === 'darkStab' ? 0.24 : 0.18);
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = 'sawtooth';
  osc2.type = style === 'tranceLead' ? 'triangle' : 'sawtooth';
  osc1.frequency.setValueAtTime(freq, startTime);
  osc2.frequency.setValueAtTime(style === 'tranceLead' ? freq * 2 : freq, startTime);
  osc1.detune.setValueAtTime(-11, startTime);
  osc2.detune.setValueAtTime(11, startTime);

  const osc2Mix = ctx.createGain();
  osc2Mix.gain.value = style === 'tranceLead' ? 0.28 : 1.0;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = style === 'tranceLead' ? 2.2 : 2.0;
  filter.frequency.setValueAtTime(style === 'tranceLead' ? 5400 : 1550, startTime);
  filter.frequency.exponentialRampToValueAtTime(style === 'tranceLead' ? 920 : 380, endTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + (style === 'darkStab' ? 0.016 : 0.005));
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc1.connect(filter);
  osc2.connect(osc2Mix);
  osc2Mix.connect(filter);
  filter.connect(env);
  env.connect(panner);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(endTime + 0.02);
  osc2.stop(endTime + 0.02);
}

/**
 * Supersonic Laser / Target-Lock Ping / EDM Riser / Downbeat Crash FX
 */
function playFxEvent(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  duration: number,
  gain: number,
  kind: 'riser' | 'laser' | 'crash' | 'targetLock'
): void {
  const safeGain = Math.max(0.001, gain);

  if (kind === 'targetLock') {
    // Tactical twin-beep radar target-lock fill (VIETTEL Hardstyle signature)
    const freqs = [1568, 2093];
    for (let i = 0; i < freqs.length; i += 1) {
      const t0 = startTime + i * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freqs[i], t0);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freqs[i], t0);
      bp.Q.value = 3.0;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(safeGain, t0 + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
      osc.connect(bp);
      bp.connect(env);
      env.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.07);
    }
    return;
  }

  if (kind === 'laser') {
    const endTime = startTime + duration;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2600, startTime);
    osc.frequency.exponentialRampToValueAtTime(110, endTime);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3.4;
    bp.frequency.setValueAtTime(2400, startTime);
    bp.frequency.exponentialRampToValueAtTime(260, endTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeGain, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(bp);
    bp.connect(env);
    env.connect(dest);
    osc.start(startTime);
    osc.stop(endTime + 0.02);
    return;
  }

  if (kind === 'crash') {
    const src = ctx.createBufferSource();
    src.buffer = res.whiteNoise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(5200, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeGain, startTime + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(hp);
    hp.connect(env);
    env.connect(dest);
    src.start(startTime, safeNoiseOffset(res.whiteNoise, startTime, duration + 0.05), duration + 0.04);
    return;
  }

  // 'riser' — upward white-noise sweep + rising synth tension pitch
  const endTime = startTime + duration;
  const src = ctx.createBufferSource();
  src.buffer = res.whiteNoise;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 2.6;
  bp.frequency.setValueAtTime(420, startTime);
  bp.frequency.exponentialRampToValueAtTime(7600, endTime);

  const noiseEnv = ctx.createGain();
  noiseEnv.gain.setValueAtTime(0.0001, startTime);
  noiseEnv.gain.exponentialRampToValueAtTime(safeGain, Math.max(startTime + 0.02, endTime - 0.012));
  noiseEnv.gain.linearRampToValueAtTime(0.0001, endTime + 0.01);

  src.connect(bp);
  bp.connect(noiseEnv);
  noiseEnv.connect(dest);
  src.start(startTime, safeNoiseOffset(res.whiteNoise, startTime, duration + 0.05), duration + 0.04);

  const pitchOsc = ctx.createOscillator();
  pitchOsc.type = 'sawtooth';
  pitchOsc.frequency.setValueAtTime(220, startTime);
  pitchOsc.frequency.exponentialRampToValueAtTime(880, endTime);

  const pLpf = ctx.createBiquadFilter();
  pLpf.type = 'lowpass';
  pLpf.frequency.setValueAtTime(1800, startTime);

  const pEnv = ctx.createGain();
  pEnv.gain.setValueAtTime(0.0001, startTime);
  pEnv.gain.exponentialRampToValueAtTime(safeGain * 0.42, Math.max(startTime + 0.02, endTime - 0.012));
  pEnv.gain.linearRampToValueAtTime(0.0001, endTime + 0.01);

  pitchOsc.connect(pLpf);
  pLpf.connect(pEnv);
  pEnv.connect(dest);
  pitchOsc.start(startTime);
  pitchOsc.stop(endTime + 0.02);
}

/* ============================================================================
   7 RADICALLY DISTINCT SUBGENRE COMPOSITIONS (64-STEP LOOPS + A/B PHRASING)
   ============================================================================ */

function scheduleZoneStep(
  zone: ZoneId,
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  totalStep: number,
  time: number,
  stepDur: number
): void {
  const step = totalStep % 64;
  const bar = Math.floor(step / 16); // 0..3
  const stepInBar = step % 16; // 0..15
  const cycle = Math.floor(totalStep / 64) % 2; // A/B 8-bar variation
  const beatDur = stepDur * 4;

  switch (zone) {
    /* ------------------------------------------------------------------------
       1. HERO — "Silicon Phonk" (Dark Drift Phonk, 130 BPM, F Minor)
       Pure dark Drift Phonk: iconic distorted TR-808 cowbell Memphis riff,
       booming saturated 808 sub bass glides, HALF-TIME trap clap/snare on
       beat 3 (step 8), rapid 32nd-note trap hi-hat rolls.
       ------------------------------------------------------------------------ */
    case 'hero': {
      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.7, 0.15, 'crash');
      }

      // Moody dark F-minor brass/synth stab underneath bar downbeats
      if (stepInBar === 0) {
        const darkChords: readonly (readonly number[])[] = [
          [48, 53, 56, 60], // Fm
          [49, 53, 56, 61], // Dbmaj7
          [46, 53, 58, 61], // Bbm
          [48, 52, 55, 61], // C7b9
        ];
        const chord = darkChords[bar];
        for (let i = 0; i < chord.length; i += 1) {
          playAccentSynth(
            ctx,
            dest,
            chord[i],
            time,
            stepDur * 7.2,
            0.052,
            'darkStab',
            ((i / (chord.length - 1)) * 2 - 1) * 0.5
          );
        }
      }

      // Iconic TR-808 Distorted Cowbell Melody (swaggering Memphis drift riff!)
      const cowbellBarsA: readonly Record<number, number>[] = [
        { 0: 77, 3: 80, 6: 79, 8: 77, 10: 72, 12: 77, 14: 80 }, // F5 Ab5 G5 F5 C5 F5 Ab5
        { 0: 85, 2: 84, 4: 80, 6: 79, 8: 77, 11: 75, 14: 77 }, // Db6 C6 Ab5 G5 F5 Eb5 F5
        { 0: 82, 3: 80, 6: 77, 8: 73, 10: 77, 12: 80, 14: 82 }, // Bb5 Ab5 F5 Db5 F5 Ab5 Bb5
        { 0: 84, 3: 82, 6: 80, 8: 79, 10: 76, 12: 79, 14: 84 }, // C6 Bb5 Ab5 G5 E5 G5 C6
      ];
      const cowbellBarsB: readonly Record<number, number>[] = [
        { 0: 77, 2: 77, 3: 80, 6: 82, 8: 84, 10: 80, 12: 79, 14: 77 },
        { 0: 85, 3: 84, 6: 80, 8: 77, 10: 80, 12: 84, 14: 85 },
        { 0: 82, 2: 82, 4: 80, 6: 77, 8: 75, 10: 77, 12: 80, 14: 82 },
        { 0: 84, 2: 84, 4: 82, 6: 80, 8: 79, 10: 76, 12: 79, 13: 80, 14: 82, 15: 84 },
      ];
      const cowNote = (cycle === 0 ? cowbellBarsA : cowbellBarsB)[bar][stepInBar];
      if (cowNote !== undefined) {
        const isAccent = stepInBar === 0 || stepInBar === 8;
        playPhonkCowbell(ctx, dest, res, cowNote, time, stepDur * (isAccent ? 1.85 : 1.4), isAccent ? 0.35 : 0.28, {
          pan: stepInBar % 4 === 0 ? -0.15 : 0.15,
          drive: 1.6,
          q: 2.65,
        });
      }

      // Booming Saturated 808 Sub Bass with Iconic Memphis Octave Glides
      const bassNotes: Record<number, { midi: number; dur: number; glideFrom?: number }> =
        bar === 0
          ? {
              0: { midi: 29, dur: 5.5 }, // F1 booming sub
              6: { midi: 29, dur: 3.5 },
              10: { midi: 41, dur: 2.6, glideFrom: 29 }, // F1 -> F2 slide!
              14: { midi: 32, dur: 1.8 }, // Ab1
            }
          : bar === 1
            ? {
                0: { midi: 37, dur: 5.5 }, // Db2
                6: { midi: 37, dur: 3.5 },
                10: { midi: 36, dur: 3.5 }, // C2
                14: { midi: 39, dur: 1.8, glideFrom: 36 }, // slide up to Eb2
              }
            : bar === 2
              ? {
                  0: { midi: 34, dur: 5.5 }, // Bb1
                  6: { midi: 34, dur: 3.5 },
                  10: { midi: 46, dur: 2.3, glideFrom: 34 }, // Bb1 -> Bb2 slide!
                  14: { midi: 34, dur: 1.8 },
                }
              : {
                  0: { midi: 36, dur: 5.5 }, // C2
                  6: { midi: 36, dur: 3.2 },
                  10: { midi: 31, dur: 2.5 }, // G1
                  13: { midi: 48, dur: 2.6, glideFrom: 36 }, // dramatic bar-4 C2->C3 slide!
                };
      const bEv = bassNotes[stepInBar];
      if (bEv) {
        play808Bass(ctx, dest, res, bEv.midi, time, stepDur * bEv.dur, {
          gain: 0.43,
          drive: 2.35,
          cutoff: 540,
          glideFromMidi: bEv.glideFrom,
          glideTime: stepDur * 0.85,
          cleanSubMix: 0.48,
        });
      }

      // Half-Time Drift Phonk Kick
      const isKick =
        stepInBar === 0 ||
        stepInBar === 6 ||
        stepInBar === 10 ||
        (bar === 2 && stepInBar === 3) ||
        (bar === 3 && (stepInBar === 13 || stepInBar === 14));
      if (isKick) {
        playPunchyKick(ctx, dest, res, time, 0.56, {
          pitchStart: 170,
          pitchEnd: 46,
          decay: 0.22,
          clickGain: 0.3,
          drive: 1.35,
        });
      }

      // HALF-TIME Trap Clap / Snare slamming HUGE on Beat 3 (Step 8!) + Bar 4 bounce fill
      if (stepInBar === 8) {
        playTrapClapSnare(ctx, dest, res, time, 0.42, 'trapClap');
      } else if (bar === 3 && (stepInBar === 14 || stepInBar === 15)) {
        playTrapClapSnare(ctx, dest, res, time, stepInBar === 14 ? 0.22 : 0.28, 'trapClap', stepInBar === 14 ? -0.18 : 0.18);
      }

      // Rapid 32nd-Note Trap Hi-Hat Rolls & Crisp 16th Hats
      if (stepInBar === 7 && (bar === 0 || bar === 2)) {
        playTrapHatRoll(ctx, dest, res, time, stepDur * 1.0, 4, 0.15, -1600);
      } else if (stepInBar === 14 && (bar === 1 || bar === 3)) {
        playTrapHatRoll(ctx, dest, res, time, stepDur * 2.0, bar === 3 ? 6 : 4, 0.16, -2400);
      } else if (!(bar === 3 && stepInBar === 15)) {
        const isOffbeat = stepInBar % 4 === 2;
        playHiHat(ctx, dest, res, time, isOffbeat ? 0.13 : stepInBar % 2 === 0 ? 0.095 : 0.065, {
          open: stepInBar === 12 && bar === 0,
          freq: isOffbeat ? 9600 : 8800,
          pan: (stepInBar % 2 === 0 ? -1 : 1) * 0.18,
        });
      }
      break;
    }

    /* ------------------------------------------------------------------------
       2. VIETTEL — "Mach-4 Anthem" (Hardstyle Hip-Hop, 150 BPM, E Minor)
       Keeps the exact pounding 150 BPM Viettel Hardstyle kick, reverse-bass,
       military claps, and tactical FX — now paired with a silky, emotional
       E Minor cinematic Hip-Hop bell-keys hook (Em -> Cmaj7 -> G/D -> Am/B7),
       warm strings/brass chord bed, and crisp trap hi-hat bounce!
       ------------------------------------------------------------------------ */
    case 'viettel': {
      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.72, 0.2, 'crash');
      }

      // Pounding 150 BPM Four-on-the-Floor Hardstyle Distorted Crunch-Kick + Reverse-Bass
      // Tuned to the emotional E Minor hip-hop progression: Em -> Cmaj7 -> G / D -> Am / B7
      const tailNotesByBar: readonly (readonly number[])[] = [
        [40, 40, 40, 40], // E2 (Em)
        [36, 36, 36, 36], // C2 (Cmaj7)
        [43, 43, 38, 38], // G2 -> D2 (G -> D)
        [33, 33, 35, 35], // A1 -> B1 (Am -> B7 turnaround!)
      ];
      if (stepInBar % 4 === 0) {
        const beatIdx = stepInBar / 4;
        const tailMidi = tailNotesByBar[bar][beatIdx];
        const isFinalRollBeat = bar === 3 && stepInBar === 12;
        playHardstyleKick(ctx, dest, res, tailMidi, time, beatDur, 0.52, !isFinalRollBeat);
      } else if (bar === 3 && (stepInBar === 14 || stepInBar === 15)) {
        // Hardstyle kick-roll slam into bar 1 drop!
        playHardstyleKick(ctx, dest, res, 40, time, stepDur * 1.4, 0.44, false);
      }

      // Warm Cinematic Hip-Hop Chord Pad Cushion (velvety harmony underneath the hook)
      if (stepInBar === 0) {
        const chordPads: readonly (readonly number[])[] = [
          [52, 55, 59, 66], // Em9  (E3, G3, B3, F#4)
          [48, 52, 55, 59], // Cmaj7 (C3, E3, G3, B3)
          [55, 59, 62, 66], // Gmaj7 (G3, B3, D4, F#4)
          [57, 60, 64, 67], // Am7   (A3, C4, E4, G4)
        ];
        playViettelHipHopChordPad(
          ctx,
          dest,
          chordPads[bar],
          time,
          bar >= 2 ? stepDur * 7.6 : stepDur * 15.2,
          0.16
        );
      } else if (stepInBar === 8 && bar === 2) {
        // Dadd9 chord change on second half of bar 2
        playViettelHipHopChordPad(ctx, dest, [50, 54, 57, 64], time, stepDur * 7.6, 0.16);
      } else if (stepInBar === 8 && bar === 3) {
        // B7sus4 -> B7 turnaround lift into Em!
        playViettelHipHopChordPad(ctx, dest, [47, 54, 57, 63], time, stepDur * 7.4, 0.17);
      }

      // Catchy, Soulful E Minor Hip-Hop Bell-Keys Melody (syncopated trap bounce + call-and-response!)
      const leadBarsA: readonly Record<
        number,
        { midi: number; dur: number; glideFrom?: number; bright?: boolean; pan?: number }
      >[] = [
        // Bar 0 (Em): iconic descending-then-bouncing hip-hop hook
        {
          0: { midi: 83, dur: 2.8, bright: true, pan: -0.14 }, // B5
          3: { midi: 79, dur: 2.6, pan: 0.12 }, // G5
          6: { midi: 78, dur: 1.9, pan: -0.08 }, // F#5
          8: { midi: 79, dur: 2.0, glideFrom: 78, bright: true, pan: 0.14 }, // G5 bounce
          10: { midi: 83, dur: 2.2, bright: true, pan: -0.12 }, // B5 echo
          12: { midi: 81, dur: 1.9, pan: 0.08 }, // A5
          14: { midi: 79, dur: 1.8, pan: -0.1 }, // G5
        },
        // Bar 1 (Cmaj7): emotional lift & dreamy major-7th pocket
        {
          0: { midi: 76, dur: 2.9, bright: true, pan: 0.1 }, // E5
          3: { midi: 79, dur: 2.6, pan: -0.12 }, // G5
          6: { midi: 83, dur: 2.4, glideFrom: 79, bright: true, pan: 0.16 }, // B5 (maj7 glow!)
          9: { midi: 81, dur: 2.4, pan: -0.1 }, // A5
          12: { midi: 79, dur: 2.1, pan: 0.12 }, // G5
          14: { midi: 76, dur: 1.9, pan: -0.08 }, // E5
        },
        // Bar 2 (G -> D): soaring hip-hop climax hook
        {
          0: { midi: 86, dur: 2.9, glideFrom: 83, bright: true, pan: -0.15 }, // D6 soar!
          3: { midi: 83, dur: 2.6, pan: 0.15 }, // B5
          6: { midi: 79, dur: 2.0, pan: -0.1 }, // G5
          8: { midi: 81, dur: 2.2, bright: true, pan: 0.12 }, // A5 (over D)
          10: { midi: 83, dur: 2.1, pan: -0.14 }, // B5
          12: { midi: 81, dur: 2.0, pan: 0.1 }, // A5
          14: { midi: 78, dur: 2.0, bright: true, pan: -0.08 }, // F#5
        },
        // Bar 3 (Am -> B7): smooth turnaround back into Bar 0
        {
          0: { midi: 79, dur: 2.8, bright: true, pan: 0.12 }, // G5
          3: { midi: 76, dur: 2.6, pan: -0.12 }, // E5
          6: { midi: 78, dur: 2.0, pan: 0.08 }, // F#5
          8: { midi: 83, dur: 2.4, glideFrom: 81, bright: true, pan: -0.14 }, // B5
          11: { midi: 81, dur: 1.8, pan: 0.12 }, // A5
          13: { midi: 79, dur: 1.6, pan: -0.08 }, // G5
          14: { midi: 78, dur: 1.8, bright: true, pan: 0.14 }, // F#5 -> resolves to B5/E5!
        },
      ];
      const leadBarsB: readonly Record<
        number,
        { midi: number; dur: number; glideFrom?: number; bright?: boolean; pan?: number }
      >[] = [
        // Bar 4 (Em): octave sparkle variation of the hook
        {
          0: { midi: 88, dur: 2.6, glideFrom: 83, bright: true, pan: 0.16 }, // E6 shimmer!
          3: { midi: 86, dur: 2.4, pan: -0.14 }, // D6
          6: { midi: 83, dur: 2.0, pan: 0.1 }, // B5
          8: { midi: 79, dur: 2.2, bright: true, pan: -0.12 }, // G5
          10: { midi: 83, dur: 2.1, pan: 0.14 }, // B5
          12: { midi: 81, dur: 1.9, pan: -0.1 }, // A5
          14: { midi: 79, dur: 1.8, pan: 0.1 }, // G5
        },
        // Bar 5 (Cmaj7): warm syncopated bounce
        {
          0: { midi: 76, dur: 2.4, bright: true, pan: -0.12 }, // E5
          2: { midi: 79, dur: 1.6, pan: 0.12 }, // G5 grace
          4: { midi: 83, dur: 2.8, bright: true, pan: -0.15 }, // B5
          8: { midi: 86, dur: 2.6, glideFrom: 83, bright: true, pan: 0.15 }, // D6 lift
          11: { midi: 83, dur: 2.2, pan: -0.1 }, // B5
          14: { midi: 79, dur: 1.9, pan: 0.12 }, // G5
        },
        // Bar 6 (G -> D): soaring melody answer
        {
          0: { midi: 86, dur: 2.6, bright: true, pan: -0.16 }, // D6
          3: { midi: 88, dur: 2.4, glideFrom: 86, bright: true, pan: 0.16 }, // E6 peak!
          6: { midi: 86, dur: 2.0, pan: -0.1 }, // D6
          8: { midi: 83, dur: 2.2, pan: 0.12 }, // B5
          10: { midi: 81, dur: 2.0, pan: -0.12 }, // A5
          12: { midi: 79, dur: 1.9, pan: 0.1 }, // G5
          14: { midi: 78, dur: 2.0, bright: true, pan: -0.08 }, // F#5
        },
        // Bar 7 (Am -> B7): hip-hop cascade leading back into Bar 0 drop
        {
          0: { midi: 81, dur: 2.4, bright: true, pan: 0.14 }, // A5
          3: { midi: 79, dur: 2.2, pan: -0.14 }, // G5
          6: { midi: 76, dur: 2.0, pan: 0.1 }, // E5
          8: { midi: 78, dur: 2.2, bright: true, pan: -0.12 }, // F#5
          10: { midi: 79, dur: 1.9, pan: 0.12 }, // G5
          12: { midi: 81, dur: 1.9, pan: -0.1 }, // A5
          14: { midi: 83, dur: 2.0, glideFrom: 81, bright: true, pan: 0.14 }, // B5 resolve!
        },
      ];
      const leadEv = (cycle === 0 ? leadBarsA : leadBarsB)[bar][stepInBar];
      if (leadEv) {
        playViettelHipHopLead(ctx, dest, leadEv.midi, time, stepDur * leadEv.dur, 0.34, {
          glideFromMidi: leadEv.glideFrom,
          bright: leadEv.bright,
          pan: leadEv.pan,
        });
      }

      // Crisp Military Offbeat Claps & Tactical Snare Roll on Bar 4
      if (stepInBar === 4 || stepInBar === 12) {
        playTrapClapSnare(ctx, dest, res, time, 0.36, 'hardstyleClap');
      }
      if (bar === 3 && (stepInBar === 10 || stepInBar === 13 || stepInBar === 14 || stepInBar === 15)) {
        playTrapClapSnare(ctx, dest, res, time, 0.24 + (stepInBar - 10) * 0.03, 'hardstyleClap');
      }

      // 150 BPM Offbeat Slicing Hats + Crisp Hip-Hop Trap Hat Rolls
      if (bar === 1 && stepInBar === 14) {
        playTrapHatRoll(ctx, dest, res, time, stepDur * 2, 4, 0.13);
      } else if (bar === 3 && stepInBar === 12) {
        playTrapHatRoll(ctx, dest, res, time, stepDur * 2, 4, 0.14);
      } else if (stepInBar % 4 === 2) {
        playHiHat(ctx, dest, res, time, 0.15, {
          open: true,
          freq: 9200,
          decay: 0.12,
          pan: stepInBar === 6 ? -0.26 : 0.26,
        });
      } else if (stepInBar % 2 === 0) {
        playHiHat(ctx, dest, res, time, 0.075, { freq: 10400, decay: 0.024, pan: -0.18 });
      } else if (stepInBar === 7 || stepInBar === 15) {
        playHiHat(ctx, dest, res, time, 0.06, { freq: 11200, decay: 0.02, pan: 0.2 });
      }

      // Tactical Laser & Target-Lock Synth Fills!
      if (bar === 1 && stepInBar === 14) {
        playFxEvent(ctx, dest, res, time, stepDur * 2.0, 0.14, 'targetLock');
      }
      if (bar === 3 && stepInBar === 8) {
        playFxEvent(ctx, dest, res, time, stepDur * 7.6, 0.19, 'riser');
      }
      if (bar === 3 && stepInBar === 12) {
        playFxEvent(ctx, dest, res, time, stepDur * 3.5, 0.2, 'laser');
      }
      break;
    }

    /* ------------------------------------------------------------------------
       3. RENESAS — "R-Car Midtempo" (Cyberpunk Electro, 102 BPM, C Minor)
       HUGE contrast from 150 BPM Hardstyle! Heavy stomping 102 BPM Rezz /
       Gesaffelstein Cyberpunk Midtempo: massive growling FM/bandpass wobble
       bass stabs on off-beats, thunderous industrial stomp kick + metallic
       clang snare, menacing robotic 16th-note modular arp, snarling acid sweeps!
       ------------------------------------------------------------------------ */
    case 'renesas': {
      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.9, 0.18, 'crash');
      }

      const bassRoots = [36, 32, 29, 31]; // C2, Ab1, F1, G1 (dark menacing C Minor)
      const root = bassRoots[bar];
      const wobbleRate = (102 / 60) * 3; // 5.1Hz triplet midtempo throat wobble

      // Massive Growling FM/Bandpass Wobble Bass Stabs on Off-Beats & Heavy Stabs!
      if (stepInBar === 0) {
        playMidtempoWobbleBass(ctx, dest, res, root, time, stepDur * 1.65, 0.34, { growl: 0.85 });
      } else if (stepInBar === 2 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14) {
        const stabNote =
          bar === 3 && stepInBar === 14
            ? 37 // Db2 menacing Phrygian pull back to C2!
            : stepInBar === 6
              ? root + 3 // minor 3rd growl stab
              : stepInBar === 14
                ? root + 7 // fifth stab
                : root;
        const useWobble = stepInBar === 10 || (bar === 2 && stepInBar === 6);
        playMidtempoWobbleBass(ctx, dest, res, stabNote, time, stepDur * (useWobble ? 2.2 : 1.75), 0.42, {
          wobbleRateHz: useWobble ? wobbleRate : 0,
          growl: stepInBar === 10 ? 1.35 : 1.05,
          pan: stepInBar % 4 === 2 ? (stepInBar === 2 || stepInBar === 10 ? -0.16 : 0.16) : 0,
        });
      }

      // Snarling Acid Filter Sweeps on Bars 1 & 3
      if ((bar === 1 || bar === 3) && (stepInBar === 3 || stepInBar === 7 || stepInBar === 11 || stepInBar === 15)) {
        const acidNotes = bar === 1 ? [44, 48, 43, 46] : [43, 48, 49, 43];
        const idx = Math.floor(stepInBar / 4);
        playAcid303Bass(ctx, dest, res, acidNotes[idx], time, stepDur * 1.1, 0.25, {
          accent: stepInBar === 11 || stepInBar === 15,
          glideFromMidi: idx > 0 ? acidNotes[idx - 1] : undefined,
          wave: 'sawtooth',
        });
      }

      // Menacing Robotic 16th-Note Modular Arpeggio (C Minor industrial machine pulse)
      const arpPatterns: readonly (readonly number[])[] = [
        [60, 63, 67, 60, 68, 67, 63, 62], // C4 Eb4 G4 C4 Ab4 G4 Eb4 D4
        [56, 60, 63, 67, 63, 60, 58, 60], // Ab3 C4 Eb4 G4 ...
        [53, 60, 65, 68, 67, 65, 63, 60], // F3 C4 F4 Ab4 G4 F4 Eb4 C4
        [55, 62, 67, 68, 67, 63, 61, 60], // G3 D4 G4 Ab4 G4 Eb4 Db4 C4
      ];
      const arpArr = arpPatterns[bar];
      const arpNote = arpArr[(stepInBar + (cycle === 1 ? 4 : 0)) % arpArr.length] + (cycle === 1 && stepInBar % 4 === 3 ? 12 : 0);
      // Slowly sweeping menacing modular filter cutoff across the 4 bars
      const modCutoff = 680 + (step / 63) * 2100 + (stepInBar % 4 === 2 ? 600 : 0);
      playModularArp(
        ctx,
        dest,
        res,
        arpNote,
        time,
        stepDur * 0.72,
        stepInBar % 4 === 0 ? 0.13 : 0.18,
        modCutoff,
        ((stepInBar % 4) - 1.5) * 0.24
      );

      // Thunderous 102 BPM Industrial Stomp Kick
      if (stepInBar % 4 === 0 || (bar === 3 && stepInBar === 14)) {
        playPunchyKick(ctx, dest, res, time, 0.6, {
          pitchStart: 152,
          pitchEnd: 41,
          decay: 0.3,
          clickGain: 0.38,
          clickFreq: 2100,
          drive: 1.55,
        });
      }

      // Metallic Industrial Clang Snare on 2 & 4
      if (stepInBar === 4 || stepInBar === 12) {
        playIndustrialClangSnare(ctx, dest, res, time, 0.38);
      }

      // Gritty Industrial Hats & Offbeat Stomp Metal
      if (stepInBar % 4 === 2) {
        playHiHat(ctx, dest, res, time, 0.14, { open: true, freq: 7200, decay: 0.18, pan: 0.24 });
      } else if (stepInBar % 2 === 1) {
        playHiHat(ctx, dest, res, time, 0.075, { freq: 8900, decay: 0.028, pan: -0.22 });
      }
      break;
    }

    /* ------------------------------------------------------------------------
       4. KONICA MINOLTA — "Tokyo Future Bass" (Bright Future Bass, 146 BPM, Ab Major)
       INSTANT BRIGHT MAJOR-KEY CONTRAST after dark C-minor Cyberpunk!
       Half-time 73 BPM bounce feel, huge shimmering LFO-wobbling/fluttering
       major-9th supersaw chord swells, sparkling high koto/music-box FM bell
       arpeggio hook, bouncy trap snare on step 8, clean deep sub!
       ------------------------------------------------------------------------ */
    case 'konicaminolta': {
      // Lush uplifting Ab Major / Fm9 anime Future Bass progression!
      const chords: readonly (readonly number[])[] = [
        [61, 65, 68, 72, 75], // Dbmaj9 (IVmaj9)
        [63, 67, 70, 72, 77], // Eb6/9  (V6/9)
        [56, 60, 63, 67, 72], // Fm9    (vi9 over F sub)
        [56, 60, 63, 67, 70], // Abmaj9 (Imaj9)
      ];
      const subRoots = [37, 39, 41, 32]; // Db2, Eb2, F2, Ab1
      const flutterHz = (146 / 60) * 3; // 7.3Hz crisp anime Future Bass triplet flutter!

      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.8, 0.16, 'crash');
      }

      // Huge Shimmering LFO-Wobbling / Fluttering Major-9th Supersaw Chord Swells!
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        const chordNotes =
          bar === 3 && stepInBar === 10
            ? [55, 63, 67, 70, 74] // Eb/G radiant turnaround lift!
            : chords[bar];
        const chordDur = stepInBar === 0 ? stepDur * 5.4 : stepInBar === 6 ? stepDur * 3.6 : stepDur * 5.2;
        playFutureBassFlutterChord(ctx, dest, chordNotes, time, chordDur, {
          gain: stepInBar === 0 ? 0.29 : 0.25,
          flutterRateHz: stepInBar === 6 ? flutterHz * 1.33 : flutterHz,
          flutterDepth: stepInBar === 10 ? 0.68 : 0.52,
          cutoffPeak: stepInBar === 10 ? 7600 : 6600,
          attack: 0.022,
          release: 0.2,
        });
      }

      // Clean Deep Future Bass 808 Sub
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        const subDur = stepInBar === 0 ? 5.6 : stepInBar === 6 ? 3.8 : 5.4;
        const targetSub = bar === 3 && stepInBar === 10 ? 31 : subRoots[bar]; // G1 bass walk on turnaround
        play808Bass(ctx, dest, res, targetSub, time, stepDur * subDur, {
          gain: 0.39,
          drive: 1.15,
          cutoff: 240,
          cleanSubMix: 0.78,
          triangleMix: 0.12,
          pitchPunch: 1.3,
        });
      }

      // Sparkling High Koto / Music-Box FM Bell Arpeggio Hook (Ab Major Pentatonic!)
      const kotoBarsA: readonly (readonly number[])[] = [
        [80, 84, 87, 89, 87, 84, 82, 84], // Ab5 C6 Eb6 F6 Eb6 C6 Bb5 C6
        [82, 87, 89, 91, 89, 87, 84, 82], // Bb5 Eb6 F6 G6 F6 Eb6 C6 Bb5
        [84, 87, 89, 92, 89, 87, 84, 80], // C6 Eb6 F6 Ab6 F6 Eb6 C6 Ab5
        [87, 84, 82, 80, 82, 84, 87, 92], // Eb6 C6 Bb5 Ab5 Bb5 C6 Eb6 Ab6
      ];
      const kotoSteps = cycle === 0 ? [0, 2, 3, 6, 8, 10, 11, 14] : [0, 1, 3, 5, 8, 10, 12, 14];
      const kotoIdx = kotoSteps.indexOf(stepInBar);
      if (kotoIdx !== -1) {
        const note = kotoBarsA[bar][kotoIdx % kotoBarsA[bar].length];
        const pan = (kotoIdx % 2 === 0 ? -1 : 1) * (0.3 + (kotoIdx % 3) * 0.16);
        playKotoMusicBoxBell(ctx, dest, note, time, stepDur * 1.85, 0.22, pan);
      }

      // Half-Time 73 BPM Bounce Kick + Bouncy Trap Snare on Step 8!
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10 || ((bar === 1 || bar === 3) && stepInBar === 14)) {
        playPunchyKick(ctx, dest, res, time, 0.52, {
          pitchStart: 158,
          pitchEnd: 45,
          decay: 0.23,
          clickGain: 0.28,
          drive: 1.2,
        });
      }
      if (stepInBar === 8) {
        playTrapClapSnare(ctx, dest, res, time, 0.41, 'futureSnare');
      } else if (bar === 3 && (stepInBar === 13 || stepInBar === 15)) {
        playTrapClapSnare(ctx, dest, res, time, 0.24, 'futureSnare', stepInBar === 13 ? -0.25 : 0.25);
      }

      // Sparkling Trap Hi-Hats + Upward-Pitched Anime Rolls
      if (stepInBar === 7 || (bar === 3 && stepInBar === 14)) {
        playTrapHatRoll(ctx, dest, res, time, stepDur * (bar === 3 && stepInBar === 14 ? 2 : 1), 4, 0.125, 2000);
      } else if (stepInBar % 2 === 0) {
        playHiHat(ctx, dest, res, time, stepInBar === 4 || stepInBar === 12 ? 0.11 : 0.075, {
          open: stepInBar === 12 && bar === 2,
          freq: 10400,
          pan: stepInBar % 4 === 0 ? -0.26 : 0.26,
        });
      }
      break;
    }

    /* ------------------------------------------------------------------------
       5. KOROTU — "Canopy Liquid DnB" (Liquid Drum & Bass, 174 BPM, D Major / B Minor)
       Blistering 174 BPM classic Liquid Drum & Bass: authentic two-step breakbeat
       (punchy tight kick on 0 & 10, crisp acoustic snare on 4 & 12, continuous
       shimmering 8th/16th ride/shaker shuffle!), silky deep rolling Reese sub-bass,
       bright organic wooden marimba/kalimba pluck + airy flute-sine PNW melody!
       ------------------------------------------------------------------------ */
    case 'korotu': {
      // D Major / B Minor warm Pacific Northwest chord palette
      const chords: readonly (readonly number[])[] = [
        [50, 54, 57, 61, 66], // Bm9 (over B1 sub)
        [50, 54, 59, 62, 66], // Gmaj9 (over G1 sub)
        [52, 57, 61, 66, 69], // Dmaj9 (over D2 sub)
        [52, 57, 61, 64, 66], // A6/9 (over A1 sub)
      ];
      const reeseRoots = [35, 31, 38, 33]; // B1, G1, D2, A1

      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.62, 0.14, 'crash');
      }

      // Silky Lush Warm Atmospheric Liquid DnB Pad
      if (stepInBar === 0) {
        playSupersawChord(ctx, dest, chords[bar], time, stepDur * 15.5, {
          gain: 0.18,
          beatDur,
          sidechainDepth: 0.42,
          cutoffStart: 720,
          cutoffPeak: 2600,
          q: 1.0,
          voices: 3,
          detuneSpread: 16,
          attack: 0.055,
          release: 0.3,
          panSpread: 0.78,
        });
      }

      // Silky Deep Rolling Reese Sub-Bass (legato glides across the 174 BPM breakbeat)
      if (stepInBar === 0) {
        const prevRoot = reeseRoots[(bar + 3) % 4];
        playReeseBass(ctx, dest, res, reeseRoots[bar], time, stepDur * 9.6, 0.37, bar > 0 ? prevRoot : undefined);
      } else if (stepInBar === 10) {
        const rollNote = bar === 3 ? 35 : reeseRoots[bar] + (bar === 1 ? 7 : 0);
        playReeseBass(ctx, dest, res, rollNote, time, stepDur * 5.6, 0.35, reeseRoots[bar]);
      }

      // Bright Organic Wooden Marimba / Kalimba Pluck Melody (D Major / B Minor!)
      const marimbaA: readonly Record<number, number>[] = [
        { 0: 78, 3: 81, 6: 83, 10: 78, 14: 76 }, // F#5 A5 B5 F#5 E5
        { 0: 74, 3: 78, 6: 81, 10: 83, 14: 81 }, // D5 F#5 A5 B5 A5
        { 0: 86, 3: 83, 6: 81, 10: 78, 14: 81 }, // D6 B5 A5 F#5 A5
        { 0: 85, 3: 81, 6: 78, 10: 76, 14: 78 }, // C#6 A5 F#5 E5 F#5
      ];
      const marimbaB: readonly Record<number, number>[] = [
        { 0: 83, 2: 81, 4: 78, 6: 74, 10: 78, 14: 81 },
        { 0: 83, 3: 86, 6: 83, 10: 81, 14: 78 },
        { 0: 88, 3: 86, 6: 83, 10: 81, 14: 86 },
        { 0: 85, 3: 83, 6: 81, 10: 78, 14: 81 },
      ];
      const mNote = (cycle === 0 ? marimbaA : marimbaB)[bar][stepInBar];
      if (mNote !== undefined) {
        playWoodMarimbaPluck(ctx, dest, mNote, time, stepDur * 3.2, 0.27, Math.cos(step * 0.6) * 0.45);
      }

      // Airy Pacific Northwest Flute-Sine Soaring Counter-Melody!
      const fluteNotes: readonly Record<number, { midi: number; dur: number }>[] = [
        { 0: { midi: 83, dur: 7.5 }, 8: { midi: 81, dur: 6.5 } }, // B5 -> A5
        { 0: { midi: 78, dur: 7.5 }, 10: { midi: 81, dur: 5.5 } }, // F#5 -> A5
        { 0: { midi: 86, dur: 8.5 }, 10: { midi: 85, dur: 5.5 } }, // D6 -> C#6
        { 0: { midi: 81, dur: 7.5 }, 8: { midi: 76, dur: 6.5 } }, // A5 -> E5
      ];
      const fEv = fluteNotes[bar][stepInBar];
      if (fEv && (cycle === 1 || bar % 2 === 0)) {
        playAiryFluteSine(ctx, dest, res, fEv.midi, time, stepDur * fEv.dur, 0.16, bar % 2 === 0 ? -0.34 : 0.34);
      }

      // Authentic 174 BPM Two-Step Breakbeat (Tight Kick on 0 & 10!)
      const isDnbKick = stepInBar === 0 || stepInBar === 10 || (bar === 3 && stepInBar === 14);
      if (isDnbKick) {
        playPunchyKick(ctx, dest, res, time, 0.54, {
          pitchStart: 192,
          pitchEnd: 54,
          decay: 0.15,
          clickGain: 0.35,
          drive: 1.25,
        });
      }

      // Crisp Acoustic-Style DnB Snare on 4 & 12 + Shuffling Ghost Snares!
      if (stepInBar === 4 || stepInBar === 12) {
        playTrapClapSnare(ctx, dest, res, time, 0.38, 'dnbAcoustic');
      } else if (stepInBar === 7 || stepInBar === 9 || stepInBar === 15) {
        const ghostGain = bar === 3 && stepInBar >= 13 ? 0.24 : 0.115;
        playTrapClapSnare(ctx, dest, res, time, ghostGain, 'dnbAcoustic', stepInBar === 7 ? -0.2 : 0.2);
      } else if (bar === 3 && stepInBar === 13) {
        playTrapClapSnare(ctx, dest, res, time, 0.26, 'dnbAcoustic', -0.15);
      }

      // Continuous Shimmering 8th/16th Ride & Organic Shaker Shuffle!
      const isAccentedRide = stepInBar % 4 === 2;
      const isEighth = stepInBar % 2 === 0;
      playRideShaker(
        ctx,
        dest,
        res,
        time,
        isAccentedRide ? 0.135 : isEighth ? 0.088 : 0.048,
        isAccentedRide || stepInBar === 0 || stepInBar === 8,
        isAccentedRide ? 0.28 : isEighth ? -0.2 : 0.15
      );
      break;
    }

    /* ------------------------------------------------------------------------
       6. UBC — "M68K 8-Bit Rave" (Chiptune Electro, 140 BPM, A Minor)
       UNMISTAKABLE 16-bit/8-bit Chiptune Rave (ZERO cowbell!):
       Pure PWM square-wave NES/Genesis rapid 16th-note chord arpeggios,
       bouncy triangle/square chiptune bassline + occasional gritty dubstep
       wobble growl, bit-crushed metallic noise snare, arcade laser/coin FX!
       ------------------------------------------------------------------------ */
    case 'ubc': {
      const roots = [33, 41, 38, 40]; // A1, F2, D2, E2 (classic A Minor chiptune progression)

      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.65, 0.15, 'crash');
      }

      // Rapid 16th-Note PWM Square-Wave NES/Genesis M68K Tracker Chord Arpeggios!
      const chipArps: readonly (readonly number[])[] = [
        [69, 72, 76, 81, 84, 81, 76, 72], // Am (A4 C5 E5 A5 C6...)
        [65, 69, 72, 77, 81, 77, 72, 69], // F  (F4 A4 C5 F5 A5...)
        [62, 65, 69, 74, 77, 74, 69, 65], // Dm (D4 F4 A4 D5 F5...)
        [64, 68, 71, 76, 80, 83, 88, 83], // E7 (E4 G#4 B4 E5 G#5 B5 E6...)
      ];
      const arpNote = chipArps[bar][(stepInBar + (cycle === 1 ? 2 : 0)) % chipArps[bar].length];
      playPwmChiptuneArp(ctx, dest, res, arpNote, time, stepDur * 0.82, 0.15, {
        thinDuty: stepInBar % 4 === 2,
        pan: ((stepInBar % 4) - 1.5) * 0.26,
      });

      // Catchy High 8-Bit Chiptune Pulse-Wave Rave Lead Melody
      const chipLeadA: readonly Record<number, { midi: number; dur: number }>[] = [
        { 0: { midi: 81, dur: 1.8 }, 3: { midi: 84, dur: 1.8 }, 6: { midi: 83, dur: 1.8 }, 8: { midi: 81, dur: 2.5 }, 12: { midi: 76, dur: 1.8 }, 14: { midi: 79, dur: 1.8 } },
        { 0: { midi: 81, dur: 2.6 }, 4: { midi: 84, dur: 2.6 }, 8: { midi: 89, dur: 3.4 }, 12: { midi: 88, dur: 1.8 }, 14: { midi: 84, dur: 1.8 } },
        { 0: { midi: 86, dur: 2.6 }, 3: { midi: 84, dur: 1.8 }, 6: { midi: 81, dur: 1.8 }, 8: { midi: 77, dur: 3.2 }, 12: { midi: 81, dur: 1.8 }, 14: { midi: 86, dur: 1.8 } },
        { 0: { midi: 88, dur: 2.6 }, 3: { midi: 86, dur: 1.8 }, 6: { midi: 83, dur: 1.8 }, 8: { midi: 80, dur: 2.8 }, 12: { midi: 83, dur: 1.8 }, 14: { midi: 88, dur: 1.8 } },
      ];
      const cLead = chipLeadA[bar][stepInBar];
      if (cLead) {
        playPwmChiptuneArp(ctx, dest, res, cLead.midi, time, stepDur * cLead.dur, 0.2, {
          thinDuty: false,
          vibrato: cLead.dur >= 2.5,
          pan: -0.18,
        });
      }

      // Bouncy Triangle/Square Chiptune Bassline + Occasional Gritty Dubstep Wobble Growl!
      const isWobbleSlot = (bar === 1 && stepInBar === 8) || (bar === 3 && (stepInBar === 8 || stepInBar === 12));
      if (isWobbleSlot) {
        const wobRate = (140 / 60) * (bar === 3 && stepInBar === 12 ? 4 : 3); // Fast 8-bit dubstep wobble!
        playDubstepWobbleGrowl(ctx, dest, res, roots[bar], time, stepDur * 3.8, 0.36, wobRate);
      } else if (!((bar === 1 && stepInBar > 8 && stepInBar < 12) || (bar === 3 && stepInBar > 8))) {
        // Bouncy NES octave bassline
        const bassPattern: Record<number, number> = {
          0: 0,
          2: 12,
          3: 0,
          6: 12,
          8: 0,
          10: 12,
          11: 7,
          14: 12,
        };
        const bOff = bassPattern[stepInBar];
        if (bOff !== undefined) {
          playChiptuneBass(ctx, dest, res, roots[bar] + bOff, time, stepDur * 1.15, 0.36);
        }
      }

      // Punchy 140 BPM 8-Bit Rave Four-on-the-Floor Kick
      if (stepInBar % 4 === 0 || (bar === 2 && stepInBar === 14)) {
        playPunchyKick(ctx, dest, res, time, 0.56, {
          pitchStart: 185,
          pitchEnd: 48,
          decay: 0.19,
          clickGain: 0.36,
          clickFreq: 3200,
          drive: 1.35,
        });
      }

      // Bit-Crushed Metallic Noise Snare on 2 & 4
      if (stepInBar === 4 || stepInBar === 12) {
        playBitcrushedSnare(ctx, dest, res, time, 0.38);
      }

      // Crisp Short 8-Bit Hi-Hats
      if (stepInBar % 2 === 0) {
        playHiHat(ctx, dest, res, time, stepInBar % 4 === 2 ? 0.125 : 0.068, {
          open: stepInBar === 6 && bar === 2,
          freq: 10400,
          decay: stepInBar % 4 === 2 ? 0.045 : 0.02,
          pan: stepInBar % 4 === 2 ? 0.24 : -0.24,
        });
      }

      // Unmistakable Arcade Coin Pickup & Retro Laser FX Fills!
      if (bar === 1 && stepInBar === 14) {
        playArcadeFx(ctx, dest, res, time, 0.17, 'coin');
      }
      if (bar === 3 && stepInBar === 12) {
        playArcadeFx(ctx, dest, res, time, 0.2, 'arcadeLaser');
      }
      break;
    }

    /* ------------------------------------------------------------------------
       7. CONTACT — "Afterglow Trance" (Progressive Trance, 126 BPM, G Major / E Minor)
       Warm, emotional Progressive Trance / Melodic House (deadmau5 / Eric Prydz):
       rolling 16th-note plucky trance bass, warm resonant filter-opening chord
       plucks (slowly opening cutoff over 4 bars!), soaring clean supersaw
       atmosphere, smooth four-on-the-floor groove!
       ------------------------------------------------------------------------ */
    case 'contact': {
      // Emotional G Major / E Minor Progressive Trance progression
      const chords: readonly (readonly number[])[] = [
        [52, 59, 62, 66, 67], // Em9
        [48, 55, 59, 62, 64], // Cmaj9
        [55, 59, 62, 66, 69], // Gmaj9
        [50, 57, 62, 64, 66], // Dadd9
      ];
      const bassRoots = [40, 36, 31, 38]; // E2, C2, G1, D2
      // Smoothly opening 4-bar filter arc (0.08 on bar 1 -> 1.0 on bar 4 climax!)
      const phraseOpenness = clamp(0.08 + (step / 63) * 0.84 + (cycle === 1 ? 0.12 : 0), 0.08, 1.0);

      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.92, 0.15, 'crash');
      }

      // Soaring Clean Sidechain-Pumped Supersaw Atmosphere Swelling Underneath
      if (stepInBar === 0) {
        playSupersawChord(ctx, dest, chords[bar], time, stepDur * 15.6, {
          gain: 0.17 + phraseOpenness * 0.06,
          beatDur,
          sidechainDepth: 0.76,
          cutoffStart: 850 + phraseOpenness * 1400,
          cutoffPeak: 2400 + phraseOpenness * 2600,
          q: 1.1,
          voices: 4,
          detuneSpread: 18,
          attack: 0.04,
          release: 0.25,
          panSpread: 0.8,
        });
      }

      // Rolling 16th-Note Plucky Progressive Trance Bass (sidechain-shaped 16th roll!)
      const isKickStep = stepInBar % 4 === 0;
      const rollSlot = stepInBar % 4; // 0 (ducked), 1 (soft), 2 (strong offbeat), 3 (accent pickup)
      const bassGain = isKickStep ? 0.13 : rollSlot === 2 ? 0.34 : rollSlot === 3 ? 0.29 : 0.22;
      const bassAccent = isKickStep ? 0.25 : rollSlot === 2 ? 1.05 : rollSlot === 3 ? 0.85 : 0.55;
      const bassOct = stepInBar === 14 ? 12 : 0;
      playTranceRollingBass(
        ctx,
        dest,
        res,
        bassRoots[bar] + bassOct,
        time,
        stepDur * 0.82,
        bassGain,
        bassAccent * (0.75 + phraseOpenness * 0.45)
      );

      // Warm Resonant Filter-Opening Progressive Chord Plucks (deadmau5 / Prydz pulse!)
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 11 || stepInBar === 14) {
        const pluckGain = stepInBar === 0 || stepInBar === 8 ? 0.25 : 0.21;
        playProgressiveChordPluck(ctx, dest, chords[bar], time, stepDur * 1.9, pluckGain, phraseOpenness);
      }

      // Emotional High Soaring Progressive Trance Melody on Cycle B (or bar 3-4 peak!)
      const tranceMelody: readonly Record<number, number>[] = [
        { 0: 79, 6: 78, 10: 74, 14: 76 }, // G5 F#5 D5 E5
        { 0: 79, 6: 83, 10: 81, 14: 79 }, // G5 B5 A5 G5
        { 0: 83, 6: 81, 10: 78, 14: 79 }, // B5 A5 F#5 G5
        { 0: 86, 6: 83, 10: 81, 14: 78 }, // D6 B5 A5 F#5
      ];
      const tNote = tranceMelody[bar][stepInBar];
      if (tNote !== undefined && (cycle === 1 || bar >= 2)) {
        playAccentSynth(
          ctx,
          dest,
          tNote,
          time,
          stepDur * 3.4,
          0.16,
          'tranceLead',
          Math.sin(step * 0.45) * 0.35
        );
      }

      // Smooth Warm 126 BPM Four-on-the-Floor Progressive Kick
      if (isKickStep) {
        playPunchyKick(ctx, dest, res, time, 0.52, {
          pitchStart: 148,
          pitchEnd: 45,
          decay: 0.24,
          clickGain: 0.24,
          drive: 1.18,
        });
      }

      // Silky Trance Clap on 2 & 4 + Gentle Bar 4 Uplifting Build
      if (stepInBar === 4 || stepInBar === 12) {
        playTrapClapSnare(ctx, dest, res, time, 0.29, 'tranceClap');
      }
      if (bar === 3 && stepInBar === 12) {
        playFxEvent(ctx, dest, res, time, stepDur * 3.8, 0.14, 'riser');
      }

      // Smooth Offbeat Open Hats + Silky 16th Trance Shakers
      if (stepInBar % 4 === 2) {
        playHiHat(ctx, dest, res, time, 0.135, { open: true, freq: 9000, decay: 0.16, pan: 0.24 });
      } else if (stepInBar % 2 === 1) {
        playHiHat(ctx, dest, res, time, 0.056, { freq: 10400, decay: 0.022, pan: -0.22 });
      }
      break;
    }
  }
}

/* ============================================================================
   PER-ZONE CHANNEL & MASTERING ENGINE CONTROLLER
   ============================================================================ */

interface ActiveZoneChannel {
  zone: ZoneId;
  busGain: GainNode;
  nextStepTime: number;
  stepCount: number;
  isFadingOut: boolean;
  fadeCleanupTimer: number | null;
}

class ZoneMusicEngine {
  private ctx: AudioContext | null = null;
  private preMasterBus: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserScratch: Uint8Array<ArrayBuffer> | null = null;
  private delayL: DelayNode | null = null;
  private delayR: DelayNode | null = null;
  private resources: SynthResources | null = null;

  private channels = new Map<ZoneId, ActiveZoneChannel>();
  private schedulerId: number | null = null;
  private lastTransitionFxTime = -1;

  private isPlaying = false;
  private isMuted = false;
  private volume = DEFAULT_VOLUME;
  private currentZone: ZoneId = 'hero';

  private listeners = new Set<() => void>();
  private cachedSnapshot: ZoneAudioState = {
    isPlaying: false,
    isMuted: false,
    volume: DEFAULT_VOLUME,
    currentZone: 'hero',
  };

  private emit(): void {
    this.cachedSnapshot = {
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      volume: this.volume,
      currentZone: this.currentZone,
    };
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  private syncDelayToZoneTempo(zone: ZoneId): void {
    if (!this.ctx || !this.delayL || !this.delayR) return;
    const bpm = ZONE_TRACKS[zone].bpm;
    const beatSec = 60 / bpm;
    // Rhythmic dotted-8th (L) & 8th (R) stereo ping-pong sync
    const targetL = clamp(beatSec * 0.75, 0.12, 0.9);
    const targetR = clamp(beatSec * 0.5, 0.08, 0.9);
    const now = this.ctx.currentTime;
    this.delayL.delayTime.setTargetAtTime(targetL, now, 0.08);
    this.delayR.delayTime.setTargetAtTime(targetR, now, 0.08);
  }

  private ensureAudioGraph(): AudioContext | null {
    if (this.ctx && this.ctx.state !== 'closed') {
      return this.ctx;
    }
    if (typeof window === 'undefined') {
      return null;
    }

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtxCtor) {
      return null;
    }

    const ctx = new AudioCtxCtor();
    this.ctx = ctx;
    this.resources = {
      whiteNoise: createWhiteNoiseBuffer(ctx, 2.6),
      pinkNoise: createPinkNoiseBuffer(ctx, 2.6),
      softGlueCurve: createSoftSaturationCurve(1.42),
      cowbellDriveCurve: createHardClipDriveCurve(2.9),
      subTubeCurve: createAsymmetricTubeCurve(2.4),
      acidClipCurve: createHardClipDriveCurve(2.5),
      hardstyleClipCurve: createHardstyleClipCurve(6.2),
      bitcrushCurve: createBitcrushCurve(10),
      pulse25Wave: createPulsePeriodicWave(ctx, 0.25, 32),
      pulse12Wave: createPulsePeriodicWave(ctx, 0.125, 32),
    };

    // 1. Pre-master summing bus (receives all crossfading zone channels + DJ transition FX)
    const preMasterBus = ctx.createGain();
    preMasterBus.gain.value = 1.0;
    this.preMasterBus = preMasterBus;

    // 2. Warm soft-saturation WaveShaper (subtle analog master bus glue)
    const softGlue = ctx.createWaveShaper();
    softGlue.curve = this.resources.softGlueCurve;
    softGlue.oversample = '2x';

    // Dry direct signal -> softGlue
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.92;
    preMasterBus.connect(dryGain);
    dryGain.connect(softGlue);

    // High-pass FX send filter so sub-bass & kicks stay punchy and never muddy reverb/delay
    const fxHighpass = ctx.createBiquadFilter();
    fxHighpass.type = 'highpass';
    fxHighpass.frequency.value = 265;
    preMasterBus.connect(fxHighpass);

    // Parallel Rhythmic Tempo-Synced Stereo Ping-Pong Delay Send
    const delaySend = ctx.createGain();
    delaySend.gain.value = 0.22;

    const delayL = ctx.createDelay(1.2);
    const delayR = ctx.createDelay(1.2);
    this.delayL = delayL;
    this.delayR = delayR;
    const initBeat = 60 / ZONE_TRACKS[this.currentZone].bpm;
    delayL.delayTime.value = clamp(initBeat * 0.75, 0.12, 0.9);
    delayR.delayTime.value = clamp(initBeat * 0.5, 0.08, 0.9);

    const delayLpfL = ctx.createBiquadFilter();
    const delayLpfR = ctx.createBiquadFilter();
    delayLpfL.type = 'lowpass';
    delayLpfR.type = 'lowpass';
    delayLpfL.frequency.value = 3200;
    delayLpfR.frequency.value = 2700;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.26;
    fbR.gain.value = 0.24;

    const delayMerger = ctx.createChannelMerger(2);
    const delayReturn = ctx.createGain();
    delayReturn.gain.value = 0.34;

    fxHighpass.connect(delaySend);
    delaySend.connect(delayL);
    delayL.connect(delayLpfL);
    delayLpfL.connect(fbL);
    fbL.connect(delayR);

    delayR.connect(delayLpfR);
    delayLpfR.connect(fbR);
    fbR.connect(delayL);

    delayLpfL.connect(delayMerger, 0, 0);
    delayLpfR.connect(delayMerger, 0, 1);
    delayMerger.connect(delayReturn);
    delayReturn.connect(softGlue);

    // Parallel Warm Stereo Plate Reverb Send
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.24;
    const convolver = ctx.createConvolver();
    convolver.buffer = createWarmPlateReverbImpulse(ctx, 1.45);

    const reverbLpf = ctx.createBiquadFilter();
    reverbLpf.type = 'lowpass';
    reverbLpf.frequency.value = 4200;

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.32;

    fxHighpass.connect(reverbSend);
    reverbSend.connect(convolver);
    convolver.connect(reverbLpf);
    reverbLpf.connect(reverbReturn);
    reverbReturn.connect(softGlue);

    // 3. Punchy EDM Mastering DynamicsCompressor
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 14;
    compressor.ratio.value = 4.6;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.14;

    // 4. Master Gain (smooth volume & mute control)
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    this.masterGain = masterGain;

    // 5. Analyser -> Destination
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.72;
    analyser.minDecibels = -86;
    analyser.maxDecibels = -16;
    this.analyser = analyser;
    this.analyserScratch = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

    softGlue.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    return ctx;
  }

  private rampMasterGain(target: number, durationSec: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const gainParam = this.masterGain.gain;
    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(Math.max(0.0001, gainParam.value), now);
    gainParam.linearRampToValueAtTime(Math.max(0.0001, target), now + durationSec);
  }

  private activateZoneChannel(zone: ZoneId, fadeInSec: number, resetToDownbeat = true): void {
    if (!this.ctx || !this.preMasterBus || !this.resources) return;
    const now = this.ctx.currentTime;
    this.syncDelayToZoneTempo(zone);

    // Snappily fade out every other active channel
    this.channels.forEach((channel, key) => {
      if (key === zone) return;
      this.fadeOutAndRemoveChannel(channel, CROSSFADE_SECONDS);
    });

    const existing = this.channels.get(zone);
    if (existing) {
      if (existing.fadeCleanupTimer !== null) {
        window.clearTimeout(existing.fadeCleanupTimer);
        existing.fadeCleanupTimer = null;
      }
      if (existing.isFadingOut || resetToDownbeat) {
        existing.isFadingOut = false;
        existing.busGain.gain.cancelScheduledValues(now);
        existing.busGain.gain.setValueAtTime(Math.max(0.0001, existing.busGain.gain.value), now);
        existing.busGain.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
        if (resetToDownbeat) {
          // Reset right to Step 0 so the zone immediately drops on Bar 1's signature hook!
          existing.stepCount = 0;
          existing.nextStepTime = now + 0.03;
        }
      }
      return;
    }

    const busGain = this.ctx.createGain();
    busGain.gain.setValueAtTime(0.0001, now);
    busGain.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
    busGain.connect(this.preMasterBus);

    this.channels.set(zone, {
      zone,
      busGain,
      nextStepTime: now + 0.03,
      stepCount: 0,
      isFadingOut: false,
      fadeCleanupTimer: null,
    });
  }

  private fadeOutAndRemoveChannel(channel: ActiveZoneChannel, fadeSec: number): void {
    if (!this.ctx) return;
    if (channel.isFadingOut) return;
    channel.isFadingOut = true;

    const now = this.ctx.currentTime;
    channel.busGain.gain.cancelScheduledValues(now);
    channel.busGain.gain.setValueAtTime(Math.max(0.0001, channel.busGain.gain.value), now);
    channel.busGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);

    channel.fadeCleanupTimer = window.setTimeout(() => {
      try {
        channel.busGain.disconnect();
      } catch {
        // Already disconnected
      }
      if (this.channels.get(channel.zone) === channel) {
        this.channels.delete(channel.zone);
      }
    }, Math.ceil((fadeSec + 0.12) * 1000));
  }

  private startScheduler(): void {
    if (this.schedulerId !== null || typeof window === 'undefined') return;
    this.schedulerId = window.setInterval(() => {
      this.tickScheduler();
    }, SCHEDULER_INTERVAL_MS);
  }

  private stopScheduler(): void {
    if (this.schedulerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private tickScheduler(): void {
    if (!this.ctx || !this.resources || !this.isPlaying) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const horizon = now + SCHEDULE_AHEAD_SECONDS;

    this.channels.forEach((channel) => {
      const bpm = ZONE_TRACKS[channel.zone].bpm;
      const stepDur = 60 / bpm / 4; // 16th-note duration

      // Guard against catch-up bursts if browser throttled background timers
      if (channel.nextStepTime < now - 0.25) {
        channel.nextStepTime = now + 0.025;
      }

      while (channel.nextStepTime < horizon) {
        if (!this.isMuted) {
          scheduleZoneStep(
            channel.zone,
            this.ctx!,
            channel.busGain,
            this.resources!,
            channel.stepCount,
            channel.nextStepTime,
            stepDur
          );
        }
        channel.stepCount += 1;
        channel.nextStepTime += stepDur;
      }
    });
  }

  private startZonePlaybackSync(zone: ZoneId): boolean {
    // Idempotent fast-path when already actively playing this zone unmuted
    const existingChannel = this.channels.get(zone);
    if (
      this.isPlaying &&
      !this.isMuted &&
      this.currentZone === zone &&
      existingChannel &&
      !existingChannel.isFadingOut
    ) {
      this.startScheduler();
      return true;
    }

    const wasPlaying = this.isPlaying;
    const isSwitchingActiveZones = wasPlaying && this.currentZone !== zone && this.channels.size > 0;
    this.currentZone = zone;
    this.isPlaying = true;
    this.isMuted = false;

    if (this.volume <= 0.01) {
      this.volume = DEFAULT_VOLUME;
    }

    if (isSwitchingActiveZones && this.ctx && this.preMasterBus && this.resources) {
      const now = this.ctx.currentTime;
      if (now - this.lastTransitionFxTime >= 0.18) {
        this.lastTransitionFxTime = now;
        playDjTransitionFx(this.ctx, this.preMasterBus, this.resources, now);
      }
    }

    this.activateZoneChannel(zone, wasPlaying ? CROSSFADE_SECONDS : 0.35, true);
    this.rampMasterGain(this.volume, wasPlaying ? 0.18 : 0.24);
    this.startScheduler();
    this.tickScheduler();
    this.emit();
    return true;
  }

  public async unlockAndPlay(zone: ZoneId): Promise<boolean> {
    // CRITICAL Safari/Chrome Gesture Fix: create graph and invoke resume() synchronously BEFORE any await
    const ctx = this.ensureAudioGraph();
    if (!ctx) {
      this.currentZone = zone;
      this.emit();
      return false;
    }

    let resumePromise: Promise<void> | null = null;
    if (ctx.state !== 'running') {
      try {
        // Silent 1-sample buffer kick ensures iOS Safari unlocks audio inside the user gesture
        const silentBuf = ctx.createBuffer(1, 1, Math.min(22050, ctx.sampleRate));
        const silentSrc = ctx.createBufferSource();
        silentSrc.buffer = silentBuf;
        silentSrc.connect(ctx.destination);
        silentSrc.start(0, 0, 0.001);
      } catch {
        // Ignore if AudioContext cannot start silent buffer before resume
      }
      try {
        resumePromise = ctx.resume();
      } catch {
        this.currentZone = zone;
        this.emit();
        return false;
      }
    }

    // Support immediate synchronous playback start if already running
    if (ctx.state === 'running') {
      return this.startZonePlaybackSync(zone);
    }

    if (resumePromise) {
      try {
        await resumePromise;
      } catch {
        this.currentZone = zone;
        this.emit();
        return false;
      }
    }

    if ((ctx.state as AudioContextState) !== 'running') {
      this.currentZone = zone;
      this.emit();
      return false;
    }

    return this.startZonePlaybackSync(zone);
  }

  public setZone(zone: ZoneId): void {
    if (this.currentZone === zone) return;
    this.currentZone = zone;

    if (this.isPlaying && this.ctx && this.ctx.state === 'running') {
      // Trigger crisp DJ transition sweep + 60Hz sub-impact drop when switching active zones unmuted
      if (!this.isMuted && this.preMasterBus && this.resources && this.channels.size > 0) {
        const now = this.ctx.currentTime;
        if (now - this.lastTransitionFxTime >= 0.18) {
          this.lastTransitionFxTime = now;
          playDjTransitionFx(this.ctx, this.preMasterBus, this.resources, now);
        }
      }
      this.activateZoneChannel(zone, CROSSFADE_SECONDS, true);
      this.tickScheduler();
    }
    this.emit();
  }

  public setMuted(muted: boolean): void {
    if (!this.isPlaying && !muted) {
      void this.unlockAndPlay(this.currentZone);
      return;
    }

    if (this.isMuted === muted) return;
    this.isMuted = muted;

    if (this.ctx && this.ctx.state === 'running') {
      if (muted) {
        this.rampMasterGain(0.0001, 0.16);
      } else {
        if (this.volume <= 0.01) {
          this.volume = DEFAULT_VOLUME;
        }
        this.rampMasterGain(this.volume, 0.2);
        this.tickScheduler();
      }
    }
    this.emit();
  }

  public setVolume(vol: number): void {
    const clamped = clamp(vol, 0, 1);
    this.volume = clamped;

    if (clamped <= 0.001) {
      if (!this.isMuted && this.isPlaying) {
        this.isMuted = true;
        this.rampMasterGain(0.0001, 0.1);
      }
    } else if (this.isPlaying) {
      if (this.isMuted) {
        this.isMuted = false;
      }
      this.rampMasterGain(clamped, 0.07);
    }

    this.emit();
  }

  public getState(): ZoneAudioState {
    return this.cachedSnapshot;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getAnalyserData(out: Uint8Array): boolean {
    if (!this.analyser || !this.analyserScratch || !this.isPlaying || this.isMuted) {
      out.fill(0);
      return false;
    }
    if (!this.ctx || this.ctx.state !== 'running') {
      out.fill(0);
      return false;
    }

    this.analyser.getByteFrequencyData(this.analyserScratch);
    const count = Math.min(out.length, this.analyserScratch.length);
    for (let i = 0; i < count; i += 1) {
      out[i] = this.analyserScratch[i];
    }
    return true;
  }

  public dispose(): void {
    this.stopScheduler();
    this.channels.forEach((channel) => {
      if (channel.fadeCleanupTimer !== null) {
        window.clearTimeout(channel.fadeCleanupTimer);
      }
      try {
        channel.busGain.disconnect();
      } catch {
        // Ignore
      }
    });
    this.channels.clear();

    if (this.ctx) {
      const ctxToClose = this.ctx;
      this.ctx = null;
      void ctxToClose.close().catch(() => {});
    }

    this.preMasterBus = null;
    this.masterGain = null;
    this.analyser = null;
    this.analyserScratch = null;
    this.delayL = null;
    this.delayR = null;
    this.resources = null;
    this.lastTransitionFxTime = -1;
    this.isPlaying = false;
    this.isMuted = false;
    this.emit();
  }
}

export const zoneMusicEngine = new ZoneMusicEngine();
