import { afterEach, describe, expect, it } from 'vitest';
import { SG_COLORS, SG_TOKENS, type ClientMessage, type ServerMessage, type SgSeat } from '../protocol';
import { createRng, timeoutAction, type Action, type ActionDraft, type State } from '../stadtgold';
import { edit } from '../stadtgold/testutil';
import { DELAYS, RoomManager, type RoomDeps, type RoomSnapshot } from './rooms';
import { SG_DICE_POSE_MIN_INTERVAL_MS, validateThrow2, type DiceThrow2 } from '../dice2';
import { POSE_SIZE, THROW_FPS } from '../mensch/types';
import { botShowMs } from './stadtgold';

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

  it('accepts and validates the jail/GO house-rule booleans (default on)', () => {
    fresh();
    env.lobby(['g1']);
    const h0 = env.sg('h').settings.house;
    expect([h0.noBuildInJail, h0.doubleGoOnLanding, h0.noRentInJail]).toEqual([true, true, true]);
    env.send('h', { t: 'sgSettings', settings: { house: { noBuildInJail: false, doubleGoOnLanding: false, noRentInJail: false } } });
    const h1 = env.sg('h').settings.house;
    expect([h1.noBuildInJail, h1.doubleGoOnLanding, h1.noRentInJail]).toEqual([false, false, false]);
    env.send('h', { t: 'sgSettings', settings: { house: { noRentInJail: 'yes' } } as never });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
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

  it('routes an owner auction: the others bid, the seller is paid, the turn goes on', () => {
    fresh();
    const code = env.game(['g1', 'g2']);
    const cur = env.match(code).current;
    const conn = ['h', 'g1', 'g2'].find((c) => env.id(c) === cur)!;
    withState(code, (s) => {
      s.owners[3] = cur;
      s.phase = 'awaitRoll';
      delete s.startRolls;
      delete s.startContenders;
    });
    ['h', 'g1', 'g2'].forEach((c) => env.send(c, { t: 'rejoin', code, playerId: env.id(c), secret: env.welcome(c).secret }));
    const phase = env.match(code).phase;
    env.act(conn, code, { type: 'auctionProperty', space: 3 });
    let m = env.match(code);
    expect(m.phase).toBe('auction');
    expect(m.auction).toMatchObject({ space: 3, seller: cur });
    expect(env.sg('h').events.find((e) => e.type === 'auctionStarted')).toMatchObject({ seller: cur });
    const [a, b] = ['h', 'g1', 'g2'].filter((c) => c !== conn) as [string, string];
    env.act(a, code, { type: 'bid', amount: 40 });
    env.act(b, code, { type: 'passAuction' });
    m = env.match(code);
    expect(m.owners[3]).toBe(env.id(a));
    expect(m.players.find((p) => p.id === cur)!.cash).toBe(1540);
    expect(m.phase).toBe(phase);
    expect(env.sg('h').events.find((e) => e.type === 'auctionWon')).toMatchObject({ seller: cur, player: env.id(a), price: 40 });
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
      s.settings.house.auctionSeconds = 0; // no bid clock: only the disconnect rule applies here
    });
    ['h', 'g1'].forEach((c) => env.send(c, { t: 'rejoin', code, playerId: env.id(c), secret: env.welcome(c).secret }));
    // g2 never came back: it passes after 60 s, the others keep their right to bid
    env.advance(DELAYS.sgDisconnected);
    expect(env.match(code).auction?.passed).toEqual([env.id('g2')]);
    expect(env.sg('h').events).toContainEqual({ type: 'auctionPassed', player: env.id('g2'), auto: false });
    env.advance(10 * 60_000);
    expect(env.match(code).auction?.passed).toEqual([env.id('g2')]);
  });

  it('auto-passes everyone who did not bid when the auction bid clock runs out', () => {
    fresh();
    const code = env.game(['g1']);
    withState(code, (s) => {
      s.phase = 'auction';
      s.pendingBuy = null;
      s.auction = { space: 1, currentBid: 0, highBidder: null, passed: [], participants: s.players.map((p) => p.id) };
    });
    env.send('g1', { t: 'rejoin', code, playerId: env.id('g1'), secret: env.welcome('g1').secret });
    env.advance(14_000);
    expect(env.match(code).phase).toBe('auction');
    env.advance(2_000);
    expect(env.match(code).phase).not.toBe('auction');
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
    // h did nothing with the finished turn, so it moved on by itself
    expect(env.match(code).phase).toBe('awaitRoll');
  });

  it('ends a finished turn after 20 idle seconds; being busy restarts the clock', () => {
    fresh();
    const code = env.game(['g1']);
    withState(code, (s) => {
      s.phase = 'awaitEndTurn';
    });
    env.send('h', { t: 'rejoin', code, playerId: env.id('h'), secret: env.welcome('h').secret });
    expect(env.match(code).turnDeadline).toBe(env.now + 20_000);
    env.advance(15_000);
    env.send('g1', { t: 'sgBusy' }); // not their turn: ignored
    env.send('h', { t: 'sgBusy' });
    expect(env.match(code).turnDeadline).toBe(env.now + 20_000);
    env.advance(19_000);
    expect(env.match(code).phase).toBe('awaitEndTurn');
    env.advance(2_000);
    expect(env.match(code).phase).toBe('awaitRoll');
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
    expect(room.info).toEqual({ code, hostId: env.id('h'), game: 'stadtgold', match: snap.match });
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

  it('migrates an old snapshot with one shared house supply to a supply per player', () => {
    fresh();
    const code = env.game(['g1']);
    const snap = reload(env.mgr.exportRoom(code)!);
    const g = snap.sg!.game! as State & { housesLeft?: number; hotelsLeft?: number };
    const [h, g1] = g.players.map((p) => p.id) as [string, string];
    g.owners[6] = h;
    g.owners[8] = h;
    g.owners[9] = h;
    g.buildings[6] = 5;
    g.buildings[8] = 2;
    delete (g as Partial<State>).supply;
    g.housesLeft = 30;
    g.hotelsLeft = 11;
    const env2 = new Env();
    env2.mgr.importRoom(snap);
    const m = env2.mgr.getRoom(code)!.sg!.game!;
    expect(m.supply).toEqual({ [h]: { houses: 30, hotels: 11 }, [g1]: { houses: 32, hotels: 12 } });
    expect('housesLeft' in m).toBe(false);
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
    expect(m.phase).toBe('orderRoll');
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
    expect(env.match(code).phase).toBe('orderRoll');
  });
});

