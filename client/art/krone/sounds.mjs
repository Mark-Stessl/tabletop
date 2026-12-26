// node client/art/krone/sounds.mjs   Builds the fight and dice sounds from nothing but arithmetic (needs ffmpeg).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100,
  TAU = Math.PI * 2;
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
// a struck body: every partial rings and dies on its own, high ones first
function ring(out, at, base, partials, { decay, gain, damp = 1, split = 0, soft = 0.0004 }) {
  const from = Math.floor(at * SR);
  partials.forEach(([ratio, level], j) => {
    for (const side of split ? [-1, 1] : [0]) {
      const f = vary(base * ratio, 0.006) * (1 + side * split * (0.6 + 0.8 * rnd()));
      if (f > 15000) continue;
      const life = decay / (1 + damp * (ratio - 1)),
        phase = rnd() * TAU,
        a = (gain * level * (split ? 0.6 : 1)) / (1 + j * 0.05);
      for (let i = 0, n = Math.min(out.length - from, life * 7 * SR); i < n; i++) {
        const t = i / SR;
        out[from + i] += a * Math.sin(phase + TAU * f * t) * Math.exp(-t / life) * (1 - Math.exp(-t / soft));
      }
    }
  });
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

const PLATE = [[1, 1], [1.47, 0.8], [2.09, 0.75], [2.56, 0.6], [3.4, 0.5], [4.2, 0.4], [5.7, 0.3], [7.3, 0.2]],
  WOOD = [[1, 1], [1.9, 0.55], [2.7, 0.4], [4.3, 0.2]];
// struck steel is not a bell: dozens of unrelated partials crowd above the few that carry
const steel = (n, low, high) =>
  Array.from({ length: n }, (_, i) => {
    const f = low * (high / low) ** ((i + 0.8 * rnd()) / n);
    return [f, (0.25 + 0.75 * rnd() ** 2) * (f < 1500 ? 0.4 : f > 8000 ? 0.55 : 1)];
  });
// every partial with its own life, longest around the middle of the blade's range
function clang(out, at, modes, { life, gain, pitch = 1 }) {
  for (const [f, level] of modes)
    ring(out, at, f * pitch, [[1, level]], { decay: life * (0.35 + 0.9 * rnd()) * Math.exp(-(((Math.log2(f / 2600)) / 1.9) ** 2)), gain, split: 0.0015 + 0.002 * rnd(), soft: 0.0002 });
}
const bell = (u, at, w) => Math.exp(-(((u - at) / w) ** 2));

const make = {
  // air torn by a blade: quiet, rushing up, brightest just before the blow lands
  swipe(k) {
    const o = blank(0.52),
      top = [1500, 1750, 1350][k];
    air(o, 0, 0.42, { freq: (u) => 260 + top * bell(u, 0.5, 0.2), q: 1.5, gain: (u) => 1.2 * bell(u, 0.48, 0.17) });
    air(o, 0.04, 0.34, { freq: (u) => 900 + top * 2.4 * bell(u, 0.5, 0.16), q: 2.6, gain: (u) => 0.6 * bell(u, 0.5, 0.12) });
    air(o, 0, 0.42, { freq: () => 170, q: 0.8, low: true, gain: (u) => 0.9 * bell(u, 0.5, 0.18) });
    return room(o, 0.35, 0.25);
  },
  // two blades meet: a hard crack, both edges ringing against each other, then they grate apart
  parry(k) {
    const o = blank(1.15),
      one = steel(34, 620, 11500),
      two = steel(26, 900, 13000),
      again = [0.047, 0.036, 0.061][k];
    tick(o, 0, 3.2, 0.0012, 6800);
    air(o, 0, 0.09, { freq: (u) => 5200 - 1800 * u, q: 0.6, gain: (u) => 2.4 * Math.exp(-u * 6) });
    clang(o, 0, one, { life: 0.2, gain: 0.26 });
    clang(o, 0.0014, two, { life: 0.11, gain: 0.24 });
    thud(o, 0, 260, 120, 0.024, 0.7);
    // the edges chatter as they slide: many tiny catches, thinning out
    for (let i = 0, at = 0.02; i < 34 && at < 0.26; i++) {
      const g = 0.5 * (1 - at / 0.27) ** 1.5;
      tick(o, at, g * (0.5 + rnd()), 0.0008, 4200 + 4200 * rnd());
      at += 0.003 + 0.007 * rnd();
    }
    air(o, 0.014, 0.24, { freq: (u) => 3800 + 3000 * u, q: 2.2, gain: (u) => 0.75 * (1 - u) ** 1.4 });
    tick(o, again, 1.5, 0.001, 6200);
    clang(o, again, two, { life: 0.07, gain: 0.1, pitch: 1.01 });
    return room(o, 0.55, 0.5, 0.45);
  },
  // steel bites into mail and plate: short, dull, with loose rings settling
  iron(k) {
    const o = blank(0.75);
    tick(o, 0, 2.6, 0.0016, 5200);
    air(o, 0, 0.14, { freq: (u) => 3400 - 2300 * u, q: 0.6, gain: (u) => 2.2 * Math.exp(-u * 6) });
    clang(o, 0, steel(26, 480, 8500), { life: 0.055, gain: 0.24, pitch: [1, 1.09, 0.93][k] });
    ring(o, 0.001, [402, 366, 431][k], PLATE, { decay: 0.045, damp: 0.3, gain: 0.24 });
    thud(o, 0.002, 210, 74, 0.05, 1.0);
    for (let i = 0; i < 30; i++) {
      const at = 0.02 + 0.24 * rnd() ** 1.6;
      ring(o, at, 2900 + 5200 * rnd(), [[1, 1], [1.52, 0.6]], { decay: 0.006 + 0.012 * rnd(), gain: 0.085 * (1 - at * 3), soft: 0.0001 });
    }
    return room(o, 0.45, 0.35);
  },
  // a heavy weapon stopped by a shield: boards boom, the boss rings
  buckler(k) {
    const o = blank(0.95);
    tick(o, 0, 1.7, 0.002, 3200);
    ring(o, 0, [168, 150][k], WOOD, { decay: 0.075, damp: 0.5, gain: 0.8 });
    clang(o, 0.001, steel(20, 420, 5200), { life: 0.09, gain: 0.16 });
    air(o, 0, 0.12, { freq: (u) => 2300 - 1700 * u, q: 0.6, gain: (u) => 2 * Math.exp(-u * 6) });
    thud(o, 0, 170, 62, 0.06, 0.95);
    ring(o, 0.07, 640, WOOD, { decay: 0.018, gain: 0.13 });
    return room(o, 0.45, 0.4);
  },
  // axe or hammer goes through: a deep blow with a crunch in it
  chop(k) {
    const o = blank(0.9);
    tick(o, 0, 1.9, 0.002, 3900);
    air(o, 0, 0.15, { freq: (u) => 2700 - 2100 * u, q: 0.6, gain: (u) => 2.3 * Math.exp(-u * 6) });
    thud(o, 0, 190, 52, 0.07, 1.1);
    clang(o, 0.001, steel(22, 300, 5600), { life: 0.05, gain: 0.2, pitch: [1, 0.92][k] });
    for (let i = 0; i < 26; i++) {
      const at = 0.004 + 0.1 * rnd() ** 1.4;
      air(o, at, 0.012, { freq: () => 900 + 2600 * rnd(), q: 1.4, gain: (u) => 0.9 * (1 - at * 7) * Math.exp(-u * 4) });
    }
    air(o, 0.05, 0.2, { freq: (u) => 700 - 400 * u, q: 0.8, gain: (u) => 0.3 * Math.exp(-u * 4) });
    return room(o, 0.4, 0.35);
  },
  // bow: the string slaps, the arrow hisses away
  bow() {
    const o = blank(0.42);
    tick(o, 0, 1.3, 0.0018, 2600);
    ring(o, 0, 148, [[1, 1], [2.01, 0.7], [3.03, 0.5], [4.06, 0.3], [5.1, 0.2]], { decay: 0.06, damp: 0.25, gain: 0.5 });
    thud(o, 0, 260, 120, 0.02, 0.5);
    air(o, 0.008, 0.24, { freq: (u) => 3600 - 1700 * u, q: 2.4, gain: (u) => 0.55 * Math.min(1, u * 9) * (1 - u) ** 1.6 });
    return room(o, 0.3, 0.25);
  },
  // the arrow stops in wood or leather and its shaft shivers
  arrow() {
    const o = blank(0.5);
    tick(o, 0, 1.7, 0.0014, 3700);
    thud(o, 0, 330, 105, 0.035, 1.1);
    ring(o, 0.001, 420, WOOD, { decay: 0.03, damp: 0.5, gain: 0.5 });
    for (let i = 0; i < 9; i++) ring(o, 0.014 + i * 0.0165, 232, [[1, 1], [2.1, 0.4]], { decay: 0.012, gain: 0.2 * 0.74 ** i });
    return room(o, 0.35, 0.28);
  },
  // dragon breath: a low roar with crackling fire on top
  fire() {
    const o = blank(1.05),
      loud = (u) => Math.min(1, u * 7) * (1 - u) ** 1.3;
    air(o, 0, 0.95, { freq: (u) => 210 + 240 * bell(u, 0.25, 0.2), q: 0.8, low: true, gain: (u) => 2.1 * loud(u) * (0.75 + 0.25 * Math.sin(u * 47 + 3 * Math.sin(u * 19))) });
    air(o, 0, 0.95, { freq: (u) => 800 + 900 * bell(u, 0.2, 0.2), q: 0.9, gain: (u) => 0.75 * loud(u) });
    for (let i = 0; i < 46; i++) {
      const at = 0.03 + 0.8 * rnd();
      tick(o, at, 0.75 * rnd() * loud(at), 0.0008 + 0.002 * rnd(), 1800 + 4200 * rnd());
    }
    return room(o, 0.35, 0.4);
  },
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
const LOUD = { swipe: 0.5, parry: 0.82, iron: 0.85, buckler: 0.88, chop: 0.92, bow: 0.6, arrow: 0.8, fire: 0.6, die: 0.62 };
const TAKES = { swipe: 3, parry: 3, iron: 3, buckler: 2, chop: 2, bow: 1, arrow: 1, fire: 1, die: 6 };

const work = mkdtempSync(join(tmpdir(), 'krone-')),
  target = fileURLToPath(new URL('../../public/krone/sound/', import.meta.url));
for (const [name, takes] of Object.entries(TAKES))
  for (let k = 0; k < takes; k++) {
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
      x[i] = Math.tanh((x[i] / peak) * 1.9) * Math.min(1, (x.length - 1 - i) / fade);
      top = Math.max(top, Math.abs(x[i]));
    }
    for (let i = 0; i < x.length; i++) data.writeInt16LE(Math.round((x[i] / top) * LOUD[name] * 32767), i * 2);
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
    const wav = join(work, name + k + '.wav');
    writeFileSync(wav, Buffer.concat([headBytes, data]));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-b:a', '128k', join(target, name + k + '.mp3')]);
  }
rmSync(work, { recursive: true });
