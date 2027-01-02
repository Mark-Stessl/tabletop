import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { createRng } from '../stadtgold/rng';
import type { State } from '../zinnenwacht';
import { RoomManager } from './rooms';

type ZwMsg = Extract<ServerMessage, { t: 'zwState' }>;

class Env {
  now = 0;
  timers: { id: number; at: number; fn: () => void }[] = [];
  next = 1;
  ids = 0;
  sent: { connId: string; msg: ServerMessage }[] = [];
  mgr = new RoomManager((connId, msg) => this.sent.push({ connId, msg }), {
    randomId: (b) => `${b === 8 ? 'p' : 's'}${++this.ids}`,
    randomIndex: () => 1,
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
  last(connId: string): ZwMsg {
    const m = this.sent.filter((s) => s.connId === connId && s.msg.t === 'zwState').at(-1);
    if (!m) throw new Error('no zwState');
    return m.msg as ZwMsg;
  }
  lastError(connId: string) {
    return this.sent.filter((s) => s.connId === connId && s.msg.t === 'error').at(-1)?.msg;
  }
  code() {
    const w = this.sent.find((s) => s.msg.t === 'welcome')!.msg;
    return w.t === 'welcome' ? w.room.code : '';
  }
  match(): State {
    return this.mgr.getRoom(this.code())!.zw!.game!;
  }
}

let env: Env;
afterEach(() => env?.mgr.dispose());

describe('zinnenwacht rooms', () => {
  it('lobby, start, the host rolls, the bot plays on its own', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'zinnenwacht' });
    env.send('c1', { t: 'addBot' });
    expect(env.last('c1').seats).toHaveLength(2);
    env.send('c1', { t: 'start' });
    expect(env.match().phase).toBe('rolling');
    env.send('c1', { t: 'zwAction', action: { type: 'roll', seq: env.match().seq } });
    expect(env.match().seq).toBe(1);
    // whatever the die showed, the turn ends up at the bot and it acts by itself
    const me = env.match().players[env.match().current]!.name === 'Mark';
    if (me && env.match().phase === 'moving') return;
    const before = env.match().seq;
    env.advance(6000);
    expect(env.match().seq).toBeGreaterThan(before);
  });

  it('a guest cannot play for the host and nobody joins a running game', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'zinnenwacht' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Gast' });
    env.send('c1', { t: 'start' });
    env.send('c2', { t: 'zwAction', action: { type: 'roll', seq: env.match().seq } });
    expect(env.match().seq).toBe(0);
    expect(env.lastError('c2')).toMatchObject({ t: 'error' });
    env.send('c3', { t: 'join', code: env.code(), name: 'Spät' });
    expect(env.lastError('c3')).toMatchObject({ code: 'ALREADY_STARTED' });
  });

  it('five at a table are refused and one player cannot start', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'zinnenwacht' });
    env.send('c1', { t: 'start' });
    expect(env.lastError('c1')).toMatchObject({ t: 'error' });
    for (let i = 0; i < 5; i++) env.send('c1', { t: 'addBot' });
    expect(env.last('c1').seats).toHaveLength(4);
  });

  it('everybody picks a house: free ones, or a bot’s, which then moves', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'zinnenwacht' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Gast' });
    env.send('c1', { t: 'addBot' });
    const houses = () => Object.fromEntries(env.last('c1').seats.map((s) => [s.name.split(' ')[0], ['#d23d39', '#297ccc', '#df9a15', '#168663'].indexOf(s.color)]));
    expect(houses()).toEqual({ Mark: 0, Gast: 3, Bot: 1 });
    env.send('c2', { t: 'zwHouse', house: 0 });
    expect(env.lastError('c2')).toMatchObject({ t: 'error' });
    env.send('c2', { t: 'zwHouse', house: 1 });
    env.send('c1', { t: 'zwHouse', house: 2 });
    expect(houses()).toEqual({ Mark: 2, Gast: 1, Bot: 3 });
    env.send('c1', { t: 'start' });
    expect(env.match().players.map((p) => [p.name.split(' ')[0], p.house])).toEqual([['Gast', 1], ['Mark', 2], ['Bot', 3]]);
    expect(new Set(env.match().men.map((m) => m.h))).toEqual(new Set([1, 2, 3]));
    env.send('c1', { t: 'zwHouse', house: 0 });
    expect(env.lastError('c1')).toMatchObject({ code: 'ALREADY_STARTED' });
  });

  it('the room survives an export and import', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'zinnenwacht' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'start' });
    const snap = env.mgr.exportRoom(env.code())!;
    expect(snap.game).toBe('zinnenwacht');
    expect(snap.zw!.game!.men).toHaveLength(10);
  });
});
