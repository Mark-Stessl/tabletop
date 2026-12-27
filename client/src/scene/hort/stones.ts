// What Glutruine sounds like, computed sample by sample (no recordings): stone, wood and gold as struck bodies
// with their own resonances, grinding as thousands of tiny slips through those same resonances, and the dragon as
// a rough voice in a big throat. Nothing here plays; sound.ts does.

export const RATE = 32000;
export type Body = 'stein' | 'holz' | 'gold';

/** the character of the whole set */
export interface Style {
  /** bigger is deeper */
  size: number;
  /** crumbs and dust after a contact */
  grit: number;
  /** how much of the yard answers */
  room: number;
  /** how bright a contact is */
  bright: number;
}
export const STYLES = {
  A: { size: 1.25, grit: 0.7, room: 0.16, bright: 0.8 },
  B: { size: 0.85, grit: 0.35, room: 0.05, bright: 1 },
  C: { size: 1.6, grit: 1, room: 0.34, bright: 0.65 },
} satisfies Record<string, Style>;

type Out = Float32Array;
const secs = (s: number) => new Float32Array(Math.ceil(s * RATE));
const between = (a: number, b: number) => a + Math.random() * (b - a);
const noise = () => Math.random() * 2 - 1;

/** struck body: a handful of modes, each a dying sine; the harder the blow, the more of the high ones */
function ring(out: Out, at: number, modes: [freq: number, decay: number, amp: number][], force: number, bright: number) {
  const start = Math.floor(at * RATE);
  const cut = (1300 + 5200 * force) * bright;
  for (const [f, decay, amp] of modes) {
    const a = amp * force * Math.exp(-f / cut);
    if (a < 0.0004) continue;
    const w = (2 * Math.PI * f) / RATE;
    const k = Math.exp(-1 / (decay * RATE));
    // starts from zero over about a millisecond, so there is no click
    let e = a;
    const n = Math.min(out.length - start, Math.ceil(decay * 7 * RATE));
    for (let i = 0; i < n; i++) {
      out[start + i]! += Math.sin(w * i) * e * Math.min(1, i / 28);
      e *= k;
    }
  }
}

/** a crumb: a very short puff of noise around one frequency */
function crumb(out: Out, at: number, f: number, amp: number) {
  const start = Math.floor(at * RATE);
  const len = Math.floor(between(0.0012, 0.004) * RATE);
  const w = (2 * Math.PI * f) / RATE;
  let low = 0;
  for (let i = 0; i < len && start + i < out.length; i++) {
    low += (noise() - low) * 0.6;
    out[start + i]! += low * Math.sin(w * i) * Math.sin((Math.PI * i) / len) * amp;
  }
}

const jitter = (f: number) => f * between(0.95, 1.05);
function modesOf(body: Body, size: number): [number, number, number][] {
  if (body === 'holz')
    return ([[196, 0.06, 0.5], [412, 0.05, 0.62], [548, 0.042, 0.6], [806, 0.034, 0.62], [1130, 0.026, 0.6], [1720, 0.018, 0.55], [2600, 0.011, 0.45], [104, 0.05, 0.32]] as const).map(([f, d, a]) => [jitter(f / size), d, a]);
  const stone = ([[142, 0.045, 0.34], [231, 0.038, 0.4], [338, 0.032, 0.46], [487, 0.028, 0.5], [702, 0.024, 0.56], [1040, 0.02, 0.62], [1610, 0.016, 0.7], [2480, 0.012, 0.7], [3700, 0.008, 0.6], [82, 0.05, 0.3]] as const).map(([f, d, a]): [number, number, number] => [jitter(f / size), d, a]);
  if (body === 'stein') return stone;
  // gold: a heavy block that sings a little afterwards
  return [...stone.map(([f, d, a]): [number, number, number] => [f * 1.25, d, a * 0.8]), [jitter(1187), 0.34, 0.16], [jitter(1893), 0.26, 0.13], [jitter(2811), 0.18, 0.1], [jitter(4120), 0.1, 0.08]];
}

