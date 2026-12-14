// Guest side: joins the room's relay channel and opens an end-to-end encrypted connection to
// the host tab (hello → hello-ack, then sealed 'msg's; see secure.ts). When the host drops
// (reloading, network switch, presence says it left, heartbeat silence) it reconnects with
// backoff for up to a minute and sends 'rejoin' each time; after that the host counts as gone.

import type { ClientMessage, ServerMessage } from '@tabletop/shared';
import { openRelay, type Relay } from './relay';
import { deriveConnKey, keyFingerprint, newKeyPair, parseWire, randomId, seal, unseal, type KeyPair, type Wire } from './secure';
import { setLinkKey } from './session';
import { HEARTBEAT_MS, HEARTBEAT_TIMEOUT, type ConnectionStatus, type Transport, type TransportEvents } from './transport';

/** first contact: the relay itself must be reachable within this */
const JOIN_TIMEOUT_MS = 15_000;
/** first contact: relay is up but no host answers → the room does not exist */
const NO_HOST_MS = 6_000;
/** after losing the host: keep trying this long */
const RECONNECT_WINDOW_MS = 60_000;
/** a single reconnect attempt */
const ATTEMPT_TIMEOUT_MS = 10_000;
/** repeat 'hello' while waiting for the ack (broadcast is fire-and-forget) */
const HELLO_REPEAT_MS = 2_000;
const BACKOFF_MIN = 500;
const BACKOFF_MAX = 5_000;
/** host not known yet (typed code): wait this long for a second, contradicting answer */
const ACK_SETTLE_MS = 1_500;

/** One handshake attempt: a fresh key pair and connId each time. */
interface Attempt {
  connId: string;
  keys: Promise<KeyPair>;
  key: CryptoKey | null;
  /** public keys that answered this attempt's hello */
  answers: Set<string>;
  settle?: ReturnType<typeof setTimeout>;
  txSeq: number;
  rxSeq: number;
  tx: Promise<void>;
  rx: Promise<void>;
}

export class GuestTransport implements Transport {
  readonly kind = 'guest' as const;
  private relay: Relay | null = null;
  private relayUp = false;
  private relayWasDown = false;
  /** presence showed the host at least once on this channel */
  private sawHost = false;
  private readonly presenceKey = randomId();
  private cur: Attempt | null = null;
  private open = false;
  private queue: ClientMessage[] = [];
  /** reached the host at least once (or restoring a seat): failures mean "reconnect", not "no such room" */
  private everOpened: boolean;
  private deadline: number;
  private attempt = 0;
  private lastHeard = 0;
  /** somebody answered with a key that is not the host's */
  private mismatch = false;
  private attemptTimer: ReturnType<typeof setTimeout> | undefined;
  private noHostTimer: ReturnType<typeof setTimeout> | undefined;
  private helloTimer: ReturnType<typeof setInterval> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private disposed = false;

  constructor(
    private code: string,
    private ev: TransportEvents,
    /** a stored seat is being restored (reload): the host may be reloading too */
    resume: boolean,
    /** fingerprint of the host's key, once known; answers from anyone else are ignored */
    private pin?: string,
  ) {
    this.everOpened = resume;
    this.deadline = Date.now() + (resume ? RECONNECT_WINDOW_MS : JOIN_TIMEOUT_MS);
    window.addEventListener('online', this.reconnectNow);
    document.addEventListener('visibilitychange', this.onVisible);
    this.status(resume ? 'reconnecting' : 'connecting');
    void this.openChannel();
    this.connect();
  }

  /** Send now if open; 'join' is queued until the connection opens, everything else is dropped. */
  send(msg: ClientMessage) {
    if (this.disposed) return;
    if (this.open && this.cur?.key) this.sealAndSend(this.cur, msg);
    else if (msg.t === 'join' || msg.t === 'create') this.queue = [msg];
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clearTimers();
    window.removeEventListener('online', this.reconnectNow);
    document.removeEventListener('visibilitychange', this.onVisible);
    const tx = this.cur?.tx ?? Promise.resolve();
    this.open = false;
    // let a just-sent 'leave' go out before the channel closes
    void tx.then(() =>
      setTimeout(() => {
        this.relay?.close();
        this.relay = null;
      }, 250),
    );
  }

