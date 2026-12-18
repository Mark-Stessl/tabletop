// Sound effects for a wooden board game on a table, synthesized with the Web Audio API
// (no audio files). Aim: soft, warm, cozy. Wood taps are filtered noise bursts with soft attacks,
// felt-bottom pieces get a low muffled thud, notes are gentle marimba/kalimba-like sines.
//
// Signal path: voice -> per-voice fade gain -> bus (dry) + room send (short, dark convolution)
//   -> master gain -> lowpass (~6 kHz) -> gentle compressor -> out.
//
// Overlap control: every sound belongs to a group with a voice limit (oldest voice is faded out
// when the limit is hit) and a minimum gap (bursts closer than that are dropped). New voices are
// softly ducked when many sounds already ring. Every play gets a small random pitch/volume spread
// and a round-robin timbre variant, so repeats never sound identical.
//
// The AudioContext is created lazily on the first user gesture (autoplay rules). Muted state is
// kept in localStorage (default: sound on). Nothing plays while the tab is hidden.

import { useSyncExternalStore } from 'react';
import { SG_RATE, renderSg, type SgSound } from './stadtgoldSynth';
// recordings in ./stadtgold/ (sources in SOURCES.txt there)
import buildUrl from './stadtgold/hammer.mp3?url';
import coinsUrl from './stadtgold/coins.mp3?url';
import introUrl from './stadtgold/intro.mp3?url';
import startUrl from './stadtgold/start.mp3?url';
import stepUrl from './stadtgold/step.mp3?url';

export type SoundName =
  | 'diceHit' // die bounces on the board (opts.strength = impact strength 0..1)
  | 'diceRattle' // small click while the die tumbles over an edge (opts.strength)
  | 'diceSettle' // die comes to rest
  | 'diceHand' // die rattles in the closed hand (opts.strength = shake strength 0..1)
  | 'hop' // piece touches a field during a move
  | 'hopLand' // piece lands on its final field
  | 'lift' // piece is lifted out of its base
  | 'place' // ... and set down on the start field
  | 'capture' // piece gets knocked
  | 'crSnap' // Crocodoc: the plastic jaws snap shut
  | 'crTap' // Crocodoc: a finger presses a tooth down
  | 'crWin' // Crocodoc: you are the last one standing
  | 'crOut' // Crocodoc: you got bitten
  | 'crBubble' // Crocodoc: a bubble rises in the cabin
  | 'seFire' // Seeschlacht: the cannon goes off
  | 'seMiss' // Seeschlacht: the shell splashes into the sea
  | 'seHit' // Seeschlacht: a ship is hit
  | 'seSunk' // Seeschlacht: a ship goes down
  | 'seTurn' // Seeschlacht: a sonar ping, you are up
  | 'seWin' // Seeschlacht: the fleet is yours
  | 'seLose' // Seeschlacht: your fleet is gone
  | 'whoosh' // knocked piece flies home
  | 'baseLand' // knocked piece lands in its base
  | 'goal' // piece enters the goal (opts.note = goal slot 0..3)
  | 'yourTurn'
  | 'finish'
  | 'gameOver'
  | 'click'
  | 'join'
  // ---- Stadtgold ----
  | 'coins' // money changes hands (opts.strength = amount, 0..1)
  | 'card' // a chance/community card is drawn or flipped
  | 'sgAuction' // an auction opens: two strikes of the gavel
  | 'sgBid' // a new bid: a short wooden click
  | 'sgSold' // knocked down: gavel and a short brass fanfare
  | 'sgBankrupt' // somebody is out: sad brass
  // computed in ./stadtgoldSynth.ts
  | 'sgBuild' // something is being built (a handsaw), for as long as opts.length says
  | 'sgIntro' // the match opens: a fanfare
  | 'sgCoins' // what I bought is paid into the bank
  | 'sgOffer' // a trade offer for me: a whistle
  | 'sgJail' // into the Tower: the barred door slides shut
  | 'sgStep' // a figure walks
  | 'sgPay' // coins leave
  | 'sgGet' // coins arrive (mine)
  | 'sgRest' // the sausage stand
  | 'sgStart' // over or onto Start: two horn calls
  | 'sgCard' // a card that neither gives nor takes
  | 'sgGood' // a card that gives
  | 'sgBad' // a card that takes: wah wah
  | 'sgDeal' // a trade is signed
  // ---- Farbblitz ----
  | 'riffle' // a half deck riffled back together (one shuffle pass, ~0.55 s)
  | 'deal' // one card flicked off the pile and landing in a hand ~0.6 s later
  | 'heartbeat' // a heavy lub-dub (opts.strength = how close to danger, 0..1)
  | 'build' // a house or hotel is placed (opts.note = 1 for a hotel)
  | 'step' // character footstep (opts.note = voice family index, see VOICE_FAMILIES)
  | 'cheer' // character reacts happily
  | 'sigh' // character reacts disappointed
  // ---- Orakel: glassy bells, harp runs and soft air instead of wood ----
  | 'orClick' // a tiny crystal bell
  | 'orCard' // a card glides onto the cloth with a faint chime
  | 'orDeal' // a harp run up the scale while the cards fly out
  | 'orTrick' // a rolled bell chord when a trick is taken
  | 'orTurn' // a rising celesta arpeggio with a shimmer tail
  | 'orJoin' // a candle catches fire: a soft whoosh and a bell
  | 'orScore' // stardust falling: a cascade of little bells
  | 'orOver'; // a big bell chord that blooms and fades

/** Character sound families (CharacterDef.voice), index = opts.note of 'step'. */
export const VOICE_FAMILIES = ['tap', 'heavy', 'mech', 'glass', 'air', 'engine', 'slither', 'squeak', 'hop'] as const;

/** Volume channels, each 0..1. (The music, ./track.ts, follows master, mute and its own `music` channel.) */
export type VolumeChannel = 'master' | 'ambient' | 'sfx' | 'character' | 'music';
export type Volumes = Record<VolumeChannel, number>;

export interface PlayOptions {
  /** gain multiplier, default 1 */
  volume?: number;
  /** seconds from now */
  delay?: number;
  /** sgBuild: how long the building takes, in seconds */
  length?: number;
  /** variant index (e.g. goal slot) */
  note?: number;
  /**
   * Physical strength 0..1 (dice impacts, hand shake). Scales loudness, brightness and length.
   * Optional: defaults to a medium value per sound.
   */
  strength?: number;
}

const STORAGE_KEY = 'tabletop.sound';
const VOLUME_KEY = 'tabletop.volumes';
const DEFAULT_VOLUMES: Volumes = { master: 1, ambient: 0.6, sfx: 1, character: 0.8, music: 1 };
/** about -6 dB below the old 0.85 */
const MASTER_GAIN = 0.45;
const ROOM_SEND = 0.14;

// ---------------------------------------------------------------------------------------------
// muted state (shared with React via useSyncExternalStore)

let muted = readMuted();
let volumes = readVolumes();

function readVolumes(): Volumes {
  try {
    const v = JSON.parse(localStorage.getItem(VOLUME_KEY) ?? '{}') as Partial<Volumes>;
    const out = { ...DEFAULT_VOLUMES };
    for (const k of Object.keys(out) as VolumeChannel[]) if (typeof v[k] === 'number') out[k] = clamp01(v[k]!);
    return out;
  } catch {
    return { ...DEFAULT_VOLUMES };
  }
}

export function getVolumes(): Volumes {
  return volumes;
}

export function setVolume(ch: VolumeChannel, value: number) {
  volumes = { ...volumes, [ch]: clamp01(value) };
  try {
    localStorage.setItem(VOLUME_KEY, JSON.stringify(volumes));
  } catch {
    /* private mode */
  }
  applyLevels();
  listeners.forEach((l) => l());
}

export function useVolumes(): Volumes {
  return useSyncExternalStore(subscribe, getVolumes, getVolumes);
}