/** the answer of the yard: a few damped echoes between the walls */
function room(dry: Out, wet: number): Out {
  if (wet < 0.02) return dry;
  const out = new Float32Array(dry.length + Math.ceil(0.9 * RATE));
  out.set(dry);
  const sum = new Float32Array(out.length);
  for (const [d, g] of [[0.0297, 0.74], [0.0371, 0.72], [0.0411, 0.7], [0.0533, 0.67]] as const) {
    const n = Math.floor(d * RATE);
    const line = new Float32Array(n);
    let low = 0;
    for (let i = 0; i < out.length; i++) {
      const y = line[i % n]!;
      // the walls swallow the high notes
      low += (y - low) * 0.34;
      line[i % n] = (dry[i] ?? 0) + low * g;
      sum[i]! += y * 0.25;
    }
  }
  for (const d of [0.005, 0.0017]) {
    const n = Math.floor(d * RATE);
    const line = new Float32Array(n);
    for (let i = 0; i < sum.length; i++) {
      const y = line[i % n]!;
      const x = sum[i]! + y * 0.7;
      line[i % n] = x;
      sum[i] = y - x * 0.7;
    }
  }
  for (let i = 0; i < out.length; i++) out[i]! += sum[i]! * wet * 2.2;
  return out;
}

/** loudest sample at `peak`, soft ends */
function level(out: Out, peak: number): Out {
  let max = 1e-6;
  for (const x of out) max = Math.max(max, Math.abs(x));
  const fade = Math.min(out.length, 400);
  for (let i = 0; i < out.length; i++) out[i]! *= (peak / max) * Math.min(1, (out.length - i) / fade);
  return out;
}

function blow(out: Out, at: number, body: Body, force: number, s: Style) {
  ring(out, at, modesOf(body, s.size), force, s.bright);
  // the crack of the contact itself
  const start = Math.floor(at * RATE);
  const snap = Math.floor((body === 'holz' ? 0.003 : 0.0055) * RATE);
  let a = 0;
  let b = 0;
  const soft = Math.min(0.75, (0.22 + 0.5 * force) * s.bright);
  for (let i = 0; i < snap * 4 && start + i < out.length; i++) {
    a += (noise() - a) * soft;
    b += (a - b) * 0.09;
    out[start + i]! += (a - b) * force * Math.min(1, i / 10) * Math.exp(-i / snap) * (body === 'holz' ? 1 : 2.2);
  }
  // the two faces do not meet all at once
  ring(out, at + between(0.004, 0.011), modesOf(body, s.size), force * 0.45, s.bright);
}

/** one body meets another; force 0..1 */
export function strike(a: Body, b: Body, force: number, s: Style): Out {
  const out = secs(a === 'gold' || b === 'gold' ? 1.1 : 0.55);
  blow(out, 0.002, a, force, s);
  if (b !== a) blow(out, 0.003, b, force * 0.7, s);
  // it rocks once or twice before it lies
  let t = between(0.045, 0.07);
  for (let k = 0.3; k > 0.06; k *= 0.42) {
    blow(out, t, a, force * k, s);
    t += between(0.028, 0.05);
  }
  const crumbs = Math.round((a === 'holz' && b === 'holz' ? 5 : 22) * s.grit * (0.4 + force));
  for (let i = 0; i < crumbs; i++) {
    const at = 0.008 + Math.random() ** 2 * 0.22;
    crumb(out, at, between(1400, 4200) * s.bright, 0.16 * force * (1 - at * 3.4));
  }
  return level(room(out, s.room), 0.9);
}

