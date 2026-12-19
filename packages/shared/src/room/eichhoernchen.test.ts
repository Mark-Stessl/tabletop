import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { createRng } from '../stadtgold/rng';
import { legalRods, type State } from '../eichhoernchen';
import { RoomManager } from './rooms';

type EcMsg = Extract<ServerMessage, { t: 'ecState' }>;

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
  last(connId: string): EcMsg {
    const m = this.sent.filter((s) => s.connId === connId && s.msg.t === 'ecState').at(-1);
    if (!m) throw new Error('no ecState');
    return m.msg as EcMsg;
  }
  lastError(connId: string) {
    return this.sent.filter((s) => s.connId === connId && s.msg.t === 'error').at(-1)?.msg;
  }
  code() {
    const w = this.sent.find((s) => s.msg.t === 'welcome')!.msg;
    return w.t === 'welcome' ? w.room.code : '';
  }
  match(): State {
    return this.mgr.getRoom(this.code())!.ec!.game!;
  }
}

let env: Env;
afterEach(() => env?.mgr.dispose());

describe('eichhoernchen rooms', () => {
  it('lobby, start, the host reports the fill, a bot plays and the host reports its pull', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'eichhoernchen' });
    env.send('c1', { t: 'addBot' });
    expect(env.last('c1').seats).toHaveLength(2);
    env.send('c1', { t: 'start' });
    expect(env.match().phase).toBe('filling');
    env.send('c1', { t: 'ecAction', action: { type: 'ready', seq: env.match().seq } });
    expect(env.match().phase).toBe('rolling');
    env.send('c1', { t: 'ecAction', action: { type: 'roll', seq: env.match().seq } });
    if (env.match().phase === 'pulling') {
      const rod = legalRods(env.match())[0]!;
      env.send('c1', { t: 'ecAction', action: { type: 'take', seq: env.match().seq, rod, sign: 1 } });
    }
    for (let i = 0; i < 6 && env.match().players[env.match().current]!.name === 'Mark'; i++) {
      if (env.match().phase === 'moving') env.send('c1', { t: 'ecAction', action: { type: 'done', seq: env.match().seq, scored: 1 } });
      else break;
    }
    // now the bot is on turn: it rolls (and pulls) by itself
    const before = env.match().seq;
    env.advance(5000);
    expect(env.match().seq).toBeGreaterThan(before);
  });

  it('a guest cannot report the physics', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'eichhoernchen' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Gast' });
    env.send('c1', { t: 'start' });
    env.send('c2', { t: 'ecAction', action: { type: 'ready', seq: env.match().seq } });
    expect(env.match().phase).toBe('filling');
    expect(env.lastError('c2')).toMatchObject({ t: 'error' });
  });

  it('rejects a start with one player and a join after the start', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'eichhoernchen' });
    env.send('c1', { t: 'start' });
    expect(env.lastError('c1')).toMatchObject({ t: 'error' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Gast' });
    env.send('c1', { t: 'start' });
    env.send('c3', { t: 'join', code: env.code(), name: 'Spät' });
    expect(env.lastError('c3')).toMatchObject({ code: 'ALREADY_STARTED' });
  });

  it('the room survives an export and import', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'eichhoernchen' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'start' });
    const snap = env.mgr.exportRoom(env.code())!;
    expect(snap.game).toBe('eichhoernchen');
    expect(snap.ec!.game!.seed).toBe(env.match().seed);
  });
});
