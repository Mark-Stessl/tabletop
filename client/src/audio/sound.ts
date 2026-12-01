// Sound effects for a wooden board game on a table, synthesized with the Web Audio API
// (no audio files). Wood knocks are filtered noise bursts with fast exponential envelopes,
// "tock"s are short resonant impulses, notes are marimba-like sines. Everything goes through a
// small shared room reverb, a master gain and a compressor.
//
// The AudioContext is created lazily on the first user gesture (autoplay rules). Muted state is
// kept in localStorage (default: sound on). Nothing plays while the tab is hidden.

import { useSyncExternalStore } from 'react';

export type SoundName =
  | 'diceHit' // die bounces on the board (opts.volume = bounce strength)
  | 'diceRattle' // tiny tick while the die tumbles/slides
  | 'diceSettle' // die comes to rest
  | 'hop' // piece touches a field during a move
  | 'hopLand' // piece lands on its final field
  | 'lift' // piece is lifted out of its base
  | 'place' // ... and set down on the start field
  | 'capture' // piece gets knocked
  | 'whoosh' // knocked piece flies home
  | 'baseLand' // knocked piece lands in its base
  | 'goal' // piece enters the goal (opts.note = goal slot 0..3)
  | 'yourTurn'
  | 'finish'
  | 'gameOver'
  | 'click'
  | 'join';

export interface PlayOptions {
  /** gain multiplier, default 1 */
  volume?: number;
  /** seconds from now */
  delay?: number;
  /** variant index (e.g. goal slot) */
  note?: number;
}

const STORAGE_KEY = 'tabletop.sound';
const MASTER_GAIN = 0.85;
const ROOM_SEND = 0.16;

// ---------------------------------------------------------------------------------------------
// muted state (shared with React via useSyncExternalStore)

let muted = readMuted();
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'off';
  } catch {
    return false;
  }
}

export function isMuted() {
  return muted;
}

export function setMuted(value: boolean) {
  if (value === muted) return;
  muted = value;
  try {
    localStorage.setItem(STORAGE_KEY, value ? 'off' : 'on');
  } catch {
    /* private mode: keep it for this session only */
  }
  if (master && ctx) {
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(value ? 0 : MASTER_GAIN, t, 0.015);
  }
  listeners.forEach((l) => l());
}

export function toggleMuted() {
  setMuted(!muted);
  if (!muted) play('click', { volume: 1.4 });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSoundMuted(): boolean {
  return useSyncExternalStore(subscribe, isMuted, isMuted);
}

// ---------------------------------------------------------------------------------------------
// engine

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let dry: AudioNode | null = null;
let roomIn: GainNode | null = null;
let noise: AudioBuffer | null = null;

function ensureContext() {
  if (!ctx) {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    build(ctx);
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
}

function build(c: AudioContext) {
  // master: gain -> gentle top cut (nothing shrill) -> compressor -> out
  master = c.createGain();
  master.gain.value = muted ? 0 : MASTER_GAIN;
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 9000;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 10;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.15;
  master.connect(tone).connect(comp).connect(c.destination);
  dry = master;

  // table-in-a-room: short, dark convolution tail
  const conv = c.createConvolver();
  conv.buffer = roomImpulse(c, 0.55);
  const wet = c.createGain();
  wet.gain.value = 0.9;
  roomIn = c.createGain();
  roomIn.gain.value = ROOM_SEND;
  roomIn.connect(conv).connect(wet).connect(master);

  // one second of white noise, reused by every burst (random start offset)
  const len = c.sampleRate;
  noise = c.createBuffer(1, len, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
}

function roomImpulse(c: AudioContext, seconds: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // one-pole lowpass on the noise: a warm wooden room, not a bright hall
      lp += 0.35 * (Math.random() * 2 - 1 - lp);
      // a few early reflections off the table and nearby walls
      const early = i < c.sampleRate * 0.03 && Math.random() < 0.004 ? 0.8 : 0;
      d[i] = (lp + early * (Math.random() - 0.5)) * Math.pow(1 - t, 3.2);
    }
  }
  return buf;
}

/** Resume on every gesture (iOS may suspend the context); create it on the first one. */
function onGesture() {
  ensureContext();
}
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
  window.addEventListener('keydown', onGesture, { capture: true, passive: true });
  window.addEventListener('touchend', onGesture, { capture: true, passive: true });
}

