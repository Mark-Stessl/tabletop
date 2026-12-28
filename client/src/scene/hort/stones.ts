// What Glutruine sounds like, computed sample by sample (no recordings). A thing that sounds is a body with its own
// resonances (one strong, the others far weaker) and a short burst of noise; what happens to it is a force over
// time. The sound is the force run through the body, so a knock, a scrape and a crash of the same stone belong
// together. The dragon is a larynx that
// really swings, blown through a throat. Nothing here plays; sound.ts does.

export const RATE = 44100;
export type Body = 'stein' | 'holz' | 'gold';

/** the character of the whole set */
export interface Style {
  /** bigger is deeper */
  size: number;
  /** the thump under a blow */
  weight: number;
  /** 0 hard edges, 1 as if everything lay on felt */
  soft: number;
  /** crumbs after a contact */
  grit: number;
  /** how much of the yard answers */
  room: number;
}
export const STYLES = {
  A: { size: 1, weight: 0.55, soft: 0.15, grit: 0.5, room: 0.2 },
  B: { size: 1.6, weight: 1, soft: 0.3, grit: 0.8, room: 0.32 },
  C: { size: 1.15, weight: 0.5, soft: 1, grit: 0.15, room: 0.14 },
} satisfies Record<string, Style>;

/** three characters for what is still being chosen */
export type Look = 'A' | 'B' | 'C';

type Out = Float32Array<ArrayBuffer>;
const secs = (s: number): Out => new Float32Array(Math.ceil(s * RATE));
const between = (a: number, b: number) => a + Math.random() * (b - a);
const noise = () => Math.random() * 2 - 1;
const db = (x: number) => 10 ** (x / 20);
const near = (x: number, spread: number) => x * between(1 - spread, 1 + spread);

// ---------- tools ----------

function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    for (let k = 0; k < half; k++) {
      const wr = Math.cos((-2 * Math.PI * k) / len);
      const wi = Math.sin((-2 * Math.PI * k) / len);
      for (let i = k; i < n; i += len) {
        const j = i + half;
        const xr = re[j]! * wr - im[j]! * wi;
        const xi = re[j]! * wi + im[j]! * wr;
        re[j] = re[i]! - xr;
        im[j] = im[i]! - xi;
        re[i]! += xr;
        im[i]! += xi;
      }
    }
  }
}

/** the force run through the body */
function through(force: Out, body: Out): Out {
  let n = 1;
  while (n < force.length + body.length) n <<= 1;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  re.set(force);
  im.set(body);
  fft(re, im);
  // (a + ib)² has twice the product in its imaginary part; the inverse is a forward turn with the parts swapped
  for (let i = 0; i < n; i++) {
    const r = re[i]!;
    const m = im[i]!;
    re[i] = 2 * r * m;
    im[i] = r * r - m * m;
  }
  fft(re, im);
  const out = new Float32Array(force.length + body.length);
  for (let i = 0; i < out.length; i++) out[i] = re[i]! / (2 * n);
  return out;
}

const energy = (x: Out) => x.reduce((a, v) => a + v * v, 0);
function mix(into: Out, from: Out, gain: number, at = 0) {
  const start = Math.floor(at * RATE);
  for (let i = 0; i < from.length && start + i < into.length; i++) into[start + i]! += from[i]! * gain;
  return into;
}

/** two-pole filters in place */
function filter(x: Out, type: 'low' | 'high' | 'band', f: number, q = 0.707): Out {
  const w = (2 * Math.PI * Math.min(f, RATE * 0.45)) / RATE;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const [b0, b1, b2] = type === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === 'high' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [al, 0, -al];
  const a0 = 1 + al;
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    const y = (b0! * v + b1! * x1 + b2! * x2 + 2 * c * y1 - (1 - al) * y2) / a0;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
}

/** loudest sample at `peak`, nothing below hearing, soft ends */
function level(out: Out, peak: number): Out {
  filter(out, 'high', 38);
  let max = 1e-9;
  for (const x of out) max = Math.max(max, Math.abs(x));
  const fade = Math.min(out.length, 1200);
  for (let i = 0; i < out.length; i++) out[i]! *= (peak / max) * Math.min(1, i / 24) * Math.min(1, (out.length - i) / fade);
  return out;
}

// ---------- bodies ----------

type Mode = [freq: number, db: number, rt60: number];
/** how measured pieces of these materials ring: a leading tone, the rest 6 to 25 dB below it, gone in a tenth of a second */
const MODES: Record<Body, Mode[]> = {
  stein: [[860, 0, 0.13], [1370, -7, 0.12], [2180, -7, 0.11], [2950, -12, 0.1], [3900, -14, 0.085], [5200, -18, 0.07], [7100, -22, 0.05], [540, -8, 0.13], [310, -9, 0.12], [175, -9, 0.12]],
  holz: [[430, 0, 0.15], [660, -7, 0.12], [900, -9, 0.1], [1185, -5, 0.1], [1760, -12, 0.08], [2330, -14, 0.07], [3400, -19, 0.05], [205, -6, 0.14]],
  gold: [[1640, -1, 0.42], [1010, -3, 0.4], [620, 0, 0.26], [2720, -9, 0.34], [4080, -15, 0.24], [5600, -21, 0.15], [290, -5, 0.16], [160, -8, 0.13]],
};
/** how much of the answer is noise rather than tone */
const BURST: Record<Body, number> = { stein: 0.3, holz: 0.1, gold: 0.08 };

