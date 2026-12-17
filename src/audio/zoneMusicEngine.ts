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
    mood: 'Drift Phonk',
    bpm: 132,
  },
  viettel: {
    title: 'Interceptor Phonk',
    mood: 'Aggressive Phonk',
    bpm: 138,
  },
  renesas: {
    title: '3nm Hyperdrive',
    mood: 'Electro EDM',
    bpm: 128,
  },
  konicaminolta: {
    title: 'Tokyo Future Bass',
    mood: 'Cyber Future Bass',
    bpm: 126,
  },
  korotu: {
    title: 'Canopy DnB',
    mood: 'Liquid Drum & Bass',
    bpm: 170,
  },
  ubc: {
    title: 'M68K Electro Phonk',
    mood: 'Chiptune Phonk',
    bpm: 134,
  },
  contact: {
    title: 'Afterglow House',
    mood: 'Progressive EDM',
    bpm: 124,
  },
};

const DEFAULT_VOLUME = 0.42;
const CROSSFADE_SECONDS = 0.95;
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

/* ============================================================================
   PRECOMPUTED BUFFERS & SATURATION CURVES
   ============================================================================ */

interface SynthResources {
  whiteNoise: AudioBuffer;
  pinkNoise: AudioBuffer;
  softGlueCurve: Float32Array<ArrayBuffer>;
  cowbellDriveCurve: Float32Array<ArrayBuffer>;
  subTubeCurve: Float32Array<ArrayBuffer>;
  acidClipCurve: Float32Array<ArrayBuffer>;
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
    // Smooth knee hard clip for gritty Phonk cowbells and 303 acid lines
    curve[i] = clamp(Math.tanh(y) * 0.82 + clamp(y, -1, 1) * 0.18, -0.98, 0.98);
  }
  return curve;
}

function createWhiteNoiseBuffer(ctx: AudioContext, durationSec = 2.4): AudioBuffer {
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

function createPinkNoiseBuffer(ctx: AudioContext, durationSec = 2.4): AudioBuffer {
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
   HIGH-ENERGY PHONK & EDM PROCEDURAL SYNTHESIS VOICES
   ============================================================================ */

/**
 * Authentic pitchable TR-808 Phonk Cowbell:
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
  const drive = options?.drive ?? 1.45;
  const q = options?.q ?? 2.5;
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
  // Punchy initial metallic snap followed by iconic decaying body
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, safeGain * 0.48), startTime + Math.min(0.042, duration * 0.45));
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
 * Distorted 808 Sub Bass / Glide Bass:
 * Pitch-enveloped sine + triangle driven through asymmetric tube saturation,
 * blended with a clean phase-locked fundamental sub for club-weight low end.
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

  // Clean sub-bass fundamental layer so the 40-80Hz weight hits cleanly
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
 * Punchy Trap / EDM Kick:
 * Tight two-stage pitch-swept sine (165Hz -> 70Hz -> 46Hz) + short transient click.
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
  }
): void {
  const pitchStart = options?.pitchStart ?? 165;
  const pitchEnd = options?.pitchEnd ?? 46;
  const decay = options?.decay ?? 0.24;
  const clickGain = options?.clickGain ?? 0.28;
  const drive = options?.drive ?? 1.25;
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

  // Short crisp beater / club click transient
  if (clickGain > 0) {
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = res.whiteNoise;
    const offset = (startTime * 2.13) % Math.max(0.1, res.whiteNoise.duration - 0.1);

    const clickBp = ctx.createBiquadFilter();
    clickBp.type = 'bandpass';
    clickBp.frequency.setValueAtTime(2700, startTime);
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

type SnareStyle = 'trapClap' | 'edmSnare' | 'dnbSnare' | 'cyberSnare';

/**
 * Snappy Trap Clap / EDM Snare / Liquid DnB Snare:
 * Layered pitched drum body + micro-flammed bandpassed noise bursts + high-end crack.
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

  const isDnb = style === 'dnbSnare';
  const isCyber = style === 'cyberSnare';
  const isClap = style === 'trapClap';

  // 1. Pitched chest punch body
  const body = ctx.createOscillator();
  body.type = isDnb ? 'sine' : 'triangle';
  const bodyStart = isDnb ? 275 : isCyber ? 245 : 220;
  const bodyEnd = isDnb ? 170 : isCyber ? 132 : 118;
  const bodyDur = isDnb ? 0.085 : 0.11;
  body.frequency.setValueAtTime(bodyStart, startTime);
  body.frequency.exponentialRampToValueAtTime(bodyEnd, startTime + 0.036);

  const bodyEnv = ctx.createGain();
  const bodyLevel = isClap ? safeGain * 0.42 : isDnb ? safeGain * 0.72 : safeGain * 0.62;
  bodyEnv.gain.setValueAtTime(0.0001, startTime);
  bodyEnv.gain.linearRampToValueAtTime(bodyLevel, startTime + 0.002);
  bodyEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + bodyDur);

  body.connect(bodyEnv);
  bodyEnv.connect(panner);
  body.start(startTime);
  body.stop(startTime + bodyDur + 0.02);

  // 2. Micro-flam clap bursts (gives unmistakable snappy Trap/EDM clap smack)
  const flamOffsets = isClap ? [0, 0.01, 0.021] : isCyber ? [0, 0.009] : [0];
  for (let i = 0; i < flamOffsets.length; i += 1) {
    const t0 = startTime + flamOffsets[i];
    const isLast = i === flamOffsets.length - 1;
    const burstDecay = isLast ? (isCyber ? 0.21 : isDnb ? 0.12 : 0.155) : 0.022;

    const src = ctx.createBufferSource();
    src.buffer = res.whiteNoise;
    const offset = ((startTime + i * 0.19) * 1.43) % Math.max(0.2, res.whiteNoise.duration - 0.3);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(isDnb ? 950 : 720, t0);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isDnb ? 2450 : isCyber ? 2100 : 1680, t0);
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

  // 3. Crisp sizzle top crack
  const crackSrc = ctx.createBufferSource();
  crackSrc.buffer = res.whiteNoise;
  const crackOffset = (startTime * 3.17) % Math.max(0.2, res.whiteNoise.duration - 0.2);
  const crackHp = ctx.createBiquadFilter();
  crackHp.type = 'highpass';
  crackHp.frequency.setValueAtTime(4200, startTime);

  const crackEnv = ctx.createGain();
  const crackDecay = isCyber ? 0.14 : isDnb ? 0.08 : 0.075;
  crackEnv.gain.setValueAtTime(0.0001, startTime);
  crackEnv.gain.linearRampToValueAtTime(safeGain * 0.34, startTime + 0.0015);
  crackEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + crackDecay);

  crackSrc.connect(crackHp);
  crackHp.connect(crackEnv);
  crackEnv.connect(panner);
  crackSrc.start(startTime, crackOffset, crackDecay + 0.02);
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
  const offset = (startTime * 2.71) % Math.max(0.2, res.whiteNoise.duration - 0.35);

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
  sidechainDepth?: number; // 0..0.95 rhythmic beat ducking
  cutoffStart?: number;
  cutoffPeak?: number;
  q?: number;
  detuneSpread?: number;
  voices?: number; // 3..5 detuned saw voices per note
  attack?: number;
  release?: number;
  panSpread?: number;
  wobbleRateHz?: number;
}

/**
 * Sidechain-Pumped EDM Supersaw Chords:
 * 3-5 detuned sawtooth oscillators per note -> HPF (clean low end) -> resonant LPF envelope ->
 * rhythmic beat-locked sidechain pumping gain envelope!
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
  const detuneSpread = opts.detuneSpread ?? 20;
  const attack = opts.attack ?? 0.015;
  const release = opts.release ?? 0.18;
  const endTime = startTime + duration + release;
  const panSpread = opts.panSpread ?? 0.68;
  const sidechainDepth = clamp(opts.sidechainDepth ?? 0.72, 0, 0.94);

  const chordBus = ctx.createGain();
  chordBus.gain.value = 1;

  // Highpass out below 150Hz so kick & 808 sub stay massive and uncluttered
  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.setValueAtTime(155, startTime);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.Q.value = opts.q ?? 1.4;
  const cutStart = Math.max(220, opts.cutoffStart ?? 900);
  const cutPeak = Math.max(400, opts.cutoffPeak ?? 5200);
  lpf.frequency.setValueAtTime(cutStart, startTime);
  lpf.frequency.exponentialRampToValueAtTime(cutPeak, startTime + Math.min(duration * 0.45, attack + 0.09));
  lpf.frequency.exponentialRampToValueAtTime(Math.max(280, cutPeak * 0.55), endTime);

  // Optional Future Bass filter flutter LFO
  let wobbleLfo: OscillatorNode | null = null;
  if (opts.wobbleRateHz && opts.wobbleRateHz > 0) {
    wobbleLfo = ctx.createOscillator();
    wobbleLfo.type = 'sine';
    wobbleLfo.frequency.setValueAtTime(opts.wobbleRateHz, startTime);
    const wobbleDepth = ctx.createGain();
    wobbleDepth.gain.value = Math.min(1800, cutPeak * 0.34);
    wobbleLfo.connect(wobbleDepth);
    wobbleDepth.connect(lpf.frequency);
    wobbleLfo.start(startTime);
    wobbleLfo.stop(endTime + 0.02);
  }

  // Main chord amp envelope
  const ampEnv = ctx.createGain();
  const safeGain = Math.max(0.001, opts.gain);
  ampEnv.gain.setValueAtTime(0.0001, startTime);
  ampEnv.gain.linearRampToValueAtTime(safeGain, startTime + attack);
  ampEnv.gain.setValueAtTime(safeGain * 0.92, startTime + duration);
  ampEnv.gain.linearRampToValueAtTime(0.0001, endTime);

  // Sidechain pumping ducking node synced to beatDur
  const pumpGain = ctx.createGain();
  pumpGain.gain.setValueAtTime(1.0, startTime);
  if (sidechainDepth > 0.02 && opts.beatDur > 0.08) {
    const duckFloor = Math.max(0.06, 1 - sidechainDepth);
    const recoverTime = opts.beatDur * 0.54;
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
      const ratio = voiceCount > 1 ? (v / (voiceCount - 1)) * 2 - 1 : 0; // -1..+1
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
 * Bouncy Future House / Electro FM Slap Bass:
 * Sine carrier + 2x harmonic FM modulator with fast percussive index decay + sub body.
 */
function playFmSlapBass(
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
  const endTime = startTime + duration + 0.045;
  const safeGain = Math.max(0.001, gain);

  const carrier = ctx.createOscillator();
  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(freq, startTime);

  const mod = ctx.createOscillator();
  mod.type = 'triangle';
  mod.frequency.setValueAtTime(freq * 2, startTime);

  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(freq * (2.6 + accent * 2.1), startTime);
  modGain.gain.exponentialRampToValueAtTime(Math.max(10, freq * 0.25), startTime + Math.min(0.11, duration * 0.8));

  const sawLayer = ctx.createOscillator();
  sawLayer.type = 'sawtooth';
  sawLayer.frequency.setValueAtTime(freq, startTime);
  const sawMix = ctx.createGain();
  sawMix.gain.value = 0.24;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 2.6;
  filter.frequency.setValueAtTime(1650 + accent * 1200, startTime);
  filter.frequency.exponentialRampToValueAtTime(240, startTime + Math.min(0.14, duration));

  const shaper = ctx.createWaveShaper();
  shaper.curve = res.softGlueCurve;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.004);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, safeGain * 0.52), startTime + duration);
  env.gain.linearRampToValueAtTime(0.0001, endTime);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(filter);
  sawLayer.connect(sawMix);
  sawMix.connect(filter);
  filter.connect(shaper);
  shaper.connect(env);
  env.connect(dest);

  carrier.start(startTime);
  mod.start(startTime);
  sawLayer.start(startTime);
  carrier.stop(endTime + 0.02);
  mod.stop(endTime + 0.02);
  sawLayer.stop(endTime + 0.02);
}

