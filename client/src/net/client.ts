// Thin WebSocket client: reconnects with exponential backoff, pings every 20 s and
// lets the owner send a 'rejoin' first thing after every (re)connect.

import { DEFAULT_SERVER_PORT, type ClientMessage, type ServerMessage } from '@tabletop/shared';

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting';

const PING_MS = 20_000;
const BACKOFF_MIN = 500;
const BACKOFF_MAX = 8_000;

export function serverUrl(): string {
  const fromEnv = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (fromEnv) return fromEnv;
  // dev: Vite on :5173, game server on its own port; production: the game server serves this page
  if (import.meta.env.DEV) return `ws://${location.hostname}:${DEFAULT_SERVER_PORT}`;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
}

export interface RoomClientOptions {
  url: string;
  /** called on every open; return a message (e.g. rejoin) to send before anything queued */
  onOpenMessage: () => ClientMessage | null;
  onMessage: (msg: ServerMessage) => void;
  onStatus: (status: ConnectionStatus) => void;
}

export class RoomClient {
  private ws: WebSocket | null = null;
  private queue: ClientMessage[] = [];
  private attempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private disposed = false;
  private everOpened = false;

  constructor(private opts: RoomClientOptions) {
    window.addEventListener('online', this.reconnectNow);
    document.addEventListener('visibilitychange', this.onVisible);
    this.connect();
  }

  /** Send now if open; create/join are queued until the socket opens, everything else is dropped. */
  send(msg: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.t === 'create' || msg.t === 'join') {
      this.queue = [msg];
      this.reconnectNow();
    }
  }

  get isOpen(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /** Connect right away if there is no socket (e.g. before a rejoin the user just asked for). */
  ensureConnected() {
    this.reconnectNow();
  }

  dispose() {
    this.disposed = true;
    clearTimeout(this.reconnectTimer);
    clearInterval(this.pingTimer);
    window.removeEventListener('online', this.reconnectNow);
    document.removeEventListener('visibilitychange', this.onVisible);
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      // closing a CONNECTING socket logs a browser warning (StrictMode double-mount in dev):
      // let it finish opening, then close it quietly
      if (ws.readyState === WebSocket.CONNECTING) ws.onopen = () => ws.close();
      else {
        ws.onopen = null;
        ws.close();
      }
    }
  }

  private connect() {
    if (this.disposed) return;
    this.opts.onStatus(this.everOpened ? 'reconnecting' : 'connecting');
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.opts.url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.attempt = 0;
      this.everOpened = true;
      this.opts.onStatus('open');
      const first = this.opts.onOpenMessage();
      if (first) ws.send(JSON.stringify(first));
      const queued = this.queue;
      this.queue = [];
      for (const m of queued) ws.send(JSON.stringify(m));
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'ping' } satisfies ClientMessage));
      }, PING_MS);
    };

    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(e.data)) as ServerMessage;
      } catch {
        return;
      }
      if (msg.t === 'pong') return;
      this.opts.onMessage(msg);
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      clearInterval(this.pingTimer);
      this.ws = null;
      this.scheduleReconnect();
    };
    // onerror is always followed by onclose
  }

  private scheduleReconnect() {
    if (this.disposed) return;
    this.opts.onStatus(this.everOpened ? 'reconnecting' : 'connecting');
    const base = Math.min(BACKOFF_MAX, BACKOFF_MIN * 2 ** this.attempt);
    this.attempt++;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connect(), base * (0.75 + Math.random() * 0.5));
  }

  private reconnectNow = () => {
    if (this.disposed || this.ws) return;
    clearTimeout(this.reconnectTimer);
    this.attempt = 0;
    this.connect();
  };

  private onVisible = () => {
    if (document.visibilityState === 'visible') this.reconnectNow();
  };
}
