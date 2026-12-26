import { factions, diceCount, income, yieldPoints } from '../krone';
import { describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { krPlaces } from '../places';
import { createRng } from '../stadtgold/rng';
import { RoomManager } from './rooms';

type KrMsg = Extract<ServerMessage, { t: 'krState' }>;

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
  const last = (connId: string) => sent.filter((s) => s.connId === connId && s.msg.t === 'krState').at(-1)!.msg as KrMsg;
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
  e.send('a', { t: 'create', name: 'Anna', game: 'krone' });
  return e.last('a').room.code;
}

import { botAction, colors, createGame, applyAction, rank, reachable, map, distance } from '../krone';
describe('Krone room', () => {
  it('seats six different realms and protects other seats and orders', () => {
    const e = env(),
      code = room(e);
    e.send('a', { t: 'krFaction', f: 4 });
    for (const c of ['b', 'c', 'd', 'e', 'f', 'g']) e.send(c, { t: 'join', code, name: c });
    expect(e.error('g')).toMatchObject({ code: 'ROOM_FULL' });
    expect(new Set(e.last('a').seats.map((v) => v.color)).size).toBe(6);
    e.send('b', { t: 'krFaction', f: 4 });
    expect(e.error('b')).toMatchObject({ code: 'ILLEGAL_MOVE' });
    e.send('a', { t: 'start' });
    const s = e.last('a').game!;
    expect(s.players[0].f).toBe(4);
    expect(s.players[1].guard).toBe(-1);
    expect(e.last('b').game!.players[1].guard).toBeGreaterThanOrEqual(0);
    const actor = 'abcdef'[s.current];
    const cmd = { t: 'krAction', action: { seq: 0, type: 'end', plan: 1 } } as const;
    e.send('abcdef'[(s.current + 1) % 6], cmd);
    expect(e.last('a').game!.seq).toBe(0);
    e.send(actor, cmd);
    expect(e.last('a').game!.seq).toBe(1);
    expect(e.mgr.exportRoom(code)?.kr?.game?.seq).toBe(1);
  });
  it('can finish with five bots and reports all places', () => {
    const e = env();
    room(e);
    for (let i = 0; i < 5; i++) e.send('a', { t: 'addBot' });
    e.send('a', { t: 'krFaction', f: 5 });
    e.send('a', { t: 'start' });
    for (let i = 0; i < 200; i++) {
      const s = e.last('a').game!;
      if (s.phase === 'gameOver') break;
      if (s.current === 0) e.send('a', { t: 'krAction', action: botAction(s) });
      e.advance(100000);
    }
    const v = e.last('a');
    expect(v.game!.phase).toBe('gameOver');
    expect(krPlaces(v.game!, v.seats)).toHaveLength(6);
  });
});
describe('Krone pace', () => {
  it('gives the table time to show each move, less when the host wants short fights', () => {
    const moves = (brisk: boolean) => {
      const e = env();
      room(e);
      for (let i = 0; i < 3; i++) e.send('a', { t: 'addBot' });
      e.send('a', { t: 'krPace', brisk });
      e.send('a', { t: 'start' });
      if (e.last('a').game!.current === 0) e.send('a', { t: 'krAction', action: { seq: 0, type: 'end', plan: 0 } });
      const from = e.last('a').game!.seq;
      e.advance(1_000);
      expect(e.last('a').game!.seq).toBe(from);
      e.advance(20_000);
      return e.last('a').game!.seq - from;
    };
    expect(moves(false)).toBeGreaterThan(1);
    expect(moves(true)).toBeGreaterThanOrEqual(moves(false));
  });
});
describe('Krone absence', () => {
  it('lets a bot play for a player who is gone for 30 seconds, and hands the seat back', () => {
    const e = env(),
      code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    const me = e.sent.filter((s) => s.connId === 'b' && s.msg.t === 'welcome').at(-1)!.msg as Extract<ServerMessage, { t: 'welcome' }>;
    e.send('a', { t: 'start' });
    if (e.last('a').game!.current === 0) e.send('a', { t: 'krAction', action: { seq: 0, type: 'end', plan: 0 } });
    const seq = e.last('a').game!.seq;
    e.mgr.handleDisconnect('b');
    e.advance(29_000);
    expect(e.last('a').seats[1].away).toBeFalsy();
    expect(e.last('a').game!.seq).toBe(seq);
    e.advance(2_000);
    expect(e.last('a').seats[1].away).toBe(true);
    expect(e.last('a').game!.seq).toBeGreaterThan(seq);
    e.advance(90_000);
    const s = e.last('a').game!;
    expect(s.current).toBe(0);
    e.send('b2', { t: 'rejoin', code, playerId: me.playerId, secret: me.secret });
    expect(e.last('a').seats[1]).toMatchObject({ connected: true, away: false });
  });
});
describe('Krone rules', () => {
  it('makes the unclaimed crown seat a fortress that recovers', () => {
    let kills = 0;
    const runs = 400;
    for (let k = 1; k <= runs; k++) {
      const r = createRng(k);
      let s = createGame(seats, r);
      s.current = 1;
      s.tiles[1] = { owner: 1, n: 17, fort: false };
      for (let j = 0; j < 3; j++) {
        const n = s.tiles[1].n - 1;
        s = applyAction(s, '1', { seq: s.seq, type: 'march', from: 1, to: 0, n, plan: 2 }, r)!;
        expect(s.battle!.dd).toHaveLength(5);
      }
      kills += 30 - s.tiles[0].n;
    }
    // sixteen archers used to fell half the guard in one turn
    expect(kills / runs).toBeGreaterThan(4);
    expect(kills / runs).toBeLessThan(9);
    const r = createRng(3),
      s = createGame(seats, r);
    s.tiles[0].n = 20;
    s.current = (s.first + 5) % 6;
    const q = applyAction(s, s.players[s.current].id, { seq: 0, type: 'end', plan: 0 }, r)!;
    expect(q.round).toBe(2);
    expect(q.tiles[0].n).toBe(22);
  });
  const seats = colors.map((color, i) => ({ color, id: String(i), name: 'Hero ' + i }));
  it('rejects stale, impossible and forged orders without mutating state', () => {
    const r = createRng(7),
      s = createGame(seats, r),
      before = JSON.stringify(s),
      p = s.players[s.current],
      from = p.home;
    for (const a of [
      { seq: -1, type: 'recruit', from },
      { seq: 0, type: 'march', from, to: 0, n: 1, plan: 0 },
      { seq: 0, type: 'end', plan: -1 },
      { seq: 0, type: 'march', from, to: reachable(s, from)[0], n: 5, plan: 0 },
      { seq: 0, type: 'fort', from: -1 },
    ] as const)
      expect(applyAction(s, p.id, a, r)).toBeNull();
    expect(JSON.stringify(s)).toBe(before);
  });
  it('closes the map and limits flight to a single mountain crossing', () => {
    const s = createGame(seats, createRng(1));
    s.current = 5;
    expect(map).toHaveLength(61);
    const h = s.players[5].home,
      far = reachable(s, h).filter((i) => distance(i, h) === 2);
    expect(far.length).toBeGreaterThan(0);
    s.ap = 1;
    expect(reachable(s, h).every((i) => distance(i, h) === 1)).toBe(true);
  });

  it('counts each levy once and removes the city yield on siege even if defenders hold', () => {
    const r = createRng(1),
      s = createGame(seats, r);
    s.current = s.first = 0;
    for (const m of map) if (['Ebene', 'Dorf'].includes(m.terrain)) s.tiles[m.i].owner = 1;
    const q = applyAction(s, '0', { seq: 0, type: 'end', plan: 0 }, r)!;
    expect(q.pool).toBe(5);
    const to = 20;
    const built = applyAction(q, '1', { seq: q.seq, type: 'fort', from: to }, r)!;
    expect(income(built, 1)).toBe(income(q, 1) + 1);
    built.current = 0;
    built.tiles[to].n = 10;
    const from = map.find((m) => distance(m.i, to) === 1)!.i;
    built.tiles[from] = { owner: 0, n: 4, fort: false };
    const attacked = applyAction(built, '0', { seq: built.seq, type: 'march', from, to, n: 2, plan: 2 }, r)!;
    expect(attacked.tiles[to].owner).toBe(1);
    expect(yieldPoints(attacked, to)).toBe(0);
  });
  it('allows one free forest fort with no orders left', () => {
    const r = createRng(1),
      s = createGame(seats, r);
    s.current = 0;
    s.ap = 0;
    s.tiles[1].owner = s.tiles[2].owner = 0;
    const q = applyAction(s, '0', { seq: 0, type: 'fort', from: 1 }, r)!;
    expect(q.tiles[1].fort).toBe(true);
    expect(applyAction(q, '0', { seq: 1, type: 'fort', from: 2 }, r)).toBeNull();
  });
  it('grants a mountain block only to an occupying army', () => {
    const r = createRng(1),
      s = createGame(seats, r);
    s.current = 0;
    s.players[3].guard = 1;
    const to = 7,
      from = 1;
    s.tiles[from] = { n: 5, owner: 0, fort: false };
    for (const owner of [-1, 3]) {
      s.tiles[to] = { n: 2, owner, fort: false };
      const q = applyAction(s, '0', { seq: 0, type: 'march', from, to, n: 2, plan: 0 }, { ...r, int: () => 1 })!;
      expect(q.battle?.detail?.blocks).toBe(owner < 0 ? 2 : 3);
    }
  });
  it('includes the last coast, six homes and a non-stacking village levy', () => {
    const r = createRng(1),
      s = createGame(seats, r);
    expect(new Set(map.map((m) => m.name)).size).toBe(61);
    expect(new Set(map.map((m) => m.q + ',' + m.r)).size).toBe(61);
    for (const p of s.players) expect(map[p.home].name).toBe(factions[p.f][2]);
    s.current = 0;
    s.first = 0;
    for (const t of map.filter((m) => m.terrain === 'Dorf')) s.tiles[t.i].owner = 1;
    const next = applyAction(s, s.players[0].id, { seq: 0, type: 'end', plan: 0 }, r)!;
    expect(next.pool).toBe(4);
    s.tiles[60] = { owner: 0, n: 2, fort: false };
    expect(applyAction(s, s.players[0].id, { seq: 0, type: 'fort', from: 60 }, r)?.tiles[60].fort).toBe(true);
    expect(applyAction(s, s.players[0].id, { seq: 0, type: 'fort', from: 61 }, r)).toBeNull();
  });
  it('splits reinforcements without issuing an attack or spending orders', () => {
    const r = createRng(7),
      s = createGame(seats, r),
      p = s.players[s.current],
      from = p.home;
    const add = { seq: 0, type: 'recruit', from, n: 1 } as const;
    const q = applyAction(s, p.id, add, r)!;
    expect(q.ap).toBe(s.ap);
    expect(q.pool).toBe(s.pool - 1);
    expect(q.tiles[from].n).toBe(s.tiles[from].n + 1);
    expect(q.battle).toBeNull();
    for (const n of [0, 1.5, -1, 50]) expect(applyAction(s, p.id, { ...add, n }, r)).toBeNull();
  });
  it('previews the same dice that the host rolls for each realm', () => {
    for (let i = 0; i < 6; i++) {
      const r = createRng(2),
        s = createGame(seats, r);
      s.current = i;
      const from = s.players[i].home;
      for (const to of reachable(s, from)) {
        for (const n of [1, 2, 3, 4]) {
          const q = applyAction(s, s.players[i].id, { seq: 0, type: 'march', from, to, n, plan: 0 }, r)!;
          expect([q.battle!.ad.length, q.battle!.dd.length]).toEqual(diceCount(i, to, n, s.tiles[to].n));
        }
      }
    }
  });
  it('resolves a blocked blow, a hit and occupation with the survivors', () => {
    const r = createRng(1),
      s = createGame(seats, r);
    s.current = 0;
    const from = s.players[0].home,
      to = reachable(s, from)[0];
    s.tiles[to] = { n: 1, owner: 3, fort: false };
    s.players[3].guard = 0;
    const rolls = [0, 0, 1];
    const q = applyAction(s, '0', { seq: 0, type: 'march', from, to, n: 2, plan: 0 }, { ...r, int: () => rolls.shift()! })!;
    expect(q.battle).toMatchObject({
      blocked: 2,
      kills: 1,
      taken: true,
      detail: { hits: 3, blocks: 2, retaliation: 0, cover: 0 },
    });
    expect(q.tiles[to]).toMatchObject({ n: 2, owner: 0 });
    expect(q.tiles[from].n).toBe(3);
  });
  it('lets nobody strike back once the last defender has fallen', () => {
    const strike = (defenders: number) => {
      const r = createRng(1),
        s = createGame(seats, r);
      s.current = 0;
      const from = s.players[0].home,
        to = reachable(s, from)[0];
      s.tiles[from] = { ...s.tiles[from], n: 5 };
      s.tiles[to] = { n: defenders, owner: 3, fort: false };
      s.players[3].guard = 2;
      // two blades and two arrows against nothing but blades, which would all hit back
      const rolls = [0, 0, 2, 2, 0, 0, 0];
      return applyAction(s, '0', { seq: 0, type: 'march', from, to, n: 4, plan: 0 }, { ...r, int: () => rolls.shift() ?? 0 })!.battle!;
    };
    expect(strike(2)).toMatchObject({ kills: 2, lost: 0, taken: true, detail: { retaliation: 0 } });
    const held = strike(9);
    expect(held.kills).toBeLessThan(9);
    expect(held.detail!.retaliation).toBeGreaterThan(0);
    expect(held.lost).toBeGreaterThan(0);
  });
  it('completes deterministic games for each table size without ghost armies', () => {
    for (let n = 2; n <= 6; n++)
      for (let seed = 1; seed <= 10; seed++) {
        const r = createRng(seed);
        let s = createGame(r.shuffle(seats).slice(0, n), r);
        while (s.seq < 301 && s.phase === 'play') {
          s = applyAction(s, s.players[s.current].id, botAction(s), r)!;
          // the unclaimed crown seat alone starts with 30 guards
          if (!s || s.tiles.some((t, i) => t.n < 0 || t.n > (i === 0 && t.owner < 0 ? 30 : 20) || (!t.n && t.owner !== -1)))
            throw Error('invalid board');
        }
        expect(s.phase).toBe('gameOver');
        expect(rank(s, 0)).toBeGreaterThan(0);
      }
  });
});
