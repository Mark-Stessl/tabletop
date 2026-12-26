// node client/art/krone/sounds.mjs   Builds every sound of the game by calculation (needs ffmpeg).
// The models are measurements of real recordings (measured.json, their sources in SOUNDS.md); no recording is used itself.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { echo, knows } from './echo.mjs';
import { throat } from './throat.mjs';
import { SR, rebuild } from './voice.mjs';

const TAU = Math.PI * 2;
let seed = 1;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const vary = (v, by) => v * (1 + (rnd() * 2 - 1) * by);
const blank = (s) => new Float32Array(Math.ceil(s * SR));

// noise through a state-variable band-pass whose centre, width and loudness may move
function air(out, at, length, { freq, q = 1, gain, low = false }) {
  let lo = 0,
    band = 0;
  const from = Math.floor(at * SR);
  for (let i = 0, n = length * SR; i < n && from + i < out.length; i++) {
    const u = i / n,
      f = 2 * Math.sin((Math.PI * Math.min(freq(u), 9000)) / SR);
    for (let k = 0; k < 2; k++) {
      lo += (f / 2) * band;
      band += (f / 2) * (rnd() * 2 - 1 - lo - band / q);
    }
    out[from + i] += (low ? lo : band / q) * gain(u);
  }
}
// a dull blow: a low tone that drops as it dies
function thud(out, at, high, deep, life, gain) {
  const from = Math.floor(at * SR);
  let p = 0;
  for (let i = 0; i < life * 6 * SR && from + i < out.length; i++) {
    const t = i / SR;
    p += (TAU * (deep + (high - deep) * Math.exp(-t / (life * 0.35)))) / SR;
    out[from + i] += gain * Math.sin(p) * Math.exp(-t / life) * (1 - Math.exp(-t / 0.0012));
  }
}
const tick = (out, at, gain, life = 0.0016, freq = 5200) =>
  air(out, at, life * 6, { freq: () => freq, q: 0.7, gain: (u) => gain * Math.exp(-u * 6) });
// the place around it: a few early echoes and a short, darkening tail
function room(dry, wet, tail, tone = 0.35) {
  const out = Float32Array.from(dry);
  for (const [ms, g] of [[11, 0.32], [17, 0.26], [26, 0.2], [37, 0.15], [53, 0.1]]) {
    const d = Math.floor((ms / 1000) * SR);
    let low = 0;
    for (let i = d; i < out.length; i++) out[i] += wet * g * (low += tone * (dry[i - d] - low));
  }
  for (const [ms, sign] of [[29.7, 1], [37.1, -1], [41.1, 1], [43.7, -1]]) {
    const d = Math.floor((ms / 1000) * SR),
      fb = Math.pow(0.001, ms / 1000 / tail),
      line = new Float32Array(d);
    let low = 0;
    for (let i = 0; i < out.length; i++) {
      const v = line[i % d];
      low += tone * (v - low);
      line[i % d] = dry[i] + low * fb;
      out[i] += sign * wet * 0.16 * low;
    }
  }
  return out;
}

const measured = JSON.parse(readFileSync(new URL('./measured.json', import.meta.url), 'utf8'));
const rebuilt = {};
// Lay a rebuilt sound into the mix: rate shifts its pitch, from/to choose a part of it, low/high trim its ends (Hz).
function lay(out, name, at, { gain = 1, rate = 1, from = 0, to = 9, low = 0, high = 0, rise = 0.002, fall = 0.03, soft = false } = {}) {
  // what a microphone picks up below that is rumble; bodies are added by knock(). A deep throat needs it all.
  low = Math.max(low, knows(name) ? 40 : 130);
  const x = knows(name) ? echo(name) : (rebuilt[name] ??= rebuild(measured[name], rnd)),
    end = Math.min(x.length / SR, to),
    n = Math.floor(((end - from) / rate) * SR),
    start = Math.floor(at * SR);
  let dull = 0, dull2 = 0, deep = 0, deep2 = 0;
  for (let i = 0; i < n && start + i < out.length; i++) {
    const p = from * SR + i * rate,
      k = Math.floor(p),
      left = n - i;
    let v = (x[k] || 0) + ((x[k + 1] || 0) - (x[k] || 0)) * (p - k);
    if (high) {
      dull += (1 - Math.exp((-TAU * high) / SR)) * (v - dull);
      dull2 += (1 - Math.exp((-TAU * high) / SR)) * (dull - dull2);
      v = dull2;
    }
    if (low) {
      deep += (1 - Math.exp((-TAU * low) / SR)) * (v - deep);
      v -= deep;
      deep2 += (1 - Math.exp((-TAU * low) / SR)) * (v - deep2);
      v -= deep2;
    }
    // soft: a voice that comes and goes with the wind instead of being switched on and off
    const edge = Math.min(1, i / (rise * SR), left / (fall * SR));
    out[start + i] += gain * v * (soft ? 0.5 - 0.5 * Math.cos(Math.PI * edge) : edge);
  }
}
const bell = (u, at, w) => Math.exp(-(((u - at) / w) ** 2));
const mix = (length, wet, tail, ...layers) => {
  const o = blank(length);
  for (const [what, at, how] of layers) typeof what === 'function' ? what(o, at, how) : lay(o, what, at, how);
  return room(o, wet, tail, 0.4);
};
// The body of a blow: two dull tones that keep their pitch and are gone at once, and the slap of the surface.
// A low tone that lasts or slides sounds like a drop of water.
function knock(out, at, { gain = 1, freq = 120, life = 0.02 }) {
  thud(out, at, freq, freq, life, gain * 0.5);
  thud(out, at, freq * 2.3, freq * 2.3, life * 0.5, gain * 0.25);
  air(out, at, 0.04, { freq: () => freq * 6, q: 0.7, gain: (u) => gain * 0.6 * Math.exp(-u * 7) });
}
// a war horn: one steady note whose upper tones open as the breath grows
function horn(out, at, { gain = 1, length = 1, freq = 220 }) {
  const from = Math.floor(at * SR),
    n = Math.floor(length * SR);
  let p = 0;
  for (let i = 0; i < n && from + i < out.length; i++) {
    const t = i / SR,
      force = Math.min(1, t / 0.09) ** 1.5 * Math.min(1, (length - t) / 0.28);
    p += (TAU * freq * (1 - 0.03 * Math.exp(-t / 0.035)) * (1 + 0.0025 * Math.sin(TAU * 4.6 * t) * Math.min(1, t / 0.4))) / SR;
    let v = 0;
    for (let k = 1; k <= 12; k++) v += Math.sin(p * k + k * k) * Math.exp(-(k - 1) * (0.62 - 0.27 * force)) * (k === 1 ? 0.75 : 1);
    out[from + i] += gain * 0.3 * v * force;
  }
}
// a harp string: a pluck runs up and down the string and loses its edge on the way
function pluck(out, at, { gain = 1, freq = 392 }) {
  const from = Math.floor(at * SR),
    size = SR / freq - 0.5,
    whole = Math.floor(size),
    part = size - whole,
    line = new Float32Array(whole + 2);
  let low = 0;
  for (let i = 0; i < line.length; i++) line[i] = low += 0.35 * (rnd() * 2 - 1 - low);
  for (let i = 0, last = 0; i < 1.4 * SR && from + i < out.length; i++) {
    const a = line[i % line.length],
      b = line[(i + 1) % line.length],
      v = a * part + b * (1 - part),
      next = 0.9975 * 0.5 * (v + last);
    last = v;
    line[i % line.length] = next;
    out[from + i] += gain * 1.6 * v * Math.min(1, i / 60) * Math.exp(-i / (0.5 * SR));
  }
}
// air that is pushed aside: a blade, a wing
function gust(out, at, { gain = 1, length = 0.35, from = 300, top = 1200, to = 400, q = 1 }) {
  air(out, at, length, { freq: (u) => (u < 0.45 ? from + (top - from) * Math.sin((u / 0.45) * 1.571) : to + (top - to) * Math.cos(((u - 0.45) / 0.55) * 1.571)), q, gain: (u) => gain * 0.5 * Math.sin(Math.PI * u ** 0.8) ** 2 });
}
// a tongue of fire: broad, soft noise that swells and thins out
function flame(out, at, { gain = 1, length = 1 }) {
  const swell = (u) => Math.min(1, u / 0.16) * (1 - u) ** 1.4;
  air(out, at, length, { freq: (u) => 620 - 260 * u, q: 0.6, gain: (u) => gain * 0.5 * swell(u) });
  air(out, at, length, { freq: (u) => 2100 - 1100 * u, q: 0.6, gain: (u) => gain * 0.32 * swell(u) });
}
function sing(out, at, { gain = 1, ...how }) {
  const from = Math.floor(at * SR);
  throat(rnd, how).forEach((v, i) => from + i < out.length && (out[from + i] += gain * 2 * v));
}
// many throats with one cry: hardly apart in pitch and time, so they melt into a single shout
const choir = (count, one) =>
  Array.from({ length: count }, (_, j) => {
    const [what, at, how] = one(j),
      high = vary(1, 0.022);
    return [what, at + 0.016 * rnd(), { ...how, length: vary(how.length, 0.02), tract: vary(how.tract, 0.05), pitch: how.pitch.map(([u, f]) => [u, f * high * vary(1, 0.012)]) }];
  });
