import { type FbSeat } from '../protocol';
import { lobbyState } from './mensch';
import {
  applyAction,
  botAction,
  classic,
  createGame,
  sevenIsles,
  viewFor,
  MAX_PLAYERS,
  type Action,
  colors as COLORS,
  type State,
  type Terrain,
} from '../krone';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import {
  DELAYS,
  RequestError,
  cryptoRng,
  isObject,
  type GameModule,
  type Host,
  type RoomBase,
  type RoomSnapshot,
  type TimerHandle,
} from './shared';

export interface KrRoom extends RoomBase {
  kind: 'krone';
  seats: FbSeat[];
  /** null in the lobby */
  match: State | null;
  /** what lies where: the one island, or the seven */
  lands: Terrain[];
  /** the last house standing wins, not the splinters */
  conquest?: boolean;
  rng: Rng;
  /** pending bot / takeover move, keyed by seq */
  actTimer: TimerHandle | null;
  actKey: string | null;
  /** since when each absent player has been gone (host clock) */
  goneSince: Map<string, number>;
  awayTimer: TimerHandle | null;
  /** host clock until which the table is still animating the last events (bots wait for it) */
  busyUntil: number;
  /** the host watches short fights */
  brisk?: boolean;
}

/** A player who is gone this long shows as offline and a bot plays on for them. */
const AWAY_MS = DELAYS.takeover;

/** How long the table needs to show a move before a bot makes the next one. */
// `lots` and `lot`: the throw for the first turn, plus so much for every round of it
const SHOW = { lots: 1400, lot: 3600, move: 1300, turn: 2100, fight: 11_400, defended: 16_400 };

