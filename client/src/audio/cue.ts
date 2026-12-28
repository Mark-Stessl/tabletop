// One-shot sounds from a file that have to sit exactly on an animation: decoded ahead, then started on the spot.
import { audioOut, getVolumes } from './sound';
import { load } from './track';

/** fetch and decode it already, so that it starts at once later */
export async function prepareCue(url: string) {
  const out = audioOut();
  if (out) await load(out.ctx, url).catch(() => undefined);
}
/** plays as soon as it is decoded; the returned function fades it out */
export function playCue(url: string, gain = 1): () => void {
  const out = audioOut();
  if (!out) return () => undefined;
  const { ctx } = out, bus = ctx.createGain();
  let off = false;
  bus.gain.value = gain * getVolumes().sfx;
  void load(ctx, url).then((buffer) => {
    if (off) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(bus).connect(out.clear);
    src.onended = () => bus.disconnect();
    src.start();
  }, () => undefined);
  return () => {
    if (off) return;
    off = true;
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.07);
    setTimeout(() => bus.disconnect(), 500);
  };
}