// ---------- physical dice ----------

const S45 = Math.SQRT1_2;
/** pip-mesh rotation that puts `value` on top of a die resting with the identity orientation */
const FACE_UP: Record<number, [number, number, number, number]> = {
  1: [0, 0, 0, 1],
  6: [1, 0, 0, 0],
  2: [0, 0, S45, S45],
  5: [0, 0, -S45, S45],
  3: [-S45, 0, 0, S45],
  4: [S45, 0, 0, S45],
};

/** A plausible two-dice recording: both dice fall straight down and rest flat, showing `values`. */
function recording(values: [number, number], frames = 10): DiceThrow2 {
  const track = (x: number, v: number) => {
    const f: number[] = [];
    for (let i = 0; i < frames; i++) f.push(x, 3 - (2.7 * i) / (frames - 1), 1, 0, 0, 0, 1);
    return { frames: f, faceOffset: FACE_UP[v]! };
  };
  return { fps: THROW_FPS, dice: [track(-0.5, values[0]), track(0.5, values[1])] };
}

type PrerollMsg = Extract<ServerMessage, { t: 'sgPreroll' }>;
type PoseMsg = Extract<ServerMessage, { t: 'sgDicePose' }>;
const prerolls = (connId: string) => env.to(connId).filter((m): m is PrerollMsg => m.t === 'sgPreroll');
const lastPreroll = (connId: string) => prerolls(connId).at(-1);
const poses = (connId: string) => env.to(connId).filter((m): m is PoseMsg => m.t === 'sgDicePose');
const rolledEvent = (connId: string) => env.sg(connId).events.find((e) => e.type === 'diceRolled' && !e.forRent);
const pose = (x = 1) => [x, 2.4, 1, 0, 0, 0, 1, x + 0.6, 2.4, 1.1, 0, 0, 0, 1];

