// Seeschlacht's music, made in code and modelled on how music at sea sounds: a slow rolling 6/8 (the rocking of
// the waves) in D dorian, like a calm sea shanty. A harp rolls the chords up and down, a warm string pad and a
// soft low note carry the harmony, a flute sings a simple folk tune, and the sea itself swells in and out. About
// 90 seconds, then it loops. Notes are mixed into the buffer with wrap-around, so the loop has no seam. Rendered
// once into a WAV and played by startTrack, which fades it in and out.

import { startTrack } from '../track';

const RATE = 22050;
const BAR = 2.1; // seconds per bar (two dotted beats of 6/8)
const BARS = 44;
const LOOP = BAR * BARS;
const N = Math.round(RATE * LOOP);
const TAU = Math.PI * 2;
const hz = (semi: number) => 293.66 * Math.pow(2, semi / 12); // semitones above D4

// one chord per bar: root semitone (below D4 for the bass), and the chord tones
const PROG: { root: number; tones: number[] }[] = [
  { root: -12, tones: [0, 3, 7, 10] }, // Dm7
  { root: -14, tones: [-2, 2, 5, 9] }, // C
  { root: -19, tones: [-5, -2, 2, 5] }, // Gm
  { root: -12, tones: [0, 3, 7, 10] }, // Dm7
  { root: -12, tones: [0, 3, 7, 10] }, // Dm7
  { root: -7, tones: [-7, -3, 0, 4] }, // F (as Bb-ish colour: F major below)
  { root: -14, tones: [-2, 2, 5, 9] }, // C
  { root: -12, tones: [0, 3, 7, 10] }, // Dm7
];
// the tune: [bar within 8, eighth-note position 0-5, semitone, length in eighths]
const TUNE: [number, number, number, number][] = [
  [0, 0, 7, 3], [0, 3, 10, 2], [0, 5, 9, 1], [1, 0, 7, 3], [1, 3, 4, 3],
  [2, 0, 5, 3], [2, 3, 7, 2], [2, 5, 5, 1], [3, 0, 2, 6],
  [4, 0, 7, 3], [4, 3, 12, 2], [4, 5, 10, 1], [5, 0, 9, 3], [5, 3, 5, 3],
  [6, 0, 7, 2], [6, 2, 4, 2], [6, 4, 2, 2], [7, 0, 2, 6],
];

let seed = 4242;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

function render(): string {
  const d = new Float32Array(N);
  const add = (t: number, len: number, fn: (u: number) => number) => {
    const i0 = Math.floor(t * RATE);
    const n = Math.floor(len * RATE);
    for (let k = 0; k < n; k++) d[(i0 + k) % N]! += fn(k / RATE);
  };
  for (let b = 0; b < BARS; b++) {
    const c = PROG[b % 8]!;
    const t0 = b * BAR;
    const E = BAR / 6;
    const section = b < 4 ? 0 : b < 36 ? 1 : 2; // soft intro, full middle, soft end into the loop
    // pad: warm strings, swelling across the bar and overlapping the next
    for (const s of c.tones) {
      const f = hz(s - 12);
      add(t0 - 0.3, BAR + 0.9, (u) => {
        const env = Math.min(1, u / 0.9) * Math.min(1, (BAR + 0.9 - u) / 0.9);
        const w = Math.sin(TAU * f * u) + 0.5 * Math.sin(TAU * f * 2.003 * u) + 0.25 * Math.sin(TAU * f * 3.01 * u);
        return 0.028 * env * env * w * (1 + 0.004 * Math.sin(u * 5));
      });
    }
    // bass: a soft round note on the first beat and a lighter one on the second
    for (const [off, g] of [[0, 0.2], [3, 0.1]] as const) {
      const f = hz(c.root);
      add(t0 + off * E, 1.3, (u) => g * Math.exp(-u * 2.6) * Math.min(1, u / 0.02) * (Math.sin(TAU * f * u) + 0.25 * Math.sin(TAU * f * 2 * u)));
    }
    // harp: six plucked notes rolling up and down the chord, the rocking of the waves
    if (section !== 0 || b >= 2) {
      const order = [0, 1, 2, 3, 2, 1];
      for (let e = 0; e < 6; e++) {
        const f = hz(c.tones[order[e]!]!);
        const g = (e % 3 === 0 ? 0.085 : 0.06) * (section === 1 ? 1 : 0.7);
        add(t0 + e * E, 1.6, (u) => g * Math.exp(-u * 3.2) * Math.min(1, u / 0.003) * (Math.sin(TAU * f * u) + 0.4 * Math.sin(TAU * f * 2 * u) * Math.exp(-u * 4) + 0.15 * Math.sin(TAU * f * 3 * u) * Math.exp(-u * 8)));
      }
    }
    // low drum on the first beat in the middle section: a heartbeat of the ship
    if (section === 1 && b % 2 === 0) {
      add(t0, 0.7, (u) => 0.16 * Math.exp(-u * 7) * Math.sin(TAU * 62 * u * (1 + 0.5 * Math.exp(-u * 18))));
    }
    // flute tune: bars 8-35, played twice around, soft and breathy
    if (b >= 8 && b < 36 && (b - 8) % 8 < 8) {
      const bi = (b - 8) % 8;
      for (const [bar, pos, s, len] of TUNE) {
        if (bar !== bi) continue;
        const f = hz(s + 12);
        const dur = len * E;
        add(t0 + pos * E, dur + 0.25, (u) => {
          const env = Math.min(1, u / 0.05) * (u < dur ? 1 : Math.max(0, 1 - (u - dur) / 0.25));
          const vib = 1 + 0.006 * Math.sin(TAU * 5 * u) * Math.min(1, u / 0.4);
          return 0.07 * env * (Math.sin(TAU * f * vib * u) + 0.18 * Math.sin(TAU * f * 2 * vib * u) + 0.03 * rnd());
        });
      }
    }
  }
  // the sea: low and high noise breathing in waves about every 8 seconds
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < N; i++) {
    const t = i / RATE;
    const w1 = 0.5 + 0.5 * Math.sin(TAU * (t / (LOOP / 11)) - 1.2);
    const w2 = 0.5 + 0.5 * Math.sin(TAU * (t / (LOOP / 17)) + 0.8);
    const n = rnd();
    lo += 0.02 * (n - lo);
    hi += 0.2 * (n - hi);
    d[i]! += 1.6 * lo * (0.25 + 0.75 * w1 * w1) + 0.1 * (n - hi) * w2 * w2 * w1;
  }
  // soft limiter, then to WAV
  const buf = new ArrayBuffer(44 + N * 2);
  const dv = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF');
  dv.setUint32(4, 36 + N * 2, true);
  str(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, RATE, true);
  dv.setUint32(28, RATE * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  str(36, 'data');
  dv.setUint32(40, N * 2, true);
  for (let i = 0; i < N; i++) dv.setInt16(44 + i * 2, Math.tanh(d[i]! * 1.5) * 0.85 * 32000, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

let url: string | undefined;

/** start the loop; returns the stop function (it fades out by itself) */
export function startSeaMusic(gain = 0.6, fadeIn = 6): () => void {
  url ??= render();
  return startTrack(url, gain, fadeIn);
}