/** what a body answers to a single infinitely short tap; `held`: pressed between others, it hardly rings */
function answer(kind: Body, size: number, held = false): Out {
  const out = secs((kind === 'gold' ? 0.5 : 0.22) * Math.sqrt(size));
  for (const [f0, gain, rt0] of MODES[kind]) {
    const f = near(f0, 0.06) / size;
    const rt = near(rt0, 0.15) * Math.sqrt(size) * (held ? 0.35 : 1);
    const a = db(gain + between(-2.5, 2.5));
    const k = Math.exp(-6.91 / (rt * RATE));
    const w = (2 * Math.PI * f) / RATE;
    let e = a;
    for (let i = 0; i < out.length; i++) {
      out[i]! += Math.sin(w * i) * e;
      e *= k;
    }
  }
  const burst = secs(out.length / RATE);
  for (let b = 0; b < 9; b++) {
    const f = (190 * 1.62 ** b) / Math.sqrt(size);
    const rt = (0.06 - 0.0045 * b) * (kind === 'holz' ? 0.7 : 1);
    const band = secs(out.length / RATE);
    const k = Math.exp(-6.91 / (rt * RATE));
    let e = 1;
    for (let i = 0; i < band.length; i++) {
      band[i] = noise() * e;
      e *= k;
    }
    mix(burst, filter(band, 'band', f, 1.3), db(-1.6 * b));
  }
  return mix(out, burst, Math.sqrt(((held ? 2.2 : BURST[kind]) * energy(out)) / energy(burst)));
}

/** the same stone hit elsewhere: the same tones, mixed differently, so takes differ without being other stones */
const cast = new Map<string, Out[]>();
function piece(kind: Body, s: Style, held = false): Out {
  const key = `${kind} ${s.size} ${held}`;
  let list = cast.get(key);
  if (!list) cast.set(key, (list = [0.94, 1, 1.07].map((k) => answer(kind, s.size * k, held))));
  return list[Math.floor(Math.random() * list.length)]!;
}

// ---------- blows ----------

/** two faces press together and apart again: half a sine; the softer the contact, the longer and the duller */
function press(force: Out, at: number, amount: number, seconds: number) {
  const start = Math.floor(at * RATE);
  const n = Math.max(3, Math.round(seconds * RATE));
  for (let i = 0; i < n && start + i < force.length; i++) force[start + i]! += (Math.sin((Math.PI * (i + 0.5)) / n) * amount * 20) / n;
}

const TOUCH: Record<Body, number> = { stein: 0.00032, holz: 0.00058, gold: 0.0004 };

/** a block lands: the first edge, the face right after it, and a short rocking that gets quicker and quicker */
function landing(out: Out, at: number, kind: Body, force: number, s: Style, rocking = true) {
  const touch = TOUCH[kind] * (1 + 1.6 * s.soft) * (1.7 - force) * Math.sqrt(s.size);
  press(out, at, force, touch);
  press(out, at + between(0.004, 0.009), force * between(0.25, 0.45), touch * 1.3);
  if (!rocking) return;
  let gap = between(0.038, 0.058) * Math.sqrt(s.size);
  let t = at + gap;
  for (let k = between(0.2, 0.32); k > 0.025; k *= between(0.45, 0.62)) {
    press(out, t, force * k, touch * 1.5);
    gap *= between(0.6, 0.78);
    t += gap;
  }
}

/** what you feel rather than hear: the ground under the blow */
function thump(out: Out, at: number, amount: number, size: number) {
  const start = Math.floor(at * RATE);
  let p = 0;
  for (let i = 0; i < 0.16 * RATE && start + i < out.length; i++) {
    const t = i / RATE;
    p += (2 * Math.PI * (62 + 75 * Math.exp(-t / 0.018))) / Math.sqrt(size) / RATE;
    out[start + i]! += Math.sin(p) * amount * Math.min(1, t / 0.003) * Math.exp(-t / 0.034);
  }
}

/** crumbs running off: tiny stones, tiny taps */
function crumbs(length: number, count: number, when: () => number, size: number): Out {
  const taps = secs(length);
  for (let i = 0; i < count; i++) press(taps, when(), 0.2 + 0.8 * Math.random() ** 3, 0.00016);
  return filter(through(taps, answer('stein', 0.3 * size)), 'low', 5200);
}

const shade = (out: Out, s: Style) => filter(out, 'low', 11000 - 7200 * s.soft);
const loudest = (x: Out) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9);

/** one body meets another; force 0..1 */
export function strike(a: Body, b: Body, force: number, s: Style): Out {
  const taps = secs(0.3);
  landing(taps, 0.001, a, force, s);
  const out = through(taps, piece(a, s));
  mix(out, through(taps, piece(b, { ...s, size: s.size * 1.35 })), a === b ? 0.35 : 0.5);
  shade(out, s);
  const top = loudest(out);
  thump(out, 0.001, top * s.weight * (0.3 + 0.3 * force) * (a === 'holz' ? 0.6 : 1), s.size);
  if (a !== 'holz') mix(out, level(crumbs(0.32, Math.round(9 * s.grit * (0.5 + force)), () => 0.02 + 0.28 * Math.random() ** 1.7, 1), 1), top * 0.07 * s.grit);
  return level(out, 0.9);
}

// ---------- sliding ----------

/** height along a worn surface: big waves, small ones on top, now and then a grain */
function surface(n: number, grain: number): Out {
  const h = new Float32Array(n);
  let slow = 0;
  let mid = 0;
  for (let i = 0; i < n; i++) {
    slow += (noise() - slow) * 0.01;
    mid += (noise() - mid) * 0.12;
    h[i] = slow * 9 + mid * 2.2 + noise() * 0.3;
  }
  for (let k = 0; k < n * grain; k++) {
    const at = Math.floor(Math.random() * n);
    const w = Math.floor(between(3, 9));
    const tall = 1.6 * Math.random() ** 2;
    for (let i = 0; i < w; i++) h[(at + i) % n]! += tall * Math.sin((Math.PI * i) / w);
  }
  return h;
}

