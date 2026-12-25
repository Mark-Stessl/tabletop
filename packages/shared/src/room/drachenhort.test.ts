import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';
import { dhPlaces } from '../places';
import { POSE, botPick, collapsed, createGame, layout, posesOf, takable, type State } from '../drachenhort';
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
  return { rooms, code, say, last, inbox, game, tick: (ms: number) => (now += ms) };
}

/** the turn result of a calm pull: the piece lies far away, everything else stayed */
function pulled(g: State, piece: number) {
  const poses = [...posesOf(g)];
  poses[piece * POSE] = 8;
  poses[piece * POSE + 1] = 0.3;
  return { type: 'settle', seq: g.seq, poses, taken: piece };
}
const first = (g: State) => takable(g.mode, layout(g.mode, g.seed), posesOf(g), g.gone)[0]!;

describe('Drachenhort', () => {
  it('builds the same ruin from the same seed, with the dragon only in Schatzjagd', () => {
    expect(layout('schatz', 5)).toEqual(layout('schatz', 5));
    expect(layout('schatz', 5).map((p) => p.kind).slice(-2)).toEqual(['platte', 'drache']);
    expect(layout('klassisch', 5).some((p) => p.kind === 'drache')).toBe(false);
  });

  it('gives loot for a calm pull and passes the turn', () => {
    const t = table(['Ada', 'Ben']);
    t.say('c0', { t: 'start' });
    const g = t.game();
    const piece = first(g);
    const worth = layout(g.mode, g.seed)[piece]!.points;
    t.say('c0', { t: 'dhAction', action: pulled(g, piece) });
    expect(t.game().points).toEqual([worth, 0]);
    expect(t.game().gone).toEqual([piece]);
    expect(t.game().current).toBe(1);
  });

  it('only takes the turn from the player on it, and never a piece from the top', () => {
    const t = table(['Ada', 'Ben']);
    t.say('c0', { t: 'start' });
    const g = t.game();
    t.say('c1', { t: 'dhAction', action: pulled(g, first(g)) });
    expect(t.last('c1', 'error')!.code).toBe('NOT_YOUR_TURN');
    const pieces = layout(g.mode, g.seed);
    const top = pieces.findIndex((p) => p.layer === 9);
    t.say('c0', { t: 'dhAction', action: pulled(g, top) });
    expect(t.last('c0', 'error')!.code).toBe('ILLEGAL_MOVE');
    expect(t.game().seq).toBe(g.seq);
  });

  it('ends when something else fell: that player loses, the richest of the rest wins', () => {
    const t = table(['Ada', 'Ben', 'Cem']);
    t.say('c0', { t: 'start' });
    let g = t.game();
    t.say('c0', { t: 'dhAction', action: pulled(g, first(g)) });
    g = t.game();
    const a = pulled(g, first(g));
    // the dragon tumbles off
    a.poses[(layout(g.mode, g.seed).length - 1) * POSE + 1] = 0.5;
    t.say('c1', { t: 'dhAction', action: a });
    g = t.game();
    expect(g.phase).toBe('gameOver');
    expect(g.loser).toBe(g.players[1]!.id);
    expect(g.winners).toEqual([g.players[0]!.id]);
    const places = new Map(dhPlaces(g, t.rooms.getRoom(t.code)!.dh!.seats)!.map(([id, place]) => [id, place]));
    expect(g.players.map((p) => places.get(p.id))).toEqual([1, 3, 2]);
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
    after[piece * POSE + 1] = 6.7;
    after[piece * POSE + 2] = 0;
    expect(collapsed('klassisch', pieces, before, after, [], piece)).toBe(false);
    after[piece * POSE + 1] = 0.4;
    expect(collapsed('klassisch', pieces, before, after, [], piece)).toBe(true);
  });

  it('passes the moving stones on to the others only from the one at work', () => {
    const t = table(['Ada', 'Ben']);
    t.say('c0', { t: 'start' });
    const seq = t.game().seq;
    const p = [0, 1, 2, 3, 0, 0, 0, 1];
    t.say('c1', { t: 'dhPose', p, d: 0, seq });
    expect(t.last('c0', 'dhPose')).toBeUndefined();
    t.say('c0', { t: 'dhPose', p, d: 0.5, seq });
    expect(t.last('c1', 'dhPose')).toMatchObject({ p, d: 0.5, seq });
    expect(t.last('c0', 'dhPose')).toBeUndefined();
  });

  it('lets the host move the stones for a bot and for somebody who is gone', () => {
    const t = table(['Ada', 'Ben']);
    t.say('c0', { t: 'start' });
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
    t.say('c0', { t: 'start' });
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
