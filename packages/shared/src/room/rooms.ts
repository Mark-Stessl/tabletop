// Room layer — transport-agnostic and testable. Hosts any number of rooms of any game.
//
// Runs wherever the room is hosted (the host player's browser). The transport layer gives
// every connection an opaque `connId`, forwards raw message text to `handleMessage` and
// calls `handleDisconnect` when the connection closes.
// Everything the manager wants to send goes through the injected `send` callback.
// Dice, ids and timers are injectable so tests can run deterministically.
//
// This file is the shared shell: codes, seats and identity, secrets, join/rejoin, host handover,
// leave, kick, empty-room deletion and snapshots. What differs per game lives in a GameModule:
//   ./mensch.ts     Mensch ärgere dich nicht (bots, physical dice, takeover)
//   ./stadtgold.ts  Stadtgold (tokens, settings, engine actions, timers)

import type { GameState } from '../mensch/types';
import type { GameId, RoomInfo } from '../protocol';
import { MenschModule, type MenschRoom } from './mensch';
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  DELAYS,
  RequestError,
  cleanCode,
  cleanName,
  cleanString,
  defaultDeps,
  isObject,
  type GameModule,
  type Host,
  type RoomBase,
  type RoomDeps,
  type RoomSnapshot,
  type SendFn,
} from './shared';
import { StadtgoldModule, type SgRoom } from './stadtgold';
import { FarbblitzModule, type FbRoom } from './farbblitz';
import { HoppelModule, type HpRoom } from './hoppel';
import { KroneModule, type KrRoom } from './krone';
import { DonnerbalkenModule, type DbRoom } from './donnerbalken';
import { WolkenkurbelModule, type WkRoom } from './wolkenkurbel';
import { OrakelModule, type OrRoom } from './orakel';
import { CrocodocModule, type CrRoom } from './crocodoc';
import { SeeschlachtModule, type SeRoom } from './seeschlacht';
import { EichhoernchenModule, type EcRoom } from './eichhoernchen';
import { ZinnenwachtModule, type ZwRoom } from './zinnenwacht';
import { DrachenhortModule, type DhRoom } from './drachenhort';
import type { ErrorCode, ServerMessage } from '../protocol';

export {
  CODE_ALPHABET,
  CODE_LENGTH,
  DELAYS,
  MAX_NAME_LENGTH,
  cleanName,
  defaultDeps,
  type PendingRoll,
  type RoomDeps,
  type RoomSnapshot,
  type SendFn,
  type TimerHandle,
} from './shared';
export { DICE_POSE_MIN_INTERVAL_MS, validateThrow } from './mensch';
export { DH_POSE_MIN_INTERVAL_MS } from './drachenhort';

type AnyRoom = MenschRoom | SgRoom | FbRoom | HpRoom | OrRoom | DbRoom | CrRoom | SeRoom | EcRoom | ZwRoom | DhRoom | KrRoom | WkRoom;

/** Message types that need the sender to be seated in a room. */
const ROOM_ACTIONS = new Set([
  'addBot',
  'menschBoard',
  'menschMap',
  'menschQuick',
  'hpMap',
  'wkMap',
  'crAnimal',
  'ecAction',
  'zwHouse',
  'zwAction',
  'dhMode',
  'dhAction',
  'dhPose',
  'seAction',
  'seLevel',
  'removePlayer',
  'start',
  'roll',
  'dicePose',
  'move',
  'sgPickToken',
  'sgSettings',
  'sgMap',
  'sgAction',
  'sgDicePose',
  'sgBusy',
  'fbAction',
  'fbMode',
  'hpAction',
  'crAction',
  'krAction',
  'krFaction',
  'krPace',
  'krLands',
  'krMode',
  'wkAction',
  'wkFigure',
  'dbAction',
  'dbPoint',
  'orAction',
  'orSign',
  'ready',
]);

/** what a player can do to the game itself: ignored while others are still loading */
const GAME_ACTIONS = new Set(['roll', 'move', 'dicePose', 'sgAction', 'sgDicePose', 'sgBusy', 'fbAction', 'hpAction', 'crAction', 'dbAction', 'dbPoint', 'orAction', 'seAction', 'ecAction', 'zwAction', 'dhAction', 'dhPose', 'krAction', 'krFaction', 'wkAction', 'wkFigure']);