/**
 * The force on a block dragged over that surface. It cannot follow every edge: how sharply it turns is limited, and
 * then smoothed. Without that a scrape is only a harsh rattle.
 */
function drag(length: number, pace: (t: number) => number, kind: Body, s: Style): Out {
  const n = Math.ceil(length * RATE);
  const out = new Float32Array(n);
  const wood = kind === 'holz';
  for (let foot = 0; foot < 4; foot++) {
    const h = surface(65536, (wood ? 0.0012 : 0.004) * (0.5 + s.grit));
    const at = (x: number) => {
      const i = Math.floor(x);
      const t = x - i;
      const [a, b, c, d] = [h[(i + 65535) & 65535]!, h[i & 65535]!, h[(i + 1) & 65535]!, h[(i + 2) & 65535]!];
      return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    };
    let x = Math.random() * 65536;
    let [p1, p2] = [at(x), at(x)];
    // how hard this corner presses wanders as the block shifts its weight
    let load = 0.6;
    let aim = 0.6;
    // as much turning as this pace brings on average is what the block just about still follows
    let usual = 0;
    const step = pace(length / 2);
    for (let i = 0; i < 3000; i++) usual += (at(i * step) - 2 * at((i + 1) * step) + at((i + 2) * step)) ** 2;
    usual = Math.sqrt(usual / 3000);
    for (let i = 0; i < n; i++) {
      if (i % 3400 === 0) aim = between(0.12, 1) ** 1.3;
      load += (aim - load) * 0.0007;
      x += pace(i / RATE);
      const y = at(x);
      const turn = y - 2 * p1 + p2;
      const slope = Math.abs(y - p1);
      p2 = p1;
      p1 = y;
      out[i]! += (Math.tanh((turn / usual) * 0.8) + (slope / usual) * 0.12) * load;
    }
  }
  // the smoothing of the contact: twice a running mean
  const width = Math.round((wood ? 9 : 6) * (1 + s.soft));
  for (let pass = 0; pass < 2; pass++) {
    let sum = 0;
    const src = out.slice();
    for (let i = 0; i < n; i++) {
      sum += src[i]! - (src[i - width] ?? 0);
      out[i] = sum / width;
    }
  }
  return out;
}

export const PACES = [0, 1, 2];
/** what a block sounds of when it is pushed: broad and low, nothing that rings */
const HULL: Record<Body, [freq: number, q: number, gain: number][]> = {
  stein: [[92, 1.6, 1], [185, 2, 0.95], [330, 2.2, 0.7], [610, 1.8, 0.42], [1150, 1.4, 0.2]],
  holz: [[150, 2, 0.6], [290, 4, 1], [510, 5, 0.75], [880, 4, 0.4], [1500, 2.5, 0.16]],
  gold: [[120, 1.6, 0.8], [240, 2, 0.8], [620, 9, 0.5], [1010, 12, 0.3], [1640, 14, 0.18]],
};
/** weight that rolls, jerks from edge to edge, and a few grains crushed in between */
const DRAG = { weight: 1, jerk: 0.15, grains: 0.1, top: 1300 };
/** a scrape made to go round, at one of three speeds */
export function grind(kind: Body, pace: number): Out {
  const d = DRAG;
  const len = Math.floor(4 * RATE);
  const lap = Math.floor(0.4 * RATE);
  const n = len + lap + RATE / 4;
  const push = new Float32Array(n);
  const weight = new Float32Array(n);
  const taps = new Float32Array(n);
  // the block never presses evenly: it hangs, gives way, hangs again
  let load = 0.5;
  let aim = 0.5;
  let next = 0;
  let brown = 0;
  let jerk = 0;
  const wood = kind === 'holz';
  const jerks = (wood ? [46, 74, 118] : [17, 27, 42])[pace]!;
  const grains = [45, 130, 300][pace]! * (wood ? 0.3 : kind === 'gold' ? 0.5 : 1);
  let swing = 1;
  for (let i = 0; i < n; i++) {
    if (i >= next) {
      aim = 0.18 + 0.82 * Math.random() ** 1.4;
      next = i + (RATE * between(0.05, 0.2)) / (1 + 0.5 * pace);
    }
    load += (aim - load) * (0.0011 + 0.0006 * pace);
    brown += (noise() - brown) * 0.09;
    weight[i] = brown * load * 3;
    // sticks, then slips: one push, never twice the same
    jerk += (jerks * swing) / RATE;
    if (jerk >= 1) {
      jerk -= 1;
      swing = between(0.7, 1.4);
      press(push, i / RATE, load * between(0.4, 1), wood ? 0.0016 : 0.003);
    }
    if (Math.random() < (grains * (0.3 + 1.4 * load)) / RATE) press(taps, i / RATE, (0.12 + 0.88 * Math.random() ** 4) * load, between(0.00025, 0.0007));
  }
  const loudness = (x: Out) => Math.sqrt(energy(x) / x.length) + 1e-9;
  const body = (x: Out) => {
    const all = new Float32Array(n);
    for (const [f, q, g] of HULL[kind]) mix(all, filter(x.slice(), 'band', near(f, 0.05), q), g);
    return all;
  };
  const out = new Float32Array(n);
  const add = (x: Out, gain: number) => mix(out, x, gain / loudness(x));
  add(body(weight), d.weight * (wood ? 0.5 : 1));
  add(body(push), d.jerk * (wood ? 1.3 : kind === 'gold' ? 0.4 : 1));
  const crushed = new Float32Array(n);
  for (const [f, g] of wood ? [[700, 1], [1500, 0.5]] : [[1150, 1], [2100, 0.8], [3400, 0.45]]) mix(crushed, filter(taps.slice(), 'band', near(f!, 0.08), 1.6), g!);
  add(crushed, d.grains * [0.5, 0.65, 0.8][pace]!);
  filter(filter(out, 'low', d.top * [0.7, 0.85, 1][pace]!), 'high', 60);
  const from = RATE / 4;
  const round = out.slice(from, from + len);
  for (let i = 0; i < lap; i++) round[i] = out[from + i]! * Math.sqrt(i / lap) + out[from + len + i]! * Math.sqrt(1 - i / lap);
  const g = 0.15 / loudness(round);
  for (let i = 0; i < len; i++) round[i] = Math.tanh(round[i]! * g * 1.2) / 1.2;
  return round;
}