const SHOUT = [[0, 0], [0.08, 0.8], [0.22, 1], [0.7, 0.85], [1, 0]],
  SWELL = [[0, 0], [0.45, 1], [0.65, 0.9], [1, 0]],
  MAN = { tract: 1, rough: 0.05, breath: 0.09, push: 1.5 },
  ELF = { tract: 1.16, rough: 0, breath: 0.09, push: 1, sway: 0.012, beat: 5.4 },
  DWARF = { tract: 0.9, rough: 0.12, breath: 0.09, push: 1.4 },
  GHOST = { tract: 0.96, rough: 0, breath: 0.9, push: 1, sway: 0.016, beat: 4 };

// wind that howls through a crypt: two narrow bands of noise that glide, the upper one a little late and a little sour
function howl(out, at, { gain = 1, length = 1.5, freq = [[0, 380], [0.45, 620], [1, 340]] }) {
  const glide = (u) => {
    const i = Math.max(1, freq.findIndex(([x]) => x >= u)),
      [a, f] = freq[i - 1],
      [b, g] = freq[i],
      k = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, (u - a) / (b - a)));
    return f + (g - f) * k;
  };
  const swell = (u) => Math.sin(Math.PI * u ** 0.75) ** 2 * (0.85 + 0.15 * Math.sin(u * length * 11));
  air(out, at, length, { freq: glide, q: 11, gain: (u) => gain * 2.4 * swell(u) });
  air(out, at + 0.06 * length, length * 0.9, { freq: (u) => 2.1 * glide(u), q: 14, gain: (u) => gain * 1.3 * swell(u) });
}
// loose bones knocking against each other: dry, irregular, quick at first and then dying away
const rattle = (count, at, span, gain = 1, rate = 1) =>
  Array.from({ length: count }, (_, i) => {
    const u = i / Math.max(1, count - 1);
    return [i % 2 ? 'boneB' : 'boneA', at + span * u ** 1.25 + 0.018 * rnd(), { gain: gain * (1 - 0.6 * u) * vary(0.85, 0.2), rate: rate * vary([1.18, 0.96, 1.34, 1.08][i % 4], 0.05), to: 0.11, fall: 0.06, high: 5600 }];
  });
// spirits: a hollow voice, a second one a beat later that never quite agrees with it, and a thin one high above
const wraith = (at, gain, length, pitch, say, loud = SWELL) =>
  [[1, 0, 0.8, 0.96, 0.9], [0.944, 0.09, 0.5, 0.9, 1], [1.498, 0.17, 0.26, 1.12, 1.1]].map(([k, late, g, tract, breath]) => [sing, at + late, { gain: gain * g, ...GHOST, tract, breath, sway: 0.022, beat: 3.1 + 1.3 * k, length: length * (1 - late * 0.4), pitch: pitch.map(([u, f]) => [u, f * k]), loud, say }]);

