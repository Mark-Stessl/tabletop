import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { createRng } from '../stadtgold/rng';
import type { State } from '../orakel';
import { RoomManager } from './rooms';

type OrMsg = Extract<ServerMessage, { t: 'orState' }>;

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
  last(connId: string): OrMsg {
    const m = this.sent.filter((s) => s.connId === connId && s.msg.t === 'orState').at(-1);
    if (!m) throw new Error('no orState');
    return m.msg as OrMsg;
  }
  lastError(connId: string) {
    return this.sent.filter((s) => s.connId === connId && s.msg.t === 'error').at(-1)?.msg;
  }
  code() {
    const w = this.sent.find((s) => s.msg.t === 'welcome')!.msg;
    return w.t === 'welcome' ? w.room.code : '';
  }
  match(): State {
    return this.mgr.getRoom(this.code())!.or!.game!;
  }
}

let env: Env;
afterEach(() => env?.mgr.dispose());

describe('orakel rooms', () => {
  it('needs 3 players, deals secret hands, and bots play whole rounds', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'orakel' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'start' });
    expect(env.lastError('c1')).toMatchObject({ code: 'BAD_REQUEST' });
    env.send('c1', { t: 'addBot' });
    expect(env.last('c1').seats.map((s) => s.color)).toEqual(['aries', 'taurus', 'gemini']);
    env.send('c1', { t: 'start' });
    const g = env.last('c1').game!;
    expect(g.round).toBe(1);
    expect(g.blind).toBe(true);
    expect(g.hidden).toBe(1);
    expect(JSON.stringify(env.last('c1'))).not.toContain('"deck"');
    // play my part whenever it is my turn; bots do the rest
    for (let i = 0; i < 400 && env.match().round < 3; i++) {
      const v = env.last('c1').game!;
      const meUp = v.players[v.current]!.name === 'Mark';
      if (meUp && v.phase === 'trump') env.send('c1', { t: 'orAction', action: { type: 'trump', seq: v.seq, suit: 'wald' } });
      else if (meUp && v.phase === 'bid') env.send('c1', { t: 'orAction', action: { type: 'bid', seq: v.seq, bid: v.minBid } });
      else if (meUp && v.phase === 'play') env.send('c1', { t: 'orAction', action: { type: 'play', seq: v.seq, card: v.playable[0]! } });
      else env.advance(6000);
    }
    expect(env.match().round).toBe(3);
    expect(env.match().players[0]!.history).toHaveLength(2);
  });

  it('lets players pick a free sign in the lobby only', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'orakel' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Ida' });
    env.send('c2', { t: 'orSign', sign: 'aries' });
    expect(env.lastError('c2')).toMatchObject({ code: 'TOKEN_TAKEN' });
    env.send('c2', { t: 'orSign', sign: 'libra' });
    expect(env.last('c1').seats[1]!.color).toBe('libra');
  });

  it('survives an export / import round trip', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'orakel' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'start' });
    const snap = env.mgr.exportRoom(env.code())!;
    env.mgr.importRoom(snap);
    expect(env.mgr.getRoom(env.code())!.or!.game!.players).toHaveLength(3);
  });
});
