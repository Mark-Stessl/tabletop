import { afterEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { createRng } from '../stadtgold/rng';
import { canPlay, type State } from '../farbblitz';
import { DELAYS, RoomManager } from './rooms';

type FbMsg = Extract<ServerMessage, { t: 'fbState' }>;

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
  last(connId: string): FbMsg {
    const m = this.sent.filter((s) => s.connId === connId && s.msg.t === 'fbState').at(-1);
    if (!m) throw new Error('no fbState');
    return m.msg as FbMsg;
  }
  lastError(connId: string) {
    return this.sent.filter((s) => s.connId === connId && s.msg.t === 'error').at(-1)?.msg;
  }
  code() {
    const w = this.sent.find((s) => s.msg.t === 'welcome')!.msg;
    return w.t === 'welcome' ? w.room.code : '';
  }
  match(): State {
    return this.mgr.getRoom(this.code())!.fb!.game!;
  }
}

let env: Env;
afterEach(() => env?.mgr.dispose());

function game(withBot: boolean): Env {
  env = new Env();
  env.send('h', { t: 'create', name: 'Host', game: 'farbblitz' });
  env.send('g', { t: 'join', code: env.code(), name: 'Gast' });
  if (withBot) env.send('h', { t: 'addBot' });
  env.send('h', { t: 'start' });
  return env;
}

describe('farbblitz rooms', () => {
  it('seats up to 6 and starts with 7 secret cards each', () => {
    env = new Env();
    env.send('h', { t: 'create', name: 'Host', game: 'farbblitz' });
    for (let i = 0; i < 5; i++) env.send('h', { t: 'addBot' });
    env.send('h', { t: 'addBot' });
    expect(env.lastError('h')).toMatchObject({ code: 'ROOM_FULL' });
    env.send('g', { t: 'join', code: env.code(), name: 'Gast' });
    expect(env.lastError('g')).toMatchObject({ code: 'ROOM_FULL' });
    env.send('h', { t: 'start' });
    const v = env.last('h').game!;
    expect(v.players).toHaveLength(6);
    expect(v.hand).toHaveLength(7);
    expect(v.players.every((p) => p.count === 7)).toBe(true);
  });

  it('each player sees only their own hand', () => {
    game(false);
    const m = env.match();
    const h = env.last('h').game!;
    const g = env.last('g').game!;
    expect(h.hand).toEqual(m.players.find((p) => p.name === 'Host')!.hand);
    expect(g.hand).toEqual(m.players.find((p) => p.name === 'Gast')!.hand);
    expect(JSON.stringify(env.sent.map((s) => s.msg))).not.toContain('"draw":[');
  });

  it('plays a human move and rejects a move out of turn', () => {
    game(false);
    const m = env.match();
    const cur = m.players[m.current]!;
    const other = cur.name === 'Host' ? 'g' : 'h';
    const me = cur.name === 'Host' ? 'h' : 'g';
    env.send(other, { t: 'fbAction', action: { type: 'draw', seq: m.seq } });
    expect(env.lastError(other)).toMatchObject({ code: 'NOT_YOUR_TURN' });
    const card = cur.hand.find((c) => canPlay(m, c) && c.color);
    if (card) env.send(me, { t: 'fbAction', action: { type: 'play', seq: m.seq, card: card.id } });
    else env.send(me, { t: 'fbAction', action: { type: 'draw', seq: m.seq } });
    expect(env.match().seq).toBe(m.seq + 1);
    expect(env.last(other).events.length).toBeGreaterThan(0);
  });

  it('a bot plays on its turn and catches a player who forgot to call', () => {
    game(true);
    // let the bot have the turn
    for (let i = 0; i < 20 && env.match().players[env.match().current]!.name.startsWith('Bot') === false; i++) {
      const m = env.match();
      const conn = m.players[m.current]!.name === 'Host' ? 'h' : 'g';
      env.send(conn, { t: 'fbAction', action: m.drawn !== null ? { type: 'pass', seq: m.seq } : { type: 'draw', seq: m.seq } });
    }
    const before = env.match().seq;
    env.advance(DELAYS.fbBot + 20_000); // it waits for the table animations first
    expect(env.match().seq).toBeGreaterThan(before);

    // the host forgets to call: rig the state, the bot catches after fbCatch
    const room = (env.mgr as unknown as { rooms: Map<string, { match: State }> }).rooms.get(env.code())!;
    const host = room.match.players.find((p) => p.name === 'Host')!;
    host.hand = host.hand.slice(0, 1);
    host.exposed = true;
    (room as unknown as { busyUntil: number }).busyUntil = 0;
    // the rigged state changed without an action: reschedule by hand
    (env.mgr as unknown as { modules: { farbblitz: { schedule(r: unknown): void } } }).modules.farbblitz.schedule(room);
    env.advance(DELAYS.fbCatch);
    const after = env.match().players.find((p) => p.name === 'Host')!;
    expect(after.hand.length).toBe(3);
    expect(after.exposed).toBe(false);
  });

  it('whoever forgot to call has a moment before anybody can catch them', () => {
    game(false);
    const room = (env.mgr as unknown as { rooms: Map<string, { match: State; busyUntil: number }> }).rooms.get(env.code())!;
    const m = room.match;
    const cur = m.players[m.current]!;
    const [me, other] = cur.name === 'Host' ? ['h', 'g'] : ['g', 'h'];
    // two cards left, one of them certainly playable
    const color = m.activeColor;
    cur.hand = [{ id: 901, kind: 'num', n: 2, color }, { id: 902, kind: 'num', n: 3, color }];
    room.busyUntil = 0;
    env.send(me, { t: 'fbAction', action: { type: 'play', seq: m.seq, card: 901 } });
    const shown = () => env.last(other).game!.players.find((p) => p.id === cur.id)!.exposed;
    expect(env.match().players.find((p) => p.id === cur.id)!.exposed).toBe(true);
    expect(shown()).toBe(false);
    env.send(other, { t: 'fbAction', action: { type: 'catch', target: cur.id } });
    expect(env.match().players.find((p) => p.id === cur.id)!.hand).toHaveLength(1);
    env.advance(DELAYS.fbCallGrace + 20_000);
    expect(shown()).toBe(true);
    env.send(other, { t: 'fbAction', action: { type: 'catch', target: cur.id } });
    expect(env.match().players.find((p) => p.id === cur.id)!.hand).toHaveLength(3);
  });

  it('play again after the game is over', () => {
    game(false);
    const room = (env.mgr as unknown as { rooms: Map<string, { match: State }> }).rooms.get(env.code())!;
    room.match = { ...room.match, phase: 'gameOver' };
    env.send('h', { t: 'start' });
    expect(env.match().phase).toBe('playing');
    expect(env.last('g').game!.hand).toHaveLength(7);
  });
});
