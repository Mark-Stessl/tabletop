import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { DIE_FACE_NORMALS, POSE_SIZE, THROW_FPS, THROW_MAX_SECONDS } from '../mensch/types';
import type { DiceThrow, GameEvent, GameState } from '../mensch/types';
import {
  CODE_ALPHABET,
  DELAYS,
  DICE_POSE_MIN_INTERVAL_MS,
  MAX_NAME_LENGTH,
  RoomManager,
  cleanName,
  type RoomDeps,
  type RoomSnapshot,
} from './rooms';

// ---------- fake environment ----------

interface Timer {
  id: number;
  at: number;
  fn: () => void;
}

class Env {
  now = 0;
  private queue: number[] = [];
  /**
   * Scripted dice. The host pre-draws a human's roll as soon as it is due (before a test can queue
   * values), so assigning a queue also re-rigs any pre-drawn roll with the queue's first value.
   * That keeps the old meaning: the next roll shows the first queued value.
   */
  get dice(): number[] {
    return this.queue;
  }
  set dice(values: number[]) {
    this.queue = values;
    const rooms = (this.mgr as unknown as { rooms: Map<string, { pendingRoll: { value: number } | null }> }).rooms;
    for (const room of rooms.values()) {
      if (room.pendingRoll && this.queue.length > 0) room.pendingRoll.value = this.queue.shift() as number;
    }
  }
  /** value drawn when the queue is empty (pre-rolls drawn before a test queues its dice) */
  filler = 2;
  private timers: Timer[] = [];
  private nextTimer = 1;
  private ids = 0;
  private idx = 0;
  sent: { connId: string; msg: ServerMessage }[] = [];
  changes: string[] = [];
  mgr: RoomManager;

  constructor() {
    this.mgr = this.makeManager();
  }

  makeManager(): RoomManager {
    const deps: RoomDeps = {
      rollDie: () => {
        const v = this.queue.shift();
        // The host pre-draws a human's roll as soon as it is due, so an empty queue is normal: use a filler.
        return v ?? this.filler;
      },
      randomId: (bytes) => `${bytes === 8 ? 'p' : 's'}${++this.ids}`,
      randomIndex: (n) => this.idx++ % n,
      now: () => this.now,
      setTimeout: (fn, ms) => {
        const t = { id: this.nextTimer++, at: this.now + ms, fn };
        this.timers.push(t);
        return t.id;
      },
      clearTimeout: (h) => {
        this.timers = this.timers.filter((t) => t.id !== h);
      },
    };
    const mgr = new RoomManager((connId, msg) => this.sent.push({ connId, msg }), deps);
    mgr.onChange = (code) => this.changes.push(code);
    return mgr;
  }

  get pendingTimers(): number {
    return this.timers.length;
  }

  advance(ms: number): void {
    const end = this.now + ms;
    for (;;) {
      const next = this.timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!next) break;
      this.timers = this.timers.filter((t) => t !== next);
      this.now = next.at;
      next.fn();
    }
    this.now = end;
  }

  /** keep the Mensch start roll-off (most tests start straight with red to roll) */
  keepOpening = false;

  send(connId: string, msg: ClientMessage): void {
    this.mgr.handleMessage(connId, JSON.stringify(msg));
    if (msg.t !== 'start' || this.keepOpening) return;
    for (const room of (this.mgr as unknown as { rooms: Map<string, { state: GameState }> }).rooms.values()) {
      if (room.state?.opening) room.state = { ...room.state, opening: null, turn: 0, rollsLeft: 3 };
    }
  }

  to(connId: string): ServerMessage[] {
    return this.sent.filter((s) => s.connId === connId).map((s) => s.msg);
  }

  lastError(connId: string): { code: string; message: string } | undefined {
    const errs = this.to(connId).filter((m) => m.t === 'error');
    const e = errs[errs.length - 1];
    return e && e.t === 'error' ? { code: e.code, message: e.message } : undefined;
  }

  lastState(connId: string): { state: GameState; events: GameEvent[]; hostId: string } {
    const sts = this.to(connId).filter((m) => m.t === 'state');
    const s = sts[sts.length - 1];
    if (!s || s.t !== 'state') throw new Error(`no state for ${connId}`);
    return { state: s.state, events: s.events, hostId: s.room.hostId };
  }

  welcome(connId: string): { playerId: string; secret: string; code: string; color: string } {
    const w = this.to(connId).find((m) => m.t === 'welcome');
    if (!w || w.t !== 'welcome') throw new Error(`no welcome for ${connId}`);
    return { playerId: w.playerId, secret: w.secret, code: w.room.code, color: w.color };
  }

  clearSent(): void {
    this.sent = [];
  }

  /** host 'h' creates a room, guests join with the given connIds; returns the code. */
  lobby(guests: string[] = []): string {
    this.send('h', { t: 'create', name: 'Host' });
    const code = this.welcome('h').code;
    guests.forEach((g, i) => this.send(g, { t: 'join', code, name: `Guest${i + 1}` }));
    return code;
  }

  /** host + guest 'g' (red, blue), game started and red to roll. */
  twoPlayerGame(): string {
    const code = this.lobby(['g']);
    this.send('h', { t: 'start' });
    return code;
  }

  state(code: string): GameState {
    const r = this.mgr.getRoom(code);
    if (!r) throw new Error('no room');
    return r.state;
  }
}

let env: Env;
const fresh = () => (env = new Env());
afterEach(() => env?.mgr.dispose());

// ---------- tests ----------

describe('cleanName', () => {
  it('trims, collapses whitespace and strips control characters', () => {
    expect(cleanName('  Anna \t  Beth\u0000 ')).toBe('Anna Beth');
  });
  it('cuts to MAX_NAME_LENGTH and trims again', () => {
    expect(cleanName('x'.repeat(50))).toHaveLength(MAX_NAME_LENGTH);
    expect(cleanName('a'.repeat(19) + ' bbbb')).toBe('a'.repeat(19));
  });
  it('rejects empty or non-string names', () => {
    expect(() => cleanName('   ')).toThrow();
    expect(() => cleanName('\u0001\u0002')).toThrow();
    expect(() => cleanName(42)).toThrow();
  });
});

