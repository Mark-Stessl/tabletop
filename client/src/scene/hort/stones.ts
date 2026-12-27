// What Glutruine sounds like, computed sample by sample (no recordings). A thing that sounds is a body with its own
// resonances (one strong, the others far weaker) and a short burst of noise; what happens to it is a force over
// time. The sound is the force run through the body, so a knock, a scrape and a crash of the same stone belong
// together. The dragon is a rough voice through a long throat. Nothing here plays; sound.ts does.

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

export const PACES = [0.1, 0.24, 0.5];
/** a scrape made to go round, at one of three speeds */
export function grind(kind: Body, pace: number, s: Style): Out {
  const len = Math.floor(3 * RATE);
  const lap = Math.floor(0.35 * RATE);
  const push = drag(3.35 + 0.3, () => PACES[pace]!, kind, s);
  const wet = through(push, piece(kind, { ...s, size: s.size * 1.25 }, true));
  mix(wet, through(push, piece('stein', { ...s, size: s.size * 1.7 }, true)), 0.55);
  // a thin edge radiates its high tones better; how high it goes follows the pace
  for (let i = wet.length - 1; i > 0; i--) wet[i]! -= 0.92 * wet[i - 1]!;
  // the weight that moves
  const deep = secs(wet.length / RATE);
  let load = 0.5;
  let aim = 0.5;
  for (let i = 0; i < deep.length; i++) {
    if (i % 5000 === 0) aim = between(0.2, 1);
    load += (aim - load) * 0.0005;
    deep[i] = noise() * load;
  }
  filter(filter(deep, 'low', 170 / Math.sqrt(s.size)), 'high', 60);
  const own = Math.sqrt(energy(wet));
  mix(wet, deep, ((own / Math.sqrt(energy(deep))) * s.weight) * (kind === 'holz' ? 0.25 : 0.5));
  const top = [2100, 3200, 4600][pace]! * (kind === 'holz' ? 0.72 : 1) * (1 - 0.35 * s.soft);
  filter(filter(wet, 'low', top), 'low', top * 1.6);
  filter(wet, 'high', 55);
  // skip the first moment, then lay the tail over the beginning so the seam is not heard
  const from = Math.floor(0.25 * RATE);
  const out = wet.slice(from, from + len);
  for (let i = 0; i < lap; i++) {
    const k = i / lap;
    out[i] = wet[from + i]! * Math.sqrt(k) + wet[from + len + i]! * Math.sqrt(1 - k);
  }
  const g = 0.13 / Math.sqrt(energy(out) / len);
  for (let i = 0; i < len; i++) out[i] = Math.tanh(out[i]! * g);
  return out;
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

interface Voice {
  length: number;
  /** throat in centimetres: 15 is a person, 60 a very large animal */
  throat: number;
  pitch: (t: number) => number;
  loud: (t: number) => number;
  /** mouth 0..1 */
  open: (t: number) => number;
  /** air against tone */
  breath: number;
  /** how rough: uneven pulses, every second one weaker, trembling loudness */
  rough: number;
}

function voice(v: Voice): Out {
  const n = Math.ceil(v.length * RATE);
  const push = new Float32Array(n);
  let phase = 0;
  let odd = false;
  let off = 1;
  let amp = 1;
  let last = 0;
  let air = 0;
  let shake = 0;
  let shakeTo = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    phase += (v.pitch(t) * off) / RATE;
    if (phase >= 1) {
      phase -= 1;
      odd = !odd;
      // a semitone or so up and down from pulse to pulse
      off = 2 ** ((noise() * 1.3 * v.rough) / 12);
      amp = 1 - v.rough * (odd ? 0.4 : 0) - v.rough * 0.3 * Math.random();
    }
    if (i % 560 === 0) shakeTo = noise();
    shake += (shakeTo - shake) * 0.006;
    // the folds open slowly and shut fast
    const flow = phase < 0.42 ? 0.5 - 0.5 * Math.cos((Math.PI * phase) / 0.42) : phase < 0.58 ? Math.cos((Math.PI * (phase - 0.42)) / 0.32) : 0;
    const tone = (flow - last) * amp * 24;
    last = flow;
    air += (noise() - air) * 0.42;
    push[i] = (tone + air * v.breath * (0.35 + flow)) * v.loud(t) * (1 + shake * v.rough);
  }
  // out of the mouth the high part carries further than the low
  for (let i = n - 1; i > 0; i--) push[i]! -= 0.9 * push[i - 1]!;
  const out = new Float32Array(n);
  // a tube closed at one end: its tones lie at odd multiples
  for (let k = 1; k <= 16; k++) {
    const f0 = near(((2 * k - 1) * 35000) / (4 * v.throat), 0.05);
    if (f0 > 6500) break;
    const gain = (k % 2 ? 1 : -1) * db(-1.1 * (k - 1));
    const band = 45 + f0 * 0.075;
    const r = Math.exp((-Math.PI * band) / RATE);
    let [y1, y2, c, g] = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      if (i % 64 === 0) {
        const w = (2 * Math.PI * f0 * (0.86 + 0.34 * v.open(i / n))) / RATE;
        c = 2 * r * Math.cos(w);
        // every resonance equally strong, wherever it lies
        g = (1 - r) * 2 * Math.sin(w);
      }
      const y = push[i]! * g + c * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
      out[i]! += y * gain;
    }
  }
  // a closed mouth keeps the high part in
  let [a, b] = [0, 0];
  for (let i = 0; i < n; i++) {
    const k = 1 - Math.exp((-2 * Math.PI * (420 + 5200 * v.open(i / n))) / RATE);
    a += (out[i]! - a) * k;
    b += (a - b) * k;
    out[i] = b;
  }
  return level(out, 1);
}
const swell = (t: number, up: number, down: number) => Math.sin((Math.PI / 2) * Math.min(1, t / up)) ** 2 * Math.sin((Math.PI / 2) * Math.min(1, (1 - t) / down)) ** 2;

