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
