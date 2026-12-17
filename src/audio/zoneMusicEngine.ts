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
    title: 'Silicon Overture',
    mood: 'Cinematic Ambient',
    bpm: 76,
  },
  viettel: {
    title: 'Tactical Intercept',
    mood: 'Aerospace Pulse',
    bpm: 108,
  },
  renesas: {
    title: '3nm Velocity',
    mood: 'Automotive Synthwave',
    bpm: 114,
  },
  konicaminolta: {
    title: 'Precision Lab',
    mood: 'Japanese Electronica',
    bpm: 92,
  },
  korotu: {
    title: 'Forest Canopy',
    mood: 'PNW Organic Ambient',
    bpm: 68,
  },
  ubc: {
    title: 'M68K Microcomputer',
    mood: 'Retro 16-Bit Ambient',
    bpm: 102,
  },
  contact: {
    title: 'System Ready',
    mood: 'Lo-Fi Ambient',
    bpm: 72,
  },
};

const DEFAULT_VOLUME = 0.28;
const CROSSFADE_SECONDS = 1.15;
const SCHEDULER_INTERVAL_MS = 50;
const SCHEDULE_AHEAD_SECONDS = 0.18;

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

function createWarmReverbImpulse(ctx: AudioContext, durationSec = 2.1): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const rand = createMulberry32(0x5a17c0de);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    const fadeInSamples = Math.floor(sampleRate * 0.035);
    for (let i = 0; i < length; i += 1) {
      const white = rand() * 2 - 1;
      // Progressive one-pole lowpass damping so high frequencies decay warmer and faster
      const progress = i / length;
      const coeff = 0.22 - progress * 0.14;
      lp += coeff * (white - lp);
      const decay = Math.pow(1 - progress, 2.7);
      const fadeIn = i < fadeInSamples ? i / fadeInSamples : 1;
      data[i] = lp * decay * fadeIn * 0.85;
    }
  }
  return buffer;
}

function createPinkNoiseBuffer(ctx: AudioContext, durationSec = 3.0): AudioBuffer {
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
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
      data[i] = clamp(pink, -1, 1);
    }
  }
  return buffer;
}

/* ============================================================================
   WARM POLYPHONIC SYNTHESIS VOICES
   ============================================================================ */

interface PadOptions {
  gain: number;
  attack: number;
  release: number;
  cutoffStart: number;
  cutoffPeak: number;
  q?: number;
  primaryType?: OscillatorType;
  secondaryType?: OscillatorType;
  detuneCents?: number;
  panSpread?: number;
}

function playPadChord(
  ctx: AudioContext,
  dest: AudioNode,
  notes: readonly number[],
  startTime: number,
  duration: number,
  opts: PadOptions
): void {
  const voiceGain = opts.gain / Math.max(1, Math.sqrt(notes.length));
  const endTime = startTime + duration + opts.release;
  const primaryType = opts.primaryType ?? 'triangle';
  const secondaryType = opts.secondaryType ?? 'sawtooth';
  const detune = opts.detuneCents ?? 7;
  const panSpread = opts.panSpread ?? 0.45;

  for (let i = 0; i < notes.length; i += 1) {
    const freq = midiToFreq(notes[i]);
    const panPos = notes.length > 1 ? ((i / (notes.length - 1)) * 2 - 1) * panSpread : 0;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = primaryType;
    oscB.type = secondaryType;
    oscA.frequency.setValueAtTime(freq, startTime);
    oscB.frequency.setValueAtTime(freq, startTime);
    oscA.detune.setValueAtTime(-detune, startTime);
    oscB.detune.setValueAtTime(detune, startTime);

    const oscBGain = ctx.createGain();
    oscBGain.gain.value = secondaryType === 'sawtooth' ? 0.38 : 0.65;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = opts.q ?? 0.9;
    filter.frequency.setValueAtTime(opts.cutoffStart, startTime);
    filter.frequency.linearRampToValueAtTime(opts.cutoffPeak, startTime + Math.min(duration * 0.65, opts.attack + 0.6));
    filter.frequency.linearRampToValueAtTime(opts.cutoffStart * 0.9, endTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(voiceGain, startTime + opts.attack);
    env.gain.setValueAtTime(voiceGain * 0.88, startTime + duration);
    env.gain.linearRampToValueAtTime(0.0001, endTime);

    const panner = createStereoPanner(ctx, panPos);

    oscA.connect(filter);
    oscB.connect(oscBGain);
    oscBGain.connect(filter);
    filter.connect(env);
    env.connect(panner);
    panner.connect(dest);

    oscA.start(startTime);
    oscB.start(startTime);
    oscA.stop(endTime + 0.03);
    oscB.stop(endTime + 0.03);
  }
}

interface BassOptions {
  gain: number;
  wave: OscillatorType;
  cutoffStart: number;
  cutoffPeak: number;
  q?: number;
  subGain?: number;
  attack?: number;
  decay?: number;
}

function playWarmBass(
  ctx: AudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  opts: BassOptions
): void {
  const freq = midiToFreq(midi);
  const attack = opts.attack ?? 0.008;
  const release = Math.min(0.14, duration * 0.45);
  const endTime = startTime + duration + release;

  const osc = ctx.createOscillator();
  osc.type = opts.wave;
  osc.frequency.setValueAtTime(freq, startTime);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = opts.q ?? 1.8;
  filter.frequency.setValueAtTime(opts.cutoffPeak, startTime);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(60, opts.cutoffStart),
    startTime + (opts.decay ?? Math.min(duration, 0.16))
  );

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(opts.gain, startTime + attack);
  env.gain.setValueAtTime(opts.gain * 0.78, startTime + duration);
  env.gain.linearRampToValueAtTime(0.0001, endTime);

  osc.connect(filter);
  filter.connect(env);
  env.connect(dest);

  osc.start(startTime);
  osc.stop(endTime + 0.02);

  if (opts.subGain && opts.subGain > 0) {
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, startTime);
    const subEnv = ctx.createGain();
    subEnv.gain.setValueAtTime(0.0001, startTime);
    subEnv.gain.linearRampToValueAtTime(opts.subGain, startTime + attack);
    subEnv.gain.setValueAtTime(opts.subGain * 0.85, startTime + duration);
    subEnv.gain.linearRampToValueAtTime(0.0001, endTime);
    sub.connect(subEnv);
    subEnv.connect(dest);
    sub.start(startTime);
    sub.stop(endTime + 0.02);
  }
}