/**
 * Gritty TB-303 Acid Bassline:
 * Saw/Square oscillator with slide + high-Q resonant filter zap + acid hard-clip saturation.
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
  filter.frequency.setValueAtTime(accent ? 3400 : 1650, startTime);
  filter.frequency.exponentialRampToValueAtTime(accent ? 320 : 210, startTime + Math.min(0.16, duration * 0.95));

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
 * Warm Rolling Liquid DnB Reese Bass:
 * 3 detuned sawtooth oscillators + clean sub sine -> sweeping warm resonant lowpass + soft tube glue.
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

  const detunes = [-17, 0, 17];
  const sawSum = ctx.createGain();
  sawSum.gain.value = 0.45;

  for (let i = 0; i < detunes.length; i += 1) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.detune.setValueAtTime(detunes[i], startTime);
    if (glideFromMidi !== undefined) {
      osc.frequency.setValueAtTime(fromFreq, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.09);
    } else {
      osc.frequency.setValueAtTime(freq, startTime);
    }
    osc.connect(sawSum);
    osc.start(startTime);
    osc.stop(endTime + 0.02);
  }

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 2.2;
  filter.frequency.setValueAtTime(260, startTime);
  filter.frequency.exponentialRampToValueAtTime(720, startTime + Math.min(0.28, duration * 0.45));
  filter.frequency.exponentialRampToValueAtTime(220, endTime);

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

  // Clean low sub-sine reinforcement
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  const subFreq = freq > 72 ? freq * 0.5 : freq;
  const subFromFreq = fromFreq > 72 ? fromFreq * 0.5 : fromFreq;
  if (glideFromMidi !== undefined) {
    sub.frequency.setValueAtTime(subFromFreq, startTime);
    sub.frequency.exponentialRampToValueAtTime(subFreq, startTime + 0.09);
  } else {
    sub.frequency.setValueAtTime(subFreq, startTime);
  }
  const subEnv = ctx.createGain();
  subEnv.gain.setValueAtTime(0.0001, startTime);
  subEnv.gain.linearRampToValueAtTime(safeGain * 0.65, startTime + 0.014);
  subEnv.gain.setValueAtTime(safeGain * 0.6, startTime + duration);
  subEnv.gain.linearRampToValueAtTime(0.0001, endTime);

  sub.connect(subEnv);
  subEnv.connect(dest);
  sub.start(startTime);
  sub.stop(endTime + 0.02);
}

type LeadPluckStyle = 'edmPluck' | 'futureArp' | 'chiptuneLead' | 'forestBell' | 'darkStab';

/**
 * Bright EDM Pluck / Glittering Future Arp / 16-Bit M68K Chiptune Lead / Organic Forest Bell / Dark Phonk Stab
 */
