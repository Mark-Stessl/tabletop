import { afterEach, describe, expect, it } from 'vitest';
import { SG_COLORS, SG_TOKENS, type ClientMessage, type ServerMessage, type SgSeat } from '../protocol';
import { createRng, type Action, type ActionDraft, type State } from '../stadtgold';
import { edit } from '../stadtgold/testutil';
import { DELAYS, RoomManager, type RoomDeps, type RoomSnapshot } from './rooms';

// ---------- fake environment ----------

interface Timer {
  id: number;
  at: number;
  fn: () => void;
}

type SgMsg = Extract<ServerMessage, { t: 'sgState' }>;

class Env {
  now = 1_000_000;
  private timers: Timer[] = [];
  private nextTimer = 1;
  private ids = 0;
  private idx = 0;
  sent: { connId: string; msg: ServerMessage }[] = [];
  changes: string[] = [];
  /** last welcome per connection (survives clearSent) */
  welcomes = new Map<string, Extract<ServerMessage, { t: 'welcome' }>>();
  mgr: RoomManager;

  constructor() {
    this.mgr = this.makeManager();
  }

  makeManager(): RoomManager {
    const deps: Partial<RoomDeps> = {
      randomId: (bytes) => `${bytes === 8 ? 'p' : 's'}${++this.ids}`,
      randomIndex: (n) => this.idx++ % n,
      now: () => this.now,
      sgRng: () => createRng(7),
      setTimeout: (fn, ms) => {
        const t = { id: this.nextTimer++, at: this.now + ms, fn };
        this.timers.push(t);
        return t.id;
      },
      clearTimeout: (h) => {
        this.timers = this.timers.filter((t) => t.id !== h);
      },
    };
    const mgr = new RoomManager((connId, msg) => {
      this.sent.push({ connId, msg });
      if (msg.t === 'welcome') this.welcomes.set(connId, msg);
    }, deps);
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

  sg(connId: string): SgMsg {
    const all = this.to(connId).filter((m): m is SgMsg => m.t === 'sgState');
    const s = all[all.length - 1];
    if (!s) throw new Error(`no sgState for ${connId}`);
    return s;
  }

  welcome(connId: string): { playerId: string; secret: string; code: string; color: string } {
    const w = this.welcomes.get(connId);
    if (!w) throw new Error(`no welcome for ${connId}`);
    return { playerId: w.playerId, secret: w.secret, code: w.room.code, color: w.color as string };
  }

  clearSent(): void {
    this.sent = [];
  }

  /** host 'h' creates a Stadtgold room, guests join; everybody picks a token. Returns the code. */
  lobby(guests: string[] = ['g1']): string {
    this.send('h', { t: 'create', name: 'Host', game: 'stadtgold' });
    const code = this.welcome('h').code;
    guests.forEach((g, i) => this.send(g, { t: 'join', code, name: `Guest${i + 1}` }));
    [ 'h', ...guests ].forEach((c, i) => this.send(c, { t: 'sgPickToken', token: SG_TOKENS[i] }));
    return code;
  }

  /** started game; the connIds in play order (h first) */
  game(guests: string[] = ['g1'], settings?: Extract<ClientMessage, { t: 'sgSettings' }>['settings']): string {
    const code = this.lobby(guests);
    if (settings) this.send('h', { t: 'sgSettings', settings });
    this.send('h', { t: 'start' });
    return code;
  }

  match(code: string): State {
    const g = this.mgr.getRoom(code)?.sg?.game;
    if (!g) throw new Error('no game');
    return g;
  }

  /** send an action of `connId` with the current seq */
  act(connId: string, code: string, draft: ActionDraft): void {
    this.send(connId, { t: 'sgAction', action: { ...draft, seq: this.match(code).seq } as Action });
  }

  id(connId: string): string {
    return this.welcome(connId).playerId;
  }
}

let env: Env;
const fresh = () => (env = new Env());
afterEach(() => env?.mgr.dispose());

/** Replaces the match in a running room by exporting, editing and importing it into a fresh manager. */
function withState(code: string, fn: (s: State) => void): void {
  const snap = JSON.parse(JSON.stringify(env.mgr.exportRoom(code))) as RoomSnapshot;
  snap.sg!.game = edit(snap.sg!.game!, fn);
  env.mgr.importRoom(snap);
}

// ---------- tests ----------

describe('Stadtgold: create / join', () => {
  it('creates a Stadtgold room with the host in the first colour and no token', () => {
    fresh();
    env.send('h', { t: 'create', name: 'Anna', game: 'stadtgold' });
    const w = env.welcome('h');
    expect(w.color).toBe(SG_COLORS[0]);
    const m = env.sg('h');
    expect(m.room).toEqual({ code: w.code, hostId: w.playerId, game: 'stadtgold' });
    expect(m.game).toBeNull();
    expect(m.events).toEqual([]);
    expect(m.seats).toEqual([{ id: w.playerId, name: 'Anna', color: SG_COLORS[0], token: null, connected: true }]);
    expect(m.settings.house.startingMoney).toBe(1500);
  });

  it('rejects an unknown game and still creates Mensch rooms by default', () => {
    fresh();
    env.send('a', { t: 'create', name: 'A', game: 'chess' as never });
    expect(env.lastError('a')?.code).toBe('BAD_REQUEST');
    env.send('b', { t: 'create', name: 'B' });
    expect(env.mgr.getRoom(env.welcome('b').code)?.info.game).toBe('mensch');
  });

  it('seats up to 8 players with colours by seat, the 9th gets ROOM_FULL', () => {
    fresh();
    const guests = Array.from({ length: 7 }, (_, i) => `g${i + 1}`);
    const code = env.lobby(guests);
    expect(['h', ...guests].map((c) => env.welcome(c).color)).toEqual([...SG_COLORS]);
    expect(env.sg('h').seats).toHaveLength(8);
    env.send('x', { t: 'join', code, name: 'Late' });
    expect(env.lastError('x')?.code).toBe('ROOM_FULL');
    expect(env.sg('h').seats).toHaveLength(8);
  });

  it('a leaver frees the seat and its colour in the lobby', () => {
    fresh();
    const code = env.lobby(['g1', 'g2']);
    env.send('g1', { t: 'leave' });
    expect(env.sg('h').seats.map((s) => s.color)).toEqual([SG_COLORS[0], SG_COLORS[2]]);
    env.send('n', { t: 'join', code, name: 'New' });
    expect(env.welcome('n').color).toBe(SG_COLORS[1]);
    expect(env.sg('h').seats.map((s) => s.color)).toEqual([SG_COLORS[0], SG_COLORS[1], SG_COLORS[2]]);
  });

  it('host leaving the lobby hands the host role on', () => {
    fresh();
    env.lobby(['g1']);
    env.send('h', { t: 'leave' });
    expect(env.sg('g1').room.hostId).toBe(env.id('g1'));
  });

  it('has no bots', () => {
    fresh();
    env.lobby(['g1']);
    env.send('h', { t: 'addBot' });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    expect(env.sg('h').seats).toHaveLength(2);
  });

  it('Mensch-only messages are rejected in Stadtgold rooms and vice versa', () => {
    fresh();
    const code = env.lobby(['g1']);
    env.send('h', { t: 'roll' });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.send('m', { t: 'create', name: 'M' });
    env.send('m', { t: 'sgPickToken', token: 'robot' });
    expect(env.lastError('m')?.code).toBe('BAD_REQUEST');
    expect(code).toBeTruthy();
  });

  it('the host can kick a player in the lobby; guests cannot', () => {
    fresh();
    env.lobby(['g1', 'g2']);
    env.send('g1', { t: 'removePlayer', playerId: env.id('g2') });
    expect(env.lastError('g1')?.code).toBe('NOT_HOST');
    env.send('h', { t: 'removePlayer', playerId: env.id('g2') });
    expect(env.sg('h').seats).toHaveLength(2);
    expect(env.lastError('g2')?.code).toBe('ROOM_NOT_FOUND');
  });

  it('deletes an empty room after the delay', () => {
    fresh();
    env.lobby(['g1']);
    env.mgr.handleDisconnect('h');
    env.mgr.handleDisconnect('g1');
    expect(env.mgr.roomCount).toBe(1);
    env.advance(DELAYS.emptyRoom);
    expect(env.mgr.roomCount).toBe(0);
  });
});

describe('Stadtgold: tokens and settings', () => {
  it('tokens are unique per room', () => {
    fresh();
    env.lobby(['g1']);
    env.send('g1', { t: 'sgPickToken', token: SG_TOKENS[0] });
    expect(env.lastError('g1')?.code).toBe('TOKEN_TAKEN');
    expect(env.sg('h').seats[1].token).toBe(SG_TOKENS[1]);
    // switching to a free token releases the old one; re-picking your own is fine
    env.send('h', { t: 'sgPickToken', token: 'duck' });
    env.send('g1', { t: 'sgPickToken', token: SG_TOKENS[0] });
    expect(env.sg('h').seats.map((s) => s.token)).toEqual(['duck', SG_TOKENS[0]]);
  });

  it('rejects unknown tokens', () => {
    fresh();
    env.lobby(['g1']);
    env.send('h', { t: 'sgPickToken', token: 'dragon' as never });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
  });

  it('settings are host-only and broadcast', () => {
    fresh();
    env.lobby(['g1']);
    env.send('g1', { t: 'sgSettings', settings: { house: { startingMoney: 2000 } } });
    expect(env.lastError('g1')?.code).toBe('NOT_HOST');
    env.send('h', { t: 'sgSettings', settings: { house: { startingMoney: 2000, freeParkingJackpot: true }, animationSpeed: 'fast' } });
    for (const c of ['h', 'g1']) {
      const s = env.sg(c).settings;
      expect(s.house.startingMoney).toBe(2000);
      expect(s.house.freeParkingJackpot).toBe(true);
      expect(s.animationSpeed).toBe('fast');
    }
  });

  it('merges partial settings over the current ones', () => {
    fresh();
    env.lobby(['g1']);
    env.send('h', { t: 'sgSettings', settings: { house: { startingMoney: 2000 } } });
    env.send('h', { t: 'sgSettings', settings: { house: { startingProperties: 2 } } });
    const s = env.sg('h').settings;
    expect(s.house.startingMoney).toBe(2000);
    expect(s.house.startingProperties).toBe(2);
  });

  it('clamps numbers to their ranges', () => {
    fresh();
    env.lobby(['g1']);
    const set = (house: Record<string, number>) => {
      env.send('h', { t: 'sgSettings', settings: { house } });
      return env.sg('h').settings.house;
    };
    expect(set({ startingMoney: 100 }).startingMoney).toBe(500);
    expect(set({ startingMoney: 99_999 }).startingMoney).toBe(5000);
    expect(set({ startingMoney: 1523 }).startingMoney).toBe(1500);
    expect(set({ startingMoney: 1530 }).startingMoney).toBe(1550);
    expect(set({ startingProperties: 99 }).startingProperties).toBe(6);
    expect(set({ startingProperties: -3 }).startingProperties).toBe(0);
    expect(set({ timeLimitMinutes: 9999 }).timeLimitMinutes).toBe(240);
    expect(set({ timeLimitMinutes: -1 }).timeLimitMinutes).toBe(0);
    expect(set({ turnTimerSeconds: 5 }).turnTimerSeconds).toBe(15);
    expect(set({ turnTimerSeconds: 9999 }).turnTimerSeconds).toBe(300);
    expect(set({ turnTimerSeconds: 0 }).turnTimerSeconds).toBe(0);
    expect(set({ turnTimerSeconds: 90 }).turnTimerSeconds).toBe(90);
  });

  it('rejects malformed settings and ignores official rules', () => {
    fresh();
    env.lobby(['g1']);
    const bad = (settings: unknown) => {
      env.send('h', { t: 'sgSettings', settings: settings as never });
      return env.lastError('h')?.code;
    };
    expect(bad({ house: { startingMoney: 'lots' } })).toBe('BAD_REQUEST');
    expect(bad({ house: { freeParkingJackpot: 1 } })).toBe('BAD_REQUEST');
    expect(bad({ animationSpeed: 'warp' })).toBe('BAD_REQUEST');
    expect(bad('x')).toBe('BAD_REQUEST');
    env.send('h', { t: 'sgSettings', settings: { official: { goSalary: 100000 } } });
    expect(env.sg('h').settings.official.goSalary).toBe(200);
  });
});

describe('Stadtgold: start', () => {
  it('needs two seated players', () => {
    fresh();
    env.send('h', { t: 'create', name: 'Solo', game: 'stadtgold' });
    env.send('h', { t: 'sgPickToken', token: 'robot' });
    env.send('h', { t: 'start' });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    expect(env.sg('h').game).toBeNull();
  });

  it('needs every player to have a token', () => {
    fresh();
    const code = env.lobby(['g1']);
    env.send('n', { t: 'join', code, name: 'NoToken' });
    env.send('h', { t: 'start' });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    expect(env.match.bind(env, code)).toThrow();
  });

  it('is host-only', () => {
    fresh();
    env.lobby(['g1']);
    env.send('g1', { t: 'start' });
    expect(env.lastError('g1')?.code).toBe('NOT_HOST');
  });

  it('creates the game from the seats and settings and broadcasts it', () => {
    fresh();
    env.lobby(['g1', 'g2']);
    env.send('h', { t: 'sgSettings', settings: { house: { startingMoney: 2500, startingProperties: 1 } } });
    env.clearSent();
    env.send('h', { t: 'start' });
    for (const c of ['h', 'g1', 'g2']) {
      const m = env.sg(c);
      expect(m.game).not.toBeNull();
      expect(m.game!.players.map((p) => [p.id, p.color, p.token, p.cash])).toEqual(
        ['h', 'g1', 'g2'].map((x, i) => [env.id(x), SG_COLORS[i], SG_TOKENS[i], 2500]),
      );
      expect(m.game!.current).toBe(env.id('h'));
      expect(m.game!.startedAt).toBe(env.now);
      expect(m.game!.owners.filter(Boolean)).toHaveLength(3);
      expect(m.settings.house.startingMoney).toBe(2500);
    }
    // the host's rng is seeded in the test: the same seed gives the same shuffle
    expect(env.match(env.welcome('h').code).decks.chance.draw.length).toBeGreaterThan(0);
  });

  it('refuses joins, token changes, settings and a second start once the game runs', () => {
    fresh();
    const code = env.game(['g1']);
    env.send('n', { t: 'join', code, name: 'Late' });
    expect(env.lastError('n')?.code).toBe('ALREADY_STARTED');
    env.send('g1', { t: 'sgPickToken', token: 'duck' });
    expect(env.lastError('g1')?.code).toBe('ALREADY_STARTED');
    env.send('h', { t: 'sgSettings', settings: { house: { startingMoney: 600 } } });
    expect(env.lastError('h')?.code).toBe('ALREADY_STARTED');
    env.send('h', { t: 'start' });
    expect(env.lastError('h')?.code).toBe('ALREADY_STARTED');
    env.send('h', { t: 'removePlayer', playerId: env.id('g1') });
    expect(env.lastError('h')?.code).toBe('ALREADY_STARTED');
  });
});

describe('Stadtgold: actions', () => {
  it('routes a legal action to the engine and broadcasts the result with its events to everybody', () => {
    fresh();
    const code = env.game(['g1']);
    env.clearSent();
    env.act('h', code, { type: 'roll' });
    for (const c of ['h', 'g1']) {
      const m = env.sg(c);
      expect(m.game!.seq).toBe(1);
      expect(m.events.some((e) => e.type === 'diceRolled')).toBe(true);
      expect(m.seats).toHaveLength(2);
      expect(m.room.game).toBe('stadtgold');
    }
    expect(env.to('g1').filter((m) => m.t === 'sgState')).toHaveLength(1);
    expect(env.to('h').some((m) => m.t === 'sgError')).toBe(false);
  });

  it('sends sgError only to the sender, with the action seq, and changes nothing', () => {
    fresh();
    const code = env.game(['g1']);
    env.clearSent();
    env.send('g1', { t: 'sgAction', action: { type: 'roll', seq: 0 } }); // not their turn
    expect(env.sent).toHaveLength(1);
    const e = env.to('g1')[0];
    expect(e).toMatchObject({ t: 'sgError', code: 'notYourTurn', seq: 0 });
    expect(env.match(code).seq).toBe(0);
    expect(env.to('h')).toEqual([]);
  });

  it('rejects stale actions (idempotency)', () => {
    fresh();
    const code = env.game(['g1']);
    env.send('h', { t: 'sgAction', action: { type: 'roll', seq: 0 } });
    const after = env.match(code);
    env.clearSent();
    env.send('h', { t: 'sgAction', action: { type: 'roll', seq: 0 } });
    expect(env.to('h')[0]).toMatchObject({ t: 'sgError', code: 'stale', seq: 0 });
    expect(env.match(code)).toEqual(after);
  });

  it('rejects malformed actions with a BAD_REQUEST error and actions without a game', () => {
    fresh();
    const code = env.lobby(['g1']);
    env.send('h', { t: 'sgAction', action: { type: 'roll', seq: 0 } });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.send('h', { t: 'start' });
    for (const action of [null, 5, { seq: 1 }, { type: 'roll' }, { type: 'roll', seq: 1.5 }, { type: 7, seq: 0 }]) {
      env.send('h', { t: 'sgAction', action: action as never });
      expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    }
    expect(env.match(code).seq).toBe(0);
  });

  it('takes the player from the connection, not from the message', () => {
    fresh();
    const code = env.game(['g1']);
    env.send('g1', { t: 'sgAction', action: { type: 'roll', seq: 0, player: env.id('h') } as never });
    expect(env.to('g1').at(-1)).toMatchObject({ t: 'sgError', code: 'notYourTurn' });
    expect(env.match(code).seq).toBe(0);
  });

  it('refuses eliminated players', () => {
    fresh();
    const code = env.game(['g1', 'g2']);
    withState(code, (s) => {
      s.players[2].eliminated = true;
    });
    env.send('g2', { t: 'rejoin', code, playerId: env.id('g2'), secret: env.welcome('g2').secret });
    env.send('g2', { t: 'sgAction', action: { type: 'roll', seq: 0 } });
    expect(env.lastError('g2')?.code).toBe('NOT_YOUR_TURN');
  });

  it('ignores a client-supplied clock for timeUp', () => {
    fresh();
    const code = env.game(['g1'], { house: { timeLimitMinutes: 30 } });
    env.send('h', { t: 'sgAction', action: { type: 'timeUp', now: env.now + 31 * 60_000, seq: 0 } });
    expect(env.to('h').at(-1)).toMatchObject({ t: 'sgError', code: 'notAllowed' });
    expect(env.match(code).phase).not.toBe('gameOver');
  });

  it('a spectator-free room: sgState reaches only connected seats', () => {
    fresh();
    env.game(['g1']);
    env.mgr.handleDisconnect('g1');
    env.clearSent();
    env.act('h', env.welcome('h').code, { type: 'roll' });
    expect(env.to('g1')).toEqual([]);
    expect(env.to('h').filter((m) => m.t === 'sgState')).toHaveLength(1);
  });
});

describe('Stadtgold: turn timer', () => {
  const timed = { house: { turnTimerSeconds: 30 } };

  it('publishes a deadline and plays the timeout action when it expires', () => {
    fresh();
    const code = env.game(['g1'], timed);
    expect(env.match(code).turnDeadline).toBe(env.now + 30_000);
    env.advance(29_999);
    expect(env.match(code).seq).toBe(0);
    env.advance(1);
    const m = env.match(code);
    expect(m.seq).toBeGreaterThan(0); // the default action (a roll) was played
    expect(env.sg('g1').events.some((e) => e.type === 'diceRolled')).toBe(true);
    expect(m.turnDeadline).toBe(env.now + 30_000);
  });

  it('is restarted by every accepted action', () => {
    fresh();
    const code = env.game(['g1'], timed);
    env.advance(20_000);
    env.act('h', code, { type: 'roll' });
    const seq = env.match(code).seq;
    env.advance(29_000);
    expect(env.match(code).seq).toBe(seq);
    env.advance(1_000);
    expect(env.match(code).seq).toBeGreaterThan(seq);
  });

  it('is off without a setting', () => {
    fresh();
    const code = env.game(['g1']);
    expect(env.match(code).turnDeadline).toBeNull();
    env.advance(10 * 60_000);
    expect(env.match(code).seq).toBe(0);
  });

  it('lets every waiting player pass when an auction times out', () => {
    fresh();
    const code = env.game(['g1', 'g2'], timed);
    withState(code, (s) => {
      s.phase = 'auction';
      s.pendingBuy = null;
      s.auction = { space: 1, currentBid: 10, highBidder: s.players[1].id, passed: [], participants: s.players.map((p) => p.id) };
    });
    ['h', 'g1', 'g2'].forEach((c) => env.send(c, { t: 'rejoin', code, playerId: env.id(c), secret: env.welcome(c).secret }));
    env.advance(30_000);
    const m = env.match(code);
    expect(m.phase).not.toBe('auction');
    expect(m.owners[1]).toBe(m.players[1].id);
    expect(env.sg('h').events.some((e) => e.type === 'auctionWon')).toBe(true);
  });

  it('stops when the game is over', () => {
    fresh();
    const code = env.game(['g1'], timed);
    withState(code, (s) => {
      s.players[1].cash = 0;
      s.phase = 'raiseFunds';
      s.debt = { debtor: s.players[1].id, amount: 100, payees: [{ to: 'bank', amount: 100 }], reason: 'tax', after: null };
      s.current = s.players[1].id;
    });
    ['h', 'g1'].forEach((c) => env.send(c, { t: 'rejoin', code, playerId: env.id(c), secret: env.welcome(c).secret }));
    env.advance(30_000); // g1 cannot pay: bankruptcy, h wins
    expect(env.match(code).phase).toBe('gameOver');
    expect(env.match(code).turnDeadline).toBeNull();
    env.advance(10 * 60_000);
    expect(env.sg('h').game!.phase).toBe('gameOver');
  });
});

describe('Stadtgold: time limit', () => {
  it('ends the game at startedAt + limit with the richest winning', () => {
    fresh();
    const code = env.game(['g1'], { house: { timeLimitMinutes: 20 } });
    env.advance(20 * 60_000 - 1);
    expect(env.match(code).phase).not.toBe('gameOver');
    env.advance(1);
    const m = env.match(code);
    expect(m.phase).toBe('gameOver');
    expect(env.sg('h').events.find((e) => e.type === 'gameOver')).toMatchObject({ reason: 'timeLimit' });
  });
});

describe('Stadtgold: disconnected players', () => {
  it('auto-plays the current player after 60 s and never stalls', () => {
    fresh();
    const code = env.game(['g1']);
    env.mgr.handleDisconnect('h'); // h is the current player, g1 still watches
    expect(env.sg('g1').seats[0].connected).toBe(false);
    env.advance(DELAYS.sgDisconnected - 1);
    expect(env.match(code).seq).toBe(0);
    env.advance(1);
    expect(env.match(code).seq).toBeGreaterThan(0);
    expect(env.sg('g1').events.some((e) => e.type === 'diceRolled')).toBe(true);
  });

  it('does nothing while the current player is connected, even if others are away', () => {
    fresh();
    const code = env.game(['g1']);
    env.mgr.handleDisconnect('g1');
    env.advance(5 * 60_000);
    expect(env.match(code).seq).toBe(0);
  });

  it('a returning player cancels the auto action', () => {
    fresh();
    const code = env.game(['g1']);
    env.mgr.handleDisconnect('h');
    env.advance(50_000);
    env.send('h2', { t: 'rejoin', code, playerId: env.id('h'), secret: env.welcome('h').secret });
    env.advance(60_000);
    expect(env.match(code).seq).toBe(0);
    expect(env.sg('g1').seats[0].connected).toBe(true);
  });

  it('auto-passes a disconnected bidder in an auction', () => {
    fresh();
    const code = env.game(['g1', 'g2']);
    withState(code, (s) => {
      s.phase = 'auction';
      s.pendingBuy = null;
      s.auction = { space: 1, currentBid: 0, highBidder: null, passed: [], participants: s.players.map((p) => p.id) };
    });
    ['h', 'g1'].forEach((c) => env.send(c, { t: 'rejoin', code, playerId: env.id(c), secret: env.welcome(c).secret }));
    // g2 never came back: it passes after 60 s, the others keep their right to bid
    env.advance(DELAYS.sgDisconnected);
    expect(env.match(code).auction?.passed).toEqual([env.id('g2')]);
    expect(env.sg('h').events).toContainEqual({ type: 'auctionPassed', player: env.id('g2'), auto: false });
    env.advance(10 * 60_000);
    expect(env.match(code).auction?.passed).toEqual([env.id('g2')]);
  });

  it('declares bankruptcy for a disconnected debtor who cannot pay (raiseFunds)', () => {
    fresh();
    const code = env.game(['g1']);
    withState(code, (s) => {
      s.players[0].cash = 0;
      s.phase = 'raiseFunds';
      s.debt = { debtor: s.players[0].id, amount: 100, payees: [{ to: 'bank', amount: 100 }], reason: 'tax', after: null };
    });
    env.send('g1', { t: 'rejoin', code, playerId: env.id('g1'), secret: env.welcome('g1').secret });
    env.advance(DELAYS.sgDisconnected);
    expect(env.match(code).phase).toBe('gameOver');
    expect(env.match(code).winner).toBe(env.id('g1'));
  });

  it('leaves pending trades with disconnected players alone', () => {
    fresh();
    const code = env.game(['g1']);
    withState(code, (s) => {
      s.phase = 'awaitEndTurn';
      s.trades = [
        { id: 1, from: s.players[0].id, to: s.players[1].id, give: { cash: 10, spaces: [], jailCards: 0 }, get: { cash: 0, spaces: [], jailCards: 0 } },
      ];
      s.nextTradeId = 2;
    });
    env.send('h', { t: 'rejoin', code, playerId: env.id('h'), secret: env.welcome('h').secret });
    env.advance(30 * 60_000); // g1 (trade target) is away, the current player h is here
    expect(env.match(code).trades).toHaveLength(1);
    expect(env.match(code).phase).toBe('awaitEndTurn');
  });
});

describe('Stadtgold: leave and rejoin', () => {
  it('leaving during the game keeps the seat, and rejoin restores it', () => {
    fresh();
    const code = env.game(['g1']);
    const secret = env.welcome('g1').secret;
    env.send('g1', { t: 'leave' });
    const seats = env.sg('h').seats;
    expect(seats).toHaveLength(2);
    expect(seats[1].connected).toBe(false);
    env.clearSent();
    env.send('g1b', { t: 'rejoin', code, playerId: env.id('g1'), secret });
    expect(env.to('g1b')[0]).toMatchObject({ t: 'welcome', playerId: env.id('g1'), color: SG_COLORS[1], secret });
    const m = env.sg('g1b');
    expect(m.game).not.toBeNull();
    expect(m.seats[1]).toMatchObject({ connected: true, token: SG_TOKENS[1] });
    expect(env.sg('h').seats[1].connected).toBe(true);
  });

  it('rejoin works in the lobby too and with a wrong secret fails', () => {
    fresh();
    const code = env.lobby(['g1']);
    env.mgr.handleDisconnect('g1');
    expect(env.sg('h').seats[1].connected).toBe(false);
    env.send('g1b', { t: 'rejoin', code, playerId: env.id('g1'), secret: 'wrong' });
    expect(env.lastError('g1b')?.code).toBe('BAD_REQUEST');
    env.send('g1b', { t: 'rejoin', code, playerId: env.id('g1'), secret: env.welcome('g1').secret });
    expect(env.sg('h').seats[1]).toMatchObject({ connected: true, token: SG_TOKENS[1] });
  });

  it('a disconnected host passes the role on in the lobby, but not mid-game', () => {
    fresh();
    const code = env.lobby(['g1']);
    env.mgr.handleDisconnect('h');
    expect(env.sg('g1').room.hostId).toBe(env.id('g1'));
    fresh();
    env.game(['g1']);
    env.mgr.handleDisconnect('h');
    expect(env.sg('g1').room.hostId).toBe(env.id('h'));
    expect(code).toBeTruthy();
  });
});

describe('Stadtgold: snapshots', () => {
  const reload = (snap: RoomSnapshot) => JSON.parse(JSON.stringify(snap)) as RoomSnapshot;

  it('exports plain JSON including seats, tokens, settings, game and secrets', () => {
    fresh();
    const code = env.game(['g1'], { house: { startingMoney: 2000 } });
    env.act('h', code, { type: 'roll' });
    const snap = env.mgr.exportRoom(code)!;
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
    expect(snap.game).toBe('stadtgold');
    expect(snap.code).toBe(code);
    expect(snap.hostId).toBe(env.id('h'));
    expect(snap.secrets).toEqual({ [env.id('h')]: env.welcome('h').secret, [env.id('g1')]: env.welcome('g1').secret });
    expect(snap.sg!.seats.map((s: SgSeat) => s.token)).toEqual([SG_TOKENS[0], SG_TOKENS[1]]);
    expect(snap.sg!.settings.house.startingMoney).toBe(2000);
    expect(snap.sg!.game).toEqual(env.match(code));
  });

  it('round-trips a lobby and a running game; everybody is disconnected until rejoin', () => {
    fresh();
    const code = env.game(['g1']);
    env.act('h', code, { type: 'roll' });
    const before = env.match(code);
    const snap = reload(env.mgr.exportRoom(code)!);
    const env2 = new Env();
    env2.mgr.importRoom(snap);
    const room = env2.mgr.getRoom(code)!;
    expect(room.info).toEqual({ code, hostId: env.id('h'), game: 'stadtgold' });
    expect(room.sg!.game).toEqual(before);
    expect(room.sg!.seats.every((s) => !s.connected)).toBe(true);
    env2.send('g1', { t: 'rejoin', code, playerId: env.id('g1'), secret: env.welcome('g1').secret });
    expect(env2.sg('g1').seats.map((s) => s.connected)).toEqual([false, true]);
    // the game goes on after the import
    env2.send('h', { t: 'rejoin', code, playerId: env.id('h'), secret: env.welcome('h').secret });
    env2.send('h', { t: 'sgAction', action: { type: 'endTurn', seq: before.seq } });
    expect(env2.sg('h').game!.seq).toBeGreaterThanOrEqual(before.seq);
    env2.mgr.dispose();
  });

  it('round-trips a lobby with tokens', () => {
    fresh();
    const code = env.lobby(['g1']);
    const snap = reload(env.mgr.exportRoom(code)!);
    const env2 = new Env();
    env2.mgr.importRoom(snap);
    env2.send('g1', { t: 'rejoin', code, playerId: env.id('g1'), secret: env.welcome('g1').secret });
    expect(env2.sg('g1').game).toBeNull();
    expect(env2.sg('g1').seats.map((s) => s.token)).toEqual([SG_TOKENS[0], SG_TOKENS[1]]);
    env2.send('g1', { t: 'sgPickToken', token: SG_TOKENS[0] });
    expect(env2.lastError('g1')?.code).toBe('TOKEN_TAKEN');
    env2.mgr.dispose();
  });

  it.each(['auction', 'raiseFunds'] as const)('survives a round-trip in the middle of %s', (phase) => {
    fresh();
    const code = env.game(['g1', 'g2']);
    withState(code, (s) => {
      if (phase === 'auction') {
        s.phase = 'auction';
        s.pendingBuy = null;
        s.auction = { space: 3, currentBid: 40, highBidder: s.players[1].id, passed: [s.players[2].id], participants: s.players.map((p) => p.id) };
      } else {
        s.phase = 'raiseFunds';
        s.players[0].cash = 10;
        s.owners[1] = s.players[0].id;
        s.debt = { debtor: s.players[0].id, amount: 150, payees: [{ to: s.players[1].id, amount: 150 }], reason: 'rent', after: null };
      }
    });
    const mid = env.match(code);
    const env2 = new Env();
    env2.mgr.importRoom(reload(env.mgr.exportRoom(code)!));
    expect(env2.mgr.getRoom(code)!.sg!.game).toEqual(mid);
    const rejoin = (e: Env, c: string) => e.send(c, { t: 'rejoin', code, playerId: env.id(c), secret: env.welcome(c).secret });
    ['h', 'g1', 'g2'].forEach((c) => rejoin(env2, c));
    if (phase === 'auction') {
      env2.send('h', { t: 'sgAction', action: { type: 'bid', amount: 50, seq: mid.seq } });
      expect(env2.sg('h').game!.auction).toMatchObject({ currentBid: 50, highBidder: env.id('h') });
    } else {
      env2.send('h', { t: 'sgAction', action: { type: 'mortgage', space: 1, seq: mid.seq } });
      expect(env2.sg('h').game!.mortgaged[1]).toBe(true);
    }
    env2.mgr.dispose();
  });

  it('timers resume only once someone reconnects, with a fresh turn deadline', () => {
    fresh();
    const code = env.game(['g1'], { house: { turnTimerSeconds: 30 } });
    const snap = reload(env.mgr.exportRoom(code)!);
    const env2 = new Env();
    env2.now = env.now + 3_600_000; // reloaded an hour later: the saved deadline is long gone
    env2.mgr.importRoom(snap);
    env2.advance(60_000);
    expect(env2.mgr.getRoom(code)!.sg!.game!.seq).toBe(0); // nobody there: paused
    env2.send('h', { t: 'rejoin', code, playerId: env.id('h'), secret: env.welcome('h').secret });
    expect(env2.sg('h').game!.turnDeadline).toBe(env2.now + 30_000);
    env2.advance(29_999);
    expect(env2.mgr.getRoom(code)!.sg!.game!.seq).toBe(0);
    env2.advance(1);
    expect(env2.mgr.getRoom(code)!.sg!.game!.seq).toBeGreaterThan(0);
    env2.mgr.dispose();
  });

  it('timers pause when everybody disconnects and restart on return', () => {
    fresh();
    const code = env.game(['g1'], { house: { turnTimerSeconds: 30 } });
    env.advance(20_000);
    env.mgr.handleDisconnect('h');
    env.mgr.handleDisconnect('g1');
    expect(env.pendingTimers).toBe(1); // only the room-deletion timer
    env.advance(5 * 60_000);
    expect(env.match(code).seq).toBe(0);
    env.send('h', { t: 'rejoin', code, playerId: env.id('h'), secret: env.welcome('h').secret });
    expect(env.sg('h').game!.turnDeadline).toBe(env.now + 30_000);
  });

  it('fires onChange after every change, with a current snapshot', () => {
    fresh();
    const code = env.lobby(['g1']);
    const n = env.changes.length;
    env.send('h', { t: 'sgSettings', settings: { house: { startingMoney: 700 } } });
    expect(env.changes.length).toBe(n + 1);
    expect(env.mgr.exportRoom(code)!.sg!.settings.house.startingMoney).toBe(700);
    env.send('g1', { t: 'sgSettings', settings: { house: { startingMoney: 900 } } }); // rejected
    expect(env.changes.length).toBe(n + 1);
  });

  it('imports replace an existing room with the same code and leave no timers behind after dispose', () => {
    fresh();
    const code = env.game(['g1'], { house: { turnTimerSeconds: 30, timeLimitMinutes: 10 } });
    env.mgr.importRoom(reload(env.mgr.exportRoom(code)!));
    expect(env.mgr.roomCount).toBe(1);
    env.mgr.dispose();
    expect(env.pendingTimers).toBe(0);
  });
});

describe('Stadtgold: play again', () => {
  function overGame(): string {
    const code = env.game(['g1']);
    withState(code, (s) => {
      s.players[1].cash = 0;
      s.phase = 'raiseFunds';
      s.current = s.players[1].id;
      s.debt = { debtor: s.players[1].id, amount: 100, payees: [{ to: 'bank', amount: 100 }], reason: 'tax', after: null };
    });
    ['h', 'g1'].forEach((c) => env.send(c, { t: 'rejoin', code, playerId: env.id(c), secret: env.welcome(c).secret }));
    env.act('g1', code, { type: 'declareBankruptcy' });
    return code;
  }

  it('after game over the host can change settings and start a new game with the same seats', () => {
    fresh();
    const code = env.lobby(['g1']);
    env.send('h', { t: 'start' });
    withState(code, (s) => {
      s.players[1].cash = 0;
      s.phase = 'raiseFunds';
      s.current = s.players[1].id;
      s.debt = { debtor: s.players[1].id, amount: 100, payees: [{ to: 'bank', amount: 100 }], reason: 'tax', after: null };
    });
    ['h', 'g1'].forEach((c) => env.send(c, { t: 'rejoin', code, playerId: env.id(c), secret: env.welcome(c).secret }));
    env.act('g1', code, { type: 'declareBankruptcy' });
    expect(env.match(code).phase).toBe('gameOver');
    expect(env.sg('h').game!.winner).toBe(env.id('h'));

    // actions are refused, but the lobby actions work again
    env.send('h', { t: 'sgAction', action: { type: 'roll', seq: env.match(code).seq } });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    env.send('g1', { t: 'start' });
    expect(env.lastError('g1')?.code).toBe('NOT_HOST');
    env.send('h', { t: 'sgSettings', settings: { house: { startingMoney: 3000 } } });
    expect(env.sg('h').settings.house.startingMoney).toBe(3000);
    env.send('g1', { t: 'sgPickToken', token: 'fox' });
    env.send('n', { t: 'join', code, name: 'Late' });
    expect(env.lastError('n')?.code).toBe('ALREADY_STARTED');

    env.send('h', { t: 'start' });
    const m = env.sg('g1').game!;
    expect(m.phase).toBe('awaitRoll');
    expect(m.seq).toBe(0);
    expect(m.winner).toBeNull();
    expect(m.players.map((p) => [p.id, p.token, p.cash, p.eliminated])).toEqual([
      [env.id('h'), SG_TOKENS[0], 3000, false],
      [env.id('g1'), 'fox', 3000, false],
    ]);
    env.act('h', code, { type: 'roll' });
    expect(env.match(code).seq).toBe(1);
  });

  it('a host who left after the game handed the role on can be replaced by the new host', () => {
    fresh();
    const code = overGame();
    env.mgr.handleDisconnect('h');
    expect(env.sg('g1').room.hostId).toBe(env.id('g1'));
    env.send('g1', { t: 'start' });
    expect(env.match(code).seq).toBe(0);
    expect(env.match(code).phase).toBe('awaitRoll');
  });
});