describe('create / join / rejoin', () => {
  it('creates a room with a 4-letter code from the safe alphabet and the host in red', () => {
    fresh();
    env.send('h', { t: 'create', name: '  Anna  ' });
    const w = env.welcome('h');
    expect(w.code).toMatch(/^[A-Z]{4}$/);
    for (const ch of w.code) expect(CODE_ALPHABET).toContain(ch);
    expect(w.code).not.toMatch(/[ILO]/);
    expect(w.color).toBe('red');
    expect(w.secret).toBeTruthy();
    const { state, hostId } = env.lastState('h');
    expect(hostId).toBe(w.playerId);
    expect(state.phase).toBe('lobby');
    expect(state.players).toEqual([
      { id: w.playerId, name: 'Anna', color: 'red', isBot: false, connected: true },
    ]);
    expect(env.mgr.roomCount).toBe(1);
  });

  it('gives different codes to different rooms', () => {
    fresh();
    env.send('a', { t: 'create', name: 'A' });
    env.send('b', { t: 'create', name: 'B' });
    expect(env.welcome('a').code).not.toBe(env.welcome('b').code);
    expect(env.mgr.roomCount).toBe(2);
  });

  it('assigns colours in order and broadcasts to everyone', () => {
    fresh();
    const code = env.lobby(['g1', 'g2', 'g3']);
    expect(['g1', 'g2', 'g3'].map((c) => env.welcome(c).color)).toEqual(['blue', 'green', 'yellow']);
    for (const c of ['h', 'g1', 'g2', 'g3']) {
      expect(env.lastState(c).state.players.map((p) => p.color)).toEqual(['red', 'blue', 'green', 'yellow']);
    }
    expect(env.mgr.getRoom(code)?.info.game).toBe('mensch');
  });

  it('accepts lower-case codes', () => {
    fresh();
    const code = env.lobby();
    env.send('g', { t: 'join', code: ` ${code.toLowerCase()} `, name: 'G' });
    expect(env.welcome('g').code).toBe(code);
  });

  it('rejects unknown rooms, full rooms and running games', () => {
    fresh();
    const code = env.lobby(['g1', 'g2', 'g3']);
    env.send('x', { t: 'join', code: 'ZZZZ', name: 'X' });
    expect(env.lastError('x')?.code).toBe('ROOM_NOT_FOUND');
    env.send('x', { t: 'join', code: '12', name: 'X' });
    expect(env.lastError('x')?.code).toBe('ROOM_NOT_FOUND');
    env.send('x', { t: 'join', code, name: 'X' });
    expect(env.lastError('x')?.code).toBe('ROOM_FULL');
    env.send('h', { t: 'start' });
    env.send('x', { t: 'join', code, name: 'X' });
    expect(env.lastError('x')?.code).toBe('ALREADY_STARTED');
  });

  it('rejects bad names with BAD_REQUEST', () => {
    fresh();
    env.send('h', { t: 'create', name: '   ' });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.mgr.handleMessage('h', JSON.stringify({ t: 'create' }));
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    expect(env.mgr.roomCount).toBe(0);
  });

  it('rejects invalid JSON, unknown types and answers ping', () => {
    fresh();
    env.mgr.handleMessage('h', 'nope{');
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.mgr.handleMessage('h', JSON.stringify({ t: 'explode' }));
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.mgr.handleMessage('h', JSON.stringify([1]));
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.send('h', { t: 'ping' });
    expect(env.to('h').at(-1)).toEqual({ t: 'pong' });
  });

  it('room actions without a room fail with ROOM_NOT_FOUND', () => {
    fresh();
    for (const m of [{ t: 'start' }, { t: 'roll' }, { t: 'addBot' }] as ClientMessage[]) {
      env.send('x', m);
      expect(env.lastError('x')?.code).toBe('ROOM_NOT_FOUND');
    }
  });

  it('rejoin restores a disconnected player with id + secret', () => {
    fresh();
    const code = env.twoPlayerGame();
    const g = env.welcome('g');
    env.mgr.handleDisconnect('g');
    expect(env.state(code).players[1].connected).toBe(false);
    env.send('g2', { t: 'rejoin', code, playerId: g.playerId, secret: g.secret });
    expect(env.welcome('g2')).toMatchObject({ playerId: g.playerId, secret: g.secret, color: 'blue' });
    expect(env.state(code).players[1].connected).toBe(true);
    expect(env.lastState('g2').state.phase).toBe('playing');
  });

  it('rejoin with a wrong secret or unknown player is refused', () => {
    fresh();
    const code = env.twoPlayerGame();
    const g = env.welcome('g');
    env.send('x', { t: 'rejoin', code, playerId: g.playerId, secret: 'wrong' });
    expect(env.lastError('x')?.code).toBe('BAD_REQUEST');
    env.send('x', { t: 'rejoin', code, playerId: 'nobody', secret: g.secret });
    expect(env.lastError('x')?.code).toBe('BAD_REQUEST');
    env.send('x', { t: 'rejoin', code: 'ZZZZ', playerId: g.playerId, secret: g.secret });
    expect(env.lastError('x')?.code).toBe('ROOM_NOT_FOUND');
  });

  it('a second tab rejoining takes over; the old connection no longer counts', () => {
    fresh();
    const code = env.twoPlayerGame();
    const g = env.welcome('g');
    env.send('g2', { t: 'rejoin', code, playerId: g.playerId, secret: g.secret });
    env.mgr.handleDisconnect('g'); // old tab closes
    expect(env.state(code).players[1].connected).toBe(true);
    env.send('g', { t: 'roll' });
    expect(env.lastError('g')?.code).toBe('ROOM_NOT_FOUND');
  });
});

describe('host-only actions', () => {
  it('lets the host put the six-player board on the table, and back only with four or fewer', () => {
    fresh();
    const code = env.lobby(['g']);
    env.send('g', { t: 'menschBoard', board: 6 });
    expect(env.lastError('g')?.code).toBe('NOT_HOST');
    env.send('h', { t: 'menschBoard', board: 6 });
    // the first bot takes the next seat the lobby lists (green), though orange is next on the track
    env.send('h', { t: 'addBot' });
    expect(env.state(code).players.map((p) => p.color)).toEqual(['red', 'blue', 'green']);
    for (let i = 0; i < 3; i++) env.send('h', { t: 'addBot' });
    // the players themselves stay in turn order, round the board
    expect(env.state(code).players.map((p) => p.color)).toEqual(['red', 'blue', 'orange', 'green', 'yellow', 'purple']);
    env.send('h', { t: 'menschBoard', board: 4 });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.send('h', { t: 'start' });
    expect(env.state(code).board).toBe(6);
  });

  it('non-hosts get NOT_HOST for addBot, removePlayer, start', () => {
    fresh();
    const code = env.lobby(['g']);
    const h = env.welcome('h');
    for (const m of [{ t: 'addBot' }, { t: 'removePlayer', playerId: h.playerId }, { t: 'start' }] as ClientMessage[]) {
      env.send('g', m);
      expect(env.lastError('g')?.code).toBe('NOT_HOST');
    }
    expect(env.state(code).players).toHaveLength(2);
    expect(env.state(code).phase).toBe('lobby');
  });

  it('start needs at least 2 players', () => {
    fresh();
    env.lobby();
    env.send('h', { t: 'start' });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
  });

  it('start works with 2 and cannot be repeated', () => {
    fresh();
    const code = env.lobby(['g']);
    env.send('h', { t: 'start' });
    const st = env.state(code);
    expect(st.phase).toBe('playing');
    expect(st.turn).toBe(0);
    expect(st.players.every((p) => p.connected)).toBe(true);
    env.send('h', { t: 'start' });
    expect(env.lastError('h')?.code).toBe('ALREADY_STARTED');
  });

  it('addBot adds named bots with free colours up to the maximum', () => {
    fresh();
    const code = env.lobby();
    for (let i = 0; i < 3; i++) env.send('h', { t: 'addBot' });
    const players = env.state(code).players;
    expect(players.map((p) => p.color)).toEqual(['red', 'blue', 'green', 'yellow']);
    const bots = players.filter((p) => p.isBot);
    expect(bots).toHaveLength(3);
    expect(bots.every((b) => b.name.startsWith('Bot ') && b.connected)).toBe(true);
    expect(new Set(bots.map((b) => b.name)).size).toBe(3);
    env.send('h', { t: 'addBot' });
    expect(env.lastError('h')?.code).toBe('ROOM_FULL');
  });

  it('addBot / removePlayer are refused once the game runs', () => {
    fresh();
    const code = env.twoPlayerGame();
    const g = env.welcome('g');
    env.send('h', { t: 'addBot' });
    expect(env.lastError('h')?.code).toBe('ALREADY_STARTED');
    env.send('h', { t: 'removePlayer', playerId: g.playerId });
    expect(env.lastError('h')?.code).toBe('ALREADY_STARTED');
    expect(env.state(code).players).toHaveLength(2);
  });

  it('removePlayer removes a bot, kicks a human and validates the target', () => {
    fresh();
    const code = env.lobby(['g']);
    env.send('h', { t: 'addBot' });
    const bot = env.state(code).players.find((p) => p.isBot)!;
    const g = env.welcome('g');
    env.send('h', { t: 'removePlayer', playerId: bot.id });
    expect(env.state(code).players.some((p) => p.isBot)).toBe(false);
    env.send('h', { t: 'removePlayer', playerId: g.playerId });
    expect(env.state(code).players).toHaveLength(1);
    expect(env.lastError('g')?.code).toBe('ROOM_NOT_FOUND');
    // kicked player cannot act any more or rejoin
    env.send('g', { t: 'start' });
    expect(env.lastError('g')?.code).toBe('ROOM_NOT_FOUND');
    env.send('g', { t: 'rejoin', code, playerId: g.playerId, secret: g.secret });
    expect(env.lastError('g')?.code).toBe('BAD_REQUEST');
    // self and unknown targets
    const h = env.welcome('h');
    env.send('h', { t: 'removePlayer', playerId: h.playerId });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.send('h', { t: 'removePlayer', playerId: 'ghost' });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.mgr.handleMessage('h', JSON.stringify({ t: 'removePlayer' }));
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
  });

  it('a freed colour is reused by the next joiner and seats stay in board order', () => {
    fresh();
    const code = env.lobby(['g1', 'g2']);
    env.send('g1', { t: 'leave' });
    env.send('n', { t: 'join', code, name: 'New' });
    expect(env.welcome('n').color).toBe('blue');
    expect(env.state(code).players.map((p) => p.color)).toEqual(['red', 'blue', 'green']);
  });
});

