// Seeschlacht's music, made in code: a slow, cinematic minor piece for a night at sea. Four 8-second chords
// (Am, F, C, G) with a warm swelling pad, a deep bass note, a sparse bell melody, distant swells of the sea
// and a sonar ping. 32 seconds that loop without a seam (every pitch is a whole number of cycles per loop,
// every swell starts and ends in silence). Rendered once into a WAV and played by startTrack, which fades it
// in and out.

import { startTrack } from '../track';

const RATE = 16000;
const SLOT = 8;
const CHORDS = 4;
const LOOP = SLOT * CHORDS;
const TAU = Math.PI * 2;
const snap = (f: number) => Math.round(f * LOOP) / LOOP;

// pad voices (Hz) and bass root per chord
const PADS: number[][] = [
  [220, 261.6, 329.6, 392], // Am7
  [174.6, 220, 261.6, 349.2], // Fmaj7
  [196, 261.6, 329.6, 392], // C/G
  [196, 246.9, 293.7, 392], // G
];
const BASS = [55, 43.65, 65.4, 49];
// bell melody: [beat in seconds within the slot, Hz, length]
const MELODY: [number, number, number][][] = [
  [[0.5, 659.3, 3.2], [3.5, 523.3, 2.4], [5.5, 440, 2.4]],
  [[0.5, 523.3, 3.2], [3.5, 440, 2.4], [5.5, 349.2, 2.4]],
  [[0.5, 392, 3.2], [3.5, 523.3, 2.4], [5.5, 659.3, 2.4]],
  [[0.5, 493.9, 3.2], [3.5, 587.3, 2.4], [5.5, 392, 2.4]],
];

let url: string | null = null;

function render(): string {
  const n = RATE * LOOP;
  const data = new Float32Array(n);
  let seed = 12345;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const k = Math.floor(t / SLOT) % CHORDS;
    const local = t - k * SLOT;
    let v = 0;
    // each chord swells in and out over its slot and its neighbours' overlap (cyclic)
    for (const kk of [k, (k + CHORDS - 1) % CHORDS]) {
      let d = t - (kk * SLOT + SLOT / 2);
      if (d > LOOP / 2) d -= LOOP;
      if (d < -LOOP / 2) d += LOOP;
      const w = Math.max(0, 1 - Math.abs(d) / (SLOT * 0.8));
      const env = w * w * (3 - 2 * w);
      if (!env) continue;
      PADS[kk]!.forEach((f, j) => {
        const ff = snap(f);
        const vib = 1 + 0.0012 * Math.sin(TAU * (t * 0.25 + j * 0.3));
        v += env * 0.045 * (Math.sin(TAU * ff * t * vib + j) + 0.5 * Math.sin(TAU * snap(ff * 2) * t * vib) + 0.18 * Math.sin(TAU * snap(ff * 3) * t));
      });
      v += env * 0.2 * Math.sin(TAU * snap(BASS[kk]!) * t) + env * 0.06 * Math.sin(TAU * snap(BASS[kk]! * 2) * t);
    }
    // bells: a soft attack, a long fade, a touch of overtone
    for (const [at, f, len] of MELODY[k]!) {
      const u = local - at;
      if (u < 0 || u > len) continue;
      const e = Math.min(1, u / 0.012) * Math.exp(-u * 1.5) * Math.min(1, (len - u) / 0.3);
      v += 0.07 * e * (Math.sin(TAU * snap(f) * t) + 0.3 * Math.sin(TAU * snap(f * 2.76) * t) * Math.exp(-u * 6) + 0.15 * Math.sin(TAU * snap(f * 4.1) * t) * Math.exp(-u * 9));
    }
    // the sea: low filtered noise breathing in 8-second swells, silent at each slot boundary
    lp += 0.015 * (rand() - lp);
    lp2 += 0.03 * (lp - lp2);
    const swell = Math.sin((Math.PI * local) / SLOT);
    v += lp2 * 5 * swell * swell;
    // sonar ping with two echoes
    for (const p0 of [5.2, 21.2]) {
      for (const [dt, g] of [[0, 1], [0.7, 0.3], [1.4, 0.1]] as const) {
        const u = t - p0 - dt;
        if (u > 0 && u < 2.6) v += 0.05 * g * Math.sin(TAU * snap(1320) * t) * Math.exp(-u * 3) * Math.min(1, u / 0.004);
      }
    }
    data[i] = Math.tanh(v * 1.4) * 0.8;
  }
  const buf = new ArrayBuffer(44 + n * 2);
  const dv = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  dv.setUint32(4, 36 + n * 2, true);
  str(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, RATE, true);
  dv.setUint32(28, RATE * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  str(36, 'data');
  dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i]!)) * 32000, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

/** start the loop; returns the stop function (it fades out by itself) */
export function startSeaMusic(gain = 0.6, fadeIn = 6): () => void {
  url ??= render();
  return startTrack(url, gain, fadeIn);
}
