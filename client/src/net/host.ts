// Host side: this tab runs the room. The local player talks to the RoomManager through a
// loopback connection ('local', async + JSON round-trip, so it behaves exactly like a remote
// player); guests reach it through PeerJS under the id `tabletop-mensch-<CODE>`.

import { Peer, type DataConnection } from 'peerjs';
import { RoomManager, type ClientMessage, type ServerMessage } from '@tabletop/shared';
import { clearHostSnapshot, saveHostSnapshot, type HostSnapshot } from './hostStore';
import type { Session } from './session';
import { HEARTBEAT_TIMEOUT, hostPeerId, NETWORK_ERRORS, PEER_OPTIONS, type Transport, type TransportEvents } from './transport';

const LOCAL = 'local';
const SAVE_DEBOUNCE_MS = 300;
const RETRY_MIN = 1_000;
const RETRY_MAX = 8_000;

export class HostTransport implements Transport {
  readonly kind = 'host' as const;
  private manager!: RoomManager;
  private peer: Peer | null = null;
  /** open guest connections by connId (= DataConnection.connectionId) */
  private conns = new Map<string, DataConnection>();
  private lastSeen = new Map<string, number>();
  private code: string | null = null;
  private session: Session | null = null;
  private createName: string | null = null;
  /** after a reload the old peer id may still be registered for a while: keep retrying it */
  private restoring = false;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private sweepTimer: ReturnType<typeof setInterval>;
  private disposed = false;

  constructor(
    private ev: TransportEvents,
    restore?: HostSnapshot,
  ) {
    this.newManager();
    if (restore) {
      try {
        this.manager.importRoom(restore.room);
        this.code = restore.code;
        this.session = restore.session;
        this.restoring = true;
        this.registerPeer();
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
    if (msg.t === 'create') this.createName = msg.name;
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
      for (const conn of this.conns.values()) safeSend(conn, bye);
      clearTimeout(this.saveTimer);
      if (this.code) clearHostSnapshot(this.code);
    } else {
      this.flushSave();
    }
    this.disposed = true;
    clearTimeout(this.retryTimer);
    clearTimeout(this.saveTimer);
    clearInterval(this.sweepTimer);
    window.removeEventListener('pagehide', this.flushSave);
    this.manager.dispose();
    const conns = [...this.conns.values()];
    const peer = this.peer;
    this.conns.clear();
    this.peer = null;
    // give the goodbye a moment to leave before the channels close
    setTimeout(
      () => {
        for (const c of conns) c.close();
        peer?.destroy();
      },
      leaving && conns.length ? 300 : 0,
    );
  }

  // ---------- room ----------

  private newManager() {
    const manager = new RoomManager((connId, msg) => {
      if (manager !== this.manager || this.disposed) return;
      if (connId === LOCAL) this.deliverLocal(msg);
      else {
        const conn = this.conns.get(connId);
        if (conn) safeSend(conn, msg);
      }
    });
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
        this.registerPeer();
      }
    }
    const copy = JSON.parse(JSON.stringify(msg)) as ServerMessage;
    queueMicrotask(() => {
      if (!this.disposed) this.ev.onMessage(copy);
    });
  }

  /** The code was already taken on the PeerJS cloud: throw this room away and create a new one. */
  private recreateRoom() {
    if (!this.createName) return;
    console.info(`[host] peer id for ${this.code} is taken, creating a new room`);
    this.manager.dispose();
    this.closeGuests();
    this.code = null;
    this.newManager();
    this.send({ t: 'create', name: this.createName });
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
    saveHostSnapshot({ v: 1, code: this.code, session: this.session, room, savedAt: Date.now() });
  };

  // ---------- PeerJS ----------

  private registerPeer() {
    if (this.disposed || !this.code) return;
    clearTimeout(this.retryTimer);
    this.peer?.destroy();
    const code = this.code;
    const peer = new Peer(hostPeerId(code), PEER_OPTIONS);
    this.peer = peer;
    const current = () => peer === this.peer && !this.disposed && this.code === code;

    peer.on('open', () => {
      if (!current()) return;
      this.attempt = 0;
      this.restoring = false;
    });
    peer.on('connection', (conn) => {
      if (current()) this.accept(conn);
      else conn.close();
    });
    // the signalling socket dropped; open data channels keep working meanwhile
    peer.on('disconnected', () => {
      if (current() && !peer.destroyed) peer.reconnect();
    });
    peer.on('error', (err) => {
      if (!current()) return;
      const type = String(err.type);
      if (type === 'unavailable-id') {
        if (this.restoring) this.retryPeer(); // our own old registration is probably still alive
        else this.recreateRoom();
      } else if (NETWORK_ERRORS.has(type) || peer.destroyed) {
        this.retryPeer();
      } else {
        console.warn('[host] peer error', type, err);
      }
    });
  }

  private retryPeer() {
    const delay = Math.min(RETRY_MAX, RETRY_MIN * 2 ** this.attempt);
    this.attempt++;
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.registerPeer(), delay);
  }

  private accept(conn: DataConnection) {
    conn.on('open', () => {
      if (this.disposed) return conn.close();
      this.conns.set(conn.connectionId, conn);
      this.lastSeen.set(conn.connectionId, Date.now());
    });
    conn.on('data', (data) => {
      const id = conn.connectionId;
      if (this.disposed || this.conns.get(id) !== conn) return;
      this.lastSeen.set(id, Date.now());
      this.manager.handleMessage(id, typeof data === 'string' ? data : JSON.stringify(data));
    });
    conn.on('close', () => this.drop(conn));
    conn.on('error', () => this.drop(conn));
  }

  private drop(conn: DataConnection) {
    const id = conn.connectionId;
    if (this.conns.get(id) !== conn) return;
    this.conns.delete(id);
    this.lastSeen.delete(id);
    conn.close();
    if (!this.disposed) this.manager.handleDisconnect(id);
  }

  private closeGuests() {
    for (const conn of [...this.conns.values()]) {
      this.conns.delete(conn.connectionId);
      conn.close();
    }
    this.lastSeen.clear();
  }

  /** Guests ping every few seconds; a silent one is gone even if WebRTC never said so. */
  private sweep = () => {
    const now = Date.now();
    for (const conn of [...this.conns.values()]) {
      if (now - (this.lastSeen.get(conn.connectionId) ?? 0) > HEARTBEAT_TIMEOUT) this.drop(conn);
    }
  };
}

function safeSend(conn: DataConnection, msg: ServerMessage) {
  try {
    if (conn.open) conn.send(msg);
  } catch {
    /* channel closing */
  }
}
