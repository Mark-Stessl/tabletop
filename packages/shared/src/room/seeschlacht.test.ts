import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { createRng } from '../stadtgold/rng';
import { randomFleet, type State } from '../seeschlacht';
import { RoomManager } from './rooms';

type SeMsg = Extract<ServerMessage, { t: 'seState' }>;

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
  last(connId: string): SeMsg {
    const m = this.sent.filter((s) => s.connId === connId && s.msg.t === 'seState').at(-1);
    if (!m) throw new Error('no seState');
    return m.msg as SeMsg;
  }
  lastError(connId: string) {
    return this.sent.filter((s) => s.connId === connId && s.msg.t === 'error').at(-1)?.msg;
  }
  code() {
    const w = this.sent.find((s) => s.msg.t === 'welcome')!.msg;
    return w.t === 'welcome' ? w.room.code : '';
  }
  match(): State {
    return this.mgr.getRoom(this.code())!.se!.game!;
  }
}

let env: Env;
afterEach(() => env?.mgr.dispose());

describe('seeschlacht rooms', () => {
  it('needs two captains and gives each only their own fleet', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'seeschlacht' });
    env.send('c1', { t: 'start' });
    expect(env.lastError('c1')).toMatchObject({ code: 'BAD_REQUEST' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Ida' });
    env.send('c3', { t: 'join', code: env.code(), name: 'Zu viel' });
    expect(env.lastError('c3')).toMatchObject({ code: 'ROOM_FULL' });
    env.send('c1', { t: 'start' });
    const fleet = randomFleet(createRng(3));
    const v = env.last('c1').game!;
    env.send('c1', { t: 'seAction', action: { type: 'place', seq: v.seq, fleet } });
    expect(env.last('c1').game!.mine).toEqual(fleet);
    expect(env.last('c2').game!.mine).toBeNull();
    expect(JSON.stringify(env.last('c2'))).not.toContain(JSON.stringify(fleet));
  });

  it('a bot places its fleet, shoots back and finishes the game', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'seeschlacht' });
    env.send('c1', { t: 'seLevel', level: 'hard' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'start' });
    env.send('c1', { t: 'seAction', action: { type: 'place', seq: env.last('c1').game!.seq, fleet: randomFleet(createRng(5)) } });
    // I shoot cell by cell on my turn; the bot answers
    for (let i = 0, cell = 0; i < 500 && env.match().phase !== 'gameOver'; i++) {
      const v = env.last('c1').game!;
      if (v.phase === 'battle' && v.players[v.current]!.name === 'Mark') {
        env.send('c1', { t: 'seAction', action: { type: 'fire', seq: v.seq, cell: cell++ } });
      } else env.advance(4000);
    }
    expect(env.match().phase).toBe('gameOver');
    expect(env.last('c1').game!.enemy.length).toBe(5);
  });

  it('only the host sets the bot level, and only in the lobby', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'seeschlacht' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Ida' });
    env.send('c2', { t: 'seLevel', level: 'easy' });
    expect(env.lastError('c2')).toMatchObject({ code: 'NOT_HOST' });
    env.send('c1', { t: 'seLevel', level: 'easy' });
    expect(env.last('c1').level).toBe('easy');
    env.send('c1', { t: 'seLevel', level: 'godlike' as never });
    expect(env.lastError('c1')).toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('survives an export / import round trip', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'seeschlacht' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'start' });
    const snap = env.mgr.exportRoom(env.code())!;
    env.mgr.importRoom(snap);
    expect(env.mgr.getRoom(env.code())!.se!.game!.players).toHaveLength(2);
  });
});