// ---------------------------------------------------------------------------------------------
// building blocks

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** small random pitch / gain spread so repeats never sound robotic */
const vary = (x: number, amount = 0.06) => x * rnd(1 - amount, 1 + amount);

interface Out {
  c: AudioContext;
  /** dry gain node to connect into */
  node: GainNode;
}

/**
 * A per-sound output: dry to master plus a send into the room. Disconnects itself once the
 * sound (starting at `t`, lasting at most `life` seconds) is over.
 */
function out(c: AudioContext, t: number, gain: number, send = 1, life = 1): Out {
  const g = c.createGain();
  g.gain.value = gain;
  g.connect(dry!);
  const nodes: AudioNode[] = [g];
  if (send > 0) {
    const s = c.createGain();
    s.gain.value = send;
    g.connect(s).connect(roomIn!);
    nodes.push(s);
  }
  setTimeout(cleanup(nodes), Math.max(0, (t - c.currentTime + life + 0.1) * 1000));
  return { c, node: g };
}

function cleanup(nodes: AudioNode[]) {
  return () => {
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        /* already gone */
      }
    }
  };
}

interface BurstOpts {
  freq: number;
  q?: number;
  type?: BiquadFilterType;
  decay: number;
  gain: number;
  attack?: number;
  /** optional frequency glide target (end of decay) */
  freqTo?: number;
}

/** Filtered noise burst: the basis of every wood knock and tick. */
function burst(o: Out, t: number, b: BurstOpts) {
  const { c } = o;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = b.type ?? 'bandpass';
  f.frequency.setValueAtTime(b.freq, t);
  if (b.freqTo) f.frequency.exponentialRampToValueAtTime(b.freqTo, t + b.decay);
  f.Q.value = b.q ?? 1;
  const env = c.createGain();
  const a = b.attack ?? 0.0015;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(b.gain, t + a);
  env.gain.exponentialRampToValueAtTime(0.0001, t + a + b.decay);
  src.connect(f).connect(env).connect(o.node);
  const dur = a + b.decay + 0.03;
  src.start(t, Math.random() * 0.8, dur);
  src.onended = cleanup([src, f, env]);
}

interface ToneOpts {
  freq: number;
  type?: OscillatorType;
  decay: number;
  gain: number;
  attack?: number;
  freqTo?: number;
  glide?: number;
}

/** Decaying oscillator: resonant wood body, marimba bars, chimes. */
function tone(o: Out, t: number, p: ToneOpts) {
  const { c } = o;
  const osc = c.createOscillator();
  osc.type = p.type ?? 'sine';
  osc.frequency.setValueAtTime(p.freq, t);
  if (p.freqTo) osc.frequency.exponentialRampToValueAtTime(p.freqTo, t + (p.glide ?? p.decay));
  const env = c.createGain();
  const a = p.attack ?? 0.002;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(p.gain, t + a);
  env.gain.exponentialRampToValueAtTime(0.0001, t + a + p.decay);
  osc.connect(env).connect(o.node);
  osc.start(t);
  osc.stop(t + a + p.decay + 0.03);
  osc.onended = cleanup([osc, env]);
}

/** Marimba-ish bar: fundamental + quickly fading 4th partial + a soft mallet tick. */
function marimba(o: Out, t: number, freq: number, gain: number, decay = 0.7) {
  tone(o, t, { freq, decay, gain, attack: 0.003 });
  tone(o, t, { freq: freq * 3.93, decay: decay * 0.16, gain: gain * 0.22, attack: 0.002 });
  tone(o, t, { freq: freq * 2, type: 'triangle', decay: decay * 0.3, gain: gain * 0.12, attack: 0.003 });
  burst(o, t, { freq: freq * 2.5, q: 2, decay: 0.012, gain: gain * 0.25 });
}

