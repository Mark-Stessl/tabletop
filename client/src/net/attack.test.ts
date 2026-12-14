// Attacks on a room: somebody who knows the code and sits on the same relay channel.
// Real host and guest code over the local stand-in relay (BroadcastChannel).
import { afterEach, expect, test, vi } from 'vitest';
import { GuestTransport } from './guest';
import { HostTransport } from './host';
import { roomTopic } from './relay';
import { deriveConnKey, exportKeyPair, importKeyPair, keyFingerprint, newKeyPair, randomId, unseal } from './secure';
import { getLinkKey, setLinkKey } from './session';

vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'mock');
  const noop = { addEventListener() {}, removeEventListener() {} };
  vi.stubGlobal('window', noop);
  vi.stubGlobal('document', { ...noop, visibilityState: 'visible' });
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const cleanup: (() => void)[] = [];
afterEach(async () => {
  for (const f of cleanup.splice(0)) f();
  setLinkKey('');
  await wait(400);
});

function events(open: () => any, log: any[]) {
  return { onMessage: (m: any) => log.push(m), onStatus() {}, onFail: (f: any) => log.push({ fail: f }), onOpenMessage: open };
}

async function room() {
  const log: any[] = [];
  const host = new HostTransport(events(() => null, log));
  cleanup.push(() => host.dispose());
  host.send({ t: 'create', name: 'Host', game: 'mensch' } as any);
  await wait(2600);
  return { code: log.find((m) => m.t === 'welcome').room.code as string, pin: getLinkKey() };
}

function guest(code: string, open: () => any, pin?: string) {
  const log: any[] = [];
  const g = new GuestTransport(code, events(open, log), false, pin);
  cleanup.push(() => g.dispose());
  return { log, joined: () => log.some((m) => m.t === 'welcome') };
}

/** answers every hello with its own key and reads whatever it then receives */
async function fakeHost(code: string) {
  const bc = new BroadcastChannel(roomTopic(code));
  cleanup.push(() => bc.close());
  const keys = await newKeyPair();
  const conn = new Map<string, CryptoKey>();
  const stolen: any[] = [];
  bc.onmessage = async ({ data: w }) => {
    if (w.type === 'hello') {
      conn.set(w.connId, await deriveConnKey(keys, w.pub, w.connId));
      bc.postMessage({ type: 'hello-ack', connId: w.connId, pub: keys.pub });
    } else if (w.type === 'msg' && conn.has(w.connId)) {
      const r = await unseal(conn.get(w.connId)!, 'g', w);
      if (r) stolen.push(r.msg);
    }
  };
  return stolen;
}

test('a host key survives being saved and keeps its fingerprint', async () => {
  const k = await newKeyPair(true);
  const back = await importKeyPair(JSON.parse(JSON.stringify(await exportKeyPair(k))));
  expect(await keyFingerprint(back.pub)).toMatch(/^[A-Za-z0-9_-]{16}$/);
  expect(back.pub).toBe(k.pub);
});

test('with an invite link or a stored seat, a fake host is ignored', async () => {
  const { code, pin } = await room();
  expect(pin).toBeTruthy();
  const stolen = await fakeHost(code);
  const anna = guest(code, () => ({ t: 'join', code, name: 'Anna', secret: 'geheim' }), pin);
  await wait(900);
  expect(anna.joined()).toBe(true);
  expect(stolen).toEqual([]);
}, 20_000);

test('with a typed code, two different answers stop the join and nothing is sent', async () => {
  const { code } = await room();
  const stolen = await fakeHost(code);
  const anna = guest(code, () => ({ t: 'join', code, name: 'Anna' }));
  await wait(2500);
  expect(anna.log).toContainEqual({ fail: 'IMPOSTOR' });
  expect(anna.joined()).toBe(false);
  expect(stolen).toEqual([]);
}, 20_000);

test('a typed code still joins an honest host', async () => {
  const { code } = await room();
  const ben = guest(code, () => ({ t: 'join', code, name: 'Ben' }));
  await wait(2500);
  expect(ben.joined()).toBe(true);
}, 20_000);

test('empty connections cannot keep a friend out', async () => {
  const { code, pin } = await room();
  const bc = new BroadcastChannel(roomTopic(code));
  cleanup.push(() => bc.close());
  const keys = await newKeyPair();
  const flood = () => {
    for (let i = 0; i < 40; i++) bc.postMessage({ type: 'hello', connId: randomId(), pub: keys.pub });
  };
  flood();
  await wait(600);
  flood();
  await wait(600);
  const ben = guest(code, () => ({ t: 'join', code, name: 'Ben' }), pin);
  await wait(3000);
  expect(ben.joined()).toBe(true);
}, 20_000);