/** master gains follow mute + slider */
function applyLevels() {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (master) {
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN * volumes.master, t, 0.02);
  }
  bright?.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN * volumes.master, t, 0.02);
}
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'off';
  } catch {
    return false;
  }
}

export function isMuted() {
  return muted;
}

export function setMuted(value: boolean) {
  if (value === muted) return;
  muted = value;
  try {
    localStorage.setItem(STORAGE_KEY, value ? 'off' : 'on');
  } catch {
    /* private mode: keep it for this session only */
  }
  applyLevels();
  listeners.forEach((l) => l());
}

export function toggleMuted() {
  setMuted(!muted);
  if (!muted) play('click', { volume: 1.4 });
}

/** for the music: called whenever a volume or mute changes */
export const subscribeSound = (l: () => void) => subscribe(l);

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSoundMuted(): boolean {
  return useSyncExternalStore(subscribe, isMuted, isMuted);
}

// ---------------------------------------------------------------------------------------------
// engine

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let dry: AudioNode | null = null;
/** like master, but past the warm roll-off: coins need their highs */
let bright: GainNode | null = null;
let roomIn: GainNode | null = null;
let noise: AudioBuffer | null = null;

function ensureContext() {
  if (!ctx) {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    build(ctx);
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
}

function build(c: AudioContext) {
  // master: gain -> warm top roll-off -> gentle compressor (slow enough not to pump) -> out
  master = c.createGain();
  master.gain.value = muted ? 0 : MASTER_GAIN * volumes.master;
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 6000;
  tone.Q.value = 0; // lowpass Q is in dB: no resonant bump
  const lowCut = c.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = 45;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.knee.value = 18;
  comp.ratio.value = 2.5;
  comp.attack.value = 0.008;
  comp.release.value = 0.25;
  master.connect(lowCut).connect(tone).connect(comp).connect(c.destination);
  dry = master;
  bright = c.createGain();
  bright.gain.value = master.gain.value;
  bright.connect(comp);
  loadRecordings(c);

  // table-in-a-room: short, dark convolution tail, lowpassed again before the master
  const conv = c.createConvolver();
  conv.buffer = roomImpulse(c, 0.42);
  const dark = c.createBiquadFilter();
  dark.type = 'lowpass';
  dark.frequency.value = 2800;
  const wet = c.createGain();
  wet.gain.value = 0.85;
  roomIn = c.createGain();
  roomIn.gain.value = ROOM_SEND;
  roomIn.connect(conv).connect(dark).connect(wet).connect(master);

  // one second of white noise, reused by every burst (random start offset)
  const len = c.sampleRate;
  noise = c.createBuffer(1, len, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

  applyLevels();
}

/** The context and the master input, for the music (./track.ts); null without Web Audio. Follows mute and the master volume. */
export function audioOut(): { ctx: AudioContext; out: AudioNode; noise: AudioBuffer } | null {
  ensureContext();
  return ctx && master && noise ? { ctx, out: master, noise } : null;
}

function roomImpulse(c: AudioContext, seconds: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    let lp2 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // two one-pole lowpasses on the noise: a warm wooden room, not a bright hall
      lp += 0.18 * (Math.random() * 2 - 1 - lp);
      lp2 += 0.3 * (lp - lp2);
      // a few soft early reflections off the table and nearby walls
      const early = i < c.sampleRate * 0.025 && Math.random() < 0.003 ? 0.5 : 0;
      // short fade-in so the tail never clicks
      const fadeIn = Math.min(1, i / (c.sampleRate * 0.004));
      d[i] = (lp2 * 2 + early * (Math.random() - 0.5)) * Math.pow(1 - t, 3.6) * fadeIn;
    }
  }
  return buf;
}

/** Resume on every gesture (iOS may suspend the context); create it on the first one. */
function onGesture() {
  ensureContext();
}
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
  window.addEventListener('keydown', onGesture, { capture: true, passive: true });
  window.addEventListener('touchend', onGesture, { capture: true, passive: true });
}

// ---------------------------------------------------------------------------------------------
// voice management: limits, rate limits, ducking

type Group = 'dice' | 'hand' | 'tap' | 'hit' | 'air' | 'music' | 'ui' | 'money' | 'char' | 'cards' | 'sg';

/** max = concurrent voices, gap = minimum seconds between two starts (closer ones are dropped) */
const GROUPS: Record<Group, { max: number; gap: number }> = {
  dice: { max: 3, gap: 0.025 },
  hand: { max: 2, gap: 0.045 },
  tap: { max: 2, gap: 0.03 },
  hit: { max: 1, gap: 0.08 },
  air: { max: 1, gap: 0.12 },
  music: { max: 2, gap: 0.05 },
  ui: { max: 2, gap: 0.04 },
  money: { max: 2, gap: 0.06 },
  char: { max: 3, gap: 0.05 },
  cards: { max: 6, gap: 0.04 },
  sg: { max: 3, gap: 0.04 },
};

const GROUP_OF: Record<SoundName, Group> = {
  diceHit: 'dice',
  diceRattle: 'dice',
  diceSettle: 'dice',
  diceHand: 'hand',
  hop: 'tap',
  hopLand: 'tap',
  lift: 'tap',
  place: 'tap',
  baseLand: 'tap',
  capture: 'hit',
  crSnap: 'hit',
  crTap: 'tap',
  crWin: 'music',
  crOut: 'music',
  crBubble: 'ui',
  seFire: 'hit',
  seMiss: 'air',
  seHit: 'hit',
  seSunk: 'music',
  seTurn: 'music',
  seWin: 'music',
  seLose: 'music',
  whoosh: 'air',
  goal: 'music',
  yourTurn: 'music',
  finish: 'music',
  gameOver: 'music',
  click: 'ui',
  join: 'ui',
  coins: 'money',
  card: 'air',
  sgAuction: 'hit',
  sgBid: 'ui',
  sgSold: 'music',
  sgBankrupt: 'music',
  sgBuild: 'sg',
  sgIntro: 'music',
  sgCoins: 'sg',
  sgOffer: 'sg',
  sgJail: 'sg',
  sgStep: 'char',
  sgPay: 'sg',
  sgGet: 'sg',
  sgRest: 'sg',
  sgStart: 'sg',
  sgCard: 'sg',
  sgGood: 'sg',
  sgBad: 'sg',
  sgDeal: 'sg',
  riffle: 'cards',
  deal: 'cards',
  heartbeat: 'hit',
  build: 'tap',
  step: 'char',
  cheer: 'char',
  sigh: 'char',
  orClick: 'ui',
  orCard: 'cards',
  orDeal: 'music',
  orTrick: 'music',
  orTurn: 'music',
  orJoin: 'ui',
  orScore: 'music',
  orOver: 'music',
};

/** sounds on the character slider (everything else is SFX) */
const CHARACTER_SOUNDS = new Set<SoundName>(['step', 'cheer', 'sigh', 'sgStep']);

interface ActiveVoice {
  g: GainNode;
  start: number;
  end: number;
}

const active: Record<Group, ActiveVoice[]> = {
  dice: [],
  hand: [],
  tap: [],
  hit: [],
  air: [],
  music: [],
  ui: [],
  money: [],
  char: [],
  cards: [],
  sg: [],
};
const lastStart: Partial<Record<Group, number>> = {};

/** Fade a voice out quickly (voice stealing) without a click. */
function fadeOut(v: ActiveVoice, now: number) {
  const p = v.g.gain;
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now);
  else p.cancelScheduledValues(now);
  p.setTargetAtTime(0, now, 0.012);
  v.end = now;
}

/** Returns false if the sound should be dropped (too soon after the last one of its group). */
function admit(group: Group, t: number, now: number): boolean {
  const cfg = GROUPS[group];
  const last = lastStart[group];
  if (last !== undefined && Math.abs(t - last) < cfg.gap) return false;
  lastStart[group] = t;
  const list = active[group];
  for (let i = list.length - 1; i >= 0; i--) if (list[i].end < now) list.splice(i, 1);
  while (list.length >= cfg.max) fadeOut(list.shift()!, now);
  return true;
}

