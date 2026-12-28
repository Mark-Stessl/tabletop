// Plays Glutruine's sounds (computed in stones.ts). They go through the app's sound master, so mute and the
// "Effekte" slider work; the wind under the game follows "Musik".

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
let preparing = false;
function prepare() {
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

/** nothing there to lay it on */
export function refuse() {
  playTake(`soft-holz-holz-${some()}`, 0.22, 0.8);
}

export const rumble = () => playTake('collapse', 0.85, vary(0.06));

// ---------- the dragon ----------

export const growl = () => playTake('growl', 0.5, vary(0.08));
export const stare = () => playTake('stare', 0.6);
export const roar = () => playTake('roar', 0.9, vary(0.05));

// ---------- treasure and turns ----------

/** the piece joins the haul */
export const loot = (points: number) => playTake(`coins-${points > 4 ? 7 : points > 1 ? 4 : 2}`, 0.4, vary(0.08), 0.12);
export const found = (what: drachenhort.Find) => playTake(`find-${what}`, 0.6, 1, 0.28);
export const secured = (points: number) => playTake(`chest-${points > 6 ? 8 : 3}`, 0.6, vary(0.05));
export const yourTurn = () => playTake('call', 0.4);
export const fanfare = () => playTake('hoard', 0.65);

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

/** the torches of the yard and a little night wind; returns the off switch */
export function startWind(): () => void {
  const a = audioOut();
  if (!a) return () => {};
  prepare();
  const { ctx } = a;
  const wind = ctx.createBufferSource();
  wind.buffer = a.noise;
  wind.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 260;
  const gust = ctx.createOscillator();
  gust.frequency.value = 0.07;
  const depth = ctx.createGain();
  depth.gain.value = 90;
  gust.connect(depth).connect(f.frequency);
  const soft = ctx.createGain();
  soft.gain.value = 0.5;
  const g = ctx.createGain();
  g.gain.value = 0;
  wind.connect(f).connect(soft).connect(g).connect(a.out);
  wind.start();
  gust.start();
  let fire: AudioBufferSourceNode | null = null;
  const light = setInterval(() => {
    const buffer = bufferOf(ctx, 'fire');
    if (!buffer) return;
    clearInterval(light);
    fire = ctx.createBufferSource();
    fire.buffer = buffer;
    fire.loop = true;
    fire.connect(g);
    fire.start();
  }, 500);
  const level = () => g.gain.setTargetAtTime(document.hidden ? 0 : 0.2 * getVolumes().music, ctx.currentTime, 0.6);
  level();
  const unsub = subscribeSound(level);
  document.addEventListener('visibilitychange', level);
  return () => {
    clearInterval(light);
    unsub();
    document.removeEventListener('visibilitychange', level);
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    for (const node of [wind, gust, fire]) node?.stop(ctx.currentTime + 1);
  };
}
