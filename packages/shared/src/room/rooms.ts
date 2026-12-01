// Room logic for online Mensch ärgere dich nicht — transport-agnostic and testable.
//
// Runs wherever the room is hosted (the host player's browser). The transport layer gives
// every connection an opaque `connId`, forwards raw message text to `handleMessage` and
// calls `handleDisconnect` when the connection closes.
// Everything the manager wants to send goes through the injected `send` callback.
// Dice, ids and timers are injectable so tests can run deterministically.

import { applyMove, applyRoll, chooseBotMove, createGame, legalMoves } from '../mensch/rules';
import { COLORS, type Color, type GameEvent, type GameState, type Player } from '../mensch/types';
import { MAX_PLAYERS, MIN_PLAYERS, type ErrorCode, type RoomInfo, type ServerMessage } from '../protocol';

export const MAX_NAME_LENGTH = 20;
/** Letters only, without look-alikes (I, L, O). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;

export const DELAYS = {
  botRoll: 700, // bot rolls this long after its turn starts
  botMove: 900, // bot moves this long after its roll
  takeover: 20_000, // a disconnected human's turn is played by a bot after this
  emptyRoom: 10 * 60_000, // rooms without connected humans are deleted after this
};

/** Message types that need the sender to be seated in a room. */
const ROOM_ACTIONS = new Set(['addBot', 'removePlayer', 'start', 'roll', 'move']);