/** the wait for slow tables at the start of a match (`timer` is set while it lasts) */
interface Gate {
  playing: boolean;
  ready: Set<string>;
  since: number;
  timer: unknown;
}

interface ConnInfo {
  code: string;
  playerId: string;
}

export class RoomManager {
  private rooms = new Map<string, AnyRoom>();
  private connections = new Map<string, ConnInfo>();
  private gates = new Map<string, Gate>();
  /** per room: since when each player is gone */
  private gone = new WeakMap<RoomBase, Map<string, number>>();
  /** room code -> id of its current match */
  private matches = new Map<string, string>();
  /** room code → playerId → [avatar, colour] of signed-in players */
  private looks = new Map<string, Map<string, [number, number, number?]>>();
  private people = new Map<string, Map<string, string>>();
  private deps: RoomDeps;
  private modules: Record<GameId, GameModule<any>>;
  /** Called after every state change (and when a room is deleted for being empty). */
  onChange?: (code: string) => void;

  constructor(
    private send: SendFn,
    deps: Partial<RoomDeps> = {},
  ) {
    this.deps = { ...defaultDeps, ...deps };
    const host: Host = {
      deps: this.deps,
      now: () => (this.deps.now ?? Date.now)(),
      send: (connId, msg) => this.send(connId, msg),
      broadcast: (room, msg) => {
        for (const connId of room.conns.values()) this.send(connId, msg);
      },
      info: (room) => this.info(room),
      isLive: (room) => this.rooms.get(room.code) === room,
      standIn: (room, id, botDelay) => Math.max(botDelay, (this.gone.get(room)?.get(id) ?? (this.deps.now ?? Date.now)()) + DELAYS.takeover - (this.deps.now ?? Date.now)()),
      changed: (room, events) => this.changed(room as AnyRoom, events),
      requireHost: (room, playerId) => this.requireHost(room, playerId),
    };
    this.modules = { mensch: new MenschModule(host), stadtgold: new StadtgoldModule(host), farbblitz: new FarbblitzModule(host), hoppel: new HoppelModule(host), donnerbalken: new DonnerbalkenModule(host), orakel: new OrakelModule(host), crocodoc: new CrocodocModule(host), eialarm:new CrocodocModule(host,'eialarm'), seeschlacht: new SeeschlachtModule(host), eichhoernchen: new EichhoernchenModule(host), zinnenwacht: new ZinnenwachtModule(host), drachenhort: new DrachenhortModule(host), krone: new KroneModule(host), wolkenkurbel: new WolkenkurbelModule(host) };
  }

  private mod(room: RoomBase): GameModule<any> {
    return this.modules[room.kind];
  }

  /** Number of open rooms (for /health and tests). */
  get roomCount(): number {
    return this.rooms.size;
  }

  /**
   * Read-only snapshot for tests. `state` is the Mensch state (an empty lobby for Stadtgold rooms,
   * whose own data is in `sg`).
   */
  getRoom(code: string):
    | {
        info: RoomInfo;
        state: GameState;
        sg?: { seats: SgRoom['seats']; settings: SgRoom['settings']; game: SgRoom['match'] };
        fb?: { seats: FbRoom['seats']; game: FbRoom['match'] };
        hp?: { seats: HpRoom['seats']; game: HpRoom['match'] };
        kr?: { seats: KrRoom['seats']; game: KrRoom['match'] };
        wk?: { seats: WkRoom['seats']; game: WkRoom['match'] };
        db?: { seats: DbRoom['seats']; game: DbRoom['match'] };
        or?: { seats: OrRoom['seats']; game: OrRoom['match'] };
        cr?: { seats: CrRoom['seats']; game: CrRoom['match'] };
        se?: { seats: SeRoom['seats']; game: SeRoom['match'] };
        ec?: { seats: EcRoom['seats']; game: EcRoom['match'] };
        zw?: { seats: ZwRoom['seats']; game: ZwRoom['match'] };
        dh?: { seats: DhRoom['seats']; game: DhRoom['match'] };
      }
    | undefined {
    const room = this.rooms.get(code);
    if (!room) return undefined;
    const base = { info: this.info(room), state: this.mod(room).lobbyView(room) as GameState };
    if (room.kind === 'stadtgold') return { ...base, sg: { seats: room.seats, settings: room.settings, game: room.match } };
    if (room.kind === 'farbblitz') return { ...base, fb: { seats: room.seats, game: room.match } };
    if (room.kind === 'hoppel') return { ...base, hp: { seats: room.seats, game: room.match } };
    if (room.kind === 'krone') return { ...base, kr: { seats: room.seats, game: room.match } };
    if (room.kind === 'wolkenkurbel') return { ...base, wk: { seats: room.seats, game: room.match } };
    if (room.kind === 'donnerbalken') return { ...base, db: { seats: room.seats, game: room.match } };
    if (room.kind === 'orakel') return { ...base, or: { seats: room.seats, game: room.match } };
    if (room.kind === 'crocodoc'||room.kind==='eialarm') return { ...base, cr: { seats: room.seats, game: room.match } };
    if (room.kind === 'seeschlacht') return { ...base, se: { seats: room.seats, game: room.match } };
    if (room.kind === 'eichhoernchen') return { ...base, ec: { seats: room.seats, game: room.match } };
    if (room.kind === 'zinnenwacht') return { ...base, zw: { seats: room.seats, game: room.match } };
    if (room.kind === 'drachenhort') return { ...base, dh: { seats: room.seats, game: room.match } };
    return base;
  }

