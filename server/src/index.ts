// WebSocket + HTTP entry point. All room logic lives in ./rooms.ts.

import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { DEFAULT_SERVER_PORT, type ServerMessage } from '@tabletop/shared';
import { RoomManager } from './rooms';

const PORT = Number(process.env.PORT) || DEFAULT_SERVER_PORT;
const MAX_MESSAGE_BYTES = 4096;
const HEARTBEAT_MS = 30_000;

const sockets = new Map<string, WebSocket>();

const manager = new RoomManager((connId: string, msg: ServerMessage) => {
  const ws = sockets.get(connId);
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
});

const http = createServer((req, res) => {
  if (req.method === 'GET' && req.url?.split('?')[0] === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok');
    return;
  }
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('not found');
});

const wss = new WebSocketServer({ server: http, maxPayload: MAX_MESSAGE_BYTES });
const alive = new WeakMap<WebSocket, boolean>();

wss.on('connection', (ws) => {
  const connId = randomUUID();
  sockets.set(connId, ws);
  alive.set(ws, true);
  ws.on('pong', () => alive.set(ws, true));

  ws.on('message', (data, isBinary) => {
    if (isBinary) {
      ws.send(JSON.stringify({ t: 'error', code: 'BAD_REQUEST', message: 'Ungültige Nachricht.' } satisfies ServerMessage));
      return;
    }
    manager.handleMessage(connId, data.toString());
  });

  ws.on('close', () => {
    sockets.delete(connId);
    manager.handleDisconnect(connId);
  });
  ws.on('error', (err) => console.warn('[ws] socket error', err.message));
});

// Drop sockets that stopped answering protocol-level pings (sleeping laptops, dead mobile links).
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (alive.get(ws) === false) {
      ws.terminate();
      continue;
    }
    alive.set(ws, false);
    ws.ping();
  }
}, HEARTBEAT_MS);

http.listen(PORT, () => console.log(`[server] listening on http://localhost:${PORT} (ws on same port)`));

function shutdown() {
  clearInterval(heartbeat);
  manager.dispose();
  wss.close();
  http.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
