// Zinnenwacht: lobby (2-4 seats, bots), start / play again, roll / move / place actions, bots, takeover for
// disconnected players. Nothing is secret and the room rolls the die, so the host's browser decides nothing.

import { ZW_SEAT_COLORS, type ZwSeat } from '../protocol';
import { lobbyState } from './mensch';
import { HOUSE_ORDER, ZW_MAX_PLAYERS, ZW_MIN_PLAYERS, animTime, applyAction, botAction, createGame, isError, viewFor, type Action, type GameEvent, type State } from '../zinnenwacht';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface ZwRoom extends RoomBase {
  kind: 'zinnenwacht';
  seats: ZwSeat[];
  /** null in the lobby */
  match: State | null;
  rng: Rng;
  /** pending bot / takeover move, keyed by seq */
  actTimer: TimerHandle | null;
  actKey: string | null;
  /** host clock until which the table is still animating the last events (bots wait for it) */
  busyUntil: number;
}

/** a seat's colour is its house */
const houseOf = (s: ZwSeat) => (ZW_SEAT_COLORS as readonly string[]).indexOf(s.color);

const BOT_NAMES = ['Gerwin', 'Isolde', 'Konrad', 'Adelheid', 'Roland', 'Berta', 'Ulrich', 'Mechthild'];

function cleanAction(raw: unknown): Action {
  const bad = () => new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
  if (!isObject(raw) || !Number.isInteger(raw.seq)) throw bad();
  const seq = raw.seq as number;
  if (raw.type === 'roll') return { type: 'roll', seq };
  if (raw.type === 'move' && Number.isInteger(raw.man) && Number.isInteger(raw.to)) return { type: 'move', seq, man: raw.man as number, to: raw.to as number };
  if (raw.type === 'place' && Number.isInteger(raw.at)) return { type: 'place', seq, at: raw.at as number };
  throw bad();
}

export class ZinnenwachtModule implements GameModule<ZwRoom> {
  readonly id = 'zinnenwacht' as const;

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'zwHouse' || t === 'zwAction';
  }

  handle(room: ZwRoom, playerId: string, _connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'zwHouse':
        return this.takeHouse(room, playerId, msg.house);
      case 'zwAction': {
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

  createRoom(code: string, name: string): { room: ZwRoom; playerId: string } {
    const seat = this.newSeat(name, ZW_SEAT_COLORS[0]);
    const room: ZwRoom = {
      kind: 'zinnenwacht',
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

  assertCanJoin(room: ZwRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= ZW_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: ZwRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: ZwRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: ZwRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: ZwRoom): boolean {
    return !room.match;
  }

  canPassHost(room: ZwRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: ZwRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: ZwRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: ZwRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  commit(room: ZwRoom, events: unknown[]): void {
    room.version += 1;
    this.host.broadcast(room, {
      t: 'zwState',
      room: this.host.info(room),
      seats: room.seats,
      game: room.match ? viewFor(room.match) : null,
      events: events as GameEvent[],
    });
  }

  release(room: ZwRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: ZwRoom): void {
    this.schedule(room);
  }

  dispose(room: ZwRoom): void {
    this.clearTimer(room);
  }

  exportRoom(room: ZwRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'zinnenwacht',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      zw: { seats: room.seats, game: room.match },
    };
  }

  importRoom(copy: RoomSnapshot): ZwRoom | null {
    if (copy.game !== 'zinnenwacht' || !copy.zw) return null;
    return {
      kind: 'zinnenwacht',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.zw.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      match: copy.zw.game,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
  }

  afterImport(room: ZwRoom): void {
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: ZwRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length < ZW_MIN_PLAYERS) throw new RequestError('BAD_REQUEST', `Mindestens ${ZW_MIN_PLAYERS} Spieler nötig.`);
    this.clearTimer(room);
    const game = createGame(room.seats.map((s) => ({ id: s.id, name: s.name, house: houseOf(s) })), room.rng);
    room.busyUntil = 0;
    this.commitResult(room, game, [{ type: 'started', players: game.players.map((p) => p.id), rounds: game.start?.length }]);
  }

  private addBot(room: ZwRoom, playerId: string): void {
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

  /** a free house, or a bot's: the bot moves into mine */
  private takeHouse(room: ZwRoom, playerId: string, raw: unknown): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    const color = ZW_SEAT_COLORS[raw as number];
    if (!Number.isInteger(raw) || !color) throw new RequestError('BAD_REQUEST', 'Dieses Haus gibt es nicht.');
    const me = room.seats.find((s) => s.id === playerId)!, there = room.seats.find((s) => s.color === color);
    if (there === me) return;
    if (there && !there.isBot) throw new RequestError('BAD_REQUEST', 'Das Haus ist schon vergeben.');
    this.setSeats(room, room.seats.map((s) => (s === me ? { ...s, color } : s === there ? { ...s, color: me.color } : s)));
    this.host.changed(room, []);
  }

  // ---------- automation ----------

  private clearTimer(room: ZwRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
  }

  private schedule(room: ZwRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || room.conns.size === 0) return this.clearTimer(room);
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    const pace = DELAYS.zwBot + Math.max(0, room.busyUntil - this.host.now());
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
      const r = applyAction(now, cur.id, a, room.rng);
      if (isError(r)) {
        console.error(`[rooms] zinnenwacht bot action failed in ${room.code}`, r.message);
        return;
      }
      this.commitResult(room, r.state, r.events);
    }, delay!);
  }

  private commitResult(room: ZwRoom, state: State, events: GameEvent[]): void {
    room.match = state;
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + animTime(events);
    this.host.changed(room, events);
  }

  // ---------- helpers ----------

  private newSeat(name: string, color: string): ZwSeat {
    return { id: this.deps.randomId(8), name, color, connected: true };
  }

  private freeColor(room: ZwRoom): string | undefined {
    if (room.seats.length >= ZW_MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return HOUSE_ORDER.map((h) => ZW_SEAT_COLORS[h]).find((c) => !used.has(c));
  }

  private setSeats(room: ZwRoom, seats: ZwSeat[]): void {
    const order = (c: string) => (ZW_SEAT_COLORS as readonly string[]).indexOf(c);
    room.seats = [...seats].sort((a, b) => order(a.color) - order(b.color));
  }
}
