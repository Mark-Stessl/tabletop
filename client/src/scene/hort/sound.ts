// Plays Glutruine's sounds (computed in stones.ts). They go through the app's sound master, so mute and the
// "Effekte" slider work; the wind under the game follows "Musik".

import type { drachenhort } from '@tabletop/shared';
import { audioOut, getVolumes, subscribeSound } from '../../audio/sound';
import * as stones from './stones';
import type { Body } from './stones';

const STYLE = stones.STYLES.A;

function out() {
  const a = audioOut();
  return a && a.ctx.state === 'running' && !document.hidden ? a : null;
}

// ---------- the store ----------

const store = new Map<string, (() => Float32Array) | Float32Array>();
const buffers = new Map<string, AudioBuffer>();
/** several takes of each contact, so no two in a row are the same */
const TAKES = 4;
const BODIES: Body[] = ['stein', 'holz', 'gold'];
for (const a of BODIES) {
  store.set(`grind-${a}`, () => stones.grind(a, STYLE));
  for (let n = 0; n < TAKES; n++) {
    store.set(`free-${a}-${n}`, () => stones.free(a, STYLE));
    for (const b of BODIES) store.set(`soft-${a}-${b}-${n}`, () => stones.strike(a, b, 0.35, STYLE)).set(`hard-${a}-${b}-${n}`, () => stones.strike(a, b, 0.95, STYLE));
  }
}
store.set('collapse', () => stones.collapse(STYLE)).set('growl', () => stones.growl(STYLE)).set('roar', () => stones.roar(STYLE)).set('stare', () => stones.stare(STYLE));
store.set('call', () => stones.call(STYLE)).set('horns', () => stones.horns(STYLE));
for (const what of ['juwel', 'krone', 'ei', 'fluch'] as const) store.set(`find-${what}`, () => stones.find(what, STYLE));
for (const n of [2, 4, 7]) store.set(`coins-${n}`, () => stones.coins(n, STYLE));
for (const n of [3, 8]) store.set(`chest-${n}`, () => stones.chest(n, STYLE));

function take(name: string): Float32Array {
  const have = store.get(name)!;
  if (typeof have !== 'function') return have;
  const made = have();
  store.set(name, made);
  return made;
}

function bufferOf(ctx: BaseAudioContext, name: string) {
  let b = buffers.get(name);
  if (!b) {
    const data = take(name);
    b = ctx.createBuffer(1, data.length, stones.RATE);
    b.getChannelData(0).set(data);
    buffers.set(name, b);
  }
  return b;
}

let preparing = false;
/** everything is worked out before it is needed, a little at a time so no frame waits for it */
function prepare() {
  if (preparing) return;
  preparing = true;
  const names = [...store.keys()];
  const next = () => {
    const until = performance.now() + 5;
    while (names.length && performance.now() < until) take(names.shift()!);
    if (names.length) setTimeout(next, 24);
  };
  setTimeout(next, 300);
}

/** a voice per call; `rate` above 1 is a smaller piece */
function playTake(name: string, gain: number, rate = 1, at = 0) {
  const a = out();
  if (!a) return;
  const { ctx } = a;
  const src = ctx.createBufferSource();
  src.buffer = bufferOf(ctx, name);
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = gain * getVolumes().sfx;
  src.connect(g).connect(a.out);
  src.start(ctx.currentTime + at);
}

const bodyOf = (kind: drachenhort.Kind): Body => (kind === 'balken' ? 'holz' : kind === 'gold' ? 'gold' : 'stein');
const some = () => Math.floor(Math.random() * TAKES);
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
  playTake(`${force > 0.5 ? 'hard' : 'soft'}-${a}-${a === 'holz' && Math.random() < 0.5 ? 'holz' : 'stein'}-${some()}`, 0.75 * force ** 1.2, vary(0.12) * Math.min(1.5, (2.1 / Math.max(0.6, volume)) ** 0.22));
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
export const fanfare = () => playTake('horns', 0.6);

/** a piece dragged through the ruin: `move(speed, kind)` says how fast and what it is */
export function grinder() {
  prepare();
  const a = audioOut();
  if (!a) return { move: (_speed: number, _kind?: drachenhort.Kind) => {}, stop: () => {} };
  const { ctx } = a;
  const voices = new Map<Body, { src: AudioBufferSourceNode; tone: BiquadFilterNode; gain: GainNode }>();
  const voice = (body: Body) => {
    let v = voices.get(body);
    if (!v) {
      const src = ctx.createBufferSource();
      src.buffer = bufferOf(ctx, `grind-${body}`);
      src.loop = true;
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(tone).connect(gain).connect(a.out);
      src.start(0, Math.random() * 3);
      voices.set(body, (v = { src, tone, gain }));
    }
    return v;
  };
  let on: Body | null = null;
  return {
    move(speed: number, kind: drachenhort.Kind = 'stein') {
      const now = speed > 0 && !document.hidden ? bodyOf(kind) : null;
      if (on && on !== now) voices.get(on)!.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      on = now;
      if (!now) return;
      const v = voice(now);
      const push = Math.min(1, speed / 5);
      // slow is a low, dull crunch; fast is brighter, higher and louder
      v.gain.gain.setTargetAtTime((0.1 + 0.6 * Math.sqrt(push)) * getVolumes().sfx, ctx.currentTime, 0.04);
      v.tone.frequency.setTargetAtTime(700 + 3400 * push, ctx.currentTime, 0.06);
      v.src.playbackRate.setTargetAtTime(0.72 + 0.5 * push, ctx.currentTime, 0.08);
    },
    stop() {
      for (const v of voices.values()) {
        v.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        v.src.stop(ctx.currentTime + 0.3);
      }
      voices.clear();
      on = null;
    },
  };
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
