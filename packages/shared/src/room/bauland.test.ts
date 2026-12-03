import { describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../protocol';
import { createRng } from '../stadtgold/rng';
import { RoomManager, type RoomDeps } from './rooms';
import type { State } from '../bauland';

type BlMsg = Extract<ServerMessage, { t: 'blState' }>;

class Env {
  now = 1_000_000;
  timers: { id: number; at: number; fn: () => void }[] = [];
  next = 1;
  ids = 0;
  sent: { connId: string; msg: ServerMessage }[] = [];
  mgr: RoomManager;
  constructor() {
    const deps: Partial<RoomDeps> = {
      randomId: (b) => `${b === 8 ? 'p' : 's'}${++this.ids}`,
      randomIndex: () => 0,
      now: () => this.now,
      sgRng: () => createRng(3),
      setTimeout: (fn, ms) => {
        const t = { id: this.next++, at: this.now + ms, fn };
        this.timers.push(t);
        return t.id;
      },
      clearTimeout: (h) => {
        this.timers = this.timers.filter((t) => t.id !== h);
      },
    };
    this.mgr = new RoomManager((connId, msg) => this.sent.push({ connId, msg }), deps);
  }
  advance(ms: number) {
    const end = this.now + ms;
    for (;;) {
      const t = this.timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!t) break;
      this.timers = this.timers.filter((x) => x !== t);
      this.now = t.at;
      t.fn();
    }
    this.now = end;
  }
  send(conn: string, msg: ClientMessage) {
    this.mgr.handleMessage(conn, JSON.stringify(msg));
  }
  bl(conn: string): BlMsg {
    const all = this.sent.filter((s) => s.connId === conn && s.msg.t === 'blState').map((s) => s.msg as BlMsg);
    return all[all.length - 1]!;
  }
  game(conn: string): State {
    return this.bl(conn).game!;
  }
  prerolls(conn: string) {
    return this.sent.filter((s) => s.connId === conn && s.msg.t === 'blPreroll').map((s) => s.msg) as Extract<ServerMessage, { t: 'blPreroll' }>[];
  }
  errors(conn: string) {
    return this.sent.filter((s) => s.connId === conn && (s.msg.t === 'blError' || s.msg.t === 'error'));
  }
}

function setup() {
  const e = new Env();
  e.send('c1', { t: 'create', name: 'Ann', game: 'bauland' });
  e.send('c1', { t: 'blPickToken', token: 'badger' });
  e.send('c1', { t: 'addBot' });
  e.send('c1', { t: 'addBot' });
  return e;
}

describe('Bauland room', () => {
  it('lobby: tokens are unique, settings are host-only and synced', () => {
    const e = setup();
    const code = e.bl('c1').room.code;
    e.send('c2', { t: 'join', code, name: 'Ben' });
    e.send('c2', { t: 'blPickToken', token: 'badger' });
    expect(e.errors('c2').at(-1)?.msg).toMatchObject({ code: 'TOKEN_TAKEN' });
    e.send('c2', { t: 'blSettings', settings: { startingMoney: 2000 } });
    expect(e.errors('c2').at(-1)?.msg).toMatchObject({ code: 'NOT_HOST' });
    e.send('c1', { t: 'blSettings', settings: { startingMoney: 2000, optionalAuction: false } });
    expect(e.bl('c2').settings).toMatchObject({ startingMoney: 2000, optionalAuction: false });
  });

  it('a whole match runs on host timers with bots; dice values come from the private pre-roll', () => {
    const e = setup();
    e.send('c1', { t: 'start' });
    expect(e.game('c1').phase).toBe('STARTING_ORDER');
    const pre = e.prerolls('c1').at(-1)!;
    expect(pre.order).toBe(true);
    e.send('c1', { t: 'blAction', action: { type: 'orderThrow', seq: e.game('c1').seq } });
    e.advance(5000);
    const rolled = e.bl('c1').game!.history.find((h) => h.event.type === 'orderRolled' && h.event.player === e.game('c1').players[0]!.id);
    expect(rolled?.event).toMatchObject({ value: pre.dice[0] });
    // drive: whenever it is the human's turn, throw / skip / end; bots and ticks play the rest
    const me = e.game('c1').players.find((p) => p.name === 'Ann')!.id;
    for (let k = 0; k < 400; k++) {
      const g = e.game('c1');
      if (g.phase === 'GAME_OVER') break;
      if (g.current === me) {
        if (g.phase === 'READY_TO_ROLL' || g.phase === 'JAIL_DECISION') {
          const p = e.prerolls('c1').at(-1)!;
          e.send('c1', { t: 'blAction', action: { type: 'throw', rollId: g.rollId, seq: g.seq } });
          const ev = e.game('c1').history.at(-1);
          if (p.rollId === g.rollId) expect(e.game('c1').dice).toEqual(p.dice);
          void ev;
        } else if (g.phase === 'AWAITING_PLAYER_DECISION' && g.decision?.kind === 'buy') {
          e.send('c1', { t: 'blAction', action: { type: g.decision.canAfford ? 'buy' : 'skipBuy', seq: g.seq } });
        } else if (g.phase === 'AWAITING_PLAYER_DECISION' && g.decision?.kind === 'debt') {
          e.send('c1', { t: 'blAction', action: { type: 'declareBankruptcy', seq: g.seq } });
        } else if (g.phase === 'READY_TO_END_TURN') {
          e.send('c1', { t: 'blAction', action: { type: 'endTurn', seq: g.seq } });
        } else if (g.phase === 'ACTIVE_AUCTION' && g.auction?.participants.includes(me) && !g.auction.passed.includes(me) && g.auction.highBidder !== me) {
          e.send('c1', { t: 'blAction', action: { type: 'passAuction', seq: g.seq } });
        }
      } else if (g.phase === 'ACTIVE_AUCTION' && g.auction?.participants.includes(me) && !g.auction.passed.includes(me) && g.auction.highBidder !== me) {
        e.send('c1', { t: 'blAction', action: { type: 'passAuction', seq: g.seq } });
      }
      e.advance(3000);
    }
    const g = e.game('c1');
    expect(g.turnId).toBeGreaterThan(5);
    expect(g.players.reduce((a, p) => a + p.cash, 0) + g.bankBalance).toBe(0);
  });

  it('guests cannot send host-only ticks', () => {
    const e = setup();
    e.send('c1', { t: 'start' });
    e.send('c1', { t: 'blAction', action: { type: 'tick', now: 9e15, seq: e.game('c1').seq } });
    expect(e.errors('c1').at(-1)?.msg).toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('snapshot round trip keeps the match', () => {
    const e = setup();
    e.send('c1', { t: 'start' });
    const code = e.bl('c1').room.code;
    const snap = e.mgr.exportRoom(code)!;
    expect(snap.game).toBe('bauland');
    e.mgr.importRoom(snap);
    expect(e.mgr.exportRoom(code)!.bl).toBeTruthy();
  });
});
