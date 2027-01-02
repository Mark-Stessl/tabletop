import { describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { wkPlaces } from '../places';
import { createRng } from '../stadtgold/rng';
import { RoomManager } from './rooms';

type WkMsg = Extract<ServerMessage, { t: 'wkState' }>;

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
  const last = (connId: string) => sent.filter((s) => s.connId === connId && s.msg.t === 'wkState').at(-1)!.msg as WkMsg;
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
  e.send('a', { t: 'create', name: 'Anna', game: 'wolkenkurbel' });
  return e.last('a').room.code;
}

describe('wolkenkurbel room', () => {
  it('seats six, swaps a figure with a bot and keeps the figure of a person', () => {
    const e = env();
    const code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    e.send('a', { t: 'addBot' });
    const [anna, ben, bot] = e.last('a').seats;
    e.send('a', { t: 'wkFigure', f: 1 });
    expect(e.error('a')).toMatchObject({ code: 'ILLEGAL_MOVE' });
    e.send('a', { t: 'wkFigure', f: 2 });
    expect(e.last('b').seats.map((s) => s.color)).toEqual([bot!.color, ben!.color, anna!.color]);
    for (let i = 0; i < 3; i++) e.send('a', { t: 'addBot' });
    e.send('c', { t: 'join', code, name: 'c' });
    expect(e.error('c')).toMatchObject({ code: 'ROOM_FULL' });
  });

  it('shows everybody their own hand only and takes moves from the player on turn', () => {
    const e = env();
    const code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    e.send('a', { t: 'start' });
    const [a, b] = [e.last('a').game!, e.last('b').game!];
    expect([a.hand.length, b.hand.length]).toEqual([2, 2]);
    expect(JSON.stringify(a.players)).not.toContain('hand');
    const [on, off] = a.current === a.me ? ['a', 'b'] : ['b', 'a'];
    e.send(off, { t: 'wkAction', action: { seq: 0, type: 'roll' } });
    expect(e.error(off)).toMatchObject({ code: 'ILLEGAL_MOVE' });
    e.send(on, { t: 'wkAction', action: { seq: 0, type: 'roll' } });
    expect(e.last('a').game!.seq).toBe(1);
    e.send(on, { t: 'wkAction', action: { seq: 1, type: 'play', card: 'x' } as never });
    expect(e.error(on)).toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('lets bots play to the end, and one takes over for a player who is gone', () => {
    const e = env();
    const code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    for (let i = 0; i < 4; i++) e.send('a', { t: 'addBot' });
    e.send('a', { t: 'start' });
    e.mgr.handleDisconnect('b');
    // Anna rolls whenever it is her turn, Ben's seat goes on without him
    for (let i = 0; i < 4000 && e.last('a').game!.phase === 'play'; i++) {
      const g = e.last('a').game!;
      if (g.current === g.me) {
        const seq = g.seq;
        const k = g.ask?.kind;
        e.send('a', { t: 'wkAction', action: k === 'draw' ? { seq, type: 'take' } : k === 'pick' ? { seq, type: 'pick', i: 1 } : k === 'chute' ? { seq, type: 'chute', open: false } : { seq, type: 'roll' } });
      } else e.advance(5000);
    }
    const m = e.last('a');
    expect(m.game!.phase).toBe('gameOver');
    const places = wkPlaces(m.game!, m.seats)!;
    expect(places).toHaveLength(6);
    expect(places.find((p) => p[1] === 1)![0]).toBe(m.game!.winner);
    e.send('a', { t: 'start' });
    expect(e.last('a').game!.seq).toBe(0);
  });
});

describe('Wolkenkurbel: the map', () => {
  it('only the host picks it, only in the lobby, and it stays with the room', () => {
    const e = env();
    const code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    e.send('b', { t: 'wkMap', ship: true });
    expect(e.last('a').ship).toBe(false);
    e.send('a', { t: 'wkMap', ship: true });
    expect(e.last('b').ship).toBe(true);
    e.send('a', { t: 'start' });
    e.send('a', { t: 'wkMap', ship: false });
    expect(e.last('b')).toMatchObject({ ship: true, game: { current: expect.any(Number) } });
    const copy = e.mgr.exportRoom(code)!;
    expect(copy.wk!.ship).toBe(true);
    const other = env();
    other.mgr.importRoom(copy);
    expect(other.mgr.exportRoom(code)!.wk!.ship).toBe(true);
  });
});