/** it stirs in its sleep: a breath drawn over loose folds, so slow that each flutter is heard */
export function growl(s: Style): Out {
  const k = Math.sqrt(s.size);
  const out = secs(2.2);
  mix(out, voice({ length: 2.1, throat: 58 * k, pitch: (t) => (34 + 12 * Math.sin(Math.PI * t)) / k, loud: (t) => swell(t, 0.4, 0.55), open: (t) => 0.12 + 0.2 * Math.sin(Math.PI * t), breath: 0.35, rough: 0.55 }), 1);
  mix(out, voice({ length: 2.1, throat: 34 * k, pitch: () => 90, loud: (t) => swell(t, 0.5, 0.5), open: () => 0.2, breath: 3, rough: 0.2 }), 0.18);
  return level(out, 0.8);
}

/** it is awake: a big voice, a smaller, wilder one above it and a very large one below */
export function roar(s: Style): Out {
  const k = Math.sqrt(s.size);
  const out = secs(3.1);
  const arch = (t: number) => Math.sin(Math.PI * Math.min(1, t * 1.15) ** 0.7);
  const open = (t: number) => 0.1 + 0.9 * swell(t, 0.22, 0.6);
  const loud = (t: number) => swell(t, 0.12, 0.62);
  mix(out, voice({ length: 3, throat: 50 * k, pitch: (t) => (58 + 62 * arch(t)) / k, loud, open, breath: 0.5, rough: 0.75 }), 1);
  mix(out, voice({ length: 2.6, throat: 30 * k, pitch: (t) => (120 + 150 * arch(t)) / k, loud, open, breath: 0.9, rough: 1 }), 0.75, 0.06);
  mix(out, voice({ length: 3, throat: 86 * k, pitch: (t) => (34 + 26 * arch(t)) / k, loud, open: () => 0.3, breath: 0.2, rough: 0.5 }), 0.4);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]! * 1.3);
  return level(filter(out, 'low', 5200 - 1500 * s.soft), 0.95);
}

/** its eyes are open: it draws air through the nose, and a heart beats twice */
export function stare(s: Style): Out {
  const out = secs(2);
  mix(out, voice({ length: 1.1, throat: 42, pitch: () => 60, loud: (t) => swell(t, 0.75, 0.25), open: (t) => 0.15 + 0.45 * t, breath: 5, rough: 0.2 }), 0.5);
  mix(out, voice({ length: 1.2, throat: 60, pitch: (t) => 44 - 6 * t, loud: (t) => swell(t, 0.3, 0.7), open: () => 0.15, breath: 0.2, rough: 0.5 }), 0.5, 0.7);
  for (const [at, f] of [[0.02, 1], [0.24, 0.7], [1, 0.9], [1.22, 0.6]] as const) {
    thump(out, at, f * 0.55, 0.55);
    thump(out, at + 0.004, f * 0.4, 0.2);
  }
  return level(filter(out, 'low', 4500 - 1500 * s.soft), 0.8);
}

// ---------- treasure ----------