describe('roll / move validation and broadcasts', () => {
  it('only the player on turn may roll or move', () => {
    fresh();
    env.twoPlayerGame();
    env.dice = [6];
    env.send('g', { t: 'roll' });
    expect(env.lastError('g')?.code).toBe('NOT_YOUR_TURN');
    env.send('g', { t: 'move', piece: 0 });
    expect(env.lastError('g')?.code).toBe('NOT_YOUR_TURN');
    expect(env.dice).toEqual([]); // the 6 sits in the pre-drawn roll, not rolled yet
    expect(env.lastState('h').state.dice).toBeNull();
  });

  it('roll and move are refused in the lobby', () => {
    fresh();
    env.lobby(['g']);
    env.send('h', { t: 'roll' });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
  });

  it('rejects malformed pieces and illegal moves', () => {
    fresh();
    env.twoPlayerGame();
    env.mgr.handleMessage('h', JSON.stringify({ t: 'move', piece: 9 }));
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.mgr.handleMessage('h', JSON.stringify({ t: 'move', piece: 'a' }));
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.send('h', { t: 'move', piece: 0 }); // not rolled yet
    expect(env.lastError('h')?.code).toBe('ILLEGAL_MOVE');
    env.dice = [6];
    env.send('h', { t: 'roll' });
    env.send('h', { t: 'roll' }); // rolled already
    expect(env.lastError('h')?.code).toBe('ILLEGAL_MOVE');
    env.send('h', { t: 'move', piece: 1 }); // any base piece may enter with a 6
    expect(env.state(env.welcome('h').code).pieces.red[1]).toBe(0);
  });

  it('a piece that cannot move is ILLEGAL_MOVE', () => {
    fresh();
    const code = env.twoPlayerGame();
    env.dice = [6, 2];
    env.send('h', { t: 'roll' });
    env.send('h', { t: 'move', piece: 0 });
    env.send('h', { t: 'roll' }); // 2
    // piece 3 is still in base and the 2 only moves piece 0
    env.send('h', { t: 'move', piece: 3 });
    expect(env.lastError('h')?.code).toBe('ILLEGAL_MOVE');
    expect(env.state(code).pieces.red[0]).toBe(0);
  });

  it('broadcasts state with events to every connected player', () => {
    fresh();
    const code = env.twoPlayerGame();
    env.clearSent();
    env.dice = [6];
    env.send('h', { t: 'roll' });
    for (const c of ['h', 'g']) {
      const { state, events } = env.lastState(c);
      expect(events).toEqual([{ type: 'rolled', color: 'red', value: 6 }]);
      expect(state.dice).toBe(6);
      expect(state.legalMoves).toEqual([0, 1, 2, 3]);
    }
    env.send('h', { t: 'move', piece: 2 });
    const { state, events } = env.lastState('g');
    expect(events).toContainEqual({ type: 'moved', color: 'red', piece: 2, from: -1, to: 0 });
    expect(state.pieces.red[2]).toBe(0);
    expect(state.turn).toBe(0); // a 6 rolls again
    expect(env.state(code).version).toBe(state.version);
  });

  it('versions increase with every change', () => {
    fresh();
    env.twoPlayerGame();
    const versions: number[] = [];
    env.dice = [6];
    versions.push(env.lastState('h').state.version);
    env.send('h', { t: 'roll' });
    versions.push(env.lastState('h').state.version);
    env.send('h', { t: 'move', piece: 0 });
    versions.push(env.lastState('h').state.version);
    expect(versions[1]).toBeGreaterThan(versions[0]);
    expect(versions[2]).toBeGreaterThan(versions[1]);
  });

  it('passes the turn after three failed rolls', () => {
    fresh();
    const code = env.twoPlayerGame();
    env.dice = [1, 2, 3];
    env.send('h', { t: 'roll' });
    env.send('h', { t: 'roll' });
    env.send('h', { t: 'roll' });
    expect(env.lastState('g').events).toContainEqual({ type: 'turnPassed', to: 'blue' });
    expect(env.state(code).turn).toBe(1);
    env.send('h', { t: 'roll' });
    expect(env.lastError('h')?.code).toBe('NOT_YOUR_TURN');
  });
});

describe('start roll-off', () => {
  it('host and bot roll once each; the higher one begins', () => {
    fresh();
    env.keepOpening = true;
    const code = env.lobby();
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    expect(env.state(code).opening?.contenders).toEqual(['red', 'blue']);
    env.dice = [2, 5];
    env.send('h', { t: 'roll' });
    expect(env.state(code).turn).toBe(1);
    // the next roll-off throw waits until the last die has landed
    env.advance(DELAYS.botRoll);
    expect(env.state(code).opening?.rolls).toEqual({ red: 2 });
    env.advance(DELAYS.botMove - DELAYS.botRoll);
    const st = env.state(code);
    expect(st.opening).toBeNull();
    expect(st.turn).toBe(1);
    expect(env.lastState('h').events).toContainEqual({ type: 'openingWinner', color: 'blue', value: 5, rolls: { red: 2, blue: 5 } });
  });
});

