// Parts of the room layer that every game shares: constants, dependency injection, request
// validation and the interface a per-game module has to implement (see mensch.ts, stadtgold.ts).

import type { Rng } from '../stadtgold/rng';
import type { ErrorCode, GameId, RoomInfo, ServerMessage } from '../protocol';
import type { GameState } from '../mensch/types';
import type { SgSeat } from '../protocol';
import type * as SG from '../stadtgold';
import type * as FB from '../farbblitz';
import type { FbSeat } from '../protocol';
import type * as HP from '../hoppel';
import type * as OR from '../orakel';

export const MAX_NAME_LENGTH = 20;
/** Letters only, without look-alikes (I, L, O). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;

export const DELAYS = {
  botRoll: 700, // bot rolls this long after its turn starts
  botMove: 2600, // bot moves this long after its roll (its die is picked up, thrown and lands first)
  takeover: 45_000, // a human who is gone this long is played by a bot, at the bots' pace, until they are back
  emptyRoom: 10 * 60_000, // rooms without connected humans are deleted after this
  fbBot: 1100, // Farbblitz: a bot plays this long after the table has shown the last move
  fbCallGrace: 2000, // Farbblitz: who forgot to call cannot be caught for this long after the table has shown the card
  fbCatch: 2800, // Farbblitz: a bot catches a player who forgot to call after this
  hpBot: 900, // Hoppelstumpf: a bot draws / hops this long after the table has shown the last move
  crBot: 1500, // Crocodoc: a bot presses a tooth this long after the table has shown the last move
  seBot: 1400, // Seeschlacht: a bot places / shoots this long after the table has shown the last move
  ecBot: 1300, // Eichhörnchenalarm: a bot rolls / pulls this long after the table has shown the last move
  zwBot: 1400, // Zinnenwacht: a bot rolls / moves this long after the table has shown the last move
  orBot: 380, // Orakel: a bot bids / plays this long after the table has shown the last move
  wkBot: 900, // Wolkenkurbel: a bot moves this long after the table has shown the last move
  dbBot: 1600, // Donnerbalken: a bot moves this long after the table has shown the last move, pointing first
};

export type TimerHandle = unknown;

export interface RoomDeps {
  /** uniform integer 1..6 (Mensch) */
  rollDie(): number;
  /** random hex string used for player ids and secrets */
  randomId(bytes: number): string;
  /** random index 0..n-1, used for room codes and bot names */
  randomIndex(n: number): number;
  setTimeout(fn: () => void, ms: number): TimerHandle;
  clearTimeout(handle: TimerHandle): void;
  /** how long a new match waits for everybody to load its table; unset: it does not wait */
  loadTimeoutMs?: number;
  /** clock in ms, used for rate limiting and Stadtgold deadlines (defaults to Date.now) */
  now?(): number;
  /** Stadtgold: source of dice and card shuffles (defaults to a Web Crypto based Rng) */
  sgRng?(): Rng;
}

/** Unbiased random integer in [min, max) from Web Crypto (browsers and Node 20+). */
export function randomInt(min: number, max: number): number {
  const range = max - min;
  const limit = Math.floor(0x1_0000_0000 / range) * range;
  const buf = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return min + (buf[0] % range);
}

function randomHex(bytes: number): string {
  const buf = globalThis.crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const defaultDeps: RoomDeps = {
  rollDie: () => randomInt(1, 7),
  randomId: randomHex,
  randomIndex: (n) => randomInt(0, n),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/** Crypto-based Rng for Stadtgold (inclusive int, Fisher-Yates shuffle). */
export function cryptoRng(): Rng {
  return {
    int: (min, max) => randomInt(min, max + 1),
    shuffle: (a) => {
      const r = [...a];
      for (let i = r.length - 1; i > 0; i--) {
        const j = randomInt(0, i + 1);
        [r[i], r[j]] = [r[j]!, r[i]!];
      }
      return r;
    },
  };
}

export type SendFn = (connId: string, msg: ServerMessage) => void;

export class RequestError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Trims, collapses whitespace, strips control chars, cuts to MAX_NAME_LENGTH. */
export function cleanName(v: unknown): string {
  if (typeof v !== 'string') throw new RequestError('BAD_REQUEST', 'Name fehlt.');
  const name = v
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH)
    .trim();
  if (!name) throw new RequestError('BAD_REQUEST', 'Bitte gib einen Namen ein.');
  return name;
}

export function cleanCode(v: unknown): string {
  if (typeof v !== 'string') throw new RequestError('BAD_REQUEST', 'Raumcode fehlt.');
  const code = v.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) throw new RequestError('ROOM_NOT_FOUND', 'Diesen Raum gibt es nicht.');
  return code;
}

export function cleanString(v: unknown, what: string, max = 64): string {
  if (typeof v !== 'string' || v.length === 0 || v.length > max) {
    throw new RequestError('BAD_REQUEST', `${what} ist ungültig.`);
  }
  return v;
}

// ---------- room shell ----------

/** What every room has, whatever the game. */
export interface RoomBase {
  kind: GameId;
  code: string;
  hostId: string;
  /** playerId → secret (humans only) */
  secrets: Map<string, string>;
  /** playerId → connId for currently connected humans */
  conns: Map<string, string>;
  version: number;
  /** pending deletion because nobody is connected */
  emptyTimer: TimerHandle | null;
}

export interface PendingRoll {
  playerId: string;
  value: number;
}

