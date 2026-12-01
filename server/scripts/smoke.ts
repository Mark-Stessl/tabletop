// Smoke test against a running server: create a room, add a bot, start, and play
// a few turns (the human's turns are played by this script).
//   npx tsx server/scripts/smoke.ts            (server on default port)
//   SERVER_URL=ws://localhost:9999 npx tsx server/scripts/smoke.ts

import { WebSocket } from 'ws';
import { DEFAULT_SERVER_PORT, type ClientMessage, type ServerMessage } from '@tabletop/shared';

const URL = process.env.SERVER_URL ?? `ws://localhost:${DEFAULT_SERVER_PORT}`;
const ws = new WebSocket(URL);
const send = (m: ClientMessage) => ws.send(JSON.stringify(m));

let playerId = '';
let started = false;
let botAdded = false;
let states = 0;
const fail = (why: string) => {
  console.error('SMOKE FAIL:', why);
  process.exit(1);
};
setTimeout(() => fail('timeout'), 15_000);

ws.on('open', () => {
  ws.send('not json'); // must answer with an error, not crash
  send({ t: 'ping' });
  send({ t: 'create', name: '  Smoke   Tester  ' });
});

ws.on('message', (raw) => {
  const msg = JSON.parse(raw.toString()) as ServerMessage;
  if (msg.t === 'pong') return console.log('pong ok');
  if (msg.t === 'error') return console.log('error:', msg.code, msg.message);
  if (msg.t === 'welcome') {
    playerId = msg.playerId;
    console.log(`welcome: room ${msg.room.code}, color ${msg.color}`);
    return;
  }
  // state
  const { state } = msg;
  states++;
  const events = msg.events.map((e) => e.type).join(',');
  console.log(`state v${state.version} ${state.phase} players=${state.players.map((p) => p.name).join('/')} turn=${state.turn} dice=${state.dice} events=[${events}]`);
  if (state.phase === 'lobby' && !botAdded) {
    botAdded = true;
    send({ t: 'addBot' });
  } else if (state.phase === 'lobby' && state.players.length === 2 && !started) {
    started = true;
    send({ t: 'start' });
  } else if (state.phase === 'playing') {
    const me = state.players[state.turn];
    if (me.id === playerId) {
      if (state.dice === null) send({ t: 'roll' });
      else if (state.legalMoves.length) send({ t: 'move', piece: state.legalMoves[0] });
    }
    if (states >= 25) {
      console.log('SMOKE OK');
      process.exit(0);
    }
  }
});
ws.on('error', (e) => fail(e.message));