const make = {
  // a blade through the air, sometimes with the edge singing
  swipe: (k) => mix(0.6, 0.2, 0.2, [gust, 0, { length: 0.34, from: 380, top: [1500, 1700, 1300][k], to: 520, q: 1.1 }], ['swing', 0, { gain: 0.5, rate: [1, 1.1, 0.92][k], low: 500 }]),
  // blade on blade, three different ones
  parry: (k) => mix(1.3, 0.3, 0.4, [['clashA', 'clashB', 'clashC'][k], 0, { fall: 0.4 }], ['tap', 0.004, { gain: 0.35, rate: [1.2, 0.9, 1.05][k], fall: 0.3 }], ['shield', 0, { gain: 0.3, to: 0.12, high: 900 }]),
  // a blade bites into armour: the clash is cut short, mail and a dull body follow
  iron: (k) => mix(0.8, 0.25, 0.25, [['clashC', 'clashA', 'clashB'][k], 0, { gain: 0.5, to: 0.25, fall: 0.2, rate: [0.9, 0.85, 0.95][k] }], ['chop', 0, { gain: 0.6, to: 0.2, fall: 0.12, high: 2600 }], [knock, 0, { gain: 0.5, freq: 135 }], ['mail', 0.03, { gain: 0.45, rate: 1.1 }]),
  // caught by a shield
  buckler: (k) => mix(0.9, 0.25, 0.25, [knock, 0, { gain: 0.9, freq: [176, 158][k], life: 0.024 }], ['chop', 0, { gain: 0.7, rate: 0.85, to: 0.25, fall: 0.12, high: 2200 }], ['tap', 0.002, { gain: 0.18, rate: [0.8, 0.72][k], to: 0.3, fall: 0.2 }], ['mail', 0.05, { gain: 0.3 }]),
  // axe and hammer go through
  chop: (k) => mix(0.9, 0.25, 0.25, ['chop', 0, { rate: [0.85, 0.78][k], to: 0.32, fall: 0.18, high: 3600 }], [knock, 0, { gain: 0.8, freq: [112, 104][k], life: 0.03 }], ['stoneA', 0, { gain: 0.3, rate: 0.85, to: 0.2, fall: 0.12 }], ['mail', 0.035, { gain: 0.4, rate: 0.9 }]),
  // the war hammer: a tree trunk of a blow. Its weight is in the first tenth of a second, everything after that is what breaks.
  smash: (k) => mix(1.7, 0.3, 0.55, [knock, 0, { gain: 1.5, freq: [74, 69][k], life: 0.085 }], [knock, 0, { gain: 1, freq: [132, 124][k], life: 0.045 }], ['crash', 0, { gain: 1, from: [0.03, 0.05][k], to: 0.6, rate: 0.88, fall: 0.25 }], ['sledge', 0, { gain: 0.75, from: 0.02, rate: [0.8, 0.74][k], fall: 0.12 }], ['clashB', 0.002, { gain: 0.16, rate: 0.55, to: 0.3, fall: 0.25, high: 2600 }], ['stoneB', 0.05, { gain: 0.35, rate: 0.8, to: 0.3, fall: 0.2 }], ['mail', 0.1, { gain: 0.4, rate: 0.8 }]),
  // the same blow caught by a shield: it holds, and it rings like a dented door
  dent: (k) => mix(1.7, 0.32, 0.6, [knock, 0, { gain: 1.2, freq: [96, 90][k], life: 0.06 }], ['crash', 0, { gain: 0.7, from: 0.03, to: 0.4, fall: 0.2, high: 3000 }], ['anvilA', 0, { gain: 0.35, rate: [0.5, 0.46][k], fall: 0.5, high: 3200 }], ['shield', 0, { gain: 0.6, rate: 0.7 }], ['mail', 0.07, { gain: 0.35, rate: 0.85 }]),
  // wood and string creak while the bow is drawn
  pull: () => mix(0.8, 0.12, 0.15, ['pull', 0, { to: 0.72, rise: 0.06, fall: 0.12, low: 180 }]),
  // the string of a longbow snaps forward, the arrow leaves it and hisses away
  bow: (k) => mix(0.95, 0.18, 0.3, ['twang', 0, { rate: [1, 0.95, 1.05][k], low: 70 }], ['loose', 0, { gain: 0.75, rate: [0.94, 1, 0.9][k], from: 0.06, low: 260, high: 9000, fall: 0.15 }], [knock, 0.004, { gain: 0.35, freq: [152, 144, 160][k], life: 0.014 }], ['hiss', 0.07, { gain: 0.3, rate: [0.9, 1, 0.85][k], low: 700, rise: 0.05, fall: 0.2 }]),
  arrow: (k) => mix(0.6, 0.2, 0.2, [['bowHit', 'arrowHit'][k], 0, {}], ['arrowHit', 0, { gain: 0.6, rate: 0.9 }], ['chop', 0, { gain: 0.35, rate: 1.3, to: 0.14, high: 1600, fall: 0.08 }]),
  // one that is stopped comes apart in the air: a puff, and three harp strings falling away like sparks
  stuck: () => mix(1.1, 0.4, 0.6, [gust, 0, { gain: 0.8, length: 0.42, from: 900, top: 2300, to: 700, q: 0.8 }], ['leaves', 0, { gain: 0.35, to: 0.4, rate: 1.2, rise: 0.01, fall: 0.25, soft: true }], [knock, 0, { gain: 0.25, freq: 190, life: 0.016 }], [pluck, 0.02, { gain: 0.5, freq: 880 }], [pluck, 0.09, { gain: 0.38, freq: 659 }], [pluck, 0.17, { gain: 0.28, freq: 494 }]),
  fire: () => mix(1.25, 0.25, 0.4, [flame, 0, { length: 1.05 }]),
  // the dragon's fire: a dry rush of flame with the throat still growling in it
  blaze: () => mix(2.6, 0.3, 0.7, ['blaze', 0, { from: 0.1, to: 1.9, rise: 0.03, fall: 0.8, soft: true }], ['blazeB', 0.02, { gain: 0.55, to: 1.7, low: 300, rise: 0.05, fall: 0.8, soft: true }], ['dragonC', 0, { gain: 0.35, from: 0.5, to: 2.0, rate: 0.85, high: 1100, rise: 0.08, fall: 0.7, soft: true }], [flame, 0, { gain: 0.35, length: 1.9 }]),
  // it draws breath before that
  inhale: () => mix(1.75, 0.2, 0.3, ['inhale', 0, { from: 0.05, to: 1.6, rate: 1.12, low: 140, rise: 0.45, fall: 0.18, soft: true }], [gust, 0.35, { gain: 0.3, length: 1, from: 260, top: 900, to: 700, q: 0.8 }], ['dragonD', 0.2, { gain: 0.16, from: 0.1, to: 1.1, rate: 0.8, high: 500, rise: 0.4, fall: 0.2, soft: true }]),
  // one stroke of its wings
  wing: (k) => mix(0.85, 0.25, 0.4, [['wing', 'wingB'][k], 0, { rate: 0.85, low: 70, rise: 0.03, fall: 0.15, soft: true }], [gust, 0.02, { gain: 0.45, length: 0.42, from: 150, top: 460, to: 170, q: 0.8 }]),
  // a weapon is raised: slow air, a rustle of mail and leather
  lift: (k) => k
    ? mix(1.25, 0.2, 0.3, ['heavy', 0, { gain: 0.8, from: 0.25, to: 1.05, high: 2200, rise: 0.2, fall: 0.3, soft: true }], [gust, 0.02, { gain: 0.5, length: 0.75, from: 160, top: 560, to: 260, q: 0.9 }], ['pull', 0.05, { gain: 0.12, rate: 0.7, to: 0.5, high: 1600, rise: 0.08, fall: 0.2, soft: true }], ['mail', 0.12, { gain: 0.12, rate: 0.8, high: 3500 }])
    : mix(1.05, 0.2, 0.3, [gust, 0, { gain: 0.8, length: 0.66, from: 280, top: 1050, to: 520, q: 1 }], ['heavy', 0, { gain: 0.3, from: 0.3, to: 1, high: 1600, rise: 0.2, fall: 0.3, soft: true }], ['mail', 0.06, { gain: 0.16, high: 4500 }], ['swing', 0.2, { gain: 0.12, rate: 0.7, low: 700, rise: 0.05, fall: 0.15 }]),

  // the dice of a fight: one that counts is set forward, one that stops a blow meets a shield, the rest are swept aside
  count: (k) => mix(0.32, 0.14, 0.14, ['wood', 0, { gain: 0.8, rate: [1.12, 1.18, 1.06][k], to: 0.13, high: 5000 }], [knock, 0, { gain: 0.35, freq: [262, 270, 254][k], life: 0.011 }]),
  block: (k) => mix(0.4, 0.16, 0.18, ['wood', 0, { gain: 0.45, rate: [0.84, 0.8][k], to: 0.15, high: 3000 }], [knock, 0, { gain: 0.8, freq: [172, 164][k], life: 0.018 }], ['tap', 0.002, { gain: 0.07, rate: 0.75, to: 0.2, fall: 0.15 }]),
  sift: (k) => mix(0.6, 0.15, 0.2, [gust, 0, { gain: 0.35, length: 0.3, from: 900, top: 2100, to: 1300, q: 0.7 }], ['wood', 0.09, { gain: 0.22, rate: [1.35, 1.28][k], to: 0.1, high: 4200 }], ['wood', 0.17, { gain: 0.16, rate: [1.22, 1.4][k], to: 0.1, high: 3800 }], ['wood', 0.215, { gain: 0.1, rate: 1.3, to: 0.1, high: 3400 }]),
  // the sum is drawn: one soft stroke of a big drum
  tally: () => mix(0.95, 0.35, 0.6, [knock, 0, { gain: 1, freq: 92, life: 0.075 }], [knock, 0.002, { gain: 0.5, freq: 140, life: 0.04 }], ['mail', 0.03, { gain: 0.07, high: 3500 }]),

  // choosing a land: a wooden piece is lifted, with a trace of its house
  pick0: () => mix(0.4, 0.15, 0.15, ['wood', 0, { gain: 0.8, to: 0.16, high: 5200 }], ['mail', 0.03, { gain: 0.35, rate: 1.15, low: 900 }]),
  pick1: () => mix(0.75, 0.25, 0.35, ['wood', 0, { gain: 0.35, to: 0.14, high: 4000 }], [pluck, 0, { gain: 0.9, freq: 470 }], [pluck, 0.003, { gain: 0.3, freq: 941 }]),
  pick2: () => mix(0.6, 0.2, 0.25, ['wood', 0, { gain: 0.7, to: 0.16, rate: 0.85, high: 3800 }], ['stoneA', 0.012, { gain: 0.2, rate: 1.2, to: 0.12, fall: 0.08, high: 3000 }], ['anvilB', 0.014, { gain: 0.08, rate: 1.1, to: 0.5, fall: 0.4, high: 5000 }]),
  pick3: () => mix(0.45, 0.15, 0.15, ['wood', 0, { gain: 0.7, rate: 0.78, to: 0.18, high: 3600 }], ['mail', 0.03, { gain: 0.25, rate: 0.85, low: 700 }]),
  pick4: () => mix(0.75, 0.35, 0.5, ['boneB', 0, { gain: 0.8, rate: 1.25, to: 0.3, fall: 0.15 }], ...rattle(3, 0.055, 0.12, 0.45, 1.15), ['wood', 0, { gain: 0.3, rate: 1.1, to: 0.14, high: 4500 }], [howl, 0.02, { gain: 0.05, length: 0.5, freq: [[0, 520], [1, 420]] }]),
  pick5: () => mix(0.45, 0.2, 0.2, ['wood', 0, { gain: 0.5, to: 0.16, rate: 0.85, high: 3800 }], [gust, 0.02, { gain: 0.35, length: 0.28, from: 300, top: 700, to: 320 }]),

  // Choosing how to attack and how to defend: the same wooden piece is set down each time, and a hint of what it stands
  // for follows it. Heard every turn, so they are short, dull and quiet.
  tactic0: () => mix(0.5, 0.15, 0.2, ['wood', 0, { gain: 0.7, to: 0.16, high: 3800 }], ['drawA', 0.05, { gain: 0.16, rate: 1.1, to: 0.35, rise: 0.03, fall: 0.2, high: 4200 }]),
  tactic1: () => mix(0.5, 0.15, 0.2, ['wood', 0, { gain: 0.7, rate: 1.1, to: 0.16, high: 3800 }], [gust, 0.05, { gain: 0.4, length: 0.3, from: 420, top: 1100, to: 480 }]),
  tactic2: () => mix(0.5, 0.15, 0.2, ['wood', 0, { gain: 0.7, rate: 0.85, to: 0.18, high: 3400 }], ['stoneA', 0.09, { gain: 0.3, rate: 0.8, to: 0.25, fall: 0.15, high: 2600 }]),
  guard0: () => mix(0.55, 0.15, 0.2, ['wood', 0, { gain: 0.65, rate: 0.9, to: 0.18, high: 3400 }], [knock, 0.09, { gain: 0.5, freq: 185, life: 0.016 }], ['mail', 0.1, { gain: 0.18, high: 3600 }]),
  guard1: () => mix(0.6, 0.15, 0.2, ['wood', 0, { gain: 0.65, to: 0.16, high: 3400 }], ['leaves', 0.05, { gain: 0.4, to: 0.38, rise: 0.04, fall: 0.2, high: 4200 }]),
  guard2: () => mix(0.55, 0.15, 0.2, ['wood', 0, { gain: 0.65, rate: 1.08, to: 0.16, high: 3400 }], ['mail', 0.07, { gain: 0.35, rate: 1.05, high: 4200 }], [gust, 0.1, { gain: 0.25, length: 0.28, from: 400, top: 950, to: 450 }]),

  // recruits arrive
  muster0: () => mix(1.15, 0.25, 0.35, ['mail', 0, { gain: 0.8 }], ['mail', 0.23, { gain: 0.9, rate: 0.94 }], ['drawA', 0.36, { gain: 0.55, rate: 1.05, fall: 0.3 }]),
  muster1: () => mix(1.35, 0.3, 0.5, ['leaves', 0, { gain: 0.55, to: 0.7, fall: 0.3 }], [pluck, 0.1, { gain: 0.75, freq: 392 }], [pluck, 0.24, { gain: 0.8, freq: 494 }], [pluck, 0.38, { gain: 0.85, freq: 588 }], [pluck, 0.384, { gain: 0.3, freq: 1176 }]),
  // two strokes in the forge and a short "Hoh!" of the men
  muster2: () => mix(1.7, 0.3, 0.5, ['anvilA', 0, { gain: 0.45, rate: 0.9, high: 6500 }], ['anvilB', 0.3, { gain: 0.5, rate: 0.9, fall: 0.5, high: 6500 }], ['heave', 0.62, { gain: 1, from: 0.04, to: 0.42, rate: 0.82, high: 4200, rise: 0.03, fall: 0.14, soft: true }], ['mail', 0.6, { gain: 0.25, rate: 0.85 }]),
  muster3: () => mix(1.35, 0.25, 0.35, ['mail', 0, { gain: 0.45, rate: 0.85 }], ['orcB', 0.14, { from: 0.06, to: 0.85, rate: 0.95, rise: 0.02, fall: 0.25 }]),
  // they climb out of the ground: bones find each other, something breathes
  muster4: () => mix(2.1, 0.5, 1.1, ['boneA', 0, { gain: 0.7 }], ...rattle(10, 0.06, 0.7, 1), ...wraith(0.22, 0.34, 1.05, [[0, 147], [0.5, 175], [1, 139]], [[0, 'u'], [1, 'u']]), [howl, 0.1, { gain: 0.32, length: 1.3 }]),
  muster5: () => mix(2, 0.35, 0.6, ['wing', 0, { gain: 0.6, rate: 0.85, low: 70, fall: 0.15 }], ['wingB', 0.42, { gain: 0.6, rate: 0.85, low: 70, fall: 0.15 }], ['dragonD', 0.3, { gain: 0.8, from: 0.05, to: 1.1, rate: 0.92, high: 2600, rise: 0.12, fall: 0.5, soft: true }]),

  // to the attack
  charge0: () => mix(1.7, 0.35, 0.6, ['drawB', 0, { gain: 0.35, to: 0.6, fall: 0.25, low: 900 }], [horn, 0.12, { length: 0.42, freq: 196, gain: 0.7 }], [horn, 0.46, { length: 0.95, freq: 262 }]),
  charge1: () => mix(1.6, 0.35, 0.6, [pluck, 0, { gain: 0.6, freq: 294 }], [pluck, 0.13, { gain: 0.65, freq: 439 }], [pluck, 0.26, { gain: 0.6, freq: 588 }], ['leaves', 0.1, { gain: 0.3, to: 0.8, rise: 0.1, fall: 0.4, soft: true }]),
  charge2: () => mix(2.8, 0.38, 0.9, [knock, 0, { gain: 0.7, freq: 98, life: 0.05 }], ['shield', 0, { gain: 0.3, to: 0.2, high: 1400 }], ['anvilB', 0, { gain: 0.08, rate: 0.75, fall: 0.6, high: 5000 }], ['bellow', 0.1, { rate: 0.76, to: 1.02, high: 3800, rise: 0.08, fall: 0.55, soft: true }], ['bellow', 0.15, { gain: 0.5, rate: 0.68, to: 1.0, high: 2400, rise: 0.12, fall: 0.65, soft: true }], ['heave', 0.12, { gain: 0.55, from: 0.86, to: 1.38, rate: 0.76, high: 3600, rise: 0.04, fall: 0.3, soft: true }]),
  charge3: () => mix(1.6, 0.3, 0.5, ['drawA', 0, { gain: 0.2, rate: 0.72, fall: 0.35 }], ['orcA', 0.12, { from: 0.04, to: 1.05, rate: 0.96, fall: 0.3 }]),
  charge4: () => mix(2.7, 0.58, 1.4, ['boneB', 0, { gain: 0.5, rate: 0.9 }], ...rattle(8, 0.05, 0.55, 2.6, 0.95), ...wraith(0.1, 0.6, 1.45, [[0, 147], [0.42, 233], [0.6, 226], [1, 139]], [[0, 'u'], [0.45, 'o'], [1, 'u']]), [howl, 0.05, { gain: 0.5, length: 1.7, freq: [[0, 340], [0.45, 700], [1, 330]] }]),
  charge5: () => mix(2.7, 0.4, 0.9, ['dragonD', 0, { from: 0.02, to: 1.6, rate: 0.9, high: 3200, rise: 0.12, fall: 0.6, soft: true }], ['dragonC', 0.25, { gain: 0.4, from: 0.1, to: 1.5, rate: 0.85, high: 3000, rise: 0.3, fall: 0.7, soft: true }]),

  // A land has fallen: every house has its own cry, and it is a single one. Many at once only make noise.
  // men: a whole line cheering at once. It swells out of the field and rolls away over it; a second rank further back,
  // a little later and lower, closes the gaps.
  cry0: () => mix(4, 0.5, 1.5, ['war', 0.05, { rate: 0.93, high: 5200, rise: 0.42, fall: 1.1, soft: true }], ['yell', 0.72, { gain: 0.42, rate: 0.93, high: 4600, rise: 0.16, fall: 0.7, soft: true }], ['war', 0.17, { gain: 0.42, rate: 0.86, high: 1900, rise: 0.5, fall: 1.2, soft: true }], ['mail', 0.4, { gain: 0.05, rate: 0.9, high: 3500 }]),
  // elves: a bright horn over the wood, two notes, and their line cheering softly behind it
  cry1: () => mix(3.4, 0.55, 1.5, [horn, 0, { length: 0.4, freq: 294, gain: 0.34 }], [horn, 0.34, { length: 1.35, freq: 440, gain: 0.3 }], [horn, 0.36, { length: 1.3, freq: 294, gain: 0.2 }], ['war', 0.3, { gain: 0.75, rate: 1.1, high: 5600, rise: 0.4, fall: 1, soft: true }], ['yell', 0.75, { gain: 0.3, rate: 1.08, high: 5000, rise: 0.2, fall: 0.7, soft: true }], ['leaves', 0.2, { gain: 0.25, rise: 0.3, fall: 0.6, soft: true }]),
  // dwarves: one long, rough bellow out of broad chests, with the men around falling in, over a hammer left to ring
  cry2: () => mix(3.6, 0.42, 1.1, ['bellow', 0.04, { rate: 0.7, high: 3800, rise: 0.1, fall: 0.8, soft: true }], ['bellow', 0.09, { gain: 0.5, rate: 0.63, high: 2400, rise: 0.16, fall: 0.9, soft: true }], ['heave', 0.06, { gain: 0.55, from: 0.86, to: 1.38, rate: 0.7, high: 3600, rise: 0.04, fall: 0.3, soft: true }], [knock, 0, { gain: 0.5, freq: 98, life: 0.05 }], ['anvilB', 0, { gain: 0.1, rate: 0.75, fall: 0.6, high: 5000 }]),
  // orcs: one roar from a huge chest, its folds beating only about 60 times a second
  cry3: () => mix(2.4, 0.35, 0.8, ['orcA', 0.02, { rate: 0.88, fall: 0.3 }], ['orcB', 0.04, { gain: 0.35, to: 1.7, high: 500, fall: 0.4 }]),
  // the undead: a bell tolls in the crypt, and the choir of the dead rises and stays up there. Whatever sinks belongs to the fallen.
  cry4: () => mix(3.6, 0.65, 1.8, ['anvilA', 0, { gain: 0.5, rate: 0.36, high: 1900, fall: 1.2 }], ...wraith(0.18, 0.62, 2.1, [[0, 131], [0.3, 196], [0.5, 262], [0.85, 262], [1, 247]], [[0, 'u'], [0.35, 'o'], [0.55, 'a'], [1, 'a']]), [howl, 0.1, { gain: 0.5, length: 2.3, freq: [[0, 320], [0.5, 780], [1, 700]] }], ...rattle(12, 0.1, 1.25, 2.8)),
  // the dragon: a growl deep in the chest that opens into one long, hoarse roar and rolls away
  cry5: () => mix(5.2, 0.45, 1.6, ['dragonC', 0.12, { rate: 0.86, high: 4200, rise: 0.35, fall: 1.7, soft: true }], ['dragonD', 0, { gain: 0.85, rate: 0.74, high: 1500, rise: 0.15, fall: 0.9, soft: true }], ['dragonC', 0.2, { gain: 0.5, rate: 0.6, to: 2.2, high: 900, rise: 0.4, fall: 1.2, soft: true }], ['wing', 0, { gain: 0.3, rate: 0.8, low: 70, fall: 0.15 }]),

  // The last cry of whoever falls: one voice that breaks and sinks, never a scream that hurts.
  death0: () => mix(2.1, 0.38, 0.9, ['dieA', 0, { rate: 0.95, high: 5200, rise: 0.03, fall: 0.3, soft: true }]),
  death1: () => mix(2, 0.42, 1, ['dieD', 0, { rate: 1.04, high: 6000, rise: 0.03, fall: 0.35, soft: true }]),
  death2: () => mix(2.3, 0.4, 0.95, ['dieB', 0, { rate: 0.84, high: 4200, rise: 0.04, fall: 0.35, soft: true }]),
  death3: () => mix(2.7, 0.38, 0.9, ['beastA', 0, { from: 0.08, rate: 0.9, rise: 0.05, fall: 0.5, soft: true }], ['orcB', 0.04, { gain: 0.4, to: 1, rate: 0.8, high: 700, rise: 0.08, fall: 0.5, soft: true }]),
  // the spell lets go of them: the voice drains away and the bones have nothing left to hold them
  death4: () => mix(3.1, 0.62, 1.6, ...wraith(0, 0.66, 1.7, [[0, 294], [0.22, 277], [1, 87]], [[0, 'a'], [0.4, 'o'], [1, 'u']], [[0, 0], [0.1, 1], [0.5, 0.65], [1, 0]]), [howl, 0.05, { gain: 0.5, length: 1.6, freq: [[0, 820], [1, 250]] }], ...rattle(8, 0.4, 0.7, 2.4, 0.9)),
  death5: () => mix(5, 0.45, 1.6, ['beastB', 0.05, { rate: 0.72, to: 2.4, low: 85, high: 3800, rise: 0.08, fall: 1.4, soft: true }], ['dragonD', 0, { gain: 0.5, rate: 0.7, to: 1.3, low: 85, high: 1800, rise: 0.1, fall: 0.8, soft: true }]),
  death6: () => mix(2, 0.38, 0.9, ['dieC', 0, { from: 0.05, rate: 0.98, high: 5200, rise: 0.03, fall: 0.3, soft: true }]),
  death7: () => mix(1.9, 0.4, 0.95, ['dieE', 0, { rate: 0.9, high: 5000, rise: 0.03, fall: 0.2, soft: true }], ['mail', 0.02, { gain: 0.08, rate: 0.9, high: 4000 }]),
  death8: () => mix(3, 0.55, 1.7, ['dieB', 0, { rate: 1.0, high: 4600, rise: 0.05, fall: 0.35, soft: true }], ['dieA', 0.03, { gain: 0.4, rate: 0.8, high: 3000, rise: 0.05, fall: 0.35, soft: true }]),
  // and the body on the ground: plate, leather, bones, and a dragon that makes the earth tremble
  drop0: () => mix(1.3, 0.28, 0.4, [knock, 0, { gain: 0.9, freq: 92, life: 0.05 }], ['crash', 0, { gain: 0.6, from: 0.03, to: 0.5, fall: 0.25, high: 2200 }], ['shield', 0.01, { gain: 0.35, rate: 0.85 }], ['mail', 0.02, { gain: 0.8, rate: 0.85 }], [knock, 0.17, { gain: 0.4, freq: 110, life: 0.03 }], ['mail', 0.18, { gain: 0.45 }], ['clashB', 0.2, { gain: 0.07, rate: 0.7, to: 0.3, fall: 0.25, high: 3500 }]),
  drop1: () => mix(1.2, 0.28, 0.4, [knock, 0, { gain: 0.9, freq: 86, life: 0.05 }], ['crash', 0, { gain: 0.8, from: 0.03, to: 0.6, fall: 0.3, high: 3000 }], [knock, 0.16, { gain: 0.35, freq: 104, life: 0.03 }], ['wood', 0.2, { gain: 0.3, rate: 0.75, high: 3500 }], ['wood', 0.29, { gain: 0.16, rate: 0.82, high: 3200 }]),
  drop2: () => mix(1.9, 0.36, 0.7, [knock, 0, { gain: 0.4, freq: 120, life: 0.03 }], ['boneA', 0, { gain: 0.9 }], ['boneB', 0.08, { gain: 0.7, rate: 0.92 }], ...rattle(10, 0.13, 0.75, 0.75, 1.05), ['wood', 0.26, { gain: 0.25, rate: 0.8, high: 3500 }]),
  drop3: () => mix(2.6, 0.38, 0.9, [knock, 0, { gain: 1.4, freq: 60, life: 0.12 }], [knock, 0, { gain: 0.8, freq: 105, life: 0.06 }], ['crash', 0, { rate: 0.66, from: 0.02, fall: 0.4 }], ['stoneB', 0.06, { gain: 0.3, rate: 0.7, to: 0.35, fall: 0.2 }], [knock, 0.42, { gain: 0.7, freq: 72, life: 0.08 }], ['crash', 0.42, { gain: 0.45, rate: 0.8, from: 0.05, to: 0.6, fall: 0.3, high: 1800 }]),

  // what becomes of the fallen: he crumbles to dust, he burns to ashes, or the mist of the undead closes over him
  fade0: () => mix(1.9, 0.4, 0.9, [gust, 0, { gain: 0.5, length: 1.3, from: 500, top: 1500, to: 2400, q: 0.6 }], ['leaves', 0.05, { gain: 0.3, rate: 1.3, rise: 0.2, fall: 0.5, high: 6000, soft: true }], ['stoneB', 0.1, { gain: 0.1, rate: 1.4, rise: 0.05, fall: 0.3, high: 5000 }]),
  fade1: () => mix(2, 0.3, 0.6, [flame, 0, { gain: 1, length: 1.6 }], ['blazeB', 0, { gain: 0.35, to: 1.4, low: 400, rise: 0.15, fall: 0.8, soft: true }]),
  fade2: () => mix(1.6, 0.32, 0.5, [gust, 0, { gain: 0.9, length: 1.2, from: 620, top: 860, to: 105, q: 0.8 }], [gust, 0.08, { gain: 0.4, length: 1, from: 1700, top: 2300, to: 420, q: 0.6 }], [knock, 1, { gain: 0.4, freq: 62, life: 0.06 }]),
  fade3: () => mix(2.2, 0.35, 0.7, ['leaves', 0, { gain: 0.8, rise: 0.08, fall: 0.5, soft: true }], ['leaves', 0.42, { gain: 0.6, rate: 1.22, rise: 0.2, fall: 0.6, soft: true }], [gust, 0.1, { gain: 0.45, length: 1.7, from: 420, top: 1250, to: 700, q: 0.7 }]),
  // the scythe: a long, hollow sweep with a whisper in it
  reap: (k) => mix(1.2, 0.45, 0.8, [gust, 0, { gain: 0.9, length: 0.42, from: 300, top: [1100, 1000][k], to: 380, q: 1.1 }], ['swing', 0.02, { gain: 0.3, rate: [0.78, 0.72][k], low: 500 }], [howl, 0, { gain: 0.45, length: 0.7, freq: [[0, 420], [0.4, [880, 800][k]], [1, 380]] }]),
  // and its blow: steel, bones that jar, and cold breath rushing out
  rend: (k) => mix(1.7, 0.45, 1, [['clashA', 'clashC'][k], 0, { gain: 0.35, to: 0.25, fall: 0.2, rate: [0.8, 0.76][k] }], ['chop', 0, { gain: 0.6, to: 0.22, fall: 0.12, high: 2600 }], [knock, 0, { gain: 0.5, freq: [118, 112][k], life: 0.03 }], ['boneA', 0.01, { gain: 0.35, rate: [0.9, 0.96][k] }], ...rattle(5, 0.06, 0.3, 0.32), [howl, 0.03, { gain: 0.55, length: 1.1, freq: [[0, 720], [0.3, 560], [1, 260]] }]),

  // moving within the realm: boots and mail, no fanfare
  walk: () => mix(0.95, 0.2, 0.25, ['mail', 0, { gain: 0.7, high: 6500 }], ['mail', 0.24, { gain: 0.8, rate: 0.93, high: 6500 }], ['mail', 0.48, { gain: 0.6, rate: 1.04, high: 6500 }]),
  // walls go up: stone set on stone, a mallet after it
  build: () => mix(1.1, 0.25, 0.3, ['stoneB', 0, { gain: 0.9, to: 0.4, fall: 0.2 }], ['stoneA', 0.02, { gain: 0.3, rate: 0.75 }], ['chop', 0.3, { gain: 0.6, rate: 1.2, to: 0.22, fall: 0.12 }], ['chop', 0.48, { gain: 0.7, rate: 1.12, to: 0.3, fall: 0.2 }]),
  // One die on a wooden table, touching it when style.css lets it (26, 47, 63, 75 and 85 % of 1.4 s).
  // Measured on real recordings: a clack is noise, not a tone. It is loud from 1.5 to 8 kHz, 10 dB down
  // after 4 ms and 20 dB after about 15, over a soft knock of the table near 250 Hz.
  die(k) {
    const o = blank(1.75),
      shell = [0.85, 1.2, 1.7, 2.3, 3.2, 4.3, 5.6].map((f) => vary(f * 1000 * [1, 1.06, 0.95, 1.1, 0.98, 1.03][k], 0.05)),
      table = vary(255, 0.1);
    const clack = (at, force) => {
      // softer contacts lose their brightness first
      const bright = force ** 0.35;
      tick(o, at, 0.7 * force * bright, 0.0006, 3600);
      shell.forEach((f, j) => {
        const g = [0.42, 0.6, 0.9, 1, 1, 0.9, 0.6][j] * (0.6 + 0.7 * rnd()) * force * (j > 3 ? bright : 1),
          life = 0.0038 - 0.0003 * j;
        air(o, at + 0.0002 * rnd(), 0.05, { freq: () => f, q: 4.5, gain: (u) => 6 * g * (Math.exp((-u * 0.05) / life) + 0.16 * Math.exp((-u * 0.05) / 0.012)) });
      });
      air(o, at, 0.09, { freq: () => table, q: 2.2, gain: (u) => 2.4 * force * Math.exp(-u * 6) });
      thud(o, at, 210, 165, 0.013, 0.13 * force);
    };
    for (const [at, force] of [[0.364, 1], [0.658, 0.72], [0.882, 0.46], [1.05, 0.28], [1.19, 0.17]]) {
      const t = at + 0.006 * (rnd() - 0.5),
        f = vary(force, 0.15);
      clack(t, f);
      // a corner first, then the edge or the face
      if (at < 1) clack(t + 0.011 + 0.014 * rnd(), f * (0.35 + 0.45 * rnd()));
      if (rnd() < 0.5) clack(t + 0.045 + 0.03 * rnd(), f * 0.22);
    }
    // it rocks to rest, faster and fainter
    for (let i = 0, at = 1.25, step = 0.042; i < 5; i++, at += step, step *= 0.74) clack(at, 0.1 * 0.7 ** i);
    // plastic on wood has nothing left above 8 kHz
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < o.length; i++) o[i] = o[i - 1] + 0.68 * (o[i] - o[i - 1]);
    return room(o, 0.22, 0.16, 0.5);
  },
};
// how loud the loudest 0.3 s are (dB): what is heard often is quiet, what matters is not
const LOUD = { swipe: -27, parry: -21, iron: -20, buckler: -20, chop: -19, pull: -33, bow: -20, arrow: -20, stuck: -23, fire: -21, blaze: -19, inhale: -29, wing: -28, lift: -29, count: -32, block: -31, sift: -36, tally: -29, die: -29, pick: -31, tactic: -35, guard: -34, smash: -14.5, dent: -17, death: -22, drop: -23, muster: -26, charge: -23, cry: -21, walk: -28, build: -24, fade: -27, reap: -25, rend: -19.5 };
// one house by itself
const OWN = { drop3: -19, death5: -20, cry3: -19.5, charge3: -21.5, muster3: -24.5, fade2: -24 };
const DRIVE = { die: 1.9, smash: 2, dent: 1.6 };
const TAKES = { reap: 2, rend: 2, smash: 2, dent: 2, wing: 2, lift: 2, count: 3, block: 2, sift: 2, swipe: 3, parry: 3, iron: 3, buckler: 2, chop: 2, bow: 3, arrow: 2, die: 6 };