  /** has this connection taken a seat in a room? */
  isSeated(connId: string): boolean {
    return this.connections.has(connId);
  }

  /** Entry point for raw text from a socket. Never throws. */
  handleMessage(connId: string, raw: string): void {
    let msg: unknown;
    try {
      msg = JSON.parse(raw);
    } catch {
      this.sendError(connId, 'BAD_REQUEST', 'Ungültige Nachricht.');
      return;
    }
    try {
      this.dispatch(connId, msg);
    } catch (err) {
      if (err instanceof RequestError) {
        this.sendError(connId, err.code, err.message);
      } else {
        console.error('[rooms] unexpected error', err);
        this.sendError(connId, 'BAD_REQUEST', 'Da ist etwas schiefgelaufen.');
      }
    }
  }

  /** The socket closed. */
  handleDisconnect(connId: string): void {
    const info = this.connections.get(connId);
    this.connections.delete(connId);
    for (const m of Object.values(this.modules)) m.onDisconnect?.(connId);
    if (!info) return;
    const room = this.rooms.get(info.code);
    if (!room || room.conns.get(info.playerId) !== connId) return;
    room.conns.delete(info.playerId);
    const mod = this.mod(room);
    mod.setConnected(room, info.playerId, false);
    if (mod.canPassHost(room) && room.hostId === info.playerId) this.passHost(room);
    this.changed(room, []);
  }

