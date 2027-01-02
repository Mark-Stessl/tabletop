// Hoppelstumpf: lobby (2-4 seats, bots), start / play again, draw and hop actions, bots, takeover for
// disconnected players. Everybody first chooses a team of rabbits. The deck order and
// the others' traps are secret: everyone gets their own view.

import { HP_MAPS, HP_SEAT_COLORS, type HpMap, type HpSeat } from '../protocol';
import { lobbyState } from './mensch';
import { HP_MAX_PLAYERS, HP_MIN_PLAYERS, TEAM, animTime, applyAction, botAction, chooseTeams, createGame, eventsFor, isError, isTeam, randomTeam, viewFor, type Action, type GameEvent, type State } from '../hoppel';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface HpRoom extends RoomBase {
  kind: 'hoppel';
  seats: HpSeat[];
  map: HpMap;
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
  if (raw.type === 'draw') return { type: 'draw', seq: raw.seq as number };
  if (raw.type === 'turn') return { type: 'turn', seq: raw.seq as number };
  if (raw.type === 'move' && Number.isInteger(raw.rabbit)) return { type: 'move', seq: raw.seq as number, rabbit: raw.rabbit as number, ...(Number.isInteger(raw.steps) ? { steps: raw.steps as number } : {}) };
  if (raw.type === 'plank' && Number.isInteger(raw.space)) return { type: 'plank', seq: raw.seq as number, space: raw.space as number };
  if (raw.type === 'push' && typeof raw.player === 'string' && Number.isInteger(raw.rabbit) && (raw.dir === 1 || raw.dir === -1))
    return { type: 'push', seq: raw.seq as number, player: raw.player, rabbit: raw.rabbit as number, dir: raw.dir };
  if (raw.type === 'rope' && Number.isInteger(raw.rabbit)) return { type: 'rope', seq: raw.seq as number, rabbit: raw.rabbit as number };
  if (raw.type === 'trap' && Number.isInteger(raw.space)) return { type: 'trap', seq: raw.seq as number, space: raw.space as number };
  if (raw.type === 'spin') return { type: 'spin', seq: raw.seq as number };
  if (raw.type === 'team' && isTeam(raw.team)) return { type: 'team', seq: raw.seq as number, team: [...raw.team] };
  throw bad();
}

/** whose turn it is; while the teams are chosen: the first bot or missing player who has not chosen */
function acting(room: HpRoom, m: State): string | undefined {
  if (m.phase !== 'team') return m.players[m.current]!.id;
  return m.players.find((p) => !p.picked && room.seats.some((s) => s.id === p.id && (s.isBot || !s.connected)))?.id;
}