/** Soft ducking: the more voices ring right now, the quieter a new one starts. */
function duckFactor(now: number): number {
  let n = 0;
  for (const g of Object.keys(active) as Group[]) for (const v of active[g]) if (v.end > now) n++;
  return 1 / (1 + 0.15 * Math.max(0, n - 2));
}

// ---------------------------------------------------------------------------------------------
// building blocks

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** small random spread so repeats never sound robotic */
const vary = (x: number, amount = 0.05) => x * rnd(1 - amount, 1 + amount);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** per-play context handed to every voice */
interface Ctx {
  c: AudioContext;
  t: number;
  /** volume multiplier (already includes random spread) */
  v: number;
  /** pitch factor (±5 %), not applied to musical notes */
  p: number;
  /** round-robin variant 0..2, never the same twice in a row per sound */
  rr: number;
  /** strength 0..1 (from opts, or the sound's default) */
  s: number;
  opts: PlayOptions;
  group: Group;
}

interface Out {
  c: AudioContext;
  node: GainNode;
}

/**
 * A per-sound output: dry to master plus a send into the room, with a short fade-in and a fade-out
 * after `life` seconds (so nothing is ever cut off with a pop). Registers itself with the group's
 * voice limiter and disconnects once the sound is over.
 */
function out(x: Ctx, gain: number, send = 1, life = 0.4): Out {
  const { c, t } = x;
  const now = c.currentTime;
  const level = gain * duckFactor(now);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + 0.003);
  g.gain.setValueAtTime(level, t + life);
  g.gain.linearRampToValueAtTime(0, t + life + 0.04);
  g.connect(dry!);
  const nodes: AudioNode[] = [g];
  if (send > 0) {
    const sg = c.createGain();
    sg.gain.value = send;
    g.connect(sg).connect(roomIn!);
    nodes.push(sg);
  }
  active[x.group].push({ g, start: t, end: t + life + 0.04 });
  setTimeout(cleanup(nodes), Math.max(0, (t - now + life + 0.15) * 1000));
  return { c, node: g };
}

function cleanup(nodes: AudioNode[]) {
  return () => {
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        /* already gone */
      }
    }
  };
}

interface BurstOpts {
  freq: number;
  q?: number;
  type?: BiquadFilterType;
  decay: number;
  gain: number;
  attack?: number;
  /** optional frequency glide target (end of decay) */
  freqTo?: number;
}

/** Filtered noise burst: the basis of every wood tap and click. */
function burst(o: Out, t: number, b: BurstOpts) {
  const { c } = o;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = b.type ?? 'bandpass';
  f.frequency.setValueAtTime(b.freq, t);
  if (b.freqTo) f.frequency.exponentialRampToValueAtTime(b.freqTo, t + b.decay);
  f.Q.value = b.q ?? 1;
  const env = c.createGain();
  const a = b.attack ?? 0.0025;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(b.gain, t + a);
  env.gain.exponentialRampToValueAtTime(0.0001, t + a + b.decay);
  src.connect(f).connect(env).connect(o.node);
  const dur = a + b.decay + 0.03;
  src.start(t, Math.random() * 0.8, dur);
  src.onended = cleanup([src, f, env]);
}

interface ToneOpts {
  freq: number;
  decay: number;
  gain: number;
  attack?: number;
  freqTo?: number;
  glide?: number;
}

/** Decaying sine: resonant wood body, marimba bars. */
function tone(o: Out, t: number, p: ToneOpts) {
  const { c } = o;
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(p.freq, t);
  if (p.freqTo) osc.frequency.exponentialRampToValueAtTime(p.freqTo, t + (p.glide ?? p.decay));
  const env = c.createGain();
  const a = p.attack ?? 0.003;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(p.gain, t + a);
  env.gain.exponentialRampToValueAtTime(0.0001, t + a + p.decay);
  osc.connect(env).connect(o.node);
  osc.start(t);
  osc.stop(t + a + p.decay + 0.03);
  osc.onended = cleanup([osc, env]);
}

/** Soft marimba/kalimba bar: round fundamental, a faint high partial and a felt mallet touch. */
function marimba(o: Out, t: number, freq: number, gain: number, decay = 0.6) {
  const f = freq * rnd(0.998, 1.002);
  tone(o, t, { freq: f, decay, gain, attack: 0.005 });
  tone(o, t, { freq: f * 3.93, decay: decay * 0.12, gain: gain * 0.09, attack: 0.004 });
  tone(o, t, { freq: f * 2, decay: decay * 0.25, gain: gain * 0.07, attack: 0.005 });
  burst(o, t, { freq: Math.min(1400, f * 2), type: 'lowpass', q: 0, decay: 0.012, gain: gain * 0.12, attack: 0.003 });
}

/** Celesta / glass bell: a pure fundamental with quickly fading bright partials and a tiny hammer. */
function bell(o: Out, t: number, freq: number, gain: number, decay = 1.2) {
  const f = freq * rnd(0.998, 1.002);
  tone(o, t, { freq: f, decay, gain, attack: 0.004 });
  tone(o, t, { freq: f * 2, decay: decay * 0.45, gain: gain * 0.3, attack: 0.003 });
  tone(o, t, { freq: f * 3.01, decay: decay * 0.2, gain: gain * 0.12, attack: 0.003 });
  tone(o, t, { freq: f * 4.07, decay: decay * 0.1, gain: gain * 0.07, attack: 0.002 });
  burst(o, t, { freq: Math.min(5000, f * 4), type: 'highpass', q: 0.5, decay: 0.008, gain: gain * 0.08, attack: 0.001 });
}

/** soft air: a filtered noise swell that sweeps from one frequency to another */
function air(o: Out, t: number, from: number, to: number, dur: number, gain: number) {
  burst(o, t, { freq: from, freqTo: to, q: 0.8, decay: dur, gain, attack: dur * 0.35 });
}

/** E minor pentatonic over three octaves, for harp runs and stardust */
const MAGIC = [-5, -2, 0, 2, 5, 7, 10, 12, 14, 17, 19, 22, 24].map((s) => 440 * Math.pow(2, s / 12));

/** Three slightly different wood/felt timbres for the round-robin of piece taps. */
const TAPS = [
  { f: 820, q: 1.3, body: 205 },
  { f: 900, q: 1.5, body: 222 },
  { f: 760, q: 1.2, body: 192 },
];

/** Three dice-face/edge timbres for impacts. */
const DICE = [
  { f: 1, body: 380 },
  { f: 1.07, body: 410 },
  { f: 0.94, body: 355 },
];

// ---------------------------------------------------------------------------------------------
// the sounds

/** semitone offsets -> frequency (A4 = 440) */
const note = (semisFromA4: number) => 440 * Math.pow(2, semisFromA4 / 12);
const C4 = note(-9);
const E4 = note(-5);
const G4 = note(-2);
const A4 = note(0);
const C5 = note(3);
const D5 = note(5);
const E5 = note(7);
const G5 = note(10);

/** goal slots climb a warm pentatonic */
const GOAL_NOTES = [G4, A4, C5, D5];

/** default strength per sound when the caller passes none */
const DEFAULT_STRENGTH: Partial<Record<SoundName, number>> = {
  diceHit: 0.6,
  diceRattle: 0.35,
  diceSettle: 0.3,
  diceHand: 0.5,
};

type Voice = (x: Ctx) => void;

/** a knock on wood: a falling body tone, one overtone, and the contact noise */
function knock(o: Out, t: number, f: number, g: number) {
  tone(o, t, { freq: f, freqTo: f * 0.7, decay: 0.09, gain: 0.5 * g, attack: 0.002 });
  tone(o, t, { freq: f * 2.73, decay: 0.04, gain: 0.14 * g });
  burst(o, t, { freq: 1100, q: 1.4, decay: 0.025, gain: 0.35 * g });
}