/** the piece comes free: a last quick scrape, it knocks against the edge, and what lay on it sinks a hair */
export function free(kind: Body, s: Style): Out {
  const out = secs(0.75);
  const push = drag(0.16, (t) => 0.2 + 2.2 * t, kind, s);
  for (let i = 0; i < push.length; i++) push[i]! *= Math.sin((Math.PI * i) / push.length) ** 1.5;
  const slip = through(push, piece(kind, s, true));
  mix(out, slip, 0.22 / loudest(slip));
  const knock = strike(kind, 'stein', 0.45, s);
  mix(out, knock, 0.75, 0.13);
  mix(out, strike('stein', 'stein', 0.15, { ...s, size: s.size * 1.5 }), 0.3, 0.27);
  return level(filter(out, 'low', 9000), 0.8);
}

/** a whole ruin coming down */
export function collapse(s: Style): Out {
  const length = 4;
  const out = secs(length + 0.6);
  const shake = secs(length + 0.6);
  for (let b = 0; b < 9; b++) {
    const kind: Body = b % 3 === 2 ? 'holz' : 'stein';
    const size = s.size * [1, 1.3, 1, 1.8, 0.8, 1.5, 2.3, 1.1, 1.3][b]!;
    const taps = secs(length);
    for (let k = 0; k < 7; k++) {
      // a first crack, then the bulk, then stragglers
      const t = k === 0 && b < 2 ? b * 0.05 : Math.min(3.4, 0.12 + -Math.log(1 - Math.random()) * 0.55);
      const force = between(0.35, 1) * Math.exp(-t / 1.6);
      landing(taps, t, kind, force, { ...s, size });
      thump(shake, t, force * s.weight * size * 0.5, size);
    }
    mix(out, through(taps, answer(kind, size)), b === 6 ? 1.3 : 0.9);
  }
  shade(out, s);
  const top = loudest(out);
  mix(out, shake, (top * 0.36) / loudest(shake));
  // the ground rolls with it, dust hangs in the air afterwards
  const roll = secs(length);
  const dust = secs(length);
  for (let i = 0; i < roll.length; i++) {
    const t = i / RATE;
    roll[i] = noise() * Math.min(1, t / 0.18) * Math.exp(-t / 0.75);
    dust[i] = noise() * Math.min(1, t / 0.6) * Math.exp(-t / 0.95);
  }
  filter(filter(roll, 'low', 150), 'low', 210);
  filter(filter(dust, 'band', 1500, 0.5), 'low', 3200);
  mix(out, roll, (top * 0.26) / loudest(roll));
  mix(out, dust, (top * 0.05) / loudest(dust));
  const run = crumbs(length, Math.round(40 + 90 * s.grit), () => Math.min(3.8, 0.3 + -Math.log(1 - Math.random()) * 0.9), 1.3);
  mix(out, run, (top * 0.14) / loudest(run));
  return level(out, 0.95);
}

// ---------- the dragon ----------

const swell = (t: number, up: number, down: number) => Math.sin((Math.PI / 2) * Math.min(1, t / up)) ** 2 * Math.sin((Math.PI / 2) * Math.min(1, (1 - t) / down)) ** 2;

interface Throat {
  length: number;
  /** centimetres from the folds to the teeth */
  long: number;
  /** pitch in hertz, over the length of the call 0..1 */
  pitch: (t: number) => number;
  /** how hard it blows: below 0.3 the folds hardly start, 1 is all it has */
  blow: (t: number) => number;
  /** mouth 0..1 */
  open: (t: number) => number;
  /** one fold heavier than the other: at 1 both swing together, near 0.5 they fight and the voice breaks up */
  even: number;
  /** air rushing past */
  air: number;
}
/**
 * Two folds of two masses each (after Steinecke and Herzel), pushed apart by the breath, thrown back by their own
 * tension, knocking together. Nobody tells them to be rough: unequal folds get out of step by themselves. What they
 * let through runs up a tube of many short pieces and is partly thrown back at each change of width.
 */
