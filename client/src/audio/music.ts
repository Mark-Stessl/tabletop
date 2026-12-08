// Party music: original, upbeat loops synthesized with Web Audio (no files), one song per game.
// Farbblitz: 124 BPM, C - G - Am - F, square-lead hook. Mensch ärgere dich nicht: 116 BPM,
// G - Em - C - D, a bright mallet hook. Both: four-on-the-floor kick, claps, offbeat hats, a bouncy
// bass, plucky chord stabs that duck under the kick, and the hook every other four bars. Scheduled
// a little ahead on the audio clock (lookahead scheduler), silent while the tab is hidden. Goes
// into the sound master, so it follows mute and the master volume.

import { audioOut } from './sound';

const LOOKAHEAD = 0.3;
const MUSIC_GAIN = 0.34;

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

interface Song {
  bpm: number;
  /** per bar: chord (midi) and bass root */
  bars: { chord: number[]; root: number }[];
  /** bass per bar: [16th step, semitones above the root] */
  bass: [number, number][];
  /** the hook over four bars: [16th step, midi, length in 16ths] */
  hook: [number, number, number][];
  /** square lead (Farbblitz) or soft mallet (Mensch) */
  lead: 'square' | 'mallet';
}

const FB_BARS: Song['bars'] = [
  { chord: [60, 64, 67], root: 36 }, // C
  { chord: [59, 62, 67], root: 43 }, // G
  { chord: [60, 64, 69], root: 45 }, // Am
  { chord: [60, 65, 69], root: 41 }, // F
];

const FB_BASS: Song['bass'] = [
  [0, 0],
  [3, 0],
  [6, 12],
  [8, 0],
  [11, 0],
  [14, 7],
];

const FB_HOOK: Song['hook'] = [
  [0, 76, 2], [2, 79, 2], [4, 84, 3], [8, 79, 2], [10, 81, 2], [12, 79, 4],
  [16, 74, 2], [18, 79, 2], [20, 83, 3], [24, 81, 2], [26, 79, 2], [28, 74, 4],
  [32, 76, 2], [34, 81, 2], [36, 84, 3], [40, 83, 2], [42, 81, 2], [44, 76, 4],
  [48, 77, 2], [50, 81, 2], [52, 84, 2], [54, 86, 2], [56, 84, 2], [58, 81, 2], [60, 79, 4],
];

const SONGS = {
  farbblitz: { bpm: 124, bars: FB_BARS, bass: FB_BASS, hook: FB_HOOK, lead: 'square' },
  mensch: {
    bpm: 116,
    bars: [
      { chord: [62, 67, 71], root: 43 }, // G
      { chord: [64, 67, 71], root: 40 }, // Em
      { chord: [64, 67, 72], root: 36 }, // C
      { chord: [62, 66, 69], root: 38 }, // D
    ],
    bass: [
      [0, 0],
      [4, 7],
      [6, 12],
      [8, 0],
      [10, 7],
      [12, 0],
      [14, 12],
    ],
    hook: [
      [0, 79, 2], [2, 83, 2], [4, 86, 2], [6, 83, 2], [8, 81, 4], [12, 79, 4],
      [16, 76, 2], [18, 79, 2], [20, 83, 2], [22, 79, 2], [24, 76, 4], [28, 74, 4],
      [32, 76, 2], [34, 79, 2], [36, 84, 3], [40, 83, 2], [42, 79, 2], [44, 76, 4],
      [48, 78, 2], [50, 81, 2], [52, 86, 2], [54, 84, 2], [56, 81, 2], [58, 78, 2], [60, 79, 4],
    ],
    lead: 'mallet',
  },
} satisfies Record<string, Song>;

export type SongName = keyof typeof SONGS | 'orakel';

// ---- Orakel: an original, mysterious waltz in E minor (3/4, 120 BPM, no drums). Harp arpeggios in
// eighths, a soft string pad and a low root on every downbeat; every other eight bars a celesta
// melody with an echo. One step = an eighth note, 6 per bar, 8 bars per cycle.

const OR_BPM = 120;
const OR_BARS: { chord: number[]; root: number }[] = [
  { chord: [52, 55, 59], root: 40 }, // Em
  { chord: [52, 55, 60], root: 36 }, // C
  { chord: [52, 57, 60], root: 45 }, // Am
  { chord: [51, 54, 57, 59], root: 47 }, // B7
  { chord: [52, 55, 59], root: 40 }, // Em
  { chord: [50, 55, 59], root: 43 }, // G
  { chord: [52, 57, 60], root: 45 }, // Am
  { chord: [51, 54, 57, 59], root: 47 }, // B7
];
/** harp: which chord tone each eighth plucks (index into the chord, +10 = an octave up) */
const OR_HARP = [0, 1, 2, 10, 12, 11];
/** celesta melody over the eight bars: [eighth step, midi, length in eighths] */
const OR_TUNE: [number, number, number][] = [
  [0, 76, 2], [2, 79, 1], [3, 83, 3],
  [6, 84, 2], [8, 83, 1], [9, 79, 3],
  [12, 81, 1], [13, 84, 1], [14, 88, 2], [16, 86, 2],
  [18, 87, 3], [21, 83, 3],
  [24, 79, 2], [26, 78, 1], [27, 76, 3],
  [30, 74, 1], [31, 79, 1], [32, 83, 2], [34, 86, 2],
  [36, 84, 2], [38, 81, 1], [39, 78, 3],
  [42, 75, 2], [44, 78, 1], [45, 83, 3],
];

