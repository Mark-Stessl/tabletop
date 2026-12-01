// Guest side: connects to the host tab's PeerJS id over a reliable WebRTC data channel.
// When the channel drops (host reloading, network switch) it reconnects with backoff for up to
// a minute and sends 'rejoin' each time; after that the host counts as gone.

import { Peer, type DataConnection } from 'peerjs';
import type { ClientMessage, ServerMessage } from '@tabletop/shared';
import {
  HEARTBEAT_MS,
  HEARTBEAT_TIMEOUT,
  hostPeerId,
  NETWORK_ERRORS,
  parseMessage,
  PEER_OPTIONS,
  type ConnectionStatus,
  type Transport,
  type TransportEvents,
} from './transport';

/** first contact: give up after this ("network blocks direct connections") */
const JOIN_TIMEOUT_MS = 15_000;
/** after losing the host: keep trying this long */
const RECONNECT_WINDOW_MS = 60_000;
/** a single reconnect attempt */
const ATTEMPT_TIMEOUT_MS = 10_000;
const BACKOFF_MIN = 500;
const BACKOFF_MAX = 5_000;

export class GuestTransport implements Transport {
  readonly kind = 'guest' as const;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private open = false;
  private queue: ClientMessage[] = [];
  /** reached the host at least once (or restoring a seat): failures mean "reconnect", not "no such room" */
  private everOpened: boolean;
  private deadline: number;
  private attempt = 0;
  private lastHeard = 0;
  private attemptTimer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private disposed = false;

  constructor(
    private code: string,
    private ev: TransportEvents,
    /** a stored seat is being restored (reload): the host may be reloading too */
    resume: boolean,
  ) {
    this.everOpened = resume;
    this.deadline = Date.now() + (resume ? RECONNECT_WINDOW_MS : JOIN_TIMEOUT_MS);
    window.addEventListener('online', this.reconnectNow);
    document.addEventListener('visibilitychange', this.onVisible);
    this.status(resume ? 'reconnecting' : 'connecting');
    this.connect();
  }

  /** Send now if open; 'join' is queued until the channel opens, everything else is dropped. */
  send(msg: ClientMessage) {
    if (this.disposed) return;
    if (this.open && this.conn) {
      try {
        this.conn.send(msg);
      } catch {
        this.lost();
      }
    } else if (msg.t === 'join' || msg.t === 'create') {
      this.queue = [msg];
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.attemptTimer);
    clearTimeout(this.retryTimer);
    clearInterval(this.heartbeat);
    window.removeEventListener('online', this.reconnectNow);
    document.removeEventListener('visibilitychange', this.onVisible);
    const conn = this.conn;
    const peer = this.peer;
    this.conn = null;
    this.peer = null;
    this.open = false;
    // let a just-sent 'leave' go out before the channel closes
    setTimeout(() => {
      conn?.close();
      peer?.destroy();
    }, 250);
  }

  // ---------- connecting ----------

  private connect() {
    if (this.disposed) return;
    clearTimeout(this.retryTimer);
    clearTimeout(this.attemptTimer);
    const left = this.deadline - Date.now();
    if (left <= 0) return this.giveUp();
    this.attemptTimer = setTimeout(() => this.attemptFailed(), Math.min(left, this.everOpened ? ATTEMPT_TIMEOUT_MS : JOIN_TIMEOUT_MS));

    const peer = this.peer;
    if (!peer || peer.destroyed) this.createPeer(); // 'open' dials
    else if (peer.disconnected) peer.reconnect(); // 'open' fires again and dials
    else if (peer.open) this.dial();
  }