/** grinding, made to go round: thousands of small slips, each ringing the pieces a little */
export function grind(body: Body, s: Style): Out {
  const wood = body === 'holz';
  const len = Math.floor(3.4 * RATE);
  const lap = Math.floor(0.4 * RATE);
  const push = new Float32Array(len + lap);
  // how rough the spot is that slides past just now
  let rough = 0.6;
  let aim = 0.6;
  let next = 0;
  let creak = 0;
  let pitch = 70;
  let low = 0;
  for (let i = 0; i < push.length; i++) {
    if (i % 2600 === 0) {
      aim = between(0.25, 1) ** 1.4;
      pitch = between(52, 96);
    }
    rough += (aim - rough) * 0.0006;
    low += (noise() - low) * 0.12;
    push[i]! += low * 0.09 * rough;
    if (wood) {
      // wood sticks and lets go in a wavering rhythm
      creak += (pitch * between(0.8, 1.2)) / RATE;
      if (creak >= 1) {
        creak -= 1;
        const kick = rough * between(0.4, 1);
        for (let k = 0; k < 14; k++) if (i + k < push.length) push[i + k]! += kick * Math.sin((Math.PI * k) / 14) * 0.5;
      }
    }
    if (i >= next) {
      const kick = rough * between(0.2, 1) ** 3 * (wood ? 0.5 : 1);
      const w = Math.floor(between(3, 11));
      const sign = Math.random() < 0.5 ? -1 : 1;
      for (let k = 0; k < w && i + k < push.length; k++) push[i + k]! += sign * kick * Math.sin((Math.PI * k) / w);
      next = i - (Math.log(1 - Math.random()) * RATE) / (wood ? 160 : 420);
    }
  }
  const bank = wood
    ? ([[210, 20, 0.2], [430, 50, 0.6], [760, 80, 0.75], [1240, 130, 0.8], [2100, 260, 0.7], [3300, 500, 0.35]] as const)
    : ([[100, 50, 0.1], [185, 60, 0.22], [330, 90, 0.42], [560, 140, 0.55], [930, 240, 0.62], [1650, 420, 0.6], [2700, 700, 0.5], [4300, 1100, 0.3]] as const);
  const sum = new Float32Array(push.length);
  for (const [f0, band, gain] of bank) {
    const f = f0 / s.size;
    const r = Math.exp((-Math.PI * band) / RATE);
    const c = 2 * r * Math.cos((2 * Math.PI * f) / RATE);
    const g = (1 - r) * gain * 9 * (f > 1200 ? s.bright * (0.5 + s.grit * 0.5) : 1);
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < push.length; i++) {
      const y = (push[i]! - (push[i - 2] ?? 0)) * g + c * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
      sum[i]! += y;
    }
  }
  // the tail is laid over the beginning, so the seam is not heard
  const out = sum.slice(0, len);
  for (let i = 0; i < lap; i++) {
    const k = i / lap;
    out[i] = sum[i]! * Math.sqrt(k) + sum[len + i]! * Math.sqrt(1 - k);
  }
  let power = 0;
  for (const x of out) power += x * x;
  const g = 0.16 / Math.sqrt(power / len + 1e-9);
  for (let i = 0; i < len; i++) out[i] = Math.tanh(out[i]! * g);
  return out;
}

/** the piece comes free: the last bit of friction, and what lay on it sinks a hair */
export function free(body: Body, s: Style): Out {
  const out = secs(0.5);
  const g = grind(body, s);
  const from = Math.floor(Math.random() * (g.length - 6000));
  for (let i = 0; i < 5200; i++) out[i]! += g[from + i]! * 1.5 * Math.min(1, i / 300) * (1 - i / 5200) ** 1.5;
  blow(out, 0.085, body, 0.4, s);
  blow(out, 0.15, 'stein', 0.24, s);
  for (let i = 0; i < 12 * s.grit; i++) crumb(out, 0.12 + Math.random() * 0.25, between(1300, 3600), 0.05);
  return level(room(out, s.room), 0.8);
}

/** a whole ruin coming down, without the single blows: those are heard as they happen */
export function collapse(s: Style): Out {
  const out = secs(3.4);
  let deep = 0;
  let deeper = 0;
  let dust = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const e = Math.min(1, t / 0.12) * Math.exp(-t / 0.85);
    deep += (noise() - deep) * 0.022;
    deeper += (deep - deeper) * 0.05;
    dust += (noise() - dust) * 0.16;
    out[i] = deeper * 4.2 * e + dust * 0.1 * s.grit * Math.min(1, t / 0.5) * Math.exp(-t / 1.1);
  }
  for (let k = 0; k < 46; k++) {
    const t = Math.min(2.6, -Math.log(1 - Math.random()) * 0.62);
    blow(out, t, Math.random() < 0.35 ? 'holz' : 'stein', between(0.25, 1) * Math.exp(-t / 1.5) * 0.8, { ...s, size: s.size * between(0.8, 1.5) });
  }
  // pebbles run out last
  for (let k = 0; k < 90 * s.grit; k++) crumb(out, between(0.4, 3.1), between(900, 3800), between(0.02, 0.1));
  for (let k = 0; k < 9; k++) ring(out, between(1.5, 2.9), modesOf('stein', s.size * 0.4), between(0.05, 0.13), 1);
  return level(room(out, s.room + 0.08), 0.95);
}

