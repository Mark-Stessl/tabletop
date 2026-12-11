import { audioOut, getVolumes } from '../../audio/sound';

function tone(hz: number, duration: number, level: number, end = hz, delay = 0, pluck = false) {
  const audio = audioOut();
  if (!audio || document.hidden) return;
  const { ctx, out } = audio,
    osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime + delay;
  osc.type = pluck ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + duration);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(level, t + (pluck ? 0.008 : 0.05));
  gain.gain.exponentialRampToValueAtTime(0.00001, t + duration);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + duration + 0.01);
}
export function splash() {
  const v = getVolumes().sfx * 0.09;
  tone(128, 0.23, v, 340);
  tone(175, 0.19, v, 560, 0.12);
  tone(99, 0.32, v, 210, 0.24);
}
export function tavernMusic() {
  let i = 0;
  const notes = [
    0, 7, 12, 10, 7, 3, 5, 7, -2, 5, 10, 12, 10, 5, 3, 2, -5, 2, 7, 8, 7, 3, 2, 0, -2, 5, 7, 5, 3, 2, 0, 7,
  ];
  const tick = () => {
    const n = notes[i % 32],
      f = 146.83 * 2 ** (n / 12),
      v = 0.085 * getVolumes().ambient;
    tone(f, 1.35, v, f, 0, true);
    if (i % 4 === 0) tone(f / 2, 1.8, v * 0.8);
    if (i % 32 >= 16 && i % 2 === 0) tone(2 * f, 1.3, v * 0.36, 2 * f * 1.004, 0.04);
    i++;
  };
  tick();
  const timer = window.setInterval(tick, 374);
  return () => clearInterval(timer);
}

import { pecunia as P } from '@tabletop/shared';
export function readRoomLevel() {
  try {
    return Math.max(0, Math.min(1, Number(localStorage.getItem('pecunia.room') ?? 0.4) || 0));
  } catch {
    return 0.4;
  }
}
function noiseBand(center: number, q: number, length: number, level: number, delay = 0) {
  const audio = audioOut();
  if (!audio || document.hidden || !level) return;
  const { ctx, out, noise } = audio,
    source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    env = ctx.createGain(),
    t = ctx.currentTime + delay;
  source.buffer = noise;
  source.loop = true;
  filter.type = 'bandpass';
  filter.frequency.value = center;
  filter.Q.value = q;
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(level, t + Math.min(length * 0.21, 0.19));
  env.gain.exponentialRampToValueAtTime(0.00001, t + length);
  source.connect(filter).connect(env).connect(out);
  source.start(t, Math.random() * noise.duration);
  source.stop(t + length + 0.01);
}
export function courtyard(volume: number) {
  if (!volume) return;
  let i = 0;
  const loop = () => {
    if (document.hidden) return;
    const r = Math.random();
    if (i % 4 === 0) noiseBand(280, 1.1, 3.8, 0.24 * volume);
    if (r > 0.43) noiseBand(1700 + r * 1800, 0.9, 0.03 + r * 0.05, 0.056 * volume, r * 0.24);
    if (i % 13 === 4) for (let k = 0; k < 4; k++) tone(3660, 0.067, volume * 0.009, 3870, k * 0.105);
    if (i % 9 === 1)
      for (let k = 0; k < 5; k++) {
        const f = 110 + Math.random() * 64;
        noiseBand(4 * f, 5, 0.43, 0.115 * volume, k * 0.19);
        noiseBand(9 * f, 8, 0.35, 0.052 * volume, k * 0.19);
      }
    i++;
  };
  loop();
  const timer = window.setInterval(loop, 386);
  return () => clearInterval(timer);
}
export function cue(event: string) {
  const v = getVolumes().sfx;
  if (event === 'pickup' || event === 'seat' || event === 'setup') {
    noiseBand(2100, 0.65, 0.16, 0.098 * v);
    if (event !== 'pickup') {
      noiseBand(480, 0.9, 0.14, 0.21 * v, 0.44);
      tone(148, 0.1, 0.04 * v, 76, 0.45);
    }
  } else if (event in P.tricks) {
    const i = Object.keys(P.tricks).indexOf(event);
    const f = 196 * 2 ** ([7, 5, -4, 12, 2, 9, -2, 4, 0, -5][i] / 12);
    tone(f, 0.43, 0.095 * v, f, 0, true);
    tone(f * 1.5, 0.51, 0.066 * v, f * 1.5, 0.11, true);
    noiseBand(920, 0.8, 0.25, 0.13 * v, 0.36);
  }
}