const BOT_NAMES =['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];

export type TimerHandle = unknown;

export interface RoomDeps {
  /** uniform integer 1..6 */
  rollDie(): number;
  /** random hex string used for player ids and secrets */
  randomId(bytes: number): string;
  /** random index 0..n-1, used for room codes and bot names */
  randomIndex(n: number): number;
  setTimeout(fn: () => void, ms: number): TimerHandle;
  clearTimeout(handle: TimerHandle): void;
}

/** Unbiased random integer in [min, max) from Web Crypto (browsers and Node 20+). */
function randomInt(min: number, max: number): number {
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

export type SendFn = (connId: string, msg: ServerMessage) => void;

interface Room {
  code: string;
  hostId: string;
  state: GameState;
  /** playerId → secret (humans only) */
  secrets: Map<string, string>;
  /** playerId → connId for currently connected humans */
  conns: Map<string, string>;
  version: number;
  /** pending bot / takeover action */
  actionTimer: TimerHandle | null;
  /** pending deletion because nobody is connected */
  emptyTimer: TimerHandle | null;
  /** id of the disconnected human whose current turn a bot has taken over */
  autoplayFor: string | null;
}

/** JSON-safe copy of a room, so a host can survive a tab reload. Contains secrets: keep it private. */
export interface RoomSnapshot {
  /** format version */
  v: 1;
  code: string;
  hostId: string;
  state: GameState;
  /** playerId → secret (humans only) */
  secrets: Record<string, string>;
  version: number;
  /** id of the disconnected human whose current turn a bot has taken over */
  autoplayFor: string | null;
}

interface ConnInfo {
  code: string;
  playerId: string;
}

class RequestError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

function emptyPieces(): Record<Color, number[]> {
  return { red: [-1, -1, -1, -1], blue: [-1, -1, -1, -1], green: [-1, -1, -1, -1], yellow: [-1, -1, -1, -1] };
}

function lobbyState(players: Player[], version: number): GameState {
  return {
    phase: 'lobby',
    players,
    pieces: emptyPieces(),
    turn: 0,
    dice: null,
    rollsLeft: 3,
    legalMoves: [],
    ranking: [],
    version,
  };
}

// ---------- message validation ----------

function isObject(v: unknown): v is Record<string, unknown> {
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

function cleanCode(v: unknown): string {
  if (typeof v !== 'string') throw new RequestError('BAD_REQUEST', 'Raumcode fehlt.');
  const code = v.trim().toUpperCase();
  if (!/^[A-Z]{4,5}$/.test(code)) throw new RequestError('ROOM_NOT_FOUND', 'Diesen Raum gibt es nicht.');
  return code;
}

function cleanString(v: unknown, what: string, max = 64): string {
  if (typeof v !== 'string' || v.length === 0 || v.length > max) {
    throw new RequestError('BAD_REQUEST', `${what} ist ungültig.`);
  }
  return v;
}

// ---------- manager ----------

export class RoomManager {
  private rooms = new Map<string, Room>();
  private connections = new Map<string, ConnInfo>();
  private deps: RoomDeps;
  /** Called after every state change (and when a room is deleted for being empty). */
  onChange?: (code: string) => void;

  constructor(
    private send: SendFn,
    deps: Partial<RoomDeps> = {},
  ) {
    this.deps = { ...defaultDeps, ...deps };
  }

  /** Number of open rooms (for /health and tests). */
  get roomCount(): number {
    return this.rooms.size;
  }

  /** Read-only snapshot for tests. */
  getRoom(code: string): { info: RoomInfo; state: GameState } | undefined {
    const room = this.rooms.get(code);
    return room && { info: this.info(room), state: room.state };
  }

  /** Entry point for raw text from a socket. Never throws. */
  handleMessage(connId: string, raw: string): void {
    let msg: unknown;
    try {
      msg = JSON.parse(raw);
    } catch {
      this.sendError(connId, 'BAD_REQUEST', 'Ungültige Nachricht.');
      return;
    }
    try {
      this.dispatch(connId, msg);
    } catch (err) {
      if (err instanceof RequestError) {
        this.sendError(connId, err.code, err.message);
      } else {
        console.error('[rooms] unexpected error', err);
        this.sendError(connId, 'BAD_REQUEST', 'Da ist etwas schiefgelaufen.');
      }
    }
  }

  /** The socket closed. */
  handleDisconnect(connId: string): void {
    const info = this.connections.get(connId);
    this.connections.delete(connId);
    if (!info) return;
    const room = this.rooms.get(info.code);
    if (!room || room.conns.get(info.playerId) !== connId) return;
    room.conns.delete(info.playerId);
    this.setConnected(room, info.playerId, false);
    if (room.state.phase === 'lobby' && room.hostId === info.playerId) this.passHost(room);
    this.changed(room, []);
  }

  /** JSON-safe snapshot of a room, or null if it does not exist. */
  exportRoom(code: string): RoomSnapshot | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    const snap: RoomSnapshot = {
      v: 1,
      code: room.code,
      hostId: room.hostId,
      state: room.state,
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: room.autoplayFor,
    };
    return JSON.parse(JSON.stringify(snap)) as RoomSnapshot;
  }

  /**
   * Recreates a room from a snapshot, replacing any room with the same code.
   * All humans start disconnected until they `rejoin` with id + secret.
   */
  importRoom(snapshot: RoomSnapshot): void {
    const old = this.rooms.get(snapshot.code);
    if (old) this.deleteRoom(old);
    const copy = JSON.parse(JSON.stringify(snapshot)) as RoomSnapshot;
    const state: GameState = {
      ...copy.state,
      players: copy.state.players.map((p) => ({ ...p, connected: p.isBot })),
    };
    const room: Room = {
      code: copy.code,
      hostId: copy.hostId,
      state,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: Math.max(copy.version, state.version),
      actionTimer: null,
      emptyTimer: null,
      autoplayFor: copy.autoplayFor,
    };
    this.rooms.set(room.code, room);
    this.updateEmptyTimer(room);
    this.schedule(room); // no-op until a human is connected
  }

  /** Stops every timer (for tests / shutdown). */
  dispose(): void {
    for (const room of this.rooms.values()) this.deleteRoom(room);
  }

  // ---------- dispatch ----------

  private dispatch(connId: string, msg: unknown): void {
    if (!isObject(msg) || typeof msg.t !== 'string') {
      throw new RequestError('BAD_REQUEST', 'Ungültige Nachricht.');
    }
    switch (msg.t) {
      case 'ping':
        this.send(connId, { t: 'pong' });
        return;
      case 'create':
        return this.create(connId, cleanName(msg.name));
      case 'join':
        return this.join(connId, cleanCode(msg.code), cleanName(msg.name));
      case 'rejoin':
        return this.rejoin(
          connId,
          cleanCode(msg.code),
          cleanString(msg.playerId, 'Spieler-ID'),
          cleanString(msg.secret, 'Schlüssel'),
        );
      case 'leave':
        return this.leave(connId);
    }

    if (!ROOM_ACTIONS.has(msg.t)) throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    const { room, playerId } = this.requireMember(connId);
    switch (msg.t) {
      case 'addBot':
        return this.addBot(room, playerId);
      case 'removePlayer':
        return this.removePlayer(room, playerId, cleanString(msg.playerId, 'Spieler-ID'));
      case 'start':
        return this.start(room, playerId);
      case 'roll':
        this.requireTurn(room, playerId);
        return this.doRoll(room);
      case 'move': {
        const piece = msg.piece;
        if (typeof piece !== 'number' || !Number.isInteger(piece) || piece < 0 || piece > 3) {
          throw new RequestError('BAD_REQUEST', 'Ungültige Figur.');
        }
        this.requireTurn(room, playerId);
        return this.doMove(room, piece);
      }
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  // ---------- lobby actions ----------

  private create(connId: string, name: string): void {
    this.detach(connId);
    const code = this.newCode();
    const player = this.newHuman(name, 'red');
    const room: Room = {
      code,
      hostId: player.id,
      state: lobbyState([player], 1),
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      actionTimer: null,
      emptyTimer: null,
      autoplayFor: null,
    };
    this.rooms.set(code, room);
    this.seat(room, connId, player);
  }

  private join(connId: string, code: string, name: string): void {
    const room = this.rooms.get(code);
    if (!room) throw new RequestError('ROOM_NOT_FOUND', 'Diesen Raum gibt es nicht.');
    if (room.state.phase !== 'lobby') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    const color = this.freeColor(room);
    if (!color) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
    this.detach(connId);
    const player = this.newHuman(name, color);
    // A lobby whose host is gone gets the newcomer as host (not a rejoining guest, e.g. after import).
    if (!room.conns.has(room.hostId)) room.hostId = player.id;
    this.setPlayers(room, [...room.state.players, player]);
    this.seat(room, connId, player);
  }

  private rejoin(connId: string, code: string, playerId: string, secret: string): void {
    const room = this.rooms.get(code);
    if (!room) throw new RequestError('ROOM_NOT_FOUND', 'Diesen Raum gibt es nicht mehr.');
    const player = room.state.players.find((p) => p.id === playerId);
    if (!player || room.secrets.get(playerId) !== secret) {
      throw new RequestError('BAD_REQUEST', 'Du gehörst nicht (mehr) zu diesem Raum.');
    }
    // Already attached here (double rejoin)? Just resend.
    const current = this.connections.get(connId);
    if (!(current && current.code === code && current.playerId === playerId)) this.detach(connId);
    // Same player open in another tab: the new connection wins.
    const old = room.conns.get(playerId);
    if (old && old !== connId) this.connections.delete(old);
    this.seat(room, connId, player);
  }

  private leave(connId: string): void {
    const info = this.connections.get(connId);
    if (!info) return;
    this.detach(connId);
  }

  private addBot(room: Room, playerId: string): void {
    this.requireHost(room, playerId);
    this.requireLobby(room);
    const color = this.freeColor(room);
    if (!color) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
    const used = new Set(room.state.players.map((p) => p.name));
    const free = BOT_NAMES.filter((n) => !used.has(`Bot ${n}`));
    const name = `Bot ${free.length ? free[this.deps.randomIndex(free.length)] : color}`;
    const bot: Player = { id: this.deps.randomId(8), name, color, isBot: true, connected: true };
    this.setPlayers(room, [...room.state.players, bot]);
    this.changed(room, []);
  }

  private removePlayer(room: Room, playerId: string, targetId: string): void {
    this.requireHost(room, playerId);
    this.requireLobby(room);
    if (targetId === playerId) throw new RequestError('BAD_REQUEST', 'Zum Verlassen bitte „Verlassen“ nutzen.');
    if (!room.state.players.some((p) => p.id === targetId)) {
      throw new RequestError('BAD_REQUEST', 'Diesen Spieler gibt es nicht.');
    }
    const targetConn = room.conns.get(targetId);
    this.dropPlayer(room, targetId);
    if (targetConn) {
      this.connections.delete(targetConn);
      this.sendError(targetConn, 'ROOM_NOT_FOUND', 'Du wurdest aus dem Raum entfernt.');
    }
    this.changed(room, []);
  }

  private start(room: Room, playerId: string): void {
    this.requireHost(room, playerId);
    if (room.state.phase !== 'lobby') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.state.players.length < MIN_PLAYERS) {
      throw new RequestError('BAD_REQUEST', `Mindestens ${MIN_PLAYERS} Spieler nötig.`);
    }
    room.state = createGame(room.state.players);
    room.autoplayFor = null;
    this.changed(room, []);
  }

  // ---------- game actions ----------

  private doRoll(room: Room): void {
    if (room.state.dice !== null) throw new RequestError('ILLEGAL_MOVE', 'Du hast schon gewürfelt.');
    const value = this.deps.rollDie();
    const res = applyRoll(room.state, value);
    room.state = res.state;
    this.changed(room, res.events);
  }

  private doMove(room: Room, piece: number): void {
    const { state } = room;
    if (state.dice === null) throw new RequestError('ILLEGAL_MOVE', 'Erst würfeln.');
    const color = state.players[state.turn].color;
    if (!legalMoves(state, color, state.dice).includes(piece)) {
      throw new RequestError('ILLEGAL_MOVE', 'Diese Figur darf nicht ziehen.');
    }
    const res = applyMove(state, piece);
    room.state = res.state;
    this.changed(room, res.events);
  }

  // ---------- automation (bots + takeover) ----------

  private schedule(room: Room): void {
    if (room.actionTimer !== null) {
      this.deps.clearTimeout(room.actionTimer);
      room.actionTimer = null;
    }
    const { state } = room;
    if (state.phase !== 'playing') return;
    // Nobody watching: pause until a human reconnects.
    if (room.conns.size === 0) return;
    const current = state.players[state.turn];
    if (!current) return;
    if (room.autoplayFor !== current.id) room.autoplayFor = null;

    let delay: number;
    if (current.isBot || room.autoplayFor === current.id) {
      delay = state.dice === null ? DELAYS.botRoll : DELAYS.botMove;
    } else if (!current.connected) {
      delay = DELAYS.takeover;
    } else {
      return; // a connected human acts by themselves
    }

    const version = state.version;
    room.actionTimer = this.deps.setTimeout(() => {
      room.actionTimer = null;
      if (this.rooms.get(room.code) !== room || room.state.version !== version) return;
      const now = room.state.players[room.state.turn];
      if (!now.isBot && now.connected) return;
      if (!now.isBot) room.autoplayFor = now.id;
      try {
        if (room.state.dice === null) this.doRoll(room);
        else this.doMove(room, chooseBotMove(room.state));
      } catch (err) {
        console.error(`[rooms] bot action failed in ${room.code}`, err);
      }
    }, delay);
  }

  // ---------- helpers ----------

  /** Every state change goes through here: bump version, broadcast, reschedule. */
  private changed(room: Room, events: GameEvent[]): void {
    room.version = Math.max(room.version, room.state.version) + 1;
    room.state = { ...room.state, version: room.version };
    const msg: ServerMessage = { t: 'state', room: this.info(room), state: room.state, events };
    for (const connId of room.conns.values()) this.send(connId, msg);
    this.updateEmptyTimer(room);
    this.schedule(room);
    this.onChange?.(room.code);
  }

  private updateEmptyTimer(room: Room): void {
    if (room.conns.size > 0) {
      if (room.emptyTimer !== null) {
        this.deps.clearTimeout(room.emptyTimer);
        room.emptyTimer = null;
      }
    } else if (room.emptyTimer === null) {
      room.emptyTimer = this.deps.setTimeout(() => {
        room.emptyTimer = null;
        if (room.conns.size === 0) {
          this.deleteRoom(room);
          this.onChange?.(room.code);
        }
      }, DELAYS.emptyRoom);
    }
  }

  private deleteRoom(room: Room): void {
    if (room.actionTimer !== null) this.deps.clearTimeout(room.actionTimer);
    if (room.emptyTimer !== null) this.deps.clearTimeout(room.emptyTimer);
    room.actionTimer = room.emptyTimer = null;
    for (const connId of room.conns.values()) this.connections.delete(connId);
    this.rooms.delete(room.code);
  }

  /** Attach a connection to a player and send welcome + state. */
  private seat(room: Room, connId: string, player: Player): void {
    room.conns.set(player.id, connId);
    this.connections.set(connId, { code: room.code, playerId: player.id });
    this.setConnected(room, player.id, true);
    this.send(connId, {
      t: 'welcome',
      room: this.info(room),
      playerId: player.id,
      secret: this.seatSecret(room, player.id),
      color: player.color,
    });
    this.changed(room, []);
  }

  /** Detach a connection from its room as an explicit leave. */
  private detach(connId: string): void {
    const info = this.connections.get(connId);
    if (!info) return;
    this.connections.delete(connId);
    const room = this.rooms.get(info.code);
    if (!room || room.conns.get(info.playerId) !== connId) return;
    room.conns.delete(info.playerId);
    if (room.state.phase === 'lobby') {
      this.dropPlayer(room, info.playerId);
    } else {
      // Mid-game: the seat stays (a bot plays for them); they can rejoin with id+secret.
      this.setConnected(room, info.playerId, false);
    }
    this.changed(room, []);
  }

  /** Remove a seat in the lobby, passing the host role on if needed. */
  private dropPlayer(room: Room, playerId: string): void {
    room.secrets.delete(playerId);
    room.conns.delete(playerId);
    this.setPlayers(
      room,
      room.state.players.filter((p) => p.id !== playerId),
    );
    if (room.hostId === playerId) this.passHost(room);
  }

  /** Host goes to the next connected human (seat order), else the next human. */
  private passHost(room: Room): void {
    const humans = room.state.players.filter((p) => !p.isBot && p.id !== room.hostId);
    const next = humans.find((p) => room.conns.has(p.id)) ?? humans[0];
    if (next) room.hostId = next.id;
  }

  private setPlayers(room: Room, players: Player[]): void {
    // Seat order follows the board clockwise (red, blue, green, yellow).
    const sorted = [...players].sort((a, b) => COLORS.indexOf(a.color) - COLORS.indexOf(b.color));
    room.state = { ...room.state, players: sorted };
  }

  private setConnected(room: Room, playerId: string, connected: boolean): void {
    room.state = {
      ...room.state,
      players: room.state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)),
    };
  }

  private newHuman(name: string, color: Color): Player {
    return { id: this.deps.randomId(8), name, color, isBot: false, connected: true };
  }

  private seatSecret(room: Room, playerId: string): string {
    let secret = room.secrets.get(playerId);
    if (!secret) {
      secret = this.deps.randomId(16);
      room.secrets.set(playerId, secret);
    }
    return secret;
  }

  private freeColor(room: Room): Color | undefined {
    if (room.state.players.length >= MAX_PLAYERS) return undefined;
    const used = new Set(room.state.players.map((p) => p.color));
    return COLORS.find((c) => !used.has(c));
  }

  private newCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[this.deps.randomIndex(CODE_ALPHABET.length)];
      if (!this.rooms.has(code)) return code;
    }
  }

  private info(room: Room): RoomInfo {
    return { code: room.code, hostId: room.hostId, game: 'mensch' };
  }

  private requireMember(connId: string): { room: Room; playerId: string } {
    const info = this.connections.get(connId);
    const room = info && this.rooms.get(info.code);
    if (!info || !room) throw new RequestError('ROOM_NOT_FOUND', 'Du bist in keinem Raum.');
    return { room, playerId: info.playerId };
  }

  private requireHost(room: Room, playerId: string): void {
    if (room.hostId !== playerId) throw new RequestError('NOT_HOST', 'Nur der Gastgeber darf das.');
  }

  private requireLobby(room: Room): void {
    if (room.state.phase !== 'lobby') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
  }

  private requireTurn(room: Room, playerId: string): void {
    if (room.state.phase !== 'playing') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
    if (room.state.players[room.state.turn]?.id !== playerId) {
      throw new RequestError('NOT_YOUR_TURN', 'Du bist nicht dran.');
    }
  }

  private sendError(connId: string, code: ErrorCode, message: string): void {
    this.send(connId, { t: 'error', code, message });
  }
}