/** a throat: rough pulses, half of them weaker, through four moving formants */
function throat(length: number, pitch: (t: number) => number, loud: (t: number) => number, open: (t: number) => number, breath: number): Out {
  const out = secs(length);
  const push = secs(length);
  let phase = 0;
  let beat = 0;
  let wobble = 1;
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    phase += (pitch(t) * wobble) / RATE;
    if (phase >= 1) {
      phase -= 1;
      beat++;
      wobble = between(0.88, 1.12);
    }
    // the folds slam shut: a slow rise and a quick fall
    const fold = phase < 0.62 ? phase / 0.62 : 1 - (phase - 0.62) / 0.38;
    low += (noise() - low) * 0.3;
    push[i] = ((fold - 0.5 + (phase > 0.62 && phase < 0.7 ? 0.7 : 0)) * (beat % 2 ? 0.6 : 1) + low * breath * (0.3 + fold)) * loud(t);
  }
  for (const [closed, wide, band, gain] of [[230, 420, 90, 0.75], [560, 980, 130, 1], [1150, 1900, 260, 0.9], [2300, 3000, 500, 0.6]] as const) {
    let y1 = 0;
    let y2 = 0;
    const r = Math.exp((-Math.PI * band) / RATE);
    for (let i = 0; i < out.length; i++) {
      const f = closed + (wide - closed) * open(i / out.length);
      const y = (push[i]! - (push[i - 2] ?? 0)) * (1 - r) * gain * 12 + 2 * r * Math.cos((2 * Math.PI * f) / RATE) * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
      out[i]! += y;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]! * 1.7);
  return out;
}
const hump = (t: number, up: number, down: number) => Math.min(1, t / up) * Math.min(1, (1 - t) / down);

/** it stirs in its sleep */
export const growl = (s: Style): Out => level(room(throat(1.25, (t) => 54 + 18 * Math.sin(Math.PI * t), (t) => hump(t, 0.25, 0.5), (t) => 0.15 * Math.sin(Math.PI * t), 0.5), s.room + 0.05), 0.75);
/** it is awake */
export const roar = (s: Style): Out => level(room(throat(2.6, (t) => 50 + 62 * Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 0.8, (t) => hump(t, 0.09, 0.55), (t) => 0.7 * Math.sin(Math.PI * Math.min(1, t * 1.3)) ** 0.7, 1.1), s.room + 0.14), 0.95);

/** its eyes are open: two dull beats and a low drone that hardly moves */
export function stare(s: Style): Out {
  const out = secs(2.1);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    out[i] = (0.45 * Math.sin(2 * Math.PI * 58 * t) + 0.45 * Math.sin(2 * Math.PI * 61.5 * t) + 0.9 * Math.sin(2 * Math.PI * 116.7 * t) + 0.7 * Math.sin(2 * Math.PI * 175 * t) + 0.3 * Math.sin(2 * Math.PI * 293 * t)) * 0.09 * Math.min(1, t / 0.15) * Math.min(1, (2.1 - t) / 0.7);
  }
  for (const [at, f] of [[0, 1], [0.2, 0.7], [1, 0.8], [1.2, 0.55]] as const) ring(out, at, [[64, 0.08, 0.8], [110, 0.06, 0.8], [190, 0.035, 0.6], [320, 0.02, 0.35]], f * 0.8, 1);
  return level(room(out, s.room), 0.8);
}

/** coins dropping onto coins */
export function coins(count: number, s: Style): Out {
  const out = secs(0.7 + count * 0.05);
  for (let k = 0; k < count; k++) {
    const at = k * between(0.03, 0.06);
    const f = between(2300, 3300);
    // a struck disc: its overtones are not in tune
    const disc: [number, number, number][] = [[f, 0.09, 0.5], [f * 1.73, 0.07, 0.42], [f * 2.32, 0.045, 0.3], [f * 0.53, 0.03, 0.25]];
    ring(out, at, disc, 0.9, 1.6);
    ring(out, at + between(0.03, 0.06), disc, 0.4, 1.4);
    crumb(out, at, 5200, 0.1);
  }
  return level(room(out, s.room * 0.8), 0.6);
}

