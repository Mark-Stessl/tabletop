// Farbblitz party music: an original, upbeat loop synthesized with Web Audio (no files).
// 124 BPM, C - G - Am - F. Four-on-the-floor kick, claps, offbeat hats, a bouncy bass, plucky chord
// stabs that duck under the kick, and a bright hook every other four bars. Scheduled a little
// ahead on the audio clock (lookahead scheduler), silent while the tab is hidden. Goes into the
// sound master, so it follows mute and the master volume.

import { audioOut } from './sound';

const BPM = 124;
const STEP = 60 / BPM / 4; // a 16th note, seconds
const LOOKAHEAD = 0.3;
const MUSIC_GAIN = 0.34;

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** per bar: chord (midi) and bass root */
const BARS: { chord: number[]; root: number }[] = [
  { chord: [60, 64, 67], root: 36 }, // C
  { chord: [59, 62, 67], root: 43 }, // G
  { chord: [60, 64, 69], root: 45 }, // Am
  { chord: [60, 65, 69], root: 41 }, // F
];

/** bass per bar: [16th step, semitones above the root] */
const BASS: [number, number][] = [
  [0, 0],
  [3, 0],
  [6, 12],
  [8, 0],
  [11, 0],
  [14, 7],
];

/** the hook over four bars: [16th step, midi, length in 16ths] */
const HOOK: [number, number, number][] = [
  [0, 76, 2], [2, 79, 2], [4, 84, 3], [8, 79, 2], [10, 81, 2], [12, 79, 4],
  [16, 74, 2], [18, 79, 2], [20, 83, 3], [24, 81, 2], [26, 79, 2], [28, 74, 4],
  [32, 76, 2], [34, 81, 2], [36, 84, 3], [40, 83, 2], [42, 81, 2], [44, 76, 4],
  [48, 77, 2], [50, 81, 2], [52, 84, 2], [54, 86, 2], [56, 84, 2], [58, 81, 2], [60, 79, 4],
];

interface Rig {
  ctx: AudioContext;
  noise: AudioBuffer;
  bus: GainNode;
  /** chords and lead go through this: it ducks on every kick */
  pump: GainNode;
  timer: ReturnType<typeof setInterval>;
  next: number;
  step: number;
}

let rig: Rig | null = null;

function voice(r: Rig, to: AudioNode, type: OscillatorType, freq: number, t: number, len: number, gain: number, attack = 0.005, cutoff?: number) {
  const o = r.ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = r.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  let head: AudioNode = o;
  if (cutoff) {
    const f = r.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff * 0.25), t + len);
    o.connect(f);
    head = f;
  }
  head.connect(g).connect(to);
  o.start(t);
  o.stop(t + len + 0.02);
}

function hiss(r: Rig, t: number, len: number, gain: number, type: BiquadFilterType, freq: number, q = 0.7) {
  const src = r.ctx.createBufferSource();
  src.buffer = r.noise;
  const f = r.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = r.ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(r.bus);
  src.start(t, Math.random() * 0.8, len + 0.02);
}

function kick(r: Rig, t: number) {
  const o = r.ctx.createOscillator();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  const g = r.ctx.createGain();
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  o.connect(g).connect(r.bus);
  o.start(t);
  o.stop(t + 0.34);
  // sidechain feel: the stabs and the hook breathe with the kick
  r.pump.gain.setValueAtTime(0.35, t);
  r.pump.gain.linearRampToValueAtTime(1, t + STEP * 2.6);
}

function scheduleStep(r: Rig, s: number, t: number) {
  const bar = Math.floor(s / 16) % 4;
  const inBar = s % 16;
  const cycle = Math.floor(s / 64) % 2; // every other four bars the hook plays
  const { chord, root } = BARS[bar]!;

  if (inBar % 4 === 0) kick(r, t);
  if (inBar === 4 || inBar === 12) {
    // clap: a few quick noise hits
    for (const d of [0, 0.011, 0.022]) hiss(r, t + d, 0.12, 0.32, 'bandpass', 1500, 1.2);
  }
  if (inBar % 4 === 2) hiss(r, t, 0.05, 0.16, 'highpass', 8000);
  else if (inBar % 2 === 1) hiss(r, t, 0.025, 0.06, 'highpass', 9000);

  for (const [at, semi] of BASS) if (at === inBar) voice(r, r.bus, 'triangle', hz(root + semi), t, STEP * 1.8, 0.42, 0.004, 900);

  if (inBar % 4 === 2) for (const n of chord) voice(r, r.pump, 'sawtooth', hz(n), t, STEP * 1.6, 0.06, 0.004, 3200);

  if (cycle === 1) {
    const at = (s % 64) as number;
    for (const [st, n, len] of HOOK) {
      if (st !== at) continue;
      voice(r, r.pump, 'square', hz(n), t, STEP * len, 0.045, 0.006, 4200);
      voice(r, r.pump, 'sine', hz(n + 12), t, STEP * len * 0.6, 0.03, 0.004);
    }
  }
}

function tick() {
  const r = rig;
  if (!r) return;
  if (r.ctx.state === 'suspended') void r.ctx.resume().catch(() => {});
  if (document.hidden || r.ctx.state !== 'running') {
    // pick up on the beat grid again when the tab comes back
    r.next = r.ctx.currentTime + 0.1;
    return;
  }
  if (r.next < r.ctx.currentTime) r.next = r.ctx.currentTime + 0.05;
  while (r.next < r.ctx.currentTime + LOOKAHEAD) {
    scheduleStep(r, r.step, r.next);
    r.step++;
    r.next += STEP;
  }
}

/** Start the party loop (fades in). Safe to call twice. */
export function startMusic() {
  if (rig) return;
  const out = audioOut();
  if (!out) return;
  const { ctx, noise } = out;
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0, ctx.currentTime);
  bus.gain.linearRampToValueAtTime(MUSIC_GAIN, ctx.currentTime + 2);
  bus.connect(out.out);
  const pump = ctx.createGain();
  pump.connect(bus);
  rig = { ctx, noise, bus, pump, timer: setInterval(tick, 60), next: ctx.currentTime + 0.1, step: 0 };
  tick();
}

/** Fade the loop out and stop it. */
export function stopMusic() {
  const r = rig;
  if (!r) return;
  rig = null;
  clearInterval(r.timer);
  const t = r.ctx.currentTime;
  r.bus.gain.cancelScheduledValues(t);
  r.bus.gain.setValueAtTime(r.bus.gain.value, t);
  r.bus.gain.linearRampToValueAtTime(0, t + 0.8);
  setTimeout(() => r.bus.disconnect(), 1000);
}
