import type { FbSeat } from '../protocol';
import { lobbyState } from './mensch';
import { applyAction, botAction, createGame, viewFor, MAX_PLAYERS, colors as COLORS, type Action, type Event, type State } from '../wolkenkurbel';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface WkRoom extends RoomBase {
  kind: 'wolkenkurbel';
  seats: FbSeat[];
  /** null in the lobby */
  match: State | null;
  /** the map: the airship instead of the islands (looks only) */
  ship: boolean;
  rng: Rng;
  /** pending bot / takeover move, keyed by seq */
  actTimer: TimerHandle | null;
  actKey: string | null;
  /** host clock until which the table is still animating the last events (bots wait for it) */
  busyUntil: number;
}

const BOT_NAMES = ['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];

/** how long the table shows one event; a bot waits for it */
function shown(e: Event): number {
  switch (e.type) {
    case 'card':
      return e.as === 'toll' ? 4000 : e.target === undefined ? 3300 : 3700;
    case 'move':
      // these all fly at the same time
      if (e.by === 'trade' || e.by === 'whirl') return 600;
      return e.by === 'step' ? 300 + 245 * (e.to - e.from) : e.by === 'balloon' || e.by === 'storm' || e.by === 'lift' ? 1600 : 700;
    case 'roll':
      return 2300 * e.dice.length;
    case 'draw':
    case 'steal':
      return 1100;
    // the dice for who begins, then the first cards
    case 'lots':
      return 4300 + 3000 * (e.rounds.length - 1) + 1500;
    case 'turn':
      return 900;
    case 'win':
      return 0;
    default:
      return 500;
  }
}

function cleanAction(raw: unknown): Action {
  const bad = () => new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
  if (!isObject(raw) || !Number.isInteger(raw.seq)) throw bad();
  const int = (v: unknown) => {
    if (!Number.isInteger(v)) throw bad();
    return v as number;
  };
  const maybe = (v: unknown) => (v === undefined || v === null ? undefined : int(v));
  const seq = raw.seq as number;
  switch (raw.type) {
    case 'roll':
    case 'take':
      return { seq, type: raw.type };
    case 'discard':
      return { seq, type: 'discard', card: int(raw.card) };
    case 'play':
      return { seq, type: 'play', card: int(raw.card), target: maybe(raw.target), field: maybe(raw.field), steps: maybe(raw.steps) };
    case 'pick':
      return { seq, type: 'pick', i: int(raw.i) };
    case 'steps':
      return { seq, type: 'steps', n: int(raw.n) };
    case 'chute':
      return { seq, type: 'chute', open: raw.open === true };
    default:
      throw bad();
  }
}

export class WolkenkurbelModule implements GameModule<WkRoom> {
  readonly id = 'wolkenkurbel' as const;
  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'wkAction' || t === 'wkFigure' || t === 'wkMap';
  }

  handle(room: WkRoom, playerId: string, connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'wkMap':
        this.host.requireHost(room, playerId);
        if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
        room.ship = msg.ship === true;
        this.host.changed(room, []);
        return;
      case 'wkFigure': {
        const color = typeof msg.f === 'number' && Number.isInteger(msg.f) ? COLORS[msg.f] : undefined;
        if (room.match || !color) throw new RequestError('BAD_REQUEST', 'Ungültige Figur.');
        const mine = room.seats.find((s) => s.id === playerId)!;
        const taken = room.seats.find((s) => s.color === color);
        if (taken && !taken.isBot && taken !== mine) throw new RequestError('ILLEGAL_MOVE', 'Schon vergeben.');
        room.seats = room.seats.map((s) => (s === mine ? { ...s, color } : s === taken ? { ...s, color: mine.color } : s));
        this.host.changed(room, []);
        return;
      }
      case 'wkAction': {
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

  createRoom(code: string, name: string): { room: WkRoom; playerId: string } {
    const seat = this.newSeat(name, COLORS[0]);
    const room: WkRoom = {
      kind: 'wolkenkurbel',
      code,
      hostId: seat.id,
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      emptyTimer: null,
      seats: [seat],
      match: null,
      ship: false,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: WkRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: WkRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: WkRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: WkRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: WkRoom): boolean {
    return !room.match;
  }

  canPassHost(room: WkRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: WkRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: WkRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: WkRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  /** Everyone gets their own view: their hand, the others' card counts. */
  commit(room: WkRoom): void {
    room.version += 1;
    for (const [playerId, connId] of room.conns) {
      this.host.send(connId, {
        t: 'wkState',
        room: this.host.info(room),
        seats: room.seats,
        game: room.match ? viewFor(room.match, playerId) : null,
        ship: room.ship,
      });
    }
  }

  release(room: WkRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: WkRoom): void {
    this.schedule(room);
  }

  dispose(room: WkRoom): void {
    this.clearTimer(room);
  }

  exportRoom(room: WkRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'wolkenkurbel',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      wk: { seats: room.seats, game: room.match, ship: room.ship },
    };
  }

  importRoom(copy: RoomSnapshot): WkRoom | null {
    if (copy.game !== 'wolkenkurbel' || !copy.wk) return null;
    return {
      kind: 'wolkenkurbel',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.wk.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      match: copy.wk.game,
      ship: copy.wk.ship === true,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
  }

  afterImport(room: WkRoom): void {
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: WkRoom, playerId: string): void {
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

  private addBot(room: WkRoom, playerId: string): void {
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

  // ---------- automation ----------

  private clearTimer(room: WkRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
  }

  private schedule(room: WkRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || room.conns.size === 0) return this.clearTimer(room);
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    // a bot moves after what is still being shown
    const busy = Math.max(0, room.busyUntil - this.host.now());
    const delay = seat?.isBot ? DELAYS.wkBot + busy : seat && !seat.connected ? this.host.standIn(room, cur.id, DELAYS.wkBot + busy) : null;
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
      if (!r) return;
      this.commitResult(room, r);
    }, delay!);
  }

  private commitResult(room: WkRoom, state: State): void {
    room.match = state;
    // one animation after the other
    const busy = state.events.reduce((ms, e) => ms + shown(e), 200);
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + busy;
    this.host.changed(room, []);
  }

  // ---------- helpers ----------

  private newSeat(name: string, sign: string): FbSeat {
    return { id: this.deps.randomId(8), name, color: sign, connected: true };
  }

  private freeColor(room: WkRoom): string | undefined {
    if (room.seats.length >= MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return COLORS.find((c) => !used.has(c));
  }

  /** seats keep the order players joined in (signs can change in the lobby) */
  private setSeats(room: WkRoom, seats: FbSeat[]): void {
    room.seats = seats;
  }
}
