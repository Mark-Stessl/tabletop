import { expect, test } from 'vitest';
import { fbPlaces, hpPlaces, orPlaces } from './places';
import { RoomManager } from './room/rooms';

const seats = [{ id: 'b', isBot: true }, { id: 'a', isBot: false }, { id: 'c', isBot: false }];

test('places are sorted by seat, ties share a place, the bankrupt come last', () => {
  expect(orPlaces({ phase: 'gameOver', players: [{ id: 'b', score: 40 }, { id: 'a', score: 40 }, { id: 'c', score: 10 }] } as never, seats)).toEqual([['a', 1, false], ['b', 1, true], ['c', 3, false]]);
  expect(fbPlaces({ phase: 'gameOver', players: seats, ranking: ['c', 'a', 'b'] } as never, seats)).toEqual([['a', 2, false], ['b', 3, true], ['c', 1, false]]);
  const hp = { phase: 'gameOver', winner: 'c', players: [{ id: 'a', out: true, outRank: 1, rabbits: [-1] }, { id: 'b', out: false, rabbits: [3] }, { id: 'c', out: false, rabbits: [25] }] };
  expect(hpPlaces(hp as never, seats)).toEqual([['a', 3, false], ['b', 2, true], ['c', 1, false]]);
  expect(fbPlaces({ phase: 'playing' } as never, seats)).toBeNull();
});

test('every started match gets its own id, kept across a reload', () => {
  const m = new RoomManager(() => {});
  const say = (msg: object) => m.handleMessage('h', JSON.stringify(msg));
  say({ t: 'create', name: 'Host', game: 'mensch' });
  const code = [...(m as unknown as { rooms: Map<string, unknown> }).rooms.keys()][0]!;
  say({ t: 'start' });
  expect(m.exportRoom(code)!.match).toBeUndefined();
  say({ t: 'addBot' });
  say({ t: 'start' });
  const id = m.exportRoom(code)!.match!;
  expect(id).toMatch(/^[0-9a-f]{32}$/);
  say({ t: 'start' });
  expect(m.exportRoom(code)!.match).toBe(id);
  const again = new RoomManager(() => {});
  again.importRoom(m.exportRoom(code)!);
  expect(again.getRoom(code)!.info.match).toBe(id);
  m.dispose();
  again.dispose();
});
