import { DB_SEAT_COLORS as COLORS, type DbPoint, type FbSeat } from '../protocol';
import { lobbyState } from './mensch';
import { applyAction, botAction, createGame, viewFor, MAX_PLAYERS, type Action, type Event, type State } from '../donnerbalken';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface DbRoom extends RoomBase {
  kind: 'donnerbalken';
  seats: FbSeat[];
  /** null in the lobby */
  match: State | null;
  rng: Rng;
  /** the bot's ghost hand on its way to that move */
  pointTimers: TimerHandle[];
  /** pending bot / takeover move, keyed by seq */
  actTimer: TimerHandle | null;
  actKey: string | null;
  /** host clock until which the table is still animating the last events (bots wait for it) */
  busyUntil: number;
}

const BOT_NAMES = ['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];

/** how long the table shows one event; a bot waits for it */
const SHOWN: Record<Event['type'], number> = { dice: 3200, admit: 1100, card: 2600, pay: 900, draw: 500, mix: 1800, round: 3200 };

/** minimum gap between two accepted 'dbPoint' messages of one connection */
export const DB_POINT_MIN_INTERVAL_MS = 60;

function cleanPoint(raw: unknown): DbPoint | null | undefined {
  if (raw === null) return null;
  if (!isObject(raw) || !Number.isInteger(raw.i) || (raw.i as number) < 0 || (raw.i as number) > 9) return undefined;
  const k = raw.k;
  return k === 'guest' || k === 'house' || k === 'bell' || k === 'card' ? { k, i: raw.i as number } : undefined;
}

/** where a bot's hand goes on the way to its move: [ms after the table is free, target, click] */
function botHand(a: Action): [number, DbPoint, boolean][] {
  const on: DbPoint = a.type === 'admit' ? { k: 'guest', i: 0 } : a.type === 'wash' ? { k: 'house', i: a.house } : { k: 'bell', i: 0 };
  const path: [number, DbPoint, boolean][] = [
    [250, on, false],
    [850, on, true],
  ];
  if (a.type === 'admit') path.push([1250, { k: 'house', i: a.house }, true]);
  return path;
}

function cleanAction(raw: unknown): Action {
  const bad = () => new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
  if (!isObject(raw) || !Number.isInteger(raw.seq)) throw bad();
  const int = (v: unknown) => {
    if (v === undefined || v === null) return undefined;
    if (!Number.isInteger(v)) throw bad();
    return v as number;
  };
  const seq = raw.seq as number;
  const house = int(raw.house);
  if (raw.type === 'bell') return { seq, type: 'bell' };
  if (raw.type === 'card') {
    const card = int(raw.card);
    if (card === undefined) throw bad();
    return { seq, type: 'card', card, house, target: int(raw.target), j: int(raw.j) };
  }
  if (house === undefined) throw bad();
  if (raw.type === 'admit' || raw.type === 'build') return { seq, type: raw.type, house };
  if (raw.type === 'wash') return { seq, type: 'wash', house, hired: raw.hired === true };
  throw bad();
}

export class DonnerbalkenModule implements GameModule<DbRoom> {
  readonly id = 'donnerbalken' as const;
  /** connId -> time of the last accepted 'dbPoint' */
  private lastPoint = new Map<string, number>();

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'dbAction' || t === 'dbPoint';
  }

  handle(room: DbRoom, playerId: string, connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'dbPoint':
        return this.relayPoint(room, playerId, connId, msg.on, msg.click);
      case 'dbAction': {
        const m = room.match;
        if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
        const r = applyAction(m, playerId, cleanAction(msg.action), room.rng);
        if (!r) throw new RequestError('ILLEGAL_MOVE', 'Dieser Zug ist nicht möglich.');
        this.commitResult(room, r);
        return;
      }
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  // ---------- room shell hooks ----------

  createRoom(code: string, name: string): { room: DbRoom; playerId: string } {
    const seat = this.newSeat(name, COLORS[0]);
    const room: DbRoom = {
      kind: 'donnerbalken',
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
      pointTimers: [],
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: DbRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: DbRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: DbRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: DbRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: DbRoom): boolean {
    return !room.match;
  }

  canPassHost(room: DbRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: DbRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: DbRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: DbRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  /** Everyone gets their own view: their hand, the others' card counts. */
  commit(room: DbRoom): void {
    room.version += 1;
    for (const [playerId, connId] of room.conns) {
      this.host.send(connId, {
        t: 'dbState',
        room: this.host.info(room),
        seats: room.seats,
        game: room.match ? viewFor(room.match, playerId) : null,
      });
    }
  }

  release(room: DbRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: DbRoom): void {
    this.schedule(room);
  }

  dispose(room: DbRoom): void {
    this.clearTimer(room);
  }

  exportRoom(room: DbRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'donnerbalken',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      db: { seats: room.seats, game: room.match },
    };
  }

  importRoom(copy: RoomSnapshot): DbRoom | null {
    if (copy.game !== 'donnerbalken' || !copy.db) return null;
    return {
      kind: 'donnerbalken',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.db.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      // a match saved before everybody had their own row cannot be picked up: back to the lobby
      match: copy.db.game?.rows ? copy.db.game : null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
      pointTimers: [],
    };
  }

  afterImport(room: DbRoom): void {
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: DbRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length < 2) throw new RequestError('BAD_REQUEST', `Mindestens 2 Spieler nötig.`);
    this.clearTimer(room);
    const state = createGame(
      room.seats.map((s) => ({ id: s.id, name: s.name, color: s.color })),
      room.rng,
    );
    room.busyUntil = 0;
    this.commitResult(room, state);
  }

  private addBot(room: DbRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    const sign = this.freeColor(room);
    if (!sign) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
    const used = new Set(room.seats.map((s) => s.name));
    const names = BOT_NAMES.filter((n) => !used.has(`Bot ${n}`));
    const name = `Bot ${names.length ? names[this.deps.randomIndex(names.length)] : room.seats.length + 1}`;
    this.setSeats(room, [...room.seats, { ...this.newSeat(name, sign), isBot: true }]);
    this.host.changed(room, []);
  }

  // ---------- the ghost hand ----------

  /** what the player on turn points at: passed on to the others, never a state change */
  private relayPoint(room: DbRoom, playerId: string, connId: string, raw: unknown, click: unknown): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || m.players[m.current]!.id !== playerId) return;
    const on = cleanPoint(raw);
    if (on === undefined) return;
    const now = this.host.now();
    if (now - (this.lastPoint.get(connId) ?? -Infinity) < DB_POINT_MIN_INTERVAL_MS) return;
    this.lastPoint.set(connId, now);
    this.point(room, playerId, on, click === true);
  }

  private point(room: DbRoom, playerId: string, on: DbPoint | null, click: boolean): void {
    for (const [id, conn] of room.conns) {
      if (id !== playerId) this.host.send(conn, { t: 'dbPoint', playerId, on, click });
    }
  }

  // ---------- automation ----------

  private clearTimer(room: DbRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
    for (const t of room.pointTimers) this.deps.clearTimeout(t);
    room.pointTimers = [];
  }

  private schedule(room: DbRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || room.conns.size === 0) return this.clearTimer(room);
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    // a bot moves after what is still being shown
    const busy = Math.max(0, room.busyUntil - this.host.now());
    const delay = seat?.isBot ? DELAYS.dbBot + busy : seat && !seat.connected ? this.host.standIn(room, cur.id, DELAYS.dbBot + busy) : null;
    const key = delay === null ? null : `${m.seq}:${cur.id}`;
    if (key === room.actKey) return;
    this.clearTimer(room);
    room.actKey = key;
    if (key === null) return;
    const plan = seat?.isBot ? botAction(m) : null;
    if (plan) {
      room.pointTimers = botHand(plan).map(([at, on, click]) => this.deps.setTimeout(() => this.point(room, cur.id, on, click), busy + at));
    }
    room.actTimer = this.deps.setTimeout(() => {
      room.actTimer = null;
      room.actKey = null;
      const now = room.match;
      if (!this.host.isLive(room) || !now || `${now.seq}:${now.players[now.current]!.id}` !== key) return;
      const a = botAction(now);
      if (!a) return;
      const r = applyAction(now, cur.id, a, room.rng);
      if (!r) return;
      this.commitResult(room, r);
    }, delay!);
  }

  private commitResult(room: DbRoom, state: State): void {
    room.match = state;
    // one animation after the other
    const busy = state.events.reduce((ms, e) => ms + SHOWN[e.type], 300);
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + busy;
    this.host.changed(room, []);
  }

  // ---------- helpers ----------

  private newSeat(name: string, sign: string): FbSeat {
    return { id: this.deps.randomId(8), name, color: sign, connected: true };
  }

  private freeColor(room: DbRoom): string | undefined {
    if (room.seats.length >= MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return COLORS.find((c) => !used.has(c));
  }

  /** seats keep the order players joined in (signs can change in the lobby) */
  private setSeats(room: DbRoom, seats: FbSeat[]): void {
    room.seats = seats;
  }
}
