// Orakel: lobby (3-6 seats, bots, everyone picks a sky sign), start / play again, bids and tricks,
// bots, takeover for disconnected players. Hands are secret: every player gets their own view
// (orakel/engine.ts viewFor / eventsFor).

import { OR_SIGNS, type OrSeat } from '../protocol';
import { lobbyState } from './mensch';
import { OR_MAX_PLAYERS, OR_MIN_PLAYERS, OR_ROUNDS, SUITS, animTime, applyAction, botAction, createGame, eventsFor, isError, viewFor, type Action, type GameEvent, type State, type Suit } from '../orakel';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface OrRoom extends RoomBase {
  kind: 'orakel';
  seats: OrSeat[];
  /** null in the lobby */
  match: State | null;
  rng: Rng;
  /** pending bot / takeover move, keyed by seq */
  actTimer: TimerHandle | null;
  actKey: string | null;
  /** host clock until which the table is still animating the last events (bots wait for it) */
  busyUntil: number;
}

const BOT_NAMES = ['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];

function cleanAction(raw: unknown): Action {
  const bad = () => new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
  if (!isObject(raw) || !Number.isInteger(raw.seq)) throw bad();
  const seq = raw.seq as number;
  if (raw.type === 'bid' && Number.isInteger(raw.bid)) return { type: 'bid', seq, bid: raw.bid as number };
  if (raw.type === 'trump' && (SUITS as readonly string[]).includes(raw.suit as string)) return { type: 'trump', seq, suit: raw.suit as Suit };
  if (raw.type === 'play' && Number.isInteger(raw.card)) return { type: 'play', seq, card: raw.card as number };
  throw bad();
}

export class OrakelModule implements GameModule<OrRoom> {
  readonly id = 'orakel' as const;

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'orAction' || t === 'orSign';
  }

  handle(room: OrRoom, playerId: string, _connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'orSign': {
        if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
        const sign = msg.sign as string;
        if (!(OR_SIGNS as readonly string[]).includes(sign)) throw new RequestError('BAD_REQUEST', 'Unbekanntes Zeichen.');
        if (room.seats.some((s) => s.color === sign && s.id !== playerId)) throw new RequestError('TOKEN_TAKEN', 'Dieses Zeichen ist schon vergeben.');
        this.setSeats(
          room,
          room.seats.map((s) => (s.id === playerId ? { ...s, color: sign } : s)),
        );
        this.host.changed(room, []);
        return;
      }
      case 'orAction': {
        const m = room.match;
        if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
        const r = applyAction(m, playerId, cleanAction(msg.action), room.rng);
        if (isError(r)) throw new RequestError(r.error === 'NOT_YOUR_TURN' ? 'NOT_YOUR_TURN' : 'ILLEGAL_MOVE', r.message);
        this.commitResult(room, r.state, r.events);
        return;
      }
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  // ---------- room shell hooks ----------

  createRoom(code: string, name: string): { room: OrRoom; playerId: string } {
    const seat = this.newSeat(name, OR_SIGNS[0]);
    const room: OrRoom = {
      kind: 'orakel',
      code,
      hostId: seat.id,
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      emptyTimer: null,
      seats: [seat],
      match: null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: OrRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= OR_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: OrRoom, name: string): string {
    const seat = this.newSeat(name, this.freeSign(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: OrRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: OrRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: OrRoom): boolean {
    return !room.match;
  }

  canPassHost(room: OrRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: OrRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: OrRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: OrRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  /** Everyone gets their own view: their hand, the others' card counts. */
  commit(room: OrRoom, events: unknown[]): void {
    room.version += 1;
    const evs = events as GameEvent[];
    for (const [playerId, connId] of room.conns) {
      this.host.send(connId, {
        t: 'orState',
        room: this.host.info(room),
        seats: room.seats,
        game: room.match ? viewFor(room.match, playerId) : null,
        events: room.match ? eventsFor(evs, playerId, room.match) : evs,
      });
    }
  }

  release(room: OrRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: OrRoom): void {
    this.schedule(room);
  }

  dispose(room: OrRoom): void {
    this.clearTimer(room);
  }

  exportRoom(room: OrRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'orakel',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      or: { seats: room.seats, game: room.match },
    };
  }

  importRoom(copy: RoomSnapshot): OrRoom | null {
    if (copy.game !== 'orakel' || !copy.or) return null;
    return {
      kind: 'orakel',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.or.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      match: copy.or.game,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
  }

  afterImport(room: OrRoom): void {
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: OrRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length < OR_MIN_PLAYERS) throw new RequestError('BAD_REQUEST', `Mindestens ${OR_MIN_PLAYERS} Spieler nötig.`);
    this.clearTimer(room);
    const { state, events } = createGame(
      room.seats.map((s) => ({ id: s.id, name: s.name, sign: s.color })),
      room.rng,
      { rounds: OR_ROUNDS, skies: true },
    );
    room.busyUntil = 0;
    this.commitResult(room, state, events);
  }

  private addBot(room: OrRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    const sign = this.freeSign(room);
    if (!sign) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
    const used = new Set(room.seats.map((s) => s.name));
    const names = BOT_NAMES.filter((n) => !used.has(`Bot ${n}`));
    const name = `Bot ${names.length ? names[this.deps.randomIndex(names.length)] : room.seats.length + 1}`;
    this.setSeats(room, [...room.seats, { ...this.newSeat(name, sign), isBot: true }]);
    this.host.changed(room, []);
  }

  // ---------- automation ----------

  private clearTimer(room: OrRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
  }

  private schedule(room: OrRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || room.conns.size === 0) return this.clearTimer(room);
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    const pace = DELAYS.orBot + Math.max(0, room.busyUntil - this.host.now());
    const delay = seat?.isBot ? pace : seat && !seat.connected ? this.host.standIn(room, cur.id, pace) : null;
    const key = delay === null ? null : `${m.seq}:${cur.id}`;
    if (key === room.actKey) return;
    this.clearTimer(room);
    room.actKey = key;
    if (key === null) return;
    room.actTimer = this.deps.setTimeout(() => {
      room.actTimer = null;
      room.actKey = null;
      const now = room.match;
      if (!this.host.isLive(room) || !now || `${now.seq}:${now.players[now.current]!.id}` !== key) return;
      const a = botAction(now);
      if (!a) return;
      const r = applyAction(now, cur.id, a, room.rng);
      if (isError(r)) {
        console.error(`[rooms] orakel bot action failed in ${room.code}`, r.message);
        return;
      }
      this.commitResult(room, r.state, r.events);
    }, delay!);
  }

  private commitResult(room: OrRoom, state: State, events: GameEvent[]): void {
    room.match = state;
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + animTime(events);
    this.host.changed(room, events);
  }

  // ---------- helpers ----------

  private newSeat(name: string, sign: string): OrSeat {
    return { id: this.deps.randomId(8), name, color: sign, connected: true };
  }

  private freeSign(room: OrRoom): string | undefined {
    if (room.seats.length >= OR_MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return OR_SIGNS.find((c) => !used.has(c));
  }

  /** seats keep the order players joined in (signs can change in the lobby) */
  private setSeats(room: OrRoom, seats: OrSeat[]): void {
    room.seats = seats;
  }
}