  private createPeer() {
    const peer = new Peer(PEER_OPTIONS);
    this.peer = peer;
    const current = () => peer === this.peer && !this.disposed;
    peer.on('open', () => {
      if (current() && !this.open) this.dial();
    });
    // signalling socket dropped: an open data channel keeps working, just re-register
    peer.on('disconnected', () => {
      if (current() && !peer.destroyed) peer.reconnect();
    });
    peer.on('error', (err) => {
      if (!current()) return;
      const type = String(err.type);
      if (type === 'peer-unavailable') {
        // nobody registered under this code
        if (!this.everOpened) return this.fail('ROOM_NOT_FOUND');
        return this.attemptFailed();
      }
      if (this.open) return; // e.g. signalling hiccup while the channel is fine
      if (NETWORK_ERRORS.has(type)) {
        peer.destroy();
        this.peer = null;
      }
      this.attemptFailed();
    });
  }

  private dial() {
    const peer = this.peer;
    if (!peer || this.disposed) return;
    const old = this.conn;
    this.conn = null;
    old?.close();
    const conn = peer.connect(hostPeerId(this.code), { reliable: true, serialization: 'json' });
    this.conn = conn;
    const current = () => conn === this.conn && !this.disposed;

    conn.on('open', () => {
      if (!current()) return;
      clearTimeout(this.attemptTimer);
      this.open = true;
      this.everOpened = true;
      this.attempt = 0;
      this.lastHeard = Date.now();
      this.status('open');
      const first = this.ev.onOpenMessage();
      const queued = this.queue;
      this.queue = [];
      for (const m of first ? [first, ...queued] : queued) conn.send(m);
      clearInterval(this.heartbeat);
      this.heartbeat = setInterval(this.beat, HEARTBEAT_MS);
    });
    conn.on('data', (data) => {
      if (!current()) return;
      this.lastHeard = Date.now();
      const msg = parseMessage<ServerMessage>(data);
      if (!msg || msg.t === 'pong') return;
      this.ev.onMessage(msg);
    });
    conn.on('close', () => {
      if (current()) this.lost();
    });
    conn.on('error', () => {
      if (current()) this.lost();
    });
  }

  private beat = () => {
    if (!this.open || !this.conn) return;
    if (Date.now() - this.lastHeard > HEARTBEAT_TIMEOUT) return this.lost();
    try {
      this.conn.send({ t: 'ping' } satisfies ClientMessage);
    } catch {
      this.lost();
    }
  };

  /** An open channel dropped: start the reconnect window. */
  private lost() {
    if (this.disposed) return;
    const wasOpen = this.open;
    this.open = false;
    clearInterval(this.heartbeat);
    const conn = this.conn;
    this.conn = null;
    conn?.close();
    if (wasOpen) {
      this.deadline = Date.now() + RECONNECT_WINDOW_MS;
      this.attempt = 0;
      this.status('reconnecting');
    }
    this.scheduleRetry();
  }

  /** A connection attempt failed or timed out. */
  private attemptFailed() {
    if (this.disposed || this.open) return;
    clearTimeout(this.attemptTimer);
    const conn = this.conn;
    this.conn = null;
    conn?.close();
    this.scheduleRetry();
  }

  private scheduleRetry() {
    if (this.disposed) return;
    clearTimeout(this.retryTimer);
    clearTimeout(this.attemptTimer);
    const left = this.deadline - Date.now();
    if (left <= 0) return this.giveUp();
    const delay = Math.min(BACKOFF_MAX, BACKOFF_MIN * 2 ** this.attempt, left);
    this.attempt++;
    this.retryTimer = setTimeout(() => this.connect(), delay * (0.75 + Math.random() * 0.5));
  }

  private giveUp() {
    this.fail(this.everOpened ? 'HOST_GONE' : 'HOST_UNREACHABLE');
  }

  private fail(failure: Parameters<TransportEvents['onFail']>[0]) {
    if (this.disposed) return;
    this.dispose();
    this.ev.onFail(failure);
  }

  private status(s: ConnectionStatus) {
    this.ev.onStatus(s);
  }

  private reconnectNow = () => {
    if (this.disposed || this.open || this.conn) return;
    this.attempt = 0;
    this.connect();
  };

  private onVisible = () => {
    if (document.visibilityState === 'visible') this.reconnectNow();
  };
}
