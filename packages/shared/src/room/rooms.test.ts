import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import type { GameEvent, GameState } from '../mensch/types';
import {
  CODE_ALPHABET,
  DELAYS,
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
  dice: number[] = [];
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
        const v = this.dice.shift();
        if (v === undefined) throw new Error('dice queue empty');
        return v;
      },
      randomId: (bytes) => `${bytes === 8 ? 'p' : 's'}${++this.ids}`,
      randomIndex: (n) => this.idx++ % n,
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

  send(connId: string, msg: ClientMessage): void {
    this.mgr.handleMessage(connId, JSON.stringify(msg));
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
    expect(env.dice).toEqual([6]); // die untouched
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

describe('bots', () => {
  it('bots roll after botRoll and move after botMove', () => {
    fresh();
    const code = env.lobby();
    env.send('h', { t: 'addBot' });
    env.send('h', { t: 'start' });
    env.dice = [1, 1, 1, 6, 4];
    for (let i = 0; i < 3; i++) env.send('h', { t: 'roll' });
    expect(env.state(code).turn).toBe(1);
    env.advance(DELAYS.botRoll - 1);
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
    env.advance(DELAYS.botRoll * 3);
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
    env.advance(DELAYS.botRoll);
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

  it('a bot plays the turn after 20s', () => {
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

  it('rejoining before 20s cancels the takeover', () => {
    fresh();
    const { code, g } = disconnectedBluesTurn();
    env.dice = [6];
    env.advance(DELAYS.takeover - 1000);
    env.send('g2', { t: 'rejoin', code, playerId: g.playerId, secret: g.secret });
    env.advance(DELAYS.takeover * 2);
    expect(env.dice).toEqual([6]);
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

  it('round-trip: a disconnected human on turn is taken over 20s after someone is back', () => {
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
    env.advance(DELAYS.botRoll);
    expect(env.changes.length).toBe(n + 1);
  });
});
