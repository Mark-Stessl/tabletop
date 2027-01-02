import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { createRng } from '../stadtgold/rng';
import type { State } from '../crocodoc';
import { RoomManager } from './rooms';

type CrMsg = Extract<ServerMessage, { t: 'crState' }>;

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
  last(connId: string): CrMsg {
    const m = this.sent.filter((s) => s.connId === connId && s.msg.t === 'crState').at(-1);
    if (!m) throw new Error('no crState');
    return m.msg as CrMsg;
  }
  lastError(connId: string) {
    return this.sent.filter((s) => s.connId === connId && s.msg.t === 'error').at(-1)?.msg;
  }
  code() {
    const w = this.sent.find((s) => s.msg.t === 'welcome')!.msg;
    return w.t === 'welcome' ? w.room.code : '';
  }
  match(): State {
    return this.mgr.getRoom(this.code())!.cr!.game!;
  }
}

let env: Env;
afterEach(() => env?.mgr.dispose());

describe('Ei Alarm', () => {
  it('keeps the trigger private and resets all 24 slots after an elimination', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'eialarm' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'start' });
    expect(env.last('c1').game).not.toHaveProperty('trap');
    expect(env.last('c1').game?.pegs).toHaveLength(24);
    for (let i = 0; i < 80 && !env.match().winner; i++) {
      const m = env.match();
      if (m.players[m.current]!.name === 'Mark') {
        env.send('c1', { t: 'crAction', action: { type: 'press', seq: m.seq, tooth: m.trap } });
      }
      env.advance(5000);
    }
    expect(env.match().winner).toBeTruthy();
    expect(env.sent.some(({msg}) => msg.t === 'crState' && msg.game?.round === 2 &&
      msg.game.pegs?.every(p => p === null))).toBe(true);
  });
});

describe('crocodoc rooms', () => {
  it('creates a room, adds bots, starts, and bots take their turns until one is left', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'crocodoc' });
    env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'addBot' });
    expect(env.last('c1').seats).toHaveLength(3);
    env.send('c1', { t: 'start' });
    const g = env.last('c1').game!;
    expect(g.phase).toBe('play');
    expect((g as unknown as { trap?: unknown }).trap).toBeUndefined();
    // press a tooth whenever it is my turn, let the bots do the rest
    for (let i = 0; i < 400 && env.match().phase !== 'gameOver'; i++) {
      const m = env.match();
      if (m.players[m.current]!.name === 'Mark') {
        const tooth = m.used.findIndex((u) => !u);
        env.send('c1', { t: 'crAction', action: { type: 'press', seq: m.seq, tooth } });
      } else env.advance(5_000);
    }
    expect(env.match().phase).toBe('gameOver');
    expect(env.match().winner).not.toBeNull();
  });

  it('rejects a press out of turn, an unknown tooth and a join once started', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'crocodoc' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Ida' });
    env.send('c1', { t: 'start' });
    const m = env.match();
    const waiting = m.players[m.current]!.name === 'Ida' ? 'c1' : 'c2';
    const playing = waiting === 'c1' ? 'c2' : 'c1';
    env.send(waiting, { t: 'crAction', action: { type: 'press', seq: 0, tooth: 1 } });
    expect(env.lastError(waiting)).toMatchObject({ code: 'NOT_YOUR_TURN' });
    env.send(playing, { t: 'crAction', action: { type: 'press', seq: 0, tooth: 99 } });
    expect(env.lastError(playing)).toMatchObject({ code: 'ILLEGAL_MOVE' });
    env.send('c3', { t: 'join', code: env.code(), name: 'Zoe' });
    expect(env.lastError('c3')).toMatchObject({ code: 'ALREADY_STARTED' });
  });

  it('holds six players and survives an export / import round trip', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'crocodoc' });
    for (let i = 0; i < 5; i++) env.send('c1', { t: 'addBot' });
    env.send('c1', { t: 'addBot' });
    expect(env.last('c1').seats).toHaveLength(6);
    expect(env.lastError('c1')).toMatchObject({ code: 'ROOM_FULL' });
    env.send('c1', { t: 'start' });
    const snap = env.mgr.exportRoom(env.code())!;
    env.mgr.importRoom(snap);
    expect(env.mgr.getRoom(env.code())!.cr!.game!.players).toHaveLength(6);
  });
});