function bellow(v: Throat): Out {
  const n = Math.ceil(v.length * RATE);
  const cells = Math.max(8, Math.round(v.long / 0.794));
  const up = new Float64Array(cells + 1);
  const down = new Float64Array(cells + 1);
  const wide = new Float64Array(cells);
  const bend = new Float64Array(cells);
  const out = new Float32Array(n);
  // left and right fold, lower and upper mass: where they are and how fast
  const x = [0.01, 0.008, 0.012, 0.01];
  const u = [0, 0, 0, 0];
  const M = [0.125, 0.025];
  const K = [0.08, 0.008];
  let flowWas = 0;
  let lips = 0;
  let hiss = 0;
  let drift = 0;
  let driftTo = 0;
  let sent = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    if (i % 900 === 0) driftTo = noise();
    drift += (driftTo - drift) * 0.002;
    if (i % 128 === 0) {
      const open = v.open(t);
      for (let c = 0; c < cells; c++) {
        const p = c / (cells - 1);
        // narrow above the folds, a wide throat, then the jaw
        wide[c] = 1.2 + 7 * Math.sin(Math.PI * Math.min(1, p * 1.25)) ** 2 + (p > 0.6 ? ((p - 0.6) / 0.4) * (0.6 + 15 * open) : 0);
      }
      for (let c = 1; c < cells; c++) bend[c] = (wide[c - 1]! - wide[c]!) / (wide[c - 1]! + wide[c]!);
    }
    const lung = 0.022 * v.blow(t) * (1 + 0.12 * drift);
    // these folds swing at about 125 Hz, the slack one sets the pace; a bigger animal lives slower
    const dt = ((v.pitch(t) * (1 + 0.06 * drift)) / (125 * v.even)) * (1000 / RATE);
    const a1 = 0.05 + 1.4 * (x[0]! + x[2]!);
    const a2 = 0.05 + 1.4 * (x[1]! + x[3]!);
    const gap = Math.max(0, Math.min(a1, a2));
    const under = a1 > 0 ? lung * (1 - (gap / a1) ** 2) : 0;
    for (let side = 0; side < 2; side++) {
      const q = side ? v.even : 1;
      const [lo, hi] = [2 * side, 2 * side + 1];
      const tie = 0.025 * q * (x[lo]! - x[hi]!);
      const knock1 = a1 < 0 ? (-3 * K[0]! * q * a1) / 2.8 : 0;
      const knock2 = a2 < 0 ? (-3 * K[1]! * q * a2) / 2.8 : 0;
      u[lo]! += ((1.4 * 0.25 * under - 0.02 * u[lo]! - K[0]! * q * x[lo]! + knock1 - tie) * q * dt) / M[0]!;
      u[hi]! += ((-0.02 * u[hi]! - K[1]! * q * x[hi]! + knock2 + tie) * q * dt) / M[1]!;
      x[lo]! += u[lo]! * dt;
      x[hi]! += u[hi]! * dt;
    }
    const flow = Math.sqrt((2 * lung) / 0.00113) * gap;
    hiss += (noise() - hiss) * 0.1;
    const breath = Math.sqrt((2 * lung) / 0.00113) * 0.05;
    const blown = (flow - flowWas) * 20 + hiss * v.air * (0.25 * flow + breath);
    flowWas = flow;
    // the tube, one piece per sample
    up[0] = blown + down[0]! * 0.72;
    let carry = up[0]!;
    for (let c = 1; c < cells; c++) {
      const back = down[c]!;
      const turn = bend[c]! * (carry - back);
      const on = up[c]!;
      up[c] = (carry + turn) * 0.9985;
      down[c - 1] = (back + turn) * 0.9985;
      carry = on;
    }
    // at the teeth the low part is thrown back, the rest gets out
    lips += (carry - lips) * 0.45;
    down[cells - 1] = -0.82 * lips;
    const free = carry - 0.82 * lips;
    out[i] = free - 0.8 * sent;
    sent = free;
  }
  // a big head shades its own high tones
  const dull = filter(out.slice(), 'low', 750, 0.6);
  for (let i = 0; i < n; i++) out[i] = 0.22 * out[i]! + dull[i]!;
  filter(out, 'high', 45);
  return level(out, 1);
}

/** a flame thrown out: a roar of air that flutters and dies in licks */
function flame(length: number, loud: (t: number) => number): Out {
  const out = secs(length);
  let lick = 0.6;
  let aim = 0.6;
  let next = 0;
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    if (i >= next) {
      aim = between(0.35, 1);
      next = i + RATE * between(0.03, 0.11);
    }
    lick += (aim - lick) * 0.0022;
    const force = loud(t) * lick;
    const k = 1 - Math.exp((-2 * Math.PI * (160 + 1500 * force)) / RATE);
    a += (noise() - a) * k;
    b += (a - b) * k;
    c += (noise() - c) * 0.012;
    out[i] = (b * 1.6 + c * 2.2) * force;
  }
  return level(out, 1);
}

// ---------- treasure ----------

/** a skin over a wide frame, struck with the hand */
function drum(f: number, length = 0.9): Out {
  const out = secs(length);
  for (const [k, gain, rt] of [[1, 1, 0.55], [1.59, 0.45, 0.3], [2.14, 0.3, 0.2], [2.65, 0.18, 0.14]] as const) {
    let p = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      p += (2 * Math.PI * f * k * (1 + 0.22 * Math.exp(-t / 0.022))) / RATE;
      out[i]! += Math.sin(p) * gain * Math.min(1, t / 0.0015) * Math.exp((-6.91 * t) / rt);
    }
  }
  const hand = secs(0.06);
  for (let i = 0; i < hand.length; i++) hand[i] = noise() * Math.exp(-i / 320);
  return level(mix(out, filter(hand, 'band', 700, 0.8), 0.5), 1);
}

/** a coin is small, thin and hard: a handful of high tones out of tune with each other, gone at once */
function coin(f: number, ring: number): Out {
  const out = secs(ring * 1.6);
  for (const [k, gain, rt] of [[1, 0.8, 1], [1.47, 1, 0.9], [2.09, 0.6, 0.7], [2.56, 0.5, 0.55], [3.4, 0.25, 0.4]] as const) {
    const w = (2 * Math.PI * f * near(k, 0.03)) / RATE;
    const fall = Math.exp(-6.91 / (near(ring * rt, 0.25) * RATE));
    let e = gain * between(0.5, 1);
    for (let i = 0; i < out.length; i++) {
      out[i]! += Math.sin(w * i) * e;
      e *= fall;
    }
  }
  return out;
}