  // ---------- relay ----------

  private async openChannel() {
    try {
      const relay = await openRelay(this.code, this.presenceKey, {
        onMessage: (p) => {
          if (!this.disposed) this.onWire(p);
        },
        onStatus: (s) => {
          if (!this.disposed) this.onRelayStatus(s);
        },
        onHosts: (keys) => {
          if (!this.disposed) this.onHosts(keys);
        },
      });
      if (this.disposed) return relay.close();
      this.relay = relay;
    } catch (err) {
      // the client library failed to load or start: nothing to connect through
      console.warn('[guest] relay failed', err);
      if (!this.disposed) this.fail(this.everOpened ? 'HOST_GONE' : 'HOST_UNREACHABLE');
    }
  }

  private onRelayStatus(s: 'up' | 'down') {
    if (s === 'down') {
      this.relayUp = false;
      this.relayWasDown = true;
      return;
    }
    this.relayUp = true;
    if (this.relayWasDown && this.open) {
      // we may have missed messages meanwhile: reconnect + rejoin for a fresh snapshot
      this.relayWasDown = false;
      return this.lost();
    }
    this.relayWasDown = false;
    if (!this.everOpened && !this.noHostTimer) {
      this.noHostTimer = setTimeout(() => {
        if (!this.open && !this.everOpened) this.fail(this.mismatch ? 'IMPOSTOR' : 'ROOM_NOT_FOUND');
      }, NO_HOST_MS);
    }
    this.hello();
  }

  private onHosts(keys: string[]) {
    if (keys.length) {
      this.sawHost = true;
      if (!this.open) this.hello(); // the host (re)appeared: don't wait for the next repeat
    } else if (this.sawHost && this.open) {
      this.sawHost = false;
      this.lost(); // the host tab closed or reloads
    }
  }

  // ---------- connecting ----------

  /** Start a handshake attempt (the relay channel stays; the library reconnects it by itself). */
  private connect() {
    if (this.disposed) return;
    clearTimeout(this.retryTimer);
    clearTimeout(this.attemptTimer);
    const left = this.deadline - Date.now();
    if (left <= 0) return this.giveUp();
    // first join: one long attempt (NO_HOST_MS decides "no such room" once the relay is up)
    this.attemptTimer = setTimeout(
      () => (this.everOpened ? this.attemptFailed() : this.giveUp()),
      Math.min(left, this.everOpened ? ATTEMPT_TIMEOUT_MS : JOIN_TIMEOUT_MS),
    );
    this.cur = {
      connId: randomId(),
      keys: newKeyPair(),
      key: null,
      answers: new Set(),
      txSeq: 0,
      rxSeq: 0,
      tx: Promise.resolve(),
      rx: Promise.resolve(),
    };
    this.cur.keys.catch(() => {});
    clearInterval(this.helloTimer);
    this.helloTimer = setInterval(() => this.hello(), HELLO_REPEAT_MS);
    this.hello();
  }

  private hello() {
    const a = this.cur;
    if (!a || a.key || this.open || !this.relayUp || !this.relay) return;
    const relay = this.relay;
    void a.keys.then(
      (keys) => {
        if (a === this.cur && !a.key && !this.disposed) relay.send({ type: 'hello', connId: a.connId, pub: keys.pub });
      },
      () => this.attemptFailed(),
    );
  }

