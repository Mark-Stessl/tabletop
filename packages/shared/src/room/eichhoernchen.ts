// Eichhörnchenalarm: lobby (2-6 seats, bots), start / play again, roll and pull actions, bots, takeover for
// disconnected players. Nothing is secret. The physics runs in the browsers; the host's table reports
// when the oak has filled up (`ready`) and how many squirrels a pull dropped (`done`).

import { EC_SEAT_COLORS, type EcSeat } from '../protocol';
import { lobbyState } from './mensch';
import { EC_MAX_PLAYERS, EC_MIN_PLAYERS, animTime, applyAction, botAction, createGame, isError, viewFor, type Action, type GameEvent, type State } from '../eichhoernchen';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface EcRoom extends RoomBase {
  kind: 'eichhoernchen';
  seats: EcSeat[];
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
  if (raw.type === 'roll') return { type: 'roll', seq };
  if (raw.type === 'ready') return { type: 'ready', seq };
  if (raw.type === 'done' && Number.isInteger(raw.scored)) return { type: 'done', seq, scored: raw.scored as number };
  if (raw.type === 'take' && Number.isInteger(raw.rod) && (raw.sign === 1 || raw.sign === -1)) return { type: 'take', seq, rod: raw.rod as number, sign: raw.sign };
  throw bad();
}

export class EichhoernchenModule implements GameModule<EcRoom> {
  readonly id = 'eichhoernchen' as const;

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'ecAction';
  }

  handle(room: EcRoom, playerId: string, _connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'ecAction': {
        const m = room.match;
        if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
        const r = applyAction(m, playerId, cleanAction(msg.action), room.rng, playerId === room.hostId);
        if (isError(r)) throw new RequestError(r.error === 'NOT_YOUR_TURN' ? 'NOT_YOUR_TURN' : 'ILLEGAL_MOVE', r.message);
        this.commitResult(room, r.state, r.events);
        return;
      }
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  // ---------- room shell hooks ----------

  createRoom(code: string, name: string): { room: EcRoom; playerId: string } {
    const seat = this.newSeat(name, EC_SEAT_COLORS[0]);
    const room: EcRoom = {
      kind: 'eichhoernchen',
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

  assertCanJoin(room: EcRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= EC_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: EcRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: EcRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: EcRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: EcRoom): boolean {
    return !room.match;
  }

  canPassHost(room: EcRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: EcRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: EcRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: EcRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  commit(room: EcRoom, events: unknown[]): void {
    room.version += 1;
    this.host.broadcast(room, {
      t: 'ecState',
      room: this.host.info(room),
      seats: room.seats,
      game: room.match ? viewFor(room.match) : null,
      events: events as GameEvent[],
    });
  }

  release(room: EcRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: EcRoom): void {
    this.schedule(room);
  }

  dispose(room: EcRoom): void {
    this.clearTimer(room);
  }

  exportRoom(room: EcRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'eichhoernchen',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      ec: { seats: room.seats, game: room.match },
    };
  }

  importRoom(copy: RoomSnapshot): EcRoom | null {
    if (copy.game !== 'eichhoernchen' || !copy.ec) return null;
    return {
      kind: 'eichhoernchen',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.ec.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      match: copy.ec.game,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
  }

  afterImport(room: EcRoom): void {
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: EcRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length < EC_MIN_PLAYERS) throw new RequestError('BAD_REQUEST', `Mindestens ${EC_MIN_PLAYERS} Spieler nötig.`);
    this.clearTimer(room);
    const game = createGame(
      room.seats.map((s) => ({ id: s.id, name: s.name, color: s.color })),
      room.rng,
    );
    room.busyUntil = 0;
    this.commitResult(room, game, [{ type: 'started', players: game.players.map((p) => p.id) }]);
  }

  private addBot(room: EcRoom, playerId: string): void {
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

  // ---------- automation ----------

  private clearTimer(room: EcRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
  }

  private schedule(room: EcRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || room.conns.size === 0) return this.clearTimer(room);
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    const pace = DELAYS.ecBot + Math.max(0, room.busyUntil - this.host.now());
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
      const a = botAction(now, room.rng);
      if (!a) return;
      const r = applyAction(now, cur.id, a, room.rng, false);
      if (isError(r)) {
        console.error(`[rooms] eichhoernchen bot action failed in ${room.code}`, r.message);
        return;
      }
      this.commitResult(room, r.state, r.events);
    }, delay!);
  }

  private commitResult(room: EcRoom, state: State, events: GameEvent[]): void {
    room.match = state;
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + animTime(events);
    this.host.changed(room, events);
  }

  // ---------- helpers ----------

  private newSeat(name: string, color: string): EcSeat {
    return { id: this.deps.randomId(8), name, color, connected: true };
  }

  private freeColor(room: EcRoom): string | undefined {
    if (room.seats.length >= EC_MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return EC_SEAT_COLORS.find((c) => !used.has(c));
  }

  private setSeats(room: EcRoom, seats: EcSeat[]): void {
    const order = (c: string) => (EC_SEAT_COLORS as readonly string[]).indexOf(c);
    room.seats = [...seats].sort((a, b) => order(a.color) - order(b.color));
  }
}