/** the haul is safe: the lid comes down (it lands 0.64 s in, with the picture), the gold inside jumps once, the lock catches */
export function secure(look: Look): Out {
  const out = secs(2);
  const [heavy, soft] = [look === 'B', look === 'C'];
  const shut = 0.64;
  // the lid pushes the air out in front of it
  mix(out, filter(flame(0.42, (t) => swell(t, 0.85, 0.15)), 'band', heavy ? 260 : 380, 0.7), soft ? 0.5 : 0.35, shut - 0.4);
  const slam = strike('holz', 'holz', soft ? 0.5 : 0.95, { ...STYLES.C, size: heavy ? 3 : 2.2, weight: heavy ? 1.2 : 0.9 });
  mix(out, filter(slam, 'low', soft ? 900 : heavy ? 1700 : 3200), 1, shut);
  mix(out, drum(heavy ? 48 : 64, heavy ? 0.9 : 0.5), heavy ? 0.95 : soft ? 0.7 : 0.5, shut);
  // it bounces a hair and lies
  mix(out, filter(strike('holz', 'holz', 0.35, { ...STYLES.C, size: 1.9, weight: 0.7 }), 'low', soft ? 700 : 2200), soft ? 0.25 : 0.4, shut + 0.11);
  const jump = secs(0.9);
  for (let i = 0; i < (heavy ? 30 : 18); i++) mix(jump, coin(near(heavy ? 1050 : 1350, 0.22), soft ? 0.06 : 0.13), between(0.2, 1) ** 2, 0.4 * Math.random() ** 1.6);
  // heard through the wood
  mix(out, level(filter(filter(jump, 'low', soft ? 1500 : 2300), 'low', 2600), 1), heavy ? 0.42 : soft ? 0.24 : 0.32, shut + 0.02);
  for (const [at, size, g] of [[0.24, 0.7, 0.26], [0.31, 0.5, 0.4]] as const) mix(out, filter(strike('gold', 'gold', 0.4, { ...STYLES.C, size: heavy ? size * 1.5 : size }), 'low', soft ? 1800 : 3600), soft ? g * 0.6 : g, shut + at);
  return level(filter(out, 'low', 5200), 0.8);
}

/** caught: fire goes through the open chest, and what lay in it is gone */
export function burnt(look: Look): Out {
  const out = secs(2.4);
  const [heavy, soft] = [look === 'B', look === 'C'];
  // it catches all at once, then licks and dies
  const blaze = (t: number) => Math.min(1, t / (soft ? 0.16 : 0.05)) * Math.exp(-t * (heavy ? 3 : 4.2)) * Math.min(1, (1 - t) / 0.2);
  mix(out, filter(flame(heavy ? 2.3 : 1.8, blaze), 'low', soft ? 1100 : heavy ? 1500 : 2800), 1, 0.01);
  mix(out, drum(heavy ? 42 : 56, heavy ? 1.1 : 0.7), heavy ? 0.9 : 0.5, 0.012);
  // embers snap
  if (!soft) mix(out, filter(level(crumbs(1.3, heavy ? 18 : 30, () => 0.08 + Math.random() ** 1.5 * 1.1, 0.6), 1), 'low', heavy ? 2200 : 3800), heavy ? 0.22 : 0.3);
  // the gold sinks together and falls silent
  const fall = secs(1.3);
  for (let i = 0; i < 22; i++) {
    const t = Math.random() ** 1.3;
    mix(fall, coin(near(1250, 0.22) * (1 - 0.35 * t), 0.08), between(0.2, 1) ** 2 * (1 - t), 0.1 + t * 0.75);
  }
  mix(out, level(filter(filter(fall, 'low', soft ? 1500 : 2600), 'low', 3000), 1), soft ? 0.3 : 0.22);
  return level(filter(out, 'low', 5000), 0.8);
}

/** light one can hear: breath held in a few narrow bands. No note is struck, it only comes and goes */
function glow(length: number, bands: readonly number[], loud: (t: number) => number, slide = 0): Out {
  const out = secs(length);
  bands.forEach((f, k) => {
    const from = near(f, 0.004);
    const r = Math.exp((-Math.PI * (5 + f * 0.006)) / RATE);
    let [y1, y2, c] = [0, 0, 0];
    const mine = secs(length);
    for (let i = 0; i < mine.length; i++) {
      const t = i / mine.length;
      if (i % 64 === 0) c = 2 * r * Math.cos((2 * Math.PI * from * (1 + slide * t)) / RATE);
      const y = noise() * loud(Math.min(1, t * (1 + 0.06 * k))) + c * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
      mine[i] = y;
    }
    mix(out, mine, 0.8 ** k / (loudest(mine) + 1e-9));
  });
  return level(out, 1);
}

/** a heavy piece of gold put down: a dull body, a short dark ring */
const lay = (size: number, force = 0.4) => filter(strike('gold', 'holz', force, { ...STYLES.C, size, soft: 0.8 }), 'low', 3600);

/** something round comes to rest: it tips from side to side, quicker and quicker, softer and softer */
function settle(size: number, first: number, turns: number): Out {
  const out = secs(1.6);
  const ring = lay(size, 0.35);
  let t = 0.002;
  let gap = first;
  for (let k = 0; k < turns; k++) {
    mix(out, ring, 0.86 ** k * between(0.75, 1), t);
    t += gap;
    gap *= 0.84;
  }
  return level(out, 1);
}

