// End-to-end encryption for one guest↔host connection over the (readable-by-anyone) relay.
//
// Handshake (plain JSON on the room channel):
//   guest → { type: 'hello',     connId, pub }   fresh ECDH P-256 key pair + random 128-bit connId
//   host  → { type: 'hello-ack', connId, pub }
//
// The relay cannot say who answered, so the guest checks the host's public key: an invite link
// (and a stored seat) carries its fingerprint, and only a matching 'hello-ack' is accepted. With a
// typed code there is nothing to compare yet: two different answers mean somebody is posing as host.
//
// Both sides derive the same AES-GCM-256 key: ECDH → HKDF-SHA-256 (salt = connId).
// Everything after that is { type: 'msg', connId, iv, data } (base64). The plaintext is
// { s: sequence, m: message }; the direction ('g' guest→host, 'h' host→guest) and the connId are
// bound as additional data, and a receiver drops any sequence number it has seen before (replays).

export type Wire =
  | { type: 'hello'; connId: string; pub: string }
  | { type: 'hello-ack'; connId: string; pub: string }
  | { type: 'msg'; connId: string; iv: string; data: string };

/** g = guest → host, h = host → guest */
export type Direction = 'g' | 'h';

const CONN_ID_RE = /^[0-9a-f]{32}$/;
const B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
/** an uncompressed P-256 point is 65 bytes = 88 base64 chars */
const MAX_PUB = 100;
/** room snapshots are a few KB; anything far bigger is junk */
const MAX_DATA = 200_000;
const INFO = new TextEncoder().encode('tabletop-mensch/v1');

/** Validate an incoming relay payload; anything malformed is null (and gets ignored). */
export function parseWire(p: unknown): Wire | null {
  if (typeof p !== 'object' || p === null) return null;
  const w = p as Record<string, unknown>;
  if (typeof w.connId !== 'string' || !CONN_ID_RE.test(w.connId)) return null;
  const b64 = (v: unknown, max: number) => typeof v === 'string' && v.length <= max && B64_RE.test(v);
  switch (w.type) {
    case 'hello':
    case 'hello-ack':
      return b64(w.pub, MAX_PUB) ? { type: w.type, connId: w.connId, pub: w.pub as string } : null;
    case 'msg':
      return b64(w.iv, 24) && b64(w.data, MAX_DATA)
        ? { type: 'msg', connId: w.connId, iv: w.iv as string, data: w.data as string }
        : null;
    default:
      return null;
  }
}

/** Web Crypto only exists in secure contexts (https, localhost). */
export function cryptoAvailable(): boolean {
  return typeof crypto !== 'undefined' && !!crypto.subtle && typeof crypto.getRandomValues === 'function';
}

/** Random 128-bit id as 32 hex chars. */
export function randomId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export interface KeyPair {
  priv: CryptoKey;
  /** public key, raw point, base64 */
  pub: string;
}

/** `extractable`: only the host, whose key has to survive a reload. */
export async function newKeyPair(extractable = false): Promise<KeyPair> {
  const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, extractable, ['deriveBits']);
  const raw = await crypto.subtle.exportKey('raw', kp.publicKey);
  return { priv: kp.privateKey, pub: toB64(new Uint8Array(raw)) };
}

export interface SavedKeyPair {
  jwk: JsonWebKey;
  pub: string;
}

export async function exportKeyPair(kp: KeyPair): Promise<SavedKeyPair> {
  return { jwk: await crypto.subtle.exportKey('jwk', kp.priv), pub: kp.pub };
}

export async function importKeyPair(s: SavedKeyPair): Promise<KeyPair> {
  const priv = await crypto.subtle.importKey('jwk', s.jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  return { priv, pub: s.pub };
}

/** Short, URL-safe name of a public key (96 bits of SHA-256). Public: it proves who, it grants nothing. */
export async function keyFingerprint(pub: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', fromB64(pub));
  return toB64(new Uint8Array(hash).subarray(0, 12)).replace(/\+/g, '-').replace(/\//g, '_');
}

/** The shared AES-GCM key of one connection; throws on a bad peer key. */
export async function deriveConnKey(own: KeyPair, peerPub: string, connId: string): Promise<CryptoKey> {
  const peer = await crypto.subtle.importKey('raw', fromB64(peerPub), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, own.priv, 256);
  const hkdf = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode(connId), info: INFO },
    hkdf,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function seal(key: CryptoKey, connId: string, dir: Direction, seq: number, msg: unknown): Promise<Wire> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify({ s: seq, m: msg }));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(connId, dir) }, key, plain);
  return { type: 'msg', connId, iv: toB64(iv), data: toB64(new Uint8Array(data)) };
}

/** Decrypt a 'msg'; null if it was not sealed with this key/direction or is malformed. */
export async function unseal(
  key: CryptoKey,
  dir: Direction,
  w: Extract<Wire, { type: 'msg' }>,
): Promise<{ seq: number; msg: unknown } | null> {
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(w.iv), additionalData: aad(w.connId, dir) },
      key,
      fromB64(w.data),
    );
    const o = JSON.parse(new TextDecoder().decode(plain)) as { s?: unknown; m?: unknown };
    if (typeof o.s !== 'number' || !Number.isSafeInteger(o.s)) return null;
    return { seq: o.s, msg: o.m };
  } catch {
    return null;
  }
}

function aad(connId: string, dir: Direction) {
  return new TextEncoder().encode(`${connId}:${dir}`);
}

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromB64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
