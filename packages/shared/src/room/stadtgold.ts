// Stadtgold: lobby rules (tokens, settings, 2-8 seats), start, action routing and timers
// (turn timer, quick-game time limit, auto-play for disconnected players).

import {
  SG_COLORS,
  SG_MAX_PLAYERS,
  SG_MIN_PLAYERS,
  SG_TOKENS,
  type SgSeat,
  type SgToken,
} from '../protocol';
import { lobbyState } from './mensch';
import {
  applyAction,
  createGame,
  isError,
  mergeSettings,
  timeoutAction,
  type Action,
  type ActionDraft,
  type GameEvent,
  type Rng,
  type Settings,
  type SettingsInput,
  type State,
} from '../stadtgold';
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

export interface SgRoom extends RoomBase {
  kind: 'stadtgold';
  seats: SgSeat[];
  settings: Settings;
  /** null in the lobby */
  match: State | null;
  rng: Rng;
  /** true while nobody is connected: timers are off and the turn deadline is renewed on return */
  paused: boolean;
  turnTimer: TimerHandle | null;
  limitTimer: TimerHandle | null;
  idleTimer: TimerHandle | null;
  idleKey: string | null;
}

const MAX_TIMEOUT_LOOP = 10;
const NO_SG_MATCH = 'Das Spiel läuft nicht.';