describe('bots', () => {
  it('bots roll once the last die has landed, move after botMove, roll again after botRoll', () => {
    fresh();
    const code = env.lobby();
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    env.dice = [1, 1, 1, 6, 4];
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' });
    expect(env.state(code).turn).toBe(1);
    // the human's last die is still in the air: the bot waits for it to land
    env.advance(DELAYS.botMove - 1);
    expect(env.state(code).dice).toBeNull();
    env.advance(1);
    expect(env.state(code).dice).toBe(6);
    env.advance(DELAYS.botMove - 1);
    expect(env.state(code).dice).toBe(6);
    env.advance(1);
    const st = env.state(code);
    expect(st.pieces.blue.filter((p) => p === 0)).toHaveLength(1);
    expect(st.turn).toBe(1); // 6 -> bot rolls again
    env.advance(DELAYS.botRoll);
    expect(st.version).toBeLessThan(env.state(code).version);
    expect(env.state(code).dice).toBe(4);
  });

  it('a bot keeps playing until the turn returns to a connected human', () => {
    fresh();
    const code = env.lobby();
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    env.dice = [2, 2, 2, 3, 3, 3]; // human fails 3x, bot fails 3x (no 6)
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' });
    // each of the bot's tries waits until the previous die has landed
    env.advance(DELAYS.botMove * 2);
    expect(env.state(code).turn).toBe(1);
    env.advance(DELAYS.botMove);
    expect(env.state(code).turn).toBe(0);
    expect(env.dice).toEqual([]);
    expect(env.pendingTimers).toBe(0); // human on turn: nothing scheduled
  });

  it('bots pause while no human is connected and resume on rejoin', () => {
    fresh();
    const code = env.lobby();
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    const h = env.welcome('h');
    env.dice = [1, 1, 1, 5];
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' });
    env.mgr.handleDisconnect('h');
    env.advance(DELAYS.botRoll * 10);
    expect(env.dice).toEqual([5]); // untouched
    env.send('h2', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    env.advance(DELAYS.botMove);
    expect(env.dice).toEqual([]);
  });
});

describe('takeover of a disconnected human', () => {
  function disconnectedBluesTurn() {
    const code = env.twoPlayerGame();
    const g = env.welcome('g');
    env.mgr.handleDisconnect('g');
    env.dice = [1, 1, 1];
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' });
    expect(env.state(code).turn).toBe(1);
    return { code, g };
  }

  it('a bot plays the turn after 45s', () => {
    fresh();
    const { code } = disconnectedBluesTurn();
    env.dice = [6, 3];
    env.advance(DELAYS.takeover - 1);
    expect(env.state(code).dice).toBeNull();
    env.advance(1);
    expect(env.state(code).dice).toBe(6);
    expect(env.lastState('h').events[0]).toEqual({ type: 'rolled', color: 'blue', value: 6 });
    env.advance(DELAYS.botMove);
    expect(env.state(code).pieces.blue.filter((p) => p === 0)).toHaveLength(1);
    expect(env.state(code).players[1].connected).toBe(false); // still a human seat
  });

  it('waits only once: later turns of a player who is still gone go at the pace of a bot', () => {
    fresh();
    const { code } = disconnectedBluesTurn();
    env.dice = [1, 1, 1];
    env.advance(DELAYS.takeover + 3 * DELAYS.botMove);
    expect(env.state(code).turn).toBe(0);
    env.dice = [1, 1, 1, 6];
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' });
    expect(env.state(code).turn).toBe(1);
    env.advance(DELAYS.botMove);
    expect(env.state(code).dice).toBe(6);
  });

  it('rejoining before 45s cancels the takeover', () => {
    fresh();
    const { code, g } = disconnectedBluesTurn();
    env.dice = [6];
    env.advance(DELAYS.takeover - 1000);
    env.send('g2', { t: 'rejoin', code, playerId: g.playerId, secret: g.secret });
    env.advance(DELAYS.takeover * 2);
    expect(env.dice).toEqual([]); // the 6 sits in the pre-drawn roll; no bot used it
    expect(env.state(code).dice).toBeNull();
    // and the human can play normally
    env.send('g2', { t: 'roll' });
    expect(env.state(code).dice).toBe(6);
  });

  it('rejoining mid-takeover hands control back to the human', () => {
    fresh();
    const { code, g } = disconnectedBluesTurn();
    env.dice = [6];
    env.advance(DELAYS.takeover); // bot rolled the 6
    expect(env.state(code).dice).toBe(6);
    env.send('g2', { t: 'rejoin', code, playerId: g.playerId, secret: g.secret });
    env.advance(DELAYS.botMove * 3);
    expect(env.state(code).dice).toBe(6); // bot did not move for the connected human
    env.send('g2', { t: 'move', piece: 1 });
    expect(env.state(code).pieces.blue[1]).toBe(0);
  });
});

describe('once more', () => {
  it('the host starts again with the same table when a match is over, nobody else and not before', () => {
    fresh();
    const code = env.lobby(['g1']);
    env.send('h', { t: 'start' });
    env.send('h', { t: 'start' });
    expect(env.lastError('h')?.code).toBe('ALREADY_STARTED');
    const snap = env.mgr.exportRoom(code)!;
    const ids = env.mgr.getRoom(code)!.state.players.map((p) => p.id);
    (snap as unknown as { state: { phase: string } }).state.phase = 'finished';
    env.mgr.importRoom(snap);
    const h = env.welcome('h');
    const g1 = env.welcome('g1');
    env.send('h2', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    env.send('g2', { t: 'rejoin', code, playerId: g1.playerId, secret: g1.secret });
    const before = env.mgr.getRoom(code)!;
    expect(before.state.phase).toBe('finished');
    env.send('g2', { t: 'start' });
    expect(env.lastError('g2')?.code).toBe('NOT_HOST');
    env.send('h2', { t: 'start' });
    const room = env.mgr.getRoom(code)!;
    expect(room.state.phase).toBe('playing');
    expect(room.state.players.map((p) => p.id)).toEqual(ids);
    expect(room.state.version).toBeGreaterThan(before.state.version);
    expect(room.info.match).not.toBe(before.info.match);
  });
});

describe('leaving, host handover, empty rooms', () => {
  it('host disconnecting in the lobby hands the host role to a connected human', () => {
    fresh();
    const code = env.lobby(['g1', 'g2']);
    const g1 = env.welcome('g1');
    env.mgr.handleDisconnect('h');
    expect(env.mgr.getRoom(code)?.info.hostId).toBe(g1.playerId);
    expect(env.lastState('g2').hostId).toBe(g1.playerId);
    env.send('g1', { t: 'addBot' }); // new host may act
    expect(env.lastError('g1')).toBeUndefined();
  });

  it('host leaving the lobby is removed and the next human becomes host', () => {
    fresh();
    const code = env.lobby(['g1']);
    const g1 = env.welcome('g1');
    env.send('h', { t: 'leave' });
    const room = env.mgr.getRoom(code)!;
    expect(room.state.players.map((p) => p.id)).toEqual([g1.playerId]);
    expect(room.info.hostId).toBe(g1.playerId);
    expect(env.lastState('g1').state.players).toHaveLength(1);
  });

  it('the returning old host does not steal the role back', () => {
    fresh();
    const code = env.lobby(['g1']);
    const h = env.welcome('h');
    const g1 = env.welcome('g1');
    env.mgr.handleDisconnect('h');
    env.send('h2', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    expect(env.mgr.getRoom(code)?.info.hostId).toBe(g1.playerId);
  });

  it('a guest rejoining a lobby whose host is away does not become host', () => {
    fresh();
    const code = env.lobby(['g1']);
    const h = env.welcome('h');
    const g1 = env.welcome('g1');
    env.mgr.handleDisconnect('g1');
    env.mgr.handleDisconnect('h'); // host passes to the (offline) g1
    env.send('h2', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    expect(env.mgr.getRoom(code)?.info.hostId).toBe(g1.playerId);
  });

  it('leaving a running game keeps the seat (disconnected) and allows rejoin', () => {
    fresh();
    const code = env.twoPlayerGame();
    const g = env.welcome('g');
    env.send('g', { t: 'leave' });
    const st = env.state(code);
    expect(st.players).toHaveLength(2);
    expect(st.players[1].connected).toBe(false);
    env.send('g', { t: 'roll' });
    expect(env.lastError('g')?.code).toBe('ROOM_NOT_FOUND');
    env.send('g3', { t: 'rejoin', code, playerId: g.playerId, secret: g.secret });
    expect(env.state(code).players[1].connected).toBe(true);
  });

  it('the host keeps hostId when disconnecting during a game', () => {
    fresh();
    const code = env.twoPlayerGame();
    const h = env.welcome('h');
    env.mgr.handleDisconnect('h');
    expect(env.mgr.getRoom(code)?.info.hostId).toBe(h.playerId);
  });

  it('an unknown connection leaving or disconnecting is harmless', () => {
    fresh();
    env.send('x', { t: 'leave' });
    env.mgr.handleDisconnect('x');
    expect(env.mgr.roomCount).toBe(0);
  });

  it('deletes a room 10 minutes after the last human disconnected', () => {
    fresh();
    const code = env.twoPlayerGame();
    env.mgr.handleDisconnect('h');
    env.mgr.handleDisconnect('g');
    env.advance(DELAYS.emptyRoom - 1);
    expect(env.mgr.roomCount).toBe(1);
    env.advance(1);
    expect(env.mgr.roomCount).toBe(0);
    expect(env.mgr.getRoom(code)).toBeUndefined();
    expect(env.mgr.exportRoom(code)).toBeNull();
    expect(env.changes.at(-1)).toBe(code); // host is told so it can drop the saved copy
    env.send('x', { t: 'join', code, name: 'X' });
    expect(env.lastError('x')?.code).toBe('ROOM_NOT_FOUND');
  });

  it('a rejoin cancels the pending deletion', () => {
    fresh();
    const code = env.twoPlayerGame();
    const h = env.welcome('h');
    env.mgr.handleDisconnect('h');
    env.mgr.handleDisconnect('g');
    env.advance(DELAYS.emptyRoom - 5000);
    env.send('h2', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    env.advance(DELAYS.emptyRoom * 2);
    expect(env.mgr.roomCount).toBe(1);
  });

  it('dispose stops all timers', () => {
    fresh();
    env.twoPlayerGame();
    env.mgr.handleDisconnect('h');
    env.mgr.handleDisconnect('g');
    env.mgr.dispose();
    expect(env.pendingTimers).toBe(0);
    expect(env.mgr.roomCount).toBe(0);
  });
});

describe('snapshots', () => {
  function reload(snap: RoomSnapshot): RoomSnapshot {
    return JSON.parse(JSON.stringify(snap)) as RoomSnapshot;
  }

  it('exportRoom returns null for unknown rooms and plain JSON data otherwise', () => {
    fresh();
    expect(env.mgr.exportRoom('NOPE')).toBeNull();
    const code = env.twoPlayerGame();
    const snap = env.mgr.exportRoom(code)!;
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
    expect(snap.code).toBe(code);
    expect(snap.hostId).toBe(env.welcome('h').playerId);
    expect(snap.secrets).toEqual({
      [env.welcome('h').playerId]: env.welcome('h').secret,
      [env.welcome('g').playerId]: env.welcome('g').secret,
    });
    // a copy, not live state
    snap.state.players[0].name = 'Hacked';
    expect(env.state(code).players[0].name).toBe('Host');
  });

  it('bots have no secrets in the snapshot', () => {
    fresh();
    const code = env.lobby();
    env.send('h', { t: 'addBot' });
    const snap = env.mgr.exportRoom(code)!;
    expect(Object.keys(snap.secrets)).toHaveLength(1);
  });

  it('import: humans start disconnected, bots connected; no timers while nobody is there', () => {
    fresh();
    const code = env.lobby(['g']);
    env.send('h', { t: 'addBot' });
    const snap = reload(env.mgr.exportRoom(code)!);
    const env2 = new Env();
    env2.mgr.importRoom(snap);
    const room = env2.mgr.getRoom(code)!;
    expect(room.state.players.map((p) => [p.isBot, p.connected])).toEqual([
      [false, false],
      [false, false],
      [true, true],
    ]);
    expect(room.info.hostId).toBe(snap.hostId);
    // only the empty-room timer is pending
    expect(env2.pendingTimers).toBe(1);
    env2.mgr.dispose();
  });

  it('lobby round-trip: host rejoins with its secret and keeps the host role', () => {
    fresh();
    const code = env.lobby(['g']);
    const h = env.welcome('h');
    const g = env.welcome('g');
    const snap = reload(env.mgr.exportRoom(code)!);
    const env2 = new Env();
    env2.mgr.importRoom(snap);
    // guest comes back first; must not steal the host role
    env2.send('g9', { t: 'rejoin', code, playerId: g.playerId, secret: g.secret });
    expect(env2.mgr.getRoom(code)?.info.hostId).toBe(h.playerId);
    env2.send('h9', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    expect(env2.welcome('h9').playerId).toBe(h.playerId);
    expect(env2.lastState('g9').state.players.every((p) => p.connected)).toBe(true);
    env2.send('h9', { t: 'start' });
    expect(env2.state(code).phase).toBe('playing');
    env2.mgr.dispose();
  });

  it('round-trip continues the same game mid-turn with dice set', () => {
    fresh();
    const code = env.twoPlayerGame();
    const h = env.welcome('h');
    const g = env.welcome('g');
    env.dice = [6, 6];
    env.send('h', { t: 'roll' });
    env.send('h', { t: 'move', piece: 0 });
    env.send('h', { t: 'roll' }); // second 6, dice pending
    const before = env.state(code);
    expect(before.dice).toBe(6);
    const snap = reload(env.mgr.exportRoom(code)!);
    env.mgr.dispose();

    const env2 = new Env();
    env2.mgr.importRoom(snap);
    env2.send('g9', { t: 'rejoin', code, playerId: g.playerId, secret: g.secret });
    env2.send('h9', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    const after = env2.state(code);
    expect(after.pieces).toEqual(before.pieces);
    expect(after.dice).toBe(6);
    expect(after.legalMoves).toEqual(before.legalMoves);
    expect(after.turn).toBe(before.turn);
    expect(after.phase).toBe('playing');
    expect(after.version).toBeGreaterThan(before.version);
    expect(env2.welcome('h9').secret).toBe(h.secret);

    // guest cannot act on the host's turn, the host can finish it
    env2.send('g9', { t: 'roll' });
    expect(env2.lastError('g9')?.code).toBe('NOT_YOUR_TURN');
    // start field occupied: only piece 0 may move
    env2.send('h9', { t: 'move', piece: 1 });
    expect(env2.lastError('h9')?.code).toBe('ILLEGAL_MOVE');
    env2.send('h9', { t: 'move', piece: 0 });
    expect(env2.state(code).pieces.red[0]).toBe(6);
    expect(env2.state(code).pieces.red[1]).toBe(-1);
    env2.mgr.dispose();
  });

  it('round-trip resumes bot timers once a human is back', () => {
    fresh();
    const code = env.lobby();
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    const h = env.welcome('h');
    env.dice = [1, 1, 1];
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' });
    expect(env.state(code).turn).toBe(1);
    const snap = reload(env.mgr.exportRoom(code)!);
    env.mgr.dispose();

    const env2 = new Env();
    env2.dice = [6];
    env2.mgr.importRoom(snap);
    env2.advance(DELAYS.botRoll * 5);
    expect(env2.dice).toEqual([6]); // paused: nobody connected
    env2.send('h9', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    env2.advance(DELAYS.botRoll);
    expect(env2.state(code).dice).toBe(6);
    env2.advance(DELAYS.botMove);
    expect(env2.state(code).pieces.blue.filter((p) => p === 0)).toHaveLength(1);
    env2.mgr.dispose();
  });

  it('round-trip: a disconnected human on turn is taken over 45s after someone is back', () => {
    fresh();
    const code = env.twoPlayerGame();
    const h = env.welcome('h');
    env.dice = [1, 1, 1];
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' }); // blue's turn
    const snap = reload(env.mgr.exportRoom(code)!);
    env.mgr.dispose();

    const env2 = new Env();
    env2.dice = [4];
    env2.mgr.importRoom(snap);
    env2.send('h9', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    env2.advance(DELAYS.takeover - 1);
    expect(env2.dice).toEqual([4]);
    env2.advance(1);
    expect(env2.dice).toEqual([]);
  });

  it('restores an ongoing takeover (autoplayFor) so the bot finishes the turn', () => {
    fresh();
    const code = env.twoPlayerGame();
    const h = env.welcome('h');
    env.mgr.handleDisconnect('g');
    env.dice = [1, 1, 1, 6];
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' });
    env.advance(DELAYS.takeover); // bot (for blue) rolled 6
    const snap = reload(env.mgr.exportRoom(code)!);
    expect(snap.autoplayFor).toBe(snap.state.players[1].id);
    env.mgr.dispose();

    const env2 = new Env();
    env2.mgr.importRoom(snap);
    env2.send('h9', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    env2.advance(DELAYS.botMove);
    expect(env2.state(code).pieces.blue.filter((p) => p === 0)).toHaveLength(1);
    env2.mgr.dispose();
  });

  it('importing over an existing code replaces the room and its timers', () => {
    fresh();
    const code = env.twoPlayerGame();
    const snap = reload(env.mgr.exportRoom(code)!);
    env.dice = [6];
    env.send('h', { t: 'roll' });
    env.send('h', { t: 'move', piece: 0 });
    expect(env.state(code).pieces.red[0]).toBe(0);
    env.mgr.importRoom(snap);
    expect(env.mgr.roomCount).toBe(1);
    expect(env.state(code).pieces.red[0]).toBe(-1);
    expect(env.state(code).players.every((p) => !p.connected)).toBe(true);
    // old connections no longer belong to the room
    env.send('h', { t: 'roll' });
    expect(env.lastError('h')?.code).toBe('ROOM_NOT_FOUND');
  });

  it('an imported room with nobody returning is deleted after 10 minutes', () => {
    fresh();
    const code = env.twoPlayerGame();
    const snap = reload(env.mgr.exportRoom(code)!);
    const env2 = new Env();
    env2.mgr.importRoom(snap);
    env2.advance(DELAYS.emptyRoom);
    expect(env2.mgr.roomCount).toBe(0);
  });

  it('imported snapshots do not alias the caller\'s object', () => {
    fresh();
    const code = env.twoPlayerGame();
    const snap = reload(env.mgr.exportRoom(code)!);
    const env2 = new Env();
    env2.mgr.importRoom(snap);
    snap.state.players[0].name = 'Changed';
    expect(env2.state(code).players[0].name).toBe('Host');
    env2.mgr.dispose();
  });
});

describe('onChange', () => {
  it('fires after every state change with the room code', () => {
    fresh();
    env.send('h', { t: 'create', name: 'H' });
    const code = env.welcome('h').code;
    expect(env.changes).toEqual([code]);
    env.send('g', { t: 'join', code, name: 'G' });
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    expect(env.changes.length).toBe(4);
    env.dice = [6];
    env.send('h', { t: 'roll' });
    env.send('h', { t: 'move', piece: 0 });
    env.mgr.handleDisconnect('g');
    expect(env.changes.length).toBe(7);
    expect(new Set(env.changes)).toEqual(new Set([code]));
  });

  it('does not fire for rejected requests, and the exported snapshot is current when it fires', () => {
    fresh();
    const code = env.lobby(['g']);
    const n = env.changes.length;
    env.send('g', { t: 'start' }); // NOT_HOST
    env.send('x', { t: 'join', code: 'ZZZZ', name: 'x' });
    expect(env.changes.length).toBe(n);
    let seen: RoomSnapshot | null = null;
    env.mgr.onChange = (c) => {
      seen = env.mgr.exportRoom(c);
    };
    env.send('h', { t: 'start' });
    expect((seen as RoomSnapshot | null)?.state.phase).toBe('playing');
  });

  it('fires for bot actions driven by timers', () => {
    fresh();
    env.lobby();
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    env.dice = [1, 1, 1, 1];
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' });
    const n = env.changes.length;
    env.advance(DELAYS.botMove);
    expect(env.changes.length).toBe(n + 1);
  });
});

// ---------- physical dice ----------

/** Quaternion (x, y, z, w) of the shortest rotation taking unit vector `from` onto +y. */
function quatToUp(from: [number, number, number]): [number, number, number, number] {
  const [x, y, z] = from;
  if (y < -0.999999) return [1, 0, 0, 0]; // 180 degrees around x
  // axis = from x up = (-z, 0, x) ; w = 1 + dot
  const q: [number, number, number, number] = [-z, 0, x, 1 + y];
  const len = Math.hypot(...q);
  return q.map((v) => v / len) as [number, number, number, number];
}

const IDENTITY: [number, number, number, number] = [0, 0, 0, 1];

/**
 * A recording that ends with the face of `value` on top. By default the flight ends upright and
 * the pip mesh carries the correction (faceOffset); with `inBody` the body itself ends rotated.
 */
function makeThrow(value: number, opts: { inBody?: boolean; frameCount?: number } = {}): DiceThrow {
  const fix = quatToUp(DIE_FACE_NORMALS[value]);
  const frameCount = opts.frameCount ?? 5;
  const frames: number[] = [];
  for (let i = 0; i < frameCount; i++) {
    const last = i === frameCount - 1;
    const q = last && opts.inBody ? fix : IDENTITY;
    frames.push((i % 10) * 0.1, 3 - (i % 6) * 0.5, -(i % 7) * 0.2, ...q);
  }
  return { fps: THROW_FPS, frames, faceOffset: opts.inBody ? IDENTITY : fix };
}

function lastPreroll(connId: string): { value: number; version: number } | undefined {
  const all = env.to(connId).filter((m) => m.t === 'preroll');
  const m = all[all.length - 1];
  return m && m.t === 'preroll' ? { value: m.value, version: m.version } : undefined;
}

function rolledEvent(connId: string): Extract<GameEvent, { type: 'rolled' }> {
  const ev = env.lastState(connId).events.find((e) => e.type === 'rolled');
  if (!ev || ev.type !== 'rolled') throw new Error('no rolled event');
  return ev;
}

describe('preroll', () => {
  it('goes only to the player whose roll is due, with the state version', () => {
    fresh();
    env.dice = [4];
    env.twoPlayerGame();
    env.dice = [4]; // re-rig the pre-drawn roll (see Env.dice)
    expect(env.to('h').filter((m) => m.t === 'preroll').length).toBeGreaterThan(0);
    expect(env.to('g').filter((m) => m.t === 'preroll')).toEqual([]);
    expect(lastPreroll('h')?.version).toBe(env.lastState('h').state.version);
  });

  it('is used by the roll instead of a new random value', () => {
    fresh();
    env.twoPlayerGame();
    const value = lastPreroll('h')!.value;
    env.filler = value === 1 ? 2 : 1;
    env.send('h', { t: 'roll' });
    expect(rolledEvent('g').value).toBe(value);
  });

  it('is not drawn for bots and never broadcast', () => {
    fresh();
    env.lobby();
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    env.dice = [1];
    env.send('h', { t: 'roll' }); // rolls 1, no legal move, 2 more tries
    env.send('h', { t: 'roll' });
    env.send('h', { t: 'roll' });
    expect(env.lastState('h').state.turn).toBe(1); // the bot
    env.sent = [];
    env.dice = [2, 2, 2];
    env.advance(DELAYS.botRoll);
    expect(env.sent.filter((s) => s.msg.t === 'preroll')).toEqual([]);
  });

  it('is drawn again for the next roll (extra roll after a 6)', () => {
    fresh();
    env.twoPlayerGame();
    env.dice = [6];
    env.send('h', { t: 'roll' });
    env.send('h', { t: 'move', piece: 0 });
    env.dice = [3]; // pre-drawn for the extra roll
    expect(env.lastState('h').state.turn).toBe(0);
    expect(env.lastState('h').state.dice).toBeNull();
    expect(lastPreroll('h')?.version).toBe(env.lastState('h').state.version);
    env.send('h', { t: 'roll' });
    expect(rolledEvent('g').value).toBe(3);
    expect(env.to('g').filter((m) => m.t === 'preroll')).toEqual([]);
  });

  it('goes to the next human when the turn passes', () => {
    fresh();
    env.twoPlayerGame();
    env.dice = [1];
    env.send('h', { t: 'roll' });
    env.dice = [1];
    env.send('h', { t: 'roll' });
    env.dice = [1];
    env.send('h', { t: 'roll' });
    expect(env.lastState('h').state.turn).toBe(1);
    expect(lastPreroll('g')?.version).toBe(env.lastState('g').state.version);
    const before = env.to('h').filter((m) => m.t === 'preroll').length;
    env.send('g', { t: 'roll' });
    expect(env.to('h').filter((m) => m.t === 'preroll').length).toBe(before);
  });

  it('is resent privately when the player rejoins', () => {
    fresh();
    const code = env.twoPlayerGame();
    const h = env.welcome('h');
    const value = lastPreroll('h')!.value;
    env.mgr.handleDisconnect('h');
    env.clearSent();
    env.send('h2', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    expect(lastPreroll('h2')).toEqual({ value, version: env.lastState('h2').state.version });
    expect(env.to('g').filter((m) => m.t === 'preroll')).toEqual([]);
  });

  it('survives a snapshot round-trip and is used after the import', () => {
    fresh();
    const code = env.twoPlayerGame();
    const h = env.welcome('h');
    const value = lastPreroll('h')!.value;
    const snap = env.mgr.exportRoom(code)!;
    expect(snap.pendingRoll).toEqual({ playerId: h.playerId, value });
    const json = JSON.parse(JSON.stringify(snap)) as RoomSnapshot;
    env.mgr.dispose();
    env.sent = [];
    env.mgr = env.makeManager();
    env.mgr.importRoom(json);
    env.filler = value === 1 ? 2 : 1; // anything drawn fresh would differ
    env.send('h2', { t: 'rejoin', code, playerId: h.playerId, secret: h.secret });
    expect(lastPreroll('h2')?.value).toBe(value);
    env.send('h2', { t: 'roll' });
    expect(rolledEvent('h2').value).toBe(value);
  });

  it('ignores a snapshot pendingRoll that does not match the state and draws a fresh one', () => {
    fresh();
    const code = env.twoPlayerGame();
    const snap = env.mgr.exportRoom(code)!;
    snap.pendingRoll = { playerId: 'someone-else', value: 6 };
    env.filler = 4;
    env.mgr.importRoom(snap);
    expect(env.mgr.exportRoom(code)!.pendingRoll).toEqual({ playerId: env.welcome('h').playerId, value: 4 });
  });

  it('a snapshot without pendingRoll (old format) still imports', () => {
    fresh();
    const code = env.twoPlayerGame();
    const snap = env.mgr.exportRoom(code)!;
    delete snap.pendingRoll;
    env.mgr.importRoom(snap);
    expect(env.mgr.exportRoom(code)!.pendingRoll).not.toBeNull();
  });

  it('a takeover bot uses the pending value of the disconnected human', () => {
    fresh();
    const code = env.twoPlayerGame();
    const value = lastPreroll('h')!.value;
    env.mgr.handleDisconnect('h');
    env.filler = value === 1 ? 2 : 1;
    env.advance(DELAYS.takeover);
    expect(rolledEvent('g').value).toBe(value);
  });
});

describe('roll with a recorded throw', () => {
  /** red rolls `value` (pre-rolled) with `th` attached; returns the 'rolled' event guest 'g' sees. */
  function rollWith(value: number, th: unknown): Extract<GameEvent, { type: 'rolled' }> {
    fresh();
    env.twoPlayerGame();
    env.dice = [value];
    env.send('h', { t: 'roll', throw: th as DiceThrow });
    expect(env.lastError('h')).toBeUndefined();
    return rolledEvent('g');
  }

  it('attaches a correct recording (faceOffset carries the correction)', () => {
    for (const v of [1, 2, 3, 4, 5, 6]) {
      const th = makeThrow(v);
      const ev = rollWith(v, th);
      expect(ev.value).toBe(v);
      const r4 = (x: number) => Math.round(x * 1e4) / 1e4 + 0; // + 0: JSON turns -0 into 0
      expect(ev.throw).toEqual({ ...th, frames: th.frames.map(r4), faceOffset: th.faceOffset.map(r4) });
    }
  });

  it('attaches a correct recording where the body itself ended rotated', () => {
    for (const v of [1, 2, 3, 4, 5, 6]) expect(rollWith(v, makeThrow(v, { inBody: true })).throw).toBeDefined();
  });

  it('accepts non-normalized quaternions and rounds to 4 decimals', () => {
    const th = makeThrow(2, { inBody: true });
    th.frames = th.frames.map((x, i) => (i % POSE_SIZE >= 3 ? x * 2 : x + 0.123456));
    const ev = rollWith(2, th);
    expect(ev.throw).toBeDefined();
    for (const x of ev.throw!.frames) expect(Math.abs(x * 1e4 - Math.round(x * 1e4))).toBeLessThan(1e-6);
  });

  it('drops a recording that ends on the wrong face but still rolls', () => {
    const ev = rollWith(3, makeThrow(4));
    expect(ev.value).toBe(3);
    expect(ev.throw).toBeUndefined();
  });

  it.each<[string, (t: DiceThrow) => unknown]>([
    ['wrong fps', (t) => ({ ...t, fps: 60 })],
    ['no frames', (t) => ({ ...t, frames: [] })],
    ['length not a multiple of POSE_SIZE', (t) => ({ ...t, frames: [...t.frames, 0] })],
    ['too long', (t) => ({ ...t, frames: makeThrow(5, { frameCount: THROW_FPS * THROW_MAX_SECONDS + 1 }).frames })],
    ['null in frames', (t) => ({ ...t, frames: t.frames.map((x, i) => (i === 2 ? null : x)) })],
    ['string in frames', (t) => ({ ...t, frames: t.frames.map((x, i) => (i === 2 ? '1' : x)) })],
    ['x out of box', (t) => ({ ...t, frames: t.frames.map((x, i) => (i === 0 ? 17.5 : x)) })],
    ['z out of box', (t) => ({ ...t, frames: t.frames.map((x, i) => (i === 9 ? -13.5 : x)) })],
    ['y below box', (t) => ({ ...t, frames: t.frames.map((x, i) => (i === 8 ? -1.5 : x)) })],
    ['y above box', (t) => ({ ...t, frames: t.frames.map((x, i) => (i === 8 ? 12.5 : x)) })],
    ['faceOffset too short', (t) => ({ ...t, faceOffset: [0, 0, 0] })],
    ['faceOffset not numbers', (t) => ({ ...t, faceOffset: ['a', 0, 0, 1] })],
    ['zero quaternion', (t) => ({ ...t, faceOffset: [0, 0, 0, 0] })],
    ['frames not an array', (t) => ({ ...t, frames: 'abc' })],
    ['throw is a string', () => 'garbage'],
    ['throw is null', () => null],
    ['throw is an array', () => [1, 2, 3]],
  ])('drops a recording with %s but still rolls', (_name, mutate) => {
    const ev = rollWith(5, mutate(makeThrow(5)));
    expect(ev.value).toBe(5);
    expect(ev.throw).toBeUndefined();
  });

  it('accepts a recording at exactly the maximum length', () => {
    const ev = rollWith(6, makeThrow(6, { frameCount: THROW_FPS * THROW_MAX_SECONDS }));
    expect(ev.throw).toBeDefined();
  });

  it('a roll without throw has none on the event', () => {
    fresh();
    env.twoPlayerGame();
    env.send('h', { t: 'roll' });
    expect(rolledEvent('g').throw).toBeUndefined();
  });
});

describe('dicePose relay', () => {
  const pose = [0.5, 2, -0.5, 0, 0, 0, 1];

  it('relays the roller pose to the others only, without a state change', () => {
    fresh();
    const code = env.lobby(['g']);
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    env.clearSent();
    const version = env.state(code).version;
    const changes = env.changes.length;
    env.send('h', { t: 'dicePose', p: pose });
    expect(env.to('g')).toEqual([{ t: 'dicePose', color: 'red', p: pose }]);
    expect(env.to('h')).toEqual([]);
    expect(env.sent).toHaveLength(1); // the bot has no connection
    expect(env.state(code).version).toBe(version);
    expect(env.changes.length).toBe(changes);
  });

  it('rate limits per connection to one pose per 50 ms', () => {
    fresh();
    env.twoPlayerGame();
    env.clearSent();
    env.send('h', { t: 'dicePose', p: pose });
    env.advance(DICE_POSE_MIN_INTERVAL_MS - 1);
    env.send('h', { t: 'dicePose', p: pose });
    expect(env.to('g')).toHaveLength(1);
    env.advance(1);
    env.send('h', { t: 'dicePose', p: pose });
    expect(env.to('g')).toHaveLength(2);
  });

  it('a dropped (too fast) pose does not push the window further', () => {
    fresh();
    env.twoPlayerGame();
    env.clearSent();
    env.send('h', { t: 'dicePose', p: pose });
    env.advance(30);
    env.send('h', { t: 'dicePose', p: pose }); // dropped
    env.advance(30); // 60 ms since the last accepted one
    env.send('h', { t: 'dicePose', p: pose });
    expect(env.to('g')).toHaveLength(2);
  });

  it('is ignored from a player whose roll is not due', () => {
    fresh();
    env.twoPlayerGame();
    env.clearSent();
    env.send('g', { t: 'dicePose', p: pose }); // blue, not on turn
    expect(env.sent).toEqual([]);
  });

  it('is ignored in the lobby, after the die was rolled, and from non-members', () => {
    fresh();
    env.lobby(['g']);
    env.send('h', { t: 'dicePose', p: pose });
    expect(env.to('g').filter((m) => m.t === 'dicePose')).toEqual([]);
    env.send('h', { t: 'start' });
    env.dice = [6];
    env.send('h', { t: 'roll' });
    env.clearSent();
    env.advance(1000);
    env.send('h', { t: 'dicePose', p: pose });
    expect(env.sent).toEqual([]);
    env.send('nobody', { t: 'dicePose', p: pose });
    expect(env.lastError('nobody')?.code).toBe('ROOM_NOT_FOUND');
  });

  it.each<[string, unknown]>([
    ['too short', [0, 1, 0, 0, 0, 0]],
    ['too long', [0, 1, 0, 0, 0, 0, 1, 1]],
    ['null', [0, null, 0, 0, 0, 0, 1]],
    ['strings', ['0', '1', '0', 0, 0, 0, 1]],
    ['x out of box', [17.5, 1, 0, 0, 0, 0, 1]],
    ['z out of box', [0, 1, -13.5, 0, 0, 0, 1]],
    ['y above box', [0, 12.5, 0, 0, 0, 0, 1]],
    ['y below box', [0, -1.5, 0, 0, 0, 0, 1]],
    ['not an array', 'pose'],
  ])('rejects a malformed pose (%s)', (_n, p) => {
    fresh();
    env.twoPlayerGame();
    env.clearSent();
    env.send('h', { t: 'dicePose', p: p as number[] });
    expect(env.to('g')).toEqual([]);
    // an invalid pose does not use up the rate limit window
    env.send('h', { t: 'dicePose', p: pose });
    expect(env.to('g')).toHaveLength(1);
  });
});