/** a sounding thing given by its own tones; each a close pair, so it shimmers instead of beeping */
function tones(length: number, list: Mode[], split: number): Out {
  const out = secs(length);
  for (const [f, gain, rt] of list) {
    for (const side of [-1, 1]) {
      const w = (2 * Math.PI * (f + side * between(0.3, 1) * split)) / RATE;
      const k = Math.exp(-6.91 / (near(rt, 0.12) * RATE));
      let e = db(gain) * 0.5;
      const p = Math.random() * 0.6;
      for (let i = 0; i < out.length; i++) {
        out[i]! += Math.sin(w * i + p) * e;
        e *= k;
      }
    }
  }
  return out;
}
/** the tones of a free round plate */
const disc = (f: number): Mode[] => [[f, 0, 0.5], [f * 1.73, -4, 0.42], [f * 2.33, -9, 0.3], [f * 3.91, -17, 0.16], [f * 0.42, -14, 0.06]];

/** coins dropping onto coins: each hops a few times, quicker and quicker */
export function coins(count: number, s: Style): Out {
  const length = 0.9 + count * 0.055;
  const out = secs(length + 0.6);
  for (let c = 0; c < count; c++) {
    const taps = secs(length);
    let t = c * between(0.035, 0.075);
    let gap = between(0.07, 0.12);
    for (let k = between(0.6, 1); k > 0.05 && t < length - 0.05; k *= between(0.42, 0.6)) {
      press(taps, t, k, 0.00016 + 0.00012 * s.soft);
      t += gap;
      gap *= between(0.55, 0.75);
    }
    mix(out, through(taps, tones(0.6, disc(near(2250 / s.size ** 0.3, 0.16)), 9)), between(0.6, 1));
  }
  return level(filter(out, 'low', 7800 - 2500 * s.soft), 0.6);
}

/** the haul goes into the chest: coins, then the lid and its latch */
export function chest(count: number, s: Style): Out {
  const pour = coins(Math.min(14, 4 + count), s);
  const end = pour.length / RATE - 0.95;
  const out = secs(end + 1.4);
  mix(out, filter(pour, 'low', 5200), 0.7);
  mix(out, strike('holz', 'holz', 0.8, { ...s, size: 1.6 * s.size, weight: 0.6 }), 0.95, end);
  const latch = secs(0.1);
  press(latch, 0.001, 1, 0.0003);
  press(latch, 0.034, 0.7, 0.0003);
  mix(out, level(through(latch, answer('gold', 0.6)), 1), 0.2, end + 0.11);
  return level(out, 0.85);
}

/** a plucked or softly struck note; `glass` thinner and clearer, otherwise a warm bell */
function note(f: number, length: number, glass: boolean): Out {
  const tap = secs(0.01);
  press(tap, 0, 1, glass ? 0.0005 : 0.0011);
  const list: Mode[] = glass ? [[f, 0, 1.5], [f * 2.01, -15, 0.7], [f * 2.76, -17, 0.45], [f * 5.4, -27, 0.16]] : [[f, 0, 2.1], [f * 0.5, -9, 1.6], [f * 2, -9, 1.2], [f * 3.01, -17, 0.7], [f * 4.2, -24, 0.35]];
  return level(through(tap, tones(length, list, 0.9)), 1);
}

/** something was hidden in the piece */
export function find(what: 'juwel' | 'krone' | 'ei' | 'fluch', s: Style): Out {
  const out = secs(2.6);
  if (what === 'juwel') [1175, 1480, 1760, 2349].forEach((f, i) => mix(out, note(f, 1.6, true), [0.7, 0.6, 0.6, 0.75][i]!, i * 0.075));
  if (what === 'krone') [294, 440, 587, 740, 880, 1175].forEach((f, i) => mix(out, note(f, 2, false), [0.9, 0.7, 0.7, 0.6, 0.55, 0.45][i]!, i * 0.085));
  if (what === 'ei') {
    // a heart inside, a crack in the shell, and warmth
    for (const [at, f] of [[0, 0.8], [0.22, 0.55]] as const) thump(out, at, f, 0.5);
    mix(out, strike('stein', 'stein', 0.7, { ...s, size: 0.42, weight: 0, grit: 1 }), 0.35, 0.52);
    [220, 330, 440, 554].forEach((f, i) => mix(out, note(f, 1.9, false), 0.5, 0.6 + i * 0.045));
  }
  if (what === 'fluch') {
    [[233, 0], [220, 0.03], [156, 0.42], [147, 0.46]].forEach(([f, at]) => mix(out, note(f!, 2, false), 0.6, at));
    mix(out, voice({ length: 1.9, throat: 46, pitch: (t) => 72 - 30 * t, loud: (t) => swell(t, 0.3, 0.6), open: (t) => 0.5 - 0.35 * t, breath: 3, rough: 0.5 }), 0.45, 0.15);
  }
  return level(filter(out, 'low', 7000 - 2500 * s.soft), 0.6);
}