export class HoppelModule implements GameModule<HpRoom> {
  readonly id = 'hoppel' as const;

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'hpAction' || t === 'hpMap';
  }

  handle(room: HpRoom, playerId: string, _connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'hpMap':
        return this.setMap(room, playerId, msg.map);
      case 'hpAction': {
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

  createRoom(code: string, name: string): { room: HpRoom; playerId: string } {
    const seat = this.newSeat(name, HP_SEAT_COLORS[0]);
    const room: HpRoom = {
      kind: 'hoppel',
      code,
      hostId: seat.id,
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      emptyTimer: null,
      seats: [seat],
      map: 'stump',
      match: null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: HpRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= HP_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: HpRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: HpRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: HpRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }

  isLobby(room: HpRoom): boolean {
    return !room.match;
  }

  canPassHost(room: HpRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: HpRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: HpRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: HpRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  commit(room: HpRoom, events: unknown[]): void {
    room.version += 1;
    for (const [playerId, connId] of room.conns)
      this.host.send(connId, {
        t: 'hpState',
        room: this.host.info(room),
        seats: room.seats,
        map: room.map,
        game: room.match ? viewFor(room.match, playerId) : null,
        events: eventsFor(events as GameEvent[], playerId),
      });
  }

  release(room: HpRoom, heldMs: number): void {
    room.busyUntil += heldMs;
  }

  afterChange(room: HpRoom): void {
    this.schedule(room);
  }

  dispose(room: HpRoom): void {
    this.clearTimer(room);
  }

  exportRoom(room: HpRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'hoppel',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      hp: { seats: room.seats, game: room.match, map: room.map },
    };
  }

  importRoom(copy: RoomSnapshot): HpRoom | null {
    if (copy.game !== 'hoppel' || !copy.hp) return null;
    return {
      kind: 'hoppel',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.hp.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      // a game saved before the special cards has no planks or skills yet
      match: copy.hp.game && { ...copy.hp.game, planks: copy.hp.game.planks ?? [], traps: copy.hp.game.traps ?? [], spun: copy.hp.game.spun ?? false, moved: copy.hp.game.moved ?? [], players: copy.hp.game.players.map((p) => ({ ...p, team: p.team ?? [...TEAM], picked: p.picked ?? true, turns: p.turns ?? 1, used: p.used ?? p.rabbits.map(() => false) })) },
      map: copy.hp.map ?? 'stump',
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      actTimer: null,
      actKey: null,
      busyUntil: 0,
    };
  }

  afterImport(room: HpRoom): void {
    this.schedule(room);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private start(room: HpRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    if (room.match && room.match.phase !== 'gameOver') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length < HP_MIN_PLAYERS) throw new RequestError('BAD_REQUEST', `Mindestens ${HP_MIN_PLAYERS} Spieler nötig.`);
    this.clearTimer(room);
    let game = chooseTeams(
      createGame(
        room.seats.map((s) => ({ id: s.id, name: s.name, color: s.color })),
        room.rng,
      ),
    );
    // bots know at once; the dice roll when the last player has chosen
    for (const s of room.seats) {
      const r = s.isBot ? applyAction(game, s.id, { type: 'team', seq: game.seq, team: randomTeam(room.rng) }, room.rng) : null;
      if (r && !isError(r)) game = r.state;
    }
    room.busyUntil = 0;
    this.commitResult(room, game, [{ type: 'started', players: game.players.map((p) => p.id) }]);
  }

  private setMap(room: HpRoom, playerId: string, raw: unknown): void {
    this.host.requireHost(room, playerId);
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (!HP_MAPS.includes(raw as HpMap)) throw new RequestError('BAD_REQUEST', 'Diese Karte gibt es nicht.');
    room.map = raw as HpMap;
    this.host.changed(room, []);
  }

  private addBot(room: HpRoom, playerId: string): void {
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

  private clearTimer(room: HpRoom): void {
    if (room.actTimer !== null) this.deps.clearTimeout(room.actTimer);
    room.actTimer = null;
    room.actKey = null;
  }

  private schedule(room: HpRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver' || room.conns.size === 0) return this.clearTimer(room);
    const cur = acting(room, m);
    if (!cur) return this.clearTimer(room);
    const seat = room.seats.find((s) => s.id === cur);
    const pace = DELAYS.hpBot + Math.max(0, room.busyUntil - this.host.now());
    const delay = seat?.isBot ? pace : seat && !seat.connected ? this.host.standIn(room, cur, pace) : null;
    const key = delay === null ? null : `${m.seq}:${cur}`;
    if (key === room.actKey) return;
    this.clearTimer(room);
    room.actKey = key;
    if (key === null) return;
    room.actTimer = this.deps.setTimeout(() => {
      room.actTimer = null;
      room.actKey = null;
      const now = room.match;
      if (!this.host.isLive(room) || !now || `${now.seq}:${acting(room, now)}` !== key) return;
      const a: Action | null = now.phase === 'team' ? { type: 'team', seq: now.seq, team: randomTeam(room.rng) } : botAction(now);
      if (!a) return;
      const r = applyAction(now, cur, a, room.rng);
      if (isError(r)) {
        console.error(`[rooms] hoppel bot action failed in ${room.code}`, r.message);
        return;
      }
      this.commitResult(room, r.state, r.events);
    }, delay!);
  }

  private commitResult(room: HpRoom, state: State, events: GameEvent[]): void {
    room.match = state;
    room.busyUntil = Math.max(room.busyUntil, this.host.now()) + animTime(events);
    this.host.changed(room, events);
  }

  // ---------- helpers ----------

  private newSeat(name: string, color: string): HpSeat {
    return { id: this.deps.randomId(8), name, color, connected: true };
  }

  private freeColor(room: HpRoom): string | undefined {
    if (room.seats.length >= HP_MAX_PLAYERS) return undefined;
    const used = new Set(room.seats.map((s) => s.color));
    return HP_SEAT_COLORS.find((c) => !used.has(c));
  }

  private setSeats(room: HpRoom, seats: HpSeat[]): void {
    const order = (c: string) => (HP_SEAT_COLORS as readonly string[]).indexOf(c);
    room.seats = [...seats].sort((a, b) => order(a.color) - order(b.color));
  }
}
