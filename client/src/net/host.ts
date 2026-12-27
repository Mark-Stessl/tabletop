// Host side: this tab runs the room. The local player talks to the RoomManager through a
// loopback connection ('local', async + JSON round-trip, so it behaves exactly like a remote
// player); guests reach it through the room's relay channel (relay.ts), each over its own
// end-to-end encrypted connection (secure.ts), addressed by the guest's random connId.

import { RoomManager, type ClientMessage, type ServerMessage } from '@tabletop/shared';
import { clearHostSnapshot, saveHostSnapshot, type HostSnapshot } from './hostStore';
import { openRelay, type Relay } from './relay';
import { deriveConnKey, exportKeyPair, importKeyPair, keyFingerprint, newKeyPair, parseWire, randomId, seal, unseal, type KeyPair, type SavedKeyPair, type Wire } from './secure';
import { setLinkKey, type Session } from './session';
import { HEARTBEAT_TIMEOUT, type Transport, type TransportEvents } from './transport';

const LOCAL = 'local';
const SAVE_DEBOUNCE_MS = 300;
const RETRY_MIN = 1_000;
const RETRY_MAX = 8_000;
/** after joining the channel, wait this long for presence before claiming the code anyway */
const CLAIM_WAIT_MS = 2_000;
/** most guest connections kept open; when full, the oldest one that never sat down makes room */
const MAX_CONNS = 32;

interface GuestConn {
  key: CryptoKey;
  /** the guest's public key: a repeated hello with the same key just gets the ack again */
  pub: string;
  lastSeen: number;
  txSeq: number;
  rxSeq: number;
  /** keep encryption / decryption in order per connection */
  tx: Promise<void>;
  rx: Promise<void>;
  /** last full snapshot sent, resent (without events) after the relay dropped */
  lastState?: Extract<ServerMessage, { t: 'state' | 'sgState' | 'fbState' | 'hpState' | 'orState' | 'krState' | 'wkState' | 'dbState' | 'dhState' }>;
}

export class HostTransport implements Transport {
  readonly kind = 'host' as const;
  private manager!: RoomManager;
  private relay: Relay | null = null;
  /** bumps whenever the relay is replaced: callbacks of an old one go quiet */
  private relayGen = 0;
  private relayUp = false;
  private relayWasDown = false;
  /** the code is ours (no other host on the channel): answer guests and show up in presence */
  private claimed = false;
  /** this tab's presence key */
  private readonly instanceId = randomId();
  private keys!: Promise<KeyPair>;
  private savedKey?: SavedKeyPair;
  private conns = new Map<string, GuestConn>();
  private handshaking = new Set<string>();
  private code: string | null = null;
  private session: Session | null = null;
  /** this room's 'create' message: replayed (same name and game) if the code turns out to be taken */
  private createMsg: Extract<ClientMessage, { t: 'create' }> | null = null;
  /** restored after a reload: our own old presence may linger, so never give the code away */
  private restoring = false;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private claimTimer: ReturnType<typeof setTimeout> | undefined;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private sweepTimer: ReturnType<typeof setInterval>;
  private disposed = false;

  constructor(
    private ev: TransportEvents,
    restore?: HostSnapshot,
  ) {
    this.newManager();
    this.loadKeys(restore?.key);
    if (restore) {
      try {
        this.manager.importRoom(restore.room);
        this.code = restore.code;
        this.session = restore.session;
        this.restoring = true;
        void this.connectRelay();
      } catch (err) {
        // broken snapshot: the local rejoin then fails with ROOM_NOT_FOUND and the seat is forgotten
        console.warn('[host] could not restore room', err);
        clearHostSnapshot(restore.code);
      }
    }
    this.sweepTimer = setInterval(this.sweep, 3_000);
    window.addEventListener('pagehide', this.flushSave);
    ev.onStatus('open');
    // like a socket 'open': the owner may rejoin first (after a reload / import)
    queueMicrotask(() => {
      if (this.disposed) return;
      const first = ev.onOpenMessage();
      if (first) this.send(first);
    });
  }

  send(msg: ClientMessage) {
    if (this.disposed) return;
    if (msg.t === 'create') this.createMsg = msg;
    const raw = JSON.stringify(msg);
    const manager = this.manager;
    queueMicrotask(() => {
      if (!this.disposed && manager === this.manager) manager.handleMessage(LOCAL, raw);
    });
  }