const BOT_NAMES = ['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];

export class KroneModule implements GameModule<KrRoom> {
  readonly id = 'krone' as const;
  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'krAction' || t === 'krFaction' || t === 'krPace' || t === 'krLands' || t === 'krMode';
  }

  handle(room: KrRoom, playerId: string, connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'krFaction': {
        if (room.match || typeof msg.f !== 'number' || !Number.isInteger(msg.f) || !COLORS[msg.f])
          throw new RequestError('BAD_REQUEST', 'Ungültiges Volk.');
        const color = COLORS[msg.f],
          mine = room.seats.find((s) => s.id === playerId)!;
        const taken = room.seats.find((s) => s.color === color);
        if (taken && !taken.isBot && taken !== mine) throw new RequestError('ILLEGAL_MOVE', 'Schon vergeben.');
        room.seats = room.seats.map((s) => (s === mine ? { ...s, color } : s === taken ? { ...s, color: mine.color } : s));
        this.host.changed(room, []);
        return;
      }
      // how long bots wait follows the host, whose table shows the fights in full or in short
      case 'krPace':
        if (playerId === room.hostId) room.brisk = msg.brisk === true;
        return;
      case 'krLands':
        this.host.requireHost(room, playerId);
        if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
        room.lands = msg.isles === true ? sevenIsles : classic;
        this.host.changed(room, []);
        return;
      case 'krMode':
        this.host.requireHost(room, playerId);
        if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
        room.conquest = msg.conquest === true;
        this.host.changed(room, []);
        return;
      case 'krAction': {
        const m = room.match;
        if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
        const r = applyAction(m, playerId, msg.action as Action, room.rng);
        if (!r) throw new RequestError('ILLEGAL_MOVE', 'Dieser Zug ist nicht möglich.');
        this.commitResult(room, r);
        return;
      }
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  // ---------- room shell hooks ----------

  createRoom(code: string, name: string): { room: KrRoom; playerId: string } {
    const seat = this.newSeat(name, COLORS[0]);
    const room: KrRoom = {
      kind: 'krone',
      code,
      hostId: seat.id,
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      emptyTimer: null,
      seats: [seat],
      match: null,
      lands: classic,
      goneSince: new Map(),
      awayTimer: null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: KrRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: KrRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: KrRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: KrRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: KrRoom): boolean {
    return !room.match;
  }

  canPassHost(room: KrRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: KrRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected, away: false } : s));
    if (connected) room.goneSince.delete(id);
    else room.goneSince.set(id, this.host.now());
    this.watchAbsent(room);
  }

  dropSeat(room: KrRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: KrRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  /** Keep the other seats’ defensive orders hidden. */
  commit(room: KrRoom): void {
    room.version += 1;
    for (const [playerId, connId] of room.conns) {
      this.host.send(connId, {
        t: 'krState',
        room: this.host.info(room),
        seats: room.seats,
        game: room.match ? viewFor(room.match, playerId) : null,
        lands: room.lands,
        conquest: !!room.conquest,
      });
    }
  }

  release(room: KrRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: KrRoom): void {
    this.schedule(room);
  }

  dispose(room: KrRoom): void {
    this.clearTimer(room);
    if (room.awayTimer !== null) this.deps.clearTimeout(room.awayTimer);
    room.awayTimer = null;
  }

  exportRoom(room: KrRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'krone',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      kr: { seats: room.seats, game: room.match, lands: room.lands, conquest: room.conquest },
    };
  }

  importRoom(copy: RoomSnapshot): KrRoom | null {
    if (copy.game !== 'krone' || !copy.kr) return null;
    return {
      kind: 'krone',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      match: copy.kr.game,
      lands: copy.kr.lands ?? classic,
      conquest: copy.kr.conquest,
      seats: copy.kr.seats.map((s) => ({ ...s, connected: !!s.isBot, away: false })),
      goneSince: new Map(copy.kr.seats.filter((s) => !s.isBot).map((s) => [s.id, this.host.now()])),
      awayTimer: null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
  }

  afterImport(room: KrRoom): void {
    this.watchAbsent(room);
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: KrRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length < 2) throw new RequestError('BAD_REQUEST', `Mindestens 2 Spieler nötig.`);
    this.clearTimer(room);
    const state = createGame(
      room.seats.map((s) => ({ id: s.id, name: s.name, color: s.color })),
      room.rng,
      room.lands,
      room.conquest,
    );
    room.busyUntil = 0;
    this.commitResult(room, state);
  }

  private addBot(room: KrRoom, playerId: string): void {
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

  /** Hands the seats of players who stay away to a bot; the next deadline sets the clock. */
  private watchAbsent(room: KrRoom): void {
    if (room.awayTimer !== null) this.deps.clearTimeout(room.awayTimer);
    room.awayTimer = null;
    const waiting = room.seats.filter((s) => !s.away && room.goneSince.has(s.id));
    if (!waiting.length) return;
    const left = Math.min(...waiting.map((s) => room.goneSince.get(s.id)!)) + AWAY_MS - this.host.now();
    room.awayTimer = this.deps.setTimeout(
      () => {
        room.awayTimer = null;
        if (!this.host.isLive(room)) return;
        const now = this.host.now();
        const gone = (s: FbSeat) => !s.connected && now - (room.goneSince.get(s.id) ?? now) >= AWAY_MS;
        room.seats = room.seats.map((s) => (gone(s) ? { ...s, away: true } : s));
        this.watchAbsent(room);
        this.host.changed(room, []);
      },
      Math.max(0, left),
    );
  }

  private clearTimer(room: KrRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
  }

  private schedule(room: KrRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || room.conns.size === 0) return this.clearTimer(room);
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    // a bot moves after what is still being shown
    const busy = Math.max(0, room.busyUntil - this.host.now());
    const delay = seat?.isBot || seat?.away ? 200 + busy : null;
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
      // a refused move must not stop the game: the bot passes instead
      const r = applyAction(now, cur.id, a, room.rng) ?? applyAction(now, cur.id, { seq: now.seq, type: 'end', plan: 0 }, room.rng);
      if (!r) return;
      this.commitResult(room, r);
    }, delay!);
  }

  private commitResult(room: KrRoom, state: State): void {
    const before = room.match,
      victim = state.battle && room.seats.find((s) => s.id === state.players[state.battle!.def]?.id);
    room.match = state;
    // whoever is attacked sees the whole duel and reads its outcome
    room.busyUntil =
      this.host.now() +
      (room.brisk ? 0.6 : 1) *
        (state.battle
          ? victim && !victim.isBot && !victim.away
            ? SHOW.defended
            : SHOW.fight
          : !state.seq
            ? SHOW.lots + SHOW.lot * (state.start?.length ?? 0)
            : before?.current === state.current && before.round === state.round
              ? SHOW.move
              : SHOW.turn);
    this.host.changed(room, []);
  }

  // ---------- helpers ----------

  private newSeat(name: string, sign: string): FbSeat {
    return { id: this.deps.randomId(8), name, color: sign, connected: true };
  }

  private freeColor(room: KrRoom): string | undefined {
    if (room.seats.length >= MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return COLORS.find((c) => !used.has(c));
  }

  /** seats keep the order players joined in (signs can change in the lobby) */
  private setSeats(room: KrRoom, seats: FbSeat[]): void {
    room.seats = seats;
  }
}