function playRhodesChord(
  ctx: AudioContext,
  dest: AudioNode,
  notes: readonly number[],
  startTime: number,
  duration: number,
  gain: number,
  tineBright = 0.14
): void {
  const perVoice = gain / Math.max(1, Math.sqrt(notes.length));
  const release = 0.42;
  const endTime = startTime + duration + release;

  for (let i = 0; i < notes.length; i += 1) {
    // Gentle human strum offset
    const t0 = startTime + i * 0.011;
    const freq = midiToFreq(notes[i]);
    const pan = notes.length > 1 ? ((i / (notes.length - 1)) * 2 - 1) * 0.36 : 0;

    const fund = ctx.createOscillator();
    fund.type = 'sine';
    fund.frequency.setValueAtTime(freq, t0);

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(freq, t0);
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.24;

    const tine = ctx.createOscillator();
    tine.type = 'sine';
    tine.frequency.setValueAtTime(freq * 4, t0);
    const tineEnv = ctx.createGain();
    tineEnv.gain.setValueAtTime(0.0001, t0);
    tineEnv.gain.linearRampToValueAtTime(perVoice * tineBright, t0 + 0.006);
    tineEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, t0);
    filter.frequency.exponentialRampToValueAtTime(950, endTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(perVoice, t0 + 0.018);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, perVoice * 0.42), t0 + duration);
    env.gain.linearRampToValueAtTime(0.0001, endTime);

    const panner = createStereoPanner(ctx, pan);

    fund.connect(filter);
    body.connect(bodyGain);
    bodyGain.connect(filter);
    filter.connect(env);
    tine.connect(tineEnv);
    tineEnv.connect(panner);
    env.connect(panner);
    panner.connect(dest);

    fund.start(t0);
    body.start(t0);
    tine.start(t0);
    fund.stop(endTime + 0.02);
    body.stop(endTime + 0.02);
    tine.stop(t0 + 0.17);
  }
}

type PluckMode = 'chime' | 'marimba' | 'chiptune' | 'synthLead' | 'feltPiano' | 'radarPing';

function playPluck(
  ctx: AudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  mode: PluckMode,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const panner = createStereoPanner(ctx, pan);
  panner.connect(dest);

  if (mode === 'chime') {
    const endTime = startTime + duration;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 3, startTime);

    const env1 = ctx.createGain();
    env1.gain.setValueAtTime(0.0001, startTime);
    env1.gain.linearRampToValueAtTime(gain, startTime + 0.01);
    env1.gain.exponentialRampToValueAtTime(0.0001, endTime);

    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(0.0001, startTime);
    env2.gain.linearRampToValueAtTime(gain * 0.16, startTime + 0.006);
    env2.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.28, duration * 0.45));

    osc1.connect(env1);
    osc2.connect(env2);
    env1.connect(panner);
    env2.connect(panner);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(endTime + 0.02);
    osc2.stop(endTime + 0.02);
    return;
  }

  if (mode === 'marimba') {
    // Classic FM woody marimba / wind-chime bar
    const endTime = startTime + duration;
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    carrier.type = 'sine';
    mod.type = 'sine';
    carrier.frequency.setValueAtTime(freq, startTime);
    mod.frequency.setValueAtTime(freq * 3.98, startTime);

    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(freq * 1.4, startTime);
    modGain.gain.exponentialRampToValueAtTime(1, startTime + 0.055);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(panner);

    carrier.start(startTime);
    mod.start(startTime);
    carrier.stop(endTime + 0.02);
    mod.stop(startTime + 0.08);
    return;
  }

  if (mode === 'chiptune') {
    // Warm filtered 16-bit square + triangle homage to Motorola 68000 / Amiga / DE1-SoC
    const endTime = startTime + duration + 0.06;
    const sq = ctx.createOscillator();
    const tri = ctx.createOscillator();
    sq.type = 'square';
    tri.type = 'triangle';
    sq.frequency.setValueAtTime(freq, startTime);
    tri.frequency.setValueAtTime(freq, startTime);
    sq.detune.setValueAtTime(3, startTime);

    const sqMix = ctx.createGain();
    sqMix.gain.value = 0.42;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(1750, startTime);
    filter.frequency.exponentialRampToValueAtTime(820, endTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + 0.007);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.35), startTime + duration);
    env.gain.linearRampToValueAtTime(0.0001, endTime);

    sq.connect(sqMix);
    sqMix.connect(filter);
    tri.connect(filter);
    filter.connect(env);
    env.connect(panner);

    sq.start(startTime);
    tri.start(startTime);
    sq.stop(endTime + 0.02);
    tri.stop(endTime + 0.02);
    return;
  }

  if (mode === 'synthLead') {
    const endTime = startTime + duration + 0.14;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(freq, startTime);
    oscB.frequency.setValueAtTime(freq, startTime);
    oscA.detune.setValueAtTime(-6, startTime);
    oscB.detune.setValueAtTime(6, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(2200, startTime);
    filter.frequency.exponentialRampToValueAtTime(580, endTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(env);
    env.connect(panner);

    oscA.start(startTime);
    oscB.start(startTime);
    oscA.stop(endTime + 0.02);
    oscB.stop(endTime + 0.02);
    return;
  }

  if (mode === 'radarPing') {
    const endTime = startTime + duration;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(env);
    env.connect(panner);
    osc.start(startTime);
    osc.stop(endTime + 0.02);
    return;
  }

  // 'feltPiano' — warm lo-fi damped acoustic felt piano
  const endTime = startTime + duration + 0.35;
  const fund = ctx.createOscillator();
  const warm = ctx.createOscillator();
  fund.type = 'sine';
  warm.type = 'triangle';
  fund.frequency.setValueAtTime(freq, startTime);
  warm.frequency.setValueAtTime(freq * 2, startTime);
  // Subtle analog tape detune
  fund.detune.setValueAtTime(2.5, startTime);

  const warmGain = ctx.createGain();
  warmGain.gain.setValueAtTime(0.14, startTime);
  warmGain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.25);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1450, startTime);
  filter.frequency.exponentialRampToValueAtTime(620, endTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gain, startTime + 0.014);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.25), startTime + duration);
  env.gain.linearRampToValueAtTime(0.0001, endTime);

  fund.connect(filter);
  warm.connect(warmGain);
  warmGain.connect(filter);
  filter.connect(env);
  env.connect(panner);

  fund.start(startTime);
  warm.start(startTime);
  fund.stop(endTime + 0.02);
  warm.stop(endTime + 0.02);
}

