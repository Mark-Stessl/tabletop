// The band: drum skins, plucked strings, singers, wind, hard and hollow things, in one hall. All calculated, no recordings.
const SR = 48000, TAU = 6.283185, hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
export type Part = { note: number; male: boolean };
export function kit(dur: number, seed: number) {
  const len = Math.ceil(dur * SR), mk = () => new Float32Array(len), dry = [mk(), mk()] as const, send = [mk(), mk()] as const;
  let s = seed * 6007 + 3; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const R = (a: number, b: number) => a + rnd() * (b - a), gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(TAU * rnd());
  const put = (i: number, y: number, pan: number, wet: number) => { if (i < 0 || i >= len) return; const l = Math.cos((pan + 1) * 0.7854) * 1.2, r = Math.sin((pan + 1) * 0.7854) * 1.2; dry[0][i]! += y * l; dry[1][i]! += y * r; send[0][i]! += y * l * wet; send[1][i]! += y * r * wet; };

  /** a big drum: the uneven tones of a round skin, tight at the blow and then falling, under the slap of a wooden stick */
  const SKIN = [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.16, 3.5, 3.65, 4.06, 4.6, 5.13];
  const drum = (t: number, f: number, v: number, pan: number, wet = 0.5) => { const i0 = Math.round(t * SR), n = Math.round((0.75 + 30 / f) * SR), m = SKIN.map((r, k) => ({ w: r * R(0.985, 1.015), a: (k ? R(0.5, 1.05) / (1 + k * 0.11) : 0.72) * v, d: (k ? 0.16 / (1 + k * 0.22) : 0.3) * (75 / f) ** 0.5, p: 0 }));
    let lp = 0, b2 = 0; for (let i = 0; i < n; i++) { const x = i / SR, bend = 1 + 0.16 * v * Math.exp(-x / 0.035); let y = 0; for (const q of m) { q.p += (TAU * f * q.w * bend) / SR; const e = q.a * Math.exp(-x / q.d); if (e > 1e-4) y += Math.sin(q.p) * e; } const slap = gauss() * v * (0.9 * Math.exp(-x / 0.004) + 0.16 * Math.exp(-x / 0.03)); lp += 0.32 * (slap - lp); b2 += 0.3 * (lp - b2); // the stick on the skin: without it small speakers have nothing to play
      put(i0 + i, (y * 0.42 + b2 * 1.1 + (lp - b2) * 1.5) * Math.min(1, x / 0.0006), pan, wet); } };
  /** the whole group strikes together, nearly */
  const group = (t: number, v: number, n: number, low = 58) => { for (let k = 0; k < n; k++) drum(t + Math.abs(gauss()) * 0.006, low * [1, 1.22, 1.5, 0.92, 1.8, 1.35, 1.08][k % 7]! * R(0.98, 1.02), v * R(0.7, 1) / Math.sqrt(n) * 1.5, ((k % 5) - 2) * 0.38, 0.45); };

  /** a plucked string: a short scrape runs round and round and loses its edge at every turn; the wood answers */
  const wood = [105, 208, 415, 690, 1150];
  const string = (t: number, note: number, v: number, pan: number, hold = 1, bright = 0.55) => { const f = hz(note) * 2 ** (R(-3, 3) / 1200), P = SR / f - 0.5, d = Math.floor(P), fr = P - d, line = new Float32Array(d + 2); let lp = 0; const pos = Math.max(2, Math.round(d * 0.17)); for (let i = 0; i < d; i++) { lp += bright * (gauss() - lp); line[i] = lp; } const src = line.slice(); for (let i = 0; i < d; i++) line[i] = src[i]! - src[(i + d - pos) % d]!; let mean = 0; for (let i = 0; i < d; i++) mean += line[i]! / d; for (let i = 0; i < d; i++) line[i]! -= mean;
    const n = Math.min(len - Math.round(t * SR), Math.round(3.4 * hold * SR)), i0 = Math.round(t * SR), keep = Math.exp(-6.9 / (f * 3.2 * hold * (180 / f) ** 0.25)), L = d + 2; let w = d % L, prev = 0, z = wood.map(() => [0, 0]); for (let i = 0; i < n; i++) { const a = line[(w - d + L * 2) % L]!, b = line[(w - d - 1 + L * 2) % L]!, x = a * (1 - fr) + b * fr, y = keep * (0.5 * x + 0.5 * prev); prev = x; line[w] = y; w = (w + 1) % L; let body = 0; wood.forEach((h, k) => { const q = z[k]!, g = (TAU * h) / SR; q[0]! += g * q[1]!; q[1]! += g * (x - q[0]! - 0.12 * q[1]!); body += q[1]! * 0.05; }); put(i0 + i, (x * 0.55 + body) * v * Math.min(1, (n - i) / 3000), pan, 0.5); } };

  /** singers on an open "ah" (or a closed "oh" that opens): each with own throat, own wobble, own breath, own start */
  const sing = (parts: Part[], t0: number, t1: number, each: number, v: (x: number) => number, open: (x: number) => number, wet: number, scatter: number) => { for (const part of parts) for (let k = 0; k < each; k++) {
    const st = t0 + rnd() * scatter, i0 = Math.round(st * SR), n = Math.min(len, Math.round((t1 + rnd() * 0.12) * SR)) - i0, size = (part.male ? 0.9 : 1.04) * R(0.95, 1.05), rate = R(4.9, 6.3), depth = R(0.0035, 0.0085), off = R(-9, 9), pan = R(-0.9, 0.9), ph0 = R(0, TAU), F0 = hz(part.note) * 2 ** (off / 1200);
    const AH = [[720, 0, 90], [1150, -3, 100], [2650, -8, 140], [3150, -8, 150], [3900, -15, 190]], OH = [[430, 0, 60], [760, -10, 80], [2500, -28, 120], [2900, -29, 130], [3600, -38, 160]]; const z = AH.map(() => [0, 0]); let ph = rnd(), drift = 0, sh = 0, lo = 0, src = 0; const co = AH.map(() => [0, 0, 0]);
    for (let i = 0; i < n; i++) { const x = i / SR, abs = st + x; if (i % 32 === 0) { const o = open(abs); AH.forEach((a, j) => { const b = OH[j]!, f = (a[0]! * o + b[0]! * (1 - o)) * size * (1 + 0.012 * Math.sin(TAU * rate * x + ph0)); co[j]![0] = 2 * Math.sin((Math.PI * f) / SR); co[j]![1] = (a[2]! * o + b[2]! * (1 - o)) / f; co[j]![2] = 10 ** ((a[1]! * o + b[1]! * (1 - o)) / 20); }); }
      drift += 0.0006 * (gauss() - drift); sh += 0.02 * (gauss() - sh); const f = F0 * (1 - 0.035 * Math.exp(-x / 0.05)) * (1 + depth * Math.min(1, x / 0.45) * Math.sin(TAU * rate * x + ph0) + drift * 0.09 + sh * 0.004), dt = f / SR; ph += dt; if (ph >= 1) ph -= 1;
      // air through the vocal folds: opens slowly, shuts fast
      let saw = 2 * ph - 1; if (ph < dt) { const u = ph / dt; saw -= u + u - u * u - 1; } else if (ph > 1 - dt) { const u = (ph - 1) / dt; saw -= u * u + u + u + 1; } src += 0.3 * (saw - src); lo += 0.004 * (src - lo); const breath = gauss() * 0.05 * (0.4 + 0.6 * ph), g = src - lo + breath; let y = 0; z.forEach((q, j) => { const c = co[j]!; q[0]! += c[0]! * q[1]!; const h = g - q[0]! - c[1]! * q[1]!; q[1]! += c[0]! * h; y += q[1]! * c[1]! * c[2]! * (j % 2 ? -1 : 1); }); put(i0 + i, y * v(abs) * Math.min(1, x / 0.055) * Math.min(1, (n - i) / 9000), pan, wet); } } };

  /** air rushing in or out, as wide as the room */
  const wind = (t: number, dur: number, v: (u: number) => number, f: (u: number) => number) => { const i0 = Math.round(t * SR), n = Math.round(dur * SR); for (const c of [-1, 1]) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const u = i / n, g = 2 * Math.sin(Math.min(1.3, (Math.PI * f(u)) / SR)); a += g * b; b += g * (gauss() * 0.4 - a - 0.9 * b); put(i0 + i, b * v(u), c * 0.8, 0.3); } } };


  /** something struck once: `modes` are [frequency, swings before it dies, strength]; `ms` the length of the contact */
  const knock = (t: number, modes: readonly (readonly [number, number, number])[], v: number, ms: number, pan = 0, wet = 0.25, bend = 0) => { const i0 = Math.round(t * SR), k = R(0.96, 1.04); for (const [f, q, a] of modes) { const tau = q / (Math.PI * f), n = Math.round(tau * 7 * SR), x = f * ms * 0.0015, g = (v * a * R(0.7, 1.2)) / (1 + x ** 4); let p = 0; for (let i = 0; i < n; i++) { const s = i / SR; p += (TAU * f * k * (1 + bend * (1 - Math.exp(-s / 0.03)))) / SR; put(i0 + i, Math.sin(p) * g * Math.exp(-s / tau), pan, wet); } } let lp = 0; const n = Math.round(ms * 0.008 * SR), c = Math.min(0.9, 0.35 / ms); for (let i = 0; i < n; i++) { lp += c * (gauss() * Math.exp((-i / SR) * (650 / ms)) - lp); put(i0 + i, lp * v * 0.8, pan, wet); } };

  /** everything together. `under` lies below it (the stone), `hush` is the short nothing before the hit at T */
  const mix = ({ T, gap, hall = 2, lift = 0.85, loud = 0.7, crack = 0.95, under: [sl, sr] = [mk(), mk()] }: { /** how far the stone is in front until it breaks */ crack?: number; T: number; gap: number; hall?: number; lift?: number; loud?: number; under?: [Float32Array, Float32Array] }) => {
  // ---- the hall: eight paths of uneven length that feed each other, highs lost at every wall
  const D = [1553, 1907, 2251, 2647, 3067, 3511, 3989, 4513], line = D.map((d) => new Float32Array(d)), low = new Float32Array(8), rt = hall, gain = D.map((d) => 10 ** ((-3 * d) / SR / rt)), pre = Math.round(0.022 * SR), out = [mk(), mk()] as const; for (let i = 0; i < len; i++) { const o = D.map((d, k) => line[k]![i % d]!); let sum = 0; for (let k = 0; k < 8; k++) { low[k]! += 0.42 * (o[k]! - low[k]!); sum += low[k]! * gain[k]!; } sum *= 0.25; const inL = i >= pre ? send[0][i - pre]! : 0, inR = i >= pre ? send[1][i - pre]! : 0; for (let k = 0; k < 8; k++) line[k]![i % D[k]!] = low[k]! * gain[k]! - sum + (k % 2 ? inR : inL) * 0.35; const h = i > T * SR || i < gap * SR ? 1 : 0.35; out[0][i] = (o[0]! - o[2]! + o[4]! - o[6]!) * 0.42 * h; out[1][i] = (o[1]! - o[3]! + o[5]! - o[7]!) * 0.42 * h; }
  // ---- together. The stone stays in front until it is broken, then makes room
  const res = [mk(), mk()] as const; let env = 0; for (let i = 0; i < len; i++) { const x = i / SR, st = x < T ? crack : 0.8 + 0.55 * Math.exp(-(x - T) / 0.12), hush = x > gap && x < T ? 0.06 + 0.94 * Math.max(0, 1 - (x - gap) / 0.02) : 1, l = (dry[0][i]! + out[0][i]!) * lift * hush + (sl[i] ?? 0) * st, r = (dry[1][i]! + out[1][i]!) * lift * hush + (sr[i] ?? 0) * st, p = Math.max(Math.abs(l), Math.abs(r)); env = p > env ? env + 0.02 * (p - env) : env + 0.00012 * (p - env); const g = 0.8 / Math.max(0.8, env) ** 0.7, f = Math.min(1, (len - i) / (SR * 0.6)); res[0][i] = Math.tanh(l * g) * loud * f; res[1][i] = Math.tanh(r * g) * loud * f; }
  return [res[0], res[1]] as [Float32Array, Float32Array];
  };

  return { R, gauss, drum, group, string, sing, wind, knock, mix };
}
