// Plays Glutruine's sounds: stones, treasure and turns are computed in stones.ts; the dragon, the blocked move,
// the victory, the fire and the wind are files in public/glutruine/sound. They go through the app's sound master, so mute and the
// "Effekte" slider work; fire and wind under the game follow "Umgebung".

import type { drachenhort } from '@tabletop/shared';
import { audioOut, getVolumes, subscribeSound } from '../../audio/sound';
import * as stones from './stones';
import type { Body } from './stones';

function out() {
  const a = audioOut();
  return a && a.ctx.state === 'running' && !document.hidden ? a : null;
}

// ---------- the store ----------

/** worked out by the worker, not yet handed to the browser */
const made = new Map<string, Float32Array<ArrayBuffer>>();
const buffers = new Map<string, AudioBuffer>();
/** Mark's own sounds */
const FILES = ['growl', 'stare', 'roar', 'refuse', 'horns', 'fire', 'wind'];
const loading = new Set<string>();
function fetchFiles(ctx: BaseAudioContext) {
  for (const name of FILES) {
    if (buffers.has(name) || loading.has(name)) continue;
    loading.add(name);
    fetch(`${import.meta.env.BASE_URL}glutruine/sound/${name}.mp3`)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => buffers.set(name, b))
      .catch(() => {})
      .finally(() => loading.delete(name));
  }
}
let preparing = false;
function prepare(ctx?: BaseAudioContext) {
  if (ctx) fetchFiles(ctx);
  if (preparing) return;
  preparing = true;
  const worker = new Worker(new URL('./stones.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<{ name: string; data: Float32Array<ArrayBuffer> } | null>) => {
    if (e.data) made.set(e.data.name, e.data.data);
    else worker.terminate();
  };
  worker.postMessage(null);
}

/** nothing yet while it is still being worked out */
function bufferOf(ctx: BaseAudioContext, name: string) {
  const data = made.get(name);
  if (data) {
    const b = ctx.createBuffer(1, data.length, stones.RATE);
    b.copyToChannel(data, 0);
    buffers.set(name, b);
    made.delete(name);
  }
  return buffers.get(name);
}

/** the yard around the ruin: everything goes out dry and once more through its walls */
let yard: { ctx: AudioContext; in: GainNode; walls: GainNode; full: boolean } | null = null;
function yardOf({ ctx, out: to }: { ctx: AudioContext; out: AudioNode }) {
  if (yard?.ctx !== ctx) {
    yard = { ctx, in: ctx.createGain(), walls: ctx.createGain(), full: false };
    yard.in.connect(to);
  }
  const ears = yard.full ? [] : [made.get('yard-l'), made.get('yard-r')].map((x) => x && stones.atRate(x, ctx.sampleRate));
  if (ears[0] && ears[1]) {
    const both = ctx.createBuffer(2, ears[0].length, ctx.sampleRate);
    both.copyToChannel(ears[0], 0);
    both.copyToChannel(ears[1], 1);
    const walls = ctx.createConvolver();
    walls.normalize = false;
    walls.buffer = both;
    yard.walls.connect(walls).connect(to);
    yard.full = true;
  }
  return yard;
}

/** a voice per call; `rate` above 1 is a smaller piece, `side` -1..1 is left to right */
function playTake(name: string, gain: number, rate = 1, at = 0, side = 0) {
  const a = out();
  const buffer = a && bufferOf(a.ctx, name);
  if (!a || !buffer) return;
  const { ctx } = a;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = gain * getVolumes().sfx;
  const pan = ctx.createStereoPanner();
  pan.pan.value = side;
  const around = yardOf(a);
  const wet = ctx.createGain();
  wet.gain.value = stones.styleOf(name).room;
  src.connect(g).connect(pan).connect(around.in);
  pan.connect(wet).connect(around.walls);
  src.start(ctx.currentTime + at);
}

const bodyOf = (kind: drachenhort.Kind): Body => (kind === 'balken' ? 'holz' : kind === 'gold' ? 'gold' : 'stein');
const some = () => Math.floor(Math.random() * stones.TAKES);
const vary = (spread: number) => 1 + (Math.random() - 0.5) * spread;

// ---------- the stones ----------

let recent: number[] = [];
/** a piece stops against something: force 0..1, and how big it is */
export function hit(kind: drachenhort.Kind, force: number, volume: number) {
  const now = performance.now();
  recent = recent.filter((t) => now - t < 160);
  // when everything falls at once, a dozen blows are plenty
  if (recent.length > 9 || (recent.length && now - recent.at(-1)! < 9)) return;
  recent.push(now);
  const a = bodyOf(kind);
  playTake(`${force > 0.5 ? 'hard' : 'soft'}-${a}-${a === 'holz' && Math.random() < 0.5 ? 'holz' : 'stein'}-${some()}`, 0.75 * force ** 1.2, vary(0.12) * Math.min(1.5, (2.1 / Math.max(0.6, volume)) ** 0.22), 0, (Math.random() - 0.5) * 0.7);
}

/** laid down by hand on another piece */
export function setDown(kind: drachenhort.Kind, onto: drachenhort.Kind) {
  playTake(`soft-${bodyOf(kind)}-${bodyOf(onto)}-${some()}`, 0.7, vary(0.08));
}

/** it has come out of the ruin */
export function pulledOut(kind: drachenhort.Kind) {
  playTake(`free-${bodyOf(kind)}-${some()}`, 0.62, vary(0.08));
}

/** that does not go: nothing there to lay it on, or a piece that has to stay */
export const refuse = () => playTake('refuse', 0.45);

export const rumble = () => playTake('collapse', 0.85, vary(0.06));

// ---------- the dragon ----------

export const growl = () => playTake('growl', 0.8, vary(0.05));
export const stare = () => playTake('stare', 0.8);
export const roar = () => playTake('roar', 0.9);

// ---------- treasure and turns ----------

/** it comes to lie in the chest */
export const stowed = (what: stones.Stowed) => playTake(`stow-${what}`, 0.55, vary(0.06), 0, 0.35);
/** a treasure was hidden in the stone; the jewel lies where the ear is keenest, so it is the softest */
export const found = (what: 'juwel' | 'krone' | 'ei') => playTake(`found-${what}`, { juwel: 0.22, krone: 0.36, ei: 0.5 }[what]);
export const cursed = () => playTake('curse', 0.6);
/** the lid falls shut over the haul (0.64 s in, with the picture) */
export const secured = () => playTake('secure', 0.75, 1, 0, 0.35);
/** the haul goes up in flames */
export const lost = () => playTake('lost', 0.75, 1, 0, 0.35);
export const yourTurn = () => playTake('call', 0.4);
export const fanfare = () => playTake('horns', 0.5);

/** a piece dragged through the ruin: `move(speed, kind)` says how fast and what it is */
export function grinder() {
  prepare();
  const a = audioOut();
  if (!a) return { move: (_speed: number, _kind?: drachenhort.Kind) => {}, stop: () => {} };
  const { ctx } = a;
  // slow, middling and fast are different scrapes; between them it fades from one to the next
  const voices = new Map<Body, { src: AudioBufferSourceNode; gain: GainNode }[]>();
  const voice = (body: Body) => {
    let v = voices.get(body);
    if (!v) {
      const loops = stones.PACES.map((_, p) => bufferOf(ctx, `grind-${body}-${p}`));
      if (loops.some((b) => !b)) return null;
      v = loops.map((buffer) => {
        const src = ctx.createBufferSource();
        src.buffer = buffer!;
        src.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        const wet = ctx.createGain();
        wet.gain.value = 0.14;
        src.connect(gain).connect(yardOf(a).in);
        gain.connect(wet).connect(yardOf(a).walls);
        src.start(0, Math.random() * 2.5);
        return { src, gain };
      });
      voices.set(body, v);
    }
    return v;
  };
  const hush = (body: Body, seconds: number) => voices.get(body)?.forEach((v) => v.gain.gain.setTargetAtTime(0, ctx.currentTime, seconds));
  let on: Body | null = null;
  return {
    move(speed: number, kind: drachenhort.Kind = 'stein') {
      const now = speed > 0 && !document.hidden ? bodyOf(kind) : null;
      if (on && on !== now) hush(on, 0.06);
      on = now;
      const v = now && voice(now);
      if (!v) return;
      const push = Math.min(1, speed / 5);
      const pace = 2 * Math.sqrt(push);
      const loud = (0.08 + 0.75 * push ** 0.7) * getVolumes().sfx;
      v.forEach(({ gain }, p) => gain.gain.setTargetAtTime(loud * Math.cos((Math.PI / 2) * Math.min(1, Math.abs(pace - p))), ctx.currentTime, 0.045));
    },
    stop() {
      for (const [body, v] of voices) {
        hush(body, 0.05);
        v.forEach(({ src }) => src.stop(ctx.currentTime + 0.4));
      }
      voices.clear();
      on = null;
    },
  };
}

/** a loop without a seam: its last moments are faded into its first */
function seamless(ctx: BaseAudioContext, buffer: AudioBuffer) {
  const lap = Math.floor(0.6 * buffer.sampleRate);
  const from = buffer.getChannelData(0);
  const round = ctx.createBuffer(1, from.length - lap, buffer.sampleRate);
  const to = round.getChannelData(0);
  to.set(from.subarray(0, to.length));
  for (let i = 0; i < lap; i++) to[i] = from[i]! * Math.sqrt(i / lap) + from[to.length + i]! * Math.sqrt(1 - i / lap);
  return round;
}

/** the torches of the yard and the wind through the ruin; returns the off switch */
export function startWind(): () => void {
  const a = audioOut();
  if (!a) return () => {};
  const { ctx } = a;
  prepare(ctx);
  const g = ctx.createGain();
  g.gain.value = 0;
  g.connect(a.out);
  const playing: AudioBufferSourceNode[] = [];
  const waiting = new Map([['fire', 0.8], ['wind', 1.1]]);
  const light = setInterval(() => {
    for (const [name, loud] of waiting) {
      const buffer = buffers.get(name);
      if (!buffer) continue;
      waiting.delete(name);
      const src = ctx.createBufferSource();
      src.buffer = seamless(ctx, buffer);
      src.loop = true;
      const own = ctx.createGain();
      own.gain.setValueAtTime(0, ctx.currentTime);
      own.gain.linearRampToValueAtTime(loud, ctx.currentTime + 2);
      src.connect(own).connect(g);
      src.start();
      playing.push(src);
    }
    if (!waiting.size) clearInterval(light);
  }, 300);
  const level = () => g.gain.setTargetAtTime(document.hidden ? 0 : 0.42 * getVolumes().ambient, ctx.currentTime, 0.6);
  level();
  const unsub = subscribeSound(level);
  document.addEventListener('visibilitychange', level);
  return () => {
    clearInterval(light);
    unsub();
    document.removeEventListener('visibilitychange', level);
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    for (const src of playing) src.stop(ctx.currentTime + 1);
  };
}
