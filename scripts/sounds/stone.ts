// Breaking, calculated piece by piece. No notes, no chords: every sound here is a hard body that is struck.
// - a body has many unevenly spaced vibrations; each dies after a fixed number of swings, so the high ones go first
// - a crack is a run of tiny ruptures: a few big, very many small, thinning out as it runs to the edge
// - before it gives way the ruptures come faster and faster, then a short nothing
// - the break: a 6 ms snap, a dense cloud within 50 ms, then every shard bounces to rest on its own
export type Kind = 'stein';
const SR = 48000;
type Mode = { f: number; tau: number; a: number };
/** low: lowest vibration of the whole thing · q: swings before it dies · shard: lowest vibration of a middle shard
 *  soft: contact time in ms · e: how much of its speed a shard keeps per bounce · weight: the thump · sand: fine crumbs */
const STUFF = {
  stein: { low: 210, q: 15, shard: 880, qs: 24, soft: 0.075, e: 0.36, weight: 1.05, sand: 1, bite: 1.15, dark: 15000, room: 0.42, drop: 0.2 },
} as const;

export function bruch(kind: Kind, power: number, marks: number[], boom: number, seed = 7): [Float32Array, Float32Array] {
  const M = STUFF[kind], len = Math.ceil((boom + 2.6 + power * 0.7) * SR), L = new Float32Array(len), Rr = new Float32Array(len);
  let s = seed * 7919 + 13; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const R = (a: number, b: number) => a + rnd() * (b - a), gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
  /** sizes of ruptures: many small, few big */ const burst = (max = 1) => Math.min(max, 0.05 * (1 - rnd()) ** -0.95);

  /** an irregular lump or plate: vibrations at uneven distances, none of them a multiple of another */
  const body = (low: number, q: number, n: number): Mode[] => { const m: Mode[] = []; let f = low; for (let k = 0; k < n && f < 17500; k++) { const Q = q * R(0.55, 1.35); m.push({ f, tau: 1 / (Math.PI * f / Q + 9), a: R(0.35, 1) / (1 + k * 0.05) }); f += low * R(0.28, 1.05) * (1 + k * 0.02); } return m; };

  /** one blow on a body. `ms`: contact time, a short one excites the high vibrations */
  const hit = (t: number, b: Mode[], v: number, ms: number, pan = 0, grit = 0.5) => {
    const i0 = Math.round(t * SR); if (i0 < 0 || i0 >= len) return; const pl = Math.cos((pan + 1) * 0.7854) * 1.414, pr = Math.sin((pan + 1) * 0.7854) * 1.414, tc = ms / 1000;
    for (const m of b) { const x = m.f * tc * 1.5, g = (v * m.a * gauss() * 0.62) / (1 + x * x * x * x) / Math.sqrt(b.length); if (Math.abs(g) < v * 0.0015) continue;
      const n = Math.min(len - i0, Math.ceil(m.tau * 6.5 * SR)), w = (6.28318 * m.f) / SR, r = Math.exp(-1 / (m.tau * SR)), c = 2 * r * Math.cos(w), rr = r * r; let y1 = 0, y2 = -g * Math.sin(w) / rr * r;
      for (let i = 0; i < n; i++) { const y = c * y1 - rr * y2; y2 = y1; y1 = y; L[i0 + i]! += y * pl; Rr[i0 + i]! += y * pr; } }
    // the surfaces themselves: a click as rough as the contact is long
    const n = Math.min(len - i0, Math.ceil(tc * 9 * SR)), k = Math.exp(-1 / (tc * 1.6 * SR)); let e = v * grit, lp = 0; const cut = Math.min(0.95, 1 - Math.exp((-6.28318 * Math.min(16000, 0.42 / tc)) / SR));
    for (let i = 0; i < n; i++) { lp += cut * (gauss() * e - lp); L[i0 + i]! += lp * pl; Rr[i0 + i]! += lp * pr; e *= k; }
  };
  /** noise with its own curve and a moving band, for air, dust and weight */
  const air = (t: number, dur: number, v: (u: number) => number, f: (u: number) => number, q: number, low = false) => { const i0 = Math.round(t * SR), n = Math.min(len - i0, Math.round(dur * SR)); const z = [0, 0, 0, 0]; for (let i = 0; i < n; i++) { const u = i / n, g = 2 * Math.sin(Math.min(1.4, (Math.PI * f(u)) / SR)), a = v(u); for (const c of [0, 1]) { const x = gauss() * 0.4; z[c * 2]! += g * z[c * 2 + 1]!; const h = x - z[c * 2]! - q * z[c * 2 + 1]!; z[c * 2 + 1]! += g * h; const y = (low ? z[c * 2]! : z[c * 2 + 1]! * q) * a; if (c) Rr[i0 + i]! += y; else L[i0 + i]! += y; } } };
  /** weight: the push you feel. Falls quickly in pitch and never rings */
  const thump = (t: number, v: number, from: number, to: number, tau: number) => { const i0 = Math.round(t * SR), n = Math.min(len - i0, Math.round(tau * 7 * SR)); let p = 0, wob = 0, lev = 0; for (let i = 0; i < n; i++) { const x = i / SR; wob += 0.004 * (gauss() * 9 - wob); lev += 0.006 * (gauss() * 7 - lev); p += (6.28318 * (to + (from - to) * Math.exp(-x / 0.016)) * (1 + wob)) / SR; const y = Math.sin(p) * (1 + lev) * v * 0.8 * (1 - Math.exp(-x / 0.0012)) * Math.exp(-x / tau); L[i0 + i]! += y; Rr[i0 + i]! += y; } air(t, tau * 4, (u) => v * 2.6 * Math.exp(-u * 6), (u) => 460 * Math.exp(-u * 3) + 60, 1.1, true); };

  const whole = body(M.low, M.q, 46), plates = [0.8, 1, 1.25, 1.6].map((k) => body(M.low * 1.7 * k, M.q * 1.25, 34));
  // ---- the cracks: a hard snap, then the tear runs on in uneven steps while the line grows on screen
  marks.forEach((t, i) => { const v = (0.34 + i * 0.17) * (0.9 + 0.2 * power), pan = [-0.25, 0.3, 0][i % 3]!;
    // two or three real ruptures, a few thousandths apart: that is what makes it "crack" and not "click"
    let x = t; for (let k = 0; k < 2 + i; k++) { hit(x, whole, v * (k ? R(0.4, 0.75) : 1), M.soft, pan, 0.75 * M.bite); hit(x, plates[(i + k) % 4]!, v * 0.7, M.soft * 0.7, pan, 0.5 * M.bite); x += R(0.0025, 0.011); }
    thump(t, v * 0.42 * M.weight, 190, 88, 0.03 + 0.008 * i);
    const n = 26 + i * 20; for (let k = 0; k < n; k++) { const u = (k + rnd()) / n, at = t + 0.012 + u ** 1.7 * (0.3 + i * 0.03); hit(at, plates[Math.floor(rnd() * 4)]!, v * burst(0.75) * (1.15 - u), M.soft * R(0.5, 1.3), pan + R(-0.35, 0.35), 0.6 * M.bite); }
    // crumbs that trickle down afterwards
    for (let k = 0; k < 7 + i * 5; k++) hit(t + 0.16 + rnd() ** 1.4 * 0.34, body(M.shard * R(1.2, 2.6), M.qs * 0.6, 9), v * burst(0.35) * 0.6, M.soft, pan + R(-0.5, 0.5), 0.35); });

  // ---- it holds, barely: the ruptures crowd together the nearer it comes, with a grinding underneath
  { const a = marks.at(-1)! + 0.2, b = boom - 0.07; let t = a; while (t < b) { const left = (b - t) / (b - a), v = (1 - left) ** 1.4; hit(t, rnd() < 0.3 ? whole : plates[Math.floor(rnd() * 4)]!, (0.06 + 0.5 * v) * burst(1), M.soft * R(0.6, 1.5), R(-0.5, 0.5), 0.6); t += (0.0025 + 0.05 * left) * -Math.log(rnd() + 1e-6); }
    air(a, b - a, (u) => 0.32 * M.weight * u ** 2.4 * (1 - Math.max(0, u - 0.97) / 0.03) * (0.6 + 0.4 * Math.sin(u * u * 190)), (u) => 90 + 130 * u, 0.9, true); }

  // ---- the break
  const T = boom, P = 0.8 + 0.35 * power;
  air(T, 0.009, (u) => 1.5 * M.bite * (1 - u) ** 1.5, () => 5200, 1.3); // the snap itself, over in 9 ms
  let x = T; for (let k = 0; k < 6; k++) { hit(x, whole, P * (k ? R(0.45, 0.85) : 1.2), M.soft, R(-0.3, 0.3), 0.9 * M.bite); hit(x, plates[k % 4]!, P * 0.8, M.soft * 0.6, R(-0.5, 0.5), 0.7 * M.bite); x += R(0.002, 0.009); }
  const cloud = 70 + Math.round(50 * power); for (let k = 0; k < cloud; k++) { const u = rnd() ** 1.5; hit(T + 0.002 + u * 0.05, body(M.shard * R(0.6, 2.2), M.qs * 0.6, 14), P * burst(0.8) * (1.2 - u), M.soft * R(0.6, 1.4), R(-0.8, 0.8), 0.6); }
  thump(T, (0.95 + 0.35 * power) * M.weight, 165, 50 - 6 * power, 0.06 + 0.035 * power);
  // pressed-out air: wide, soft, gone in a third of a second
  air(T + 0.004, 0.42 + 0.2 * power, (u) => 0.4 * (1 - Math.exp(-u * 40)) * Math.exp(-u * 5.5), (u) => 1900 * Math.exp(-u * 2.6) + 160, 0.8);
  // every shard flies, lands and bounces to rest by itself; the big ones are lower, louder and rarer
  const shards = Math.round(20 + 22 * power); for (let k = 0; k < shards; k++) { const size = Math.min(2.4, 0.55 * (1 - rnd()) ** -0.5), b = body((M.shard / size) * R(0.85, 1.2), M.qs * R(0.6, 1.1), 18), pan = R(-0.85, 0.85); let t = T + M.drop + rnd() ** 1.25 * (0.55 + 0.3 * power), v = 0.2 * size ** 0.8 * R(0.6, 1.15), gap = R(0.09, 0.2) * (0.7 + size * 0.2); const e = M.e * R(0.85, 1.12);
    for (let j = 0; j < 9 && v > 0.006; j++) { hit(t, b, v, M.soft * (1 + size * 0.5) * (1 + j * 0.12), pan, 0.3); if (rnd() < 0.55) hit(t + R(0.004, 0.018), b, v * R(0.25, 0.6), M.soft * 1.3, pan, 0.25); t += gap; gap *= e * R(0.9, 1.1); v *= e * R(0.85, 1.1); } }
  // crumbs and sand: thousands of grains instead of a hiss
  const grains = Math.round((500 + 700 * power) * M.sand); for (let k = 0; k < grains; k++) { const t = T + 0.03 - Math.log(rnd() + 1e-6) * (0.2 + 0.09 * power), v = burst(0.4) * 0.16 * Math.exp(-(t - T) * 1.5); hit(t, [{ f: R(2200, 7000), tau: R(0.0004, 0.0018), a: 1.4 }], v, M.soft * 0.8, R(-1, 1), 0.5); }

  // ---- a room: walls first, then a short diffuse tail that loses its highs
  const wetL = new Float32Array(len), wetR = new Float32Array(len), size = 0.42 + 0.3 * power;
  for (const [out, src, other] of [[wetL, L, Rr], [wetR, Rr, L]] as const) { let from = 0; [0.03, 0.09, 0.2, size].forEach((to, z) => { const seg = new Float32Array(len), n = Math.round((to - from) * [900, 1100, 900, 600][z]!); for (let k = 0; k < n; k++) { const d = Math.round((0.006 + from + ((k + rnd()) / n) * (to - from)) * SR), g = (rnd() < 0.5 ? -1 : 1) * Math.exp((-6.9 * d) / SR / size) * 0.075, a = rnd() < 0.7 ? src : other; for (let i = d; i < len; i++) seg[i]! += a[i - d]! * g; } const c = 1 - Math.exp((-6.28318 * [9000, 6000, 3800, 2300][z]!) / SR); let lp = 0, hp = 0; for (let i = 0; i < len; i++) { lp += c * (seg[i]! - lp); hp += 0.024 * (lp - hp); out[i]! += lp - hp; } from = to; }); }
  // together: level, a soft top end, gentle saturation as on tape, a clean end
  const top = 1 - Math.exp((-6.28318 * M.dark) / SR); for (const [d, w] of [[L, wetL], [Rr, wetR]] as const) { let lp = 0, dc = 0; for (let i = 0; i < len; i++) { const y = d[i]! + w[i]! * M.room * 2; dc += 0.0025 * (y - dc); lp += top * (y - dc - lp); d[i] = Math.tanh(lp * 1.15) * 0.68 * Math.min(1, (len - i) / (SR * 0.35)); } }
  return [L, Rr];
}
