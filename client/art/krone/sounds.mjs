// node client/art/krone/sounds.mjs   Builds every sound of the game by calculation (needs ffmpeg).
// The models are measurements of real recordings (measured.json, their sources in SOUNDS.md); no recording is used itself.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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
// a big skin drum: the tones of a round skin, the high ones die first, and the dry slap of the stick
function drum(out, at, { gain = 1, freq = 80, life = 0.19 }) {
  const from = Math.floor(at * SR);
  [[1, 1, 1], [1.59, 0.5, 0.62], [2.14, 0.3, 0.45], [2.65, 0.18, 0.34], [3.5, 0.1, 0.22]].forEach(([ratio, g, last]) => {
    let p = 0;
    for (let i = 0; i < life * last * 6 * SR && from + i < out.length; i++) {
      const t = i / SR;
      p += (TAU * freq * ratio * (1 + 0.07 * Math.exp(-t / 0.025))) / SR;
      out[from + i] += gain * 0.62 * g * Math.sin(p) * Math.exp(-t / (life * last)) * (1 - Math.exp(-t / 0.0009));
    }
  });
  air(out, at, 0.05, { freq: () => 1500, q: 0.8, gain: (u) => gain * 0.5 * Math.exp(-u * 9) });
  air(out, at, 0.09, { freq: () => 420, q: 1, gain: (u) => gain * 0.4 * Math.exp(-u * 7) });
}
function sing(out, at, { gain = 1, ...how }) {
  const from = Math.floor(at * SR);
  throat(rnd, how).forEach((v, i) => from + i < out.length && (out[from + i] += gain * 2 * v));
}
// many throats: each a little higher, bigger, later than the next
const choir = (count, one) =>
  Array.from({ length: count }, (_, j) => {
    const [what, at, how] = one(j),
      high = vary(1, 0.09);
    return [what, at + 0.03 * rnd(), { ...how, length: vary(how.length, 0.06), tract: vary(how.tract, 0.05), pitch: how.pitch.map(([u, f]) => [u, f * high * vary(1, 0.012)]) }];
  });
const SHOUT = [[0, 0], [0.08, 0.8], [0.22, 1], [0.7, 0.85], [1, 0]],
  SWELL = [[0, 0], [0.45, 1], [0.65, 0.9], [1, 0]],
  MAN = { tract: 1, rough: 0.12, breath: 0.07, push: 2.2 },
  ELF = { tract: 1.19, rough: 0, breath: 0.05, push: 1.2, sway: 0.018, beat: 5.6 },
  DWARF = { tract: 0.9, rough: 0.22, breath: 0.06, push: 2.2 },
  ORC = { tract: 0.76, rough: 0.75, breath: 0.22, push: 3.4, sway: 0.03, beat: 7 },
  GHOST = { tract: 0.94, rough: 0.04, breath: 0.42, push: 1, sway: 0.03, beat: 3.6 },
  DRAGON = { tract: 0.52, rough: 0.9, breath: 0.4, push: 4, sway: 0.035, beat: 6 };