/** the haul goes into the chest: coins and the lid */
export function chest(count: number, s: Style): Out {
  const pour = coins(Math.min(14, 3 + count), s);
  const out = new Float32Array(pour.length + Math.floor(0.5 * RATE));
  out.set(pour);
  const at = pour.length / RATE - 0.55;
  blow(out, at, 'holz', 0.85, { ...s, size: 1.5 });
  ring(out, at + 0.012, [[880, 0.05, 0.2], [1490, 0.04, 0.16], [2350, 0.03, 0.1]], 0.7, 1.2);
  return level(room(out, s.room), 0.85);
}

const bell = (f: number): [number, number, number][] => [[f * 0.5, 0.5, 0.3], [f, 0.7, 0.6], [f * 1.19, 0.4, 0.22], [f * 1.5, 0.3, 0.16], [f * 2, 0.32, 0.3], [f * 2.74, 0.15, 0.14], [f * 4.1, 0.07, 0.08]];

/** something was hidden in the piece */
export function find(what: 'juwel' | 'krone' | 'ei' | 'fluch', s: Style): Out {
  const out = secs(1.9);
  if (what === 'juwel') [1047, 1568, 2093].forEach((f, i) => ring(out, i * 0.09, [[f, 0.3, 0.5], [f * 2.76, 0.12, 0.2], [f * 5.4, 0.05, 0.1]], 0.7, 1.6));
  if (what === 'krone') [523, 659, 784, 1047].forEach((f, i) => ring(out, i * 0.11, bell(f), 0.75, 1.3));
  if (what === 'ei') {
    for (const [at, f] of [[0, 0.6], [0.24, 0.8]] as const) ring(out, at, [[176, 0.07, 1], [340, 0.05, 0.5], [610, 0.03, 0.3]], f, 1);
    [294, 440, 587].forEach((f, i) => ring(out, 0.42 + i * 0.05, bell(f), 0.6, 1));
  }
  if (what === 'fluch') {
    [[311, 0], [294, 0.05], [208, 0.34], [196, 0.38]].forEach(([f, at]) => ring(out, at!, bell(f!), 0.8, 0.8));
    const sigh = throat(1.4, (t) => 88 - 34 * t, (t) => hump(t, 0.2, 0.6) * 0.5, (t) => 0.5 - 0.4 * t, 1.4);
    for (let i = 0; i < sigh.length; i++) out[i + 3000]! += sigh[i]! * 0.35;
  }
  return level(room(out, s.room + 0.1), 0.6);
}

/** you are up: a small bell in the yard, struck twice */
export function call(s: Style): Out {
  const out = secs(1.8);
  ring(out, 0, bell(587), 0.6, 1);
  ring(out, 0.2, bell(880), 0.62, 1);
  return level(room(out, s.room + 0.06), 0.45);
}

/** horns for the winners */
export function horns(s: Style): Out {
  const out = secs(2.9);
  for (const [f, at, len] of [[196, 0, 0.3], [294, 0.3, 0.16], [294, 0.47, 0.16], [392, 0.65, 1.7], [294, 0.65, 1.7], [494, 0.95, 1.4]] as const) {
    for (const voice of [0.997, 1.003]) {
      const phase = Math.random();
      for (let i = 0; i < len * RATE; i++) {
        const t = i / RATE;
        const e = Math.min(1, t / 0.045) * Math.min(1, (len - t) / 0.12);
        // brass opens as it is blown harder
        const shine = 0.35 + 0.5 * Math.min(1, t / 0.12);
        const p = (f * voice * (1 + 0.004 * Math.sin(t * 33) * Math.min(1, t)) * t + phase) * 2 * Math.PI;
        let y = 0;
        for (let h = 1; h <= 8; h++) y += (Math.sin(p * h) * shine ** (h - 1)) / Math.sqrt(h);
        out[Math.floor(at * RATE) + i]! += y * e * 0.1;
      }
    }
  }
  return level(room(out, s.room + 0.16), 0.55);
}