function gavel(o: Out, t: number, g: number) {
  knock(o, t, 165, g);
  knock(o, t + 0.006, 410, g * 0.5);
  tone(o, t, { freq: 78, decay: 0.16, gain: 0.4 * g });
}

/** two slightly detuned saws through a lowpass */
function brass(o: Out, t: number, freq: number, dur: number, g: number) {
  const { c } = o;
  for (const cents of [-7, 6]) {
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    osc.detune.value = cents;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.11 * g, t + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + dur);
    osc.connect(lp).connect(env).connect(o.node);
    osc.start(t);
    osc.stop(t + dur + 0.08);
    osc.onended = cleanup([osc, lp, env]);
  }
}

const rendered: Partial<Record<SgSound, AudioBuffer>> = {};

/** plays one of the computed Stadtgold effects (worked out on first use, then kept) */
function sample(name: SgSound): Voice {
  return (x) => {
    const { c, t } = x;
    let buffer = rendered[name];
    if (!buffer) {
      const data = renderSg(name);
      buffer = c.createBuffer(1, data.length, SG_RATE);
      buffer.copyToChannel(data, 0);
      rendered[name] = buffer;
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    const g = c.createGain();
    g.gain.value = 0.7 * x.v;
    src.connect(g).connect(bright!);
    active[x.group].push({ g, start: t, end: t + buffer.duration });
    src.onended = cleanup([src, g]);
    src.start(t);
  };
}

const RECORDINGS = {
  build: buildUrl,
  coins: coinsUrl,
  intro: introUrl,
  start: startUrl,
  step: stepUrl,
};
const recorded: Partial<Record<keyof typeof RECORDINGS, AudioBuffer>> = {};
/** fetched once the audio context exists; a file that fails just stays silent */
function loadRecordings(c: AudioContext) {
  for (const [name, url] of Object.entries(RECORDINGS))
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => c.decodeAudioData(data))
      .then((b) => (recorded[name as keyof typeof RECORDINGS] = b))
      .catch(() => {});
}

/** a recording stretched over `length` seconds: copies of it overlap and cross-fade (each a touch different in pitch), so the repeat is not heard */
function recordLong(x: Parameters<Voice>[0], buffer: AudioBuffer, level: number, length: number, release?: number) {
  const { c, t } = x;
  const fade = Math.min(0.3, buffer.duration * 0.25);
  const hop = buffer.duration - fade;
  const n = Math.ceil((length - fade) / hop);
  for (let i = 0; i < n; i++) {
    const rate = i === 0 ? 1 : 0.96 + ((i * 37) % 9) / 100;
    const len = buffer.duration / rate;
    const s = t + i * hop;
    const e = Math.min(s + len, t + length);
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = c.createGain();
    const v = level * x.v;
    const last = e >= t + length - 1e-3;
    g.gain.setValueAtTime(i === 0 ? v : 0, s);
    if (i > 0) g.gain.linearRampToValueAtTime(v, s + fade);
    const out = last ? (release ?? Math.min(0.25, length * 0.35)) : fade;
    const from = Math.max(s + (i > 0 ? fade : 0), e - out);
    g.gain.setValueAtTime(v, from);
    if (last && release) {
      // dies away like a room would, instead of running into a wall
      g.gain.setTargetAtTime(0, from, (e - from) / 4);
      g.gain.linearRampToValueAtTime(0, e);
    } else g.gain.linearRampToValueAtTime(0, e);
    src.connect(g).connect(bright!);
    active[x.group].push({ g, start: s, end: e });
    src.onended = cleanup([src, g]);
    src.start(s);
    src.stop(e);
  }
}

/** plays a recording at the given loudness; `length` fades it out after that many seconds (`release`: how long that fade takes) */
function record(x: Parameters<Voice>[0], name: keyof typeof RECORDINGS, level: number, rate = 1, length?: number, release?: number) {
  const buffer = recorded[name];
  if (!buffer) return;
  if (length && length > buffer.duration / rate + 0.05) return recordLong(x, buffer, level, length, release);
  const { c, t } = x;
  const src = c.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = c.createGain();
  g.gain.value = level * x.v;
  let end = t + buffer.duration / rate;
  if (length) {
    // exactly as long as asked: a longer job repeats the recording, a shorter one is cut off softly
    const tail = release ?? Math.min(0.25, length * 0.35);
    g.gain.setValueAtTime(level * x.v, t + length - tail);
    if (release) g.gain.setTargetAtTime(0, t + length - tail, tail / 4);
    else g.gain.linearRampToValueAtTime(0, t + length);
    end = t + length;
  }
  src.connect(g).connect(bright!);
  active[x.group].push({ g, start: t, end });
  src.onended = cleanup([src, g]);
  src.start(t);
  src.stop(end);
}

/** one soft, slightly deep footfall for every figure (the pitch of the hop out of the cell), a hair uneven */
const stepVoice: Voice = (x) => record(x, 'step', 0.14, 0.9 * rnd(0.98, 1.02));

