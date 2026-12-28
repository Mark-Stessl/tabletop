// The welcome present, a bought colour and a bought die. Boxes, ribbons, coins and paint are rebuilt from measurements of
// real ones (measured.json, see SOURCES.md); the drums and the table are calculated.
import { readFileSync } from 'node:fs';
import { kit } from './band.ts';
// @ts-ignore: plain JavaScript
import { echo } from '../../client/art/krone/echo.mjs';

const MEASURED = JSON.parse(readFileSync(new URL('./measured.json', import.meta.url), 'utf8'));
type K = ReturnType<typeof kit>;
const x = (id: number): Float32Array => echo(String(id), 90, MEASURED[id]);
/** makes every piece as loud as the others: its strongest 60 ms count, not a single peak */
const even = (id: number, a: number, b: number) => {
  const w = x(id), n = 2646;
  let top = 0;
  for (let i = Math.floor(a * 44100); i < Math.min(w.length, b * 44100); i += 441) {
    let e = 0;
    for (let j = i; j < i + n; j++) e += (w[j] ?? 0) ** 2;
    top = Math.max(top, e / n);
  }
  return 0.2 / Math.sqrt(top);
};

const wood = (k: K) => Array.from({ length: 20 }, (_, i) => [92 * (i + 1) ** 1.12 * k.R(0.92, 1.08), 6.5 * k.R(0.7, 1.4), k.R(0.25, 1) / (i + 1) ** 0.85] as [number, number, number]);
const table = (k: K, t: number, v: number, pan = 0, ms = 0.42) => k.knock(t, wood(k), v, ms, pan, 0.18);
const die = (k: K, t: number, v: number, pan = 0) => k.knock(t, [[k.R(1900, 2300), 7, 0.5], [k.R(3100, 3600), 7, 0.4], [k.R(4700, 5600), 6, 0.25]], v, 0.09, pan, 0.12);

/** the box tips three times, [the die slides, the box is back down, side, how hard], and the bow comes undone (GiftStage: TIPS) */
const TIPS = [[0.24, 0.38, -1, 0.7], [0.7, 0.82, 1, 0.85], [1.16, 1.38, -1, 1]] as const;
export function shake() {
  const k = kit(2.75, 160), slides = [2.26, 3.01, 4.2], blows = [0.34, 0.88, 2.42];
  TIPS.forEach(([slide, fall, side, v], i) => {
    const s = slides[i]!, b = blows[i]!;
    k.lay(x(685968), slide - 0.05, v * 1.25, { a: s - 0.05, b: s + 0.24, pan: side * 0.3, wet: 0.1, fall: 0.08, rise: 0.015 });
    k.lay(x(364932), fall - 0.01, v * 1.5, { a: b - 0.01, b: b + 0.22, pan: side * 0.12, wet: 0.12, fall: 0.06 });
  });
  // both ends are pulled, the knot gives way at 2.07, then the ribbon slips down
  k.lay(x(841508), 2.07 - 0.27 / 0.95, 0.85, { rate: 0.95, pan: -0.15, wet: 0.08, high: 9000 });
  k.lay(x(841508), 2.16, 0.85 * 0.42, { a: 0.1, rate: 0.95 * 0.8, pan: 0.25, wet: 0.1, high: 6000, rise: 0.05, fall: 0.12 });
  return k.mix({ T: 0, gap: 0, hall: 0.4, lift: 1, loud: 0.75 });
}
/** the lid comes loose, the drums roll until the great hit at 1.34, the die lands at 2.24 (GiftStage: HIT, LAND) */
export function open() {
  const k = kit(4.6, 161), from = 0.22, hit = from + 1.12;
  k.lay(x(135014), 0, 0.75, { a: 0.24, wet: 0.2, fall: 0.05 });
  for (let y = 0, i = 0; y < 1.1; i++) {
    const u = y / 1.12;
    k.drum(from + y, i % 2 ? 104 : 92, 0.1 + 0.62 * u ** 1.8, i % 2 ? 0.45 : -0.45, 0.35);
    if (i % 4 === 0) k.drum(from + y, 62, 0.12 + 0.6 * u ** 1.8, 0, 0.4);
    y += 0.105 - 0.045 * u;
  }
  k.group(hit, 1.2, 8, 52);
  k.wind(hit, 0.8, (u) => 0.4 * Math.exp(-u * 5), (u) => 3000 * Math.exp(-u * 2) + 300);
  for (const [d, v, f] of [[0.3, 0.45, 104], [0.4, 0.5, 92], [0.5, 0.58, 104], [0.6, 0.66, 78], [0.7, 0.75, 66], [0.9, 1.2, 50]] as const) k.group(hit + d, v, 4, f);
  k.group(hit + 0.905, 0.75, 5, 74);
  let z = hit + 0.9, v = 0.55;
  for (const d of [0.13, 0.08, 0.05]) {
    table(k, z, v);
    die(k, z, v * 0.3);
    z += d;
    v *= 0.45;
  }
  return k.mix({ T: 0, gap: 0, hall: 2, lift: 1, loud: 0.68 });
}

/** a bought colour: five soft blots, the last one the largest (Ink.tsx: HITS); [recording, its blow at, from, to, speed] */
export function color() {
  const k = kit(2, 164), slow = 0.95, high = 4200;
  const small = [[445117, 0.1, 0.05, 0.3, 1.25], [445118, 0.11, 0.05, 0.33, 1.25], [445117, 0.1, 0.05, 0.3, 1.1], [445118, 0.11, 0.05, 0.33, 1.1]] as const;
  small.forEach(([id, blow, a, b, r], i) => {
    const rate = r * slow;
    k.lay(x(id), [0.055, 0.165, 0.265, 0.365][i]! - (blow - a) / rate, even(id, a, b) * 0.8 * (0.75 + 0.08 * i), { a, b, rate, pan: [-0.6, 0.55, -0.3, 0.6][i]! * 0.7, wet: 0.22, low: 90, high, rise: 0.012, fall: 0.09 });
  });
  ([[55234, 0.04, 0, 0.75, 0.95], [445117, 0.1, 0, 0.53, 0.8]] as const).forEach(([id, blow, a, b, r], j) => {
    const rate = r * slow;
    k.lay(x(id), 0.515 - (blow - a) / rate, even(id, a, b) * (j ? 0.6 : 1), { a, b, rate, pan: j ? 0.2 : 0, wet: 0.25, low: 70, high, rise: 0.012 * 1.4, fall: 0.3 });
  });
  return k.mix({ T: 0, gap: 0, hall: 0.55, lift: 1, loud: 0.95 });
}
/** a bought die: a bag of coins pays for it, a breath of air, and it lands at 0.6 (DiceStage: LAND) */
export function dice() {
  const k = kit(2.6, 168);
  k.lay(x(729088), 0, 1.2, { wet: 0.12, high: 10000 });
  k.lay(x(427823), 0.09, 0.2, { a: 0.08, rate: 1.1, wet: 0.2, high: 3500, fall: 0.2 });
  table(k, 0.6, 1.2, 0, 0.4);
  die(k, 0.6, 0.4);
  table(k, 0.658, 0.3, 0.1, 0.4);
  die(k, 0.658, 0.1);
  k.group(0.6, 0.95, 6, 58);
  return k.mix({ T: 0, gap: 0, hall: 1.1, lift: 1, loud: 0.68 });
}