/** Stadtgold: both values the next roll of `playerId` will show (drawn when the roll became due in `turnId`). */
export interface SgPendingRoll {
  playerId: string;
  turnId: number;
  dice: [number, number];
}

/** Stadtgold part of a snapshot. */
export interface SgSnapshotData {
  seats: SgSeat[];
  settings: SG.Settings;
  /** absent in snapshots written before the Vienna board (= classic) */
  map?: 'classic' | 'vienna';
  game: SG.State | null;
  /** optional for snapshots written before physical dice existed */
  pendingRoll?: SgPendingRoll | null;
}

/**
 * JSON-safe copy of a room, so a host can survive a tab reload. Contains secrets: keep it private.
 * Mensch fields (state, autoplayFor, pendingRoll) are the original format. Stadtgold rooms set
 * `game: 'stadtgold'` and `sg`; their `state` is then just an empty Mensch lobby (placeholder).
 */
export interface RoomSnapshot {
  /** format version */
  v: 1;
  /** id of the current match */
  match?: string;
  /** absent in snapshots written before Stadtgold existed (= 'mensch') */
  game?: GameId;
  code: string;
  hostId: string;
  state: GameState;
  /** playerId → secret (humans only) */
  secrets: Record<string, string>;
  version: number;
  /** id of the disconnected human whose current turn a bot has taken over */
  autoplayFor: string | null;
  /** optional for snapshots written before physical dice existed */
  pendingRoll?: PendingRoll | null;
  sg?: SgSnapshotData;
  /** `mode` absent in snapshots written before modes existed (= classic) */
  fb?: { seats: FbSeat[]; game: FB.State | null; mode?: FB.FbMode };
  hp?: { seats: FbSeat[]; game: HP.State | null; map?: 'stump' | 'bach' | 'schlucht' };
  kr?: { seats: FbSeat[]; game: import('../krone').State | null; lands?: import('../krone').Terrain[]; conquest?: boolean };
  db?: { seats: FbSeat[]; game: import('../donnerbalken').State | null };
  wk?: { seats: FbSeat[]; game: import('../wolkenkurbel').State | null; ship?: boolean };
  or?: { seats: FbSeat[]; game: OR.State | null };
  cr?: { seats: FbSeat[]; game: import('../crocodoc').State | null; animal?: import('../protocol').CrAnimal };
  se?: { seats: FbSeat[]; game: import('../seeschlacht').State | null; level?: import('../seeschlacht').BotLevel };
  ec?: { seats: FbSeat[]; game: import('../eichhoernchen').State | null };
  zw?: { seats: FbSeat[]; game: import('../zinnenwacht').State | null };
  dh?: { seats: FbSeat[]; game: import('../drachenhort').State | null; mode?: import('../drachenhort').Mode };
}

/** What a game module may ask of the manager. */
export interface Host {
  deps: RoomDeps;
  now(): number;
  send(connId: string, msg: ServerMessage): void;
  /** send to everybody connected to the room */
  broadcast(room: RoomBase, msg: ServerMessage): void;
  info(room: RoomBase): RoomInfo;
  /** is this room still the live room under its code (timers use this) */
  isLive(room: RoomBase): boolean;
  /** when a bot moves for a player who is gone: once their time to come back is over, never faster than a real bot */
  standIn(room: RoomBase, id: string, botDelay: number): number;
  /** state changed: bump version, broadcast, reschedule, notify */
  changed(room: RoomBase, events: unknown[]): void;
  requireHost(room: RoomBase, playerId: string): void;
}

/** Everything that differs between games. The manager owns the rest (codes, seats, join, leave, ...). */
export interface GameModule<R extends RoomBase = RoomBase> {
  readonly id: GameId;
  /** Client message types this game handles beyond the shared ones. */
  handles(t: string): boolean;
  handle(room: R, playerId: string, connId: string, msg: Record<string, unknown>): void;

  createRoom(code: string, name: string): { room: R; playerId: string };
  /** throws ALREADY_STARTED / ROOM_FULL */
  assertCanJoin(room: R): void;
  addHuman(room: R, name: string): string;
  hasPlayer(room: R, id: string): boolean;
  /** seats in order, for host handover */
  seats(room: R): { id: string; isBot: boolean }[];
  /** the lobby phase: leaving frees the seat, the host may kick */
  isLobby(room: R): boolean;
  /** may the host role move on when the host leaves/disconnects */
  canPassHost(room: R): boolean;
  setConnected(room: R, id: string, connected: boolean): void;
  dropSeat(room: R, id: string): void;
  welcomeColor(room: R, id: string): string;

  /** before the version bump (Stadtgold: restart paused timers) */
  prepare?(room: R): void;
  /** the match waited `heldMs` for slow players: push deadlines and animation times back */
  release?(room: R, heldMs: number): void;
  /** bump version and send the state to everybody */
  commit(room: R, events: unknown[]): void;
  /** after commit: pre-rolls, bots, timers */
  afterChange(room: R): void;
  /** stop timers and per-connection data */
  dispose(room: R, connIds: string[]): void;
  onDisconnect?(connId: string): void;

  exportRoom(room: R): RoomSnapshot;
  /** null if the snapshot is not of this game */
  importRoom(snapshot: RoomSnapshot): R | null;
  /** after the room was put into the manager */
  afterImport(room: R): void;
  /** Mensch-shaped view for getRoom() */
  lobbyView(room: R): GameState;
}