function playSoftKick(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  gain: number,
  pitchStart = 112,
  pitchEnd = 42
): void {
  const endTime = startTime + 0.22;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(pitchStart, startTime);
  osc.frequency.exponentialRampToValueAtTime(pitchEnd, startTime + 0.095);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gain, startTime + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc.connect(env);
  env.connect(dest);
  osc.start(startTime);
  osc.stop(endTime + 0.02);
}

function playFilteredHat(
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  startTime: number,
  gain: number,
  freq = 6800,
  q = 2.8,
  decay = 0.032,
  pan = 0
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const offset = (startTime * 1.37) % Math.max(0.2, noiseBuf.duration - 0.2);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, startTime);
  filter.Q.value = q;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gain, startTime + 0.002);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

  const panner = createStereoPanner(ctx, pan);
  src.connect(filter);
  filter.connect(env);
  env.connect(panner);
  panner.connect(dest);

  src.start(startTime, offset, decay + 0.02);
}

function playSoftSnare(
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  startTime: number,
  gain: number
): void {
  const decay = 0.13;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const offset = (startTime * 0.91) % Math.max(0.2, noiseBuf.duration - 0.3);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2200, startTime);
  filter.Q.value = 1.1;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(gain, startTime + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);

  src.connect(filter);
  filter.connect(env);
  env.connect(dest);
  src.start(startTime, offset, decay + 0.03);

  // Warm rim/body knock
  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(210, startTime);
  body.frequency.exponentialRampToValueAtTime(125, startTime + 0.05);
  const bodyEnv = ctx.createGain();
  bodyEnv.gain.setValueAtTime(0.0001, startTime);
  bodyEnv.gain.linearRampToValueAtTime(gain * 0.45, startTime + 0.003);
  bodyEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.065);
  body.connect(bodyEnv);
  bodyEnv.connect(dest);
  body.start(startTime);
  body.stop(startTime + 0.08);
}

interface BreezeHandle {
  stop: (fadeSec: number) => void;
}

function createForestBreezeBed(
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer
): BreezeHandle {
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(520, now);
  bp.Q.value = 1.9;

  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(0.11, now);
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 210;
  lfo.connect(lfoDepth);
  lfoDepth.connect(bp.frequency);

  const bedGain = ctx.createGain();
  bedGain.gain.setValueAtTime(0.0001, now);
  bedGain.gain.linearRampToValueAtTime(0.048, now + 1.4);

  src.connect(bp);
  bp.connect(bedGain);
  bedGain.connect(dest);

  src.start(now);
  lfo.start(now);

  let stopped = false;
  return {
    stop(fadeSec: number) {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      bedGain.gain.cancelScheduledValues(t);
      bedGain.gain.setValueAtTime(Math.max(0.0001, bedGain.gain.value), t);
      bedGain.gain.linearRampToValueAtTime(0.0001, t + fadeSec);
      const stopAt = t + fadeSec + 0.05;
      try {
        src.stop(stopAt);
        lfo.stop(stopAt);
      } catch {
        // Ignore already-stopped oscillator/source
      }
    },
  };
}

/* ============================================================================
   7 DISTINCT PER-ZONE COMPOSITIONS
   ============================================================================ */

