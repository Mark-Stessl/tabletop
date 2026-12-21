import { audioOut, getVolumes, subscribeSound } from '../../audio/sound';

const rate = 24000;
const tau = 2 * Math.PI;

// Triumphus. A measured procession, then a call and response in D.
export function triumphus(players: number) {
  const crown = 0.85 + (players - 1) * 0.5;
  const pcm = new Float32Array(Math.ceil((crown + 10.6) * rate));
  let seed = 41;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  function mix(at: number, duration: number, voice: (t: number) => number) {
    const start = Math.round(at * rate);
    for (let i = 0; i < duration * rate && start + i < pcm.length; i++) {
      pcm[start + i] = pcm[start + i]! + voice(i / rate);
    }
  }
  function drum(at: number, weight: number) {
    let skin = 0;
    mix(at, 0.62, t => {
      skin = skin * 0.68 + noise() * 0.32;
      const body = Math.sin(tau * (83 * t + 0.94 * (1 - Math.exp(-65 * t))));
      return weight * (1 - Math.exp(-800 * t)) * (0.32 * body * Math.exp(-10 * t)
        + 0.16 * Math.sin(tau * 139 * t) * Math.exp(-18 * t) + 0.42 * skin * Math.exp(-40 * t));
    });
  }
  function lyre(at: number, hz: number) {
    mix(at, 1.24, t => {
      const p = tau * hz * t;
      return 0.105 * (1 - Math.exp(-900 * t)) * Math.exp(-4.8 * t) *
        (Math.sin(p) + 0.51 * Math.sin(2.003 * p) + Math.exp(-10 * t) *
          (0.48 * Math.sin(3.008 * p) + 0.3 * Math.sin(5.02 * p) + 0.2 * noise()));
    });
  }
  function horn(at: number, hz: number, length: number, level: number) {
    mix(at, length + 0.4, t => {
      const attack = 1 - Math.exp(-55 * t);
      const env = attack * Math.exp(-15 * Math.max(0, t - length));
      const p = tau * hz * (t - 0.00094 * (1 - Math.exp(-38 * t))
        + 0.000072 * Math.sin(tau * 4.7 * t) * Math.min(1, t * 3));
      const brass = Math.sin(p) + 0.54 * Math.sin(2 * p) + 0.34 * Math.sin(3 * p)
        + env * (0.24 * Math.sin(4 * p) + 0.15 * Math.sin(5 * p) + 0.08 * Math.sin(7 * p));
      return level * env * (0.92 + 0.08 * Math.cos(9 * t)) *
        (brass + noise() * (0.012 + 0.07 * Math.exp(-48 * t)));
    });
  }
  const d = 146.83;
  drum(0, 0.8);
  lyre(0.06, d);
  lyre(0.31, d * 1.5);
  for (let i = 0; i < players; i++) {
    drum(0.7 + i * 0.5, 0.58);
    lyre(0.7 + i * 0.5, d * [2, 2.25, 2.5, 3, 3.75, 4][i]!);
  }
  const beat = 0.48;
  const time = (b: number) => crown + beat * b;
  const call: [number, number, number][] = [
    [0, 2, 0.63], [0.75, 2, 0.19], [1, 3, 0.8], [2, 4, 1.52],
    [4, 3, 0.44], [4.5, 2.5, 0.4], [5, 2.25, 0.73], [6, 2, 1.18],
    [8, 1.5, 0.68], [8.75, 2, 0.18], [9, 2.5, 0.82], [10, 3, 1.52],
    [12, 4, 0.8], [13, 3.75, 0.42], [13.5, 3, 0.4], [14, 2.5, 0.72],
    [15, 3, 0.78], [16, 4, 2.6],
  ];
  for (const [b, ratio, length] of call) {
    horn(time(b), d * ratio, length * beat, 0.135);
    horn(time(b) + 0.019, d * ratio * 0.499, length * beat, 0.107);
  }
  for (let b = 0; b <= 16; b += 2) {
    const bass = [1, 1, 1.5, 1, 1, 1.5, 1, 1.5, 1][b / 2]!;
    drum(time(b), b % 4 ? 0.72 : 1);
    horn(time(b) + 0.03, d * bass, b === 16 ? 1.49 : 0.69, 0.102);
    if (b === 16) break;
    drum(time(b + 1.5), 0.45);
    for (const [j, ratio] of [1, 1.5, 2, 1.5].entries()) lyre(time(b + j / 2), d * bass * ratio);
  }
  horn(time(16) + 0.018, d * 3, 1.19, 0.096);
  for (const [j, ratio] of [1, 1.5, 2, 2.5, 3, 4].entries()) lyre(time(16) + j * 0.071, d * ratio);
  // Diffuse reflections from the stone walls.
  for (const lag of [1061, 1637, 2341, 3253]) {
    for (let i = lag; i < pcm.length; i++) pcm[i] = pcm[i]! + 0.22 * pcm[i - lag]!;
  }
  for (let i = 0; i < pcm.length; i++) pcm[i] = 0.82 * Math.tanh(pcm[i]! * 1.46);
  return pcm;
}

export function playTriumphus(players: number) {
  const audio = audioOut();
  if (!audio) return;
  const { ctx, out } = audio;
  const pcm = triumphus(players);
  const buffer = ctx.createBuffer(1, pcm.length, rate);
  buffer.copyToChannel(pcm, 0);
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  const update = () => {
    const v = getVolumes();
    gain.gain.setTargetAtTime(0.75 * v.ambient * v.music, ctx.currentTime, 0.018);
  };
  gain.gain.value = 0;
  update();
  const unsubscribe = subscribeSound(update);
  source.buffer = buffer;
  source.connect(gain).connect(out);
  source.onended = () => { unsubscribe(); gain.disconnect(); };
  source.start();
  return () => {
    unsubscribe();
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
    source.stop(ctx.currentTime + 0.07);
  };
}
