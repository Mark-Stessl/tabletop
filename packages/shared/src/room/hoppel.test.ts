import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { createRng } from '../stadtgold/rng';
import type { State } from '../hoppel';
import { RoomManager } from './rooms';

type HpMsg = Extract<ServerMessage, { t: 'hpState' }>;

class Env {
  now = 0;
  timers: { id: number; at: number; fn: () => void }[] = [];
  next = 1;
  ids = 0;
  sent: { connId: string; msg: ServerMessage }[] = [];
  mgr = new RoomManager((connId, msg) => this.sent.push({ connId, msg }), {
    randomId: (b) => `${b === 8 ? 'p' : 's'}${++this.ids}`,
    randomIndex: () => 1, // bots never forget to call
    now: () => this.now,
    setTimeout: (fn, ms) => {
      this.timers.push({ id: this.next, at: this.now + ms, fn });
      return this.next++;
    },
    clearTimeout: (h) => {
      this.timers = this.timers.filter((t) => t.id !== h);
    },
    sgRng: () => createRng(7),
  });
  send(connId: string, msg: ClientMessage) {
    this.mgr.handleMessage(connId, JSON.stringify(msg));
  }
  advance(ms: number) {
    const end = this.now + ms;
    for (;;) {
      const t = this.timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!t) break;
      this.timers = this.timers.filter((x) => x !== t);
      this.now = t.at;
      t.fn();
    }
    this.now = end;
  }
  last(connId: string): HpMsg {
    const m = this.sent.filter((s) => s.connId === connId && s.msg.t === 'hpState').at(-1);
    if (!m) throw new Error('no hpState');
    return m.msg as HpMsg;
  }
  lastError(connId: string) {
    return this.sent.filter((s) => s.connId === connId && s.msg.t === 'error').at(-1)?.msg;
  }
  code() {
    const w = this.sent.find((s) => s.msg.t === 'welcome')!.msg;
    return w.t === 'welcome' ? w.room.code : '';
  }
  match(): State {
    return this.mgr.getRoom(this.code())!.hp!.game!;
  }
}

let env: Env;
afterEach(() => env?.mgr.dispose());

describe('hoppel rooms', () => {
  it('creates a room, adds a bot, starts, and the bot plays its turns', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'hoppel' });
    env.send('c1', { t: 'addBot' });
    expect(env.last('c1').seats).toHaveLength(2);
    env.send('c1', { t: 'start' });
    let g = env.last('c1').game!;
    // the dice decide who starts: let the bot play until it is my turn
    for (let i = 0; i < 20 && env.match().players[env.match().current]!.name !== 'Mark'; i++) env.advance(20_000);
    g = env.last('c1').game!;
    expect(g.phase).toBe('draw');
    expect((g as unknown as { deck?: unknown }).deck).toBeUndefined();
    env.send('c1', { t: 'hpAction', action: { type: 'draw', seq: g.seq } });
    g = env.last('c1').game!;
    if (g.phase === 'move') env.send('c1', { t: 'hpAction', action: { type: 'move', seq: g.seq, rabbit: 0 } });
    else if (g.phase === 'turn') env.send('c1', { t: 'hpAction', action: { type: 'turn', seq: g.seq } });
    expect(env.match().players[env.match().current]!.name).toMatch(/^Bot /);
    const seq = env.match().seq;
    env.advance(20_000);
    expect(env.match().seq).toBeGreaterThan(seq);
  });

  it('rejects actions out of turn and a third game start mid-game', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'hoppel' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Ida' });
    env.send('c1', { t: 'start' });
    const waiting = env.match().players[env.match().current]!.name === 'Ida' ? 'c1' : 'c2';
    env.send(waiting, { t: 'hpAction', action: { type: 'draw', seq: 0 } });
    expect(env.lastError(waiting)).toMatchObject({ code: 'NOT_YOUR_TURN' });
    env.send('c3', { t: 'join', code: env.code(), name: 'Zoe' });
    expect(env.lastError('c3')).toMatchObject({ code: 'ALREADY_STARTED' });
  });

  it('survives an export / import round trip', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'hoppel' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'start' });
    const snap = env.mgr.exportRoom(env.code())!;
    env.mgr.importRoom(snap);
    expect(env.mgr.getRoom(env.code())!.hp!.game!.players).toHaveLength(2);
  });
});

describe('Hoppelstumpf maps', () => {
  it('lets only the host pick the map, and keeps it for the game', () => {
    env = new Env();
    env.send('h', { t: 'create', name: 'H', game: 'hoppel' });
    env.send('g', { t: 'join', code: env.code(), name: 'G' });
    env.send('g', { t: 'hpMap', map: 'bach' });
    expect(env.lastError('g')).toMatchObject({ code: 'NOT_HOST' });
    env.send('h', { t: 'hpMap', map: 'bach' });
    env.send('h', { t: 'start' });
    expect(env.last('g').map).toBe('bach');
  });
});
