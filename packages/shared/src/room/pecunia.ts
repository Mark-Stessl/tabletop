import { FB_SEAT_COLORS as COLORS, type FbSeat } from '../protocol';
import { lobbyState } from './mensch';
import { applyAction, botAction, turnStart, createGame, viewFor, tricks, type State, type Action } from '../pecunia';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface PnRoom extends RoomBase {
  kind: 'pecunia';
  seats: FbSeat[];
  /** null in the lobby */
  match: State | null;
  rng: Rng;
  /** pending turn start / bot / takeover move, keyed by seq */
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
  if (typeof raw.key === 'string') return {seq, key:raw.key};
  throw bad();
}

export class PecuniaModule implements GameModule<PnRoom> {
  readonly id = 'pecunia' as const;

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'pnAction';
  }

  handle(room: PnRoom, playerId: string, _connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'pnAction': {
        const m = room.match;
        if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
        if (turnStart(m)) throw new RequestError('ILLEGAL_MOVE', 'Der Zug beginnt automatisch.');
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

  createRoom(code: string, name: string): { room: PnRoom; playerId: string } {
    const seat = this.newSeat(name, COLORS[0]);
    const room: PnRoom = {
      kind: 'pecunia',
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

  assertCanJoin(room: PnRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= 6) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: PnRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: PnRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: PnRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: PnRoom): boolean {
    return !room.match;
  }

  canPassHost(room: PnRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: PnRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: PnRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: PnRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  /** Everyone gets their own view: their hand, the others' card counts. */
  commit(room: PnRoom): void {
    room.version += 1;
    for (const [playerId, connId] of room.conns) {
      this.host.send(connId, {
        t: 'pnState',
        room: this.host.info(room),
        seats: room.seats,
        game: room.match ? viewFor(room.match, playerId) : null,
      });
    }
  }

  release(room: PnRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: PnRoom): void {
    this.schedule(room);
  }

  dispose(room: PnRoom): void {
    this.clearTimer(room);
  }

  exportRoom(room: PnRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'pecunia',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      pn: { seats: room.seats, game: room.match },
    };
  }

  importRoom(copy: RoomSnapshot): PnRoom | null {
    if (copy.game !== 'pecunia' || !copy.pn) return null;
    return {
      kind: 'pecunia',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.pn.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      match: copy.pn.game,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
  }

  afterImport(room: PnRoom): void {
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: PnRoom, playerId: string): void {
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

  private addBot(room: PnRoom, playerId: string): void {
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

  private clearTimer(room: PnRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
  }

  private schedule(room: PnRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || room.conns.size === 0) return this.clearTimer(room);
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    const automatic = turnStart(m);
    // the next move on its own or by a bot starts after what is still being shown
    const busy = Math.max(0, room.busyUntil - this.host.now());
    const delay = automatic ? automatic.delay + busy : seat?.isBot ? DELAYS.orBot + busy : seat && !seat.connected ? DELAYS.takeover : null;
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
      const a = automatic?.action ?? botAction(now);
      if (!a) return;
      const r = applyAction(now, cur.id, a, room.rng);
      if (!r) return;
      this.commitResult(room, r);
    }, delay!);
  }

  private commitResult(room: PnRoom, state: State): void {
    const shuffled = !!room.match && state.deck.length > room.match.deck.length;
    room.match = state;
    // one animation after the other: a played card, or cards dealt to a person, are watched to the end
    const drawer = state.players[(state.current + state.players.length - 1) % state.players.length]!.id;
    const human = !room.seats.find((s) => s.id === drawer)?.isBot;
    const busy = state.event in tricks ? 2800 : state.event === 'draw' ? (human ? 4200 : 1200) : 280;
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + busy + (shuffled ? 2200 : 0);
    this.host.changed(room, []);
  }

  // ---------- helpers ----------

  private newSeat(name: string, sign: string): FbSeat {
    return { id: this.deps.randomId(8), name, color: sign, connected: true };
  }

  private freeColor(room: PnRoom): string | undefined {
    if (room.seats.length >= 6) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return COLORS.find((c) => !used.has(c));
  }

  /** seats keep the order players joined in (signs can change in the lobby) */
  private setSeats(room: PnRoom, seats: FbSeat[]): void {
    room.seats = seats;
  }
}