/** you are up: two soft notes */
export function call(s: Style): Out {
  const out = secs(2.2);
  mix(out, note(587, 2, false), 0.7);
  mix(out, note(880, 2, false), 0.8, 0.16);
  return level(filter(out, 'low', 5000 - 1800 * s.soft), 0.45);
}

/** horns for the winners */
export function horns(s: Style): Out {
  const out = secs(3.4);
  for (const [f, at, len, gain] of [[196, 0, 0.32, 1], [294, 0.32, 0.17, 0.9], [294, 0.5, 0.17, 0.9], [392, 0.68, 2.2, 1], [294, 0.7, 2.2, 0.7], [494, 0.98, 1.9, 0.7], [196, 0.68, 2.2, 0.8], [98, 0.68, 2.2, 0.6]] as const) {
    for (let player = 0; player < 3; player++) {
      const start = Math.floor((at + between(0, 0.018)) * RATE);
      const tune = between(0.9965, 1.0035);
      const slow = between(4.6, 5.6);
      let p = Math.random();
      let lip = 0;
      for (let i = 0; i < len * RATE; i++) {
        const t = i / RATE;
        lip += (noise() - lip) * 0.004;
        // the note is found from just below, and it only trembles once it is held
        p += (f * tune * (1 - 0.018 * Math.exp(-t / 0.028) + 0.0035 * Math.sin(2 * Math.PI * slow * t) * Math.min(1, t / 0.8) + lip * 0.03)) / RATE;
        const e = Math.min(1, t / 0.05) ** 1.4 * Math.min(1, (len - t) / 0.14);
        // brass gets brighter the harder it is blown, and settles
        const shine = 0.34 + 0.38 * Math.min(1, t / 0.07) * (0.72 + 0.28 * Math.exp(-t / 0.35));
        let y = 0;
        let g = 1;
        for (let h = 1; h <= 14 && f * h < 6000; h++, g *= shine) y += Math.sin(2 * Math.PI * p * h) * g * (h === 1 ? 0.7 : 1);
        out[start + i]! += y * e * gain * 0.1;
      }
    }
  }
  return level(filter(out, 'low', 4800 - 1200 * s.soft), 0.55);
}

// ---------- the yard ----------

/** torches: a soft breath of flame with small pops, made to go round */
export function fire(): Out {
  const n = Math.floor(7 * RATE);
  const lap = Math.floor(0.5 * RATE);
  const flame = secs(7.5);
  let lick = 0.5;
  let aim = 0.5;
  for (let i = 0; i < flame.length; i++) {
    if (i % 3000 === 0) aim = between(0.3, 1);
    lick += (aim - lick) * 0.0005;
    flame[i] = noise() * lick;
  }
  filter(filter(flame, 'low', 420), 'high', 90);
  const taps = secs(7.5);
  for (let i = 0; i < 26; i++) press(taps, Math.random() * 7.2, Math.random() ** 3, between(0.0002, 0.0005));
  const pops = filter(through(taps, answer('holz', 0.32, true)), 'low', 4500);
  const all = secs(7.5);
  mix(all, flame, 0.5 / loudest(flame));
  mix(all, pops, 0.6 / loudest(pops));
  const out = all.slice(0, n);
  for (let i = 0; i < lap; i++) out[i] = all[i]! * Math.sqrt(i / lap) + all[n + i]! * Math.sqrt(1 - i / lap);
  return out;
}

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
/** several takes of each contact, so no two in a row are the same */
export const TAKES = 4;
export function takes(s: Style): Map<string, () => Out> {
  const all = new Map<string, () => Out>([['yard-l', () => yard()], ['yard-r', () => yard()]]);
  for (const a of BODIES) {
    PACES.forEach((_, p) => all.set(`grind-${a}-${p}`, () => grind(a, p, s)));
    for (let n = 0; n < TAKES; n++) {
      all.set(`free-${a}-${n}`, () => free(a, s));
      for (const b of BODIES) all.set(`soft-${a}-${b}-${n}`, () => strike(a, b, 0.35, s)).set(`hard-${a}-${b}-${n}`, () => strike(a, b, 0.95, s));
    }
  }
  all.set('collapse', () => collapse(s)).set('growl', () => growl(s)).set('roar', () => roar(s)).set('stare', () => stare(s));
  for (const n of [2, 4, 7]) all.set(`coins-${n}`, () => coins(n, s));
  for (const n of [3, 8]) all.set(`chest-${n}`, () => chest(n, s));
  for (const what of ['juwel', 'krone', 'ei', 'fluch'] as const) all.set(`find-${what}`, () => find(what, s));
  return all.set('call', () => call(s)).set('horns', () => horns(s)).set('fire', fire);
}