const make = {
  // a blade through the air, sometimes with the edge singing
  swipe: (k) => mix(0.6, 0.2, 0.2, ['swing', 0, { rate: [1, 1.1, 0.92][k] }], ['flap', 0.05, { gain: 0.25, rate: 1.7, to: 0.4, low: 500 }]),
  // blade on blade, three different ones
  parry: (k) => mix(1.3, 0.3, 0.4, [['clashA', 'clashB', 'clashC'][k], 0, { fall: 0.4 }], ['tap', 0.004, { gain: 0.35, rate: [1.2, 0.9, 1.05][k], fall: 0.3 }], ['shield', 0, { gain: 0.3, to: 0.12, high: 900 }]),
  // a blade bites into armour: the clash is cut short, mail and a dull body follow
  iron: (k) => mix(0.8, 0.25, 0.25, [['clashC', 'clashA', 'clashB'][k], 0, { gain: 0.55, to: 0.2, fall: 0.15, rate: [0.9, 0.85, 0.95][k] }], ['chop', 0, { gain: 0.7, to: 0.22, fall: 0.12, high: 2400 }], [drum, 0, { gain: 0.4, freq: 120, life: 0.07 }], ['mail', 0.03, { gain: 0.5, rate: 1.1 }]),
  // caught by a shield
  buckler: (k) => mix(1, 0.3, 0.3, ['shield', 0, { rate: [0.8, 0.7][k], to: 0.6, fall: 0.35 }], ['chop', 0, { gain: 0.8, rate: 0.85, to: 0.3, high: 1800 }], [drum, 0, { gain: 0.45, freq: 98, life: 0.08 }], ['mail', 0.05, { gain: 0.3 }]),
  // axe and hammer go through
  chop: (k) => mix(1, 0.3, 0.3, ['chop', 0, { rate: [0.8, 0.72][k], to: 0.4, fall: 0.2 }], [drum, 0, { gain: 0.7, freq: 82, life: 0.1 }], ['stoneA', 0, { gain: 0.35, rate: 0.8, to: 0.25, fall: 0.15 }], ['mail', 0.035, { gain: 0.45, rate: 0.9 }], ['boneA', 0.01, { gain: 0.25, to: 0.2 }]),
  // the string snaps forward and the arrow is gone
  bow: (k) => mix(0.75, 0.15, 0.2, ['bowB', 0, { rate: [1, 1.05, 0.96][k], low: 90 }], [['bowC', 'bowA', 'bowC'][k], 0, { gain: 0.45, rate: [1, 1, 1.08][k], low: 160 }]),
  arrow: (k) => mix(0.6, 0.2, 0.2, [['bowHit', 'arrowHit'][k], 0, {}], ['arrowHit', 0, { gain: 0.6, rate: 0.9 }], ['chop', 0, { gain: 0.35, rate: 1.3, to: 0.14, high: 1600, fall: 0.08 }]),
  // it sticks in a shield instead
  stuck: () => mix(0.7, 0.2, 0.2, ['bowHit', 0, { rate: 1.1 }], ['chop', 0, { gain: 0.8, rate: 1.15, to: 0.25, fall: 0.15 }], ['wood', 0.02, { gain: 0.3, rate: 0.8 }]),
  fire: () => mix(1.25, 0.25, 0.4, ['fireA', 0, { rate: 0.8, rise: 0.02, fall: 0.4 }], ['fireB', 0, { gain: 0.8, from: 0.3, rise: 0.06, fall: 0.5 }]),

  // choosing a land: a wooden piece is lifted, with a trace of its house
  pick0: () => mix(0.4, 0.15, 0.15, ['wood', 0, { gain: 0.8, to: 0.16, high: 5200 }], ['mail', 0.03, { gain: 0.35, rate: 1.15, low: 900 }]),
  pick1: () => mix(0.75, 0.25, 0.35, ['wood', 0, { gain: 0.35, to: 0.14, high: 4000 }], ['harp', 0, { gain: 0.9, rate: 1.2, fall: 0.35 }], ['harp', 0.003, { gain: 0.3, rate: 2.4 }]),
  pick2: () => mix(0.6, 0.2, 0.25, ['wood', 0, { gain: 0.6, to: 0.16, rate: 0.85, high: 4000 }], ['anvilB', 0.012, { gain: 0.22, rate: 1.35, to: 0.55, fall: 0.35 }]),
  pick3: () => mix(0.6, 0.2, 0.25, ['wood', 0, { gain: 0.45, rate: 0.75, to: 0.16, high: 3000 }], [drum, 0, { gain: 0.8, freq: 105, life: 0.13 }]),
  pick4: () => mix(0.5, 0.3, 0.35, ['boneB', 0, { gain: 0.8, rate: 1.25, to: 0.3, fall: 0.15 }], ['wood', 0, { gain: 0.35, rate: 1.1, to: 0.14, high: 4500 }]),
  pick5: () => mix(0.5, 0.2, 0.2, ['wood', 0, { gain: 0.4, to: 0.15, rate: 0.85, high: 3500 }], ['flap', 0.01, { gain: 0.9, rate: 1.1, to: 0.36, fall: 0.15 }]),

  // recruits arrive
  muster0: () => mix(1.15, 0.25, 0.35, ['mail', 0, { gain: 0.8 }], ['mail', 0.23, { gain: 0.9, rate: 0.94 }], ['drawA', 0.36, { gain: 0.55, rate: 1.05, fall: 0.3 }]),
  muster1: () => mix(1.35, 0.3, 0.5, ['leaves', 0, { gain: 0.55, to: 0.7, fall: 0.3 }], ['harp', 0.1, { gain: 0.75 }], ['harp', 0.24, { gain: 0.8, rate: 1.26 }], ['harp', 0.38, { gain: 0.85, rate: 1.5, fall: 0.4 }], ['harp', 0.384, { gain: 0.3, rate: 3, fall: 0.2 }]),
  muster2: () => mix(1.3, 0.3, 0.4, ['anvilA', 0, { gain: 0.6 }], ['anvilA', 0.19, { gain: 0.35, rate: 1.03, to: 0.3 }], ['anvilB', 0.4, { gain: 0.85, fall: 0.4 }], ['mail', 0.42, { gain: 0.4 }]),
  muster3: () => mix(1.35, 0.3, 0.4, [drum, 0, { gain: 0.8, freq: 92 }], [drum, 0.2, { gain: 1, freq: 78 }], [sing, 0.3, { gain: 0.9, ...ORC, length: 0.62, pitch: [[0, 92], [0.25, 118], [1, 74]], loud: SHOUT, say: [[0, 'u'], [0.2, 'o'], [0.6, 'a'], [1, 'u']] }]),
  muster4: () => mix(1.5, 0.45, 0.8, ['boneA', 0, { gain: 0.8 }], ['boneB', 0.16, { gain: 0.7, rate: 1.15 }], ['boneA', 0.33, { gain: 0.5, rate: 1.3 }], ...choir(3, (j) => [sing, 0.22 + j * 0.04, { gain: 0.3, ...GHOST, length: 0.95, pitch: [[0, 150], [0.4, 172], [1, 118]], loud: SWELL, say: [[0, 'u'], [0.5, 'o'], [1, 'u']] }])),
  muster5: () => mix(1.45, 0.3, 0.5, ['flap', 0, { gain: 0.9, rate: 0.72, to: 0.5, fall: 0.1 }], ['flap', 0.36, { gain: 0.8, rate: 0.68, to: 0.5, fall: 0.15 }], [sing, 0.34, { gain: 0.8, ...DRAGON, length: 0.85, pitch: [[0, 52], [0.3, 74], [1, 44]], loud: SHOUT, say: [[0, 'r'], [0.35, 'a'], [1, 'o']] }]),

  // to the attack
  charge0: () => mix(1.9, 0.4, 0.7, ['drawB', 0, { gain: 0.5, to: 0.6, fall: 0.2 }], ['horn', 0.18, { gain: 0.95, rate: 1.12, to: 1.75, rise: 0.05, fall: 0.5 }], [drum, 0.18, { gain: 0.55, freq: 88 }]),
  charge1: () => mix(1.7, 0.35, 0.6, ['leaves', 0, { gain: 0.4, to: 0.5, fall: 0.2 }], ['harp', 0, { gain: 0.6, rate: 0.75 }], ['harp', 0.13, { gain: 0.7, rate: 1.12 }], ['bowB', 0.42, { gain: 0.7, low: 90 }], ['bowB', 0.53, { gain: 0.6, rate: 1.07, low: 90 }], ['bowC', 0.62, { gain: 0.45, rate: 0.95, low: 160 }]),
  charge2: () => mix(1.7, 0.35, 0.6, ['anvilB', 0, { gain: 0.8, rate: 0.72, fall: 0.5 }], [drum, 0, { gain: 0.9, freq: 74 }], [drum, 0.3, { gain: 0.7, freq: 84 }], [drum, 0.45, { gain: 1, freq: 70 }], ['anvilB', 0.45, { gain: 0.8, rate: 0.8, fall: 0.5 }], ['mail', 0.3, { gain: 0.4 }]),
  charge3: () => mix(1.9, 0.35, 0.6, [drum, 0, { gain: 0.8, freq: 88 }], [drum, 0.16, { gain: 0.8, freq: 88 }], [drum, 0.32, { gain: 1.1, freq: 68 }], ...choir(4, (j) => [sing, 0.34 + j * 0.035, { gain: j ? 0.42 : 0.9, ...ORC, length: 0.95, pitch: [[0, 98], [0.2, 142], [0.7, 128], [1, 82]], loud: SHOUT, say: [[0, 'r'], [0.2, 'a'], [0.8, 'a'], [1, 'o']] }])),
  charge4: () => mix(2, 0.6, 1, ...choir(4, (j) => [sing, j * 0.05, { gain: 0.4, ...GHOST, length: 1.2, pitch: [[0, 128], [0.5, 205], [1, 136]], loud: SWELL, say: [[0, 'u'], [0.5, 'a'], [1, 'u']] }]), ['boneB', 0.3, { gain: 0.6, rate: 0.9 }], [drum, 0.5, { gain: 0.8, freq: 62, life: 0.28 }], ['drawA', 0.5, { gain: 0.35, rate: 0.7, fall: 0.4 }]),
  charge5: () => mix(1.9, 0.35, 0.6, ['flap', 0, { gain: 1, rate: 0.62, to: 0.5, fall: 0.12 }], ['flap', 0.42, { gain: 0.8, rate: 0.6, to: 0.5, fall: 0.12 }], [sing, 0.42, { gain: 1, ...DRAGON, length: 1.15, pitch: [[0, 56], [0.25, 92], [0.7, 78], [1, 46]], loud: SHOUT, say: [[0, 'r'], [0.25, 'a'], [0.8, 'a'], [1, 'o']] }], ['fireB', 0.6, { gain: 0.45, from: 0.3, to: 1.4, rise: 0.15, fall: 0.4 }]),

  // a land has fallen: every house has its own cry
  // men: "Hurra!" from the whole line, blades against the sky
  cry0: () => mix(2.3, 0.4, 0.8, ['drawA', 0, { gain: 0.3, fall: 0.3 }], ...choir(13, () => [sing, 0.05, { gain: 0.3, ...MAN, length: 1.5, pitch: [[0, 165], [0.16, 205], [0.24, 196], [0.36, 298], [0.75, 280], [1, 205]], loud: [[0, 0], [0.05, 0.75], [0.18, 0.8], [0.24, 0.45], [0.34, 1], [0.8, 0.9], [1, 0]], say: [[0, 'u'], [0.17, 'u'], [0.24, 'r'], [0.33, 'a'], [1, 'a']] }]), [drum, 0.42, { gain: 0.45, freq: 84 }]),
  // elves: one bright call, a second above it, the harp runs up behind them
  cry1: () => mix(2.4, 0.5, 1.1, ...choir(4, () => [sing, 0.02, { gain: 0.34, ...ELF, length: 1.55, pitch: [[0, 392], [0.2, 440], [0.32, 587], [0.8, 587], [1, 540]], loud: [[0, 0], [0.07, 0.7], [0.26, 0.6], [0.4, 1], [0.75, 0.85], [1, 0]], say: [[0, 'e'], [0.22, 'i'], [0.36, 'a'], [1, 'a']] }]), ...choir(3, () => [sing, 0.4, { gain: 0.26, ...ELF, length: 1.25, pitch: [[0, 700], [0.12, 880], [0.8, 880], [1, 820]], loud: SWELL, say: [[0, 'i'], [0.25, 'a'], [1, 'a']] }]), ['harp', 0.1, { gain: 0.5 }], ['harp', 0.24, { gain: 0.5, rate: 1.26 }], ['harp', 0.38, { gain: 0.55, rate: 1.5, fall: 0.4 }], ['harp', 0.52, { gain: 0.5, rate: 2, fall: 0.4 }]),
  // dwarves: "Ho! Ho! Hooo!", a hammer on every beat
  cry2: () => mix(2.3, 0.4, 0.8, ...[[0, 0.26, 128], [0.36, 0.26, 128], [0.72, 1.1, 152]].flatMap(([at, length, hz], n) => [...choir(9, () => [sing, at, { gain: 0.34, ...DWARF, length, pitch: [[0, hz * 0.9], [0.3, hz], [0.75, hz * 0.97], [1, hz * 0.76]], loud: SHOUT, say: [[0, 'o'], [1, n < 2 ? 'o' : 'u']] }]), [drum, at, { gain: 0.8, freq: 72 }], ['anvilB', at, { gain: 0.35, rate: [0.8, 0.8, 0.72][n], to: 0.7, fall: 0.4 }]])),
  // orcs: one enormous roar, the horde answers
  cry3: () => mix(2.5, 0.4, 0.8, [drum, 0, { gain: 1, freq: 66, life: 0.24 }], [sing, 0.04, { gain: 1.05, ...ORC, tract: 0.68, length: 1.75, pitch: [[0, 84], [0.15, 132], [0.5, 150], [0.8, 118], [1, 66]], loud: [[0, 0], [0.06, 0.8], [0.3, 1], [0.8, 0.9], [1, 0]], say: [[0, 'r'], [0.14, 'a'], [0.8, 'a'], [1, 'o']] }], ...choir(8, () => [sing, 0.34, { gain: 0.32, ...ORC, length: 1.35, pitch: [[0, 118], [0.2, 176], [0.7, 158], [1, 96]], loud: SHOUT, say: [[0, 'u'], [0.2, 'a'], [1, 'o']] }]), [drum, 0.34, { gain: 0.8, freq: 78 }], [drum, 0.68, { gain: 0.8, freq: 78 }]),
  // the undead: a hollow wail that rises out of the ground
  cry4: () => mix(2.7, 0.7, 1.5, ...choir(7, (j) => [sing, 0.05 * j, { gain: 0.36, ...GHOST, length: 1.8, pitch: [[0, 142], [0.35, 262], [0.6, 250], [1, 124]].map(([u, f]) => [u, f * (j % 3 === 2 ? 1.5 : 1)]), loud: SWELL, say: [[0, 'u'], [0.4, 'o'], [0.55, 'a'], [1, 'u']] }]), ['boneA', 0.1, { gain: 0.45 }], ['boneB', 0.42, { gain: 0.4, rate: 0.9 }], [drum, 0.02, { gain: 0.7, freq: 58, life: 0.3 }]),
  // the dragon: a roar as big as the sky, fire at the end of it
  cry5: () => mix(2.7, 0.45, 1, [sing, 0, { gain: 1.1, ...DRAGON, length: 2, pitch: [[0, 48], [0.18, 98], [0.5, 112], [0.75, 84], [1, 40]], loud: [[0, 0], [0.1, 0.8], [0.35, 1], [0.75, 0.85], [1, 0]], say: [[0, 'u'], [0.2, 'a'], [0.75, 'a'], [1, 'u']] }], [sing, 0.03, { gain: 0.5, ...DRAGON, tract: 0.72, rough: 0.6, length: 1.7, pitch: [[0, 150], [0.25, 310], [0.6, 285], [1, 130]], loud: SWELL, say: [[0, 'r'], [0.3, 'e'], [1, 'o']] }], ['fireA', 0.75, { gain: 0.6, rate: 0.75, rise: 0.2, fall: 0.6 }], ['flap', 0.1, { gain: 0.5, rate: 0.6, to: 0.5, fall: 0.15 }]),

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
const LOUD = { swipe: -27, parry: -21, iron: -20, buckler: -20, chop: -19, bow: -22, arrow: -20, stuck: -20, fire: -21, die: -29, pick: -31, muster: -24, charge: -20, cry: -18, walk: -28, build: -24 };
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
