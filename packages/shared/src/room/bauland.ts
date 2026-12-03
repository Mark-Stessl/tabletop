// Bauland room: lobby (figures, host dashboard settings, 2–8 seats, bots), start, action routing,
// the host clock (`tick` for timed presentation phases), pre-rolled physical dice, bots and
// auto-play for disconnected players. The host's browser runs this; it is the single authority.

import { BL_TOKENS, SG_COLORS, SG_MAX_PLAYERS, SG_MIN_PLAYERS, type BlSeat, type BlToken } from '../protocol';
import { lobbyState, validateThrow } from './mensch';
import * as BL from '../bauland';
import type { Rng } from '../stadtgold/rng';
import type { GameState } from '../mensch/types';
import { SG_DICE_POSE_MIN_INTERVAL_MS, isDicePose2, roundPose, validateThrow2 } from '../dice2';
import { DELAYS, RequestError, cryptoRng, isObject, type GameModule, type Host, type RoomBase, type RoomSnapshot, type TimerHandle } from './shared';

export interface BlRoom extends RoomBase {
  kind: 'bauland';
  seats: BlSeat[];
  settings: BL.Settings;
  match: BL.State | null;
  rng: Rng;
  paused: boolean;
  wakeTimer: TimerHandle | null;
  wakeAt: number | null;
  botTimer: TimerHandle | null;
  botKey: string | null;
  idleTimer: TimerHandle | null;
  idleKey: string | null;
  /** dice the next turn throw will show (drawn when the dice unlock; fixed per rollId, so cancelling a grab changes nothing) */
  pendingRoll: { playerId: string; rollId: number; dice: [number, number] } | null;
  /** starting order: the value each contender's next one-die throw will show */
  pendingOrder: Record<string, number>;
}

export interface BlSnapshotData {
  seats: BlSeat[];
  settings: BL.Settings;
  game: BL.State | null;
  pendingRoll: BlRoom['pendingRoll'];
  pendingOrder: Record<string, number>;
}

const BOT_NAMES = ['Lina', 'Max', 'Emma', 'Paul', 'Mia', 'Felix', 'Hanna', 'Jonas'];
const BOT_DELAY = { quick: 900, think: 1600 };

function prerolled(values: number[], base: Rng): Rng {
  const q = [...values];
  return { int: (min, max) => (min === 1 && max === 6 && q.length ? q.shift()! : base.int(min, max)), shuffle: (a) => base.shuffle(a) };
}

const isToken = (v: unknown): v is BlToken => typeof v === 'string' && (BL_TOKENS as readonly string[]).includes(v);

export class BaulandModule implements GameModule<BlRoom> {
  readonly id = 'bauland' as const;
  private lastPose = new Map<string, number>();

  constructor(private host: Host) {}
  private get deps() {
    return this.host.deps;
  }

  handles(t: string): boolean {
    return t === 'start' || t === 'addBot' || t === 'blPickToken' || t === 'blSettings' || t === 'blAction' || t === 'blDicePose';
  }