  /** JSON-safe snapshot of a room, or null if it does not exist. */
  exportRoom(code: string): RoomSnapshot | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    return JSON.parse(JSON.stringify({ ...this.mod(room).exportRoom(room), match: this.matches.get(code) })) as RoomSnapshot;
  }

  /**
   * Recreates a room from a snapshot, replacing any room with the same code.
   * All humans start disconnected until they `rejoin` with id + secret.
   */
  importRoom(snapshot: RoomSnapshot): void {
    const old = this.rooms.get(snapshot.code);
    if (old) this.deleteRoom(old);
    const copy = JSON.parse(JSON.stringify(snapshot)) as RoomSnapshot;
    if (copy.match) this.matches.set(copy.code, copy.match);
    const mod = this.modules[copy.game ?? 'mensch'];
    const room = mod?.importRoom(copy);
    if (!room) throw new Error('Unknown room snapshot');
    this.rooms.set(room.code, room);
    // a match that was already running does not wait again
    if (!mod.isLobby(room)) this.gates.set(room.code, { playing: true, ready: new Set(), since: 0, timer: null });
    this.updateEmptyTimer(room);
    mod.afterImport(room);
  }

  /** Stops every timer (for tests / shutdown). */
  dispose(): void {
    for (const room of [...this.rooms.values()]) this.deleteRoom(room);
  }

  // ---------- dispatch ----------

  private dispatch(connId: string, msg: unknown): void {
    if (!isObject(msg) || typeof msg.t !== 'string') {
      throw new RequestError('BAD_REQUEST', 'Ungültige Nachricht.');
    }
    switch (msg.t) {
      case 'ping':
        this.send(connId, { t: 'pong' });
        return;
      case 'create': {
        const name = cleanName(msg.name);
        const game = msg.game ?? 'mensch';
        if (game !== 'mensch' && game !== 'stadtgold' && game !== 'farbblitz' && game !== 'hoppel' && game !== 'orakel' && game !== 'donnerbalken' && game !== 'crocodoc' && game !== 'eialarm' && game !== 'seeschlacht' && game !== 'eichhoernchen' && game !== 'zinnenwacht' && game !== 'drachenhort' && game !== 'krone' && game !== 'wolkenkurbel') throw new RequestError('BAD_REQUEST', 'Unbekanntes Spiel.');
        return this.create(connId, game, name);
      }
      case 'join':
        return this.join(connId, cleanCode(msg.code), cleanName(msg.name));
      case 'rejoin':
        return this.rejoin(
          connId,
          cleanCode(msg.code),
          cleanString(msg.playerId, 'Spieler-ID'),
          cleanString(msg.secret, 'Schlüssel'),
        );
      case 'leave':
        return this.leave(connId);
      case 'look': {
        const { room, playerId } = this.requireMember(connId);
        const avatar = Number(msg.avatar);
        const color = Number(msg.color);
        const dice = Number(msg.dice ?? 0);
        if (![avatar, color, dice].every((n) => Number.isInteger(n) && n >= 0 && n <= 999)) throw new RequestError('BAD_REQUEST', 'Ungültiges Profilbild.');
        let m = this.looks.get(room.code);
        if (!m) this.looks.set(room.code, (m = new Map()));
        const id = typeof msg.id === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(msg.id) ? msg.id : undefined;
        let who = this.people.get(room.code);
        if (!who) this.people.set(room.code, (who = new Map()));
        const old = m.get(playerId);
        if (who.get(playerId) === id && old && old[0] === avatar && old[1] === color && (old[2] ?? 0) === dice) return;
        if (id) who.set(playerId, id);
        else who.delete(playerId);
        m.set(playerId, dice ? [avatar, color, dice] : [avatar, color]);
        this.changed(room, []);
        return;
      }
    }

    if (!ROOM_ACTIONS.has(msg.t)) throw new RequestError('BAD_REQUEST', 'Unbekannte Nachricht.');
    const { room, playerId } = this.requireMember(connId);
    if (msg.t === 'removePlayer') {
      return this.removePlayer(room, playerId, cleanString(msg.playerId, 'Spieler-ID'));
    }
    const gate = this.gates.get(room.code);
    const held = !!gate && gate.timer !== null;
    if (msg.t === 'ready') {
      if (held && !gate.ready.has(playerId)) {
        gate.ready.add(playerId);
        this.changed(room, []);
      }
      return;
    }
    if (held && GAME_ACTIONS.has(msg.t)) return;
    const mod = this.mod(room);
    if (!mod.handles(msg.t)) throw new RequestError('BAD_REQUEST', 'Das gibt es in diesem Spiel nicht.');
    if (msg.t !== 'start') return mod.handle(room, playerId, connId, msg);
    // set before the game broadcasts its first state; taken back if the start is refused
    const before = this.matches.get(room.code);
    this.matches.set(room.code, this.deps.randomId(16));
    try {
      mod.handle(room, playerId, connId, msg);
    } catch (err) {
      if (before) this.matches.set(room.code, before);
      else this.matches.delete(room.code);
      throw err;
    }
  }

  // ---------- shared lobby actions ----------

  private create(connId: string, game: GameId, name: string): void {
    this.detach(connId);
    const code = this.newCode();
    const { room, playerId } = this.modules[game].createRoom(code, name);
    this.rooms.set(code, room);
    this.seat(room, connId, playerId);
  }

  private join(connId: string, code: string, name: string): void {
    const room = this.rooms.get(code);
    if (!room) throw new RequestError('ROOM_NOT_FOUND', 'Diesen Raum gibt es nicht.');
    const mod = this.mod(room);
    mod.assertCanJoin(room);
    this.detach(connId);
    this.seat(room, connId, mod.addHuman(room, name));
  }

  private rejoin(connId: string, code: string, playerId: string, secret: string): void {
    const room = this.rooms.get(code);
    if (!room) throw new RequestError('ROOM_NOT_FOUND', 'Diesen Raum gibt es nicht mehr.');
    if (!this.mod(room).hasPlayer(room, playerId) || room.secrets.get(playerId) !== secret) {
      throw new RequestError('BAD_REQUEST', 'Du gehörst nicht (mehr) zu diesem Raum.');
    }
    // Already attached here (double rejoin)? Just resend.
    const current = this.connections.get(connId);
    if (!(current && current.code === code && current.playerId === playerId)) this.detach(connId);
    // Same player open in another tab: the new connection wins.
    const old = room.conns.get(playerId);
    if (old && old !== connId) this.connections.delete(old);
    this.seat(room, connId, playerId);
  }

  private leave(connId: string): void {
    const info = this.connections.get(connId);
    if (!info) return;
    this.detach(connId);
  }

  private removePlayer(room: AnyRoom, playerId: string, targetId: string): void {
    const mod = this.mod(room);
    this.requireHost(room, playerId);
    if (!mod.isLobby(room)) throw new RequestError('ALREADY_STARTED', 'Das Spiel läuft schon.');
    if (targetId === playerId) throw new RequestError('BAD_REQUEST', 'Zum Verlassen bitte „Verlassen“ nutzen.');
    if (!mod.hasPlayer(room, targetId)) {
      throw new RequestError('BAD_REQUEST', 'Diesen Spieler gibt es nicht.');
    }
    const targetConn = room.conns.get(targetId);
    this.dropPlayer(room, targetId);
    if (targetConn) {
      this.connections.delete(targetConn);
      this.sendError(targetConn, 'ROOM_NOT_FOUND', 'Du wurdest aus dem Raum entfernt.');
    }
    this.changed(room, []);
  }

  // ---------- helpers ----------

  /** Every state change goes through here: bump version, broadcast, reschedule. */
  private changed(room: AnyRoom, events: unknown[]): void {
    const mod = this.mod(room);
    this.noteGone(room);
    this.updateGate(room);
    mod.prepare?.(room);
    mod.commit(room, events);
    // no bots and no timers while somebody is still loading
    if (!this.gates.get(room.code)?.timer) mod.afterChange(room);
    this.updateEmptyTimer(room);
    this.onChange?.(room.code);
  }

  private noteGone(room: AnyRoom): void {
    const since = this.gone.get(room) ?? new Map<string, number>();
    this.gone.set(room, since);
    for (const s of this.mod(room).seats(room)) {
      if (s.isBot || room.conns.has(s.id)) since.delete(s.id);
      else if (!since.has(s.id)) since.set(s.id, (this.deps.now ?? Date.now)());
    }
  }

  /** connected players whose table is not up yet */
  private stillLoading(room: AnyRoom, gate: Gate): string[] {
    return [...room.conns.keys()].filter((id) => !gate.ready.has(id));
  }

  private updateGate(room: AnyRoom): void {
    const ms = this.deps.loadTimeoutMs;
    if (!ms) return;
    const mod = this.mod(room);
    let gate = this.gates.get(room.code);
    if (!gate) this.gates.set(room.code, (gate = { playing: false, ready: new Set(), since: 0, timer: null }));
    if (mod.isLobby(room)) {
      this.stopGate(gate);
      gate.playing = false;
    } else if (!gate.playing) {
      gate.playing = true;
      gate.ready.clear();
      if (!room.conns.size) return;
      const g = gate;
      g.since = (this.deps.now ?? Date.now)();
      // somebody who never gets there (broken 3D, tab in the background) does not stop the others for good
      g.timer = this.deps.setTimeout(() => {
        if (this.rooms.get(room.code) !== room || g.timer === null) return;
        for (const id of room.conns.keys()) g.ready.add(id);
        this.changed(room, []);
      }, ms);
    } else if (gate.timer !== null && !this.stillLoading(room, gate).length) {
      this.stopGate(gate);
      mod.release?.(room, (this.deps.now ?? Date.now)() - gate.since);
    }
  }

  private stopGate(gate: Gate): void {
    if (gate.timer !== null) this.deps.clearTimeout(gate.timer);
    gate.timer = null;
  }

  private updateEmptyTimer(room: AnyRoom): void {
    if (room.conns.size > 0) {
      if (room.emptyTimer !== null) {
        this.deps.clearTimeout(room.emptyTimer);
        room.emptyTimer = null;
      }
    } else if (room.emptyTimer === null) {
      room.emptyTimer = this.deps.setTimeout(() => {
        room.emptyTimer = null;
        if (room.conns.size === 0) {
          this.deleteRoom(room);
          this.onChange?.(room.code);
        }
      }, DELAYS.emptyRoom);
    }
  }

  private deleteRoom(room: AnyRoom): void {
    if (room.emptyTimer !== null) this.deps.clearTimeout(room.emptyTimer);
    room.emptyTimer = null;
    const gate = this.gates.get(room.code);
    if (gate) this.stopGate(gate);
    this.matches.delete(room.code);
    this.looks.delete(room.code);
    this.people.delete(room.code);
    this.gates.delete(room.code);
    const connIds = [...room.conns.values()];
    this.mod(room).dispose(room, connIds);
    for (const connId of connIds) this.connections.delete(connId);
    this.rooms.delete(room.code);
  }

  /** Attach a connection to a player and send welcome + state. */
  private seat(room: AnyRoom, connId: string, playerId: string): void {
    const mod = this.mod(room);
    room.conns.set(playerId, connId);
    this.connections.set(connId, { code: room.code, playerId });
    mod.setConnected(room, playerId, true);
    this.send(connId, {
      t: 'welcome',
      room: this.info(room),
      playerId,
      secret: this.seatSecret(room, playerId),
      color: mod.welcomeColor(room, playerId),
    });
    this.changed(room, []);
  }

  /** Detach a connection from its room as an explicit leave. */
  private detach(connId: string): void {
    const info = this.connections.get(connId);
    if (!info) return;
    this.connections.delete(connId);
    const room = this.rooms.get(info.code);
    if (!room || room.conns.get(info.playerId) !== connId) return;
    room.conns.delete(info.playerId);
    const mod = this.mod(room);
    if (mod.isLobby(room)) {
      this.dropPlayer(room, info.playerId);
    } else {
      // Mid-game: the seat stays; they can rejoin with id+secret.
      mod.setConnected(room, info.playerId, false);
      if (mod.canPassHost(room) && room.hostId === info.playerId) this.passHost(room);
    }
    this.changed(room, []);
  }

  /** Remove a seat in the lobby, passing the host role on if needed. */
  private dropPlayer(room: AnyRoom, playerId: string): void {
    room.secrets.delete(playerId);
    room.conns.delete(playerId);
    this.mod(room).dropSeat(room, playerId);
    if (room.hostId === playerId) this.passHost(room);
  }

  /** Host goes to the next connected human (seat order), else the next human. */
  private passHost(room: AnyRoom): void {
    const humans = this.mod(room)
      .seats(room)
      .filter((p) => !p.isBot && p.id !== room.hostId);
    const next = humans.find((p) => room.conns.has(p.id)) ?? humans[0];
    if (next) room.hostId = next.id;
  }

  private seatSecret(room: AnyRoom, playerId: string): string {
    let secret = room.secrets.get(playerId);
    if (!secret) {
      secret = this.deps.randomId(16);
      room.secrets.set(playerId, secret);
    }
    return secret;
  }

  private newCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[this.deps.randomIndex(CODE_ALPHABET.length)];
      if (!this.rooms.has(code)) return code;
    }
  }

  private info(room: RoomBase): RoomInfo {
    const gate = this.gates.get(room.code);
    const loading = gate && gate.timer !== null ? this.stillLoading(room as AnyRoom, gate) : [];
    const match = this.matches.get(room.code);
    const lk = this.looks.get(room.code);
    const looks = lk ? Object.fromEntries([...lk].filter(([id]) => room.secrets.has(id))) : {};
    const people = Object.fromEntries([...(this.people.get(room.code) ?? [])].filter(([id]) => room.secrets.has(id)));
    return { code: room.code, hostId: room.hostId, game: room.kind, ...(match ? { match } : {}), ...(Object.keys(looks).length ? { looks } : {}), ...(Object.keys(people).length ? { people } : {}), ...(loading.length ? { loading } : {}) };
  }

  private requireMember(connId: string): { room: AnyRoom; playerId: string } {
    const info = this.connections.get(connId);
    const room = info && this.rooms.get(info.code);
    if (!info || !room) throw new RequestError('ROOM_NOT_FOUND', 'Du bist in keinem Raum.');
    return { room, playerId: info.playerId };
  }

  private requireHost(room: RoomBase, playerId: string): void {
    if (room.hostId !== playerId) throw new RequestError('NOT_HOST', 'Nur der Gastgeber darf das.');
  }

  private sendError(connId: string, code: ErrorCode, message: string): void {
    this.send(connId, { t: 'error', code, message } satisfies ServerMessage);
  }
}