const work = mkdtempSync(join(tmpdir(), 'krone-')),
  target = fileURLToPath(new URL('../../public/krone/sound/', import.meta.url));
for (const old of readdirSync(target)) rmSync(join(target, old));
for (const name of Object.keys(make))
  for (let k = 0; k < (TAKES[name] || 1); k++) {
    // one sound per house is numbered by the house
    const file = /\d$/.test(name) ? name : name + k;
    seed = name.length * 7919 + name.charCodeAt(0) * 131 + k * 37;
    const x = make[name](k);
    // no rumble below hearing, gentle saturation on the peaks, a clean end
    let slow = 0,
      peak = 0;
    for (let i = 0; i < x.length; i++) {
      slow += 0.004 * (x[i] - slow);
      x[i] -= slow;
      peak = Math.max(peak, Math.abs(x[i]));
    }
    const data = Buffer.alloc(x.length * 2),
      fade = 0.06 * SR;
    let top = 0;
    for (let i = 0; i < x.length; i++) {
      x[i] = Math.tanh((x[i] / peak) * (DRIVE[name] || 1.1)) * Math.min(1, (x.length - 1 - i) / fade);
      top = Math.max(top, Math.abs(x[i]));
    }
    let energy = 0, most = 0, below = 0;
    const span = Math.round(0.3 * SR),
      heard = x.map((v) => v - (below += 0.02 * (v - below)));
    for (let i = 0; i < x.length + span; i++) {
      energy += (heard[i] || 0) ** 2 - (heard[i - span] || 0) ** 2;
      most = Math.max(most, energy / span);
    }
    const loud = Math.min(0.9, (10 ** ((OWN[name] ?? LOUD[name.replace(/\d$/, '')]) / 20) / Math.sqrt(most)) * top);
    for (let i = 0; i < x.length; i++) data.writeInt16LE(Math.round((x[i] / top) * loud * 32767), i * 2);
    const headBytes = Buffer.alloc(44);
    headBytes.write('RIFF', 0);
    headBytes.writeUInt32LE(36 + data.length, 4);
    headBytes.write('WAVEfmt ', 8);
    headBytes.writeUInt32LE(16, 16);
    headBytes.writeUInt16LE(1, 20);
    headBytes.writeUInt16LE(1, 22);
    headBytes.writeUInt32LE(SR, 24);
    headBytes.writeUInt32LE(SR * 2, 28);
    headBytes.writeUInt16LE(2, 32);
    headBytes.writeUInt16LE(16, 34);
    headBytes.write('data', 36);
    headBytes.writeUInt32LE(data.length, 40);
    const wav = join(work, file + '.wav');
    writeFileSync(wav, Buffer.concat([headBytes, data]));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-b:a', '128k', join(target, file + '.mp3')]);
  }
rmSync(work, { recursive: true });