// ---------------------------------------------------------------------------------------------
// the sounds

/** semitone offsets -> frequency (A4 = 440) */
const note = (semisFromA4: number) => 440 * Math.pow(2, semisFromA4 / 12);
const G4 = note(-2);
const A4 = note(0);
const C5 = note(3);
const D5 = note(5);
const E5 = note(7);
const G5 = note(10);
const A5 = note(12);
const C6 = note(15);

/** goal slots climb a warm pentatonic */
const GOAL_NOTES = [G4, A4, C5, D5];

type Voice = (c: AudioContext, t: number, v: number, opts: PlayOptions) => void;

const VOICES: Record<SoundName, Voice> = {
  diceHit(c, t, v) {
    // hard plastic cube on a wooden board: bright click + short body thump
    const o = out(c, t, vary(0.55, 0.15) * v, 1);
    burst(o, t, { freq: vary(2300, 0.12), q: 1.6, decay: vary(0.045), gain: 0.9 });
    burst(o, t, { freq: vary(520, 0.1), q: 2.2, decay: 0.06, gain: 0.7 });
    tone(o, t, { freq: vary(210, 0.08), decay: 0.05, gain: 0.25 * v });
  },
  diceRattle(c, t, v) {
    const o = out(c, t, vary(0.22, 0.3) * v, 0.6);
    burst(o, t, { freq: vary(3000, 0.2), q: 2.5, decay: vary(0.02, 0.2), gain: 0.8 });
  },
  diceSettle(c, t, v) {
    // rocks onto its face: two close knocks, the second softer
    const o = out(c, t, vary(0.4, 0.1) * v, 1);
    burst(o, t, { freq: vary(1700, 0.1), q: 1.8, decay: 0.04, gain: 0.8 });
    burst(o, t, { freq: vary(450, 0.1), q: 2, decay: 0.05, gain: 0.6 });
    burst(o, t + rnd(0.04, 0.06), { freq: vary(1900, 0.1), q: 2, decay: 0.03, gain: 0.35 });
  },
  hop(c, t, v) {
    // soft wooden "tock": short resonant impulse + hollow body
    const o = out(c, t, vary(0.32, 0.15) * v, 0.8);
    const f = vary(1150, 0.07);
    burst(o, t, { freq: f, q: 7, decay: 0.035, gain: 0.9 });
    tone(o, t, { freq: f * 0.52, decay: 0.045, gain: 0.35 });
  },
  hopLand(c, t, v) {
    const o = out(c, t, vary(0.48, 0.1) * v, 1);
    const f = vary(900, 0.06);
    burst(o, t, { freq: f, q: 6, decay: 0.05, gain: 0.9 });
    tone(o, t, { freq: f * 0.5, decay: 0.07, gain: 0.4 });
    burst(o, t, { freq: 200, type: 'lowpass', q: 0.7, decay: 0.07, gain: 0.8 });
  },
  lift(c, t, v) {
    // the piece leaves the base: a light wooden tick and a breath of air
    const o = out(c, t, vary(0.25, 0.1) * v, 0.6);
    burst(o, t, { freq: vary(1600, 0.08), q: 5, decay: 0.025, gain: 0.8 });
    burst(o, t + 0.02, { freq: 900, freqTo: 1600, q: 0.8, decay: 0.16, gain: 0.12, attack: 0.06 });
  },
  place(c, t, v) {
    const o = out(c, t, vary(0.5, 0.1) * v, 1);
    const f = vary(850, 0.06);
    burst(o, t, { freq: f, q: 5, decay: 0.055, gain: 0.9 });
    tone(o, t, { freq: f * 0.5, decay: 0.08, gain: 0.4 });
    burst(o, t, { freq: 180, type: 'lowpass', q: 0.7, decay: 0.08, gain: 0.9 });
  },
  capture(c, t, v) {
    // firmer knock: wood hits wood
    const o = out(c, t, vary(0.7, 0.08) * v, 1.2);
    burst(o, t, { freq: vary(780, 0.06), q: 3.2, decay: 0.08, gain: 1 });
    burst(o, t, { freq: vary(2400, 0.1), q: 1.5, decay: 0.025, gain: 0.5 });
    tone(o, t, { freq: vary(310, 0.05), freqTo: 210, glide: 0.09, decay: 0.1, gain: 0.45 });
  },
  whoosh(c, t, v) {
    const o = out(c, t, vary(0.16, 0.15) * v, 0.8);
    const { c: ac } = o;
    const src = ac.createBufferSource();
    src.buffer = noise;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.9;
    const dur = 0.5;
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(vary(1700, 0.1), t + dur * 0.45);
    f.frequency.exponentialRampToValueAtTime(450, t + dur);
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(1, t + dur * 0.4);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(env).connect(o.node);
    src.start(t, Math.random() * 0.4, dur + 0.03);
    src.onended = cleanup([src, f, env]);
  },
  baseLand(c, t, v) {
    const o = out(c, t, vary(0.42, 0.1) * v, 1);
    const f = vary(800, 0.06);
    burst(o, t, { freq: f, q: 5, decay: 0.05, gain: 0.9 });
    tone(o, t, { freq: f * 0.5, decay: 0.07, gain: 0.35 });
    // a tiny second bounce
    burst(o, t + rnd(0.07, 0.09), { freq: f * 1.1, q: 5, decay: 0.03, gain: 0.3 });
  },
  goal(c, t, v, opts) {
    const o = out(c, t, vary(0.34, 0.06) * v, 1.4);
    const n = GOAL_NOTES[Math.max(0, Math.min(3, opts.note ?? 0))];
    marimba(o, t, n * rnd(0.997, 1.003), 0.9, 0.75);
  },
  yourTurn(c, t, v) {
    const o = out(c, t, 0.22 * v, 1.5, 1.2);
    marimba(o, t, D5, 0.8, 0.6);
    marimba(o, t + 0.13, G5, 0.85, 0.8);
  },
  finish(c, t, v) {
    const o = out(c, t, 0.24 * v, 1.5, 1.6);
    [C5, E5, G5, C6].forEach((f, i) => marimba(o, t + i * 0.085, f, 0.8 + i * 0.05, 0.6 + i * 0.12));
  },
  gameOver(c, t, v) {
    const o = out(c, t, 0.22 * v, 1.6, 2.6);
    [G4, C5, E5, G5, A5].forEach((f, i) => marimba(o, t + i * 0.1, f, 0.75, 0.55));
    // warm closing chord
    const end = t + 0.55;
    [C5, E5, G5, C6].forEach((f, i) => marimba(o, end + i * 0.012, f, i === 3 ? 0.6 : 0.75, 1.5));
  },
  click(c, t, v) {
    const o = out(c, t, vary(0.1, 0.1) * v, 0.3);
    burst(o, t, { freq: vary(2600, 0.08), q: 3, decay: 0.014, gain: 1 });
    burst(o, t, { freq: 700, q: 3, decay: 0.02, gain: 0.5 });
  },
  join(c, t, v) {
    // soft pop
    const o = out(c, t, vary(0.2, 0.1) * v, 1);
    tone(o, t, { freq: vary(380, 0.05), freqTo: vary(820, 0.05), glide: 0.045, decay: 0.09, gain: 0.8, attack: 0.004 });
    burst(o, t, { freq: 1500, q: 1.2, decay: 0.02, gain: 0.25 });
  },
};

/** Play a sound now (or after opts.delay seconds). Silently does nothing until audio is unlocked. */
export function play(name: SoundName, opts: PlayOptions = {}) {
  if (muted || !ctx || !noise || ctx.state !== 'running') return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const t = ctx.currentTime + 0.005 + Math.max(0, opts.delay ?? 0);
  try {
    VOICES[name](ctx, t, opts.volume ?? 1, opts);
  } catch {
    /* never let a sound break the game */
  }
}