  private onWire(p: unknown) {
    const w = parseWire(p);
    const a = this.cur;
    if (!w || !a || w.connId !== a.connId) return;
    if (w.type === 'hello-ack') void this.onAck(a, w);
    else if (w.type === 'msg' && a.key) {
      const key = a.key;
      a.rx = a.rx.then(async () => {
        const r = await unseal(key, 'h', w);
        if (!r || r.seq <= a.rxSeq || a !== this.cur || this.disposed) return;
        a.rxSeq = r.seq;
        this.lastHeard = Date.now();
        const msg = r.msg as ServerMessage | null;
        if (!msg || typeof msg !== 'object' || msg.t === 'pong') return;
        this.ev.onMessage(msg);
      });
    }
  }

  private async onAck(a: Attempt, w: Extract<Wire, { type: 'hello-ack' }>) {
    if (a.key) return;
    let key: CryptoKey;
    let print: string;
    try {
      key = await deriveConnKey(await a.keys, w.pub, a.connId);
      print = await keyFingerprint(w.pub);
    } catch {
      return; // a bogus ack: keep waiting for the real one
    }
    if (a !== this.cur || this.disposed || a.key) return;
    if (this.pin) {
      if (print === this.pin) this.accept(a, key, print);
      else this.mismatch = true;
      return;
    }
    a.answers.add(w.pub);
    if (a.settle) return;
    clearTimeout(this.noHostTimer);
    a.settle = setTimeout(() => {
      if (a !== this.cur || this.disposed) return;
      if (a.answers.size > 1) this.fail('IMPOSTOR');
      else this.accept(a, key, print);
    }, ACK_SETTLE_MS);
  }

  private accept(a: Attempt, key: CryptoKey, print: string) {
    this.pin = print;
    setLinkKey(print);
    a.key = key;
    clearTimeout(this.attemptTimer);
    clearTimeout(this.noHostTimer);
    clearInterval(this.helloTimer);
    this.open = true;
    this.everOpened = true;
    this.attempt = 0;
    this.lastHeard = Date.now();
    this.status('open');
    const first = this.ev.onOpenMessage();
    const queued = this.queue;
    this.queue = [];
    for (const m of first ? [first, ...queued] : queued) this.sealAndSend(a, m);
    clearInterval(this.heartbeat);
    this.heartbeat = setInterval(this.beat, HEARTBEAT_MS);
  }

  private sealAndSend(a: Attempt, msg: ClientMessage) {
    const key = a.key;
    if (!key) return;
    a.tx = a.tx
      .then(async () => {
        const w = await seal(key, a.connId, 'g', ++a.txSeq, msg);
        this.relay?.send(w);
      })
      .catch(() => {});
  }

  private beat = () => {
    if (!this.open || !this.cur) return;
    if (Date.now() - this.lastHeard > HEARTBEAT_TIMEOUT) return this.lost();
    this.sealAndSend(this.cur, { t: 'ping' });
  };

  /** An open connection dropped: start the reconnect window. */
  private lost() {
    if (this.disposed) return;
    const wasOpen = this.open;
    this.open = false;
    this.cur = null;
    clearInterval(this.heartbeat);
    clearInterval(this.helloTimer);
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
    this.cur = null;
    clearInterval(this.helloTimer);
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
    this.fail(this.mismatch ? 'IMPOSTOR' : this.everOpened ? 'HOST_GONE' : 'HOST_UNREACHABLE');
  }

  private fail(failure: Parameters<TransportEvents['onFail']>[0]) {
    if (this.disposed) return;
    this.dispose();
    this.ev.onFail(failure);
  }

  private clearTimers() {
    clearTimeout(this.attemptTimer);
    clearTimeout(this.noHostTimer);
    clearTimeout(this.retryTimer);
    clearInterval(this.helloTimer);
    clearInterval(this.heartbeat);
  }

  private status(s: ConnectionStatus) {
    this.ev.onStatus(s);
  }

  /** Back online / tab visible again: retry right away instead of waiting out the backoff. */
  private reconnectNow = () => {
    if (this.disposed || this.open || this.cur) return;
    this.attempt = 0;
    this.connect();
  };

  private onVisible = () => {
    if (document.visibilityState === 'visible') this.reconnectNow();
  };
}