describe('Stadtgold: physical dice', () => {
  it('pre-rolls both values privately for the player whose roll is due, and the roll shows them', () => {
    fresh();
    const code = env.game(['g1']);
    expect(env.match(code).current).toBe(env.id('h'));
    const pre = lastPreroll('h')!;
    expect(pre).toMatchObject({ t: 'sgPreroll', seq: env.match(code).seq });
    expect(pre.dice.every((v) => Number.isInteger(v) && v >= 1 && v <= 6)).toBe(true);
    expect(prerolls('g1')).toHaveLength(0);
    env.act('h', code, { type: 'roll' });
    const ev = rolledEvent('g1');
    expect(ev).toMatchObject({ type: 'diceRolled', player: env.id('h'), dice: pre.dice });
    expect(env.match(code).dice).toEqual(pre.dice);
  });

  it('keeps the same values across other actions and resends them on every change and on rejoin', () => {
    fresh();
    const code = env.game(['g1']);
    const first = lastPreroll('h')!.dice;
    const before = prerolls('h').length;
    // other changes while the roll is due (a trade offer) do not re-draw
    env.act('g1', code, {
      type: 'proposeTrade',
      to: env.id('h'),
      give: { cash: 10, spaces: [], jailCards: 0 },
      get: { cash: 0, spaces: [], jailCards: 0 },
    });
    expect(env.to('g1').some((m) => m.t === 'sgError')).toBe(false);
    expect(prerolls('h').length).toBe(before + 1);
    expect(lastPreroll('h')!.dice).toEqual(first);
    expect(prerolls('g1')).toHaveLength(0);
    env.mgr.handleDisconnect('h');
    env.clearSent();
    env.send('h2', { t: 'rejoin', code, playerId: env.id('h'), secret: env.welcome('h').secret });
    expect(lastPreroll('h2')!.dice).toEqual(first);
    env.act('h2', code, { type: 'roll' });
    expect(rolledEvent('g1')).toMatchObject({ dice: first });
  });

  it('draws a fresh pair for every roll (doubles, next player) and none while no roll is due', () => {
    fresh();
    const code = env.game(['g1']);
    let rolls = 0;
    for (let i = 0; i < 40 && rolls < 8; i++) {
      const m = env.match(code);
      const conn = m.current === env.id('h') ? 'h' : 'g1';
      if (m.phase === 'orderRoll' || m.phase === 'awaitRoll' || m.phase === 'jailDecision') {
        const pre = lastPreroll(conn)!;
        expect(pre.seq).toBe(m.seq);
        env.act(conn, code, { type: 'roll' });
        expect(rolledEvent('h')).toMatchObject({ player: m.current, dice: pre.dice });
        rolls++;
      } else if (m.phase === 'awaitBuyDecision') env.act(conn, code, { type: 'declineBuy' });
      else if (m.phase === 'auction') {
        for (const c of ['h', 'g1']) env.act(c, code, { type: 'passAuction' });
      } else if (m.phase === 'awaitEndTurn') env.act(conn, code, { type: 'endTurn' });
      else break;
      const now = env.match(code);
      const pending = env.mgr.exportRoom(code)!.sg!.pendingRoll;
      if (now.phase === 'orderRoll' || now.phase === 'awaitRoll' || now.phase === 'jailDecision') expect(pending?.playerId).toBe(now.current);
      else expect(pending).toBeNull();
    }
    expect(rolls).toBeGreaterThan(3);
  });

  it('uses the pre-rolled values for the jail roll and for a timed-out roll', () => {
    fresh();
    const code = env.game(['g1'], { house: { turnTimerSeconds: 30 } });
    withState(code, (s) => {
      s.phase = 'jailDecision';
      s.players[0].inJail = true;
      s.players[0].position = 10;
    });
    env.send('h', { t: 'rejoin', code, playerId: env.id('h'), secret: env.welcome('h').secret });
    const pre = lastPreroll('h')!.dice;
    env.act('h', code, { type: 'roll' });
    expect(rolledEvent('h')).toMatchObject({ dice: pre });

    fresh();
    env.game(['g1'], { house: { turnTimerSeconds: 30 } });
    const pre2 = lastPreroll('h')!.dice;
    env.advance(30_000);
    expect(rolledEvent('g1')).toMatchObject({ player: env.id('h'), dice: pre2 });
    expect(rolledEvent('g1')).not.toHaveProperty('throw');
  });

  it('survives a snapshot: the pending pair is exported, imported and sent on rejoin', () => {
    fresh();
    const code = env.game(['g1']);
    const pre = lastPreroll('h')!.dice;
    const snap = JSON.parse(JSON.stringify(env.mgr.exportRoom(code))) as RoomSnapshot;
    expect(snap.sg!.pendingRoll).toEqual({ playerId: env.id('h'), turnId: env.match(code).turnId, dice: pre });
    const env2 = new Env();
    env2.mgr.importRoom(snap);
    env2.send('h', { t: 'rejoin', code, playerId: env.id('h'), secret: env.welcome('h').secret });
    const got = env2.to('h').filter((m): m is PrerollMsg => m.t === 'sgPreroll');
    expect(got.at(-1)!.dice).toEqual(pre);
    env2.mgr.dispose();

    // a stale or malformed pending pair is dropped on import (a new one is drawn)
    const bad = JSON.parse(JSON.stringify(snap)) as RoomSnapshot;
    bad.sg!.pendingRoll = { playerId: env.id('h'), turnId: 99, dice: [7, 0] };
    const env3 = new Env();
    env3.mgr.importRoom(bad);
    const redrawn = env3.mgr.exportRoom(code)!.sg!.pendingRoll!;
    expect(redrawn).toMatchObject({ playerId: env.id('h'), turnId: env.match(code).turnId });
    expect(redrawn.dice.every((v) => v >= 1 && v <= 6)).toBe(true);
    env3.mgr.dispose();
  });

  it('attaches a valid recording to the broadcast roll (not to the history) and drops an invalid one', () => {
    fresh();
    let code = env.game(['g1']);
    let pre = lastPreroll('h')!.dice;
    env.send('h', { t: 'sgAction', action: { type: 'roll', seq: env.match(code).seq }, throw: recording(pre) });
    const ev = rolledEvent('g1');
    expect(ev).toMatchObject({ dice: pre, throw: { fps: THROW_FPS } });
    expect(ev?.type === 'diceRolled' && ev.throw?.dice[0].frames.length).toBe(10 * POSE_SIZE);
    expect(env.match(code).history.some((h) => h.event.type === 'diceRolled' && 'throw' in h.event)).toBe(false);

    fresh();
    code = env.game(['g1']);
    pre = lastPreroll('h')!.dice;
    const wrong: [number, number] = [pre[0] === 1 ? 2 : 1, pre[1]];
    env.send('h', { t: 'sgAction', action: { type: 'roll', seq: env.match(code).seq }, throw: recording(wrong) });
    expect(rolledEvent('g1')).toMatchObject({ dice: pre });
    expect(rolledEvent('g1')).not.toHaveProperty('throw');
  });

  it('accepts a recording only with roll actions', () => {
    fresh();
    const code = env.game(['g1']);
    const seq = env.match(code).seq;
    env.send('h', { t: 'sgAction', action: { type: 'payJailFine', seq }, throw: recording([1, 1]) });
    expect(env.lastError('h')?.code).toBe('BAD_REQUEST');
    expect(env.match(code).seq).toBe(seq);
  });

  it('relays the roller’s hand poses to the others only, validated and rate limited', () => {
    fresh();
    const code = env.game(['g1', 'g2']);
    env.clearSent();
    env.send('h', { t: 'sgDicePose', p: pose() });
    expect(poses('g1')).toEqual([{ t: 'sgDicePose', playerId: env.id('h'), p: pose() }]);
    expect(poses('g2')).toHaveLength(1);
    expect(poses('h')).toHaveLength(0);
    env.send('h', { t: 'sgDicePose', p: pose(2) }); // too soon
    expect(poses('g1')).toHaveLength(1);
    env.advance(SG_DICE_POSE_MIN_INTERVAL_MS);
    env.send('h', { t: 'sgDicePose', p: pose(2.123456) });
    expect(poses('g1').at(-1)!.p[0]).toBe(2.1235);
    env.advance(SG_DICE_POSE_MIN_INTERVAL_MS);
    // not the roller, wrong size, outside the dice area, not finite
    env.send('g1', { t: 'sgDicePose', p: pose() });
    env.send('h', { t: 'sgDicePose', p: pose().slice(0, POSE_SIZE) });
    env.send('h', { t: 'sgDicePose', p: pose(40) });
    env.send('h', { t: 'sgDicePose', p: [...pose().slice(0, 13), Number.NaN] });
    expect(poses('g1')).toHaveLength(2);
    expect(poses('h')).toHaveLength(0);
    expect(env.lastError('h')).toBeUndefined();
    // no roll due any more: dropped
    env.act('h', code, { type: 'roll' });
    if (env.match(code).phase !== 'awaitRoll') {
      env.advance(SG_DICE_POSE_MIN_INTERVAL_MS);
      env.send('h', { t: 'sgDicePose', p: pose() });
      expect(poses('g1')).toHaveLength(2);
    }
  });

  it('is rejected in Mensch rooms', () => {
    fresh();
    env.send('m', { t: 'create', name: 'M' });
    env.send('m', { t: 'sgDicePose', p: pose() });
    expect(env.lastError('m')?.code).toBe('BAD_REQUEST');
  });
});

