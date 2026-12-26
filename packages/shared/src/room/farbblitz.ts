// Farbblitz: lobby (2-6 seats, bots), start / play again, actions, bots, catching players who forgot
// to call their last card, takeover for disconnected players. Hands are secret: every player gets
// their own view of the game (farbblitz/engine.ts viewFor / eventsFor).

import { FB_MAX_PLAYERS, FB_MIN_PLAYERS, FB_SEAT_COLORS, type FbSeat } from '../protocol';
import { lobbyState } from './mensch';
import { animTime, applyAction, FB_MODES, HAND_SIZE, type FbMode, botAction, createGame, endNow, eventsFor as eventsOf, isError, viewFor as viewOf, type Action, type GameEvent, type State } from '../farbblitz';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface FbRoom extends RoomBase {
  kind: 'farbblitz';
  seats: FbSeat[];
  /** null in the lobby */
  match: State | null;
  rng: Rng;
  /** pending bot / takeover move, keyed by seq */
  actTimer: TimerHandle | null;
  actKey: string | null;
  /** pending catch of an exposed player, keyed by the player */
  catchTimer: TimerHandle | null;
  catchKey: string | null;
  /** who forgot to call → host clock from which they can be caught (until then nobody sees it) */
  catchFrom?: Map<string, number>;
  revealTimer?: TimerHandle | null;
  /** host clock until which the table is still animating the last events (bots wait for it) */
  busyUntil: number;
  /** the rules for the next game (host's choice in the lobby) */
  mode: FbMode;
}

