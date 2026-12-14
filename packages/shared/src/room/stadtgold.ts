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
import { SG_MAPS, type SgMap } from '../protocol';
import { lobbyState } from './mensch';
import {
  applyAction,
  botAction,
  botActor,
  createGame,
  isError,
  mergeSettings,
  migrateState,
  rollDice,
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
import { SG_DICE_POSE_MIN_INTERVAL_MS, isDicePose2, roundPose, validateThrow2 } from '../dice2';
import {
  DELAYS,
  RequestError,
  cryptoRng,
  isObject,
  type GameModule,
  type Host,
  type RoomBase,
  type RoomSnapshot,
  type SgPendingRoll,
  type TimerHandle,
} from './shared';

export interface SgRoom extends RoomBase {
  kind: 'stadtgold';
  seats: SgSeat[];
  settings: Settings;
  map: SgMap;
  /** null in the lobby */
  match: State | null;
  rng: Rng;
  /** true while nobody is connected: timers are off and the turn deadline is renewed on return */
  paused: boolean;
  turnTimer: TimerHandle | null;
  limitTimer: TimerHandle | null;
  idleTimer: TimerHandle | null;
  idleKey: string | null;
  /** both values the next roll of the current player will show (drawn when the roll became due) */
  pendingRoll: SgPendingRoll | null;
  /** pending bot action, keyed by game seq + bot id */
  botTimer: TimerHandle | null;
  botKey: string | null;
}

const BOT_NAMES = ['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];

const MAX_TIMEOUT_LOOP = 10;
const NO_SG_MATCH = 'Das Spiel läuft nicht.';

const rollDue = (m: State | null): m is State => !!m && (m.phase === 'orderRoll' || m.phase === 'awaitRoll' || m.phase === 'jailDecision');

/** `base`, except that the first two dice (rng.int(1, 6)) are the pre-rolled values. */
function prerolledRng(dice: readonly [number, number], base: Rng): Rng {
  const q = [...dice];
  return {
    int: (min, max) => (min === 1 && max === 6 && q.length ? q.shift()! : base.int(min, max)),
    shuffle: (a) => base.shuffle(a),
  };
}

function isDieValue(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 6;
}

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
    if (h.auctionSeconds !== undefined) {
      const v = Math.round(num(h.auctionSeconds, 'Bietzeit'));
      house.auctionSeconds = v <= 0 ? 0 : clamp(v, 5, 20);
    }
    // houses may always be built freely (no even-building rule); the old switch is gone.
    // optionalAuction is gone too: declining to buy never starts an auction (old values are ignored)
    house.freeBuilding = true;
    for (const k of ['noBuildInJail', 'doubleGoOnLanding', 'noRentInJail', 'rollForStart'] as const) {
      if (h[k] === undefined) continue;
      if (typeof h[k] !== 'boolean') throw new RequestError('BAD_REQUEST', 'Hausregel ist ungültig.');
      house[k] = h[k] as boolean;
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
  /** connId -> time of the last accepted 'sgDicePose' */
  private lastPose = new Map<string, number>();

  constructor(private host: Host) {}

  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'sgPickToken' || t === 'sgSettings' || t === 'sgMap' || t === 'sgAction' || t === 'sgDicePose' || t === 'sgBusy';
  }

  handle(room: SgRoom, playerId: string, connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'sgPickToken':
        return this.pickToken(room, playerId, msg.token);
      case 'sgSettings':
        return this.setSettings(room, playerId, msg.settings);
      case 'sgMap':
        return this.setMap(room, playerId, msg.map);
      case 'sgAction':
        return this.action(room, playerId, msg.action, msg.throw);
      case 'sgDicePose':
        return this.relayPose(room, playerId, connId, msg.p);
      case 'sgBusy':
        return this.busy(room, playerId);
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
      map: SG_MAPS[0],
      match: null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      paused: false,
      turnTimer: null,
      limitTimer: null,
      idleTimer: null,
      idleKey: null,
      pendingRoll: null,
      botTimer: null,
      botKey: null,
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
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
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
    const secs = m && m.phase === 'auction' && (m.settings.house.auctionSeconds ?? 0) > 0 ? m.settings.house.auctionSeconds : (m?.settings.house.turnTimerSeconds ?? 0);
    if (m && m.phase === 'awaitEndTurn') {
      room.match = { ...m, turnDeadline: this.host.now() + idleEndMs(m) };
    } else if (m && m.phase !== 'gameOver' && secs > 0) {
      room.match = { ...m, turnDeadline: this.host.now() + secs * 1000 };
    }
  }

  commit(room: SgRoom, events: unknown[]): void {
    room.version += 1;
    this.host.broadcast(room, {
      t: 'sgState',
      room: this.host.info(room),
      seats: room.seats,
      settings: room.settings,
      map: room.map,
      game: room.match,
      events: events as GameEvent[],
    });
  }

  afterChange(room: SgRoom): void {
    this.syncPreroll(room);
    this.schedule(room);
  }

  dispose(room: SgRoom, connIds: string[]): void {
    this.clearTimers(room);
    for (const id of connIds) this.lastPose.delete(id);
  }

  onDisconnect(connId: string): void {
    this.lastPose.delete(connId);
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
      sg: { seats: room.seats, settings: room.settings, map: room.map, game: room.match, pendingRoll: room.pendingRoll },
    };
  }

  importRoom(copy: RoomSnapshot): SgRoom | null {
    if (copy.game !== 'stadtgold' || !copy.sg) return null;
    const g = copy.sg.game;
    const pr = copy.sg.pendingRoll;
    const pendingRoll: SgPendingRoll | null =
      pr &&
      rollDue(g) &&
      pr.playerId === g.current &&
      pr.turnId === g.turnId &&
      Array.isArray(pr.dice) &&
      pr.dice.length === 2 &&
      pr.dice.every(isDieValue)
        ? { playerId: pr.playerId, turnId: pr.turnId, dice: [pr.dice[0], pr.dice[1]] }
        : null;
    return {
      kind: 'stadtgold',
      code: copy.code,
      hostId: copy.hostId,
      secrets: new Map(Object.entries(copy.secrets)),
      conns: new Map(),
      version: copy.version,
      emptyTimer: null,
      seats: copy.sg.seats.map((s) => ({ ...s, connected: !!s.isBot })),
      settings: copy.sg.settings,
      map: SG_MAPS[0],
      match: copy.sg.game ? migrateState(copy.sg.game) : null,
      rng: this.deps.sgRng?.() ?? cryptoRng(),
      paused: true,
      turnTimer: null,
      limitTimer: null,
      idleTimer: null,
      idleKey: null,
      pendingRoll,
      botTimer: null,
      botKey: null,
    };
  }

  afterImport(room: SgRoom): void {
    this.schedule(room); // no-op until someone is connected
    this.syncPreroll(room, false);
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

  private setMap(room: SgRoom, playerId: string, raw: unknown): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    if (!SG_MAPS.includes(raw as SgMap)) throw new RequestError('BAD_REQUEST', 'Diese Karte gibt es nicht.');
    room.map = raw as SgMap;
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

  private action(room: SgRoom, playerId: string, raw: unknown, rawThrow?: unknown): void {
    const m = room.match;
    if (!m || m.phase === 'gameOver') throw new RequestError('BAD_REQUEST', NO_SG_MATCH);
    if (!isObject(raw) || typeof raw.type !== 'string' || !Number.isInteger(raw.seq)) {
      throw new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
    }
    if (rawThrow !== undefined && raw.type !== 'roll') throw new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
    if (m.players.find((p) => p.id === playerId)?.eliminated) {
      throw new RequestError('NOT_YOUR_TURN', 'Du bist ausgeschieden.');
    }
    let action = raw as unknown as Action;
    // The clock is the host's, whatever the client claims.
    if (action.type === 'timeUp') action = { ...action, now: this.host.now() };
    this.apply(room, playerId, action, true, rawThrow);
  }

  /**
   * Applies an action; on error tells only `playerId` (when `reportTo` is set). Returns true on success.
   * A roll shows the pre-rolled values; a valid recording (`rawThrow`) ending on them is attached to
   * the broadcast diceRolled event, a bad one is dropped (the roll still happens).
   */
  private apply(room: SgRoom, playerId: string, action: Action, reportTo = true, rawThrow?: unknown): boolean {
    const m = room.match!;
    const r = applyAction(m, playerId, action, this.rngFor(room, playerId, action), this.host.now());
    if (isError(r)) {
      const conn = room.conns.get(playerId);
      if (reportTo && conn !== undefined) {
        this.host.send(conn, { t: 'sgError', code: r.error, message: r.message, seq: action.seq });
      }
      return false;
    }
    room.match = this.withIdleClock(m, r.state, r.events, playerId);
    let events = r.events;
    if (action.type === 'roll') {
      room.pendingRoll = null; // used up; the next one is drawn when a roll is due again
      const rolled = events.find((e) => e.type === 'diceRolled' && !e.forRent);
      const rec = rawThrow !== undefined && rolled?.type === 'diceRolled' ? validateThrow2(rawThrow, rolled.dice) : null;
      if (rec) events = events.map((e) => (e === rolled ? { ...e, throw: rec } : e));
    }
    this.host.changed(room, events);
    return true;
  }

  /**
   * After rolling (and buying) the turn ends by itself when the current player does nothing for a
   * while. Only their own actions (or an offer for them) restart that clock, not what the others do.
   */
  private withIdleClock(before: State, after: State, events: readonly GameEvent[], by: string): State {
    if (after.phase !== 'awaitEndTurn') return after;
    const entering = before.phase !== 'awaitEndTurn';
    const forMe = events.some(
      (e) =>
        ((e.type === 'tradeProposed' || e.type === 'tradeCountered') && e.trade.to === after.current) ||
        (e.type === 'tradeAccepted' && e.trade.from === after.current),
    );
    if (!entering && by !== after.current && !forMe) return { ...after, turnDeadline: before.turnDeadline };
    // the clock must not run while the dice still roll and the figure still walks
    const show = entering ? botShowMs(after) : 0;
    return { ...after, turnDeadline: this.host.now() + show + idleEndMs(after) };
  }

  /** The current player is still at it (reading, building, putting an offer together): start over. */
  private busy(room: SgRoom, playerId: string): void {
    const m = room.match;
    if (!m || m.phase !== 'awaitEndTurn' || m.current !== playerId || m.turnDeadline === null) return;
    const until = this.host.now() + idleEndMs(m);
    if (until - m.turnDeadline < 3000) return; // restarted a moment ago
    room.match = { ...m, turnDeadline: until };
    this.host.changed(room, []);
  }

  /** The rng for an action: a roll of the player whose values were pre-rolled uses those values. */
  private rngFor(room: SgRoom, playerId: string, action: Action | ActionDraft): Rng {
    const m = room.match;
    const p = room.pendingRoll;
    if (action.type !== 'roll' || !p || !rollDue(m)) return room.rng;
    if (p.playerId !== playerId || m.current !== playerId || p.turnId !== m.turnId) return room.rng;
    return prerolledRng(p.dice, room.rng);
  }

  /**
   * Keeps room.pendingRoll in line with the game: the player whose roll is due has exactly one pair
   * drawn (kept across other actions in the meantime, so nothing can re-draw it); anything else has
   * none. The pair is (re)sent privately to that player when connected.
   */
  private syncPreroll(room: SgRoom, send = true): void {
    const m = room.match;
    if (!rollDue(m)) {
      room.pendingRoll = null;
      return;
    }
    const p = room.pendingRoll;
    if (!p || p.playerId !== m.current || p.turnId !== m.turnId) {
      room.pendingRoll = { playerId: m.current, turnId: m.turnId, dice: rollDice(room.rng) };
    }
    const conn = room.conns.get(m.current);
    if (send && conn !== undefined) {
      const d = room.pendingRoll!.dice;
      this.host.send(conn, { t: 'sgPreroll', dice: [d[0], d[1]], seq: m.seq });
    }
  }

  /** Live pose of both dice in the roller's hand: relayed to the others, never a state change. */
  private relayPose(room: SgRoom, playerId: string, connId: string, p: unknown): void {
    const m = room.match;
    if (!rollDue(m) || m.current !== playerId || !isDicePose2(p)) return;
    const now = this.host.now();
    const last = this.lastPose.get(connId);
    if (last !== undefined && now - last < SG_DICE_POSE_MIN_INTERVAL_MS) return;
    this.lastPose.set(connId, now);
    const msg = { t: 'sgDicePose', playerId, p: roundPose(p) } as const;
    for (const [id, conn] of room.conns) {
      if (id !== playerId) this.host.send(conn, msg);
    }
  }

  // ---------- timers ----------

  private clearTimers(room: SgRoom): void {
    for (const key of ['turnTimer', 'limitTimer', 'idleTimer', 'botTimer'] as const) {
      if (room[key] !== null) this.deps.clearTimeout(room[key]);
      room[key] = null;
    }
    room.idleKey = null;
    room.botKey = null;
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
    if (m.turnDeadline !== null) {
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
    this.scheduleBot(room);
  }

  /** A bot has to act: do it after a human-like pause (long enough for the dice and the walk to play). */
  /** the turn clock did not run for players who were still loading */
  release(room: SgRoom, heldMs: number): void {
    const m = room.match;
    if (m?.turnDeadline) room.match = { ...m, turnDeadline: m.turnDeadline + heldMs };
  }

  private scheduleBot(room: SgRoom): void {
    const m = room.match!;
    const bots = new Set(room.seats.filter((s) => s.isBot).map((s) => s.id));
    const id = bots.size ? botActor(m, bots) : null;
    const key = id ? `${m.seq}:${id}` : null;
    if (key === room.botKey) return;
    if (room.botTimer !== null) this.deps.clearTimeout(room.botTimer);
    room.botTimer = null;
    room.botKey = key;
    if (!id || key === null) return;
    // the clients first play the dice, the walk, a drawn card and the notices: the bot only decides
    // once its figure stands on the space and everything has been shown
    // the very first throw of a match waits for the clients' opening flight over the city
    const intro = m.history.some((h) => h.event.type === 'diceRolled') ? 0 : INTRO_MS;
    // after the roll for who starts the clients keep the shared tray (and its result) in view a moment
    const look = m.history.some((h) => h.seq === m.seq && h.event.type === 'startDecided') ? START_LOOK_MS : 0;
    const delay = m.phase === 'auction' ? DELAYS.botRoll + 900 : botShowMs(m) + intro + look;
    room.botTimer = this.deps.setTimeout(() => {
      room.botTimer = null;
      room.botKey = null;
      const cur = room.match;
      if (!this.host.isLive(room) || !cur || `${cur.seq}:${id}` !== key) return;
      const draft = botAction(cur, id) ?? timeoutAction(cur)?.action ?? null;
      const ok = draft ? this.apply(room, id, { ...draft, seq: cur.seq } as Action, false) : false;
      // never stall: if the bot's choice failed, play the safe default for whoever is due
      if (!ok) this.expire(room);
    }, delay);
  }

  private addBot(room: SgRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    const color = this.freeColor(room);
    if (!color || room.seats.length >= SG_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
    const used = new Set(room.seats.map((s) => s.name));
    const names = BOT_NAMES.filter((n) => !used.has(`Bot ${n}`));
    const name = `Bot ${names.length ? names[this.deps.randomIndex(names.length)] : room.seats.length + 1}`;
    const taken = new Set(room.seats.map((s) => s.token));
    const tokens = SG_TOKENS.filter((t) => !taken.has(t));
    const token = tokens[this.deps.randomIndex(tokens.length)] ?? null;
    const seat: SgSeat = { ...this.newSeat(name, color), token, isBot: true, connected: true };
    this.setSeats(room, [...room.seats, seat]);
    this.host.changed(room, []);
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
      const rng = this.rngFor(room, t.playerId, t.action);
      const r = applyAction(m, t.playerId, { ...t.action, seq: m.seq } as Action, rng, this.host.now());
      if (isError(r)) break;
      if (t.action.type === 'roll') room.pendingRoll = null;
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

/** client animation length factor per speed setting (client/src/scene/stadtgold/animator.ts SPEED_FACTOR) */
const SHOW_SPEED: Record<string, number> = { slow: 1.45, normal: 1, fast: 0.6 };

/**
 * How long the clients need to play out what happened since the last decision (dice, the figure's
 * walk, a drawn card being read, money notices), plus a short human pause, before a bot acts.
 * Rough on purpose: a little too long is fine, acting before the figure has arrived is not.
 */
/** the clients' loading screen (a few seconds), the opening flight over the city (SgCamera INTRO_S, 7 s)
 * and the flight to the shared tray */
export const INTRO_MS = 12_000;
/** client: the shared tray stays in view 2.5 s after the roll for who starts (SgScene) */
export const START_LOOK_MS = 2800;

/** how long the current player may sit on a finished turn (a shorter turn timer still wins) */
export const SG_IDLE_END_SECONDS = 20;
const idleEndMs = (m: { settings: { house: { turnTimerSeconds: number } } }) => {
  const t = m.settings.house.turnTimerSeconds;
  return (t > 0 ? Math.min(t, SG_IDLE_END_SECONDS) : SG_IDLE_END_SECONDS) * 1000;
};

export function botShowMs(m: { seq: number; history: readonly { seq: number; event: { type: string } & Record<string, unknown> }[]; settings: { animationSpeed: string } }): number {
  const k = SHOW_SPEED[m.settings.animationSpeed] ?? 1;
  let ms = 0;
  let rolled = false;
  for (const h of m.history) {
    if (h.seq !== m.seq) continue;
    const e = h.event;
    if (e.type === 'diceRolled') rolled = true;
    else if (e.type === 'moved') {
      const fwd = ((Number(e.to) - Number(e.from)) % 40 + 40) % 40;
      const steps = Math.min(fwd, 40 - fwd) || 1;
      // jail and long card moves are one quick leap (as in the client's animator), the rest walk:
      // path preview, about 1.1 s a space (capped), ramps and settling
      if (e.reason === 'jail' || (e.reason === 'card' && steps > 12)) ms += (1700 + 500) * k;
      else ms += (650 + Math.min(6200, steps * 1100) + 900) * k;
    } else if (e.type === 'cardDrawn') ms += (1500 + 950 * 2.2 + 6500) * k;
    else if (e.type === 'paid' || e.type === 'bought') ms += 1800;
    else if (e.type === 'sentToJail') ms += 700;
  }
  // the dice are thrown, tumble and settle first (the follow camera looks and swings back);
  // a new turn starts with its announcement
  ms += rolled ? 4800 * k : 2300;
  return Math.min(26_000, ms + 600);
}