function celesta(r: Rig, t: number, midi: number, len: number, gain: number) {
  const to = r.echo ?? r.bus;
  const f = hz(midi);
  const ring = Math.max(0.9, len * r.step16 * 2.2);
  voice(r, to, 'sine', f, t, ring, gain, 0.004);
  voice(r, to, 'sine', f * 2, t, ring * 0.4, gain * 0.28, 0.003);
  voice(r, to, 'sine', f * 4.07, t, 0.12, gain * 0.08, 0.002);
}

function scheduleWaltz(r: Rig, s: number, t: number) {
  const bar = Math.floor(s / 6) % 8;
  const inBar = s % 6;
  const cycle = Math.floor(s / 48) % 2;
  const { chord, root } = OR_BARS[bar]!;
  const barLen = r.step16 * 6;

  if (inBar === 0) {
    voice(r, r.bus, 'sine', hz(root), t, barLen * 0.95, 0.26, 0.03);
    // string pad: two detuned saws, slow swell, dark
    for (const n of chord.slice(0, 3)) {
      voice(r, r.bus, 'sawtooth', hz(n) * 1.003, t, barLen * 1.15, 0.016, 0.45, 1100);
      voice(r, r.bus, 'sawtooth', hz(n) * 0.997, t, barLen * 1.15, 0.016, 0.45, 1100);
    }
  }
  // harp: plucked triangle, an octave above the pad
  const k = OR_HARP[inBar]!;
  const n = (chord[k % 10] ?? chord[0]!) + 12 + (k >= 10 ? 12 : 0);
  voice(r, r.bus, 'triangle', hz(n), t, 0.9, 0.06, 0.003, 2600);
  voice(r, r.bus, 'sine', hz(n + 12), t, 0.25, 0.012, 0.002);

  if (cycle === 1) {
    const at = s % 48;
    for (const [st, m, len] of OR_TUNE) if (st === at) celesta(r, t, m, len, 0.085);
  } else if (inBar === 3 && bar % 2 === 1) {
    // between the melodies: a single high bell now and then
    celesta(r, t, chord[2]! + 24, 3, 0.03);
  }
}

interface Rig {
  song: Song | null;
  /** Orakel's celesta goes through a feedback echo */
  echo: GainNode | null;
  /** a 16th note, seconds */
  step16: number;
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
  r.pump.gain.linearRampToValueAtTime(1, t + r.step16 * 2.6);
}

function scheduleStep(r: Rig, s: number, t: number) {
  const bar = Math.floor(s / 16) % 4;
  const inBar = s % 16;
  const cycle = Math.floor(s / 64) % 2; // every other four bars the hook plays
  if (!r.song) return scheduleWaltz(r, s, t);
  const { bars, bass, hook, lead } = r.song;
  const STEP = r.step16;
  const { chord, root } = bars[bar]!;

  if (inBar % 4 === 0) kick(r, t);
  if (inBar === 4 || inBar === 12) {
    // clap: a few quick noise hits
    for (const d of [0, 0.011, 0.022]) hiss(r, t + d, 0.12, 0.32, 'bandpass', 1500, 1.2);
  }
  if (inBar % 4 === 2) hiss(r, t, 0.05, 0.16, 'highpass', 8000);
  else if (inBar % 2 === 1) hiss(r, t, 0.025, 0.06, 'highpass', 9000);

  for (const [at, semi] of bass) if (at === inBar) voice(r, r.bus, 'triangle', hz(root + semi), t, STEP * 1.8, 0.42, 0.004, 900);

  if (inBar % 4 === 2) for (const n of chord) voice(r, r.pump, 'sawtooth', hz(n), t, STEP * 1.6, 0.06, 0.004, 3200);

  if (cycle === 1) {
    const at = (s % 64) as number;
    for (const [st, n, len] of hook) {
      if (st !== at) continue;
      if (lead === 'square') {
        voice(r, r.pump, 'square', hz(n), t, STEP * len, 0.045, 0.006, 4200);
        voice(r, r.pump, 'sine', hz(n + 12), t, STEP * len * 0.6, 0.03, 0.004);
      } else {
        // mallet: a round triangle with a quick bright tick on top
        voice(r, r.pump, 'triangle', hz(n), t, STEP * len * 1.4, 0.11, 0.003);
        voice(r, r.pump, 'sine', hz(n + 24), t, STEP * 0.8, 0.025, 0.002);
      }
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
    r.next += r.step16;
  }
}

/** Start a party loop (fades in). Safe to call twice. */
export function startMusic(name: SongName = 'farbblitz') {
  if (rig) return;
  const song: Song | null = name === 'orakel' ? null : SONGS[name];
  const out = audioOut();
  if (!out) return;
  const { ctx, noise } = out;
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0, ctx.currentTime);
  bus.gain.linearRampToValueAtTime(song ? MUSIC_GAIN : MUSIC_GAIN * 0.8, ctx.currentTime + (song ? 2 : 4));
  bus.connect(out.out);
  const pump = ctx.createGain();
  pump.connect(bus);
  let echo: GainNode | null = null;
  if (!song) {
    // a dotted-quarter echo, darker with every repeat
    echo = ctx.createGain();
    const delay = ctx.createDelay(2);
    delay.delayTime.value = (60 / OR_BPM) * 1.5;
    const fb = ctx.createGain();
    fb.gain.value = 0.33;
    const dark = ctx.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 2400;
    echo.connect(bus);
    echo.connect(delay).connect(dark).connect(fb).connect(delay);
    fb.connect(bus);
  }
  // the waltz steps in eighths: the same field holds the step length
  const step16 = song ? 60 / song.bpm / 4 : 60 / OR_BPM / 2;
  rig = { song, echo, step16, ctx, noise, bus, pump, timer: setInterval(tick, 60), next: ctx.currentTime + 0.1, step: 0 };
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
