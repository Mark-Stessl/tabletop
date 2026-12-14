import { expect, test } from 'vitest';
import { RoomManager } from './rooms';
import type { ServerMessage } from '../protocol';

test('only the host picks the Stadtgold city, and a reload is back on the main board', () => {
  const sent: [string, ServerMessage][] = [];
  const m = new RoomManager((c, msg) => sent.push([c, msg]));
  const say = (c: string, msg: object) => m.handleMessage(c, JSON.stringify(msg));
  const last = <T extends ServerMessage['t']>(c: string, t: T) => sent.filter(([to, x]) => to === c && x.t === t).at(-1)?.[1] as Extract<ServerMessage, { t: T }>;

  say('host', { t: 'create', name: 'Host', game: 'stadtgold' });
  const code = last('host', 'welcome').room.code;
  say('guest', { t: 'join', code, name: 'Gast' });
  expect(last('guest', 'sgState').map).toBe('vienna');

  say('guest', { t: 'sgMap', map: 'classic' });
  expect(last('guest', 'error').code).toBe('NOT_HOST');
  say('host', { t: 'sgMap', map: 'mars' });
  expect(last('host', 'error').code).toBe('BAD_REQUEST');

  say('host', { t: 'sgMap', map: 'classic' });
  expect(last('guest', 'sgState').map).toBe('classic');

  const snap = m.exportRoom(code)!;
  const again = new RoomManager(() => {});
  again.importRoom(snap);
  expect(again.exportRoom(code)!.sg!.map).toBe('vienna');
  m.dispose();
  again.dispose();
});