describe('validateThrow2', () => {
  it('accepts a recording that ends on both values and rounds it', () => {
    const rec = recording([6, 3]);
    rec.dice[0].frames[0] = 0.123456;
    const ok = validateThrow2(rec, [6, 3]);
    expect(ok?.dice[0].frames[0]).toBe(0.1235);
    expect(ok?.dice[1].faceOffset).toEqual([-0.7071, 0, 0, 0.7071]);
  });

  it('checks each die against its own value', () => {
    for (let a = 1; a <= 6; a++) {
      for (let b = 1; b <= 6; b++) {
        const rec = recording([a, b]);
        expect(validateThrow2(rec, [a, b])).not.toBeNull();
        if (a !== b) expect(validateThrow2(rec, [b, a])).toBeNull();
      }
    }
  });

  it('rejects malformed recordings', () => {
    const good = () => recording([2, 5]);
    const bad: unknown[] = [
      null,
      { ...good(), fps: 60 },
      { fps: THROW_FPS, dice: [good().dice[0]] },
      { fps: THROW_FPS, dice: [good().dice[0], { ...good().dice[1], frames: good().dice[1].frames.slice(0, 5 * POSE_SIZE) }] },
      { fps: THROW_FPS, dice: [good().dice[0], { ...good().dice[1], frames: [1, 2, 3] }] },
      { fps: THROW_FPS, dice: [good().dice[0], { ...good().dice[1], faceOffset: [0, 0, 0, 0] }] },
      { fps: THROW_FPS, dice: [good().dice[0], { ...good().dice[1], faceOffset: [0, 0, 1] }] },
      recording([2, 5], THROW_FPS * 8 + 1),
    ];
    const far = good();
    far.dice[1].frames[0] = 30; // outside the dice area
    bad.push(far);
    const nan = good();
    nan.dice[0].frames[3] = Number.NaN;
    bad.push(nan);
    for (const b of bad) expect(validateThrow2(b, [2, 5])).toBeNull();
  });
});

