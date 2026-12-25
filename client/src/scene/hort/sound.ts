// Drachenhort's sounds, all made here from noise and simple waves (no audio files). They go through the app's
// sound master, so mute and the "Effekte" slider work; the wind under the game follows "Musik".

import { audioOut, getVolumes, subscribeSound } from '../../audio/sound';

function out() {
  const a = audioOut();
  return a && a.ctx.state === 'running' && !document.hidden ? a : null;
}

/** a filtered noise burst */
function burst(at: number, seconds: number, freq: number, gain: number, type: BiquadFilterType = 'lowpass') {
  const a = out();
  if (!a) return;
  const { ctx } = a;
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = a.noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * getVolumes().sfx), t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(f).connect(g).connect(a.out);
  src.start(t, Math.random() * 0.4);
  src.stop(t + seconds + 0.02);
}

/** one note that dies away, sliding from `from` to `to` */
function tone(at: number, seconds: number, from: number, to: number, gain: number, type: OscillatorType = 'sine') {
  const a = out();
  if (!a) return;
  const { ctx } = a;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + seconds);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * getVolumes().sfx), t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  o.connect(g).connect(a.out);
  o.start(t);
  o.stop(t + seconds + 0.02);
}

export function knock(strength = 1) {
  burst(0, 0.14, 420, 0.5 * strength);
  tone(0, 0.12, 150, 70, 0.3 * strength);
}

/** the loot lands in the hoard */
export function loot(points: number) {
  const notes = [1175, 1568, 1976, 2349, 2794];
  for (let i = 0; i < Math.max(2, points); i++) tone(i * 0.075, 0.45, notes[i % notes.length]!, notes[i % notes.length]!, 0.09, 'triangle');
}

/** two bright bells: you are up */
export function yourTurn() {
  tone(0, 0.45, 784, 784, 0.12, 'triangle');
  tone(0.16, 0.8, 1175, 1175, 0.12, 'triangle');
}

export function growl(loud = 0.6) {
  tone(0, 1.1, 96, 52, 0.28 * loud, 'sawtooth');
  tone(0.05, 1.0, 131, 70, 0.14 * loud, 'square');
  burst(0, 1.0, 260, 0.5 * loud);
}

export function crash() {
  burst(0, 1.8, 320, 0.9);
  for (let i = 0; i < 16; i++) {
    const at = 0.05 + Math.random() * 1.3;
    burst(at, 0.16, 300 + Math.random() * 900, 0.4 * (1 - at / 1.8));
    tone(at, 0.14, 180 - at * 60, 50, 0.22 * (1 - at / 1.8));
  }
  growl(1);
}

export function fanfare() {
  [392, 523, 659, 784].forEach((f, i) => tone(i * 0.16, i === 3 ? 0.9 : 0.3, f, f, 0.16, 'triangle'));
}

/** stone grinding over stone while a piece is dragged: `move(speed)` sets how loud */
export function grinder() {
  const a = audioOut();
  if (!a) return { move: (_speed: number) => {}, stop: () => {} };
  const { ctx } = a;
  const src = ctx.createBufferSource();
  src.buffer = a.noise;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 340;
  f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g).connect(a.out);
  src.start();
  return {
    move(speed: number) {
      const level = Math.min(1, speed / 4);
      g.gain.setTargetAtTime(document.hidden ? 0 : level * 0.55 * getVolumes().sfx, ctx.currentTime, 0.05);
      f.frequency.setTargetAtTime(240 + level * 520, ctx.currentTime, 0.08);
    },
    stop() {
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      src.stop(ctx.currentTime + 0.3);
    },
  };
}

/** night wind around the ruin, a torch crackling now and then; returns the off switch */
export function startWind(): () => void {
  const a = audioOut();
  if (!a) return () => {};
  const { ctx } = a;
  const src = ctx.createBufferSource();
  src.buffer = a.noise;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 300;
  const gust = ctx.createOscillator();
  gust.frequency.value = 0.09;
  const depth = ctx.createGain();
  depth.gain.value = 140;
  gust.connect(depth).connect(f.frequency);
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g).connect(a.out);
  src.start();
  gust.start();
  const level = () => g.gain.setTargetAtTime(document.hidden ? 0 : 0.22 * getVolumes().music, ctx.currentTime, 0.6);
  level();
  const unsub = subscribeSound(level);
  document.addEventListener('visibilitychange', level);
  const crackle = setInterval(() => {
    if (Math.random() < 0.55) burst(Math.random() * 0.3, 0.03, 2600 + Math.random() * 1800, 0.05 + Math.random() * 0.07, 'highpass');
  }, 320);
  return () => {
    clearInterval(crackle);
    unsub();
    document.removeEventListener('visibilitychange', level);
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    src.stop(ctx.currentTime + 1);
    gust.stop(ctx.currentTime + 1);
  };
}
