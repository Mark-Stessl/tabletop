import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';
import { dhPlaces } from '../places';
import { NIGHTS, POSE, applyAction, botDares, botPick, collapsed, createGame, rollForStart, hidden, layout, posesOf, takable, type State } from '../drachenhort';
import { createRng } from '../stadtgold/rng';
import type { ServerMessage } from '../protocol';

function table(names: string[], mode: 'schatz' | 'klassisch' = 'schatz') {
  const inbox = new Map<string, ServerMessage[]>();
  let now = 1_000;
  const rooms = new RoomManager((c, m) => (inbox.get(c) ?? inbox.set(c, []).get(c)!).push(m), { sgRng: () => createRng(7), now: () => now });
  const say = (conn: string, msg: object) => rooms.handleMessage(conn, JSON.stringify(msg));
  const last = <T extends ServerMessage['t']>(conn: string, t: T) => [...(inbox.get(conn) ?? [])].reverse().find((m): m is Extract<ServerMessage, { t: T }> => m.t === t);
  say('c0', { t: 'create', name: names[0], game: 'drachenhort' });
  const code = last('c0', 'welcome')!.room.code;
  names.slice(1).forEach((name, i) => say(`c${i + 1}`, { t: 'join', code, name }));
  if (mode !== 'schatz') say('c0', { t: 'dhMode', mode });
  const game = () => rooms.getRoom(code)!.dh!.game!;
  /** a match in which the first seat begins, whatever the dice said */
  const start = () => {
    say('c0', { t: 'start' });
    game().current = 0;
  };
  return { start, rooms, code, say, last, inbox, game, tick: (ms: number) => (now += ms) };
}

/** the turn result of a calm pull: the piece is gone (Schatzjagd) or lies on top (Klassisch), everything else stayed */
function pulled(g: State, piece: number) {
  const poses = [...posesOf(g)];
  poses[piece * POSE] = g.mode === 'schatz' ? 8 : 0;
  poses[piece * POSE + 1] = g.mode === 'schatz' ? 0.3 : 9.8;
  return { type: 'settle', seq: g.seq, poses, taken: piece };
}
/** the first piece that may go and hides nothing */
const first = (g: State) => {
  const secret = hidden(layout(g.mode, g.seed), g.seed);
  return takable(g.mode, layout(g.mode, g.seed), posesOf(g), g.gone).find((i) => !secret[i])!;
};
const duo = [{ id: 'a', name: 'A', color: 'x' }, { id: 'b', name: 'B', color: 'y' }];
const act = (g: State, action: Parameters<typeof applyAction>[1]) => {
  const r = applyAction(g, action);
  if ('error' in r) throw new Error(r.error);
  return r;
};
const secure = (g: State) => ({ type: 'secure', seq: g.seq }) as const;

