// Orakel's own sounds. Every one is calculated here, nothing is recorded, and none has a bell in it: paper, cloth, wood,
// leaves, embers, sand and one deep drum.
import { audioOut, getVolumes } from './sound';

export type OrSoundName = 'ziehen' | 'legen' | 'wucht' | 'wald' | 'stern' | 'feuer' | 'sonne' | 'orakel' | 'narr' | 'stich' | 'geben' | 'dran' | 'punkte' | 'faden';

const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
type Buf = Float32Array;

/** state variable filter: [low, band, high] */
function svf(sr: number) {
  let a = 0;
  let b = 0;
  return (x: number, f: number, q: number): [number, number, number] => {
    const g = Math.tan((Math.PI * Math.min(f, sr * 0.45)) / sr);
    const k = 1 / q;
    const h = (x - (g + k) * a - b) / (1 + g * (g + k));
    const m = g * h + a;
    const l = g * m + b;
    a = g * h + m;
    b = g * m + l;
    return [l, m * k, h];
  };
}
const noise = () => Math.random() * 2 - 1;

/** air or paper moving past: a band of noise that swells to `peak` (0..1) and changes colour on the way */
function sweep(d: Buf, sr: number, at: number, len: number, loud: number, from: number, to: number, peak = 0.6, q = 0.7, rough = 0.5) {
  const o = Math.floor(at * sr);
  const n = Math.floor(len * sr);
  const f = svf(sr);
  const g = svf(sr);
  const slow = svf(sr);
  for (let i = 0; i < n && o + i < d.length; i++) {
    const u = i / n;
    const v = u < peak ? Math.sin(((Math.PI / 2) * u) / peak) ** 1.8 : Math.cos(((Math.PI / 2) * (u - peak)) / (1 - peak)) ** 1.6;
    const hz = from * (to / from) ** u;
    const w = noise();
    const wob = Math.exp(rough * Math.max(-2, Math.min(1.5, slow(noise(), 34, 0.7)[0] * 22)));
    d[o + i]! += (f(w, hz, q)[1] + g(w, hz * 2.1, q)[1] * 0.35) * v * wob * loud;
  }
}
/** many tiny touches: dry leaves, sand, embers. `hz` range and how long one touch rings */
function grains(d: Buf, sr: number, at: number, len: number, count: number, loud: number, lo: number, hi: number, ring: number, early = 1.4) {
  for (let k = 0; k < count; k++) {
    const o = Math.floor((at + len * Math.random() ** early) * sr);
    const f = svf(sr);
    const hz = lo * (hi / lo) ** Math.random();
    const g = loud * rnd(0.15, 1) ** 2;
    const t = ring * rnd(0.5, 1.6);
    const n = Math.floor(t * 6 * sr);
    for (let i = 0; i < n && o + i < d.length; i++) d[o + i]! += f(noise(), hz, 1.1)[1] * Math.exp(-i / sr / t) * Math.min(1, i / (sr * 0.0006)) * g;
  }
}
/** something with weight meets the table: a clap of paper and the wood below it */
function knock(d: Buf, sr: number, at: number, loud: number, { clap = 1, body = 1, hz = 2400, deep = 1 } = {}) {
  const o = Math.floor(at * sr);
  const f = svf(sr);
  const g = svf(sr);
  const k = rnd(0.94, 1.06);
  const modes = [[118, 0.02, 0.9], [187, 0.016, 0.85], [288, 0.012, 0.6], [462, 0.008, 0.4], [770, 0.005, 0.22]].map(([h, t, a]) => [TAU * h! * k * deep * rnd(0.98, 1.02), t! / deep, a! * rnd(0.8, 1.2)] as const);
  for (let i = 0; i < sr * 0.22 && o + i < d.length; i++) {
    const t = i / sr;
    const w = noise();
    let s = 0;
    for (const [h, u, a] of modes) s += Math.sin(h * t) * Math.exp(-t / u) * a * Math.min(1, t / 0.0025) * body;
    s += (f(w, hz * k, 0.5)[1] * 1.5 + g(w, 6000, 0.6)[1] * 0.5) * (Math.exp(-t / 0.0034) + 0.1 * Math.exp(-t / 0.02)) * Math.min(1, t / 0.0005) * clap;
    d[o + i]! += s * loud;
  }
}
/** a big skin drum: the pitch falls while the skin settles, the stick is only felt */
function drum(d: Buf, sr: number, at: number, loud: number, hz: number, len: number) {
  const o = Math.floor(at * sr);
  const f = svf(sr);
  const r = svf(sr);
  let p = 0;
  let q = 0;
  for (let i = 0; i < len * 5 * sr && o + i < d.length; i++) {
    const t = i / sr;
    const h = hz * (1 + 0.55 * Math.exp(-t / 0.028));
    p += (TAU * h) / sr;
    q += (TAU * h * 1.593) / sr;
    const w = noise();
    const skin = Math.sin(p) * Math.exp(-t / len) + 0.42 * Math.sin(q) * Math.exp(-t / (len * 0.45)) + 0.5 * r(w, hz * 2.4, 0.8)[1] * Math.exp(-t / (len * 0.35));
    d[o + i]! += loud * Math.min(1, t / 0.003) * (skin + f(w, 1500, 0.6)[1] * 0.6 * Math.exp(-t / 0.008));
  }
}

