// A voice from nothing: the folds in the throat open and close once per wave, the mouth and the throat above them
// shape that into a vowel. A small throat gives an elf, a huge one a dragon. A growl is a second, slower beat under the
// tone; it stays regular, because folds that beat by chance sound like gargling and tire the ear.
import { SR } from './voice.mjs';

const TAU = Math.PI * 2,
  // the resonances of a grown man's mouth (Hz)
  VOWELS = {
    a: [760, 1180, 2500, 3400, 4500],
    o: [510, 860, 2400, 3300, 4400],
    u: [330, 780, 2250, 3200, 4300],
    e: [520, 1800, 2520, 3500, 4600],
    i: [300, 2200, 2950, 3650, 4700],
    r: [440, 1250, 1720, 3200, 4300],
  },
  WIDE = [95, 110, 160, 230, 320],
  along = (list, u) => {
    let k = 0;
    while (k < list.length - 2 && u > list[k + 1][0]) k++;
    const [a, x] = list[k],
      [b, y] = list[Math.min(k + 1, list.length - 1)],
      v = b > a ? Math.max(0, Math.min(1, (u - a) / (b - a))) : 0,
      s = v * v * (3 - 2 * v);
    return Array.isArray(x) ? x.map((w, i) => w + (y[i] - w) * s) : x + (y - x) * s;
  };

/* pitch, loud, say: [moment 0..1, value] · tract: 1 is a man, less is bigger · rough: how unevenly the folds beat
   breath: air next to the tone · push: how hard it is forced · sway: slow swing of the pitch */
export function throat(rnd, { length, pitch, loud, say, tract = 1, rough = 0, breath = 0.08, push = 1, sway = 0.012, beat = 5.2 }) {
  const n = Math.floor(length * SR),
    out = new Float64Array(n),
    mouth = say.map(([u, v]) => [u, VOWELS[v].map((f) => f * tract)]),
    a1 = [0, 0, 0, 0, 0], a2 = [0, 0, 0, 0, 0], b0 = [0, 0, 0, 0, 0], y1 = [0, 0, 0, 0, 0], y2 = [0, 0, 0, 0, 0],
    turn = rnd() * TAU;
  let phase = rnd(), wave = 0, strong = 1, late = 1, drift = 0, flow = 0, before = 0, hiss = 0, hz = 100, force = 0;
  for (let i = 0; i < n; i++) {
    if (i % 32 === 0) {
      const u = i / n;
      hz = along(pitch, u) * (1 + sway * Math.sin((TAU * beat * i) / SR + turn));
      force = along(loud, u);
      along(mouth, u).forEach((f, k) => {
        const r = Math.exp((-Math.PI * WIDE[k] * (1 + rough * 0.7) * Math.sqrt(tract)) / SR),
          w = (TAU * Math.min(f, 15000)) / SR;
        a1[k] = 2 * r * Math.cos(w);
        a2[k] = -r * r;
        b0[k] = 1 - a1[k] - a2[k];
      });
    }
    phase += (hz * late) / SR;
    if (phase >= 1) {
      phase -= 1;
      wave++;
      // every second beat is weaker in a growl; pitch and force only wander slowly
      strong = (wave % 2 ? 1 - 0.42 * rough : 1) * (1 - 0.06 * rnd());
      drift = drift * 0.93 + (rnd() - 0.5) * 0.007;
      late = 1 + drift;
    }
    const open = 0.42,
      shut = 0.14 / Math.sqrt(push);
    flow = phase < open ? 0.5 - 0.5 * Math.cos((Math.PI * phase) / open) : phase < open + shut ? Math.cos((Math.PI * (phase - open)) / (2 * shut)) : 0;
    hiss += 0.55 * (rnd() * 2 - 1 - hiss);
    let v = (flow - before) * strong * (SR / hz) * 0.05 + hiss * breath * (0.35 + flow * strong);
    before = flow;
    v *= force;
    for (let k = 0; k < 5; k++) {
      v = b0[k] * v + a1[k] * y1[k] + a2[k] * y2[k];
      y2[k] = y1[k];
      y1[k] = v;
    }
    out[i] = v;
  }
  // a shout carries because it is bright: lift what lies above 1.3 kHz, then round off the hiss above 5
  for (let pass = 0; pass < 2; pass++) {
    let low = 0;
    for (let i = 0; i < n; i++) {
      low += 0.17 * (out[i] - low);
      out[i] += (0.4 + 0.3 * push) * (out[i] - low);
    }
  }
  for (let i = 0, soft = 0; i < n; i++) out[i] = soft += 0.5 * (out[i] - soft);
  // even level, then the strain of it
  let sum = 0;
  for (const v of out) sum += v * v;
  const g = 0.22 / Math.sqrt(sum / n || 1);
  return out.map((v, i) => (Math.tanh(v * g * push) / push) * Math.min(1, i / 700, (n - i) / 1800));
}