const VOICES: Record<SoundName, Voice> = {
  // rings out a little past the building itself and dies away softly
  sgBuild: (x) => record(x, 'build', 0.85, 1, x.opts.length && x.opts.length + 0.6, 0.8),
  sgIntro: (x) => record(x, 'intro', 0.75),
  sgCoins: (x) => record(x, 'coins', 0.45),
  sgOffer: sample('offer'),
  sgJail: sample('jail'),
  sgStep: stepVoice,
  sgPay: sample('pay'),
  sgGet: sample('get'),
  sgRest: sample('rest'),
  sgStart: (x) => record(x, 'start', 1.3),
  sgCard: sample('card'),
  sgGood: sample('good'),
  sgBad: sample('bad'),
  sgDeal: sample('deal'),
  sgAuction(x) {
    const o = out(x, 0.2 * x.v, 0.8, 0.8);
    gavel(o, x.t, 1);
    gavel(o, x.t + 0.28, 1);
  },
  sgBid(x) {
    const o = out(x, 0.13 * x.v, 0.3, 0.2);
    knock(o, x.t, 520 * x.p, 0.7);
  },
  sgSold(x) {
    const { t } = x;
    const o = out(x, 0.19 * x.v, 0.8, 1.3);
    gavel(o, t, 1.3);
    [523, 784].forEach((f) => brass(o, t + 0.2, f, 0.18, 1));
    [659, 1047].forEach((f) => brass(o, t + 0.42, f, 0.7, 1));
  },
  sgBankrupt(x) {
    const { t } = x;
    const o = out(x, 0.18 * x.v, 0.9, 2.5);
    [311, 294, 277].forEach((f, i) => brass(o, t + i * 0.34, f, 0.3, 1.2));
    brass(o, t + 1.02, 262, 1.1, 1.3);
    knock(o, t + 2.1, 110, 0.8);
  },
  diceHit(x) {
    // die bouncing on wood: hard hits are loud, bright and a bit longer; soft ones dull and short
    const { t, p, s } = x;
    const k = DICE[x.rr];
    const o = out(x, (0.05 + 0.4 * Math.pow(s, 1.3)) * x.v, 0.5 + 0.6 * s, 0.25);
    burst(o, t, {
      freq: (1000 + 2400 * s) * k.f * p,
      q: 1.3,
      decay: 0.012 + 0.03 * s,
      gain: 0.35 + 0.45 * s,
      attack: 0.0015 + (1 - s) * 0.003,
    });
    burst(o, t, { freq: k.body * p, q: 2, decay: 0.03 + 0.04 * s, gain: 0.65 });
    tone(o, t, { freq: vary(190, 0.04) * p, decay: 0.03 + 0.05 * s, gain: 0.25 * s });
  },
  diceRattle(x) {
    // edge tumble: a small, soft click
    const { t, p, s } = x;
    const k = DICE[x.rr];
    const o = out(x, (0.03 + 0.13 * s) * x.v, 0.4, 0.15);
    burst(o, t, { freq: (1200 + 1300 * s) * k.f * p, q: 1.8, decay: 0.01 + 0.012 * s, gain: 0.7, attack: 0.002 });
    burst(o, t, { freq: k.body * 1.3 * p, q: 2, decay: 0.02, gain: 0.35 });
  },
  diceSettle(x) {
    // tiny soft knock as it rocks onto its face
    const { t, p, s } = x;
    const o = out(x, (0.06 + 0.08 * s) * x.v, 0.5, 0.2);
    burst(o, t, { freq: 950 * p, q: 1.5, decay: 0.022, gain: 0.6, attack: 0.003 });
    tone(o, t, { freq: 300 * p, decay: 0.04, gain: 0.35 });
    burst(o, t + rnd(0.04, 0.06), { freq: 1100 * p, q: 1.8, decay: 0.015, gain: 0.25, attack: 0.003 });
  },
  diceHand(x) {
    // die knocking in a closed hand: muffled, low, short
    const { t, p, s } = x;
    const o = out(x, (0.04 + 0.12 * s) * x.v, 0.25, 0.15);
    burst(o, t, { freq: (650 + 450 * s) * p, type: 'lowpass', q: 0, decay: 0.022 + 0.015 * s, gain: 0.8, attack: 0.003 });
    tone(o, t, { freq: vary(260, 0.06) * p, decay: 0.025, gain: 0.2 });
    if (s > 0.35) {
      burst(o, t + rnd(0.018, 0.035), { freq: 800 * p, type: 'lowpass', q: 0, decay: 0.018, gain: 0.4 * s, attack: 0.003 });
    }
  },
  hop(x) {
    // felt-bottom piece touching a wooden board: soft muted tap
    const { t, p } = x;
    const k = TAPS[x.rr];
    const o = out(x, 0.15 * x.v, 0.45, 0.2);
    burst(o, t, { freq: k.f * p, q: k.q, decay: 0.024, gain: 0.5, attack: 0.003 });
    burst(o, t, { freq: 420 * p, type: 'lowpass', q: 0, decay: 0.035, gain: 0.7, attack: 0.003 });
    tone(o, t, { freq: k.body * p, decay: 0.04, gain: 0.3 });
  },
  hopLand(x) {
    // final step: same tap, a bit fuller and rounder
    const { t, p } = x;
    const k = TAPS[x.rr];
    const o = out(x, 0.22 * x.v, 0.65, 0.3);
    burst(o, t, { freq: k.f * 0.9 * p, q: k.q, decay: 0.03, gain: 0.5, attack: 0.003 });
    burst(o, t, { freq: 300 * p, type: 'lowpass', q: 0, decay: 0.065, gain: 0.9, attack: 0.004 });
    tone(o, t, { freq: k.body * 0.78 * p, decay: 0.08, gain: 0.45 });
  },
  lift(x) {
    // the piece leaves the base: a whisper of wood and air
    const { t, p } = x;
    const o = out(x, 0.07 * x.v, 0.4, 0.25);
    burst(o, t, { freq: 1300 * p, q: 2.5, decay: 0.018, gain: 0.6, attack: 0.003 });
    burst(o, t + 0.02, { freq: 700, freqTo: 1200, q: 0.7, decay: 0.14, gain: 0.12, attack: 0.05 });
  },
  place(x) {
    const { t, p } = x;
    const k = TAPS[x.rr];
    const o = out(x, 0.2 * x.v, 0.6, 0.3);
    burst(o, t, { freq: k.f * 0.95 * p, q: k.q, decay: 0.03, gain: 0.5, attack: 0.003 });
    burst(o, t, { freq: 280 * p, type: 'lowpass', q: 0, decay: 0.07, gain: 0.9, attack: 0.004 });
    tone(o, t, { freq: k.body * 0.8 * p, decay: 0.08, gain: 0.4 });
  },
  seFire(x) {
    // a missile leaves the rail: a hiss of ignition, a rising rocket roar and a trail of air
    const { t, p } = x;
    const o = out(x, 0.2 * x.v, 0.9, 1.3);
    burst(o, t, { freq: 4200 * p, type: 'highpass', q: 0.5, decay: 0.05, gain: 0.5, attack: 0.001 });
    burst(o, t, { freq: 250 * p, freqTo: 1100 * p, q: 0.7, decay: 0.9, gain: 0.55, attack: 0.08 });
    burst(o, t + 0.05, { freq: 900 * p, freqTo: 4200 * p, q: 0.9, decay: 0.7, gain: 0.3, attack: 0.25 });
    tone(o, t, { freq: 70 * p, freqTo: 110 * p, glide: 0.8, decay: 0.9, gain: 0.5, attack: 0.05 });
  },
  seMiss(x) {
    // the missile hits the water and finds nothing: a heavy splash, the column falling back, bubbles
    const { t, p } = x;
    const o = out(x, 0.3 * x.v, 1.3, 2.4);
    burst(o, t, { freq: 160 * p, type: 'lowpass', q: 0, decay: 0.45, gain: 1, attack: 0.004 });
    tone(o, t, { freq: 150 * p, freqTo: 48 * p, glide: 0.35, decay: 0.5, gain: 0.9, attack: 0.003 });
    burst(o, t, { freq: 1700 * p, freqTo: 260 * p, q: 0.5, decay: 1.1, gain: 0.8, attack: 0.025 });
    burst(o, t + 0.12, { freq: 3600 * p, type: 'highpass', q: 0.4, decay: 0.8, gain: 0.22, attack: 0.1 });
    burst(o, t + 0.5, { freq: 900 * p, freqTo: 300 * p, q: 0.6, decay: 0.9, gain: 0.25, attack: 0.2 });
    for (let i = 0; i < 9; i++) tone(o, t + 0.25 + i * 0.09 + Math.random() * 0.06, { freq: (300 + Math.random() * 500) * p, freqTo: (700 + Math.random() * 700) * p, glide: 0.06, decay: 0.07, gain: 0.16 - i * 0.012, attack: 0.004 });
  },
  seHit(x) {
    // a missile detonating on a steel hull: the shock, a roaring fireball, the hull ringing, debris raining down
    const { t, p } = x;
    const o = out(x, 0.38 * x.v, 1.1, 2.6);
    burst(o, t, { freq: 5000 * p, type: 'highpass', q: 0.4, decay: 0.09, gain: 1, attack: 0.0005 });
    burst(o, t, { freq: 700 * p, freqTo: 110 * p, type: 'lowpass', q: 0.3, decay: 1.2, gain: 1.2, attack: 0.002 });
    tone(o, t, { freq: 82 * p, freqTo: 26 * p, glide: 0.9, decay: 1.4, gain: 1.3, attack: 0.002 });
    burst(o, t + 0.04, { freq: 420 * p, q: 0.6, decay: 1.4, gain: 0.35, attack: 0.18 });
    for (const [f, d, g] of [[310, 0.9, 0.1], [523, 0.7, 0.08], [811, 0.5, 0.06], [1190, 0.4, 0.05]] as const) tone(o, t + 0.01, { freq: f * p, decay: d, gain: g, attack: 0.002 });
    for (let i = 0; i < 16; i++) burst(o, t + 0.12 + i * 0.05 + Math.random() * 0.04, { freq: (1800 + Math.random() * 4200) * p, type: 'highpass', q: 1.2, decay: 0.025, gain: Math.max(0.05, 0.4 - i * 0.022), attack: 0.001 });
  },
  seSunk(x) {
    // a double blast, then the ship dies: the hull groans and creaks, water thunders in, the last bubbles, a dull thud on the seabed
    const { t, p } = x;
    const o = out(x, 0.38 * x.v, 1.3, 5.2);
    burst(o, t, { freq: 5000 * p, type: 'highpass', q: 0.4, decay: 0.1, gain: 1, attack: 0.0005 });
    burst(o, t, { freq: 650 * p, freqTo: 90 * p, type: 'lowpass', q: 0.3, decay: 1.5, gain: 1.3, attack: 0.002 });
    tone(o, t, { freq: 76 * p, freqTo: 24 * p, glide: 1.1, decay: 1.6, gain: 1.4, attack: 0.002 });
    burst(o, t + 0.5, { freq: 5000 * p, type: 'highpass', q: 0.4, decay: 0.08, gain: 0.7, attack: 0.0005 });
    burst(o, t + 0.5, { freq: 500 * p, freqTo: 80 * p, type: 'lowpass', q: 0.3, decay: 1.2, gain: 1, attack: 0.002 });
    tone(o, t + 0.5, { freq: 64 * p, freqTo: 22 * p, glide: 1, decay: 1.3, gain: 1, attack: 0.002 });
    for (let i = 0; i < 20; i++) burst(o, t + 0.15 + i * 0.06 + Math.random() * 0.05, { freq: (1500 + Math.random() * 4000) * p, type: 'highpass', q: 1.2, decay: 0.025, gain: Math.max(0.05, 0.35 - i * 0.015), attack: 0.001 });
    // the groan of tortured steel: two detuned low tones sliding down, plus creaks
    tone(o, t + 0.9, { freq: 96 * p, freqTo: 31 * p, glide: 2.8, decay: 3, gain: 0.5, attack: 0.4 });
    tone(o, t + 0.9, { freq: 101 * p, freqTo: 33 * p, glide: 2.8, decay: 3, gain: 0.45, attack: 0.4 });
    tone(o, t + 1.1, { freq: 210 * p, freqTo: 70 * p, glide: 2.4, decay: 2.6, gain: 0.14, attack: 0.5 });
    for (const [d, f, to] of [[1.0, 720, 330], [1.7, 540, 250], [2.4, 430, 190]] as const) burst(o, t + d, { freq: f * p, freqTo: to * p, q: 14, decay: 0.55, gain: 0.45, attack: 0.12 });
    // the sea comes in
    burst(o, t + 0.8, { freq: 700 * p, freqTo: 180 * p, q: 0.6, decay: 3, gain: 0.5, attack: 0.9 });
    for (let i = 0; i < 18; i++) tone(o, t + 1.2 + i * 0.12 + Math.random() * 0.08, { freq: (260 + Math.random() * 400) * p, freqTo: (600 + Math.random() * 600) * p, glide: 0.07, decay: 0.08, gain: 0.15, attack: 0.004 });
    tone(o, t + 3.7, { freq: 60 * p, freqTo: 30 * p, glide: 0.3, decay: 0.5, gain: 0.7, attack: 0.004 });
    burst(o, t + 3.7, { freq: 140 * p, type: 'lowpass', q: 0, decay: 0.4, gain: 0.8, attack: 0.004 });
  },
  seTurn(x) {
    // a sonar ping with its echo
    const o = out(x, 0.1 * x.v, 1.5, 2.2);
    const f = 1320 * x.p;
    tone(o, x.t, { freq: f, decay: 1.1, gain: 1, attack: 0.006 });
    tone(o, x.t, { freq: f * 2, decay: 0.3, gain: 0.12, attack: 0.004 });
    tone(o, x.t + 0.5, { freq: f, decay: 0.8, gain: 0.3, attack: 0.01 });
    tone(o, x.t + 0.95, { freq: f, decay: 0.6, gain: 0.12, attack: 0.01 });
  },
  seWin(x) {
    // a brass-like fanfare of bells over a low horn, a big chord at the end
    const o = out(x, 0.14 * x.v, 1.4, 3);
    [C4, G4, C5, E5, G5].forEach((f, i) => bell(o, x.t + i * 0.11, f, 0.7, 0.9));
    const end = x.t + 0.7;
    [C4, E4, G4, C5, E5].forEach((f, i) => bell(o, end + i * 0.015, f, 1, 2));
    tone(o, x.t, { freq: 131 * x.p, decay: 1.8, gain: 0.5, attack: 0.08 });
    tone(o, end, { freq: 98 * x.p, decay: 2.2, gain: 0.5, attack: 0.05 });
  },
  seLose(x) {
    // the horn goes low and the sea closes over it
    const o = out(x, 0.13 * x.v, 1.2, 3);
    [G4, E4, C4].forEach((f, i) => marimba(o, x.t + 0.1 + i * 0.3, f * 0.5, 0.9, 0.9));
    tone(o, x.t, { freq: 110 * x.p, freqTo: 46 * x.p, glide: 2, decay: 2.4, gain: 0.55, attack: 0.05 });
    air(o, x.t + 0.3, 900 * x.p, 200 * x.p, 2, 0.12);
  },
  crSnap(x) {
    // a real bite: a hard plastic clack, a crunchy crush of the teeth, a heavy body thud and a rattle after it
    const { t, p } = x;
    const o = out(x, 0.38 * x.v, 0.9, 0.7);
    burst(o, t, { freq: 3400 * p, type: 'highpass', q: 0.6, decay: 0.012, gain: 1, attack: 0.0006 });
    burst(o, t, { freq: 1800 * p, q: 0.9, decay: 0.035, gain: 0.9, attack: 0.001 });
    burst(o, t + 0.012, { freq: 900 * p, q: 0.7, decay: 0.07, gain: 0.7, attack: 0.002 });
    burst(o, t + 0.03, { freq: 4200 * p, type: 'highpass', q: 0.8, decay: 0.05, gain: 0.35, attack: 0.002 });
    tone(o, t, { freq: 520 * p, freqTo: 300 * p, glide: 0.1, decay: 0.11, gain: 0.6, attack: 0.001 });
    tone(o, t, { freq: 140 * p, freqTo: 80 * p, glide: 0.16, decay: 0.24, gain: 0.95, attack: 0.002 });
    for (const [d, f, g] of [[0.08, 2700, 0.4], [0.12, 2300, 0.28], [0.17, 3000, 0.2], [0.21, 2500, 0.12]] as const)
      burst(o, t + d, { freq: f * p, q: 2.4, decay: 0.02, gain: g, attack: 0.001 });
  },
  crTap(x) {
    // a fingertip pushing a rubbery plastic tooth: a soft thud, a small click and a short squeak
    const { t, p } = x;
    const o = out(x, 0.2 * x.v, 0.5, 0.3);
    burst(o, t, { freq: 320 * p, type: 'lowpass', q: 0, decay: 0.06, gain: 0.9, attack: 0.004 });
    burst(o, t + 0.01, { freq: 2100 * p, q: 3, decay: 0.014, gain: 0.5, attack: 0.001 });
    tone(o, t, { freq: 210 * p, freqTo: 150 * p, glide: 0.07, decay: 0.09, gain: 0.55, attack: 0.003 });
    tone(o, t + 0.015, { freq: 1500 * p, freqTo: 1050 * p, glide: 0.05, decay: 0.06, gain: 0.1, attack: 0.004 });
  },
  crWin(x) {
    // a bright splash: bubbles rising, then a marimba run up the pentatonic and a warm chord
    const o = out(x, 0.12 * x.v, 1.4, 2.2);
    [C4, E4, G4, C5, E5, G5].forEach((f, i) => marimba(o, x.t + i * 0.08, f, 0.7, 0.45 + i * 0.05));
    const end = x.t + 0.62;
    [C4, G4, C5, E5].forEach((f, i) => marimba(o, end + i * 0.012, f, 1.1, i === 0 ? 0.5 : 0.55));
    for (let i = 0; i < 5; i++) tone(o, x.t + 0.05 + i * 0.13, { freq: (700 + i * 140) * x.p, freqTo: (1100 + i * 170) * x.p, glide: 0.07, decay: 0.08, gain: 0.12, attack: 0.004 });
  },
  crOut(x) {
    // a sad slide down, a soft low thud
    const o = out(x, 0.11 * x.v, 1.1, 1.4);
    [G4, E4, C4].forEach((f, i) => marimba(o, x.t + 0.12 + i * 0.16, f, 0.6, 0.45));
    tone(o, x.t, { freq: 130 * x.p, freqTo: 70 * x.p, glide: 0.2, decay: 0.3, gain: 0.5, attack: 0.003 });
  },
  crBubble(x) {
    // one small bubble: a sine that rises quickly and pops off
    const o = out(x, 0.05 * x.v, 0.5, 0.2);
    const f = (480 + Math.random() * 520) * x.p;
    tone(o, x.t, { freq: f, freqTo: f * 1.7, glide: 0.06, decay: 0.07, gain: 0.8, attack: 0.004 });
  },
  capture(x) {
    // gentle wooden "bonk": round body with a slight downward glide, soft contact
    const { t, p } = x;
    const o = out(x, 0.24 * x.v, 0.7, 0.4);
    const f = 290 * p;
    tone(o, t, { freq: f, freqTo: f * 0.78, glide: 0.1, decay: 0.15, gain: 0.6, attack: 0.004 });
    tone(o, t, { freq: f * 2.4, decay: 0.04, gain: 0.1, attack: 0.004 });
    burst(o, t, { freq: 550 * p, type: 'lowpass', q: 0, decay: 0.05, gain: 0.55, attack: 0.004 });
    burst(o, t, { freq: 1200 * p, q: 1.4, decay: 0.018, gain: 0.18, attack: 0.003 });
  },
  whoosh(x) {
    // light, airy swish (low band, slow attack)
    const { c, t, p } = x;
    const dur = 0.45;
    const o = out(x, 0.07 * x.v, 0.6, dur + 0.05);
    const src = c.createBufferSource();
    src.buffer = noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.7;
    f.frequency.setValueAtTime(350 * p, t);
    f.frequency.exponentialRampToValueAtTime(1100 * p, t + dur * 0.45);
    f.frequency.exponentialRampToValueAtTime(320 * p, t + dur);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(1, t + dur * 0.42);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(env).connect(o.node);
    src.start(t, Math.random() * 0.4, dur + 0.03);
    src.onended = cleanup([src, f, env]);
  },
  baseLand(x) {
    // soft landing tap in the base, with a tiny second bounce
    const { t, p } = x;
    const k = TAPS[x.rr];
    const o = out(x, 0.17 * x.v, 0.55, 0.3);
    burst(o, t, { freq: k.f * 0.95 * p, q: k.q, decay: 0.028, gain: 0.5, attack: 0.003 });
    burst(o, t, { freq: 320 * p, type: 'lowpass', q: 0, decay: 0.05, gain: 0.8, attack: 0.004 });
    tone(o, t, { freq: k.body * 0.85 * p, decay: 0.06, gain: 0.35 });
    burst(o, t + rnd(0.07, 0.09), { freq: k.f * p, q: k.q, decay: 0.02, gain: 0.2, attack: 0.003 });
  },
  goal(x) {
    const o = out(x, 0.15 * x.v, 1.2, 0.9);
    const n = GOAL_NOTES[Math.max(0, Math.min(3, x.opts.note ?? 0))];
    marimba(o, x.t, n, 0.9, 0.6);
  },
  yourTurn(x) {
    const o = out(x, 0.11 * x.v, 1.2, 0.9);
    marimba(o, x.t, A4, 0.8, 0.45);
    marimba(o, x.t + 0.12, D5, 0.85, 0.6);
  },
  finish(x) {
    const o = out(x, 0.12 * x.v, 1.3, 1.3);
    [G4, C5, E5, G5].forEach((f, i) => marimba(o, x.t + i * 0.09, f, 0.8, 0.5 + i * 0.1));
  },
  gameOver(x) {
    const o = out(x, 0.11 * x.v, 1.4, 2.2);
    [G4, C5, E5, G5].forEach((f, i) => marimba(o, x.t + i * 0.11, f, 0.75, 0.45));
    // warm closing chord with a low root
    const end = x.t + 0.5;
    [C4, C5, E5, G5].forEach((f, i) => marimba(o, end + i * 0.015, f, i === 0 ? 0.55 : 0.6, 1.2));
  },
  click(x) {
    // soft wooden UI tick
    const { t, p } = x;
    const o = out(x, 0.05 * x.v, 0.2, 0.1);
    burst(o, t, { freq: 1500 * p, q: 2, decay: 0.012, gain: 0.8, attack: 0.002 });
    burst(o, t, { freq: 600 * p, q: 2, decay: 0.018, gain: 0.5 });
  },
  coins(x) {
    // a few small coins clinking onto felt; more coins for bigger amounts
    const { t, s } = x;
    const n = 2 + Math.round(s * 5);
    const o = out(x, 0.07 * x.v, 0.7, 0.25 + n * 0.06);
    for (let i = 0; i < n; i++) {
      const ti = t + i * rnd(0.035, 0.07);
      const f = rnd(3200, 4600);
      tone(o, ti, { freq: f, decay: 0.09, gain: 0.35 });
      tone(o, ti, { freq: f * 1.47, decay: 0.05, gain: 0.15 });
      burst(o, ti, { freq: 5200, q: 2, decay: 0.01, gain: 0.3 });
    }
  },
  card(x) {
    // paper card sliding off the stack and flipping
    const { t, p } = x;
    const o = out(x, 0.08 * x.v, 0.4, 0.3);
    burst(o, t, { freq: 2600 * p, freqTo: 4200 * p, q: 0.8, decay: 0.14, gain: 0.5, attack: 0.03 });
    burst(o, t + 0.16, { freq: 1800 * p, q: 1, decay: 0.03, gain: 0.4 });
  },
  riffle(x) {
    // two halves of a deck flicked back together: a quick run of paper clicks that speeds up and
    // slows down, then the soft thump of the halves being squared up
    const { t, p } = x;
    const o = out(x, 0.07 * x.v, 0.35, 0.75);
    const n = 26;
    let at = t;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      at += 0.012 + 0.018 * Math.pow(Math.abs(u - 0.45) * 2, 2) + Math.random() * 0.004;
      burst(o, at, { freq: rnd(2600, 4800) * p, q: 1.6, decay: rnd(0.008, 0.016), gain: rnd(0.3, 0.6) * (0.6 + 0.4 * Math.sin(Math.PI * u)) });
    }
    burst(o, at + 0.05, { freq: 900 * p, q: 0.8, decay: 0.05, gain: 0.5, attack: 0.006 });
    burst(o, at + 0.05, { freq: 2400 * p, freqTo: 1500 * p, q: 0.7, decay: 0.08, gain: 0.25, attack: 0.015 });
  },
  heartbeat(x) {
    // lub-dub: two deep thumps, the second a little softer; louder and lower the closer the danger
    const { t, s } = x;
    const o = out(x, (0.45 + 0.35 * s) * x.v, 0.15, 0.6);
    tone(o, t, { freq: 66 - 8 * s, freqTo: 40, glide: 0.12, decay: 0.16, gain: 1, attack: 0.006 });
    burst(o, t, { type: 'lowpass', freq: 160, decay: 0.07, gain: 0.5 });
    tone(o, t + 0.21, { freq: 58 - 8 * s, freqTo: 36, glide: 0.12, decay: 0.14, gain: 0.72, attack: 0.006 });
    burst(o, t + 0.21, { type: 'lowpass', freq: 140, decay: 0.06, gain: 0.35 });
  },
  deal(x) {
    // a card flicked off the pile (airy swish), then landing softly
    const { t, p } = x;
    const o = out(x, 0.06 * x.v, 0.35, 0.75);
    burst(o, t, { freq: 2000 * p, freqTo: 3800 * p, q: 0.9, decay: 0.09, gain: 0.45, attack: 0.012 });
    burst(o, t + 0.6, { freq: 1500 * p, q: 0.9, decay: 0.035, gain: 0.35, attack: 0.004 });
  },
  build(x) {
    // small wooden house set onto the board (hotel: heavier, lower)
    const { t, p } = x;
    const hotel = (x.opts.note ?? 0) === 1;
    const k = TAPS[x.rr];
    const o = out(x, (hotel ? 0.2 : 0.16) * x.v, 0.6, 0.3);
    burst(o, t, { freq: k.f * (hotel ? 0.75 : 1.05) * p, q: k.q, decay: 0.03, gain: 0.6 });
    tone(o, t, { freq: k.body * (hotel ? 0.7 : 1.1) * p, decay: 0.07, gain: 0.4 });
    burst(o, t + 0.06, { freq: k.f * 1.2 * p, q: k.q, decay: 0.015, gain: 0.18 });
  },
  step(x) {
    // footstep flavoured by the character's voice family
    const { t, p } = x;
    const fam = VOICE_FAMILIES[x.opts.note ?? 0] ?? 'tap';
    const o = out(x, 0.05 * x.v, 0.4, 0.15);
    switch (fam) {
      case 'heavy':
        burst(o, t, { freq: 260 * p, type: 'lowpass', q: 0, decay: 0.06, gain: 0.9 });
        break;
      case 'mech':
        burst(o, t, { freq: 2400 * p, q: 6, decay: 0.02, gain: 0.5 });
        tone(o, t, { freq: 620 * p, decay: 0.03, gain: 0.2 });
        break;
      case 'glass':
        tone(o, t, { freq: 1900 * p, decay: 0.06, gain: 0.3 });
        break;
      case 'air':
        burst(o, t, { freq: 700 * p, q: 0.7, decay: 0.12, gain: 0.25, attack: 0.04 });
        break;
      case 'engine':
        tone(o, t, { freq: 90 * p, freqTo: 110 * p, decay: 0.1, gain: 0.35 });
        break;
      case 'slither':
        burst(o, t, { freq: 3800 * p, type: 'highpass', q: 0, decay: 0.08, gain: 0.15, attack: 0.03 });
        break;
      case 'squeak':
        tone(o, t, { freq: 1300 * p, freqTo: 1700 * p, glide: 0.05, decay: 0.07, gain: 0.25 });
        break;
      case 'hop':
        burst(o, t, { freq: 420 * p, type: 'lowpass', q: 0, decay: 0.05, gain: 0.7 });
        tone(o, t, { freq: 180 * p, decay: 0.05, gain: 0.3 });
        break;
      default:
        burst(o, t, { freq: 900 * p, q: 1.4, decay: 0.02, gain: 0.5 });
    }
  },
  cheer(x) {
    const o = out(x, 0.08 * x.v, 1, 0.7);
    [C5, E5, G5].forEach((f, i) => marimba(o, x.t + i * 0.07, f, 0.7, 0.35));
  },
  sigh(x) {
    const o = out(x, 0.08 * x.v, 1, 0.8);
    marimba(o, x.t, E5, 0.6, 0.4);
    marimba(o, x.t + 0.16, C5, 0.55, 0.55);
  },
  join(x) {
    // soft rounded pop
    const { t, p } = x;
    const o = out(x, 0.09 * x.v, 0.8, 0.3);
    tone(o, t, { freq: 360 * p, freqTo: 600 * p, glide: 0.05, decay: 0.1, gain: 0.8, attack: 0.006 });
  },

  // ---- Orakel ----
  orClick(x) {
    const o = out(x, 0.06 * x.v, 1, 0.5);
    bell(o, x.t, MAGIC[9 + x.rr]!, 0.7, 0.4);
  },
  orCard(x) {
    const { t, p } = x;
    const o = out(x, 0.1 * x.v, 1.1, 0.9);
    air(o, t, 700 * p, 2600 * p, 0.22, 0.5);
    bell(o, t + 0.12, MAGIC[7 + x.rr]!, 0.35, 0.7);
  },
  orDeal(x) {
    // harp run up the pentatonic, then a sparkle on top
    const { t } = x;
    const o = out(x, 0.08 * x.v, 1.4, 1.8);
    air(o, t, 400, 1800, 0.5, 0.25);
    for (let i = 0; i < 9; i++) bell(o, t + i * 0.055, MAGIC[i]!, 0.45 + i * 0.03, 0.9);
    bell(o, t + 0.55, MAGIC[11]!, 0.4, 1);
  },
  orTrick(x) {
    // a rolled E minor bell chord over a warm low tone
    const { t } = x;
    const o = out(x, 0.11 * x.v, 1.4, 1.8);
    tone(o, t, { freq: MAGIC[0]! / 2, decay: 1.2, gain: 0.35, attack: 0.02 });
    [5, 6, 8, 10].forEach((k, i) => bell(o, t + i * 0.05, MAGIC[k]!, 0.6, 1.3));
  },
  orTurn(x) {
    // rising celesta arpeggio and a shimmer tail
    const { t } = x;
    const o = out(x, 0.12 * x.v, 1.5, 2);
    [5, 6, 8, 10].forEach((k, i) => bell(o, t + i * 0.1, MAGIC[k]!, 0.75, 1.1));
    for (let i = 0; i < 6; i++) bell(o, t + 0.45 + i * 0.07, MAGIC[12 - (i % 3)]!, 0.18, 0.5);
  },
  orJoin(x) {
    // a candle catches: a soft "fwoomp" and one warm bell
    const { t, p } = x;
    const o = out(x, 0.1 * x.v, 1.1, 1.2);
    burst(o, t, { freq: 260 * p, freqTo: 1400 * p, type: 'lowpass', q: 0.4, decay: 0.32, gain: 0.7, attack: 0.07 });
    bell(o, t + 0.16, MAGIC[5 + x.rr]!, 0.6, 1);
  },
  orScore(x) {
    // stardust: little bells falling down the scale
    const { t } = x;
    const o = out(x, 0.08 * x.v, 1.4, 1.8);
    for (let i = 0; i < 10; i++) bell(o, t + i * rnd(0.05, 0.08), MAGIC[12 - i]!, 0.3 + rnd(0, 0.2), 0.6);
  },
  orOver(x) {
    // a big bell chord that blooms: low E, then E minor turning to E major at the top
    const { t } = x;
    const o = out(x, 0.11 * x.v, 1.6, 3.2);
    tone(o, t, { freq: MAGIC[0]! / 2, decay: 2.6, gain: 0.4, attack: 0.05 });
    [0, 2, 5, 7, 10].forEach((k, i) => bell(o, t + i * 0.12, MAGIC[k]!, 0.6, 2));
    bell(o, t + 0.75, note(11), 0.55, 2.2); // G#5: the bright turn
    bell(o, t + 0.85, MAGIC[10]!, 0.5, 2.2);
  },
};

/** last round-robin variant per sound */
const lastVariant: Partial<Record<SoundName, number>> = {};

function nextVariant(name: SoundName): number {
  const last = lastVariant[name] ?? 0;
  const v = (last + 1 + Math.floor(Math.random() * 2)) % 3;
  lastVariant[name] = v;
  return v;
}

/** Play a sound now (or after opts.delay seconds). Silently does nothing until audio is unlocked. */
export function play(name: SoundName, opts: PlayOptions = {}) {
  if (muted || !ctx || !noise || ctx.state !== 'running') return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const now = ctx.currentTime;
  const t = now + 0.005 + Math.max(0, opts.delay ?? 0);
  const group = GROUP_OF[name];
  if (!admit(group, t, now)) return;
  try {
    VOICES[name]({
      c: ctx,
      t,
      v: Math.max(0, opts.volume ?? 1) * (CHARACTER_SOUNDS.has(name) ? volumes.character : volumes.sfx) * rnd(0.88, 1.12),
      p: rnd(0.95, 1.05),
      rr: nextVariant(name),
      s: clamp01(opts.strength ?? DEFAULT_STRENGTH[name] ?? 0.5),
      opts,
      group,
    });
  } catch {
    /* never let a sound break the game */
  }
}
