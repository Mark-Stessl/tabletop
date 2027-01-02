// Mensch ärgere dich nicht: lobby rules (bots, colours), start, roll/move handling, bots and takeover.

import { applyMove, applyRoll, chooseBotMove, createGame, legalMoves, piecesOf, withOpening } from '../mensch/rules';
import {
  boardColors,
  seatOrder,
  DIE_FACE_NORMALS,
  POSE_SIZE,
  THROW_FPS,
  THROW_MAX_SECONDS,
  type BoardSize,
  type Color,
  type DiceThrow,
  type GameEvent,
  type GameState,
  type Player,
} from '../mensch/types';
import { MIN_PLAYERS, type ServerMessage } from '../protocol';
import {
  DELAYS,
  RequestError,
  isObject,
  type GameModule,
  type Host,
  type PendingRoll,
  type RoomBase,
  type RoomSnapshot,
  type TimerHandle,
} from './shared';

/** Minimum gap between two accepted 'dicePose' messages of one connection. */
export const DICE_POSE_MIN_INTERVAL_MS = 50;

const BOT_NAMES = ['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];

export interface MenschRoom extends RoomBase {
  kind: 'mensch';
  state: GameState;
  /** pending bot / takeover action */
  actionTimer: TimerHandle | null;
  /** id of the disconnected human whose current turn a bot has taken over */
  autoplayFor: string | null;
  /** value the next roll of `playerId` will show (drawn when the roll became due) */
  pendingRoll: PendingRoll | null;
  /** the last action was a roll: the next bot waits for that die to land (cleared by a move) */
  slowRoll?: boolean;
  /** how long the clients still need to show the last move (ms) */
  showing?: number;
}

// ---------- throw validation ----------

function isFiniteArray(v: unknown): v is number[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'number' && Number.isFinite(x));
}

function poseInBox(p: number[], o: number): boolean {
  // x/z: the whole game table (±16.25 × ±12.2) is the dice area
  return Math.abs(p[o]) <= 17 && p[o + 1] >= -1 && p[o + 1] <= 12 && Math.abs(p[o + 2]) <= 13;
}

/** Rotates vector v by quaternion q = (x, y, z, w); q is normalized first. Null for a zero quaternion. */
function rotate(q: ArrayLike<number>, v: [number, number, number]): [number, number, number] | null {
  const len = Math.hypot(q[0], q[1], q[2], q[3]);
  if (!(len > 1e-6)) return null;
  const x = q[0] / len;
  const y = q[1] / len;
  const z = q[2] / len;
  const w = q[3] / len;
  // t = 2 * (q.xyz x v); v' = v + w t + q.xyz x t
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [
    v[0] + w * tx + (y * tz - z * ty),
    v[1] + w * ty + (z * tx - x * tz),
    v[2] + w * tz + (x * ty - y * tx),
  ];
}

const round4 = (n: number): number => Math.round(n * 10_000) / 10_000;

/** Returns a cleaned copy of a recorded throw, or null when it is malformed or does not end on `value`. */
export function validateThrow(raw: unknown, value: number): DiceThrow | null {
  if (!isObject(raw) || raw.fps !== THROW_FPS) return null;
  const { frames, faceOffset } = raw;
  if (!isFiniteArray(frames) || !isFiniteArray(faceOffset) || faceOffset.length !== 4) return null;
  if (frames.length === 0 || frames.length % POSE_SIZE !== 0) return null;
  if (frames.length / POSE_SIZE > THROW_FPS * THROW_MAX_SECONDS) return null;
  for (let o = 0; o < frames.length; o += POSE_SIZE) if (!poseInBox(frames, o)) return null;
  const normal = DIE_FACE_NORMALS[value];
  if (!normal) return null;
  const local = rotate(faceOffset, normal);
  const world = local && rotate(frames.slice(frames.length - 4), local);
  if (!world || !(world[1] > 0.9)) return null;
  return {
    fps: THROW_FPS,
    frames: frames.map(round4),
    faceOffset: [round4(faceOffset[0]), round4(faceOffset[1]), round4(faceOffset[2]), round4(faceOffset[3])],
  };
}

/** An empty Mensch lobby state (also the placeholder in Stadtgold snapshots). */
export function lobbyState(players: Player[], version: number, board?: BoardSize, harbour?: boolean, quick?: boolean): GameState {
  return {
    ...(board === 6 ? { board } : {}),
    ...(harbour ? { harbour } : {}),
    ...(quick ? { quick } : {}),
    phase: 'lobby',
    players,
    pieces: piecesOf(),
    turn: 0,
    dice: null,
    rollsLeft: 3,
    legalMoves: [],
    ranking: [],
    version,
  };
}