  dispose(leaving = false) {
    if (this.disposed) return;
    if (leaving) {
      // tell the guests right away instead of letting them retry for a minute
      const bye: ServerMessage = { t: 'error', code: 'ROOM_NOT_FOUND', message: 'Der Host hat den Raum geschlossen.' };
      for (const connId of this.conns.keys()) this.sendTo(connId, bye);
      clearTimeout(this.saveTimer);
      if (this.code) clearHostSnapshot(this.code);
    } else {
      this.flushSave();
    }
    this.disposed = true;
    this.relayGen++;
    clearTimeout(this.retryTimer);
    clearTimeout(this.claimTimer);
    clearTimeout(this.saveTimer);
    clearInterval(this.sweepTimer);
    window.removeEventListener('pagehide', this.flushSave);
    this.manager.dispose();
    const relay = this.relay;
    const pending = [...this.conns.values()].map((c) => c.tx);
    this.conns.clear();
    // give the goodbye a moment to leave before the channel closes
    if (leaving && pending.length) {
      void Promise.all(pending).then(() =>
        setTimeout(() => {
          relay?.close();
          this.relay = null;
        }, 300),
      );
    } else {
      relay?.close();
      this.relay = null;
    }
  }

  // ---------- room ----------

  private newManager() {
    const manager = new RoomManager((connId, msg) => {
      if (manager !== this.manager || this.disposed) return;
      if (connId === LOCAL) this.deliverLocal(msg);
      else this.sendTo(connId, msg);
    }, { loadTimeoutMs: 30_000 });
    manager.onChange = () => {
      if (manager === this.manager) this.scheduleSave();
    };
    this.manager = manager;
  }

  private deliverLocal(msg: ServerMessage) {
    if (msg.t === 'welcome') {
      this.session = { code: msg.room.code, playerId: msg.playerId, secret: msg.secret };
      if (msg.room.code !== this.code) {
        this.code = msg.room.code;
        this.restoring = false;
        this.attempt = 0;
        void this.connectRelay();
      }
    }
    const copy = JSON.parse(JSON.stringify(msg)) as ServerMessage;
    queueMicrotask(() => {
      if (!this.disposed) this.ev.onMessage(copy);
    });
  }

  /** Another tab already hosts this code: throw this room away and create a new one. */
  private recreateRoom() {
    const create = this.createMsg;
    if (!create) return;
    console.info(`[host] room ${this.code} is already hosted elsewhere, creating a new room`);
    this.closeRelay();
    this.manager.dispose();
    this.conns.clear();
    this.code = null;
    this.newManager();
    this.send(create);
  }

  // ---------- persistence ----------

