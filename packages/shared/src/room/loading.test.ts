import { describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { RoomManager } from './rooms';

function setup(loadTimeoutMs = 30_000) {
  let now = 0;
  let next = 1;
  let ids = 0;
  let timers: { id: number; at: number; fn: () => void }[] = [];
  const sent: { connId: string; msg: ServerMessage }[] = [];
  const mgr = new RoomManager((connId, msg) => sent.push({ connId, msg }), {
    loadTimeoutMs,
    randomId: (b) => `${b === 8 ? 'p' : 's'}${++ids}`,
    randomIndex: () => 1,
    rollDie: () => 3,
    now: () => now,
    setTimeout: (fn, ms) => (timers.push({ id: next, at: now + ms, fn }), next++),
    clearTimeout: (h) => (timers = timers.filter((t) => t.id !== h)),
  });
  const send = (connId: string, msg: ClientMessage) => mgr.handleMessage(connId, JSON.stringify(msg));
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
  const room = () => {
    for (let i = sent.length - 1; i >= 0; i--) {
      const m = sent[i]!.msg;
      if ('room' in m) return m.room;
    }
    throw new Error('no room');
  };
  send('a', { t: 'create', name: 'Mark', game: 'hoppel' });
  send('b', { t: 'join', code: room().code, name: 'Anna' });
  send('a', { t: 'addBot' });
  send('a', { t: 'start' });
  return { mgr, send, advance, room, timers: () => timers };
}

describe('a match waits until every table is loaded', () => {
  it('lists who is missing and starts no timer until all said ready', () => {
    const e = setup();
    expect(e.room().loading).toHaveLength(2);
    expect(e.timers()).toHaveLength(1); // only the give-up timer
    e.send('a', { t: 'ready' });
    expect(e.room().loading).toHaveLength(1);
    e.send('b', { t: 'ready' });
    expect(e.room().loading).toBeUndefined();
  });

  it('does not wait for somebody who left', () => {
    const e = setup();
    e.send('a', { t: 'ready' });
    e.mgr.handleDisconnect('b');
    expect(e.room().loading).toBeUndefined();
  });

  it('gives up after the timeout', () => {
    const e = setup();
    e.advance(30_000);
    expect(e.room().loading).toBeUndefined();
  });
});