function scheduleZoneStep(
  zone: ZoneId,
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  totalStep: number,
  time: number,
  stepDur: number
): void {
  const step = totalStep % 64;
  const bar = Math.floor(step / 16); // 0..3
  const stepInBar = step % 16; // 0..15
  const cycle = Math.floor(totalStep / 64) % 2; // subtle A/B phrase variation

  switch (zone) {
    /* ------------------------------------------------------------------------
       1. HERO — "Silicon Overture" (76 BPM, Cm9 / Abmaj7 / Fm9 / G7sus4)
       ------------------------------------------------------------------------ */
    case 'hero': {
      const chords: readonly (readonly number[])[] = [
        [48, 55, 58, 62, 63], // Cm9
        [44, 51, 55, 60, 62], // Abmaj7(#11)
        [41, 48, 51, 55, 56], // Fm9
        [43, 50, 53, 60, 62], // G7sus4
      ];
      const subs = [36, 32, 41, 43];

      if (stepInBar === 0) {
        playPadChord(ctx, dest, chords[bar], time, stepDur * 15.2, {
          gain: 0.25,
          attack: 0.95,
          release: 1.5,
          cutoffStart: 760,
          cutoffPeak: 1420,
          primaryType: 'triangle',
          secondaryType: 'sawtooth',
          detuneCents: 6,
          panSpread: 0.52,
        });
      }

      // Deep warm sub pulse
      if (stepInBar === 0 || stepInBar === 10) {
        const subMidi = subs[bar] < 35 ? subs[bar] + 12 : subs[bar];
        playWarmBass(ctx, dest, subMidi, time, stepDur * (stepInBar === 0 ? 7.5 : 4.5), {
          gain: stepInBar === 0 ? 0.22 : 0.14,
          wave: 'triangle',
          cutoffStart: 180,
          cutoffPeak: 310,
          subGain: 0.22,
          attack: 0.04,
          decay: 0.35,
        });
      }

      // Glistening crystalline C minor pentatonic chimes
      const chimeMapA: Record<number, number> = {
        0: 79, // G5
        3: 75, // Eb5
        6: 72, // C5
        10: 74, // D5
        13: 70, // Bb4
      };
      const chimeMapB: Record<number, number> = {
        2: 82, // Bb5
        5: 79, // G5
        8: 75, // Eb5
        12: 74, // D5
        14: 72, // C5
      };
      const chimeNote = (cycle === 0 ? chimeMapA : chimeMapB)[stepInBar];
      if (chimeNote !== undefined) {
        const transpose = bar === 1 ? -2 : bar === 2 ? -4 : 0;
        const pan = ((stepInBar % 5) - 2) * 0.24;
        playPluck(ctx, dest, chimeNote + transpose, time, 1.35, 0.095, 'chime', pan);
      }
      break;
    }

    /* ------------------------------------------------------------------------
       2. VIETTEL — "Tactical Intercept" (108 BPM, D minor dramatic aerospace)
       ------------------------------------------------------------------------ */
    case 'viettel': {
      const chords: readonly (readonly number[])[] = [
        [50, 57, 64, 65], // Dm(add9)
        [46, 53, 57, 62], // Bbmaj7
        [43, 50, 53, 57], // Gm9
        [45, 52, 55, 58], // A7b9/sus
      ];
      const roots = [38, 34, 43, 45];

      if (stepInBar === 0) {
        playPadChord(ctx, dest, chords[bar], time, stepDur * 15, {
          gain: 0.22,
          attack: 0.65,
          release: 0.9,
          cutoffStart: 420,
          cutoffPeak: 1020,
          q: 1.4,
          primaryType: 'sawtooth',
          secondaryType: 'sawtooth',
          detuneCents: 9,
          panSpread: 0.48,
        });
      }

      // Driving muted 16th-note radar/sonar synth bass pulse
      const accents = [1.0, 0.35, 0.45, 0.85, 0.3, 0.72, 0.4, 0.88, 0.95, 0.32, 0.55, 0.8, 0.35, 0.68, 0.45, 0.75];
      const root = roots[bar] < 36 ? roots[bar] + 12 : roots[bar];
      const octaveBump = stepInBar === 7 || stepInBar === 15 ? 12 : stepInBar === 11 ? 7 : 0;
      const vel = accents[stepInBar];
      playWarmBass(ctx, dest, root + octaveBump, time, stepDur * 0.78, {
        gain: 0.17 * vel,
        wave: 'sawtooth',
        cutoffStart: 190,
        cutoffPeak: 420 + vel * 580,
        q: 2.8,
        subGain: stepInBar % 4 === 0 ? 0.16 : 0.06,
        attack: 0.005,
        decay: 0.095,
      });

      // Soft muted tactical kick
      if (stepInBar === 0 || stepInBar === 8 || (bar === 3 && stepInBar === 14)) {
        playSoftKick(ctx, dest, time, 0.24, 108, 41);
      }

      // Crisp filtered high-hat telemetry ticks
      if (stepInBar % 2 === 1) {
        const isAccent = stepInBar === 3 || stepInBar === 11;
        playFilteredHat(
          ctx,
          dest,
          noiseBuf,
          time,
          isAccent ? 0.07 : 0.036,
          isAccent ? 7600 : 6200,
          3.4,
          0.024,
          isAccent ? 0.28 : -0.22
        );
      }

      // Subtle radar sonar ping every 2 bars
      if (stepInBar === 4 && (bar === 0 || bar === 2)) {
        const pingMidi = bar === 0 ? (cycle === 0 ? 74 : 81) : 77; // D5 / A5 / F5
        playPluck(ctx, dest, pingMidi, time, 1.15, 0.075, 'radarPing', bar === 0 ? 0.35 : -0.35);
      }
      break;
    }

    /* ------------------------------------------------------------------------
       3. RENESAS — "3nm Velocity" (114 BPM, E minor automotive synthwave)
       ------------------------------------------------------------------------ */
    case 'renesas': {
      const chords: readonly (readonly number[])[] = [
        [52, 59, 62, 66], // Em9 fifth voicing
        [48, 55, 59, 64], // Cmaj7
        [50, 57, 59, 66], // D6/9
        [47, 54, 57, 62], // Bm7
      ];
      const roots = [40, 36, 38, 35];

      // Punchy resonant arpeggiated synthwave bassline (8th notes with octave jump)
      if (stepInBar % 2 === 0) {
        const arpOffsets = [0, 0, 12, 0, 7, 0, 12, 10];
        const idx = stepInBar / 2;
        const base = roots[bar] < 36 ? roots[bar] + 12 : roots[bar];
        const note = base + arpOffsets[idx];
        const isPop = idx === 2 || idx === 6;
        playWarmBass(ctx, dest, note, time, stepDur * 1.55, {
          gain: isPop ? 0.16 : 0.19,
          wave: 'sawtooth',
          cutoffStart: 240,
          cutoffPeak: isPop ? 1480 : 960,
          q: 4.0,
          subGain: isPop ? 0.06 : 0.18,
          attack: 0.006,
          decay: 0.13,
        });
      }

      // Warm electric-piano fifth chords on syncopated modern stabs
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 12) {
        const dur = stepInBar === 0 ? stepDur * 5.2 : stepDur * 3.6;
        playRhodesChord(ctx, dest, chords[bar], time, dur, stepInBar === 0 ? 0.21 : 0.15, 0.16);
      }

      // Crisp modern 4-on-the-floor pulse + silky snare on 2 & 4
      if (stepInBar % 4 === 0) {
        playSoftKick(ctx, dest, time, 0.25, 118, 45);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        playSoftSnare(ctx, dest, noiseBuf, time, 0.12);
      }
      if (stepInBar % 2 === 1) {
        playFilteredHat(ctx, dest, noiseBuf, time, 0.045, 7400, 2.5, 0.03, 0.18);
      }

      // Sleek velocity synth motif
      const motif: Record<number, number> =
        cycle === 0
          ? { 2: 71, 8: 76, 10: 78, 14: 79 } // B4, E5, F#5, G5
          : { 2: 76, 6: 74, 10: 71, 14: 78 }; // E5, D5, B4, F#5
      if (motif[stepInBar] !== undefined && (bar === 0 || bar === 2)) {
        playPluck(ctx, dest, motif[stepInBar], time, stepDur * 2.2, 0.085, 'synthLead', -0.32);
      }
      break;
    }

    /* ------------------------------------------------------------------------
       4. KONICA MINOLTA — "Precision Lab" (92 BPM, Fmaj7 / Dm9 Japanese electronica)
       ------------------------------------------------------------------------ */
    case 'konicaminolta': {
      const chords: readonly (readonly number[])[] = [
        [53, 57, 60, 64, 67], // Fmaj7(9)
        [50, 57, 60, 64, 65], // Dm9
        [46, 53, 57, 60, 64], // Bbmaj7(#11)
        [48, 55, 57, 62, 64], // C6/9
      ];
      const roots = [41, 38, 46, 36];

      // Warm Rhodes chords on bar downbeat and gentle echo on beat 3.5
      if (stepInBar === 0) {
        playRhodesChord(ctx, dest, chords[bar], time, stepDur * 11.5, 0.25, 0.15);
      } else if (stepInBar === 10) {
        playRhodesChord(ctx, dest, chords[bar].slice(1), time, stepDur * 4.5, 0.13, 0.1);
      }

      // Smooth warm sine bass
      if (stepInBar === 0 || stepInBar === 10) {
        playWarmBass(ctx, dest, roots[bar], time, stepDur * (stepInBar === 0 ? 7.5 : 4.2), {
          gain: 0.2,
          wave: 'sine',
          cutoffStart: 220,
          cutoffPeak: 380,
          attack: 0.015,
        });
      }

      // Delicate marimba/FM plucks in Japanese pentatonic/Lydian phrasing
      const marimbaPatterns: readonly Record<number, number>[] = [
        { 0: 72, 3: 76, 6: 79, 8: 81, 11: 79, 14: 74 },
        { 2: 77, 5: 76, 8: 72, 12: 74, 14: 76 },
        { 0: 74, 4: 76, 7: 79, 10: 81, 13: 84 },
        { 2: 79, 6: 76, 9: 74, 12: 72, 15: 76 },
      ];
      const mNote = marimbaPatterns[(bar + cycle) % 4][stepInBar];
      if (mNote !== undefined) {
        const pan = Math.sin(step * 0.9) * 0.45;
        playPluck(ctx, dest, mNote, time, 0.42, 0.11, 'marimba', pan);
      }

      // Minimal crisp precision groove
      if (stepInBar === 0 || stepInBar === 10) {
        playSoftKick(ctx, dest, time, 0.19, 96, 44);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        // Delicate wooden rim tick
        playFilteredHat(ctx, dest, noiseBuf, time, 0.055, 2900, 4.5, 0.022, -0.2);
      }
      if (stepInBar === 2 || stepInBar === 6 || stepInBar === 14) {
        playFilteredHat(ctx, dest, noiseBuf, time, 0.032, 8200, 3.0, 0.02, 0.25);
      }
      break;
    }

    /* ------------------------------------------------------------------------
       5. KOROTU — "Forest Canopy" (68 BPM, G Lydian PNW organic ambient)
       ------------------------------------------------------------------------ */
    case 'korotu': {
      const chords: readonly (readonly number[])[] = [
        [43, 50, 57, 59, 66], // Gmaj9 open fifths
        [43, 52, 57, 61, 66], // A6/9 over G (bright Lydian C#)
        [40, 47, 54, 55, 62], // Em9
        [48, 55, 59, 62, 66], // Cmaj7(#11)
      ];

      // Lush open-fifth harmonic swells
      if (stepInBar === 0) {
        playPadChord(ctx, dest, chords[bar], time, stepDur * 15.5, {
          gain: 0.26,
          attack: 1.45,
          release: 2.1,
          cutoffStart: 680,
          cutoffPeak: 1300,
          primaryType: 'sine',
          secondaryType: 'triangle',
          detuneCents: 5,
          panSpread: 0.62,
        });
      }

      // Soft grounding earth root swell
      if (stepInBar === 0) {
        const roots = [43, 43, 40, 36];
        playWarmBass(ctx, dest, roots[bar], time, stepDur * 13.5, {
          gain: 0.17,
          wave: 'sine',
          cutoffStart: 160,
          cutoffPeak: 260,
          attack: 0.45,
        });
      }

      // Soft wooden wind-chime pentatonic glisten notes at organic intervals
      const chimeStepsA: Record<number, number> = {
        2: 74, // D5
        5: 78, // F#5
        9: 81, // A5
        13: 79, // G5
      };
      const chimeStepsB: Record<number, number> = {
        3: 83, // B5
        7: 78, // F#5
        11: 76, // E5
        15: 86, // D6
      };
      const cNote = ((bar + cycle) % 2 === 0 ? chimeStepsA : chimeStepsB)[stepInBar];
      if (cNote !== undefined) {
        const pan = Math.cos(totalStep * 0.7) * 0.58;
        playPluck(ctx, dest, cNote, time, 1.05, 0.088, 'marimba', pan);
        // Whisper bell shimmer on selected chimes
        if (stepInBar === 9 || stepInBar === 3) {
          playPluck(ctx, dest, cNote + 12, time + 0.04, 1.5, 0.042, 'chime', -pan * 0.7);
        }
      }
      break;
    }

    /* ------------------------------------------------------------------------
       6. UBC — "M68K Microcomputer" (102 BPM, A minor warm 80s 16-bit ambient)
       ------------------------------------------------------------------------ */
    case 'ubc': {
      const chords: readonly (readonly number[])[] = [
        [45, 52, 55, 59, 60], // Am9
        [41, 48, 52, 55, 57], // Fmaj7
        [43, 48, 52, 55, 59], // Cmaj7/G
        [43, 50, 52, 59], // G6/Em7
      ];
      const roots = [45, 41, 36, 43];
      const arps: readonly (readonly number[])[] = [
        [69, 72, 76, 79, 83, 79, 76, 72], // Am9
        [65, 69, 72, 76, 79, 76, 72, 69], // Fmaj7
        [67, 72, 76, 79, 83, 79, 76, 72], // Cmaj7
        [67, 71, 74, 76, 79, 76, 74, 71], // G6
      ];

      // Warm analog pad underneath
      if (stepInBar === 0) {
        playPadChord(ctx, dest, chords[bar], time, stepDur * 15, {
          gain: 0.21,
          attack: 0.75,
          release: 1.1,
          cutoffStart: 700,
          cutoffPeak: 1220,
          primaryType: 'triangle',
          secondaryType: 'sawtooth',
          detuneCents: 7,
          panSpread: 0.45,
        });
      }

      // Gentle lowpass-filtered 16-bit square/triangle arpeggio
      if (stepInBar % 2 === 0) {
        const arpSeq = arps[bar];
        const arpIdx = (stepInBar / 2 + (cycle === 1 ? 2 : 0)) % arpSeq.length;
        const pan = ((arpIdx / (arpSeq.length - 1)) * 2 - 1) * 0.42;
        playPluck(ctx, dest, arpSeq[arpIdx], time, stepDur * 1.45, 0.088, 'chiptune', pan);
      }

      // Classic retro triangle bassline
      if (stepInBar === 0 || stepInBar === 4 || stepInBar === 8 || stepInBar === 12 || stepInBar === 14) {
        const note = roots[bar] + (stepInBar === 14 ? 12 : 0);
        playWarmBass(ctx, dest, note, time, stepDur * 1.8, {
          gain: 0.22,
          wave: 'triangle',
          cutoffStart: 320,
          cutoffPeak: 580,
          attack: 0.006,
        });
      }

      // Soft retro pulse groove
      if (stepInBar === 0 || stepInBar === 8) {
        playSoftKick(ctx, dest, time, 0.2, 102, 46);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        playFilteredHat(ctx, dest, noiseBuf, time, 0.055, 4200, 1.8, 0.045, 0.12);
      }
      break;
    }

    /* ------------------------------------------------------------------------
       7. CONTACT — "System Ready" (72 BPM, Cmaj9 serene lo-fi ambient)
       ------------------------------------------------------------------------ */
    case 'contact': {
      const chords: readonly (readonly number[])[] = [
        [48, 55, 59, 62, 64], // Cmaj9
        [45, 52, 55, 59, 60], // Am9
        [41, 48, 52, 55, 57], // Fmaj9
        [43, 50, 52, 57, 59], // G6/9
      ];
      const roots = [36, 45, 41, 43];

      // Velvet ambient pad resolution
      if (stepInBar === 0) {
        playPadChord(ctx, dest, chords[bar], time, stepDur * 15.2, {
          gain: 0.22,
          attack: 1.15,
          release: 1.6,
          cutoffStart: 620,
          cutoffPeak: 1080,
          primaryType: 'sine',
          secondaryType: 'triangle',
          detuneCents: 4,
          panSpread: 0.45,
        });
      }

      // Warm lo-fi felt piano broken voicings & lyrical top melody
      if (stepInBar === 0) {
        const chord = chords[bar];
        for (let i = 0; i < chord.length; i += 1) {
          playPluck(ctx, dest, chord[i], time + i * 0.032, stepDur * 8.5, 0.082, 'feltPiano', (i - 2) * 0.14);
        }
      }

      const melodyA: readonly Record<number, number>[] = [
        { 6: 76, 10: 74, 14: 71 }, // E5, D5, B4
        { 4: 72, 10: 69, 14: 67 }, // C5, A4, G4
        { 6: 72, 11: 74, 14: 76 }, // C5, D5, E5
        { 4: 74, 10: 71 }, // D5, B4
      ];
      const melodyB: readonly Record<number, number>[] = [
        { 4: 79, 10: 76, 14: 74 }, // G5, E5, D5
        { 6: 72, 12: 71 }, // C5, B4
        { 4: 69, 9: 72, 13: 76 }, // A4, C5, E5
        { 6: 74, 12: 72 }, // D5, C5
      ];
      const melNote = (cycle === 0 ? melodyA : melodyB)[bar][stepInBar];
      if (melNote !== undefined) {
        playPluck(ctx, dest, melNote, time, stepDur * 4.5, 0.105, 'feltPiano', 0.18);
      }

      // Warm gentle bass foundation
      if (stepInBar === 0) {
        playWarmBass(ctx, dest, roots[bar], time, stepDur * 10, {
          gain: 0.18,
          wave: 'sine',
          cutoffStart: 160,
          cutoffPeak: 240,
          attack: 0.04,
        });
      }

      // Ultra-gentle lo-fi heartbeat pulse & brush
      if (stepInBar === 0) {
        playSoftKick(ctx, dest, time, 0.14, 84, 42);
      }
      if (stepInBar === 8) {
        playFilteredHat(ctx, dest, noiseBuf, time, 0.028, 3200, 1.3, 0.075, -0.15);
      }
      break;
    }
  }
}

