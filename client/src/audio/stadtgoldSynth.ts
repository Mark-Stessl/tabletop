// Stadtgold's effects, computed sample by sample: coins meeting coins, a soft horn, frying, an iron
// gate, a whistle, a token on wood, a pen and a stamp. (Building is a recording: ./house.wav.) Picked by ear from a listening page; ./sound.ts plays them.

export type SgSound = 'pay' | 'get' | 'rest' | 'start' | 'card' | 'good' | 'bad' | 'deal' | 'offer' | 'jail' | 'step';

type Sig = Float32Array<ArrayBuffer>;
type Curve = (t: number) => number;

export const SG_RATE = 44100;
const SR = SG_RATE;
const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const n = (sec: number) => Math.max(1, Math.round(sec * SR));
const buf = (sec: number): Sig => new Float32Array(n(sec));

function mix(out: Sig, sig: Sig, at: number, g = 1) {
  const o = Math.max(0, Math.round(at * SR));
  for (let i = 0; i < sig.length && o + i < out.length; i++) out[o + i]! += sig[i]! * g;
}
function noise(sec: number) {
  const s = buf(sec);
  for (let i = 0; i < s.length; i++) s[i] = Math.random() * 2 - 1;
  return s;
}

/** RBJ biquad; f may move over time */
function filt(sig: Sig, type: 'lp' | 'hp' | 'bp', f: number | Curve, q = 0.707): Sig {
  const o = new Float32Array(sig.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  for (let i = 0; i < sig.length; i++) {
    if (i === 0 || (typeof f === 'function' && i % 32 === 0)) {
      const w = (TAU * Math.min(18000, typeof f === 'function' ? f(i / SR) : f)) / SR;
      const c = Math.cos(w);
      const al = Math.sin(w) / (2 * q);
      const a0 = 1 + al;
      if (type === 'lp') [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2];
      else if (type === 'hp') [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2];
      else [b0, b1, b2] = [al, 0, -al];
      b0 /= a0;
      b1 /= a0;
      b2 /= a0;
      a1 = (-2 * c) / a0;
      a2 = (1 - al) / a0;
    }
    const x = sig[i]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    o[i] = y;
  }
  return o;
}
function shape(sig: Sig, fn: Curve) {
  for (let i = 0; i < sig.length; i++) sig[i]! *= fn(i / SR);
  return sig;
}
const decay = (tau: number, attack = 0.001): Curve => (t) => Math.min(1, t / attack) * Math.exp(-t / tau);

/** a struck body: damped partials [frequency, level, decay] */
function body(partials: [number, number, number][], sec: number) {
  const s = buf(sec);
  for (const [f, a, tau] of partials) {
    const ph = rnd(0, TAU);
    const w = (TAU * f) / SR;
    for (let i = 0; i < s.length; i++) {
      const t = i / SR;
      s[i]! += Math.sin(w * i + ph) * a * Math.exp(-t / tau) * Math.min(1, t / 0.0006);
    }
  }
  return s;
}
function click(f: number, q: number, tau: number, g = 1) {
  const s = shape(filt(noise(tau * 7), 'bp', f, q), decay(tau, 0.0004));
  for (let i = 0; i < s.length; i++) s[i]! *= g;
  return s;
}

function thud(out: Sig, t: number, f = 90, g = 1, tau = 0.07) {
  const s = buf(tau * 7);
  let ph = 0;
  for (let i = 0; i < s.length; i++) {
    const x = i / SR;
    ph += (TAU * f * (1 + 1.2 * Math.exp(-x / 0.012))) / SR;
    s[i] = Math.sin(ph) * Math.exp(-x / tau) * Math.min(1, x / 0.001);
  }
  mix(out, s, t, g);
  mix(out, shape(filt(noise(0.08), 'lp', 420), decay(0.014)), t, g * 1.2);
}
/** a knock on solid wood */
function wood(out: Sig, t: number, f = 210, g = 1) {
  mix(out, body([[f, 0.7, 0.045], [f * 2.57, 0.35, 0.022], [f * 4.31, 0.16, 0.012], [f * 6.8, 0.07, 0.006]], 0.3), t, g);
  mix(out, click(1600, 0.9, 0.004, 1.4), t, g * 0.6);
}

/** one coin meeting coins: a dry "chk", modes high up and dead within milliseconds, never a tone */
function coin(out: Sig, t: number, g: number, lo: number, len: number) {
  const f = rnd(5600, 7400) * lo;
  const modes = body(
    [[f, 0.34, rnd(0.004, 0.009) * len], [f * rnd(1.36, 1.44), 0.3, rnd(0.003, 0.007) * len], [f * rnd(1.9, 2.05), 0.22, rnd(0.002, 0.005) * len], [f * rnd(0.52, 0.58), 0.18, 0.003]],
    0.08,
  );
  // the coin does not land once: it chatters on the one below
  let at = 0, lvl = 1, gap = rnd(0.016, 0.03);
  for (let i = 0; i < 4; i++) {
    mix(out, modes, t + at, g * lvl);
    mix(out, click(rnd(6000, 9500) * lo, 0.8, 0.0016, 2.2), t + at, g * lvl * 0.8);
    mix(out, click(rnd(2200, 3200) * lo, 1.2, 0.0025, 1.6), t + at, g * lvl * 0.5);
    at += gap;
    gap *= rnd(0.5, 0.7);
    lvl *= rnd(0.35, 0.55);
  }
}
function coins(out: Sig, t: number, times: number[], g: number, lo = 1, len = 1) {
  times.forEach((at) => coin(out, t + at + rnd(-0.008, 0.008), g * rnd(0.7, 1), lo, len));
}

/** the barred door sliding over */
function whoosh(out: Sig, t: number, dur: number, g: number) {
  const s = shape(noise(dur), (x) => Math.pow(Math.sin(Math.PI * Math.min(1, (x / dur) * 0.92)), 1.6));
  mix(out, filt(s, 'bp', (x) => 380 + 1500 * Math.pow(x / dur, 1.5), 0.9), t, g * 0.5);
}
/** iron bars meeting the frame, gently: short, dull, no ringing */
function shutGate(out: Sig, t: number) {
  const parts: [number, number, number][] = [[152, 0.5, 0.09], [243, 0.38, 0.11], [367, 0.3, 0.085], [541, 0.22, 0.065], [797, 0.15, 0.05], [1140, 0.09, 0.032], [1710, 0.05, 0.02]];
  mix(out, body(parts.map(([f, a, d]) => [f * rnd(0.985, 1.015), a, d]), 0.6), t, 0.8);
  mix(out, shape(filt(noise(0.09), 'bp', 620, 0.6), decay(0.015)), t, 1);
  thud(out, t, 95, 0.35, 0.045);
  // the bars chatter once against the frame
  mix(out, body([[310, 0.3, 0.03], [690, 0.2, 0.02], [1320, 0.08, 0.012]], 0.15), t + 0.075, 0.35);
}
/** a two-note whistle, breath and all */
function whistle(out: Sig, t: number, from: number, to: number, dur: number) {
  const at: Curve = (x) => from + (to - from) * Math.min(1, (x / dur) * 1.6);
  const s = buf(dur);
  const air = filt(noise(dur), 'bp', at, 9);
  let ph = 0;
  for (let i = 0; i < s.length; i++) {
    const x = i / SR;
    ph += (TAU * at(x) * (1 + 0.006 * Math.sin(TAU * 6 * x))) / SR;
    s[i] = (Math.sin(ph) * 0.6 + air[i]! * 1.6) * Math.min(1, x / 0.03) * Math.min(1, (dur - x) / 0.05);
  }
  mix(out, s, t, 1);
}

interface Horn {
  /** a hand or mute moving over the bell: the cutoff over the note's length (0..1) */
  wah?: Curve;
  vib?: number;
  open?: number;
}
/** brass with a soft lip: the partials open with the breath */
function brass(out: Sig, t: number, f: number, dur: number, g = 1, { wah, vib = 0.005, open = 6 }: Horn = {}) {
  const s = buf(dur + 0.12);
  let ph = 0;
  for (let i = 0; i < s.length; i++) {
    const x = i / SR;
    const env = Math.min(1, x / 0.06) * (x > dur ? Math.max(0, 1 - (x - dur) / 0.12) : 1);
    const scoop = 1 - 0.025 * Math.exp(-x / 0.04);
    ph += (TAU * f * scoop * (1 + (x > 0.15 ? vib * Math.sin(TAU * 5.2 * x) : 0))) / SR;
    const bright = 1.4 + open * env * (0.55 + 0.45 * Math.exp(-x / 0.25));
    let v = 0;
    for (let k = 1; k <= 14; k++) v += (Math.sin(ph * k) / k) * Math.exp(-Math.pow(k / bright, 2));
    s[i] = v * env;
  }
  mix(out, wah ? filt(s, 'lp', (x) => wah(x / dur), 3.4) : filt(s, 'lp', 2400), t, g * 0.3);
}
const wa = (lo: number, hi: number): Curve => (u) =>
  u < 0.35 ? lo + (hi - lo) * Math.sin(((u / 0.35) * Math.PI) / 2) : hi - (hi - lo) * 0.75 * Math.min(1, (u - 0.35) / 0.65);

/** a card sliding off the pile and flicked over */
function drawCard(out: Sig, t: number) {
  const slide = noise(0.17);
  shape(slide, (x) => Math.pow(x / 0.17, 1.6) * Math.min(1, (0.17 - x) / 0.02));
  mix(out, filt(filt(slide, 'hp', 1800), 'lp', 7000), t, 0.28);
  mix(out, click(3000, 0.7, 0.007, 1.5), t + 0.19, 0.55);
  mix(out, click(900, 1, 0.012, 1.4), t + 0.192, 0.4);
}
/** quiet frying: a soft hiss that breathes, and small fat pops */
function sizzle(out: Sig, dur: number, warm: number) {
  const env: Curve = (x) => Math.min(1, x / 0.35) * Math.min(1, (dur - x) / 0.6);
  mix(out, shape(filt(filt(noise(dur), 'hp', 1900 / warm), 'lp', 5600 / warm), (x) => env(x) * (0.75 + 0.25 * Math.sin(x * 11) * Math.sin(x * 4.3))), 0, 0.2);
  for (let i = 0; i < dur * 38; i++) {
    const at = rnd(0, dur);
    mix(out, click(rnd(900, 3600) / warm, 1.6, rnd(0.002, 0.006), 1.4), at, env(at) * rnd(0.06, 0.3));
  }
}
function pen(out: Sig, t: number) {
  for (const [at, d] of [[0, 0.11], [0.13, 0.07], [0.22, 0.16]] as const) {
    const s = noise(d);
    let j = 1;
    for (let i = 0; i < s.length; i++) {
      if (i % 90 === 0) j = rnd(0.25, 1);
      s[i]! *= j * Math.sin((Math.PI * i) / s.length);
    }
    mix(out, filt(s, 'bp', rnd(3000, 4200), 1.8), t + at, 0.45);
  }
}

/** a small wooden room */
function room(sig: Sig, wet: number) {
  const out = Float32Array.from(sig);
  const tail = new Float32Array(sig.length);
  for (const [ms, fb] of [[29.7, 0.72], [37.1, 0.7], [41.1, 0.68], [43.7, 0.66]] as const) {
    const d = n(ms / 1000);
    const line = new Float32Array(d);
    let lp = 0, p = 0;
    for (let i = 0; i < sig.length; i++) {
      const y = line[p]!;
      lp += 0.45 * (y - lp);
      line[p] = sig[i]! + lp * fb;
      p = (p + 1) % d;
      tail[i]! += y * 0.25;
    }
  }
  for (let i = 0; i < out.length; i++) out[i]! += tail[i]! * wet;
  return out;
}

interface Spec {
  sec: number;
  wet: number;
  /** peak: how loud it should feel next to the others */
  level: number;
  /** soft top; coins need their highs */
  lp?: number;
  make: (o: Sig) => void;
}

const SPECS: Record<SgSound, Spec> = {
  pay: { sec: 0.8, wet: 0.07, level: 0.34, lp: 13000, make: (o) => coins(o, 0, [0, 0.07, 0.12, 0.2, 0.26, 0.35], 1) },
  get: { sec: 1.2, wet: 0.1, level: 0.32, lp: 10000, make: (o) => coins(o, 0, [0, 0.08, 0.15, 0.24, 0.31, 0.42, 0.5, 0.64], 1, 0.82, 0.7) },
  rest: { sec: 2, wet: 0.1, level: 0.2, lp: 6000, make: (o) => sizzle(o, 1.95, 1.45) },
  start: {
    sec: 1.6,
    wet: 0.28,
    level: 0.28,
    lp: 6000,
    make: (o) => {
      brass(o, 0, 262, 0.16, 1, { open: 2.6 });
      brass(o, 0.23, 349, 0.65, 1, { open: 2.6 });
      brass(o, 0.23, 220, 0.65, 0.7, { open: 2 });
    },
  },
  card: { sec: 0.5, wet: 0.1, level: 0.28, lp: 7000, make: (o) => drawCard(o, 0) },
  good: {
    sec: 1.4,
    wet: 0.1,
    level: 0.34,
    lp: 13000,
    make: (o) => {
      drawCard(o, 0);
      coins(o, 0.38, [0, 0.09, 0.17, 0.28, 0.36, 0.5], 0.7, 1, 1.2);
    },
  },
  // "wah wah wah waaah": four falling notes, the last one only a little longer
  bad: {
    sec: 2.1,
    wet: 0.14,
    level: 0.36,
    lp: 6000,
    make: (o) => {
      drawCard(o, 0);
      const base = 196;
      [0, 1, 2].forEach((i) => brass(o, 0.35 + i * 0.3, base * Math.pow(2, -i / 12), 0.22, 1, { wah: wa(base * 1.6, base * 6.5), open: 9 }));
      const low = base * Math.pow(2, -3 / 12);
      brass(o, 1.25, low, 0.42, 1.05, { wah: wa(low * 1.6, low * 6), vib: 0.016, open: 9 });
    },
  },
  offer: {
    sec: 0.9,
    wet: 0.2,
    level: 0.18,
    lp: 6000,
    make: (o) => {
      whistle(o, 0, 1150, 1750, 0.18);
      whistle(o, 0.25, 1500, 1150, 0.3);
    },
  },
  // the door closes 0.32 s in
  jail: {
    sec: 1.1,
    wet: 0.18,
    level: 0.3,
    lp: 4200,
    make: (o) => {
      whoosh(o, 0, 0.32, 0.8);
      shutGate(o, 0.32);
    },
  },
  // a token set down on the wooden board: low and muffled, only just there
  step: {
    sec: 0.2,
    wet: 0.06,
    level: 0.11,
    lp: 1100,
    make: (o) => {
      mix(o, body([[210, 0.5, 0.03], [480, 0.12, 0.012]], 0.15), 0, 0.6);
      thud(o, 0, 110, 0.7, 0.022);
    },
  },
  deal: {
    sec: 1.2,
    wet: 0.12,
    level: 0.45,
    lp: 7000,
    make: (o) => {
      pen(o, 0);
      thud(o, 0.55, 80, 1, 0.08);
      wood(o, 0.55, 140, 0.8);
    },
  },
};

/** The finished samples of one effect (mono, SG_RATE), with soft edges and its own loudness. */
export function renderSg(name: SgSound): Sig {
  const spec = SPECS[name];
  const dry = buf(spec.sec);
  spec.make(dry);
  const s = filt(filt(room(dry, spec.wet), 'lp', spec.lp ?? 7000), 'hp', 45);
  let peak = 1e-4;
  for (const v of s) peak = Math.max(peak, Math.abs(v));
  const k = spec.level / peak;
  const rise = n(0.004);
  const fade = n(0.05);
  for (let i = 0; i < s.length; i++) s[i]! *= k * Math.min(1, i / rise, (s.length - i) / fade);
  return s;
}
