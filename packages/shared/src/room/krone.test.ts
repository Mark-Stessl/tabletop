import { berths, castLots, factions, fortCost, fortMen, classic, cityMen, diceCount, homesOpen, income, levy, marchMax, maxMen, movable, moveMax, route, sevenIsles, yieldPoints } from '../krone';
import { describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { krOutPlaces, krPlaces } from '../places';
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

import { boardOf, botAction, colors, createGame, applyAction, linked, rank, reachable } from '../krone';
const { map, adjacent, distance, target } = boardOf(classic);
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
describe('Krone island', () => {
  it('lets the host choose the map, and a rematch keeps it', () => {
    const e = env(),
      code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    expect(e.last('b')).toMatchObject({ lands: classic });
    e.send('b', { t: 'krLands', isles: true });
    expect(e.last('b').lands).toEqual(classic);
    e.send('a', { t: 'krLands', isles: true });
    expect(e.last('b').lands).toEqual(sevenIsles);
    e.send('a', { t: 'start' });
    expect(e.last('b').game!.lands).toEqual(sevenIsles);
    e.send('a', { t: 'krLands', isles: false });
    expect(e.last('b').lands).toEqual(sevenIsles);
    const copy = e.mgr.exportRoom(code)!;
    expect(copy.kr).toMatchObject({ lands: sevenIsles });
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
  it('lets a bot play for a player who is gone for 45 seconds, and hands the seat back', () => {
    const e = env(),
      code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    const me = e.sent.filter((s) => s.connId === 'b' && s.msg.t === 'welcome').at(-1)!.msg as Extract<ServerMessage, { t: 'welcome' }>;
    e.send('a', { t: 'start' });
    if (e.last('a').game!.current === 0) e.send('a', { t: 'krAction', action: { seq: 0, type: 'end', plan: 0 } });
    const seq = e.last('a').game!.seq;
    e.mgr.handleDisconnect('b');
    e.advance(44_000);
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
  it('throws dice for the first turn: the highest begins and equals throw again', () => {
    const row = (list: number[]) => ({ ...createRng(1), int: () => list.shift()! });
    expect(castLots(3, row([2, 6, 5]))).toEqual({ first: 1, start: [[2, 6, 5]] });
    // two sixes: only those two throw again, twice in a row here
    expect(castLots(4, row([6, 1, 6, 3, 4, 4, 2, 5]))).toEqual({ first: 2, start: [[6, 1, 6, 3], [4, 0, 4, 0], [2, 0, 5, 0]] });
    // a die that always shows the same does not go on for ever
    expect(castLots(2, { ...createRng(1), int: () => 3 }).start).toHaveLength(9);
    const wins = [0, 0, 0, 0, 0, 0];
    for (let k = 1; k <= 1200; k++) {
      const s = createGame(seats, createRng(k));
      expect(s.current).toBe(s.first);
      const last = s.start!.at(-1)!;
      expect(last[s.first]).toBe(Math.max(...last));
      wins[s.first]++;
    }
    for (const n of wins) expect(n).toBeGreaterThan(140);
  });
  it('lets the table read the dice before a bot moves', () => {
    const e = env();
    room(e);
    for (let i = 0; i < 5; i++) e.send('a', { t: 'addBot' });
    e.send('a', { t: 'start' });
    const { start, current } = e.last('a').game!;
    expect(e.last('a').game!.start!.length).toBeGreaterThan(0);
    e.advance(1400 + 3600 * start!.length);
    expect(e.last('a').game!.seq).toBe(0);
    e.advance(400);
    expect(e.last('a').game!.seq).toBe(current ? 1 : 0);
  });
  it('guards the capitals nobody plays with ten men', () => {
    const s = createGame(seats.slice(0, 3), createRng(5)),
      homes = map.filter((m) => m.terrain === 'Burg').map((m) => s.tiles[m.i]);
    expect(homes.filter((t) => t.owner < 0).map((t) => t.n)).toEqual([10, 10, 10]);
    expect(homes.filter((t) => t.owner >= 0).map((t) => t.n)).toEqual([5, 5, 5]);
  });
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
    // a city takes four men, and one has to stay
    q.tiles[to].n = cityMen;
    expect(applyAction(q, '1', { seq: q.seq, type: 'fort', from: to }, r)).toBeNull();
    q.tiles[to].n = cityMen + 2;
    const built = applyAction(q, '1', { seq: q.seq, type: 'fort', from: to }, r)!;
    expect(built.tiles[to].n).toBe(2);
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
    s.tiles[2].owner = s.tiles[4].owner = 0;
    const q = applyAction(s, '0', { seq: 0, type: 'fort', from: 2 }, r)!;
    expect(q.tiles[2].fort).toBe(true);
    expect(applyAction(q, '0', { seq: 1, type: 'fort', from: 4 }, r)).toBeNull();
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
          expect([q.battle!.ad.length, q.battle!.dd.length]).toEqual(diceCount(s, to, n));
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
      detail: { hits: 3, blocks: 2, cover: 0 },
    });
    expect(q.tiles[to]).toMatchObject({ n: 2, owner: 0 });
    expect(q.tiles[from].n).toBe(3);
  });
  it('lets both sides strike at once, so the fallen still land their blows', () => {
    const strike = (defenders: number, attackers = 4) => {
      const r = createRng(1),
        s = createGame(seats, r);
      s.current = 0;
      const from = s.players[0].home,
        to = reachable(s, from)[0];
      s.tiles[from] = { ...s.tiles[from], n: 5 };
      s.tiles[to] = { n: defenders, owner: 3, fort: false };
      s.players[3].guard = 2;
      // two blades and two arrows against nothing but blades, which would all hit back
      const rolls = [...[0, 0, 2, 2].slice(0, attackers), 0, 0, 0];
      return applyAction(s, '0', { seq: 0, type: 'march', from, to, n: attackers, plan: 0 }, { ...r, int: () => rolls.shift() ?? 0 })!.battle!;
    };
    // two blades and the sortie against four men without a shield: one is left to move in
    expect(strike(2)).toMatchObject({ kills: 2, lost: 3, taken: true, detail: { retaliation: 3 } });
    // whoever loses his last man as well leaves the land empty
    expect(strike(2, 3)).toMatchObject({ kills: 2, lost: 3, taken: false });
    const held = strike(9);
    expect(held.kills).toBeLessThan(9);
    expect(held.detail!.retaliation).toBeGreaterThan(0);
    expect(held.lost).toBeGreaterThan(0);
  });
  it('keeps the same order every round, so nobody plays twice in a row', () => {
    const r = createRng(5);
    let s = createGame(seats.slice(0, 2), r);
    for (let k = 0; k < 8; k++) {
      const before = s.current;
      s = applyAction(s, s.players[before].id, { seq: s.seq, type: 'end', plan: 0 }, r)!;
      expect(s.current).toBe(1 - before);
    }
    expect(s.round).toBe(5);
  });
  it('ends when somebody has the splinters, not after a number of rounds', () => {
    const r = createRng(5);
    let s = createGame(seats.slice(0, 2), r);
    for (let k = 0; k < 40; k++) s = applyAction(s, s.players[s.current].id, { seq: s.seq, type: 'end', plan: 0 }, r)!;
    expect(s).toMatchObject({ phase: 'play', round: 21 });
    s.players[0].score = target;
    for (let k = 0; k < 2; k++) s = applyAction(s, s.players[s.current].id, { seq: s.seq, type: 'end', plan: 0 }, r) ?? s;
    expect(s.phase).toBe('gameOver');
  });
  it('lets the last Tempelritter of a shrine roll three dice', () => {
    const s = createGame(seats, createRng(1)),
      shrine = s.lands.indexOf('Schrein');
    for (const n of [1, 2]) {
      s.tiles[shrine].n = n;
      expect(diceCount(s, shrine, 1)[1]).toBe(3);
    }
    s.tiles[shrine] = { owner: 3, n: 1, fort: false };
    expect(diceCount(s, shrine, 1)[1]).toBe(1);
  });
  it('opens home castles in round five; the loser plays on until the last land is gone', () => {
    const r = createRng(1),
      s = createGame(seats, r),
      home = s.players[1].home,
      from = map.find((m) => distance(m.i, home) === 1)!.i;
    s.current = 0;
    s.tiles[from] = { owner: 0, n: 12, fort: false };
    s.tiles[1] = { owner: 1, n: 1, fort: false };
    s.round = homesOpen - 1;
    expect(reachable(s, from)).not.toContain(home);
    s.round = homesOpen;
    expect(reachable(s, from)).toContain(home);
    s.tiles[home].n = 1;
    const hit = { ...r, int: () => 0 };
    const q = applyAction(s, '0', { seq: 0, type: 'march', from, to: home, n: 6, plan: 0 }, hit)!;
    expect(q.tiles[home].owner).toBe(0);
    expect(yieldPoints(q, home)).toBe(1);
    expect(q.players[1].out).toBeUndefined();
    q.tiles[1] = { owner: 0, n: 1, fort: false };
    q.tiles[from].n = 5;
    // the next blow against anybody notices that nothing is left
    const other = reachable(q, from)[0];
    q.tiles[other].n = 1;
    const over = applyAction(q, '0', { seq: 1, type: 'march', from, to: other, n: 4, plan: 0 }, hit)!;
    expect(over.players[1].out).toBe(1);
    expect(krOutPlaces(over, [], '1')!.find(([id]) => id === '1')![1]).toBe(6);
    expect(krOutPlaces(over, [], '2')).toBeNull();
    let t = applyAction(over, '0', { seq: 2, type: 'end', plan: 0 }, r)!;
    expect(t.current).toBe(2);
  });
  it('moves troops through own land once a turn for free, later for an order to a neighbour', () => {
    const r = createRng(1),
      s = createGame(seats, r);
    s.current = 0;
    const home = s.players[0].home,
      a = adjacent[home].find((i) => adjacent[i].some((j) => distance(j, home) === 2))!,
      b = adjacent[a].find((j) => distance(j, home) === 2)!;
    s.tiles[a] = { owner: 0, n: 1, fort: false };
    s.tiles[b] = { owner: 0, n: 1, fort: false };
    s.tiles[home].n = 9;
    expect(movable(s, home).sort()).toEqual([a, b].sort());
    expect(route(s, home, b)).toHaveLength(3);
    const q = applyAction(s, '0', { seq: 0, type: 'move', from: home, to: b, n: 6 }, r)!;
    expect(q).toMatchObject({ ap: s.ap, moved: true });
    expect([q.tiles[home].n, q.tiles[b].n]).toEqual([3, 7]);
    expect(movable(q, home)).toEqual([a]);
    expect(applyAction(q, '0', { seq: 1, type: 'move', from: home, to: b, n: 1 }, r)).toBeNull();
    expect(applyAction(q, '0', { seq: 1, type: 'move', from: home, to: a, n: 1 }, r)!.ap).toBe(s.ap - 1);
  });
  it('sends ships between harbours, pays for every mine and hides one treasure in a ruin', () => {
    const r = createRng(1),
      s = createGame(seats, r),
      [h1, h2] = map.map((m) => m.i).filter((i) => s.lands[i] === 'Hafen');
    s.current = 0;
    s.tiles[h1] = { owner: 0, n: 5, fort: false };
    expect(reachable(s, h1)).toContain(h2);
    expect(applyAction(s, '0', { seq: 0, type: 'march', from: h1, to: h2, n: 4, plan: 0 }, r)!.ap).toBe(s.ap - 1);
    const pay = levy(s, 0);
    for (const m of map) if (s.lands[m.i] === 'Mine') s.tiles[m.i].owner = 0;
    expect(levy(s, 0)).toBe(pay + 3);
    const ruin = s.lands.indexOf('Ruine'),
      from = adjacent[ruin].find((i) => i)!;
    s.tiles[from] = { owner: 0, n: 9, fort: false };
    s.tiles[ruin].n = 1;
    const splinters = { ...r, int: (a: number, b: number) => (b === 1 ? 1 : a) };
    const q = applyAction(s, '0', { seq: 0, type: 'march', from, to: ruin, n: 6, plan: 0 }, splinters)!;
    expect(q.find).toMatchObject({ i: ruin, who: 0, what: 'splitter', n: 2 });
    expect(q.players[0].score).toBe(2);
    expect(q.tiles[ruin].loot).toBe(false);
    expect(applyAction(q, '0', { seq: 1, type: 'end', plan: 0 }, r)!.find).toBeNull();
  });
  it('extends mines, harbours and castles for men who stay there', () => {
    const r = createRng(1),
      s = createGame(seats, r),
      mine = classic.indexOf('Mine'),
      home = s.players[0].home;
    s.current = 0;
    s.tiles[mine] = { owner: 0, n: 5, fort: false };
    const before = levy(s, 0);
    const q = applyAction(s, '0', { seq: 0, type: 'fort', from: mine }, r)!;
    expect(q.tiles[mine]).toMatchObject({ n: 2, level: 1, fort: false });
    expect(q.ap).toBe(s.ap - 1);
    expect(levy(q, 0)).toBe(before + 1);
    // one building a turn, and three stages at most
    expect(applyAction(q, '0', { seq: q.seq, type: 'fort', from: home }, r)).toBeNull();
    s.tiles[mine].level = 3;
    expect(applyAction(s, '0', { seq: 0, type: 'fort', from: mine }, r)).toBeNull();
    // a castle costs two men first and six in the end, and grows a wall and a barracks in turn
    const costs = [0, 1, 2, 3, 4].map((level) => {
      s.tiles[home] = { owner: 0, n: 20, fort: false, level };
      return fortMen(s, home);
    });
    expect(costs).toEqual([2, 3, 4, 5, 6]);
    s.tiles[mine].level = 0;
    s.tiles[home].level = 5;
    expect(levy(s, 0)).toBe(before + 2);
    expect(applyAction(s, '0', { seq: 0, type: 'fort', from: home }, r)).toBeNull();
  });
  it('lets a castle hold by its stages, siege break two of them and the winner inherit one less', () => {
    const r = createRng(1),
      s = createGame(seats, r),
      to = s.players[1].home,
      from = adjacent[to][0];
    s.current = 0;
    s.round = homesOpen;
    s.tiles[from] = { owner: 0, n: 12, fort: false };
    s.tiles[to] = { owner: 1, n: 1, fort: false, level: 5 };
    s.players[1].guard = 1;
    const hit = (plan: number) => applyAction(s, '0', { seq: 0, type: 'march', from, to, n: 11, plan }, { ...r, int: () => 0 })!;
    expect(hit(0).battle!.detail).toMatchObject({ keep: 3, blocks: 3 });
    expect(hit(2).battle!.detail).toMatchObject({ keep: 1, blocks: 1 });
    expect(hit(0).tiles[to]).toMatchObject({ owner: 0, level: 4 });
  });
  it('loads only as many men on a ship as the harbour has room for', () => {
    const r = createRng(1),
      s = createGame(seats, r),
      [from, to] = map.filter((m) => m.terrain === 'Hafen').map((m) => m.i);
    s.current = 0;
    s.tiles[from] = { owner: 0, n: 20, fort: false };
    expect(marchMax(s, from, to)).toBe(berths[0]);
    expect(applyAction(s, '0', { seq: 0, type: 'march', from, to, n: berths[0] + 1, plan: 0 }, r)).toBeNull();
    s.tiles[from].level = 1;
    expect(marchMax(s, from, to)).toBe(berths[1]);
    s.tiles[to] = { owner: 0, n: 1, fort: false };
    expect(moveMax(s, from, to)).toBe(berths[1]);
    expect(applyAction(s, '0', { seq: 0, type: 'move', from, to, n: berths[1] + 1 }, r)).toBeNull();
    expect(applyAction(s, '0', { seq: 0, type: 'move', from, to, n: berths[1] }, r)?.tiles[to].n).toBe(1 + berths[1]);
  });
  it('lays seven islands: nine lands for each house, one bridge to the middle, ships to the others', () => {
    const b = boardOf(sevenIsles);
    expect(b.map).toHaveLength(91);
    expect(new Set(b.map.map((m) => m.name)).size).toBe(91);
    expect(new Set(b.map.map((m) => m.q + '/' + m.r)).size).toBe(91);
    expect(b.target).toBe(50);
    b.homes.forEach((home, f) => {
      expect(b.map[home]).toMatchObject({ terrain: 'Burg', name: factions[f][2] });
      const isle = b.map.slice(37 + 9 * f, 46 + 9 * f).map((m) => m.i);
      expect(isle.map((i) => sevenIsles[i])).toEqual(sevenIsles.slice(37, 46));
      // the only way off the island on foot is the bridge
      const off = isle.flatMap((i) => b.adjacent[i].filter((j) => !isle.includes(j)).map((j) => [j, i]));
      expect(off).toEqual([b.bridges[f]]);
      expect(b.map[off[0][0]].ring).toBe(3);
      const harbour = isle.find((i) => sevenIsles[i] === 'Hafen')!;
      expect(linked({ lands: sevenIsles } as never, harbour).filter((j) => !isle.includes(j))).toHaveLength(5);
    });
  });
  it('fills the middle with knights who come back every round but never leave it', () => {
    const r = createRng(4),
      b = boardOf(sevenIsles);
    let s = createGame(seats.slice(0, 2), r, sevenIsles);
    for (let i = 0; i < 37; i++) expect(s.tiles[i]).toMatchObject({ owner: -1, n: i ? b.garrison(i) : b.throneMen });
    // a castle nobody lives in keeps its ten guards
    expect(s.tiles[b.homes.find((h) => s.tiles[h].owner < 0)!].n).toBe(10);
    expect(diceCount(s, 20, 1)[1]).toBe(3);
    // dwarves wall in for free here too, but pay for mines and cities
    const dwarf = { ...s, players: s.players.map((p) => ({ ...p, f: 2 })) };
    expect(['Ebene', 'Mine', 'Dorf'].map((t) => fortCost(dwarf, sevenIsles.indexOf(t as never)))).toEqual([0, 1, 1]);
    s.tiles[20].n = 1;
    s.tiles[21] = { owner: -1, n: 0, fort: false };
    const outside = s.tiles.slice(37).map((t) => ({ ...t }));
    for (let k = 0; k < 2; k++) s = applyAction(s, s.players[s.current].id, { seq: s.seq, type: 'end', plan: 0 }, r)!;
    expect(s.round).toBe(2);
    expect([s.tiles[20].n, s.tiles[21].n, s.tiles[22].n]).toEqual([2, 1, b.garrison(22)]);
    expect(s.tiles.slice(37)).toEqual(outside);
  });
  it('gives humans their extra die for the first attack of a turn only', () => {
    const s = createGame(seats, createRng(3)),
      human = s.players.findIndex((p) => p.f === 0),
      to = s.tiles.findIndex((t, i) => i > 0 && t.owner < 0 && s.lands[i] === 'Ebene');
    s.current = human;
    expect(diceCount(s, to, 2)[0]).toBe(2);
    expect(diceCount(s, to, 4)[0]).toBe(5);
    s.attacked = true;
    expect(diceCount(s, to, 4)[0]).toBe(4);
  });
  it('lets a bot go on when every land at the front is full', () => {
    const r = createRng(5),
      s = createGame(seats, r);
    s.pool = 3;
    // a full harbour sends only a few men per ship, so it looked as if it needed more
    s.tiles[s.lands.indexOf('Hafen')] = { owner: s.current, n: maxMen, fort: false };
    s.tiles[s.players[s.current].home].n = maxMen;
    expect(applyAction(s, s.players[s.current].id, botAction(s), r)).not.toBeNull();
  });
  it('lets no house win most of the games between bots', () => {
    for (const lands of [classic, sevenIsles]) {
      const wins = [0, 0, 0, 0, 0, 0];
      for (let seed = 1; seed <= 150; seed++) {
        const r = createRng(seed * 101);
        let s = createGame(r.shuffle(seats), r, lands);
        while (s.seq < 2500 && s.phase === 'play') s = applyAction(s, s.players[s.current].id, botAction(s), r)!;
        const ranks = s.players.map((_, i) => rank(s, i));
        wins[s.players[ranks.indexOf(Math.max(...ranks))].f]++;
      }
      expect(Math.max(...wins)).toBeLessThan(150 * 0.36);
    }
  });
  it('completes deterministic games for each table size without ghost armies', () => {
    for (let n = 2; n <= 6; n++)
      for (let seed = 1; seed <= 10; seed++) {
        const r = createRng(seed);
        let s = createGame(r.shuffle(seats).slice(0, n), r, seed % 2 ? classic : sevenIsles);
        while (s.seq < 2500 && s.phase === 'play') {
          s = applyAction(s, s.players[s.current].id, botAction(s), r)!;
          if (!s || s.tiles.some((t, i) => t.n < 0 || t.n > maxMen || (!t.n && t.owner !== -1)))
            throw Error('invalid board');
        }
        expect(s.phase).toBe('gameOver');
        // whoever is knocked out ranks below zero, the winner never does
        expect(Math.max(...s.players.map((_, i) => rank(s, i)))).toBeGreaterThan(0);
      }
  });
});

describe('Krone conquest', () => {
  const seats = (n: number) => [...colors].slice(0, n).map((color, i) => ({ id: 'p' + i, name: 'p' + i, color }));
  it('is chosen by the host in the lobby and stays with the match', () => {
    const e = env(),
      code = room(e);
    e.send('b', { t: 'join', code, name: 'Ben' });
    e.send('b', { t: 'krMode', conquest: true });
    expect(e.last('b').conquest).toBe(false);
    e.send('a', { t: 'krMode', conquest: true });
    expect(e.last('b').conquest).toBe(true);
    e.send('a', { t: 'start' });
    expect(e.last('b').game!.conquest).toBe(true);
    e.send('a', { t: 'krMode', conquest: false });
    expect(e.last('b').conquest).toBe(true);
  });
  it('turns splinters into recruits', () => {
    const crown = createGame(seats(2), createRng(3)),
      war = createGame(seats(2), createRng(3), classic, true);
    for (const s of [crown, war]) s.tiles[0] = { owner: 0, n: 3, fort: false };
    expect(levy(war, 0) - levy(crown, 0)).toBe(income(war, 0));
    expect(income(war, 0)).toBeGreaterThan(3);
  });
  it('gives the order back to whoever takes a land from another house, and lets great armies hit harder', () => {
    let taken = 0;
    for (let seed = 0; seed < 40 && !taken; seed++) {
      const s = createGame(seats(2), createRng(seed), classic, true),
        from = s.players[s.current].home,
        to = adjacent[from][0];
      s.tiles[from].n = 40;
      s.tiles[to] = { owner: 1 - s.current, n: 1, fort: false };
      const next = applyAction(s, s.players[s.current].id, { seq: 0, type: 'march', from, to, n: 39, plan: 0 }, createRng(seed))!;
      expect(next.battle!.detail!.force).toEqual([8, 1]);
      if (!next.battle!.taken) continue;
      taken++;
      expect(next.ap).toBe(3);
    }
    expect(taken).toBe(1);
  });
  it('ends only when one house is left, and bots get there', () => {
    for (const n of [2, 4]) {
      const rng = createRng(n);
      let s = createGame(seats(n), rng, classic, true);
      for (let i = 0; i < 6000 && s.phase === 'play'; i++) s = applyAction(s, s.players[s.current].id, botAction(s), rng)!;
      expect(s.phase).toBe('gameOver');
      expect(s.players.filter((p) => !p.out)).toHaveLength(1);
      expect(s.players.every((p) => p.score === 0)).toBe(true);
    }
  });
});