  private scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(this.flushSave, SAVE_DEBOUNCE_MS);
  }

  private flushSave = () => {
    clearTimeout(this.saveTimer);
    if (this.disposed || !this.code || !this.session) return;
    const room = this.manager.exportRoom(this.code);
    if (!room) {
      clearHostSnapshot(this.code);
      return;
    }
    saveHostSnapshot({ v: 1, code: this.code, session: this.session, room, savedAt: Date.now(), key: this.savedKey });
  };

  // ---------- relay ----------

  private closeRelay() {
    this.relayGen++;
    clearTimeout(this.retryTimer);
    clearTimeout(this.claimTimer);
    this.claimTimer = undefined;
    this.relay?.close();
    this.relay = null;
    this.relayUp = false;
    this.relayWasDown = false;
    this.claimed = false;
  }

  private async connectRelay() {
    if (this.disposed || !this.code) return;
    this.closeRelay();
    const gen = this.relayGen;
    const current = () => gen === this.relayGen && !this.disposed;
    try {
      const relay = await openRelay(this.code, this.instanceId, {
        onMessage: (p) => {
          if (current()) void this.onWire(p);
        },
        onStatus: (s) => {
          if (current()) this.onRelayStatus(s);
        },
        onHosts: (keys) => {
          if (current()) this.onHosts(keys);
        },
      });
      if (!current()) return relay.close();
      this.relay = relay;
      if (this.claimed) relay.trackHost(); // presence may have arrived before this line
    } catch (err) {
      if (!current()) return;
      console.warn('[host] relay failed', err);
      const delay = Math.min(RETRY_MAX, RETRY_MIN * 2 ** this.attempt);
      this.attempt++;
      this.retryTimer = setTimeout(() => void this.connectRelay(), delay);
    }
  }

  private onRelayStatus(s: 'up' | 'down') {
    if (s === 'down') {
      this.relayUp = false;
      this.relayWasDown = true;
      return;
    }
    this.relayUp = true;
    this.attempt = 0;
    if (!this.claimed) {
      // no presence (mock relay) or it never synced: the code is ours after a short wait
      this.claimTimer ??= setTimeout(() => this.claim(), CLAIM_WAIT_MS);
    } else if (this.relayWasDown) {
      // guests may have missed a snapshot meanwhile
      for (const [connId, conn] of this.conns) {
        if (conn.lastState) this.sendTo(connId, conn.lastState.t === 'krState' || conn.lastState.t === 'wkState' || conn.lastState.t === 'dbState' ? conn.lastState : { ...conn.lastState, events: [] });
      }
    }
    this.relayWasDown = false;
  }

  private onHosts(keys: string[]) {
    if (this.claimed || !this.relayUp) return;
    const others = keys.filter((k) => k !== this.instanceId);
    if (others.length && !this.restoring) this.recreateRoom();
    else this.claim();
  }

  private claim() {
    if (this.claimed || this.disposed) return;
    clearTimeout(this.claimTimer);
    this.claimTimer = undefined;
    this.claimed = true;
    this.restoring = false;
    this.relay?.trackHost();
  }

  private async onWire(p: unknown) {
    const w = parseWire(p);
    if (!w || !this.claimed) return;
    if (w.type === 'hello') return this.onHello(w);
    if (w.type !== 'msg') return;
    const conn = this.conns.get(w.connId);
    if (!conn) return;
    conn.rx = conn.rx.then(async () => {
      const r = await unseal(conn.key, 'g', w);
      if (!r || r.seq <= conn.rxSeq || this.disposed || this.conns.get(w.connId) !== conn) return;
      conn.rxSeq = r.seq;
      conn.lastSeen = Date.now();
      this.manager.handleMessage(w.connId, JSON.stringify(r.msg));
    });
  }

  private async onHello(w: Extract<Wire, { type: 'hello' }>) {
    const existing = this.conns.get(w.connId);
    if (existing) {
      // our ack got lost: say it again
      if (existing.pub === w.pub) this.sendWire({ type: 'hello-ack', connId: w.connId, pub: (await this.keyPair()).pub });
      return;
    }
    if (this.handshaking.has(w.connId)) return;
    if (this.conns.size + this.handshaking.size >= MAX_CONNS && !this.evictIdle()) return;
    const gen = this.relayGen;
    this.handshaking.add(w.connId);
    try {
      const keys = await this.keyPair();
      const key = await deriveConnKey(keys, w.pub, w.connId);
      if (gen !== this.relayGen || this.disposed) return;
      this.conns.set(w.connId, { key, pub: w.pub, lastSeen: Date.now(), txSeq: 0, rxSeq: 0, tx: Promise.resolve(), rx: Promise.resolve() });
      this.sendWire({ type: 'hello-ack', connId: w.connId, pub: keys.pub });
    } catch {
      /* bad public key: ignore */
    } finally {
      this.handshaking.delete(w.connId);
    }
  }

  private keyPair(): Promise<KeyPair> {
    return this.keys;
  }

  private loadKeys(saved?: SavedKeyPair) {
    this.savedKey = saved; // an early save must not lose it
    this.keys = saved ? importKeyPair(saved).catch(() => newKeyPair(true)) : newKeyPair(true);
    void this.keys
      .then(async (k) => {
        const [exported, print] = await Promise.all([exportKeyPair(k), keyFingerprint(k.pub)]);
        if (this.disposed) return;
        this.savedKey = exported;
        setLinkKey(print);
        this.scheduleSave();
      })
      .catch(() => {});
  }

  /** Free the oldest connection that has not taken a seat. */
  private evictIdle(): boolean {
    for (const connId of this.conns.keys()) {
      if (!this.manager.isSeated(connId)) return this.conns.delete(connId);
    }
    return false;
  }

  private sendWire(w: Wire) {
    this.relay?.send(w);
  }

  private sendTo(connId: string, msg: ServerMessage) {
    const conn = this.conns.get(connId);
    if (!conn) return;
    if (msg.t === 'state' || msg.t === 'sgState' || msg.t === 'fbState' || msg.t === 'hpState' || msg.t === 'orState' || msg.t === 'krState' || msg.t === 'wkState' || msg.t === 'dbState' || msg.t === 'dhState') conn.lastState = msg;
    conn.tx = conn.tx
      .then(async () => this.sendWire(await seal(conn.key, connId, 'h', ++conn.txSeq, msg)))
      .catch(() => {});
  }

  private drop(connId: string) {
    if (!this.conns.delete(connId)) return;
    if (!this.disposed) this.manager.handleDisconnect(connId);
  }

  /** Guests ping every few seconds; a silent one is gone (closed tab, lost network). */
  private sweep = () => {
    const now = Date.now();
    for (const [connId, conn] of [...this.conns]) {
      if (now - conn.lastSeen > HEARTBEAT_TIMEOUT) this.drop(connId);
    }
  };
}