/** how much longer than a plain hop the clients need to play these events */
function showTime(events: GameEvent[]): number {
  return events.reduce((ms, e) => ms + (e.type === 'captured' ? 1800 : e.type === 'action' ? 1200 : 0), 0);
}

// ---------- module ----------

export class MenschModule implements GameModule<MenschRoom> {
  readonly id = 'mensch' as const;
  /** connId -> time of the last accepted 'dicePose' */
  private lastPose = new Map<string, number>();

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'addBot' || t === 'menschBoard' || t === 'menschMap' || t === 'menschQuick' || t === 'start' || t === 'roll' || t === 'dicePose' || t === 'move';
  }

  handle(room: MenschRoom, playerId: string, connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'addBot':
        return this.addBot(room, playerId);
      case 'start':
        return this.start(room, playerId);
      case 'menschBoard':
        return this.setBoard(room, playerId, msg.board);
      case 'menschMap':
        return this.setMap(room, playerId, msg.harbour);
      case 'menschQuick':
        return this.setQuick(room, playerId, msg.quick);
      case 'roll':
        this.requireTurn(room, playerId);
        return this.doRoll(room, msg.throw);
      case 'dicePose':
        return this.relayPose(room, playerId, connId, msg.p);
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

  // ---------- room shell hooks ----------

  createRoom(code: string, name: string): { room: MenschRoom; playerId: string } {
    const player = this.newHuman(name, 'red');
    const room: MenschRoom = {
      kind: 'mensch',
      code,
      hostId: player.id,
      state: lobbyState([player], 1),
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      actionTimer: null,
      emptyTimer: null,
      autoplayFor: null,
      pendingRoll: null,
    };
    return { room, playerId: player.id };
  }

  assertCanJoin(room: MenschRoom): void {
    if (room.state.phase !== 'lobby') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (!this.freeColor(room)) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: MenschRoom, name: string): string {
    const player = this.newHuman(name, this.freeColor(room)!);
    // A lobby whose host is gone gets the newcomer as host (not a rejoining guest, e.g. after import).
    if (!room.conns.has(room.hostId)) room.hostId = player.id;
    this.setPlayers(room, [...room.state.players, player]);
    return player.id;
  }

  hasPlayer(room: MenschRoom, id: string): boolean {
    return room.state.players.some((p) => p.id === id);
  }

  seats(room: MenschRoom): { id: string; isBot: boolean }[] {
    return room.state.players.map((p) => ({ id: p.id, isBot: p.isBot }));
  }

  isLobby(room: MenschRoom): boolean {
    return room.state.phase === 'lobby';
  }

  canPassHost(room: MenschRoom): boolean {
    return room.state.phase === 'lobby';
  }

  setConnected(room: MenschRoom, playerId: string, connected: boolean): void {
    room.state = {
      ...room.state,
      players: room.state.players.map((p) => (p.id === playerId ? { ...p, connected } : p)),
    };
  }

  dropSeat(room: MenschRoom, playerId: string): void {
    this.setPlayers(
      room,
      room.state.players.filter((p) => p.id !== playerId),
    );
  }

  welcomeColor(room: MenschRoom, id: string): string {
    return room.state.players.find((p) => p.id === id)!.color;
  }

  commit(room: MenschRoom, events: unknown[]): void {
    room.version = Math.max(room.version, room.state.version) + 1;
    room.state = { ...room.state, version: room.version };
    const msg: ServerMessage = {
      t: 'state',
      room: this.host.info(room),
      state: room.state,
      events: events as GameEvent[],
    };
    this.host.broadcast(room, msg);
  }

  afterChange(room: MenschRoom): void {
    this.syncPreroll(room);
    this.schedule(room);
  }

  dispose(room: MenschRoom, connIds: string[]): void {
    if (room.actionTimer !== null) this.deps.clearTimeout(room.actionTimer);
    room.actionTimer = null;
    for (const id of connIds) this.lastPose.delete(id);
  }

  onDisconnect(connId: string): void {
    this.lastPose.delete(connId);
  }

  exportRoom(room: MenschRoom): RoomSnapshot {
    return {
      v: 1,
      code: room.code,
      hostId: room.hostId,
      state: room.state,
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: room.autoplayFor,
      pendingRoll: room.pendingRoll,
    };
  }

  importRoom(copy: RoomSnapshot): MenschRoom | null {
    if (copy.game !== undefined && copy.game !== 'mensch') return null;
    const state: GameState = {
      ...copy.state,
      players: copy.state.players.map((p) => ({ ...p, connected: p.isBot })),
    };
    const room: MenschRoom = {
      kind: 'mensch',
      code: copy.code,
      hostId: copy.hostId,
      state,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: Math.max(copy.version, state.version),
      actionTimer: null,
      emptyTimer: null,
      autoplayFor: copy.autoplayFor,
      pendingRoll: null,
    };
    const pr = copy.pendingRoll;
    if (
      pr &&
      Number.isInteger(pr.value) &&
      pr.value >= 1 &&
      pr.value <= 6 &&
      state.phase === 'playing' &&
      state.dice === null &&
      state.players[state.turn]?.id === pr.playerId
    ) {
      room.pendingRoll = { playerId: pr.playerId, value: pr.value };
    }
    return room;
  }

  afterImport(room: MenschRoom): void {
    this.schedule(room); // no-op until a human is connected
    this.syncPreroll(room, false);
  }

  lobbyView(room: MenschRoom): GameState {
    return room.state;
  }

  // ---------- lobby actions ----------

  private addBot(room: MenschRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    const color = this.freeColor(room);
    if (!color) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
    const used = new Set(room.state.players.map((p) => p.name));
    const free = BOT_NAMES.filter((n) => !used.has(`Bot ${n}`));
    const name = `Bot ${free.length ? free[this.deps.randomIndex(free.length)] : color}`;
    const bot: Player = { id: this.deps.randomId(8), name, color, isBot: true, connected: true };
    this.setPlayers(room, [...room.state.players, bot]);
    this.host.changed(room, []);
  }

  /** the host picks the classic board or the hexagon; going back needs four players at most */
  private setBoard(room: MenschRoom, playerId: string, raw: unknown): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    if (raw !== 4 && raw !== 6) throw new RequestError('BAD_REQUEST', 'Dieses Brett gibt es nicht.');
    const players = room.state.players;
    if (players.length > raw) throw new RequestError('BAD_REQUEST', 'Am 4er-Brett spielen höchstens 4. Entferne erst jemanden.');
    // a colour the new board does not have moves to a free one
    const colors = boardColors(raw);
    const taken = new Set(players.map((p) => p.color).filter((c) => colors.includes(c)));
    const moved = players.map((p) => {
      if (colors.includes(p.color)) return p;
      const color = colors.find((c) => !taken.has(c))!;
      taken.add(color);
      return { ...p, color };
    });
    room.state = lobbyState(room.state.players, room.state.version, raw, room.state.harbour, room.state.quick);
    this.setPlayers(room, moved);
    this.host.changed(room, []);
  }

  private setMap(room: MenschRoom, playerId: string, raw: unknown): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    room.state = lobbyState(room.state.players, room.state.version, room.state.board, raw === true, room.state.quick);
    this.setPlayers(room, room.state.players);
    this.host.changed(room, []);
  }

  private setQuick(room: MenschRoom, playerId: string, raw: unknown): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    room.state = lobbyState(room.state.players, room.state.version, room.state.board, room.state.harbour, raw === true);
    this.setPlayers(room, room.state.players);
    this.host.changed(room, []);
  }

  private start(room: MenschRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    // from the lobby, or once more with the same table when a match is over
    if (room.state.phase === 'playing') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.state.players.length < MIN_PLAYERS) {
      throw new RequestError('BAD_REQUEST', `Mindestens ${MIN_PLAYERS} Spieler nötig.`);
    }
    room.state = {
      ...withOpening(createGame(room.state.players, room.state.board)),
      actions: true,
      ...(room.state.harbour ? { harbour: true } : {}),
      ...(room.state.quick ? { quick: true } : {}),
    };
    room.autoplayFor = null;
    room.pendingRoll = null;
    this.host.changed(room, []);
  }

  // ---------- game actions ----------

  private doRoll(room: MenschRoom, rawThrow?: unknown): void {
    if (room.state.dice !== null) throw new RequestError('ILLEGAL_MOVE', 'Du hast schon gewürfelt.');
    const current = room.state.players[room.state.turn];
    const pending = room.pendingRoll;
    const value = pending && pending.playerId === current?.id ? pending.value : this.deps.rollDie();
    room.pendingRoll = null;
    // every die is picked up, thrown and lands before the next bot acts (a bot's three tries for a 6
    // came 0.7 s apart and flew over each other, so nobody saw them)
    room.slowRoll = true;
    room.showing = 0;
    const res = applyRoll(room.state, value);
    // A bad recording is dropped, but the roll still happens (clients then simulate their own flight).
    const rec = rawThrow === undefined ? null : validateThrow(rawThrow, value);
    const events = rec ? res.events.map((e) => (e.type === 'rolled' ? { ...e, throw: rec } : e)) : res.events;
    room.state = res.state;
    this.host.changed(room, events);
  }

  /** Live pose of the die in the roller's hand: relayed to the others, never a state change. */
  private relayPose(room: MenschRoom, playerId: string, connId: string, p: unknown): void {
    const { state } = room;
    if (state.phase !== 'playing' || state.dice !== null) return;
    const current = state.players[state.turn];
    if (!current || current.id !== playerId) return;
    if (!isFiniteArray(p) || p.length !== POSE_SIZE || !poseInBox(p, 0)) return;
    const now = this.host.now();
    const last = this.lastPose.get(connId);
    if (last !== undefined && now - last < DICE_POSE_MIN_INTERVAL_MS) return;
    this.lastPose.set(connId, now);
    const msg: ServerMessage = { t: 'dicePose', color: current.color, p: p.map(round4) };
    for (const [id, other] of room.conns) {
      if (id !== playerId) this.host.send(other, msg);
    }
  }

  /**
   * Keeps room.pendingRoll in line with the state: a human whose roll is due has exactly one value
   * drawn; anything else has none. The value is (re)sent privately to that human if connected.
   */
  private syncPreroll(room: MenschRoom, send = true): void {
    const { state } = room;
    const current = state.phase === 'playing' && state.dice === null ? state.players[state.turn] : undefined;
    if (!current || current.isBot) {
      room.pendingRoll = null;
      return;
    }
    if (room.pendingRoll?.playerId !== current.id) {
      room.pendingRoll = { playerId: current.id, value: this.deps.rollDie() };
    }
    const conn = room.conns.get(current.id);
    if (send && conn !== undefined) {
      this.host.send(conn, { t: 'preroll', value: room.pendingRoll.value, version: state.version });
    }
  }

  private doMove(room: MenschRoom, piece: number): void {
    const { state } = room;
    if (state.dice === null) throw new RequestError('ILLEGAL_MOVE', 'Erst würfeln.');
    room.slowRoll = false;
    const color = state.players[state.turn].color;
    if (!legalMoves(state, color, state.dice).includes(piece)) {
      throw new RequestError('ILLEGAL_MOVE', 'Diese Figur darf nicht ziehen.');
    }
    const res = applyMove(state, piece);
    room.state = res.state;
    room.showing = showTime(res.events);
    this.host.changed(room, res.events);
  }

  // ---------- automation (bots + takeover) ----------

  private schedule(room: MenschRoom): void {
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

    if (!current.isBot && current.connected) return; // a connected human acts by themselves
    let delay = state.dice === null && !room.slowRoll ? DELAYS.botRoll : DELAYS.botMove;
    // a boat thrown out or a buoy takes a while to watch; the next bot waits for it
    if (state.dice === null) delay += room.showing ?? 0;
    if (!current.isBot && room.autoplayFor !== current.id) delay = this.host.standIn(room, current.id, delay);

    const version = state.version;
    room.actionTimer = this.deps.setTimeout(() => {
      room.actionTimer = null;
      if (!this.host.isLive(room) || room.state.version !== version) return;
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

  private setPlayers(room: MenschRoom, players: Player[]): void {
    // Seat order follows the board clockwise (red, blue, green, yellow).
    const order = boardColors(room.state.board);
    const sorted = [...players].sort((a, b) => order.indexOf(a.color) - order.indexOf(b.color));
    room.state = { ...room.state, players: sorted };
  }

  private newHuman(name: string, color: Color): Player {
    return { id: this.deps.randomId(8), name, color, isBot: false, connected: true };
  }

  private freeColor(room: MenschRoom): Color | undefined {
    const used = new Set(room.state.players.map((p) => p.color));
    return seatOrder(room.state.board).find((c) => !used.has(c));
  }

  private requireLobby(room: MenschRoom): void {
    if (room.state.phase !== 'lobby') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
  }

  private requireTurn(room: MenschRoom, playerId: string): void {
    if (room.state.phase !== 'playing') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
    if (room.state.players[room.state.turn]?.id !== playerId) {
      throw new RequestError('NOT_YOUR_TURN', 'Du bist nicht dran.');
    }
  }
}

