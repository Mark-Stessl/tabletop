// Rebuilds a sound from what was measured on a recording: 26 bands of noise through time (rows, one character per
// 3 ms, 2.2 dB a step) and the tones that stood out of them (start, then "frequency,level" every 18 ms).
export const SR = 44100;
const BANDS = 26,
  STEP = 0.003,
  edges = Array.from({ length: BANDS + 1 }, (_, i) => 70 * (15500 / 70) ** (i / BANDS));

export function band(x, b, shift = 1) {
  const lo = edges[b] * shift,
    hi = Math.min(edges[b + 1] * shift, SR * 0.46),
    f = Math.min(Math.sqrt(lo * hi), SR * 0.45),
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
// loudness of every band through time, measured the same way as on the recordings
export function levels(x) {
  const hop = Math.round(SR * STEP),
    n = Math.floor(x.length / hop);
  return Array.from({ length: BANDS }, (_, b) => {
    const y = band(x, b),
      wide = Math.max(hop, Math.round((SR * 0.6) / (edges[b + 1] - edges[b])));
    return Array.from({ length: n }, (_, k) => {
      const from = Math.max(0, Math.round(k * hop + hop / 2 - wide / 2)),
        to = Math.min(y.length, from + wide);
      let e = 0;
      for (let i = from; i < to; i++) e += y[i] * y[i];
      return e / (to - from);
    });
  });
}
const power = (c) => (c === undefined || c === '0' ? 0 : 10 ** ((parseInt(c, 36) * 2.2 - 80) / 10));

export function rebuild(m, rnd) {
  const length = Math.ceil((m.len + 0.02) * SR),
    hop = SR * STEP,
    tones = new Float64Array(length);
  for (const [start, line] of m.tones) {
    const p = line.split(' ').map((v) => v.split(',').map(Number));
    // Tones that come and go within a fifth of a second sound like bubbles. The noise bands carry that part instead;
    // only metal keeps its short high tones, held at one pitch and dying away like a struck bar.
    if (p.length < 12) {
      if (p[0][0] < 1500 || p.length < 4) continue;
      const mean = p.reduce((sum, v) => sum + v[0], 0) / p.length,
        loud = Math.max(...p.map((v) => v[1]));
      for (let i = 0, life = p.length * 0.018 * SR * 0.5, at = Math.round(start * 0.006 * SR); i < life * 5 && at + i < length; i++)
        tones[at + i] += Math.min(1, i / 40) * 10 ** (loud / 20) * Math.exp(-i / life) * Math.sin((6.28318 * mean * i) / SR);
      continue;
    }
    let phase = rnd() * 6.283;
    const from = Math.round(start * 0.006 * SR),
      gap = 0.018 * SR;
    for (let i = 0; i < (p.length - 1) * gap && from + i < length; i++) {
      const k = Math.floor(i / gap),
        u = i / gap - k,
        [f0, a0] = p[k],
        [f1, a1] = p[k + 1];
      phase += (6.28318 * (f0 + (f1 - f0) * u)) / SR;
      const edge = Math.min(1, i / 60, ((p.length - 1) * gap - i) / 300);
      tones[from + i] += edge * 10 ** ((a0 + (a1 - a0) * u) / 20) * Math.sin(phase);
    }
  }
  const goal = m.rows.map((r, b) => {
      const raw = Array.from({ length: Math.floor(length / hop) }, (_, k) => power(r[k])),
        top = raw.indexOf(Math.max(...raw)),
        // the lower a band, the more its measured level trembles by chance
        wide = b < 6 ? 12 : b < 12 ? 7 : 0;
      return raw.map((v, k) => {
        if (!wide || k <= top) return v;
        let sum = 0, n = 0;
        for (let j = Math.max(top, k - wide); j <= Math.min(raw.length - 1, k + wide); j++) (sum += raw[j]), n++;
        return sum / n;
      });
    }),
    own = levels(tones),
    air = m.rows.map((_, b) => {
      const y = band(Float64Array.from({ length }, () => rnd() * 2 - 1), b);
      let e = 0;
      for (const v of y) e += v * v;
      const g = 1 / Math.sqrt(e / length);
      return y.map((v) => v * g);
    });
  const gain = goal.map((r, b) => r.map((v, k) => Math.max(v * 0.04, v - (own[b][k] || 0))));
  let out;
  // neighbouring bands leak into each other: listen to the result, correct it, twice
  for (let round = 0; round < 4; round++) {
    out = Float64Array.from(tones);
    air.forEach((y, b) => {
      const g = gain[b].map(Math.sqrt);
      for (let i = 0; i < length; i++) {
        const at = Math.max(0, i / hop - 0.5),
          k = Math.floor(at),
          u = at - k;
        out[i] += y[i] * ((g[k] || 0) * (1 - u) + (g[k + 1] || 0) * u);
      }
    });
    if (round === 3) break;
    const now = levels(out);
    gain.forEach((r, b) => r.forEach((v, k) => goal[b][k] && now[b][k] && (r[k] = v * Math.max(0.15, Math.min(4, goal[b][k] / now[b][k])) ** 0.8)));
  }
  return out;
}
// how far a rebuilt sound is from its model, in dB, wherever the model is louder than a whisper
export function distance(m, x) {
  const now = levels(x);
  let sum = 0, n = 0, top = 0;
  m.rows.forEach((r) => [...r].forEach((c) => (top = Math.max(top, power(c)))));
  m.rows.forEach((r, b) =>
    [...r].forEach((c, k) => {
      const v = power(c);
      if (v < top / 3000 || now[b][k] === undefined) return;
      sum += Math.abs(10 * Math.log10((now[b][k] + 1e-9) / v));
      n++;
    }),
  );
  return sum / n;
}
