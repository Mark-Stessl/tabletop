// Crocodoc: lobby (2-6 seats, bots), start / play again, the press action, bots, takeover for
// disconnected players. Nobody sees which tooth bites: views leave it out.

import { CR_ANIMALS, CR_SEAT_COLORS, type CrAnimal, type CrSeat } from '../protocol';
import { lobbyState } from './mensch';
import { CR_MAX_PLAYERS, CR_MIN_PLAYERS, eggDuration, animTime, applyAction, botAction, createGame, isError, viewFor, type Action, type GameEvent, type State } from '../crocodoc';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface CrRoom extends RoomBase {
  kind: 'crocodoc'|'eialarm';
  seats: CrSeat[];
  /** which toy animal sits on the table, picked by the host in the lobby */
  animal: CrAnimal;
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
  if (raw.type === 'press' && Number.isInteger(raw.tooth)) return { type: 'press', seq: raw.seq as number, tooth: raw.tooth as number };
  throw bad();
}

export class CrocodocModule implements GameModule<CrRoom> {
  constructor(private host: Host, readonly id: CrRoom['kind'] = 'crocodoc') {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'crAction' || t === 'crAnimal';
  }

  handle(room: CrRoom, playerId: string, _connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'crAnimal':
        return this.setAnimal(room, playerId, msg.animal);
      case 'crAction': {
        const m = room.match;
        if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
        if(this.id==='eialarm' && this.host.now()<room.busyUntil)throw new RequestError('ILLEGAL_MOVE','Hildegard wackelt noch.');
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

  createRoom(code: string, name: string): { room: CrRoom; playerId: string } {
    const seat = this.newSeat(name, CR_SEAT_COLORS[0]);
    const room: CrRoom = {
      kind: this.id,
      code,
      hostId: seat.id,
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      emptyTimer: null,
      seats: [seat],
      animal: 'croco',
      match: null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: CrRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= CR_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: CrRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: CrRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: CrRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: CrRoom): boolean {
    return !room.match;
  }

  canPassHost(room: CrRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: CrRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: CrRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: CrRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  commit(room: CrRoom, events: unknown[]): void {
    room.version += 1;
    this.host.broadcast(room, {
      t: 'crState',
      room: this.host.info(room),
      seats: room.seats,
      animal: room.animal,
      game: room.match ? viewFor(room.match) : null,
      events: events as GameEvent[],
    });
  }

  release(room: CrRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: CrRoom): void {
    this.schedule(room);
  }

  dispose(room: CrRoom): void {
    this.clearTimer(room);
  }

  exportRoom(room: CrRoom): RoomSnapshot {
    return {
      v: 1,
      game: this.id,
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      cr: { seats: room.seats, game: room.match, animal: room.animal },
    };
  }

  importRoom(copy: RoomSnapshot): CrRoom | null {
    if (copy.game !== this.id || !copy.cr) return null;
    return {
      kind: this.id,
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.cr.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      animal: copy.cr.animal ?? 'croco',
      match: copy.cr.game,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
  }

  afterImport(room: CrRoom): void {
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: CrRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length < CR_MIN_PLAYERS) throw new RequestError('BAD_REQUEST', `Mindestens ${CR_MIN_PLAYERS} Spieler nötig.`);
    this.clearTimer(room);
    const game = createGame(
      room.seats.map((s) => ({ id: s.id, name: s.name, color: s.color })),
      room.rng, this.id === 'eialarm',
    );
    room.busyUntil = 0;
    this.commitResult(room, game, [{ type: 'started', players: game.players.map((p) => p.id) }, { type: 'turnStarted', player: game.players[game.current]!.id }]);
  }

  private setAnimal(room: CrRoom, playerId: string, raw: unknown): void {
    this.host.requireHost(room, playerId);
    // the animal may be changed in the lobby and on the end screen (for the next round)
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (!CR_ANIMALS.includes(raw as CrAnimal)) throw new RequestError('BAD_REQUEST', 'Dieses Tier gibt es nicht.');
    room.animal = raw as CrAnimal;
    this.host.changed(room, []);
  }

  private addBot(room: CrRoom, playerId: string): void {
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

  private clearTimer(room: CrRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
  }

  private schedule(room: CrRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || room.conns.size === 0) return this.clearTimer(room);
    const cur = m.players[m.current]!;
    const seat = room.seats.find((s) => s.id === cur.id);
    const pace = DELAYS.crBot + Math.max(0, room.busyUntil - this.host.now());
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
        console.error(`[rooms] crocodoc bot action failed in ${room.code}`, r.message);
        return;
      }
      this.commitResult(room, r.state, r.events);
    }, delay!);
  }

  private commitResult(room: CrRoom, state: State, events: GameEvent[]): void {
    room.match = state;
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + (this.id==='eialarm'?events.reduce((ms,e)=>ms+(e.type==='pressed'?eggDuration(e.bite):0),0):animTime(events));
    this.host.changed(room, events);
  }

  // ---------- helpers ----------

  private newSeat(name: string, color: string): CrSeat {
    return { id: this.deps.randomId(8), name, color, connected: true };
  }

  private freeColor(room: CrRoom): string | undefined {
    if (room.seats.length >= CR_MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return CR_SEAT_COLORS.find((c) => !used.has(c));
  }

  private setSeats(room: CrRoom, seats: CrSeat[]): void {
    const order = (c: string) => (CR_SEAT_COLORS as readonly string[]).indexOf(c);
    room.seats = [...seats].sort((a, b) => order(a.color) - order(b.color));
  }
}