function playEdmLeadPluck(
  ctx: AudioContext,
  dest: AudioNode,
  midi: number,
  startTime: number,
  duration: number,
  gain: number,
  style: LeadPluckStyle,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const safeGain = Math.max(0.001, gain);
  const panner = createStereoPanner(ctx, pan);
  panner.connect(dest);

  if (style === 'chiptuneLead') {
    // High-voltage Motorola 68K dual square-wave arpeggio / lead
    const endTime = startTime + duration + 0.035;
    const sq1 = ctx.createOscillator();
    const sq2 = ctx.createOscillator();
    sq1.type = 'square';
    sq2.type = 'square';
    sq1.frequency.setValueAtTime(freq, startTime);
    sq2.frequency.setValueAtTime(freq, startTime);
    sq1.detune.setValueAtTime(-5, startTime);
    sq2.detune.setValueAtTime(6, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(4800, startTime);
    filter.frequency.exponentialRampToValueAtTime(1650, endTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeGain, startTime + 0.003);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, safeGain * 0.42), startTime + duration);
    env.gain.linearRampToValueAtTime(0.0001, endTime);

    sq1.connect(filter);
    sq2.connect(filter);
    filter.connect(env);
    env.connect(panner);

    sq1.start(startTime);
    sq2.start(startTime);
    sq1.stop(endTime + 0.02);
    sq2.stop(endTime + 0.02);
    return;
  }

  if (style === 'forestBell') {
    // Uplifting organic Liquid DnB forest marimba-bell pluck
    const endTime = startTime + duration + 0.22;
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    carrier.type = 'sine';
    mod.type = 'sine';
    shimmer.type = 'triangle';

    carrier.frequency.setValueAtTime(freq, startTime);
    mod.frequency.setValueAtTime(freq * 3.0, startTime);
    shimmer.frequency.setValueAtTime(freq * 2.0, startTime);

    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(freq * 1.6, startTime);
    modGain.gain.exponentialRampToValueAtTime(1, startTime + 0.048);

    const shimmerEnv = ctx.createGain();
    shimmerEnv.gain.setValueAtTime(0.0001, startTime);
    shimmerEnv.gain.linearRampToValueAtTime(safeGain * 0.24, startTime + 0.004);
    shimmerEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.24, duration * 0.85));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeGain, startTime + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    shimmer.connect(shimmerEnv);
    env.connect(panner);
    shimmerEnv.connect(panner);

    carrier.start(startTime);
    mod.start(startTime);
    shimmer.start(startTime);
    carrier.stop(endTime + 0.02);
    mod.stop(startTime + 0.07);
    shimmer.stop(endTime + 0.02);
    return;
  }

  if (style === 'futureArp') {
    // Glittering Tokyo J-Electronic bell-saw hybrid arpeggio
    const endTime = startTime + duration + 0.14;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(freq, startTime);
    oscB.frequency.setValueAtTime(freq * 2, startTime);
    oscA.detune.setValueAtTime(7, startTime);

    const bGain = ctx.createGain();
    bGain.gain.value = 0.36;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.0;
    filter.frequency.setValueAtTime(6400, startTime);
    filter.frequency.exponentialRampToValueAtTime(1250, endTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeGain, startTime + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    oscA.connect(filter);
    oscB.connect(bGain);
    bGain.connect(filter);
    filter.connect(env);
    env.connect(panner);

    oscA.start(startTime);
    oscB.start(startTime);
    oscA.stop(endTime + 0.02);
    oscB.stop(endTime + 0.02);
    return;
  }

  if (style === 'darkStab') {
    // Haunting dark Phonk brass/synth minor stab
    const endTime = startTime + duration + 0.24;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq, startTime);
    osc1.detune.setValueAtTime(-12, startTime);
    osc2.detune.setValueAtTime(12, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(1650, startTime);
    filter.frequency.exponentialRampToValueAtTime(420, endTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(safeGain, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    env.connect(panner);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(endTime + 0.02);
    osc2.stop(endTime + 0.02);
    return;
  }

  // 'edmPluck' — bright punchy festival EDM / Progressive House synth pluck
  const endTime = startTime + duration + 0.16;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc3 = ctx.createOscillator();
  osc1.type = 'sawtooth';
  osc2.type = 'sawtooth';
  osc3.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, startTime);
  osc2.frequency.setValueAtTime(freq, startTime);
  osc3.frequency.setValueAtTime(freq * 2, startTime);
  osc1.detune.setValueAtTime(-10, startTime);
  osc2.detune.setValueAtTime(10, startTime);

  const octGain = ctx.createGain();
  octGain.gain.value = 0.22;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 2.4;
  filter.frequency.setValueAtTime(5800, startTime);
  filter.frequency.exponentialRampToValueAtTime(640, startTime + Math.min(0.22, duration + 0.08));

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(safeGain, startTime + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc1.connect(filter);
  osc2.connect(filter);
  osc3.connect(octGain);
  octGain.connect(filter);
  filter.connect(env);
  env.connect(panner);

  osc1.start(startTime);
  osc2.start(startTime);
  osc3.start(startTime);
  osc1.stop(endTime + 0.02);
  osc2.stop(endTime + 0.02);
  osc3.stop(endTime + 0.02);
}

/**
 * Supersonic Laser / EDM Riser / Downbeat Crash FX for Bar 4 builds & Bar 1 drops
 */
function playFxEvent(
  ctx: AudioContext,
  dest: AudioNode,
  res: SynthResources,
  startTime: number,
  duration: number,
  gain: number,
  kind: 'riser' | 'laser' | 'crash'
): void {
  const safeGain = Math.max(0.001, gain);

  if (kind === 'laser') {
    const endTime = startTime + duration;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2400, startTime);
    osc.frequency.exponentialRampToValueAtTime(110, endTime);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(2200, startTime);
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
    src.start(startTime, 0.1, duration + 0.04);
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
  noiseEnv.gain.exponentialRampToValueAtTime(safeGain, endTime - 0.012);
  noiseEnv.gain.linearRampToValueAtTime(0.0001, endTime + 0.01);

  src.connect(bp);
  bp.connect(noiseEnv);
  noiseEnv.connect(dest);
  src.start(startTime, 0.05, duration + 0.04);

  const pitchOsc = ctx.createOscillator();
  pitchOsc.type = 'sawtooth';
  pitchOsc.frequency.setValueAtTime(220, startTime);
  pitchOsc.frequency.exponentialRampToValueAtTime(880, endTime);

  const pLpf = ctx.createBiquadFilter();
  pLpf.type = 'lowpass';
  pLpf.frequency.setValueAtTime(1800, startTime);

  const pEnv = ctx.createGain();
  pEnv.gain.setValueAtTime(0.0001, startTime);
  pEnv.gain.exponentialRampToValueAtTime(safeGain * 0.45, endTime - 0.012);
  pEnv.gain.linearRampToValueAtTime(0.0001, endTime + 0.01);

  pitchOsc.connect(pLpf);
  pLpf.connect(pEnv);
  pEnv.connect(dest);
  pitchOsc.start(startTime);
  pitchOsc.stop(endTime + 0.02);
}

/* ============================================================================
   7 DISTINCT PHONK & EDM 4-BAR COMPOSITIONS (64-STEP LOOPS + A/B PHRASING)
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
       1. HERO — "Silicon Phonk" (Drift Phonk, 132 BPM, F minor)
       Iconic dark Memphis/Drift Phonk cowbell hook, clipped 808 bass slides,
       punchy kick + trap snare, 16th/32nd hat rolls, dark minor stab pad.
       ------------------------------------------------------------------------ */
    case 'hero': {
      // Bar 1 crash on cycle turn
      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.72, 0.16, 'crash');
      }

      // Dark minor stab pad underneath (Fm -> Dbmaj7 -> Bbm -> C7b9)
      if (stepInBar === 0) {
        const darkChords: readonly (readonly number[])[] = [
          [48, 53, 56, 60], // Fm
          [49, 53, 56, 61], // Dbmaj7
          [46, 53, 58, 61], // Bbm
          [48, 52, 55, 61], // C7b9
        ];
        const chord = darkChords[bar];
        for (let i = 0; i < chord.length; i += 1) {
          playEdmLeadPluck(
            ctx,
            dest,
            chord[i],
            time,
            stepDur * 7.5,
            0.055,
            'darkStab',
            ((i / (chord.length - 1)) * 2 - 1) * 0.5
          );
        }
      }

      // Iconic Drift Phonk TR-808 Cowbell Melody (catchy Memphis syncopation)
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
        playPhonkCowbell(ctx, dest, res, cowNote, time, stepDur * (isAccent ? 1.8 : 1.35), isAccent ? 0.34 : 0.27, {
          pan: (stepInBar % 4 === 0 ? -0.14 : 0.14),
          drive: 1.55,
          q: 2.6,
        });
      }

      // Heavy Clipped 808 Sub Bass with Iconic Octave Slides
      const bassNotes: Record<number, { midi: number; dur: number; glideFrom?: number }> =
        bar === 0
          ? {
              0: { midi: 29, dur: 5.5 }, // F1 booming sub
              6: { midi: 29, dur: 3.5 },
              10: { midi: 41, dur: 2.5, glideFrom: 29 }, // F1 -> F2 slide!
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
                  10: { midi: 46, dur: 2.2, glideFrom: 34 }, // Bb1 -> Bb2 slide!
                  14: { midi: 34, dur: 1.8 },
                }
              : {
                  0: { midi: 36, dur: 5.5 }, // C2
                  6: { midi: 36, dur: 3.2 },
                  10: { midi: 31, dur: 2.5 }, // G1
                  13: { midi: 48, dur: 2.4, glideFrom: 36 }, // dramatic bar-4 C2->C3 slide!
                };
      const bEv = bassNotes[stepInBar];
      if (bEv) {
        play808Bass(ctx, dest, res, bEv.midi, time, stepDur * bEv.dur, {
          gain: 0.42,
          drive: 2.2,
          cutoff: 540,
          glideFromMidi: bEv.glideFrom,
          glideTime: stepDur * 0.85,
          cleanSubMix: 0.46,
        });
      }

      // Hard-hitting Drift Phonk Kick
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

      // Snappy Trap Clap / Snare on 2 & 4 + Bar 4 fill
      if (stepInBar === 4 || stepInBar === 12) {
        playTrapClapSnare(ctx, dest, res, time, 0.34, 'trapClap');
      } else if (bar === 3 && stepInBar === 15) {
        playTrapClapSnare(ctx, dest, res, time, 0.25, 'trapClap', 0.15);
      }

      // Crisp 16th Hi-Hats & 32nd-note Trap Rolls
      if (stepInBar === 7 && (bar === 0 || bar === 2)) {
        playTrapHatRoll(ctx, dest, res, time, stepDur * 1.0, 3, 0.14, -1400);
      } else if (stepInBar === 14 && (bar === 1 || bar === 3)) {
        playTrapHatRoll(ctx, dest, res, time, stepDur * 2.0, bar === 3 ? 6 : 4, 0.15, -2200);
      } else if (!(bar === 3 && stepInBar === 15)) {
        const isOffbeat = stepInBar % 4 === 2;
        playHiHat(ctx, dest, res, time, isOffbeat ? 0.13 : stepInBar % 2 === 0 ? 0.095 : 0.065, {
          open: stepInBar === 14 && bar === 0,
          freq: isOffbeat ? 9600 : 8800,
          pan: (stepInBar % 2 === 0 ? -1 : 1) * 0.18,
        });
      }
      break;
    }

    /* ------------------------------------------------------------------------
       2. VIETTEL — "Interceptor Phonk" (Aggressive Phonk, 138 BPM, D Phrygian)
       Relentless distorted 808 sub drops, piercing twin-harmony cowbell hook,
       aggressive kick/clap, supersonic laser/riser fill on bar 4.
       ------------------------------------------------------------------------ */
    case 'viettel': {
      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.75, 0.2, 'crash');
      }

      // Piercing Twin-Harmony 808 Cowbell Hook (melody + fifth/third harmony L/R)
      const leadBars: readonly Record<number, [number, number]>[] = [
        // [leadMidi, harmonyMidi]
        {
          0: [74, 81], // D5 + A5
          2: [74, 81],
          3: [75, 82], // Eb5 + Bb5
          6: [77, 81], // F5 + A5
          8: [81, 74], // A5 + D5
          10: [79, 74],
          12: [77, 74],
          14: [75, 70],
        },
        {
          0: [75, 82], // Eb5 + Bb5
          3: [74, 81], // D5 + A5
          6: [70, 77], // Bb4 + F5
          8: [74, 81],
          11: [75, 82],
          13: [77, 84],
          14: [79, 86],
        },
        {
          0: [82, 74], // Bb5 + D5
          2: [81, 74],
          4: [77, 70],
          6: [75, 69],
          8: [74, 69],
          10: [77, 70],
          12: [81, 74],
          14: [82, 75],
        },
        {
          0: [81, 74],
          2: [81, 74],
          4: [79, 72],
          6: [77, 70],
          8: [75, 69],
          10: [74, 69],
        },
      ];
      const pair = leadBars[bar][stepInBar];
      if (pair) {
        const octShift = cycle === 1 && bar === 2 ? 12 : 0;
        playPhonkCowbell(ctx, dest, res, pair[0] + octShift, time, stepDur * 1.45, 0.31, {
          pan: -0.26,
          drive: 1.85,
          bright: 7200,
          q: 2.8,
        });
        playPhonkCowbell(ctx, dest, res, pair[1], time, stepDur * 1.35, 0.21, {
          pan: 0.26,
          drive: 1.65,
          bright: 6400,
          q: 2.5,
        });
      }

      // Brutal Distorted 808 Sub Drops
      if (bar === 0) {
        if (stepInBar === 0) {
          play808Bass(ctx, dest, res, 38, time, stepDur * 5.6, { gain: 0.44, drive: 2.6, cutoff: 640 }); // D2
        } else if (stepInBar === 6) {
          play808Bass(ctx, dest, res, 45, time, stepDur * 1.9, { gain: 0.38, drive: 2.4, cutoff: 700, glideFromMidi: 38 });
        } else if (stepInBar === 8) {
          play808Bass(ctx, dest, res, 38, time, stepDur * 5.2, { gain: 0.44, drive: 2.6, cutoff: 640 });
        } else if (stepInBar === 14) {
          play808Bass(ctx, dest, res, 39, time, stepDur * 1.9, { gain: 0.4, drive: 2.5, cutoff: 660 }); // Eb2
        }
      } else if (bar === 1) {
        if (stepInBar === 0) {
          play808Bass(ctx, dest, res, 39, time, stepDur * 5.5, { gain: 0.44, drive: 2.6, cutoff: 640 }); // Eb2
        } else if (stepInBar === 6) {
          play808Bass(ctx, dest, res, 46, time, stepDur * 1.9, { gain: 0.39, drive: 2.4, cutoff: 720, glideFromMidi: 39 });
        } else if (stepInBar === 8 || stepInBar === 11) {
          play808Bass(ctx, dest, res, 38, time, stepDur * (stepInBar === 8 ? 2.8 : 4.5), { gain: 0.43, drive: 2.6, cutoff: 620 });
        }
      } else if (bar === 2) {
        if (stepInBar === 0) {
          play808Bass(ctx, dest, res, 34, time, stepDur * 5.6, { gain: 0.45, drive: 2.6, cutoff: 620 }); // Bb1
        } else if (stepInBar === 6) {
          play808Bass(ctx, dest, res, 41, time, stepDur * 1.9, { gain: 0.38, drive: 2.4, cutoff: 680, glideFromMidi: 34 });
        } else if (stepInBar === 8) {
          play808Bass(ctx, dest, res, 31, time, stepDur * 5.5, { gain: 0.46, drive: 2.6, cutoff: 580 }); // G1
        } else if (stepInBar === 14) {
          play808Bass(ctx, dest, res, 33, time, stepDur * 1.9, { gain: 0.42, drive: 2.5, cutoff: 620 }); // A1
        }
      } else {
        // Bar 4: relentless sub drops + downward interceptor dive on step 8!
        if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6) {
          play808Bass(ctx, dest, res, 33, time, stepDur * 2.5, { gain: 0.44, drive: 2.7, cutoff: 680 }); // A1
        } else if (stepInBar === 8) {
          play808Bass(ctx, dest, res, 45, time, stepDur * 6.5, {
            gain: 0.44,
            drive: 2.8,
            cutoff: 760,
            pitchDropEndMidi: 26, // Supersonic D1 sub dive!
          });
        }
      }

      // Aggressive Brazilian/Drift Phonk Kick Pattern
      const isKick =
        bar < 3
          ? stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 11 || stepInBar === 14
          : stepInBar === 0 || stepInBar === 4 || stepInBar === 8 || stepInBar === 10 || stepInBar === 12 || stepInBar === 14 || stepInBar === 15;
      if (isKick) {
        playPunchyKick(ctx, dest, res, time, 0.58, {
          pitchStart: 180,
          pitchEnd: 48,
          decay: 0.2,
          clickGain: 0.36,
          drive: 1.45,
        });
      }

      // Aggressive Clap/Snare + Bar 4 Buildup Fill
      if (bar < 3 && (stepInBar === 4 || stepInBar === 12)) {
        playTrapClapSnare(ctx, dest, res, time, 0.38, 'trapClap');
      } else if (bar === 3) {
        if (stepInBar === 4 || stepInBar === 12 || stepInBar === 13 || stepInBar === 14 || stepInBar === 15) {
          const ramp = stepInBar >= 12 ? 0.26 + (stepInBar - 12) * 0.05 : 0.36;
          playTrapClapSnare(ctx, dest, res, time, ramp, 'edmSnare');
        }
      }

      // Supersonic Laser + Riser Fill on Bar 4!
      if (bar === 3 && stepInBar === 8) {
        playFxEvent(ctx, dest, res, time, stepDur * 7.8, 0.22, 'riser');
      }
      if (bar === 3 && stepInBar === 10) {
        playFxEvent(ctx, dest, res, time, stepDur * 3.2, 0.24, 'laser');
      }

      // Slicing Metallic Hi-Hats & Rapid Rolls
      if (bar < 3 && stepInBar === 15) {
        playTrapHatRoll(ctx, dest, res, time, stepDur, 3, 0.15, -1800);
      } else if (stepInBar % 2 === 0 || stepInBar === 7 || stepInBar === 11) {
        playHiHat(ctx, dest, res, time, stepInBar % 4 === 2 ? 0.13 : 0.085, {
          freq: 10200,
          decay: stepInBar === 14 ? 0.08 : 0.025,
          pan: (stepInBar % 4 === 2 ? 0.22 : -0.22),
        });
      }
      break;
    }

    /* ------------------------------------------------------------------------
       3. RENESAS — "3nm Hyperdrive" (Electro EDM, 128 BPM, E minor)
       Pounding 4-on-the-floor kick, sidechain-pumped supersaw chords,
       bouncy FM slap bassline, euphoric synth lead arp, crisp offbeat hats.
       ------------------------------------------------------------------------ */
    case 'renesas': {
      const chords: readonly (readonly number[])[] = [
        [52, 59, 64, 67], // Em
        [48, 55, 60, 64], // C
        [50, 57, 62, 66], // D
        [47, 54, 59, 62], // Bm
      ];
      const bassRoots = [40, 36, 38, 35]; // E2, C2, D2, B1

      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.85, 0.18, 'crash');
      }

      // Sidechain-Pumped 5-Voice Festival Supersaw Chords!
      if (stepInBar === 0) {
        playSupersawChord(ctx, dest, chords[bar], time, stepDur * 15.6, {
          gain: 0.27,
          beatDur,
          sidechainDepth: 0.82,
          cutoffStart: 1200,
          cutoffPeak: 4800,
          q: 1.5,
          voices: 5,
          detuneSpread: 22,
          attack: 0.014,
          release: 0.16,
        });
      }

      // Bouncy Future House / Electro FM Slap Bassline
      const slapPattern: Record<number, { offset: number; accent: number; dur: number }> = {
        0: { offset: 0, accent: 0.85, dur: 1.6 },
        2: { offset: 0, accent: 0.65, dur: 0.9 },
        3: { offset: 12, accent: 1.0, dur: 1.8 },
        6: { offset: 7, accent: 0.8, dur: 1.6 },
        8: { offset: 0, accent: 0.9, dur: 1.6 },
        10: { offset: 0, accent: 0.65, dur: 0.9 },
        11: { offset: 12, accent: 1.0, dur: 1.8 },
        14: { offset: 10, accent: 0.9, dur: 1.7 },
      };
      const slap = slapPattern[stepInBar];
      if (slap) {
        playFmSlapBass(
          ctx,
          dest,
          res,
          bassRoots[bar] + slap.offset,
          time,
          stepDur * slap.dur,
          0.34,
          slap.accent
        );
      }

      // Euphoric EDM Synth Lead Melody + Shimmering High Arp
      const leadMelodyA: readonly Record<number, number>[] = [
        { 0: 76, 3: 79, 6: 81, 8: 83, 12: 79, 14: 78 }, // E5 G5 A5 B5 G5 F#5
        { 0: 76, 3: 79, 6: 83, 8: 84, 11: 83, 14: 79 }, // E5 G5 B5 C6 B5 G5
        { 0: 78, 3: 81, 6: 83, 8: 86, 12: 83, 14: 81 }, // F#5 A5 B5 D6 B5 A5
        { 0: 79, 3: 78, 6: 76, 8: 74, 11: 76, 14: 78 }, // G5 F#5 E5 D5 E5 F#5
      ];
      const leadMelodyB: readonly Record<number, number>[] = [
        { 0: 83, 2: 83, 4: 84, 6: 83, 8: 79, 10: 76, 12: 79, 14: 83 },
        { 0: 84, 3: 83, 6: 79, 8: 76, 10: 79, 12: 83, 14: 84 },
        { 0: 86, 2: 86, 4: 83, 6: 81, 8: 78, 10: 81, 12: 83, 14: 86 },
        { 0: 83, 3: 81, 6: 79, 8: 78, 10: 79, 12: 81, 14: 83 },
      ];
      const lNote = (cycle === 0 ? leadMelodyA : leadMelodyB)[bar][stepInBar];
      if (lNote !== undefined) {
        playEdmLeadPluck(
          ctx,
          dest,
          lNote,
          time,
          stepDur * 1.9,
          0.22,
          'edmPluck',
          Math.sin(step * 0.7) * 0.34
        );
      }

      // Pounding 4-on-the-floor Club Kick
      if (stepInBar % 4 === 0) {
        playPunchyKick(ctx, dest, res, time, 0.56, {
          pitchStart: 175,
          pitchEnd: 47,
          decay: 0.23,
          clickGain: 0.34,
          drive: 1.3,
        });
      }

      // Crisp EDM Clap on 2 & 4 + Bar 4 Snare Buildup & Riser
      if (stepInBar === 4 || stepInBar === 12) {
        playTrapClapSnare(ctx, dest, res, time, 0.33, 'edmSnare');
      }
      if (bar === 3 && stepInBar === 8) {
        playFxEvent(ctx, dest, res, time, stepDur * 7.8, 0.2, 'riser');
      }
      if (bar === 3 && (stepInBar === 10 || stepInBar === 13 || stepInBar === 14 || stepInBar === 15)) {
        playTrapClapSnare(ctx, dest, res, time, 0.22 + (stepInBar - 10) * 0.03, 'edmSnare', (stepInBar % 2 === 0 ? -0.15 : 0.15));
      }

      // Sizzling Offbeat Open Hi-Hats + Crisp 16th Grooves
      if (stepInBar % 4 === 2) {
        playHiHat(ctx, dest, res, time, 0.15, { open: true, freq: 8600, decay: 0.16, pan: 0.22 });
      } else if (stepInBar % 2 === 1) {
        playHiHat(ctx, dest, res, time, 0.068, { freq: 9800, decay: 0.024, pan: -0.2 });
      }
      break;
    }

    /* ------------------------------------------------------------------------
       4. KONICA MINOLTA — "Tokyo Future Bass" (Cyber Future Bass, 126 BPM, F maj)
       Lush wide detuned supersaw future-bass swells, snappy cyberpunk snare,
       glittering J-electronic arpeggio hook, deep clean 808 sub.
       ------------------------------------------------------------------------ */
    case 'konicaminolta': {
      const chords: readonly (readonly number[])[] = [
        [58, 62, 65, 69, 72], // Bbmaj9
        [60, 64, 67, 72, 74], // Cadd9
        [57, 62, 65, 69, 76], // Dm9
        [57, 60, 64, 67, 72], // Am7
      ];
      const subRoots = [34, 36, 38, 33]; // Bb1, C2, D2, A1 (55-73Hz sweet spot!)

      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.85, 0.16, 'crash');
      }

      // Lush Wide Detuned Future-Bass Supersaw Swells (iconic syncopated stabs & flutter!)
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10 || (bar === 3 && stepInBar === 14)) {
        const chordDur =
          stepInBar === 0 ? stepDur * 5.4 : stepInBar === 6 ? stepDur * 3.6 : stepDur * 4.8;
        playSupersawChord(ctx, dest, chords[bar], time, chordDur, {
          gain: stepInBar === 0 ? 0.28 : 0.24,
          beatDur,
          sidechainDepth: 0.65,
          cutoffStart: 850,
          cutoffPeak: 6200,
          q: 1.6,
          voices: 5,
          detuneSpread: 26,
          attack: 0.022,
          release: 0.22,
          panSpread: 0.82,
          wobbleRateHz: stepInBar === 10 ? 7.5 : 0, // Future-bass filter shimmer swell!
        });
      }

      // Deep Clean 808 Sub Bass with Smooth Future Bass Glides
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        const subDur = stepInBar === 0 ? 5.6 : stepInBar === 6 ? 3.8 : 5.4;
        const glideFrom = stepInBar === 10 && bar === 2 ? 36 : undefined;
        const targetMidi = stepInBar === 10 && bar === 3 ? 45 : subRoots[bar];
        play808Bass(ctx, dest, res, targetMidi, time, stepDur * subDur, {
          gain: 0.39,
          drive: 1.25, // Warm, deep, clean sub
          cutoff: 290,
          cleanSubMix: 0.68,
          triangleMix: 0.18,
          glideFromMidi: glideFrom,
        });
      }

      // Glittering J-Electronic Cyber Arpeggio Hook
      const arpSeqs: readonly (readonly number[])[] = [
        [77, 81, 84, 86, 84, 81, 79, 81], // F5 A5 C6 D6 ...
        [79, 84, 86, 88, 86, 84, 81, 79], // G5 C6 D6 E6 ...
        [81, 84, 86, 89, 86, 84, 81, 77], // A5 C6 D6 F6 ...
        [84, 81, 79, 77, 79, 81, 84, 88], // C6 A5 G5 F5 ...
      ];
      const arpSteps = cycle === 0 ? [0, 2, 3, 6, 8, 10, 11, 14] : [0, 1, 3, 6, 8, 9, 11, 14];
      const arpIdx = arpSteps.indexOf(stepInBar);
      if (arpIdx !== -1) {
        const note = arpSeqs[bar][arpIdx % arpSeqs[bar].length];
        const pan = ((arpIdx % 2 === 0 ? -1 : 1) * (0.28 + (arpIdx % 3) * 0.16));
        playEdmLeadPluck(ctx, dest, note, time, stepDur * 1.65, 0.18, 'futureArp', pan);
      }

      // Half-Time Future Bass Kick & Big Snappy Cyberpunk Snare
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10 || (bar === 1 && stepInBar === 14)) {
        playPunchyKick(ctx, dest, res, time, 0.52, {
          pitchStart: 158,
          pitchEnd: 44,
          decay: 0.24,
          clickGain: 0.28,
        });
      }
      if (stepInBar === 8) {
        playTrapClapSnare(ctx, dest, res, time, 0.4, 'cyberSnare');
      } else if (bar === 3 && (stepInBar === 13 || stepInBar === 15)) {
        playTrapClapSnare(ctx, dest, res, time, 0.24, 'cyberSnare', stepInBar === 13 ? -0.25 : 0.25);
      }

      // Crisp Cyber Hats + 32nd-note Future Bass Rolls
      if (stepInBar === 7 || (bar === 3 && stepInBar === 14)) {
        playTrapHatRoll(ctx, dest, res, time, stepDur * (bar === 3 && stepInBar === 14 ? 2 : 1), 4, 0.12, 1800);
      } else if (stepInBar % 2 === 0) {
        playHiHat(ctx, dest, res, time, stepInBar === 4 || stepInBar === 12 ? 0.11 : 0.075, {
          open: stepInBar === 12 && bar === 2,
          freq: 9800,
          pan: (stepInBar % 4 === 0 ? -0.24 : 0.24),
        });
      }
      break;
    }

    /* ------------------------------------------------------------------------
       5. KOROTU — "Canopy DnB" (Liquid Drum & Bass, 170 BPM, G Lydian / Em)
       Fast energetic Liquid DnB breakbeat (kick 1 & 11, snare 5 & 13, shuffling
       ghost hats), warm rolling Reese sub-bass, uplifting forest bell melodies.
       ------------------------------------------------------------------------ */
    case 'korotu': {
      const chords: readonly (readonly number[])[] = [
        [52, 59, 62, 66, 71], // Em9
        [48, 55, 59, 64, 66], // Cmaj7(#11)
        [55, 59, 62, 66, 69], // Gmaj9
        [50, 57, 62, 64, 66], // D6/9
      ];
      const reeseRoots = [40, 36, 43, 38]; // E2, C2, G2, D2

      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.65, 0.14, 'crash');
      }

      // Lush uplifting Liquid DnB warm supersaw pad
      if (stepInBar === 0) {
        playSupersawChord(ctx, dest, chords[bar], time, stepDur * 15.5, {
          gain: 0.2,
          beatDur,
          sidechainDepth: 0.45,
          cutoffStart: 780,
          cutoffPeak: 2900,
          q: 1.1,
          voices: 3,
          detuneSpread: 16,
          attack: 0.045,
          release: 0.28,
          panSpread: 0.75,
        });
      }

      // Warm Rolling Reese Sub-Bass (glides seamlessly across the 2-step breakbeat!)
      if (stepInBar === 0) {
        const prevRoot = reeseRoots[(bar + 3) % 4];
        playReeseBass(ctx, dest, res, reeseRoots[bar], time, stepDur * 9.6, 0.36, bar > 0 ? prevRoot : undefined);
      } else if (stepInBar === 10) {
        const rollNote = bar === 3 ? 40 : reeseRoots[bar] + (bar === 1 ? 7 : 0);
        playReeseBass(ctx, dest, res, rollNote, time, stepDur * 5.6, 0.34, reeseRoots[bar]);
      }

      // Uplifting Organic Forest Bell / Pluck Melodies (G Lydian soaring hook!)
      const bellBarsA: readonly Record<number, number>[] = [
        { 0: 79, 3: 78, 6: 76, 10: 74, 14: 78 }, // G5 F#5 E5 D5 F#5
        { 0: 79, 4: 83, 6: 81, 10: 79, 14: 76 }, // G5 B5 A5 G5 E5
        { 0: 83, 3: 81, 6: 78, 10: 79, 14: 86 }, // B5 A5 F#5 G5 D6
        { 0: 83, 4: 81, 8: 78, 12: 76, 14: 78 }, // B5 A5 F#5 E5 F#5
      ];
      const bellBarsB: readonly Record<number, number>[] = [
        { 0: 86, 3: 83, 6: 81, 10: 79, 14: 78 },
        { 0: 76, 3: 79, 6: 83, 10: 86, 14: 83 },
        { 0: 88, 3: 86, 6: 83, 10: 81, 14: 79 },
        { 0: 81, 4: 83, 8: 86, 11: 83, 14: 81 },
      ];
      const bNote = (cycle === 0 ? bellBarsA : bellBarsB)[bar][stepInBar];
      if (bNote !== undefined) {
        const pan = Math.cos(step * 0.65) * 0.48;
        playEdmLeadPluck(ctx, dest, bNote, time, stepDur * 3.4, 0.23, 'forestBell', pan);
      }

      // Classic 170 BPM Liquid DnB 2-Step Breakbeat (Kick on 1 & 11 => 0 & 10; Snare on 5 & 13 => 4 & 12!)
      const isDnbKick =
        stepInBar === 0 ||
        stepInBar === 10 ||
        (bar === 3 && stepInBar === 14);
      if (isDnbKick) {
        playPunchyKick(ctx, dest, res, time, 0.54, {
          pitchStart: 185,
          pitchEnd: 52,
          decay: 0.16,
          clickGain: 0.34,
          drive: 1.25,
        });
      }

      if (stepInBar === 4 || stepInBar === 12) {
        playTrapClapSnare(ctx, dest, res, time, 0.36, 'dnbSnare');
      } else if (stepInBar === 7 || stepInBar === 9 || stepInBar === 15) {
        // Shuffling DnB ghost snare ticks!
        const ghostGain = bar === 3 && stepInBar >= 13 ? 0.24 : 0.12;
        playTrapClapSnare(ctx, dest, res, time, ghostGain, 'dnbSnare', stepInBar === 7 ? -0.2 : 0.2);
      } else if (bar === 3 && stepInBar === 13) {
        playTrapClapSnare(ctx, dest, res, time, 0.26, 'dnbSnare', -0.15);
      }

      // Fast Shuffling 170 BPM DnB Hi-Hats & Breakbeat Rides
      if (stepInBar % 2 === 0) {
        const isOffbeat = stepInBar % 4 === 2;
        playHiHat(ctx, dest, res, time, isOffbeat ? 0.125 : 0.085, {
          open: stepInBar === 6 && bar % 2 === 1,
          freq: isOffbeat ? 9600 : 8400,
          decay: isOffbeat ? 0.042 : 0.024,
          pan: isOffbeat ? 0.26 : -0.18,
        });
      } else if (stepInBar === 3 || stepInBar === 11 || stepInBar === 15) {
        playHiHat(ctx, dest, res, time, 0.055, { freq: 10800, decay: 0.018, pan: 0.3 });
      }
      break;
    }

    /* ------------------------------------------------------------------------
       6. UBC — "M68K Electro Phonk" (Chiptune Phonk, 134 BPM, A minor)
       4-on-the-floor kick, 808 cowbell trading riffs with fast Motorola 68K
       square-wave arpeggios, gritty 303 acid bassline.
       ------------------------------------------------------------------------ */
    case 'ubc': {
      const acidRoots = [33, 41, 38, 40]; // A1, F2, D2, E2

      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.72, 0.17, 'crash');
      }

      // Gritty TB-303 Acid Bassline
      const acidOffsets = [0, 0, 12, 0, 7, 0, 10, 12, 0, 0, 12, 7, 0, 10, 12, 7];
      const acidAccents = [true, false, true, false, false, false, true, false, true, false, true, false, false, true, true, false];
      const root = acidRoots[bar];
      const acidMidi = root + acidOffsets[stepInBar];
      const prevAcidMidi = stepInBar > 0 ? root + acidOffsets[stepInBar - 1] : undefined;
      const shouldSlide = stepInBar === 2 || stepInBar === 7 || stepInBar === 14;

      // Play acid line on strong rhythmic slots
      if (stepInBar !== 5 && stepInBar !== 9 && stepInBar !== 12) {
        playAcid303Bass(ctx, dest, res, acidMidi, time, stepDur * (shouldSlide ? 1.25 : 0.82), 0.29, {
          accent: acidAccents[stepInBar],
          glideFromMidi: shouldSlide ? prevAcidMidi : undefined,
          wave: bar === 2 ? 'square' : 'sawtooth',
        });
      }

      // Call-and-Response: 808 Cowbell Riffs <-> Fast Motorola 68K Square-Wave Arpeggios!
      const cowbellLeadBars: readonly Record<number, number>[] = [
        { 0: 81, 2: 81, 3: 84, 6: 83, 7: 81 }, // A5 A5 C6 B5 A5 (beats 1-2)
        { 8: 77, 10: 81, 11: 84, 14: 83 }, // F5 A5 C6 B5 (beats 3-4)
        { 0: 74, 2: 77, 3: 81, 6: 79, 7: 77 }, // D5 F5 A5 G5 F5 (beats 1-2)
        { 0: 76, 3: 79, 6: 83, 8: 88, 10: 86, 12: 83, 14: 81 }, // E5 G5 B5 E6 D6 B5 A5 (full bar climax!)
      ];
      const cowMidi = cowbellLeadBars[bar][stepInBar];
      if (cowMidi !== undefined) {
        playPhonkCowbell(ctx, dest, res, cowMidi, time, stepDur * 1.45, 0.31, {
          pan: -0.22,
          drive: 1.65,
          q: 2.6,
        });
      }

      // Blazing 16-bit M68K Square-Wave Arpeggio answering the Cowbell (and locking in on bar 4!)
      const m68kArps: readonly (readonly number[])[] = [
        [69, 72, 76, 81, 84, 81, 76, 72], // Am
        [65, 69, 72, 77, 81, 77, 72, 69], // F
        [62, 65, 69, 74, 77, 74, 69, 65], // Dm
        [64, 68, 71, 76, 80, 83, 88, 83], // E7
      ];
      const playArpNow =
        (bar === 0 && stepInBar >= 8) ||
        (bar === 1 && stepInBar < 8) ||
        (bar === 2 && stepInBar >= 8) ||
        (bar === 3 && stepInBar >= 8);
      if (playArpNow) {
        const arpArr = m68kArps[bar];
        const idx = (stepInBar + (cycle === 1 ? 2 : 0)) % arpArr.length;
        const pan = 0.25 + ((stepInBar % 4) - 1.5) * 0.14;
        playEdmLeadPluck(ctx, dest, arpArr[idx], time, stepDur * 0.85, 0.19, 'chiptuneLead', pan);
      }

      // High-Voltage 4-on-the-floor Electro-Phonk Kick
      if (stepInBar % 4 === 0 || ((bar === 1 || bar === 3) && stepInBar === 14)) {
        playPunchyKick(ctx, dest, res, time, 0.56, {
          pitchStart: 172,
          pitchEnd: 46,
          decay: 0.21,
          clickGain: 0.35,
          drive: 1.35,
        });
      }

      // Snappy Clap/Snare on 2 & 4 + Bar 4 Laser Zap
      if (stepInBar === 4 || stepInBar === 12) {
        playTrapClapSnare(ctx, dest, res, time, 0.35, 'trapClap');
      }
      if (bar === 3 && stepInBar === 12) {
        playFxEvent(ctx, dest, res, time, stepDur * 3.6, 0.19, 'laser');
      }

      // 16th-note Hi-Hats & 32nd-note Trap Rolls
      if ((bar === 1 || bar === 3) && stepInBar === 15) {
        playTrapHatRoll(ctx, dest, res, time, stepDur, 4, 0.13, -1500);
      } else {
        playHiHat(ctx, dest, res, time, stepInBar % 4 === 2 ? 0.125 : 0.068, {
          open: stepInBar === 6 && bar === 2,
          freq: 9400,
          pan: stepInBar % 2 === 0 ? -0.18 : 0.18,
        });
      }
      break;
    }

    /* ------------------------------------------------------------------------
       7. CONTACT — "Afterglow House" (Progressive EDM, 124 BPM, C major / Am)
       Warm pumping kick, shimmering sidechained chord stabs, catchy pluck
       melody, silky house grooves & sunset progressive arc.
       ------------------------------------------------------------------------ */
    case 'contact': {
      const chords: readonly (readonly number[])[] = [
        [53, 57, 60, 64, 67], // Fmaj9
        [55, 59, 62, 64, 69], // G6/9
        [57, 60, 64, 67, 71], // Am9
        [52, 55, 60, 64, 67], // Cmaj7/E
      ];
      const subRoots = [29, 31, 33, 36]; // F1(43.6Hz), G1(49Hz), A1(55Hz), C2(65.4Hz)

      if (step === 0 && totalStep > 0) {
        playFxEvent(ctx, dest, res, time, 0.9, 0.15, 'crash');
      }

      // Shimmering Sidechained Progressive House Supersaw Chords
      if (stepInBar === 0) {
        playSupersawChord(ctx, dest, chords[bar], time, stepDur * 15.6, {
          gain: 0.25,
          beatDur,
          sidechainDepth: 0.74,
          cutoffStart: 1050,
          cutoffPeak: 4400,
          q: 1.2,
          voices: 4,
          detuneSpread: 18,
          attack: 0.018,
          release: 0.2,
          panSpread: 0.72,
        });
      }

      // Warm Silky Progressive House Sub-Bass (offbeat & syncopated pump!)
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14) {
        const dur = stepInBar === 0 ? 5.2 : stepInBar === 14 ? 1.8 : 3.4;
        const octave = stepInBar === 14 ? 12 : 0;
        play808Bass(ctx, dest, res, subRoots[bar] + octave, time, stepDur * dur, {
          gain: 0.36,
          drive: 1.25,
          cutoff: 320,
          cleanSubMix: 0.65,
          triangleMix: 0.22,
          pitchPunch: 1.35,
        });
      }

      // Catchy Syncopated Progressive House Pluck Melody (dotted-8th glow!)
      const pluckBarsA: readonly Record<number, number>[] = [
        { 0: 76, 3: 79, 6: 84, 10: 83, 14: 79 }, // E5 G5 C6 B5 G5
        { 0: 74, 3: 79, 6: 83, 10: 81, 14: 79 }, // D5 G5 B5 A5 G5
        { 0: 72, 3: 76, 6: 79, 10: 84, 14: 83 }, // C5 E5 G5 C6 B5
        { 0: 76, 3: 79, 6: 83, 9: 84, 12: 86, 14: 84 }, // E5 G5 B5 C6 D6 C6
      ];
      const pluckBarsB: readonly Record<number, number>[] = [
        { 0: 81, 3: 79, 6: 76, 10: 79, 14: 84 },
        { 0: 83, 3: 81, 6: 79, 10: 74, 14: 79 },
        { 0: 84, 3: 83, 6: 79, 10: 76, 14: 79 },
        { 0: 88, 3: 86, 6: 84, 10: 83, 12: 79, 14: 83 },
      ];
      const pNote = (cycle === 0 ? pluckBarsA : pluckBarsB)[bar][stepInBar];
      if (pNote !== undefined) {
        playEdmLeadPluck(
          ctx,
          dest,
          pNote,
          time,
          stepDur * 2.2,
          0.22,
          'edmPluck',
          Math.sin(step * 0.55) * 0.36
        );
      }

      // Warm Pumping 4-on-the-Floor House Kick
      if (stepInBar % 4 === 0) {
        playPunchyKick(ctx, dest, res, time, 0.52, {
          pitchStart: 155,
          pitchEnd: 46,
          decay: 0.23,
          clickGain: 0.26,
          drive: 1.2,
        });
      }

      // Crisp House Clap on 2 & 4 + Bar 4 Uplifting Groove Fill
      if (stepInBar === 4 || stepInBar === 12) {
        playTrapClapSnare(ctx, dest, res, time, 0.3, 'edmSnare');
      } else if (bar === 3 && (stepInBar === 14 || stepInBar === 15)) {
        playTrapClapSnare(ctx, dest, res, time, 0.2, 'trapClap', stepInBar === 14 ? -0.2 : 0.2);
      }

      // Silky House Offbeat Open Hats + 16th Shaker Accents
      if (stepInBar % 4 === 2) {
        playHiHat(ctx, dest, res, time, 0.135, { open: true, freq: 8800, decay: 0.15, pan: 0.24 });
      } else if (stepInBar % 2 === 1) {
        playHiHat(ctx, dest, res, time, 0.058, { freq: 10200, decay: 0.022, pan: -0.22 });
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
      whiteNoise: createWhiteNoiseBuffer(ctx, 2.4),
      pinkNoise: createPinkNoiseBuffer(ctx, 2.4),
      softGlueCurve: createSoftSaturationCurve(1.42),
      cowbellDriveCurve: createHardClipDriveCurve(2.9),
      subTubeCurve: createAsymmetricTubeCurve(2.4),
      acidClipCurve: createHardClipDriveCurve(2.4),
    };

    // 1. Pre-master summing bus (receives all crossfading zone channels)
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
    delaySend.gain.value = 0.24;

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
    fbL.gain.value = 0.28;
    fbR.gain.value = 0.26;

    const delayMerger = ctx.createChannelMerger(2);
    const delayReturn = ctx.createGain();
    delayReturn.gain.value = 0.36;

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
    reverbSend.gain.value = 0.26;
    const convolver = ctx.createConvolver();
    convolver.buffer = createWarmPlateReverbImpulse(ctx, 1.45);

    const reverbLpf = ctx.createBiquadFilter();
    reverbLpf.type = 'lowpass';
    reverbLpf.frequency.value = 4200;

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.34;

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

  private activateZoneChannel(zone: ZoneId, fadeInSec: number): void {
    if (!this.ctx || !this.preMasterBus || !this.resources) return;
    const now = this.ctx.currentTime;
    this.syncDelayToZoneTempo(zone);

    // Smoothly fade out every other active channel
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
      if (existing.isFadingOut) {
        existing.isFadingOut = false;
        existing.busGain.gain.cancelScheduledValues(now);
        existing.busGain.gain.setValueAtTime(Math.max(0.0001, existing.busGain.gain.value), now);
        existing.busGain.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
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
      nextStepTime: now + 0.035,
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

  public async unlockAndPlay(zone: ZoneId): Promise<boolean> {
    const ctx = this.ensureAudioGraph();
    if (!ctx) {
      this.currentZone = zone;
      this.emit();
      return false;
    }

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      this.currentZone = zone;
      this.emit();
      return false;
    }

    if (ctx.state !== 'running') {
      this.currentZone = zone;
      this.emit();
      return false;
    }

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
    this.currentZone = zone;
    this.isPlaying = true;
    this.isMuted = false;

    if (this.volume <= 0.01) {
      this.volume = DEFAULT_VOLUME;
    }

    this.activateZoneChannel(zone, wasPlaying ? CROSSFADE_SECONDS : 0.45);
    this.rampMasterGain(this.volume, wasPlaying ? 0.22 : 0.28);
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
        this.rampMasterGain(0.0001, 0.16);
      } else {
        if (this.volume <= 0.01) {
          this.volume = DEFAULT_VOLUME;
        }
        this.rampMasterGain(this.volume, 0.2);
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
    this.isPlaying = false;
    this.isMuted = false;
    this.emit();
  }
}

export const zoneMusicEngine = new ZoneMusicEngine();
