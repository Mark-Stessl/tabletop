// Calculates what is heard when a card of Orakel is drawn or lands, and writes it to client/src/audio/orakel.
//   node scripts/sounds/orakel.ts [names]    (needs ffmpeg)
// Fire, water and leaves are rebuilt from measurements (orakel.json, see SOURCES.md), the rest is calculated from nothing.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { echo } from '../../client/art/krone/echo.mjs';
import { kit } from './band.ts';

const SR = 48000;
const TAU = Math.PI * 2;
const MODELS = JSON.parse(readFileSync(new URL('./orakel.json', import.meta.url), 'utf8'));
const like = (id: string): Float32Array => echo(`or${id}`, 90, MODELS[id]);
type Stereo = [Float32Array, Float32Array];

/** a bubble closing under water: its tone rises while it comes up (f = 3.26 m/s through the radius) */
function bubble(put: (i: number, y: number, pan: number) => void, t: number, hz: number, v: number, pan: number) {
  const tau = 0.13 / hz + 0.0072 * hz ** -1.5 * 1000;
  const d = Math.min(0.05, 7 / hz + tau * 0.2);
  let p = 0;
  const n = Math.round(d * 7 * SR);
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    p += (TAU * hz * (1 + s * 5.5)) / SR;
    put(Math.round(t * SR) + i, Math.sin(p) * v * Math.min(1, s / 0.0012) * Math.exp(-s / d), pan);
  }
}
/** the card itself touching the cloth, below everything that follows */
const card = (k: ReturnType<typeof kit>, v = 0.5) => k.knock(0.004, [[150, 2.2, 0.7], [260, 2, 0.5], [520, 2, 0.3], [1500, 1.5, 0.12]], v, 1.6, 0, 0.1);

/** Wolkenkurbel's cards: paper that sticks and slips, then the edge springs off the thumb */
const wurf = (() => {
  const src = readFileSync(new URL('../../client/public/wolkenkurbel/dice.js', import.meta.url), 'utf8');
  const box: Record<string, any> = { Math, Float32Array, Object, console, performance, setTimeout };
  box.window = box;
  runInNewContext(`${src};this.__w = typeof wkWurf === 'undefined' ? window.wkWurf : wkWurf;`, box);
  return box.__w as { draw(name: string, sr: number): ArrayLike<number> };
})();
/** lays `src` into `out` at `t`: slower by `rate`, without what lies above `high` */
function add(out: Stereo, src: ArrayLike<number>, t: number, v: number, { rate = 1, high = 20000, pan = 0 } = {}) {
  const o = Math.round(t * SR);
  const c = 1 - Math.exp((-TAU * high) / SR);
  let a = 0;
  let b = 0;
  for (let i = 0; ; i++) {
    const x = i * rate;
    const j = Math.floor(x);
    if (j + 1 >= src.length || o + i >= out[0].length) break;
    a += c * (src[j]! + (src[j + 1]! - src[j]!) * (x - j) - a);
    b += c * (a - b);
    out[0][o + i]! += b * v * (0.8 - pan * 0.5);
    out[1][o + i]! += b * v * (0.8 + pan * 0.5);
  }
}