/** what can be laid into the chest: the gold of a piece, or what was hidden in it */
export type Stowed = 'balken' | 'stein' | 'gold' | 'juwel' | 'krone' | 'ei';

/** it comes to lie on the gold in the chest: the thing itself, the coins it pushes aside, the box around them */
export function stow(what: Stowed, look: Look): Out {
  const out = secs(2.4);
  const [dry, heavy, soft] = [look === 'A', look === 'B', look === 'C'];
  /** the box answers: a dull wooden body, lined with cloth */
  const box = (g: number, at = 0) => {
    mix(out, filter(filter(strike('holz', 'holz', 0.45, { ...STYLES.C, size: heavy ? 2.4 : 1.8, weight: 0.9 }), 'low', soft ? 420 : 800), 'low', 900), g * (soft ? 0.5 : 0.75), at);
    mix(out, drum(heavy ? 72 : 105, 0.22), g * (heavy ? 0.75 : 0.3), at);
  };
  /** coins that slide out of the way and lie still again */
  const chinks = (count: number, over: number, g: number, at = 0) => {
    const some = secs(over + 0.4);
    for (let i = 0; i < count; i++) mix(some, coin(near(heavy ? 1050 : 1400, 0.25), soft ? 0.05 : heavy ? 0.13 : 0.1), between(0.25, 1) ** 2, 0.002 + over * Math.random() ** 1.7);
    filter(filter(some, 'low', soft ? 1900 : heavy ? 2700 : 3900), 'low', soft ? 2400 : 4200);
    mix(out, level(some, 1), g, at);
  };
  /** air it moves on the way in */
  const air = (length: number, g: number) => mix(out, filter(flame(length, (t) => swell(t, 0.75, 0.25)), 'band', 420, 0.8), g);
  const start = soft ? 0.12 : 0.002;
  if (soft) air(0.3, 0.35);

  if (what === 'balken' || what === 'stein' || what === 'gold') {
    // piece after piece, as they fall in
    const n = { balken: 5, stein: 9, gold: 20 }[what];
    for (let i = 0; i < n; i++) {
      const at = start + i * 0.05 + between(0, 0.03);
      const one = secs(0.5);
      mix(one, coin(near(heavy ? 1000 : 1350, 0.2), soft ? 0.06 : heavy ? 0.16 : 0.12), 1);
      mix(one, coin(near(heavy ? 1300 : 1750, 0.2), soft ? 0.05 : 0.09), 0.5, between(0.012, 0.03));
      mix(out, filter(one, 'low', soft ? 1900 : heavy ? 2600 : 4000), between(0.35, 0.6), at);
      if (i % 4 === 0) box(i ? 0.22 : 0.4, at);
    }
    if (what === 'gold') chinks(10, 0.35, 0.3, start + n * 0.05);
  }
  if (what === 'juwel') {
    // a cut stone: a hard little click, one hop, then it lies
    const click = (g: number, at: number, size: number) => mix(out, filter(strike('gold', 'stein', 0.35, { ...STYLES.C, size, soft: soft ? 1 : 0.45 }), 'low', soft ? 2600 : 5000), g, at);
    click(0.9, start, heavy ? 0.6 : 0.42);
    if (!soft) click(0.45, start + 0.11, heavy ? 0.55 : 0.38);
    if (dry) click(0.22, start + 0.18, 0.36);
    chinks(5, 0.22, 0.32, start + 0.01);
    box(heavy ? 0.7 : 0.3, start);
  }
  if (what === 'krone') {
    // a gold ring set down: it rocks until the coins hold it
    mix(out, soft ? filter(settle(0.95, 0.13, 3), 'low', 1700) : settle(heavy ? 1.35 : 0.95, heavy ? 0.17 : 0.13, heavy ? 6 : 5), 0.75, start);
    chinks(heavy ? 14 : 9, 0.4, 0.4, start);
    box(heavy ? 1 : 0.55, start);
  }
  if (what === 'ei') {
    // the heaviest of them: it sinks into the gold, and something in it is alive
    mix(out, filter(strike('stein', 'holz', 0.5, { ...STYLES.C, size: heavy ? 2 : 1.4, weight: 1 }), 'low', soft ? 700 : 1500), 0.9, start);
    chinks(heavy ? 26 : 18, 0.55, 0.42, start + 0.015);
    box(1, start);
    for (const [at, g] of [[0.75, 0.6], [0.95, 0.4], [1.5, 0.5], [1.7, 0.32]] as const) mix(out, drum(52, 0.45), g * (heavy ? 1.2 : 0.8), at);
  }
  return level(filter(out, 'low', 5200), 0.6);
}

/** a curse was hidden there: cold air comes up out of the hole, and what glows in it sinks */
export function curse(): Out {
  const out = secs(2.6);
  mix(out, filter(flame(2.2, (t) => 0.42 * swell(t, 0.5, 0.45)), 'low', 800), 0.5);
  mix(out, drum(44, 1.2), 0.7, 0.95);
  mix(out, glow(2.4, [311, 330, 466], (t) => swell(t, 0.45, 0.5), -0.16), 0.75);
  return level(filter(out, 'low', 5000), 0.6);
}

/** partials that ring out: [ratio, gain, seconds] */
function chime(f: number, parts: readonly (readonly [number, number, number])[], attack: number): Out {
  const out = secs(Math.max(...parts.map((p) => p[2])) * 1.1);
  for (const [k, g, rt] of parts) {
    const w = (2 * Math.PI * f * k) / RATE;
    const phase = Math.random() * 6;
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      out[i]! += Math.sin(w * i + phase) * g * Math.min(1, t / attack) * Math.exp((-6.91 * t) / rt);
    }
  }
  return out;
}

