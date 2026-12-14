import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { createRng } from '../stadtgold/rng';
import type { State } from '../pecunia';
import { RoomManager } from './rooms';

type PnMsg = Extract<ServerMessage, { t: 'pnState' }>;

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
  last(connId: string): PnMsg {
    const m = this.sent.filter((s) => s.connId === connId && s.msg.t === 'pnState').at(-1);
    if (!m) throw new Error('no pnState');
    return m.msg as PnMsg;
  }
  lastError(connId: string) {
    return this.sent.filter((s) => s.connId === connId && s.msg.t === 'error').at(-1)?.msg;
  }
  code() {
    const w = this.sent.find((s) => s.msg.t === 'welcome')!.msg;
    return w.t === 'welcome' ? w.room.code : '';
  }
  match(): State {
    return this.mgr.getRoom(this.code())!.pn!.game!;
  }
}

let env: Env;
afterEach(() => env?.mgr.dispose());

describe('Pecunia rooms', () => {
  it('starts, sends private hands, rejects a replay and restores the room', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'pecunia' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Ida' });
    env.send('c1', { t: 'start' });
    expect(env.match().phase).toBe('roll');
    for (let i = 0; i < 32 && env.match().phase === 'roll'; i++) {
      const c = env.match().current ? 'c2' : 'c1',
        v = env.last(c).game!;
      // everyone has rolled: the host moves on by itself
      if (!v.choices.length) {
        env.advance(2500);
        continue;
      }
      const command = { t: 'pnAction', action: { key: v.choices[0].key, seq: v.seq } } as const;
      env.send(c, command);
      expect(env.last('c1').game!.opening).toEqual(env.last('c2').game!.opening);
    }
    const game = env.match();
    for (const [i, c] of ['c1', 'c2'].entries()) {
      const view = env.last(c).game!;
      expect(view.hand).toEqual(game.players[i].hand);
      expect(view.players[1 - i]).not.toHaveProperty('hand');
      expect(view.choices.length > 0).toBe(game.current === i);
    }
    const player = game.current ? 'c2' : 'c1';
    const msg = {
      t: 'pnAction',
      action: { key: env.last(player).game!.choices[0].key, seq: game.seq },
    } as const;
    env.send(player, msg);
    expect(env.match().phase).toBe('setup');
    expect(env.match().players[game.current].seats.flat()).toHaveLength(1);
    env.send(player, msg);
    expect(env.lastError(player)).toBeDefined();
    const snapshot = env.mgr.exportRoom(env.code())!;
    env.mgr.importRoom(snapshot);
    expect(env.match()).toEqual(snapshot.pn!.game);
  });
  it('automatically settles exactly once after setup and each draw, never auto-draws for humans', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'pecunia' });
    env.send('c2', { t: 'join', code: env.code(), name: 'Ida' });
    env.send('c1', { t: 'start' });
    function play() {
      const c = env.match().current ? 'c2' : 'c1',
        v = env.last(c).game!;
      const command = v.choices.find((a) => !a.card);
      if (!command) return env.advance(2500);
      env.send(c, { t: 'pnAction', action: { key: command.key, seq: v.seq } });
    }
    for (let i = 0; i < 32 && env.match().phase !== 'tick'; i++) play();
    for (let round = 0; round < 2; round++) {
      const before = env.match(),
        id = before.current;
      expect(before.phase).toBe('tick');
      expect(env.last(id ? 'c2' : 'c1').game!.choices).toEqual([]);
      env.advance(5000);
      const ready = env.match();
      expect(ready.seq).toBe(before.seq + 1);
      expect(ready.current).toBe(id);
      expect(ready.phase).toBe('seat');
      expect(ready.deck).toEqual(before.deck);
      expect(ready.players[id].seats.flat().map((g) => g.left)).toEqual(
        before.players[id].seats
          .flat()
          .map((g) => g.left - 1)
          .filter((n) => n > 0),
      );
      for (let i = 0; i < 8 && env.match().phase === 'seat'; i++) {
        const seq = env.match().seq;
        env.advance(5000);
        expect(env.match().seq).toBe(seq);
        play();
      }
      expect(env.match().event).toBe('draw');
      expect(env.match().current).not.toBe(id);
    }
  });
  it('can fill all six seats but refuses a seventh', () => {
    env = new Env();
    env.send('c1', { t: 'create', name: 'Mark', game: 'pecunia' });
    for (let i = 0; i < 6; i++) env.send('c1', { t: 'addBot' });
    expect(env.last('c1').seats.length).toBe(6);
    expect(env.lastError('c1')).toBeDefined();
  });
});
