// Seeschlacht's sound effects are recorded clips (hit, miss, sunk, sonar ping, victory shanty). They go through
// the sound master, so they follow mute and the Effekte slider, and every clip fades in and out without a click.

import { audioOut, getVolumes } from '../sound';
import hitUrl from './hit.mp3?url';
import missUrl from './miss.mp3?url';
import sunkUrl from './sunk.mp3?url';
import turnUrl from './turn.mp3?url';
import winUrl from './win.mp3?url';

const URLS = { hit: hitUrl, miss: missUrl, sunk: sunkUrl, turn: turnUrl, win: winUrl };
export type SeClip = keyof typeof URLS;

const LEVEL: Record<SeClip, number> = { hit: 1, miss: 1, sunk: 1, turn: 1, win: 0.68 };
const decoded = new Map<string, Promise<AudioBuffer>>();

function load(ctx: AudioContext, key: SeClip) {
  let p = decoded.get(key);
  if (!p) {
    p = fetch(URLS[key])
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b));
    p.catch(() => decoded.delete(key));
    decoded.set(key, p);
  }
  return p;
}

/** play a clip now (hits and misses vary a little in pitch so they never sound copied) */
export function seClip(key: SeClip, delay = 0): void {
  const out = audioOut();
  if (!out) return;
  const { ctx } = out;
  void load(ctx, key)
    .then((buffer) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      if (key === 'hit' || key === 'miss') src.playbackRate.value = 0.957 + Math.random() * 0.086;
      const g = ctx.createGain();
      const start = ctx.currentTime + delay;
      const end = start + buffer.duration / src.playbackRate.value;
      const level = LEVEL[key] * Math.max(0.0001, getVolumes().sfx);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(level, start + (key === 'win' ? 0.12 : 0.012));
      g.gain.setValueAtTime(level, Math.max(start, end - 0.24));
      g.gain.linearRampToValueAtTime(0, end);
      src.connect(g).connect(out.out);
      src.onended = () => {
        src.disconnect();
        g.disconnect();
      };
      src.start(start);
    })
    .catch(() => {});
}