type Kind = [len: number, top: number, room: number, fill: (d: Buf, sr: number) => void];
const land = (d: Buf, sr: number, at: number, loud = 1) => {
  sweep(d, sr, at - 0.09, 0.12, 0.32 * loud, 4200, 5600, 0.75);
  knock(d, sr, at, 0.8 * loud, { clap: 0.75, body: 0.8, hz: 2300 });
  knock(d, sr, at + rnd(0.012, 0.02), 0.28 * loud, { clap: 0.8, body: 0.3 });
};
const KINDS: Record<OrSoundName, Kind> = {
  // out of the hand: slides along its neighbours and springs free
  ziehen: [0.3, 0.13, 0.25, (d, sr) => {
    sweep(d, sr, 0, 0.17, 1, 4300, 6400, 0.82);
    knock(d, sr, 0.155, 0.3, { clap: 1, body: 0.08, hz: 1900 });
  }],
  legen: [0.4, 0.25, 0.35, (d, sr) => land(d, sr, 0.09)],
  // thrown down hard
  wucht: [0.8, 0.4, 0.5, (d, sr) => {
    sweep(d, sr, 0, 0.1, 0.5, 2400, 5200, 0.9);
    knock(d, sr, 0.09, 1.1, { clap: 0.9, body: 1.5, hz: 2000, deep: 0.8 });
    drum(d, sr, 0.09, 0.5, 72, 0.09);
    sweep(d, sr, 0.1, 0.45, 0.16, 900, 420, 0.1);
  }],
  // a gust goes through dry leaves
  wald: [1.3, 0.2, 0.4, (d, sr) => {
    grains(d, sr, 0, 0.85, 190, 0.8, 2200, 7600, 0.004);
    sweep(d, sr, 0, 0.95, 0.3, 1500, 2600, 0.3, 0.5, 0.9);
    sweep(d, sr, 0.05, 1.1, 0.24, 420, 640, 0.4, 0.6);
  }],
  // fine sand of light running out
  stern: [1.4, 0.13, 0.8, (d, sr) => {
    grains(d, sr, 0, 1.0, 260, 0.6, 5200, 10500, 0.0022, 1.8);
    sweep(d, sr, 0, 0.9, 0.3, 2600, 6800, 0.35, 1.0, 0.3);
  }],
  // a flame jumps up, breathes and crackles
  feuer: [1.3, 0.24, 0.35, (d, sr) => {
    sweep(d, sr, 0, 0.42, 1.5, 260, 760, 0.35, 0.6, 0.9);
    sweep(d, sr, 0.12, 0.95, 0.85, 340, 210, 0.2, 0.55, 1.2);
    grains(d, sr, 0.05, 0.95, 42, 1.3, 1300, 5200, 0.0016, 1.2);
  }],
  // warmth that opens and closes
  sonne: [1.5, 0.19, 0.7, (d, sr) => {
    sweep(d, sr, 0, 1.35, 1, 380, 900, 0.45, 0.6, 0.35);
    sweep(d, sr, 0.1, 1.1, 0.35, 1500, 3000, 0.5, 0.7, 0.3);
  }],
  // the air is drawn in, then the great drum
  orakel: [2.6, 0.46, 0.8, (d, sr) => {
    sweep(d, sr, 0, 0.34, 0.7, 300, 2300, 0.93, 0.8, 0.3);
    drum(d, sr, 0.33, 1.3, 54, 0.34);
    drum(d, sr, 0.35, 0.5, 83, 0.2);
    sweep(d, sr, 0.34, 1.9, 0.4, 700, 190, 0.08, 0.6, 0.6);
    grains(d, sr, 0.36, 1.3, 90, 0.2, 3000, 8000, 0.003, 1.5);
  }],
  // a cloth cap flaps, wooden beads tumble
  narr: [0.9, 0.24, 0.4, (d, sr) => {
    sweep(d, sr, 0, 0.13, 1, 520, 1300, 0.5, 0.6);
    sweep(d, sr, 0.1, 0.12, 0.7, 640, 1100, 0.4, 0.6);
    for (let k = 0, t = 0.16; k < 7; k++, t += rnd(0.045, 0.085) * (1 - k * 0.05)) knock(d, sr, t, 0.42 * 0.82 ** k, { clap: 0.25, body: 0.8, hz: 3200, deep: rnd(2.6, 3.8) });
  }],
  // the cards are raked together and pushed over the velvet
  stich: [1.0, 0.27, 0.35, (d, sr) => {
    for (let k = 0; k < 3; k++) sweep(d, sr, k * 0.055, 0.13, 0.55, 4600, 6000, 0.5);
    knock(d, sr, 0.24, 0.6, { clap: 0.8, body: 0.6 });
    sweep(d, sr, 0.27, 0.42, 0.7, 2600, 3800, 0.45, 0.6);
    knock(d, sr, 0.68, 0.75, { clap: 0.5, body: 1.1, hz: 1700 });
  }],
  geben: [0.24, 0.12, 0.3, (d, sr) => {
    sweep(d, sr, 0, 0.1, 0.8, 4800, 6200, 0.8);
    knock(d, sr, 0.09, 0.45, { clap: 1, body: 0.3 });
  }],
  // knuckles on the edge of the table
  dran: [0.6, 0.17, 0.5, (d, sr) => {
    knock(d, sr, 0, 0.8, { clap: 0.1, body: 1.2, hz: 1300, deep: 1.35 });
    knock(d, sr, 0.14, 1, { clap: 0.1, body: 1.2, hz: 1300, deep: 1.5 });
  }],
  punkte: [1.7, 0.36, 0.6, (d, sr) => {
    for (let k = 0; k < 10; k++) knock(d, sr, 0.04 * k + k * k * 0.0018, 0.14 + k * 0.02, { clap: 1, body: 0.25 });
    drum(d, sr, 0.62, 0.9, 66, 0.22);
    drum(d, sr, 0.84, 1.15, 58, 0.3);
  }],
  faden: [0.7, 0.09, 0.8, (d, sr) => {
    sweep(d, sr, 0, 0.55, 0.5, 2400, 5600, 0.6, 1, 0.3);
    grains(d, sr, 0.1, 0.45, 70, 0.4, 5200, 9800, 0.002, 1);
  }],
};