describe('Stadtgold: bots', () => {
  it('the host adds a bot with its own token; it plays its turns by itself', () => {
    fresh();
    const code = env.lobby([]);
    env.send('h', { t: 'addBot' });
    const seats = env.sg('h').seats;
    expect(seats).toHaveLength(2);
    expect(seats[1]).toMatchObject({ isBot: true, connected: true });
    expect(seats[1]!.token).not.toBeNull();
    expect(seats[1]!.token).not.toBe(seats[0]!.token);
    env.send('h', { t: 'start' });
    // host's turn: play it to the end, then the bot must take its whole turn alone
    const bot = seats[1]!.id;
    for (let i = 0; i < 40 && env.match(code).current !== bot; i++) {
      const t = timeoutAction(env.match(code))!;
      if (t.playerId === env.id('h')) env.act('h', code, t.action);
      else env.advance(5_000); // the bot's part (e.g. its auction bid)
    }
    expect(env.match(code).current).toBe(bot);
    const turn = env.match(code).turnId;
    for (let i = 0; i < 40 && env.match(code).turnId === turn; i++) env.advance(5_000);
    expect(env.match(code).turnId).toBeGreaterThan(turn);
  });

  it('only the host may add bots, only in the lobby', () => {
    fresh();
    const code = env.lobby(['g1']);
    env.send('g1', { t: 'addBot' });
    expect(env.lastError('g1')?.code).toBe('NOT_HOST');
    env.send('h', { t: 'start' });
    env.send('h', { t: 'addBot' });
    expect(env.lastError('h')?.code).toBe('ALREADY_STARTED');
    expect(env.match(code).players).toHaveLength(2);
  });
});

describe('botShowMs', () => {
  const m = (events: { type: string; [k: string]: unknown }[], speed = 'normal') => ({ seq: 3, settings: { animationSpeed: speed }, history: events.map((event) => ({ seq: 3, event })) });
  it('waits for the walk and a drawn card before a bot decides', () => {
    const roll = { type: 'diceRolled' };
    const walk = botShowMs(m([roll, { type: 'moved', from: 0, to: 8 }]));
    expect(walk).toBeGreaterThan(botShowMs(m([roll])) + 8 * 700);
    expect(botShowMs(m([roll, { type: 'moved', from: 0, to: 8 }, { type: 'cardDrawn' }]))).toBeGreaterThan(walk + 6000);
    expect(botShowMs(m([roll, { type: 'moved', from: 0, to: 8 }], 'slow'))).toBeGreaterThan(walk);
    expect(botShowMs(m([roll, ...Array.from({ length: 9 }, () => ({ type: 'cardDrawn' }))]))).toBe(26_000);
  });
});