describe('Drachenhort', () => {
  it('builds the same ruin from the same seed, with the dragon only in Schatzjagd', () => {
    expect(layout('schatz', 5)).toEqual(layout('schatz', 5));
    expect(layout('schatz', 5).map((p) => p.kind).slice(-2)).toEqual(['platte', 'drache']);
    expect(layout('klassisch', 5).some((p) => p.kind === 'drache')).toBe(false);
  });

  it('lets the highest throw begin, and only the tied throw again', () => {
    for (let seed = 1; seed < 60; seed++) {
      const g = rollForStart(createGame([...duo, { id: 'c', name: 'C', color: 'z' }], 'schatz', createRng(3)), createRng(seed));
      let tied = [0, 1, 2];
      for (const roll of g.startRolls!) {
        expect(roll.map((v) => v > 0)).toEqual([0, 1, 2].map((i) => tied.includes(i)));
        tied = tied.filter((i) => roll[i] === Math.max(...roll));
      }
      expect(tied).toEqual([g.current]);
    }
  });

  it('throws for every match', () => {
    const t = table(['Ada', 'Ben']);
    t.say('c0', { t: 'start' });
    const g = t.game();
    const last = g.startRolls!.at(-1)!;
    expect(g.current).toBe(last.indexOf(Math.max(...last)));
  });

  it('keeps a pull unsecured until the player secures it, which passes the turn', () => {
    const t = table(['Ada', 'Ben']);
    t.start();
    const g = t.game();
    const piece = first(g);
    const worth = layout(g.mode, g.seed)[piece]!.points;
    t.say('c0', { t: 'dhAction', action: pulled(g, piece) });
    expect(t.game()).toMatchObject({ points: [0, 0], haul: worth, drawn: 1, gone: [piece], current: 0 });
    expect(t.game().wake).toBeGreaterThan(0);
    t.say('c0', { t: 'dhAction', action: secure(t.game()) });
    expect(t.game()).toMatchObject({ points: [worth, 0], haul: 0, drawn: 0, gone: [piece], current: 1 });
    // nothing pulled yet: nothing to secure
    t.say('c1', { t: 'dhAction', action: secure(t.game()) });
    expect(t.last('c1', 'error')!.code).toBe('ILLEGAL_MOVE');
  });

  it('disturbs the dragon more with every further piece of a turn, until it wakes and the haul is gone', () => {
    let g = createGame(duo, 'schatz', createRng(3));
    const steps: number[] = [];
    let dawn;
    while (!dawn) {
      const r = act(g, pulled(g, first(g)) as never);
      dawn = r.events.find((e) => e.type === 'dawn');
      if (!dawn) steps.push(r.state.wake - g.wake);
      g = r.state;
    }
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(dawn).toMatchObject({ why: 'woke', player: 'a', night: 1 });
    expect(g).toMatchObject({ night: 2, wake: 0, haul: 0, points: [0, 0], gone: [], poses: null, current: 1, phase: 'play' });
  });

  it('takes the haul and the turn from whoever moves while the dragon looks', () => {
    let g = createGame(duo, 'schatz', createRng(3));
    g = act(g, pulled(g, first(g)) as never).state;
    const before = g.poses;
    const poses = posesOf(g);
    poses[first(g) * 7] = 1.2;
    const r = act(g, { type: 'caught', seq: g.seq, poses, held: first(g) });
    // the next one does not inherit the half-pulled piece
    expect(r.state.poses).toEqual(before);
    expect(r.events).toEqual([{ type: 'caught', player: 'a', lost: g.haul }]);
    expect(r.state).toMatchObject({ haul: 0, drawn: 0, current: 1, night: 1, points: [0, 0] });
  });

  it('says caught, not collapsed, when the ruin falls under the eyes of the dragon', () => {
    const g = createGame(duo, 'schatz', createRng(3));
    const down = posesOf(g).map((n, k) => (k % 7 === 1 ? 0.3 : n));
    const why = (action: object) => act(g, { seq: g.seq, poses: down, ...action } as never).events.find((e) => e.type === 'dawn');
    expect(why({ type: 'caught', held: null })).toMatchObject({ why: 'caught', player: 'a' });
    expect(why({ type: 'settle', taken: null })).toMatchObject({ why: 'fell', player: 'a' });
  });

  it('hides treasures in the pieces: a crown pays, a curse takes half', () => {
    const g = { ...createGame(duo, 'schatz', createRng(3)), haul: 10, drawn: 1 };
    const pieces = layout('schatz', g.seed);
    const secret = hidden(pieces, g.seed);
    const open = takable('schatz', pieces, posesOf(g), []);
    const crown = open.find((i) => secret[i] === 'krone')!;
    const curse = open.find((i) => secret[i] === 'fluch')!;
    expect(act(g, pulled(g, crown) as never).state.haul).toBe(10 + pieces[crown]!.points + 6);
    expect(act(g, pulled(g, curse) as never).state.haul).toBe(Math.floor((10 + pieces[curse]!.points) / 2));
  });

  it('lets bots stop in time but always pull once', () => {
    const g = createGame(duo, 'schatz', createRng(3));
    const rng = createRng(1);
    expect(botDares(g, rng)).toBe(true);
    expect(botDares({ ...g, drawn: 1, haul: 1, wake: 4 }, rng)).toBe(true);
    expect(botDares({ ...g, drawn: 4, haul: 14, wake: 70 }, rng)).toBe(false);
  });

  it('only takes the turn from the player on it, and never a piece from the top', () => {
    const t = table(['Ada', 'Ben']);
    t.start();
    const g = t.game();
    t.say('c1', { t: 'dhAction', action: pulled(g, first(g)) });
    expect(t.last('c1', 'error')!.code).toBe('NOT_YOUR_TURN');
    const pieces = layout(g.mode, g.seed);
    const top = pieces.findIndex((p) => p.layer === 14);
    t.say('c0', { t: 'dhAction', action: pulled(g, top) });
    expect(t.last('c0', 'error')!.code).toBe('ILLEGAL_MOVE');
    expect(t.game().seq).toBe(g.seq);
  });

  it('starts a new night when something fell, and after the last one the richest wins', () => {
    const t = table(['Ada', 'Ben', 'Cem']);
    t.start();
    let g = t.game();
    t.say('c0', { t: 'dhAction', action: pulled(g, first(g)) });
    t.say('c0', { t: 'dhAction', action: secure(t.game()) });
    for (let night = 1; night <= NIGHTS; night++) {
      g = t.game();
      expect(g.night).toBe(night);
      const a = pulled(g, first(g));
      // the dragon tumbles off
      a.poses[(layout(g.mode, g.seed).length - 1) * POSE + 1] = 0.5;
      t.say(`c${g.current}`, { t: 'dhAction', action: a });
    }
    g = t.game();
    expect(g.phase).toBe('gameOver');
    expect(g.loser).toBeNull();
    expect(g.winners).toEqual([g.players[0]!.id]);
    const places = new Map(dhPlaces(g, t.rooms.getRoom(t.code)!.dh!.seats)!.map(([id, place]) => [id, place]));
    expect(g.players.map((p) => places.get(p.id))).toEqual([1, 2, 2]);
  });

  it('lets a piece stay half pulled: only what drops counts', () => {
    const g = createGame([{ id: 'a', name: 'A', color: 'x' }, { id: 'b', name: 'B', color: 'y' }], 'schatz', createRng(3));
    const pieces = layout('schatz', g.seed);
    const before = posesOf(g);
    const probed = first(g);
    const after = [...before];
    after[probed * POSE] = after[probed * POSE]! + 2;
    expect(collapsed('schatz', pieces, before, after, [], null)).toBe(false);
  });

  it('wants a Klassisch piece to stay on top', () => {
    const g = createGame([{ id: 'a', name: 'A', color: 'x' }, { id: 'b', name: 'B', color: 'y' }], 'klassisch', createRng(3));
    const pieces = layout('klassisch', g.seed);
    const before = posesOf(g);
    const piece = first(g);
    const after = [...before];
    after[piece * POSE] = 0;
    after[piece * POSE + 1] = 9.7;
    after[piece * POSE + 2] = 0;
    expect(collapsed('klassisch', pieces, before, after, [], piece)).toBe(false);
    // beside the highest piece, two storeys down: still up there
    after[piece * POSE + 1] = 8;
    expect(collapsed('klassisch', pieces, before, after, [], piece)).toBe(false);
    after[piece * POSE + 1] = 0.4;
    expect(collapsed('klassisch', pieces, before, after, [], piece)).toBe(true);
  });

  it('passes the moving stones on to the others only from the one at work', () => {
    const t = table(['Ada', 'Ben']);
    t.start();
    const seq = t.game().seq;
    const p = [0, 1, 2, 3, 0, 0, 0, 1];
    t.say('c1', { t: 'dhPose', p, d: 0, seq });
    expect(t.last('c0', 'dhPose')).toBeUndefined();
    t.say('c0', { t: 'dhPose', p, d: 0.5, seq });
    expect(t.last('c1', 'dhPose')).toMatchObject({ p, d: 0.5, seq });
    expect(t.last('c0', 'dhPose')).toBeUndefined();
  });

  it('lets the host move the stones for a bot and for somebody who is gone', () => {
    const t = table(['Ada', 'Ben'], 'klassisch');
    t.start();
    let g = t.game();
    t.say('c0', { t: 'dhAction', action: pulled(g, first(g)) });
    g = t.game();
    t.rooms.handleDisconnect('c1');
    t.say('c0', { t: 'dhAction', action: pulled(g, first(g)) });
    expect(t.game().current).toBe(0);
    expect(t.game().pulls).toEqual([1, 1]);
  });

  it('picks bot pieces that may be pulled, and keeps the mode across a reload', () => {
    const t = table(['Ada'], 'klassisch');
    t.say('c0', { t: 'addBot' });
    t.start();
    const g = t.game();
    expect(g.mode).toBe('klassisch');
    const allowed = takable(g.mode, layout(g.mode, g.seed), posesOf(g), g.gone);
    const rng = createRng(1);
    for (let i = 0; i < 20; i++) expect(allowed).toContain(botPick(g, rng)!.piece);
    const copy = t.rooms.exportRoom(t.code)!;
    t.rooms.importRoom(copy);
    expect(t.rooms.getRoom(t.code)!.dh!.game).toEqual(g);
  });
});
