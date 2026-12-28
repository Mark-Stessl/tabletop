// Drachenhort: lobby (2-6 seats, bots, the two modes), start / play again, and the turns. The physics runs in
// the browser of whoever is at work: the player on turn, or the host for a bot and for somebody who is gone.
// That browser sends the moving stones live ('dhPose', passed on to the others) and, once the ruin rests,
// the result of the turn ('dhAction').

import { DH_SEAT_COLORS, type DhSeat } from '../protocol';
import { lobbyState } from './mensch';
import { DH_MAX_PLAYERS, DH_MIN_PLAYERS, DH_MODES, POSE, applyAction, createGame, type Action, type GameEvent, type Mode, type State } from '../drachenhort';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot } from './shared';

export interface DhRoom extends RoomBase {
  kind: 'drachenhort';
  seats: DhSeat[];
  mode: Mode;
  /** null in the lobby */
  match: State | null;
  rng: Rng;
}

/** minimum gap between two accepted 'dhPose' messages of one connection */
export const DH_POSE_MIN_INTERVAL_MS = 40;
/** numbers per moved piece in a 'dhPose': its index, position and quaternion */
const POSE_ENTRY = 8;
const MAX_PIECES = 80;

const BOT_NAMES = ['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];

const isMode = (v: unknown): v is Mode => (DH_MODES as readonly unknown[]).includes(v);
const numbers = (v: unknown, max: number): v is number[] => Array.isArray(v) && v.length <= max && v.every((n) => typeof n === 'number' && Number.isFinite(n));

function cleanAction(raw: unknown): Action {
  if (isObject(raw) && Number.isInteger(raw.seq)) {
    const seq = raw.seq as number;
    if (raw.type === 'secure') return { type: 'secure', seq };
    if (raw.type === 'caught' && numbers(raw.poses, MAX_PIECES * POSE)) return { type: 'caught', seq, poses: raw.poses, held: Number.isInteger(raw.held) ? (raw.held as number) : null };
    if (raw.type === 'settle' && numbers(raw.poses, MAX_PIECES * POSE) && (raw.taken === null || Number.isInteger(raw.taken))) return { type: 'settle', seq, poses: raw.poses, taken: raw.taken as number | null };
  }
  throw new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
}

export class DrachenhortModule implements GameModule<DhRoom> {
  readonly id = 'drachenhort' as const;
  /** connId -> time of the last accepted 'dhPose' */
  private lastPose = new Map<string, number>();

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'dhMode' || t === 'dhAction' || t === 'dhPose';
  }

  handle(room: DhRoom, playerId: string, connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'dhMode':
        this.host.requireHost(room, playerId);
        if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
        if (!isMode(msg.mode)) throw new RequestError('BAD_REQUEST', 'Unbekannter Modus.');
        room.mode = msg.mode;
        this.host.changed(room, []);
        return;
      case 'dhPose':
        return this.relayPose(room, playerId, connId, msg);
      case 'dhAction': {
        const m = room.match;
        if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
        if (!this.atWork(room, playerId)) throw new RequestError('NOT_YOUR_TURN', 'Du bist nicht dran.');
        const r = applyAction(m, cleanAction(msg.action));
        if ('error' in r) throw new RequestError('ILLEGAL_MOVE', r.error);
        room.match = r.state;
        this.host.changed(room, r.events);
        return;
      }
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  /** may this player's browser move the stones now: their turn, or the host standing in */
  private atWork(room: DhRoom, playerId: string): boolean {
    const m = room.match;
    if (!m) return false;
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    return seat && !seat.isBot && seat.connected ? playerId === cur.id : playerId === room.hostId;
  }

  /** pass the moving stones on to the others; anything out of place is dropped without an error */
  private relayPose(room: DhRoom, playerId: string, connId: string, msg: Record<string, unknown>): void {
    const m = room.match;
    if (!m || m.phase !== 'play' || msg.seq !== m.seq || !this.atWork(room, playerId)) return;
    const { p, d } = msg;
    if (!numbers(p, MAX_PIECES * POSE_ENTRY) || p.length % POSE_ENTRY !== 0 || typeof d !== 'number' || !(d >= 0 && d <= 2)) return;
    const now = this.host.now();
    if (now - (this.lastPose.get(connId) ?? -Infinity) < DH_POSE_MIN_INTERVAL_MS) return;
    this.lastPose.set(connId, now);
    for (const [id, conn] of room.conns) {
      if (id !== playerId) this.host.send(conn, { t: 'dhPose', playerId, p, d, seq: m.seq });
    }
  }

  // ---------- room shell hooks ----------

  createRoom(code: string, name: string): { room: DhRoom; playerId: string } {
    const seat = this.newSeat(name, DH_SEAT_COLORS[0]);
    const room: DhRoom = {
      kind: 'drachenhort',
      code,
      hostId: seat.id,
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      emptyTimer: null,
      seats: [seat],
      mode: 'schatz',
      match: null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: DhRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= DH_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: DhRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: DhRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: DhRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: DhRoom): boolean {
    return !room.match;
  }

  canPassHost(room: DhRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: DhRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: DhRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: DhRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  commit(room: DhRoom, events: unknown[]): void {
    room.version += 1;
    this.host.broadcast(room, { t: 'dhState', room: this.host.info(room), seats: room.seats, mode: room.mode, game: room.match, events: events as GameEvent[] });
  }

  afterChange(): void {}

  dispose(_room: DhRoom, connIds: string[]): void {
    for (const id of connIds) this.lastPose.delete(id);
  }

  onDisconnect(connId: string): void {
    this.lastPose.delete(connId);
  }

  exportRoom(room: DhRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'drachenhort',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      dh: { seats: room.seats, game: room.match, mode: room.mode },
    };
  }

  importRoom(copy: RoomSnapshot): DhRoom | null {
    if (copy.game !== 'drachenhort' || !copy.dh) return null;
    return {
      kind: 'drachenhort',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.dh.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      mode: isMode(copy.dh.mode) ? copy.dh.mode : 'schatz',
      // a match saved before the nights came was played on another ruin
      match: copy.dh.game?.night ? copy.dh.game : null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
    };
  }

  afterImport(): void {}

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: DhRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length < DH_MIN_PLAYERS) throw new RequestError('BAD_REQUEST', `Mindestens ${DH_MIN_PLAYERS} Spieler nötig.`);
    const game = createGame(room.seats, room.mode, room.rng);
    // "Nochmal": whoever brought the ruin down starts the next one
    const before = room.match?.loser;
    if (before) game.current = Math.max(0, game.players.findIndex((p) => p.id === before));
    room.match = game;
    this.host.changed(room, [{ type: 'started', players: game.players.map((p) => p.id) }]);
  }

  private addBot(room: DhRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    const color = this.freeColor(room);
    if (!color) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
    const used = new Set(room.seats.map((s) => s.name));
    const names = BOT_NAMES.filter((n) => !used.has(`Bot ${n}`));
    const name = `Bot ${names.length ? names[this.deps.randomIndex(names.length)] : room.seats.length + 1}`;
    this.setSeats(room, [...room.seats, { ...this.newSeat(name, color), isBot: true }]);
    this.host.changed(room, []);
  }

  // ---------- helpers ----------

  private newSeat(name: string, color: string): DhSeat {
    return { id: this.deps.randomId(8), name, color, connected: true };
  }

  private freeColor(room: DhRoom): string | undefined {
    if (room.seats.length >= DH_MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return DH_SEAT_COLORS.find((c) => !used.has(c));
  }

  private setSeats(room: DhRoom, seats: DhSeat[]): void {
    const order = (c: string) => (DH_SEAT_COLORS as readonly string[]).indexOf(c);
    room.seats = [...seats].sort((a, b) => order(a.color) - order(b.color));
  }
}