const BOT_NAMES = ['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];
const FB_COLORS = ['red', 'yellow', 'green', 'blue'];

/** Checks the shape of a client action (the engine checks the rules). */
function cleanAction(raw: unknown): Action {
  const bad = () => new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
  if (!isObject(raw) || typeof raw.type !== 'string') throw bad();
  switch (raw.type) {
    case 'call':
      return { type: 'call' };
    case 'catch':
      if (typeof raw.target !== 'string' || raw.target.length > 64) throw bad();
      return { type: 'catch', target: raw.target };
    case 'draw':
    case 'pass':
      if (!Number.isInteger(raw.seq)) throw bad();
      return { type: raw.type, seq: raw.seq as number };
    case 'roulette':
      if (!Number.isInteger(raw.seq) || !FB_COLORS.includes(raw.color as string)) throw bad();
      return { type: 'roulette', seq: raw.seq as number, color: raw.color as Extract<Action, { type: 'roulette' }>['color'] };
    case 'play': {
      if (!Number.isInteger(raw.seq) || !Number.isInteger(raw.card)) throw bad();
      if (raw.color !== undefined && !FB_COLORS.includes(raw.color as string)) throw bad();
      if (raw.target !== undefined && (typeof raw.target !== 'string' || raw.target.length > 64)) throw bad();
      const a: Extract<Action, { type: 'play' }> = { type: 'play', seq: raw.seq as number, card: raw.card as number, call: raw.call === true };
      if (raw.color !== undefined) a.color = raw.color as (typeof a)['color'];
      if (raw.target !== undefined) a.target = raw.target as string;
      return a;
    }
    default:
      throw bad();
  }
}

export class FarbblitzModule implements GameModule<FbRoom> {
  readonly id = 'farbblitz' as const;

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'fbAction' || t === 'fbMode';
  }

  handle(room: FbRoom, playerId: string, _connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'fbMode': {
        this.host.requireHost(room, playerId);
        this.requireLobby(room);
        if (!FB_MODES.includes(msg.mode as FbMode)) throw new RequestError('BAD_REQUEST', 'Unbekannter Modus.');
        room.mode = msg.mode as FbMode;
        this.host.changed(room, []);
        return;
      }
      case 'fbAction': {
        const m = room.match;
        if (!m || m.phase !== 'playing') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
        const action = cleanAction(msg.action);
        if (action.type === 'catch' && this.inGrace(room, action.target)) throw new RequestError('ILLEGAL_MOVE', 'Da gibt es niemanden zu erwischen.');
        const r = applyAction(m, playerId, action, room.rng);
        if (isError(r)) throw new RequestError(r.error === 'NOT_YOUR_TURN' ? 'NOT_YOUR_TURN' : 'ILLEGAL_MOVE', r.message);
        this.commitResult(room, r.state, r.events);
        return;
      }
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  // ---------- room shell hooks ----------

  createRoom(code: string, name: string): { room: FbRoom; playerId: string } {
    const seat = this.newSeat(name, FB_SEAT_COLORS[0]);
    const room: FbRoom = {
      kind: 'farbblitz',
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
      catchTimer: null,
      catchKey: null,
      busyUntil: 0,
      mode: 'classic',
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: FbRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= FB_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: FbRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: FbRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: FbRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: FbRoom): boolean {
    return !room.match;
  }

  canPassHost(room: FbRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: FbRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: FbRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: FbRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  /** Everyone gets their own view: their hand, the others' card counts. */
  commit(room: FbRoom, events: unknown[]): void {
    room.version += 1;
    const evs = events as GameEvent[];
    for (const [playerId, connId] of room.conns) {
      this.host.send(connId, {
        t: 'fbState',
        room: this.host.info(room),
        seats: room.seats,
        mode: room.mode,
        game: room.match ? this.hideGrace(room, viewOf(room.match, playerId)) : null,
        events: eventsOf(evs, playerId),
      });
    }
  }

  release(room: FbRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: FbRoom): void {
    this.schedule(room);
  }

  dispose(room: FbRoom): void {
    this.clearTimers(room);
  }

  exportRoom(room: FbRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'farbblitz',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      fb: { seats: room.seats, game: room.match, mode: room.mode },
    };
  }

  importRoom(copy: RoomSnapshot): FbRoom | null {
    if (copy.game !== 'farbblitz' || !copy.fb) return null;
    return {
      kind: 'farbblitz',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.fb.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      match: copy.fb.game,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      catchTimer: null,
      catchKey: null,
      busyUntil: 0,
      mode: copy.fb.mode ?? 'classic',
    };
  }

  afterImport(room: FbRoom): void {
    this.schedule(room); // no-op until someone is connected
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private requireLobby(room: FbRoom): void {
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
  }

  private start(room: FbRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    if (room.seats.length < FB_MIN_PLAYERS) throw new RequestError('BAD_REQUEST', `Mindestens ${FB_MIN_PLAYERS} Spieler nötig.`);
    this.clearTimers(room);
    const game = createGame(
      room.seats.map((s) => ({ id: s.id, name: s.name, color: s.color })),
      room.rng,
      room.mode,
    );
    room.busyUntil = 0;
    this.commitResult(room, game, [{ type: 'dealt', players: game.players.map((p) => p.id), count: HAND_SIZE }]);
  }

  private addBot(room: FbRoom, playerId: string): void {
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

  // ---------- time to call ----------

  private inGrace(room: FbRoom, id: string): boolean {
    return (room.catchFrom?.get(id) ?? 0) > this.host.now();
  }

  private hideGrace<V extends { players: { id: string; exposed: boolean }[] }>(room: FbRoom, view: V): V {
    return { ...view, players: view.players.map((p) => (p.exposed && this.inGrace(room, p.id) ? { ...p, exposed: false } : p)) };
  }

  // ---------- automation ----------

  private clearTimers(room: FbRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    if (room.catchTimer !== null) this.deps.clearTimeout(room.catchTimer);
    if (room.revealTimer) this.deps.clearTimeout(room.revealTimer);
    room.actTimer = room.catchTimer = room.revealTimer = null;
    room.actKey = room.catchKey = null;
  }

  private schedule(room: FbRoom): void {
    const m = room.match;
    // nobody watching, or no game: pause
    if (!m || m.phase !== 'playing' || room.conns.size === 0) return this.clearTimers(room);

    // the current player's move: a bot after a short pause, a disconnected human after the takeover delay
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    // bots wait until the table has shown what just happened
    const pace = DELAYS.fbBot + Math.max(0, room.busyUntil - this.host.now());
    const delay = seat?.isBot ? pace : seat && !seat.connected ? this.host.standIn(room, cur.id, pace) : null;
    const actKey = delay === null ? null : `${m.seq}:${cur.id}`;
    if (actKey !== room.actKey) {
      if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
      room.actTimer = null;
      room.actKey = actKey;
      if (actKey !== null) {
        room.actTimer = this.deps.setTimeout(() => {
          room.actTimer = null;
          room.actKey = null;
          const now = room.match;
          if (!this.host.isLive(room) || !now || `${now.seq}:${now.players[now.current]!.id}` !== actKey) return;
          // bots forget to call their last card now and then (someone to catch); takeovers never do
          const forget = !!seat?.isBot && this.deps.randomIndex(5) === 0;
          this.play(room, now.players[now.current]!.id, botAction(now, forget));
        }, delay!);
      }
    }

    // the time to call is over: show everyone who can be caught now
    if (room.revealTimer) this.deps.clearTimeout(room.revealTimer);
    room.revealTimer = null;
    const waits = m.players.filter((p) => p.exposed && this.inGrace(room, p.id)).map((p) => room.catchFrom!.get(p.id)! - this.host.now());
    if (waits.length) {
      room.revealTimer = this.deps.setTimeout(() => {
        room.revealTimer = null;
        if (this.host.isLive(room)) this.host.changed(room, []);
      }, Math.min(...waits));
    }

    // a player who forgot to call: a bot (any but them) catches them
    const exposed = m.players.find((p) => p.exposed);
    const catcher = exposed && room.seats.find((s) => s.isBot && s.id !== exposed.id);
    const catchKey = exposed && catcher ? exposed.id : null;
    if (catchKey !== room.catchKey) {
      if (room.catchTimer !== null) this.deps.clearTimeout(room.catchTimer);
      room.catchTimer = null;
      room.catchKey = catchKey;
      if (catchKey !== null) {
        room.catchTimer = this.deps.setTimeout(() => {
          room.catchTimer = null;
          room.catchKey = null;
          const now = room.match;
          if (!this.host.isLive(room) || !now?.players.find((p) => p.id === catchKey)?.exposed) return;
          this.play(room, catcher!.id, { type: 'catch', target: catchKey });
        }, DELAYS.fbCatch + Math.max(0, room.busyUntil - this.host.now()));
      }
    }
  }

  private play(room: FbRoom, playerId: string, action: Action | null): void {
    if (!room.match || !action) return;
    const r = applyAction(room.match, playerId, action, room.rng);
    if (isError(r)) {
      console.error(`[rooms] farbblitz bot action failed in ${room.code}`, r.message);
      return;
    }
    this.commitResult(room, r.state, r.events);
  }

  private commitResult(room: FbRoom, state: State, events: GameEvent[]): void {
    // nobody human is still playing: no need to watch the bots, end by cards held
    const humanLeft = room.seats.some((x) => !x.isBot && state.players.some((p) => p.id === x.id && !p.out && !p.done));
    if (state.phase === 'playing' && !humanLeft) {
      const r = endNow(state);
      if (!isError(r)) {
        state = r.state;
        events = [...events, ...r.events];
      }
    }
    room.match = state;
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + animTime(events);
    const from = (room.catchFrom ??= new Map());
    for (const p of state.players) {
      if (!p.exposed) from.delete(p.id);
      else if (!from.has(p.id)) from.set(p.id, room.busyUntil + DELAYS.fbCallGrace);
    }
    this.host.changed(room, events);
  }

  // ---------- helpers ----------

  private newSeat(name: string, color: string): FbSeat {
    return { id: this.deps.randomId(8), name, color, connected: true };
  }

  private freeColor(room: FbRoom): string | undefined {
    if (room.seats.length >= FB_MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return FB_SEAT_COLORS.find((c) => !used.has(c));
  }

  private setSeats(room: FbRoom, seats: FbSeat[]): void {
    const order = (c: string) => (FB_SEAT_COLORS as readonly string[]).indexOf(c);
    room.seats = [...seats].sort((a, b) => order(a.color) - order(b.color));
  }
}