/* ============================================================================
   PER-ZONE CHANNEL & ENGINE CONTROLLER
   ============================================================================ */

interface ActiveZoneChannel {
  zone: ZoneId;
  busGain: GainNode;
  nextStepTime: number;
  stepCount: number;
  isFadingOut: boolean;
  fadeCleanupTimer: number | null;
  breeze: BreezeHandle | null;
}

class ZoneMusicEngine {
  private ctx: AudioContext | null = null;
  private preMasterBus: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserScratch: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private channels = new Map<ZoneId, ActiveZoneChannel>();
  private schedulerId: number | null = null;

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
    this.noiseBuffer = createPinkNoiseBuffer(ctx, 3.0);

    // Pre-master summing bus (receives all crossfading zone channels)
    const preMasterBus = ctx.createGain();
    preMasterBus.gain.value = 1.0;
    this.preMasterBus = preMasterBus;

    // Master Gain (controls volume & mute smoothly)
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    this.masterGain = masterGain;

    // Dry path
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.82;
    preMasterBus.connect(dryGain);
    dryGain.connect(masterGain);

    // Warm Stereo Ping-Pong Delay Bus (filtered feedback for lush depth)
    const delaySend = ctx.createGain();
    delaySend.gain.value = 0.28;
    const delayL = ctx.createDelay(1.0);
    const delayR = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.34;
    delayR.delayTime.value = 0.485;