const MAKE: Record<string, (take: number) => Stereo> = {
  /** it catches with a thump of air, roars up, then only crackles */
  feuer(take) {
    const k = kit(2.1, 11 + take);
    card(k, 0.35);
    k.lay(like('637533'), 0, 1.0, { a: 0.03, rate: take ? 0.86 : 0.94, wet: 0.12, fall: 0.25, high: 7000 });
    k.lay(like('726563'), 0.05, 0.75, { a: 0.1, b: 1.7, rate: take ? 1.12 : 1.05, wet: 0.15, rise: 0.12, fall: 0.8, low: 60 });
    for (let i = 0; i < 2; i++) k.lay(like('567759'), 0.3 + i * 0.5, 0.62 - i * 0.24, { a: 0.18 + take * 0.4, b: 1.1 + take * 0.4, rate: 0.9 - i * 0.08, pan: i ? 0.35 : -0.3, wet: 0.12, fall: 0.3, high: 8000 });
    k.wind(0, 0.7, (u) => 0.5 * Math.sin(Math.PI * u ** 0.45), (u) => 130 + 220 * (1 - u));
    return k.mix({ T: 0, gap: 0, hall: 0.7, lift: 0.9, loud: 0.75 });
  },
  /** slaps into water; drops come down after it, bubbles close */
  stern(take) {
    const k = kit(2, 31 + take);
    card(k, 0.3);
    k.lay(like('398032'), 0, 1.7, { a: 0.12, b: 1.3, rate: take ? 0.9 : 1, wet: 0.14, fall: 0.3, high: 9000 });
    k.lay(like('398039'), 0.02, 1.3, { a: 0.14, b: 1.0, rate: take ? 0.84 : 0.8, wet: 0.14, fall: 0.3, high: 7500 });
    k.lay(like('335749'), 0.5, 0.8, { a: 0.6 + take * 0.4, b: 1.8, rate: 1.0, pan: 0.3, wet: 0.25, rise: 0.05, fall: 0.4, high: 8000 });
    k.lay(like('737233'), 0.36 + take * 0.08, 0.2, { rate: 1.1, pan: -0.4, wet: 0.25, high: 7000 });
    const under: Stereo = [new Float32Array(2 * SR), new Float32Array(2 * SR)];
    const put = (i: number, y: number, pan: number) => { if (i < under[0].length) { under[0][i]! += y * (0.7 - pan * 0.4); under[1][i]! += y * (0.7 + pan * 0.4); } };
    for (let i = 0; i < 15; i++) bubble(put, 0.05 + 0.95 * (i / 15) ** 1.5 + k.R(0, 0.04), k.R(420, 1500), 0.17 * (1 - i / 19), k.R(-0.8, 0.8));
    return k.mix({ T: 0, gap: 0, hall: 0.8, lift: 0.95, loud: 0.72, under });
  },
  /** leaves burst open, fresh wood stretches, then a last rustle */
  wald(take) {
    const k = kit(1.9, 51 + take);
    card(k, 0.35);
    k.lay(like('327894'), 0, 0.75, { a: 0.02, rate: 0.82, wet: 0.12, fall: 0.15, high: 6500, low: 120 });
    k.lay(like('190639'), 0.06, 0.8, { rate: take ? 0.88 : 0.96, wet: 0.14, rise: 0.05, fall: 0.5, low: 260, high: 8000 });
    k.lay(like('676988'), 0.1, 0.34, { a: 0.02 + take * 0.42, b: 0.6 + take * 0.4, rate: 0.5, pan: -0.25, wet: 0.14, rise: 0.05, fall: 0.3, high: 2600 });
    k.lay(like('538152'), 0.75, 0.3, { rate: 0.9, pan: 0.35, wet: 0.2, rise: 0.12, fall: 0.35, low: 300, high: 6500 });
    return k.mix({ T: 0, gap: 0, hall: 0.6, lift: 0.95, loud: 0.7 });
  },
  /** warm air opens like a window onto summer: a deep swell, soft and wide, no blow */
  sonne(take) {
    const k = kit(2.1, 71 + take);
    card(k, 0.4);
    k.wind(0, 1.7, (u) => 1.1 * Math.sin(Math.PI * u ** 0.55) ** 1.4, (u) => 240 + 620 * Math.sin(Math.PI * u ** 0.7));
    k.wind(0.05, 1.5, (u) => 0.36 * Math.sin(Math.PI * u ** 0.7) ** 2, (u) => 1500 + 1900 * u);
    k.drum(0.01, 62, 0.4, 0, 0.6);
    k.lay(like('190639'), 0.35, 0.12, { rate: 1.25, wet: 0.5, rise: 0.25, fall: 0.5, low: 1800, high: 7000 });
    return k.mix({ T: 0, gap: 0, hall: 1.6, lift: 0.9, loud: 0.62 });
  },
  /** all air is drawn in, silence, then the blow goes through table, room and stomach. The blow is at 0.40 */
  orakel(take) {
    const k = kit(3.6, 91 + take);
    k.wind(0, 0.37, (u) => 1.5 * u ** 2.4, (u) => 260 + 2700 * u ** 1.6);
    const T = 0.4;
    k.group(T, 1.25, 7, 44);
    k.drum(T + 0.012, 33, 0.9, 0, 0.5);
    k.knock(T, [[92, 5, 1], [171, 4, 0.7], [337, 3, 0.4], [806, 2, 0.2]], 0.9, 2.2, 0, 0.3);
    k.lay(like('637533'), T + 0.02, 0.6, { rate: 0.5, wet: 0.5, fall: 0.6, high: 3200 });
    // the discharge tears in all directions
    for (let i = 0; i < 16; i++) k.lay(like('567759'), T + 0.03 + 0.62 * (i / 16) ** 1.5, 0.5 * (1 - i / 20), { a: 0.28 + ((i * 0.13 + take * 0.07) % 0.8), b: 0.36 + ((i * 0.13 + take * 0.07) % 0.8), rate: 0.6 + (i % 4) * 0.13, pan: ((i % 5) - 2) * 0.4, wet: 0.4, high: 6000 });
    k.wind(T, 2.4, (u) => 0.95 * (1 - u) ** 2.2, (u) => 900 * (1 - u) ** 1.5 + 90);
    return k.mix({ T, gap: 0.365, hall: 2.4, lift: 0.85, loud: 0.86 });
  },
  /** ducks away: two short soft rushes to the sides, hardly a landing. It lies at 0.38 */
  narr(take) {
    const k = kit(1, 111 + take);
    k.wind(0, 0.2, (u) => 0.8 * Math.sin(Math.PI * u), (u) => 900 + 1500 * u);
    k.wind(0.17, 0.2, (u) => 0.62 * Math.sin(Math.PI * u), (u) => 1900 - 1000 * u);
    k.lay(like('190639'), 0.36, 0.14, { a: 0.1, b: 0.4, rate: 0.7, wet: 0.1, fall: 0.15, high: 3000 });
    k.knock(0.38, [[190, 2, 0.5], [380, 2, 0.3], [900, 1.5, 0.12]], 0.3, 2.4, 0, 0.1);
    return k.mix({ T: 0, gap: 0, hall: 0.4, lift: 0.95, loud: 0.5 });
  },
  /** a card from the pile: the very sound of Wolkenkurbel */
  ziehen() {
    const d = Float32Array.from(wurf.draw('zupfen', SR), (x) => x * 0.36);
    return [d, d];
  },
  /** a trick is taken: the cards slip together one after another, glide over the velvet and lie down as one small stack (at 0.80).
   * Made of the same touches as the drawing of a card; no steady hiss, nothing sharp between 2 and 5 kHz */
  stich(take) {
    const k = kit(1.3, 131 + take);
    k.wind(0.3, 0.52, (u) => 0.2 * Math.sin(Math.PI * u ** 0.8) ** 2, (u) => 260 + 260 * Math.sin(Math.PI * u));
    k.knock(0.8, [[112, 2, 0.8], [196, 2, 0.6], [342, 1.8, 0.32], [610, 1.5, 0.12]], 0.42, 1.9, 0, 0.12);
    const under: Stereo = [new Float32Array(1.3 * SR), new Float32Array(1.3 * SR)];
    for (let i = 0; i < 3; i++) add(under, wurf.draw('zupfen', SR), 0.01 + i * 0.085 + k.R(0, 0.012), 0.46 - i * 0.07, { rate: 0.86 + i * 0.05, high: 5200, pan: (i - 1) * 0.3 });
    // the stack comes down: one card for the ear, the others just behind it
    add(under, wurf.draw('zupfen', SR), 0.8 - 0.125 / 0.78, 0.7, { rate: 0.78, high: 4600 });
    add(under, wurf.draw('zupfen', SR), 0.8 - 0.1 / 0.84, 0.3, { rate: 0.84, high: 4200, pan: 0.2 });
    const out = k.mix({ T: 0, gap: 0, hall: 0.3, lift: 0.95, loud: 0.3, under });
    // every take as loud as the others
    const top = out.reduce((a, c) => c.reduce((m, x) => Math.max(m, Math.abs(x)), a), 1e-6);
    return out.map((c) => c.map((x) => (x * 0.2) / top)) as Stereo;
  },
};
const TAKES: Record<string, number> = { ziehen: 5, stich: 3 };
const only = process.argv.slice(2);
const dir = new URL('../../client/src/audio/orakel/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
mkdirSync(dir, { recursive: true });
for (const [name, make] of Object.entries(MAKE)) {
  if (only.length && !only.includes(name)) continue;
  for (let take = 0; take < (TAKES[name] ?? 2); take++) {
    const [l, r] = make(take);
    const pcm = new Int16Array(l.length * 2);
    for (let i = 0; i < l.length; i++) {
      pcm[2 * i] = Math.max(-1, Math.min(1, l[i]!)) * 32000;
      pcm[2 * i + 1] = Math.max(-1, Math.min(1, r[i]!)) * 32000;
    }
    const { status, stderr } = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', String(SR), '-ac', '2', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '128k', `${dir}${name}${take + 1}.mp3`], { input: Buffer.from(pcm.buffer), maxBuffer: 1 << 26 });
    if (status) throw new Error(String(stderr));
  }
  console.log(name, 'done');
}
