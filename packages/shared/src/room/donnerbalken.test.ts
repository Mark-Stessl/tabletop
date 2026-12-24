import { describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { dbPlaces } from '../places';
import { createRng } from '../stadtgold/rng';
import { RoomManager } from './rooms';

type DbMsg = Extract<ServerMessage, { t: 'dbState' }>;

function env() {
  let now = 0;
  let next = 1;
  let ids = 0;
  let timers: { id: number; at: number; fn: () => void }[] = [];
  const sent: { connId: string; msg: ServerMessage }[] = [];
  const mgr = new RoomManager((connId, msg) => sent.push({ connId, msg }), {
    randomId: (b) => `${b === 8 ? 'p' : 's'}${++ids}`,
    randomIndex: () => 1,
    now: () => now,
    setTimeout: (fn, ms) => {
      timers.push({ id: next, at: now + ms, fn });
      return next++;
    },
    clearTimeout: (h) => {
      timers = timers.filter((t) => t.id !== h);
    },
    sgRng: () => createRng(7),
  });
  const send = (connId: string, msg: ClientMessage) => mgr.handleMessage(connId, JSON.stringify(msg));
  const last = (connId: string) => sent.filter((s) => s.connId === connId && s.msg.t === 'dbState').at(-1)!.msg as DbMsg;
  const error = (connId: string) => sent.filter((s) => s.connId === connId && s.msg.t === 'error').at(-1)?.msg;
  const advance = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const t = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!t) break;
      timers = timers.filter((x) => x !== t);
      now = t.at;
      t.fn();
    }
    now = end;
  };
  return { mgr, send, last, error, advance, sent };
}

function room(e: ReturnType<typeof env>) {
  e.send('a', { t: 'create', name: 'Anna', game: 'donnerbalken' });
  return e.last('a').room.code;
}

describe('donnerbalken room', () => {
  it('seats four at most, each in their own colour', () => {
    const e = env();
    const code = room(e);
    for (const c of ['b', 'c', 'd']) e.send(c, { t: 'join', code, name: c });
    expect(new Set(e.last('a').seats.map((s) => s.color)).size).toBe(4);
    e.send('e', { t: 'join', code, name: 'e' });
    expect(e.error('e')).toMatchObject({ code: 'ROOM_FULL' });
  });

  it('shows everybody their own hand only and takes moves from the player on turn', () => {
    const e = env();
    const code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    e.send('a', { t: 'start' });
    const a = e.last('a').game!;
    const b = e.last('b').game!;
    expect(a.hand).toHaveLength(3);
    expect(b.hand).toHaveLength(3);
    expect(a.hand).not.toEqual(b.hand);
    const [on, off] = a.current === a.me ? ['a', 'b'] : ['b', 'a'];
    e.send(off, { t: 'dbAction', action: { seq: a.seq, type: 'bell' } });
    expect(e.error(off)).toMatchObject({ code: 'ILLEGAL_MOVE' });
    e.send(on, { t: 'dbAction', action: { seq: a.seq, type: 'bell' } });
    expect(e.last('a').game!.current).not.toBe(a.current);
  });

  it('plays a whole evening against a bot', () => {
    const e = env();
    room(e);
    e.send('a', { t: 'addBot' });
    e.send('a', { t: 'start' });
    for (let i = 0; i < 200 && e.last('a').game!.phase !== 'gameOver'; i++) {
      const g = e.last('a').game!;
      if (g.current === g.me) e.send('a', { t: 'dbAction', action: { seq: g.seq, type: 'bell' } });
      e.advance(10_000);
    }
    const msg = e.last('a');
    expect(msg.game!.phase).toBe('gameOver');
    expect(dbPlaces(msg.game!, msg.seats)).toHaveLength(2);
  });
});

describe('donnerbalken ghost hand', () => {
  const points = (e: ReturnType<typeof env>, conn: string) => e.sent.filter((s) => s.connId === conn && s.msg.t === 'dbPoint').map((s) => s.msg);

  it('passes on what the player on turn points at, to the others only', () => {
    const e = env();
    const code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    e.send('a', { t: 'start' });
    const g = e.last('a').game!;
    const [on, off] = g.current === g.me ? ['a', 'b'] : ['b', 'a'];
    e.send(off, { t: 'dbPoint', on: { k: 'guest', i: 1 } });
    expect(points(e, on)).toEqual([]);
    e.send(on, { t: 'dbPoint', on: { k: 'guest', i: 1 } });
    e.send(on, { t: 'dbPoint', on: { k: 'bell', i: 0 } }); // too soon
    e.advance(100);
    e.send(on, { t: 'dbPoint', on: { k: 'guest', i: 99 } });
    e.send(on, { t: 'dbPoint', on: null });
    expect(points(e, off)).toMatchObject([{ on: { k: 'guest', i: 1 }, click: false }, { on: null }]);
    expect(points(e, on)).toEqual([]);
  });

  it('shows the hand of a bot on its way to the move', () => {
    const e = env();
    room(e);
    e.send('a', { t: 'addBot' });
    e.send('a', { t: 'start' });
    const g = e.last('a').game!;
    if (g.current === g.me) e.send('a', { t: 'dbAction', action: { seq: g.seq, type: 'bell' } });
    e.advance(30_000);
    const seen = points(e, 'a');
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(seen.some((m) => m.t === 'dbPoint' && m.click)).toBe(true);
  });
});