    const delayLpfL = ctx.createBiquadFilter();
    const delayLpfR = ctx.createBiquadFilter();
    delayLpfL.type = 'lowpass';
    delayLpfR.type = 'lowpass';
    delayLpfL.frequency.value = 1850;
    delayLpfR.frequency.value = 1650;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.34;
    fbR.gain.value = 0.32;

    const delayMerger = ctx.createChannelMerger(2);
    const delayReturn = ctx.createGain();
    delayReturn.gain.value = 0.42;

    preMasterBus.connect(delaySend);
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
    delayReturn.connect(masterGain);

    // Lush Procedural Ambient Reverb Bus
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.36;
    const convolver = ctx.createConvolver();
    convolver.buffer = createWarmReverbImpulse(ctx, 2.1);

    const reverbLpf = ctx.createBiquadFilter();
    reverbLpf.type = 'lowpass';
    reverbLpf.frequency.value = 2800;

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.48;

    preMasterBus.connect(reverbSend);
    reverbSend.connect(convolver);
    convolver.connect(reverbLpf);
    reverbLpf.connect(reverbReturn);
    reverbReturn.connect(masterGain);

    // Soft DynamicsCompressor -> Analyser -> Destination
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 24;
    compressor.ratio.value = 3.8;
    compressor.attack.value = 0.014;
    compressor.release.value = 0.22;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;
    analyser.minDecibels = -88;
    analyser.maxDecibels = -18;
    this.analyser = analyser;
    this.analyserScratch = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

