// A long piece of music from a file, looped softly under the game. It goes into the sound master, so it
// follows mute and the master volume. Fades in and out; stopping while it is still loading cancels it.

import { audioOut, getVolumes, subscribeSound } from './sound';

const decoded = new Map<string, Promise<AudioBuffer>>();

function load(ctx: AudioContext, url: string) {
  let p = decoded.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b));
    p.catch(() => decoded.delete(url));
    decoded.set(url, p);
  }
  return p;
}

/** Start the loop; returns a function that fades it out and stops it. */
export function startTrack(url: string, gain: number, fadeIn = 5): () => void {
  let stopped = false;
  let stop = () => {
    stopped = true;
  };
  const out = audioOut();
  if (!out) return stop;
  const { ctx } = out;
  void load(ctx, url)
    .then((buffer) => {
      if (stopped) return;
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(gain, ctx.currentTime + fadeIn);
      // its own slider: follows the music volume
      const level = ctx.createGain();
      level.gain.value = getVolumes().music;
      const unsub = subscribeSound(() => level.gain.setTargetAtTime(getVolumes().music, ctx.currentTime, 0.03));
      bus.connect(level).connect(out.out);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(bus);
      src.start();
      stop = () => {
        stopped = true;
        const t = ctx.currentTime;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setValueAtTime(bus.gain.value, t);
        bus.gain.linearRampToValueAtTime(0, t + 1.5);
        setTimeout(() => {
          src.stop();
          unsub();
          bus.disconnect();
          level.disconnect();
        }, 1700);
      };
    })
    .catch(() => {});
  return () => stop();
}
