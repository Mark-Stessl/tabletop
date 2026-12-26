// Seeschlacht: lobby (two captains, one may be a bot of three strengths), start / play again, placing the
// fleet, shooting, bots, takeover for a disconnected captain. Each captain only gets their own fleet
// (seeschlacht/engine.ts viewFor).

import { SE_SEAT_COLORS, type FbSeat } from '../protocol';
import { lobbyState } from './mensch';
import { BOT_LEVELS, SE_PLAYERS, animTime, applyAction, botAction, createGame, isError, viewFor, type Action, type BotLevel, type Fleet, type GameEvent, type State } from '../seeschlacht';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface SeRoom extends RoomBase {
  kind: 'seeschlacht';
  seats: FbSeat[];
  /** how well the bot shoots, picked by the host in the lobby */
  level: BotLevel;
  /** null in the lobby */
  match: State | null;
  rng: Rng;
  actTimer: TimerHandle | null;
  actKey: string | null;
  busyUntil: number;
}

const BOT_NAMES = ['Käpt’n Nemo', 'Blaubart', 'Admiral Kiel', 'Seebär', 'Kombüse', 'Klabautermann'];

function cleanAction(raw: unknown): Action {
  const bad = () => new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
  if (!isObject(raw) || !Number.isInteger(raw.seq)) throw bad();
  if (raw.type === 'fire' && Number.isInteger(raw.cell)) return { type: 'fire', seq: raw.seq as number, cell: raw.cell as number };
  if (raw.type === 'place' && Array.isArray(raw.fleet)) return { type: 'place', seq: raw.seq as number, fleet: raw.fleet as Fleet };
  throw bad();
}

export class SeeschlachtModule implements GameModule<SeRoom> {
  readonly id = 'seeschlacht' as const;

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'seAction' || t === 'seLevel';
  }

  handle(room: SeRoom, playerId: string, _connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'seLevel':
        return this.setLevel(room, playerId, msg.level);
      case 'seAction': {
        const m = room.match;
        if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
        const r = applyAction(m, playerId, cleanAction(msg.action));
        if (isError(r)) throw new RequestError(r.error === 'NOT_YOUR_TURN' ? 'NOT_YOUR_TURN' : 'ILLEGAL_MOVE', r.message);
        this.commitResult(room, r.state, r.events);
        return;
      }
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  // ---------- room shell hooks ----------

  createRoom(code: string, name: string): { room: SeRoom; playerId: string } {
    const seat = this.newSeat(name, SE_SEAT_COLORS[0]);
    const room: SeRoom = {
      kind: 'seeschlacht',
      code,
      hostId: seat.id,
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      emptyTimer: null,
      seats: [seat],
      level: 'medium',
      match: null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: SeRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= SE_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: SeRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: SeRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: SeRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: SeRoom): boolean {
    return !room.match;
  }

  canPassHost(room: SeRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: SeRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: SeRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: SeRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  commit(room: SeRoom, events: unknown[]): void {
    room.version += 1;
    for (const [playerId, connId] of room.conns) {
      this.host.send(connId, {
        t: 'seState',
        room: this.host.info(room),
        seats: room.seats,
        level: room.level,
        game: room.match ? viewFor(room.match, playerId) : null,
        events: events as GameEvent[],
      });
    }
  }

  release(room: SeRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: SeRoom): void {
    this.schedule(room);
  }

  dispose(room: SeRoom): void {
    this.clearTimer(room);
  }

  exportRoom(room: SeRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'seeschlacht',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      se: { seats: room.seats, game: room.match, level: room.level },
    };
  }

  importRoom(copy: RoomSnapshot): SeRoom | null {
    if (copy.game !== 'seeschlacht' || !copy.se) return null;
    return {
      kind: 'seeschlacht',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.se.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      level: copy.se.level ?? 'medium',
      match: copy.se.game,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
  }

  afterImport(room: SeRoom): void {
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: SeRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length < SE_PLAYERS) throw new RequestError('BAD_REQUEST', 'Es braucht zwei Kapitäne – lade jemanden ein oder füge einen Bot hinzu.');
    this.clearTimer(room);
    const game = createGame(
      room.seats.map((s) => ({ id: s.id, name: s.name, color: s.color })),
      room.rng,
    );
    room.busyUntil = 0;
    this.commitResult(room, game, [{ type: 'started', players: [game.players[0].id, game.players[1].id] }]);
  }

  private setLevel(room: SeRoom, playerId: string, raw: unknown): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (!BOT_LEVELS.includes(raw as BotLevel)) throw new RequestError('BAD_REQUEST', 'Diese Stärke gibt es nicht.');
    room.level = raw as BotLevel;
    this.host.changed(room, []);
  }

  private addBot(room: SeRoom, playerId: string): void {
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

  private clearTimer(room: SeRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
  }

  /** who has to move now and whether this host moves for them (a bot, or a captain who is gone) */
  private nextMover(room: SeRoom): { id: string; delay: number } | null {
    const m = room.match;
    if (!m || m.phase === 'gameOver') return null;
    const waits = Math.max(0, room.busyUntil - this.host.now());
    const mover = m.phase === 'placing' ? m.players.find((p) => !p.fleet && room.seats.find((s) => s.id === p.id)?.isBot) ?? m.players.find((p) => !p.fleet && !room.seats.find((s) => s.id === p.id)?.connected) : m.players[m.current]!;
    if (!mover) return null;
    const seat = room.seats.find((s) => s.id === mover.id);
    const pace = (m.phase === 'placing' ? 500 : DELAYS.seBot) + waits;
    if (seat?.isBot) return { id: mover.id, delay: pace };
    if (seat && !seat.connected) return { id: mover.id, delay: this.host.standIn(room, mover.id, pace) };
    return null;
  }

  private schedule(room: SeRoom): void {
    const m = room.match;
    if (!m || room.conns.size === 0) return this.clearTimer(room);
    const mover = this.nextMover(room);
    const key = mover ? `${m.seq}:${mover.id}` : null;
    if (key === room.actKey) return;
    this.clearTimer(room);
    room.actKey = key;
    if (!mover || key === null) return;
    room.actTimer = this.deps.setTimeout(() => {
      room.actTimer = null;
      room.actKey = null;
      const now = room.match;
      if (!this.host.isLive(room) || !now || `${now.seq}:${mover.id}` !== key) return;
      const seat = room.seats.find((s) => s.id === mover.id);
      const a = botAction(now, room.rng, seat?.isBot ? room.level : 'medium', mover.id);
      if (!a) return;
      const r = applyAction(now, mover.id, a);
      if (isError(r)) {
        console.error(`[rooms] seeschlacht bot action failed in ${room.code}`, r.message);
        return;
      }
      this.commitResult(room, r.state, r.events);
    }, mover.delay);
  }

  private commitResult(room: SeRoom, state: State, events: GameEvent[]): void {
    room.match = state;
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + animTime(events);
    this.host.changed(room, events);
  }

  // ---------- helpers ----------

  private newSeat(name: string, color: string): FbSeat {
    return { id: this.deps.randomId(8), name, color, connected: true };
  }

  private freeColor(room: SeRoom): string | undefined {
    if (room.seats.length >= SE_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return SE_SEAT_COLORS.find((c) => !used.has(c));
  }

  private setSeats(room: SeRoom, seats: FbSeat[]): void {
    const order = (c: string) => (SE_SEAT_COLORS as readonly string[]).indexOf(c);
    room.seats = [...seats].sort((a, b) => order(a.color) - order(b.color));
  }
}