    masterGain.connect(compressor);
    compressor.connect(analyser);
    analyser.connect(ctx.destination);

    return ctx;
  }

  private rampMasterGain(target: number, durationSec: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const gainParam = this.masterGain.gain;
    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(gainParam.value, now);
    gainParam.linearRampToValueAtTime(Math.max(0.0001, target), now + durationSec);
  }

  private activateZoneChannel(zone: ZoneId, fadeInSec: number): void {
    if (!this.ctx || !this.preMasterBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Fade out every other channel smoothly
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
      existing.isFadingOut = false;
      existing.busGain.gain.cancelScheduledValues(now);
      existing.busGain.gain.setValueAtTime(existing.busGain.gain.value, now);
      existing.busGain.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
      if (zone === 'korotu' && !existing.breeze && !this.isMuted) {
        existing.breeze = createForestBreezeBed(this.ctx, existing.busGain, this.noiseBuffer);
      }
      return;
    }

    const busGain = this.ctx.createGain();
    busGain.gain.setValueAtTime(0.0001, now);
    busGain.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
    busGain.connect(this.preMasterBus);

    const breeze =
      zone === 'korotu' && !this.isMuted
        ? createForestBreezeBed(this.ctx, busGain, this.noiseBuffer)
        : null;

    this.channels.set(zone, {
      zone,
      busGain,
      nextStepTime: now + 0.04,
      stepCount: 0,
      isFadingOut: false,
      fadeCleanupTimer: null,
      breeze,
    });
  }

  private fadeOutAndRemoveChannel(channel: ActiveZoneChannel, fadeSec: number): void {
    if (!this.ctx) return;
    if (channel.isFadingOut) return;
    channel.isFadingOut = true;

    const now = this.ctx.currentTime;
    channel.busGain.gain.cancelScheduledValues(now);
    channel.busGain.gain.setValueAtTime(channel.busGain.gain.value, now);
    channel.busGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);

    if (channel.breeze) {
      channel.breeze.stop(fadeSec);
      channel.breeze = null;
    }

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
    if (!this.ctx || !this.noiseBuffer || !this.isPlaying) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const horizon = now + SCHEDULE_AHEAD_SECONDS;

    this.channels.forEach((channel) => {
      const bpm = ZONE_TRACKS[channel.zone].bpm;
      const stepDur = 60 / bpm / 4; // 16th note duration

      // Guard against huge catch-up bursts if browser throttled background timers
      if (channel.nextStepTime < now - 0.25) {
        channel.nextStepTime = now + 0.03;
      }

      while (channel.nextStepTime < horizon) {
        if (!this.isMuted) {
          scheduleZoneStep(
            channel.zone,
            this.ctx!,
            channel.busGain,
            this.noiseBuffer!,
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

  public async unlockAndPlay(zone: ZoneId): Promise<boolean> {
    this.currentZone = zone;
    const ctx = this.ensureAudioGraph();
    if (!ctx) {
      this.emit();
      return false;
    }

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      this.emit();
      return false;
    }

    if (ctx.state !== 'running') {
      this.emit();
      return false;
    }

    const wasPlaying = this.isPlaying;
    this.isPlaying = true;
    this.isMuted = false;

    this.activateZoneChannel(zone, wasPlaying ? CROSSFADE_SECONDS : 0.75);
    this.rampMasterGain(this.volume, 0.35);
    this.startScheduler();
    this.tickScheduler();
    this.emit();
    return true;
  }

  public setZone(zone: ZoneId): void {
    if (this.currentZone === zone) return;
    this.currentZone = zone;

    if (this.isPlaying && this.ctx && this.ctx.state === 'running') {
      this.activateZoneChannel(zone, CROSSFADE_SECONDS);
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
        this.rampMasterGain(0.0001, 0.18);
        this.channels.forEach((channel) => {
          if (channel.breeze) {
            channel.breeze.stop(0.2);
            channel.breeze = null;
          }
        });
      } else {
        if (this.volume <= 0.01) {
          this.volume = DEFAULT_VOLUME;
        }
        this.rampMasterGain(this.volume, 0.24);
        const active = this.channels.get(this.currentZone);
        if (active && this.currentZone === 'korotu' && !active.breeze && this.noiseBuffer) {
          active.breeze = createForestBreezeBed(this.ctx, active.busGain, this.noiseBuffer);
        }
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
        this.rampMasterGain(0.0001, 0.12);
      }
    } else if (this.isPlaying) {
      if (this.isMuted) {
        this.isMuted = false;
        const active = this.channels.get(this.currentZone);
        if (active && this.currentZone === 'korotu' && !active.breeze && this.ctx && this.noiseBuffer) {
          active.breeze = createForestBreezeBed(this.ctx, active.busGain, this.noiseBuffer);
        }
      }
      this.rampMasterGain(clamped, 0.08);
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
      if (channel.breeze) {
        channel.breeze.stop(0.05);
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
    this.noiseBuffer = null;
    this.isPlaying = false;
    this.isMuted = false;
    this.emit();
  }
}

export const zoneMusicEngine = new ZoneMusicEngine();
