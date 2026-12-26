// node client/art/krone/sounds.mjs   Builds every sound of the game by calculation (needs ffmpeg).
// The models are measurements of real recordings (measured.json, their sources in SOUNDS.md); no recording is used itself.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shout } from './shout.mjs';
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
function lay(out, name, at, { gain = 1, rate = 1, from = 0, to = 9, low = 0, high = 0, rise = 0.002, fall = 0.03 } = {}) {
  // what a microphone picks up below that is rumble; bodies are added by knock()
  low = Math.max(low, 130);
  const x = (rebuilt[name] ??= rebuild(measured[name], rnd)),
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
    out[start + i] += gain * v * Math.min(1, i / (rise * SR), left / (fall * SR));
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
function call(out, at, { name, gain = 1, ...how }) {
  const from = Math.floor(at * SR);
  shout(name, rnd, how).forEach((v, i) => from + i < out.length && (out[from + i] += gain * 2 * v));
}
// Men who shout as loud as they can are far higher than when they speak, and no two hit the same note.
const crowd = (count, hz) =>
  Array.from({ length: count }, () => {
    const f = hz * 2 ** ((rnd() + rnd() - 1) * 0.42),
      late = 0.05 * rnd();
    return [[0, f * 0.78], [0.1 + late, f * 0.97], [0.35 + 0.2 * rnd(), f], [0.75, f * (0.93 + 0.06 * rnd())], [1, f * 0.74]];
  });
// an orc: one big, hoarse throat that strains upwards and never slides into the deep
const orc = (hz) => [[[0, hz * 0.8], [0.14, hz], [0.6, hz * 0.96], [1, hz * 0.86]]];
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
  GHOST = { tract: 0.96, rough: 0, breath: 0.9, push: 1, sway: 0.016, beat: 4 },
  DRAGON = { tract: 0.58, rough: 0.9, breath: 1.6, push: 2, sway: 0.008 };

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
  // the string snaps forward and the arrow is gone
  bow: (k) => mix(0.75, 0.15, 0.2, ['bowB', 0, { rate: [1, 1.05, 0.96][k], low: 90 }], [['bowC', 'bowA', 'bowC'][k], 0, { gain: 0.45, rate: [1, 1, 1.08][k], low: 160 }]),
  arrow: (k) => mix(0.6, 0.2, 0.2, [['bowHit', 'arrowHit'][k], 0, {}], ['arrowHit', 0, { gain: 0.6, rate: 0.9 }], ['chop', 0, { gain: 0.35, rate: 1.3, to: 0.14, high: 1600, fall: 0.08 }]),
  // it sticks in a shield instead
  stuck: () => mix(0.7, 0.2, 0.2, ['bowHit', 0, { rate: 1.1 }], ['chop', 0, { gain: 0.8, rate: 1.15, to: 0.25, fall: 0.15 }], ['wood', 0.02, { gain: 0.3, rate: 0.8 }]),
  fire: () => mix(1.25, 0.25, 0.4, [flame, 0, { length: 1.05 }]),

  // choosing a land: a wooden piece is lifted, with a trace of its house
  pick0: () => mix(0.4, 0.15, 0.15, ['wood', 0, { gain: 0.8, to: 0.16, high: 5200 }], ['mail', 0.03, { gain: 0.35, rate: 1.15, low: 900 }]),
  pick1: () => mix(0.75, 0.25, 0.35, ['wood', 0, { gain: 0.35, to: 0.14, high: 4000 }], [pluck, 0, { gain: 0.9, freq: 470 }], [pluck, 0.003, { gain: 0.3, freq: 941 }]),
  pick2: () => mix(0.6, 0.2, 0.25, ['wood', 0, { gain: 0.6, to: 0.16, rate: 0.85, high: 4000 }], ['anvilB', 0.012, { gain: 0.22, rate: 1.35, to: 0.55, fall: 0.35 }]),
  pick3: () => mix(0.45, 0.15, 0.15, ['wood', 0, { gain: 0.7, rate: 0.78, to: 0.18, high: 3600 }], ['mail', 0.03, { gain: 0.25, rate: 0.85, low: 700 }]),
  pick4: () => mix(0.5, 0.3, 0.35, ['boneB', 0, { gain: 0.8, rate: 1.25, to: 0.3, fall: 0.15 }], ['wood', 0, { gain: 0.35, rate: 1.1, to: 0.14, high: 4500 }]),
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
  muster2: () => mix(1.3, 0.3, 0.4, ['anvilA', 0, { gain: 0.6 }], ['anvilA', 0.19, { gain: 0.35, rate: 1.03, to: 0.3 }], ['anvilB', 0.4, { gain: 0.85, fall: 0.4 }], ['mail', 0.42, { gain: 0.4 }]),
  muster3: () => mix(1.1, 0.25, 0.3, ['mail', 0, { gain: 0.6, rate: 0.85 }], ['drawA', 0.1, { gain: 0.3, rate: 0.75, fall: 0.3 }], [call, 0.2, { gain: 0.7, name: 'grunt', stretch: 1.15, throats: orc(128), uneven: 0.012, air: 0.4, fine: true }]),
  muster4: () => mix(1.4, 0.4, 0.8, ['boneA', 0, { gain: 0.8 }], ['boneB', 0.18, { gain: 0.6, rate: 1.15 }], [sing, 0.2, { gain: 0.45, ...GHOST, length: 0.9, pitch: [[0, 185], [0.4, 208], [1, 165]], loud: SWELL, say: [[0, 'u'], [1, 'u']] }]),
  muster5: () => mix(1.3, 0.3, 0.4, [gust, 0, { gain: 0.8, length: 0.42, from: 180, top: 520, to: 200, q: 0.8 }], [gust, 0.4, { gain: 0.8, length: 0.42, from: 180, top: 480, to: 200, q: 0.8 }], [sing, 0.42, { gain: 0.5, ...DRAGON, length: 0.6, pitch: [[0, 104], [0.3, 122], [1, 92]], loud: SWELL, say: [[0, 'u'], [0.4, 'o'], [1, 'u']] }]),

  // to the attack
  charge0: () => mix(1.7, 0.35, 0.6, ['drawB', 0, { gain: 0.35, to: 0.6, fall: 0.25, low: 900 }], [horn, 0.12, { length: 0.42, freq: 196, gain: 0.7 }], [horn, 0.46, { length: 0.95, freq: 262 }]),
  charge1: () => mix(1.6, 0.35, 0.6, [pluck, 0, { gain: 0.6, freq: 294 }], [pluck, 0.13, { gain: 0.65, freq: 439 }], [pluck, 0.26, { gain: 0.6, freq: 588 }], ['bowB', 0.46, { gain: 0.5, low: 160 }]),
  charge2: () => mix(1.5, 0.35, 0.6, ['anvilB', 0, { gain: 0.55, rate: 0.8, fall: 0.5 }], ...choir(5, () => [sing, 0.1, { gain: 0.36, ...DWARF, length: 0.5, pitch: [[0, 124], [0.3, 138], [1, 108]], loud: SHOUT, say: [[0, 'o'], [1, 'u']] }])),
  charge3: () => mix(1.6, 0.3, 0.5, ['drawA', 0, { gain: 0.35, rate: 0.72, fall: 0.35 }], [call, 0.12, { name: 'roar', stretch: 0.85, throats: orc(158), uneven: 0.012, fine: true }]),
  charge4: () => mix(1.9, 0.5, 1, ['boneB', 0, { gain: 0.5, rate: 0.9 }], [sing, 0.08, { gain: 0.8, ...GHOST, length: 1.15, pitch: [[0, 175], [0.45, 233], [1, 165]], loud: SWELL, say: [[0, 'u'], [0.5, 'o'], [1, 'u']] }]),
  charge5: () => mix(1.7, 0.35, 0.6, [gust, 0, { gain: 0.7, length: 0.45, from: 180, top: 560, to: 200, q: 0.8 }], [sing, 0.2, { gain: 1, ...DRAGON, length: 0.95, pitch: [[0, 102], [0.25, 140], [0.65, 128], [1, 92]], loud: SHOUT, say: [[0, 'u'], [0.22, 'a'], [0.75, 'a'], [1, 'o']] }], [flame, 0.3, { gain: 0.3, length: 0.9 }]),

  // A land has fallen: every house has its own cry, and it is a single one. Many at once only make noise.
  // men: a whole line cheering at once
  cry0: () => mix(2.1, 0.45, 0.9, [call, 0.02, { name: 'cheer', size: 1.06, stretch: 1.1, throats: crowd(16, 290), air: 0.35 }]),
  // elves: one clear call over a harp
  cry1: () => mix(2.2, 0.5, 1.1, ...choir(3, () => [sing, 0.02, { gain: 0.42, ...ELF, length: 1.35, pitch: [[0, 392], [0.25, 440], [0.4, 494], [0.8, 494], [1, 466]], loud: SWELL, say: [[0, 'u'], [0.3, 'a'], [1, 'a']] }]), [pluck, 0.05, { gain: 0.35, freq: 392 }], [pluck, 0.2, { gain: 0.35, freq: 494 }], [pluck, 0.35, { gain: 0.35, freq: 588 }]),
  // dwarves: one deep "Hooo!" on a stroke of the hammer
  cry2: () => mix(2, 0.4, 0.8, ...choir(7, () => [sing, 0.03, { gain: 0.36, ...DWARF, length: 1.05, pitch: [[0, 118], [0.25, 146], [0.7, 140], [1, 106]], loud: SHOUT, say: [[0, 'o'], [0.7, 'o'], [1, 'u']] }]), ['anvilB', 0, { gain: 0.3, rate: 0.8, to: 0.8, fall: 0.4 }]),
  // orcs: one deep roar
  cry3: () => mix(2.2, 0.35, 0.7, [call, 0.02, { name: 'roar', size: 1.08, stretch: 1.3, throats: orc(146), uneven: 0.012, fine: true }]),
  // the undead: a hollow wail that rises out of the ground
  cry4: () => mix(2.5, 0.6, 1.3, [sing, 0.03, { gain: 0.8, ...GHOST, length: 1.55, pitch: [[0, 165], [0.4, 247], [0.6, 240], [1, 156]], loud: SWELL, say: [[0, 'u'], [0.5, 'o'], [1, 'u']] }], ['boneA', 0.05, { gain: 0.35 }]),
  // the dragon: one big roar with fire in it
  cry5: () => mix(2.4, 0.45, 1, [sing, 0.02, { gain: 1, ...DRAGON, length: 1.6, pitch: [[0, 98], [0.22, 150], [0.6, 138], [1, 86]], loud: SHOUT, say: [[0, 'u'], [0.2, 'a'], [0.75, 'a'], [1, 'o']] }], [flame, 0.25, { gain: 0.35, length: 1.4 }]),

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
const LOUD = { swipe: -27, parry: -21, iron: -20, buckler: -20, chop: -19, bow: -22, arrow: -20, stuck: -20, fire: -21, die: -29, pick: -31, tactic: -35, guard: -34, muster: -26, charge: -23, cry: -21, walk: -28, build: -24 };
const TAKES = { swipe: 3, parry: 3, iron: 3, buckler: 2, chop: 2, bow: 3, arrow: 2, die: 6 };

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
      x[i] = Math.tanh((x[i] / peak) * (name === 'die' ? 1.9 : 1.1)) * Math.min(1, (x.length - 1 - i) / fade);
      top = Math.max(top, Math.abs(x[i]));
    }
    let energy = 0, most = 0, below = 0;
    const span = Math.round(0.3 * SR),
      heard = x.map((v) => v - (below += 0.02 * (v - below)));
    for (let i = 0; i < x.length + span; i++) {
      energy += (heard[i] || 0) ** 2 - (heard[i - span] || 0) ** 2;
      most = Math.max(most, energy / span);
    }
    const loud = Math.min(0.9, (10 ** (LOUD[name.replace(/\d$/, '')] / 20) / Math.sqrt(most)) * top);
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