/** uneven faint echoes of the round tower; evenly spaced ones would ring */
function tower(d: Buf, sr: number, wet: number) {
  const dry = d.slice();
  const tail = new Float32Array(d.length);
  for (let k = 0; k < 70; k++) {
    const t = 0.005 + 0.24 * Math.random() ** 1.5;
    const o = Math.floor(t * sr);
    const g = (Math.random() < 0.5 ? -1 : 1) * 0.12 * Math.exp(-t / 0.085);
    for (let i = o; i < d.length; i++) tail[i]! += dry[i - o]! * g;
  }
  let y = 0;
  for (let i = 0; i < d.length; i++) {
    y += 0.3 * (tail[i]! - y);
    d[i]! += y * wet;
  }
}

/** a few takes of each, so that no two cards sound alike */
const TAKES = 3;
const made = new Map<string, AudioBuffer>();
function take(ctx: AudioContext, name: OrSoundName, k: number): AudioBuffer {
  const key = `${name}${k}`;
  let b = made.get(key);
  if (b) return b;
  const [len, top, room, fill] = KINDS[name];
  b = ctx.createBuffer(1, Math.ceil(len * ctx.sampleRate), ctx.sampleRate);
  const d = b.getChannelData(0);
  fill(d, ctx.sampleRate);
  tower(d, ctx.sampleRate, room);
  let peak = 1e-6;
  const out = ctx.sampleRate * 0.06;
  for (let i = 0; i < d.length; i++) {
    d[i]! *= Math.min(1, (d.length - i) / out);
    peak = Math.max(peak, Math.abs(d[i]!));
  }
  for (let i = 0; i < d.length; i++) d[i]! *= top / peak;
  made.set(key, b);
  return b;
}

/** calculates everything in small steps while the table is loading, so the first card does not stall */
export function prepareOrSounds() {
  const jobs = (Object.keys(KINDS) as OrSoundName[]).flatMap((n) => Array.from({ length: TAKES }, (_, k) => [n, k] as const));
  let dead = false;
  const next = () => {
    const a = audioOut();
    const j = jobs.shift();
    if (dead || !a || !j) return;
    take(a.ctx, j[0], j[1]);
    setTimeout(next, 24);
  };
  setTimeout(next, 200);
  return () => {
    dead = true;
  };
}

const last: Partial<Record<OrSoundName, number>> = {};
/** `pan` -1..1: where on the table it happens */
export function orSound(name: OrSoundName, gain = 1, pan = 0, delay = 0) {
  const a = audioOut();
  if (!a) return;
  const { ctx, clear } = a;
  const at = ctx.currentTime + delay;
  if (Math.abs(at - (last[name] ?? -1)) < 0.03) return;
  last[name] = at;
  const src = ctx.createBufferSource();
  src.buffer = take(ctx, name, Math.floor(Math.random() * TAKES));
  src.playbackRate.value = rnd(0.96, 1.04);
  const g = ctx.createGain();
  g.gain.value = gain * getVolumes().sfx;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-0.6, Math.min(0.6, pan));
  src.connect(g).connect(p).connect(clear);
  src.start(at);
}
