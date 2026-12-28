// Living voices and bows, rebuilt from a fine measurement. shouts.json holds how loud each narrow band of a recording
// was from moment to moment (every 31 or 62 Hz, every 8 or 4 ms, in steps of 1.5 dB) and nothing about its waves.
// A wave that is this loud in all those places at once has to be searched for: start with any, look how it falls short,
// correct the loudness, keep the timing, and again (Griffin and Lim, 1984, with the momentum of Perraudin, 2013).
import { readFileSync } from 'node:fs';
import { SR } from './voice.mjs';

const RATE = 32000,
  MARKS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_',
  MODELS = JSON.parse(readFileSync(new URL('./shouts.json', import.meta.url), 'utf8'));

function transform(n) {
  const c = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n)),
    s = Float64Array.from({ length: n / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / n)),
    swap = Uint32Array.from({ length: n }, (_, i) => {
      let r = 0;
      for (let b = 1; b < n; b <<= 1) (r = (r << 1) | (i & 1)), (i >>= 1);
      return r;
    });
  return (re, im, sign) => {
    for (let i = 0; i < n; i++) {
      const j = swap[i];
      if (i < j) {
        let v = re[i];
        re[i] = re[j];
        re[j] = v;
        v = im[i];
        im[i] = im[j];
        im[j] = v;
      }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1,
        step = n / size;
      for (let i = 0; i < n; i += size)
        for (let k = 0, t = 0; k < half; k++, t += step) {
          const a = i + k,
            b = a + half,
            x = re[b] * c[t] + sign * im[b] * s[t],
            y = im[b] * c[t] - sign * re[b] * s[t];
          re[b] = re[a] - x;
          im[b] = im[a] - y;
          re[a] += x;
          im[a] += y;
        }
    }
  };
}

const known = {};
export const knows = (name) => name in MODELS;
/** `model`: a measurement kept somewhere else */
export function echo(name, rounds = 160, model = MODELS[name]) {
  let seed = 7;
  return (known[name] ??= find({ ...model, clean: CLEAN.includes(name) }, () => (seed = (seed * 48271) % 2147483647) / 2147483647, rounds));
}
// Behind a shout there is always the place it was recorded in. In these that hum is measured, too, and taken away, so
// that the voices do not bring a foreign room along that starts and stops with them.
const CLEAN = ['war', 'yell', 'heave', 'bellow', 'dieA', 'dieC', 'dieE', 'beastB'];
function find({ n, len, rows, clean }, rnd, rounds) {
  const hop = n / 4,
    hz = RATE / n,
    bins = n / 2 + 1,
    frames = rows.length,
    spin = transform(n),
    win = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)),
    want = rows.map((row) => {
      const out = new Float64Array(bins);
      // above 4 kHz one mark stands for a few neighbours, as it was measured
      for (let b = 1, i = 0; b * hz < 14000; i++) {
        const wide = b * hz < 4000 ? 1 : b * hz < 8000 ? Math.max(1, Math.round(62.5 / hz)) : Math.max(1, Math.round(125 / hz)),
          m = MARKS.indexOf(row[i]);
        for (let j = b; j < b + wide && j < bins; j++) out[j] = m > 0 ? 10 ** ((m * 1.5 - 94.5) / 20) : 0;
        b += wide;
      }
      return out;
    }),
    total = (frames + 4) * hop,
    re = Array.from({ length: frames }, () => new Float64Array(n)),
    im = Array.from({ length: frames }, () => new Float64Array(n)),
    lastRe = Array.from({ length: frames }, () => new Float64Array(bins)),
    lastIm = Array.from({ length: frames }, () => new Float64Array(bins));
  if (clean)
    for (let b = 0; b < bins; b++) {
      const hum = want.map((row) => row[b]).sort((x, y) => x - y)[Math.floor(frames * 0.12)] * 1.6;
      for (const row of want) row[b] = Math.max(0.03 * row[b], row[b] - hum);
    }
  want.forEach((row, f) => {
    for (let b = 0; b < bins; b++) {
      const a = rnd() * 2 * Math.PI;
      re[f][b] = row[b] * Math.cos(a);
      im[f][b] = row[b] * Math.sin(a);
    }
  });
  let wave;
  for (let round = 0; ; round++) {
    wave = new Float64Array(total);
    for (let f = 0; f < frames; f++) {
      const x = re[f],
        y = im[f];
      y[0] = y[n / 2] = 0;
      for (let b = 1; b < n / 2; b++) (x[n - b] = x[b]), (y[n - b] = -y[b]);
      spin(x, y, -1);
      for (let i = 0; i < n; i++) wave[f * hop + i] += (x[i] * win[i]) / n / 1.5;
    }
    if (round === rounds) break;
    const push = round ? 0.99 : 0;
    for (let f = 0; f < frames; f++) {
      const x = re[f],
        y = im[f];
      for (let i = 0; i < n; i++) (x[i] = wave[f * hop + i] * win[i]), (y[i] = 0);
      spin(x, y, 1);
      for (let b = 0; b < bins; b++) {
        const u = x[b] + push * (x[b] - lastRe[f][b]),
          v = y[b] + push * (y[b] - lastIm[f][b]),
          g = want[f][b] / (Math.hypot(u, v) || 1);
        lastRe[f][b] = x[b];
        lastIm[f][b] = y[b];
        x[b] = u * g;
        y[b] = v * g;
      }
    }
  }
  // to the rate of the game, the loudest moment at 1
  const from = 3 * hop,
    out = new Float32Array(Math.floor((len / RATE) * SR));
  let top = 0;
  for (let i = 0; i < out.length; i++) {
    const p = from + (i * RATE) / SR,
      k = Math.floor(p),
      u = p - k,
      [a, b, c, d] = [wave[k - 1] || 0, wave[k] || 0, wave[k + 1] || 0, wave[k + 2] || 0];
    out[i] = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
    top = Math.max(top, Math.abs(out[i]));
  }
  return out.map((v) => v / top);
}
