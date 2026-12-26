// Shouts and roars after real throats. Of a recording only this was measured: how loud 32 bands are every 3 ms
// (shouts.json, one character each, 2.2 dB a step). Here many small beats of the folds and some air are shaped until
// the same bands are as loud at the same moment, so mouth, strain and roughness move like those of a living being.
import { readFileSync } from 'node:fs';
import { SR } from './voice.mjs';

const BANDS = 32,
  HOP = SR * 0.003,
  EDGE = Array.from({ length: BANDS + 1 }, (_, i) => 70 * 200 ** (i / BANDS)),
  MODELS = JSON.parse(readFileSync(new URL('./shouts.json', import.meta.url), 'utf8'));

function band(x, b) {
  const lo = EDGE[b],
    hi = EDGE[b + 1],
    f = Math.sqrt(lo * hi),
    w = (2 * Math.PI * f) / SR,
    al = (Math.sin(w) * (hi - lo)) / f / 2;
  let y = x;
  for (let pass = 0; pass < 2; pass++) {
    const o = new Float64Array(y.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) {
      const v = (al * y[i] - al * x2 + 2 * Math.cos(w) * y1 - (1 - al) * y2) / (1 + al);
      x2 = x1;
      x1 = y[i];
      y2 = y1;
      y1 = v;
      o[i] = v;
    }
    y = o;
  }
  return y;
}
function power(y, n) {
  return Array.from({ length: n }, (_, k) => {
    let e = 0;
    const a = Math.round(k * HOP),
      z = Math.min(y.length, Math.round(a + HOP));
    for (let i = a; i < z; i++) e += y[i] * y[i];
    return e / Math.max(1, z - a);
  });
}
const soften = (row, wide) =>
  row.map((_, k) => {
    let sum = 0, n = 0;
    for (let j = Math.max(0, k - wide); j <= Math.min(row.length - 1, k + wide); j++) (sum += row[j]), n++;
    return sum / n;
  });

/* stretch: slower or faster · size: above 1 is a bigger body · throats: [moment 0..1, Hz] for every voice
   uneven: how irregularly the folds beat · air: breath in the upper bands · fine: keep the roughness of the model */
export function shout(name, rnd, { stretch = 1, size = 1, throats, uneven = 0.02, air = 0.5, fine = false }) {
  const m = MODELS[name],
    n = Math.floor(m.rows[0].length * stretch),
    length = Math.floor(n * HOP),
    read = (b, k) => {
      const c = m.rows[Math.max(0, Math.min(BANDS - 1, b))][Math.min(m.rows[0].length - 1, k)];
      return c === '0' ? 1e-9 : 10 ** ((parseInt(c, 36) * 2.2 - 80) / 10);
    },
    // a bigger body moves every resonance down
    move = Math.log(size) / Math.log(200 ** (1 / BANDS)),
    goal = Array.from({ length: BANDS }, (_, b) => {
      const at = b + move,
        low = Math.floor(at),
        u = at - low,
        row = Array.from({ length: n }, (_, k) => {
          const t = Math.floor(k / stretch);
          return read(low, t) ** (1 - u) * read(low + 1, t) ** u;
        }),
        hz = EDGE[b + 1] - EDGE[b];
      // narrow bands tremble by chance when measured this finely; only wide ones really show the roughness
      return soften(row, EDGE[b] < 420 ? 20 : hz < 160 ? 7 : fine ? 0 : 2);
    });
  // between two low overtones of a single voice there is nothing to make louder, so its deep bands are judged together
  const nearby = (b) => (throats.length < 4 && EDGE[b] < 650 ? [-2, -1, 0, 1, 2] : [0]).map((d) => b + d).filter((k) => k >= 0),
    together = (rows, b) => rows[b].map((_, k) => nearby(b).reduce((sum, j) => sum + (rows[j][k] || 0), 0));
  const folds = new Float64Array(length);
  for (const line of throats) {
    const gain = 0.7 + 0.6 * rnd();
    let phase = rnd(), wander = 0, beat = 0;
    for (let i = 0; i < length; i++) {
      const u = i / length;
      let k = 0;
      while (k < line.length - 2 && u > line[k + 1][0]) k++;
      const [a, x] = line[k],
        [b, y] = line[k + 1],
        v = Math.max(0, Math.min(1, (u - a) / (b - a)));
      phase += ((x + (y - x) * v * v * (3 - 2 * v)) * (1 + wander)) / SR;
      if (phase < 1) continue;
      phase -= 1;
      beat++;
      wander = wander * 0.93 + (rnd() - 0.5) * uneven;
      const late = phase, force = gain * (1 - uneven * 4 * rnd()) * (beat % 2 ? 1 - Math.min(0.5, uneven * 6) : 1);
      folds[i] += force * (1 - late);
      if (i + 1 < length) folds[i + 1] += force * late;
    }
  }
  const hiss = Float64Array.from({ length }, () => rnd() * 2 - 1),
    level = (y) => Math.sqrt(y.reduce((e, v) => e + v * v, 0) / length) || 1,
    raw = goal.map((_, b) => [band(folds, b), band(hiss, b)]),
    parts = goal.map((_, b) => {
      const f = Math.sqrt(EDGE[b] * EDGE[b + 1]),
        share = f < 250 ? 0.08 : f < 900 ? air * 0.5 : f < 2600 ? air : Math.min(1, air + 0.3),
        [p, q] = raw[b],
        mean = (n) => Math.sqrt(nearby(b).reduce((sum, j) => sum + level(raw[j][n]) ** 2, 0) / nearby(b).length),
        gp = Math.sqrt(1 - share) / mean(0),
        gq = Math.sqrt(share) / mean(1);
      return p.map((v, i) => v * gp + q[i] * gq);
    }),
    // the deep tones stay as even as the folds sing them: evened out from moment to moment they would bubble
    calm = (b) => (EDGE[b] < 420 ? 24 : fine ? 3 : 6),
    start = parts.map((y) => power(y, n)),
    gain = parts.map((_, b) => {
      const own = soften(together(start, b), calm(b)),
        want = together(goal, b);
      return own.map((v, k) => want[k] / (v + 1e-7));
    });
  let out;
  for (let round = 0; round < 4; round++) {
    out = new Float64Array(length);
    parts.forEach((y, b) => {
      const g = gain[b].map((v) => Math.sqrt(Math.min(v, 1e3)));
      for (let i = 0; i < length; i++) {
        const at = Math.max(0, i / HOP - 0.5),
          k = Math.min(n - 1, Math.floor(at)),
          u = at - k;
        out[i] += y[i] * (g[k] * (1 - u) + (g[k + 1] ?? g[k]) * u);
      }
    });
    if (round === 3) break;
    const heard = parts.map((_, b) => power(band(out, b), n));
    parts.forEach((_, b) => {
      const now = soften(together(heard, b), calm(b) + 3),
        want = soften(together(goal, b), calm(b) + 3);
      gain[b] = gain[b].map((v, k) => v * Math.max(0.2, Math.min(5, want[k] / (now[k] + 1e-9))));
    });
  }
  const g = 0.22 / level(out);
  return out.map((v, i) => v * g * Math.min(1, i / 250, (length - i) / 6000));
}