/** one soft beat of a heart */
function beat(f: number): Out {
  const out = secs(0.5);
  let p = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    p += (2 * Math.PI * f * (1 + 0.6 * Math.exp(-t / 0.03))) / RATE;
    out[i] = Math.sin(p) * Math.min(1, t / 0.006) * Math.exp(-t / 0.09);
  }
  return out;
}

/** something precious was hidden there and shows itself */
export function found(what: 'juwel' | 'krone' | 'ei'): Out {
  const out = secs(2.6);
  if (what === 'juwel') {
    // light in a cut stone
    mix(out, glow(1.7, [587, 880, 1175, 1760], (t) => swell(t, 0.35, 0.6), 0.02), 0.8);
    mix(out, chime(1175, [[1, 1, 1.6], [1.003, 0.5, 1.44], [2.76, 0.22, 0.64], [5.4, 0.06, 0.26]], 0.006), 0.3, 0.32);
  }
  if (what === 'krone') {
    // gold that catches the light, a thick bowl touched once
    mix(out, glow(2, [147, 220, 294, 440, 587], (t) => swell(t, 0.4, 0.5), 0.01), 0.85);
    mix(out, beat(62), 0.7, 0.02);
    mix(out, chime(294, [[1, 1, 1.5], [1.006, 0.8, 1.5], [2.71, 0.35, 0.82], [2.72, 0.25, 0.75], [5.15, 0.08, 0.3]], 0.012), 0.25, 0.5);
  }
  if (what === 'ei') {
    // a heart beats in it
    for (const [at, g] of [[0.02, 1], [0.2, 0.65], [0.85, 0.9], [1.03, 0.55]] as const) mix(out, beat(50), g, at);
    mix(out, glow(1.9, [110, 165, 220], (t) => swell(t, 0.5, 0.45)), 0.45);
  }
  return level(filter(out, 'low', 5200), 0.6);
}

/** you are up: two soft beats, quiet enough for every turn */
export function call(): Out {
  const out = secs(1.3);
  mix(out, drum(98, 0.6), 0.7, 0.002);
  mix(out, drum(98, 0.6), 1, 0.2);
  return level(filter(out, 'low', 3200), 0.45);
}

// ---------- the yard ----------

/** how the walls answer, one ear at a time: a few early reflections, then a soft tail that loses its high notes first */
export function yard(seconds = 1.3): Out {
  const out = secs(seconds);
  for (let k = 0; k < 13; k++) {
    const t = 0.009 + 0.075 * Math.random() ** 1.3;
    out[Math.floor(t * RATE)]! += (Math.random() < 0.5 ? -1 : 1) * 0.55 * Math.exp(-t / 0.045);
  }
  filter(out, 'low', 3800);
  for (let b = 0; b < 6; b++) {
    const f = 160 * 2 ** b;
    const rt = seconds * [0.85, 0.9, 0.8, 0.62, 0.42, 0.25][b]!;
    const band = secs(seconds);
    for (let i = 0; i < band.length; i++) {
      const t = i / RATE;
      band[i] = noise() * Math.min(1, Math.max(0, t - 0.012) / 0.03) * Math.exp((-6.91 * t) / rt);
    }
    mix(out, filter(band, 'band', f, 0.9), 0.1 * db(-1.5 * b));
  }
  const g = 1 / Math.sqrt(energy(out));
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return out;
}

/** the same sound at another sample rate; a convolver takes only the rate of the machine */
export function atRate(x: Out, rate: number): Out {
  const out = new Float32Array(Math.floor((x.length * rate) / RATE));
  for (let i = 0; i < out.length; i++) {
    const p = (i * RATE) / rate;
    const k = Math.floor(p);
    out[i] = (x[k]! + ((x[k + 1] ?? 0) - x[k]!) * (p - k)) * (RATE / rate);
  }
  return out;
}

// ---------- everything the game needs ----------

const BODIES: Body[] = ['stein', 'holz', 'gold'];
/** which character each sound has in the game */
const STOW: Record<Stowed, Look> = { balken: 'C', stein: 'C', gold: 'C', juwel: 'C', krone: 'A', ei: 'B' };
export function styleOf(name: string): Style {
  if (/^(soft|hard)-(stein|gold)|^collapse/.test(name)) return STYLES.B;
  if (/^(soft|hard)-holz|^free/.test(name)) return STYLES.C;
  return STYLES.A;
}
/** several takes of each contact, so no two in a row are the same */
export const TAKES = 4;
export function takes(): Map<string, () => Out> {
  const all = new Map<string, () => Out>([['yard-l', () => yard()], ['yard-r', () => yard()]]);
  const add = (name: string, make: (s: Style) => Out) => all.set(name, () => make(styleOf(name)));
  for (const a of BODIES) {
    PACES.forEach((p) => all.set(`grind-${a}-${p}`, () => grind(a, p)));
    for (let n = 0; n < TAKES; n++) {
      add(`free-${a}-${n}`, (s) => free(a, s));
      for (const b of BODIES) {
        add(`soft-${a}-${b}-${n}`, (s) => strike(a, b, 0.35, s));
        add(`hard-${a}-${b}-${n}`, (s) => strike(a, b, 0.95, s));
      }
    }
  }
  add('collapse', collapse);
  for (const [what, look] of Object.entries(STOW) as [Stowed, Look][]) all.set(`stow-${what}`, () => stow(what, look));
  for (const what of ['juwel', 'krone', 'ei'] as const) all.set(`found-${what}`, () => found(what));
  return all.set('call', call).set('secure', () => secure('C')).set('lost', () => burnt('C')).set('curse', curse);
}