function num(v: unknown, what: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new RequestError('BAD_REQUEST', `${what} ist ungültig.`);
  return v;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Validates and clamps host-edited settings, merged over the current ones. Official rules stay default. */
export function sanitizeSettings(current: Settings, raw: unknown): Settings {
  if (!isObject(raw)) throw new RequestError('BAD_REQUEST', 'Einstellungen sind ungültig.');
  const house = { ...current.house };
  const h = raw.house;
  if (h !== undefined) {
    if (!isObject(h)) throw new RequestError('BAD_REQUEST', 'Einstellungen sind ungültig.');
    if (h.startingMoney !== undefined) {
      house.startingMoney = clamp(Math.round(num(h.startingMoney, 'Startgeld') / 50) * 50, 500, 5000);
    }
    if (h.startingProperties !== undefined) {
      house.startingProperties = clamp(Math.round(num(h.startingProperties, 'Startgrundstücke')), 0, 6);
    }
    if (h.timeLimitMinutes !== undefined) {
      house.timeLimitMinutes = clamp(Math.round(num(h.timeLimitMinutes, 'Zeitlimit')), 0, 240);
    }
    if (h.turnTimerSeconds !== undefined) {
      const v = Math.round(num(h.turnTimerSeconds, 'Zugtimer'));
      house.turnTimerSeconds = v <= 0 ? 0 : clamp(v, 15, 300);
    }
    if (h.freeParkingJackpot !== undefined) {
      if (typeof h.freeParkingJackpot !== 'boolean') throw new RequestError('BAD_REQUEST', 'Jackpot ist ungültig.');
      house.freeParkingJackpot = h.freeParkingJackpot;
    }
  }
  let animationSpeed = current.animationSpeed;
  if (raw.animationSpeed !== undefined) {
    if (raw.animationSpeed !== 'slow' && raw.animationSpeed !== 'normal' && raw.animationSpeed !== 'fast') {
      throw new RequestError('BAD_REQUEST', 'Animationstempo ist ungültig.');
    }
    animationSpeed = raw.animationSpeed;
  }
  const input: SettingsInput = { boardId: current.boardId, official: current.official, house, animationSpeed };
  try {
    return mergeSettings(input);
  } catch {
    throw new RequestError('BAD_REQUEST', 'Einstellungen sind ungültig.');
  }
}

function isSgToken(v: unknown): v is SgToken {
  return typeof v === 'string' && (SG_TOKENS as readonly string[]).includes(v);
}

export class StadtgoldModule implements GameModule<SgRoom> {
  readonly id = 'stadtgold' as const;

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'sgPickToken' || t === 'sgSettings' || t === 'sgAction';
  }

  handle(room: SgRoom, playerId: string, _connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'sgPickToken':
        return this.pickToken(room, playerId, msg.token);
      case 'sgSettings':
        return this.setSettings(room, playerId, msg.settings);
      case 'sgAction':
        return this.action(room, playerId, msg.action);
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  // ---------- room shell hooks ----------

  createRoom(code: string, name: string): { room: SgRoom; playerId: string } {
    const seat = this.newSeat(name, SG_COLORS[0]);
    const room: SgRoom = {
      kind: 'stadtgold',
      code,
      hostId: seat.id,
      secrets: new Map(),
      conns: new Map(),
      version: 1,
      emptyTimer: null,
      seats: [seat],
      settings: mergeSettings(),
      match: null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      paused: false,
      turnTimer: null,
      limitTimer: null,
      idleTimer: null,
      idleKey: null,
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: SgRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= SG_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: SgRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: SgRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }

  seats(room: SgRoom): { id: string; isBot: boolean }[] {
    return room.seats.map((s) => ({ id: s.id, isBot: false }));
  }

  /** Lobby = no game yet, or the last game is over (play again). */
  isLobby(room: SgRoom): boolean {
    return !room.match;
  }

  canPassHost(room: SgRoom): boolean {
    return !room.match || room.match.phase === 'gameOver';
  }

  setConnected(room: SgRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
  }

  dropSeat(room: SgRoom, id: string): void {
    this.setSeats(
      room,
      room.seats.filter((s) => s.id !== id),
    );
  }

  welcomeColor(room: SgRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  /** Back from nobody-connected: the turn timer starts afresh, the players were not there to act. */
  prepare(room: SgRoom): void {
    if (!room.paused || room.conns.size === 0) return;
    room.paused = false;
    const m = room.match;
    if (m && m.phase !== 'gameOver' && m.settings.house.turnTimerSeconds > 0) {
      room.match = { ...m, turnDeadline: this.host.now() + m.settings.house.turnTimerSeconds * 1000 };
    }
  }

  commit(room: SgRoom, events: unknown[]): void {
    room.version += 1;
    this.host.broadcast(room, {
      t: 'sgState',
      room: this.host.info(room),
      seats: room.seats,
      settings: room.settings,
      game: room.match,
      events: events as GameEvent[],
    });
  }

  afterChange(room: SgRoom): void {
    this.schedule(room);
  }

  dispose(room: SgRoom): void {
    this.clearTimers(room);
  }

  exportRoom(room: SgRoom): RoomSnapshot {
    return {
      v: 1,
      game: 'stadtgold',
      code: room.code,
      hostId: room.hostId,
      state: lobbyState([], 1),
      secrets: Object.fromEntries(room.secrets),
      version: room.version,
      autoplayFor: null,
      sg: { seats: room.seats, settings: room.settings, game: room.match },
    };
  }

  importRoom(copy: RoomSnapshot): SgRoom | null {
    if (copy.game !== 'stadtgold' || !copy.sg) return null;
    return {
      kind: 'stadtgold',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.sg.seats.map((s) => ({ ...s, connected: false })),
      settings: copy.sg.settings,
      match: copy.sg.game,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      paused: true,
      turnTimer: null,
      limitTimer: null,
      idleTimer: null,
      idleKey: null,
    };
  }

  afterImport(room: SgRoom): void {
    this.schedule(room); // no-op until someone is connected
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private requireLobby(room: SgRoom): void {
    if (room.match && room.match.phase !== 'gameOver') {
      throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    }
  }

  private pickToken(room: SgRoom, playerId: string, token: unknown): void {
    this.requireLobby(room);
    if (!isSgToken(token)) throw new RequestError('BAD_REQUEST', 'Diese Figur gibt es nicht.');
    if (room.seats.some((s) => s.id !== playerId && s.token === token)) {
      throw new RequestError('TOKEN_TAKEN', 'Diese Figur ist schon vergeben.');
    }
    room.seats = room.seats.map((s) => (s.id === playerId ? { ...s, token } : s));
    this.host.changed(room, []);
  }

  private setSettings(room: SgRoom, playerId: string, raw: unknown): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    room.settings = sanitizeSettings(room.settings, raw);
    this.host.changed(room, []);
  }

  private start(room: SgRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    if (room.seats.length < SG_MIN_PLAYERS) {
      throw new RequestError('BAD_REQUEST', `Mindestens ${SG_MIN_PLAYERS} Spieler nötig.`);
    }
    if (room.seats.some((s) => !s.token)) {
      throw new RequestError('BAD_REQUEST', 'Alle Spieler brauchen eine Figur.');
    }
    this.clearTimers(room);
    room.match = createGame(
      room.seats.map((s) => ({ id: s.id, name: s.name, color: s.color, token: s.token! })),
      room.settings,
      room.rng,
      this.host.now(),
    );
    this.host.changed(room, []);
  }

  // ---------- game actions ----------

  private action(room: SgRoom, playerId: string, raw: unknown): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', NO_SG_MATCH);
    if (!isObject(raw) || typeof raw.type !== 'string' || !Number.isInteger(raw.seq)) {
      throw new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
    }
    if (m.players.find((p) => p.id === playerId)?.eliminated) {
      throw new RequestError('NOT_YOUR_TURN', 'Du bist ausgeschieden.');
    }
    let action = raw as unknown as Action;
    // The clock is the host's, whatever the client claims.
    if (action.type === 'timeUp') action = { ...action, now: this.host.now() };
    this.apply(room, playerId, action);
  }

  /** Applies an action; on error tells only `playerId` (when `reportTo` is set). Returns true on success. */
  private apply(room: SgRoom, playerId: string, action: Action, reportTo = true): boolean {
    const m = room.match!;
    const r = applyAction(m, playerId, action, room.rng, this.host.now());
    if (isError(r)) {
      const conn = room.conns.get(playerId);
      if (reportTo && conn !== undefined) {
        this.host.send(conn, { t: 'sgError', code: r.error, message: r.message, seq: action.seq });
      }
      return false;
    }
    room.match = r.state;
    this.host.changed(room, r.events);
    return true;
  }

  // ---------- timers ----------

  private clearTimers(room: SgRoom): void {
    for (const key of ['turnTimer', 'limitTimer', 'idleTimer'] as const) {
      if (room[key] !== null) this.deps.clearTimeout(room[key]);
      room[key] = null;
    }
    room.idleKey = null;
  }

  private schedule(room: SgRoom): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver') {
      this.clearTimers(room);
      return;
    }
    if (room.conns.size === 0) {
      // Nobody watching: pause until someone reconnects.
      this.clearTimers(room);
      room.paused = true;
      return;
    }
    const now = this.host.now();
    const seq = m.seq;

    if (room.turnTimer !== null) this.deps.clearTimeout(room.turnTimer);
    room.turnTimer = null;
    if (m.settings.house.turnTimerSeconds > 0 && m.turnDeadline !== null) {
      room.turnTimer = this.deps.setTimeout(() => {
        room.turnTimer = null;
        if (!this.host.isLive(room) || room.match?.seq !== seq) return;
        this.expire(room);
      }, Math.max(0, m.turnDeadline - now));
    }

    if (room.limitTimer !== null) this.deps.clearTimeout(room.limitTimer);
    room.limitTimer = null;
    const limit = m.settings.house.timeLimitMinutes;
    if (limit > 0) {
      this.armLimit(room, Math.max(0, m.startedAt + limit * 60_000 - now));
    }

    this.scheduleIdle(room);
  }

  private armLimit(room: SgRoom, delay: number): void {
    room.limitTimer = this.deps.setTimeout(() => {
      room.limitTimer = null;
      const m = room.match;
      if (!this.host.isLive(room) || !m || m.phase === 'gameOver') return;
      const who = m.players.find((p) => !p.eliminated)!.id;
      const ok = this.apply(room, who, { type: 'timeUp', now: this.host.now(), seq: m.seq }, false);
      if (!ok && this.host.isLive(room) && room.match === m) this.armLimit(room, 1000); // clock a hair early
    }, delay);
  }

  /** The turn timer ran out: play the default action (all remaining auction participants pass). */
  private expire(room: SgRoom): void {
    const events: GameEvent[] = [];
    let applied = false;
    for (let i = 0; i < MAX_TIMEOUT_LOOP; i++) {
      const m = room.match;
      if (!m || m.phase === 'gameOver') break;
      const t = timeoutAction(m);
      if (!t) break;
      const wasAuction = m.phase === 'auction';
      const r = applyAction(m, t.playerId, { ...t.action, seq: m.seq } as Action, room.rng, this.host.now());
      if (isError(r)) break;
      room.match = r.state;
      applied = true;
      events.push(...r.events);
      if (!wasAuction || r.state.phase !== 'auction') break;
    }
    if (applied) this.host.changed(room, events);
  }

  private isConnected(room: SgRoom, id: string): boolean {
    return room.seats.find((s) => s.id === id)?.connected === true;
  }

  /** The disconnected player (if any) the game is waiting for, with the action that unblocks it. */
  private idleTarget(room: SgRoom): { playerId: string; action: ActionDraft } | null {
    const m = room.match;
    if (!m || m.phase === 'gameOver') return null;
    if (m.phase === 'auction' && m.auction) {
      const a = m.auction;
      const id = a.participants.find((x) => !a.passed.includes(x) && x !== a.highBidder && !this.isConnected(room, x));
      return id ? { playerId: id, action: { type: 'passAuction' } } : null;
    }
    const t = timeoutAction(m);
    return t && !this.isConnected(room, t.playerId) ? t : null;
  }

  private scheduleIdle(room: SgRoom): void {
    const m = room.match!;
    const target = this.idleTarget(room);
    const key = target ? `${m.seq}:${target.playerId}` : null;
    if (key === room.idleKey) return; // already waiting for exactly this
    if (room.idleTimer !== null) this.deps.clearTimeout(room.idleTimer);
    room.idleTimer = null;
    room.idleKey = key;
    if (!target || key === null) return;
    room.idleTimer = this.deps.setTimeout(() => {
      room.idleTimer = null;
      room.idleKey = null;
      if (!this.host.isLive(room) || !room.match) return;
      const now = this.idleTarget(room);
      if (!now || `${room.match.seq}:${now.playerId}` !== key) return;
      this.apply(room, now.playerId, { ...now.action, seq: room.match.seq } as Action, false);
    }, DELAYS.sgDisconnected);
  }

  // ---------- helpers ----------

  private newSeat(name: string, color: string): SgSeat {
    return { id: this.deps.randomId(8), name, color, token: null, connected: true };
  }

  private freeColor(room: SgRoom): string | undefined {
    const used = new Set(room.seats.map((s) => s.color));
    return SG_COLORS.find((c) => !used.has(c));
  }

  private setSeats(room: SgRoom, seats: SgSeat[]): void {
    const order = (c: string) => (SG_COLORS as readonly string[]).indexOf(c);
    room.seats = [...seats].sort((a, b) => order(a.color) - order(b.color));
  }
}