  handle(room: BlRoom, playerId: string, connId: string, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'start':
        return this.start(room, playerId);
      case 'addBot':
        return this.addBot(room, playerId);
      case 'blPickToken':
        return this.pickToken(room, playerId, msg.token);
      case 'blSettings':
        return this.setSettings(room, playerId, msg.settings);
      case 'blAction':
        return this.action(room, playerId, msg.action);
      case 'blDicePose':
        return this.relayPose(room, playerId, connId, msg.p);
      default:
        throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    }
  }

  // ---------- room shell ----------

  createRoom(code: string, name: string): { room: BlRoom; playerId: string } {
    const seat = this.newSeat(name, SG_COLORS[0]);
    const room: BlRoom = {
      kind: 'bauland', code, hostId: seat.id, secrets: new Map(), conns: new Map(), version: 1, emptyTimer: null,
      seats: [seat], settings: BL.defaultSettings(), match: null, rng: this.deps.sgRng?.() ?? cryptoRng(), paused: false,
      wakeTimer: null, wakeAt: null, botTimer: null, botKey: null, idleTimer: null, idleKey: null, pendingRoll: null, pendingOrder: {},
    };
    return { room, playerId: seat.id };
  }

  assertCanJoin(room: BlRoom): void {
    if (room.match) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (room.seats.length >= SG_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
  }

  addHuman(room: BlRoom, name: string): string {
    const seat = this.newSeat(name, this.freeColor(room)!);
    if (!room.conns.has(room.hostId)) room.hostId = seat.id;
    this.setSeats(room, [...room.seats, seat]);
    return seat.id;
  }

  hasPlayer(room: BlRoom, id: string): boolean {
    return room.seats.some((s) => s.id === id);
  }
  seats(room: BlRoom) {
    return room.seats.map((s) => ({ id: s.id, isBot: !!s.isBot }));
  }
  isLobby(room: BlRoom): boolean {
    return !room.match;
  }
  canPassHost(room: BlRoom): boolean {
    return !room.match || room.match.phase === 'GAME_OVER';
  }

  setConnected(room: BlRoom, id: string, connected: boolean): void {
    room.seats = room.seats.map((s) => (s.id === id ? { ...s, connected } : s));
    const m = room.match;
    // a player who drops while holding uncommitted dice: put them back (a committed throw stays)
    if (!connected && m && ((m.phase === 'HOLDING_DICE' && m.holder === id) || (m.phase === 'STARTING_ORDER' && m.startOrder?.holding.includes(id)))) {
      this.apply(room, BL.HOST_ACTOR, { type: 'disconnect', player: id, seq: m.seq }, false);
    }
  }

  dropSeat(room: BlRoom, id: string): void {
    this.setSeats(room, room.seats.filter((s) => s.id !== id));
  }
  welcomeColor(room: BlRoom, id: string): string {
    return room.seats.find((s) => s.id === id)!.color;
  }

  prepare(room: BlRoom): void {
    if (room.paused && room.conns.size > 0) room.paused = false;
  }

  commit(room: BlRoom, events: unknown[]): void {
    room.version += 1;
    this.host.broadcast(room, {
      t: 'blState', room: this.host.info(room), seats: room.seats, settings: room.settings, game: room.match,
      events: events as BL.GameEvent[], hostNow: this.host.now(),
    });
  }

  afterChange(room: BlRoom): void {
    this.syncPreroll(room);
    this.schedule(room);
  }

  dispose(room: BlRoom, connIds: string[]): void {
    this.clearTimers(room);
    for (const id of connIds) this.lastPose.delete(id);
  }
  onDisconnect(connId: string): void {
    this.lastPose.delete(connId);
  }

  exportRoom(room: BlRoom): RoomSnapshot {
    const bl: BlSnapshotData = { seats: room.seats, settings: room.settings, game: room.match, pendingRoll: room.pendingRoll, pendingOrder: room.pendingOrder };
    return {
      v: 1, game: 'bauland', code: room.code, hostId: room.hostId, state: lobbyState([], 1), secrets: Object.fromEntries(room.secrets),
      version: room.version, autoplayFor: null, bl,
    } as RoomSnapshot;
  }

  importRoom(copy: RoomSnapshot): BlRoom | null {
    const bl = (copy as RoomSnapshot & { bl?: BlSnapshotData }).bl;
    if (copy.game !== 'bauland' || !bl) return null;
    return {
      kind: 'bauland', code: copy.code, hostId: copy.hostId, secrets: new Map(Object.entries(copy.secrets)), conns: new Map(),
      version: copy.version, emptyTimer: null, seats: bl.seats.map((s) => ({ ...s, connected: !!s.isBot })), settings: bl.settings,
      match: bl.game, rng: this.deps.sgRng?.() ?? cryptoRng(), paused: true, wakeTimer: null, wakeAt: null, botTimer: null, botKey: null,
      idleTimer: null, idleKey: null, pendingRoll: bl.pendingRoll ?? null, pendingOrder: bl.pendingOrder ?? {},
    };
  }

  afterImport(room: BlRoom): void {
    this.schedule(room);
    this.syncPreroll(room, false);
  }

  lobbyView(): GameState {
    return lobbyState([], 1);
  }

  // ---------- lobby ----------

  private requireLobby(room: BlRoom): void {
    if (room.match && room.match.phase !== 'GAME_OVER') throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
  }

  private pickToken(room: BlRoom, playerId: string, token: unknown): void {
    this.requireLobby(room);
    if (!isToken(token)) throw new RequestError('BAD_REQUEST', 'Diese Figur gibt es nicht.');
    if (room.seats.some((s) => s.id !== playerId && s.token === token)) throw new RequestError('TOKEN_TAKEN', 'Diese Figur ist schon vergeben.');
    room.seats = room.seats.map((s) => (s.id === playerId ? { ...s, token } : s));
    this.host.changed(room, []);
  }

  private setSettings(room: BlRoom, playerId: string, raw: unknown): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    if (!isObject(raw)) throw new RequestError('BAD_REQUEST', 'Einstellungen sind ungültig.');
    try {
      room.settings = BL.mergeSettings(raw as BL.SettingsInput, room.settings);
    } catch (e) {
      throw new RequestError('BAD_REQUEST', e instanceof Error ? e.message : 'Einstellungen sind ungültig.');
    }
    this.host.changed(room, []);
  }

  private start(room: BlRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    if (room.seats.length < SG_MIN_PLAYERS) throw new RequestError('BAD_REQUEST', `Mindestens ${SG_MIN_PLAYERS} Spieler nötig.`);
    if (room.seats.some((s) => !s.token)) throw new RequestError('BAD_REQUEST', 'Alle Spieler brauchen eine Figur.');
    this.clearTimers(room);
    room.pendingRoll = null;
    room.pendingOrder = {};
    room.match = BL.createGame(
      room.seats.map((s) => ({ id: s.id, name: s.name, color: s.color, token: s.token! })),
      room.settings, room.rng, this.host.now(),
    );
    this.host.changed(room, []);
  }

  private addBot(room: BlRoom, playerId: string): void {
    this.host.requireHost(room, playerId);
    this.requireLobby(room);
    const color = this.freeColor(room);
    if (!color || room.seats.length >= SG_MAX_PLAYERS) throw new RequestError('ROOM_FULL', 'Der Raum ist voll.');
    const used = new Set(room.seats.map((s) => s.name));
    const names = BOT_NAMES.filter((n) => !used.has(`Bot ${n}`));
    const name = `Bot ${names.length ? names[this.deps.randomIndex(names.length)] : room.seats.length + 1}`;
    const taken = new Set(room.seats.map((s) => s.token));
    const free = BL_TOKENS.filter((t) => !taken.has(t));
    const seat: BlSeat = { ...this.newSeat(name, color), token: free[this.deps.randomIndex(free.length)] ?? null, isBot: true, connected: true };
    this.setSeats(room, [...room.seats, seat]);
    this.host.changed(room, []);
  }

  // ---------- actions ----------

  private action(room: BlRoom, playerId: string, raw: unknown): void {
    const m = room.match;
    if (!m || m.phase === 'GAME_OVER') throw new RequestError('BAD_REQUEST', 'Das Spiel läuft nicht.');
    if (!isObject(raw) || typeof raw.type !== 'string' || !Number.isInteger(raw.seq)) throw new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
    if (raw.type === 'tick' || raw.type === 'disconnect') throw new RequestError('BAD_REQUEST', 'Ungültige Aktion.');
    this.apply(room, playerId, raw as unknown as BL.Action, true);
  }

  /** Apply one action (validating recorded throws against the pre-rolled values). */
  private apply(room: BlRoom, actor: string, action: BL.Action, report: boolean): boolean {
    const m = room.match!;
    let a = action;
    let rng = room.rng;
    if (a.type === 'throw') {
      const p = room.pendingRoll;
      const due = p && p.playerId === actor && m.current === actor && p.rollId === m.rollId;
      if (due) rng = prerolled(p!.dice, room.rng);
      const rec = due && a.throw !== undefined ? validateThrow2(a.throw, p!.dice) : null;
      a = { type: 'throw', seq: a.seq, rollId: a.rollId, ...(rec ? { throw: rec } : {}) };
    } else if (a.type === 'orderThrow') {
      const v = room.pendingOrder[actor];
      if (v !== undefined) rng = prerolled([v], room.rng);
      const rec = v !== undefined && a.throw !== undefined ? validateThrow(a.throw, v) : null;
      a = { type: 'orderThrow', seq: a.seq, ...(rec ? { throw: rec } : {}) };
    }
    const r = BL.applyAction(m, actor, a, rng, this.host.now());
    if (BL.isError(r)) {
      const conn = room.conns.get(actor);
      if (report && conn !== undefined) this.host.send(conn, { t: 'blError', code: r.error, message: r.message, seq: action.seq });
      return false;
    }
    if (a.type === 'throw' && r.events.some((e) => e.type === 'diceRolled')) room.pendingRoll = null;
    if (a.type === 'orderThrow') delete room.pendingOrder[actor];
    room.match = r.state;
    this.host.changed(room, r.events);
    return true;
  }

  /** One fixed set of values per roll attempt, sent privately to whoever may throw. */
  private syncPreroll(room: BlRoom, send = true): void {
    const m = room.match;
    if (!m) {
      room.pendingRoll = null;
      room.pendingOrder = {};
      return;
    }
    if (m.phase === 'STARTING_ORDER') {
      for (const id of BL.orderContenders(m)) {
        if (m.startOrder!.rolls[id] !== null) continue;
        const fresh = room.pendingOrder[id] === undefined;
        if (fresh) room.pendingOrder[id] = room.rng.int(1, 6);
        const conn = room.conns.get(id);
        if (send && conn !== undefined) this.host.send(conn, { t: 'blPreroll', dice: [room.pendingOrder[id]!], rollId: 0, order: true });
      }
      return;
    }
    room.pendingOrder = {};
    const due = ['READY_TO_ROLL', 'JAIL_DECISION', 'HOLDING_DICE'].includes(m.phase);
    if (!due) {
      if (room.pendingRoll && room.pendingRoll.rollId !== m.rollId) room.pendingRoll = null;
      return;
    }
    const p = room.pendingRoll;
    const fresh = !p || p.playerId !== m.current || p.rollId !== m.rollId;
    if (fresh) room.pendingRoll = { playerId: m.current, rollId: m.rollId, dice: [room.rng.int(1, 6), room.rng.int(1, 6)] };
    const conn = room.conns.get(m.current);
    if (send && conn !== undefined) {
      this.host.send(conn, { t: 'blPreroll', dice: [...room.pendingRoll!.dice], rollId: m.rollId, order: false });
    }
  }

  private relayPose(room: BlRoom, playerId: string, connId: string, p: unknown): void {
    const m = room.match;
    if (!m || !isDicePose2(p)) return;
    const holding = (m.phase === 'HOLDING_DICE' && m.holder === playerId) || (m.phase === 'STARTING_ORDER' && m.startOrder?.holding.includes(playerId));
    if (!holding) return;
    const now = this.host.now();
    const last = this.lastPose.get(connId);
    if (last !== undefined && now - last < SG_DICE_POSE_MIN_INTERVAL_MS) return;
    this.lastPose.set(connId, now);
    const msg = { t: 'blDicePose', playerId, p: roundPose(p) } as const;
    for (const [id, conn] of room.conns) if (id !== playerId) this.host.send(conn, msg);
  }

  // ---------- timers ----------

  private clearTimers(room: BlRoom): void {
    for (const key of ['wakeTimer', 'botTimer', 'idleTimer'] as const) {
      if (room[key] !== null) this.deps.clearTimeout(room[key]);
      room[key] = null;
    }
    room.wakeAt = null;
    room.botKey = null;
    room.idleKey = null;
  }

  private schedule(room: BlRoom): void {
    const m = room.match;
    if (!m || m.phase === 'GAME_OVER') return this.clearTimers(room);
    if (room.conns.size === 0) {
      this.clearTimers(room);
      room.paused = true;
      return;
    }
    this.scheduleWake(room);
    this.scheduleBot(room);
    this.scheduleIdle(room);
  }

  /** the host clock: tick when the timed phase (or the turn timer) is due */
  private scheduleWake(room: BlRoom): void {
    const m = room.match!;
    const at = BL.nextWakeAt(m);
    if (at === room.wakeAt && room.wakeTimer !== null) return;
    if (room.wakeTimer !== null) this.deps.clearTimeout(room.wakeTimer);
    room.wakeTimer = null;
    room.wakeAt = at;
    if (at === null) return;
    room.wakeTimer = this.deps.setTimeout(() => {
      room.wakeTimer = null;
      room.wakeAt = null;
      const cur = room.match;
      if (!this.host.isLive(room) || !cur) return;
      const ok = this.apply(room, BL.HOST_ACTOR, { type: 'tick', now: this.host.now(), seq: cur.seq }, false);
      if (!ok && this.host.isLive(room) && room.match === cur) {
        // clock a hair early or the auto-play failed: try again shortly, never stall
        room.wakeTimer = this.deps.setTimeout(() => {
          room.wakeTimer = null;
          if (this.host.isLive(room)) this.schedule(room);
        }, 250);
      }
    }, Math.max(0, at - this.host.now() + 5));
  }

  private scheduleBot(room: BlRoom): void {
    const m = room.match!;
    const bots = room.seats.filter((s) => s.isBot).map((s) => s.id);
    let id: string | null = null;
    for (const b of bots) if (BL.botAction(m, b)) {
      id = b;
      break;
    }
    const key = id ? `${m.seq}:${id}` : null;
    if (key === room.botKey) return;
    if (room.botTimer !== null) this.deps.clearTimeout(room.botTimer);
    room.botTimer = null;
    room.botKey = key;
    if (!id) return;
    const delay = m.phase === 'READY_TO_ROLL' || m.phase === 'STARTING_ORDER' ? BOT_DELAY.think : BOT_DELAY.quick;
    room.botTimer = this.deps.setTimeout(() => {
      room.botTimer = null;
      room.botKey = null;
      const cur = room.match;
      if (!this.host.isLive(room) || !cur || `${cur.seq}:${id}` !== key) return;
      const d = BL.botAction(cur, id!);
      if (d) this.apply(room, id!, { ...d, seq: cur.seq } as BL.Action, false);
    }, delay);
  }

  /** a disconnected human the game waits for: auto-play their pending step after a grace period */
  private scheduleIdle(room: BlRoom): void {
    const m = room.match!;
    const connected = (id: string) => room.seats.find((s) => s.id === id)?.connected === true;
    let target: { id: string; draft: BL.ActionDraft } | null = null;
    if (m.phase === 'ACTIVE_AUCTION' && m.auction) {
      const a = m.auction;
      const id = a.participants.find((x) => !a.passed.includes(x) && x !== a.highBidder && !connected(x));
      if (id) target = { id, draft: { type: 'passAuction' } };
    } else if (m.phase === 'STARTING_ORDER') {
      const id = BL.orderContenders(m).find((x) => m.startOrder!.rolls[x] === null && !connected(x));
      if (id) target = { id, draft: { type: 'orderThrow' } };
    } else {
      const d = BL.timeoutDraft(m);
      if (d && !connected(m.current)) target = { id: m.current, draft: d };
    }
    const key = target ? `${m.seq}:${target.id}` : null;
    if (key === room.idleKey) return;
    if (room.idleTimer !== null) this.deps.clearTimeout(room.idleTimer);
    room.idleTimer = null;
    room.idleKey = key;
    if (!target) return;
    room.idleTimer = this.deps.setTimeout(() => {
      room.idleTimer = null;
      room.idleKey = null;
      const cur = room.match;
      if (!this.host.isLive(room) || !cur || `${cur.seq}:${target!.id}` !== key) return;
      this.apply(room, target!.id, { ...target!.draft, seq: cur.seq } as BL.Action, false);
    }, DELAYS.sgDisconnected);
  }

  // ---------- helpers ----------

  private newSeat(name: string, color: string): BlSeat {
    return { id: this.deps.randomId(8), name, color, token: null, connected: true };
  }
  private freeColor(room: BlRoom): string | undefined {
    const used = new Set(room.seats.map((s) => s.color));
    return SG_COLORS.find((c) => !used.has(c));
  }
  private setSeats(room: BlRoom, seats: BlSeat[]): void {
    const order = (c: string) => (SG_COLORS as readonly string[]).indexOf(c);
    room.seats = [...seats].sort((a, b) => order(a.color) - order(b.color));
  }
}
