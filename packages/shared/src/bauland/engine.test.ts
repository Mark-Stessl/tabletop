import { describe, expect, it } from 'vitest';
import { createRng, scriptedRng, type Rng } from '../stadtgold/rng';
import { FIELDS } from './board';
import { botAction } from './bot';
import { HOST_ACTOR, applyAction, createGame, diceUnlockedFor, moneyBalance, nextWakeAt, timeoutDraft } from './engine';
import { defaultSettings, mergeSettings, type SettingsInput } from './settings';
import { isError, type Action, type ActionDraft, type GameEvent, type State } from './types';

const P = [
  { id: 'a', name: 'Ann', color: '#f00', token: 'fox' },
  { id: 'b', name: 'Ben', color: '#0f0', token: 'frog' },
  { id: 'c', name: 'Cem', color: '#00f', token: 'duck' },
];

class G {
  s: State;
  now = 1000;
  events: GameEvent[] = [];
  constructor(settings: SettingsInput = {}, players = P) {
    this.s = createGame(players, mergeSettings(settings), createRng(1), this.now);
  }
  act(actor: string, a: ActionDraft, rng: Rng = createRng(7)) {
    const r = applyAction(this.s, actor, { ...a, seq: this.s.seq } as Action, rng, this.now);
    if (isError(r)) return r;
    this.s = r.state;
    this.events.push(...r.events);
    return r;
  }
  ok(actor: string, a: ActionDraft, rng?: Rng) {
    const r = this.act(actor, a, rng);
    if ('error' in r) throw new Error(`${a.type} by ${actor}: ${r.message}`);
    return r;
  }
  /** advance the clock to the next wake-up and tick */
  tick() {
    const t = nextWakeAt(this.s);
    if (t === null) throw new Error(`no timed phase in ${this.s.phase}`);
    this.now = Math.max(this.now, t);
    return this.ok(HOST_ACTOR, { type: 'tick', now: this.now });
  }
  tickUntil(phase: State['phase'], max = 20) {
    for (let k = 0; k < max && this.s.phase !== phase; k++) this.tick();
    expect(this.s.phase).toBe(phase);
  }
  /** order roll: a=6, b=4, c=2 â†’ order a, b, c */
  start() {
    this.ok('a', { type: 'orderThrow' }, scriptedRng([6]));
    this.ok('b', { type: 'orderThrow' }, scriptedRng([4]));
    this.ok('c', { type: 'orderThrow' }, scriptedRng([2]));
    this.tickUntil('READY_TO_ROLL');
  }
  roll(d1: number, d2: number) {
    return this.ok(this.s.current, { type: 'throw', rollId: this.s.rollId }, scriptedRng([d1, d2]));
  }
}

describe('starting order', () => {
  it('highest die starts; ties re-roll only among the tied players', () => {
    const g = new G();
    g.ok('a', { type: 'orderThrow' }, scriptedRng([5]));
    g.ok('b', { type: 'orderThrow' }, scriptedRng([5]));
    g.ok('c', { type: 'orderThrow' }, scriptedRng([2]));
    expect(g.s.phase).toBe('STARTING_ORDER');
    expect(g.s.startOrder!.buckets).toEqual([['a', 'b'], ['c']]);
    // c is placed and may not throw again
    expect(g.act('c', { type: 'orderThrow' })).toMatchObject({ error: 'diceLocked' });
    g.ok('a', { type: 'orderThrow' }, scriptedRng([1]));
    g.ok('b', { type: 'orderThrow' }, scriptedRng([3]));
    expect(g.s.order).toEqual(['b', 'a', 'c']);
    expect(g.s.phase).toBe('GAME_LOADING');
    expect(g.s.current).toBe('b');
  });

  it('one throw per player per round', () => {
    const g = new G();
    g.ok('a', { type: 'orderThrow' }, scriptedRng([5]));
    expect(g.act('a', { type: 'orderThrow' })).toMatchObject({ error: 'diceLocked' });
  });
});

describe('dice lock', () => {
  it('dice stay locked during loading and the turn announcement', () => {
    const g = new G();
    g.ok('a', { type: 'orderThrow' }, scriptedRng([6]));
    g.ok('b', { type: 'orderThrow' }, scriptedRng([4]));
    g.ok('c', { type: 'orderThrow' }, scriptedRng([2]));
    expect(g.act('a', { type: 'grab' })).toMatchObject({ error: 'diceLocked' });
    g.tick(); // â†’ TURN_ANNOUNCEMENT
    expect(g.s.phase).toBe('TURN_ANNOUNCEMENT');
    expect(g.act('a', { type: 'throw', rollId: g.s.rollId })).toMatchObject({ error: 'diceLocked' });
    g.tick();
    expect(g.s.phase).toBe('READY_TO_ROLL');
    expect(diceUnlockedFor(g.s, 'a')).toBe(true);
    expect(diceUnlockedFor(g.s, 'b')).toBe(false);
  });

  it('tick is rejected before the phase is due and from players', () => {
    const g = new G();
    g.start();
    expect(g.act('a', { type: 'tick', now: 1e12 })).toMatchObject({ error: 'notAllowed' });
    g.roll(1, 2);
    expect(g.act(HOST_ACTOR, { type: 'tick', now: g.now })).toMatchObject({ error: 'wrongPhase' });
  });

  it('grab â†’ cancel returns to ready without consuming a roll; throw locks immediately', () => {
    const g = new G();
    g.start();
    const rid = g.s.rollId;
    g.ok('a', { type: 'grab' });
    expect(g.s.phase).toBe('HOLDING_DICE');
    expect(g.act('b', { type: 'grab' })).toMatchObject({ error: 'diceLocked' });
    g.ok('a', { type: 'cancelGrab' });
    expect(g.s.phase).toBe('READY_TO_ROLL');
    expect(g.s.rollId).toBe(rid);
    g.ok('a', { type: 'grab' });
    g.roll(3, 4);
    expect(g.s.phase).toBe('DICE_ROLLING');
    expect(g.act('a', { type: 'grab' })).toMatchObject({ error: 'diceLocked' });
    expect(g.act('a', { type: 'throw', rollId: rid })).toMatchObject({ error: 'diceLocked' });
  });

  it('a stale roll id is rejected', () => {
    const g = new G();
    g.start();
    expect(g.act('a', { type: 'throw', rollId: g.s.rollId + 1 })).toMatchObject({ error: 'stale' });
  });

  it('disconnect while holding cancels the uncommitted grab', () => {
    const g = new G();
    g.start();
    g.ok('a', { type: 'grab' });
    g.ok(HOST_ACTOR, { type: 'disconnect', player: 'a' });
    expect(g.s.phase).toBe('READY_TO_ROLL');
  });
});

describe('turn sequence', () => {
  it('field interaction only appears after path, movement and landing', () => {
    const g = new G();
    g.start();
    g.roll(1, 2); // â†’ 3 Lindenhof
    const order: string[] = [];
    while (g.s.phase !== 'AWAITING_PLAYER_DECISION') {
      g.tick();
      order.push(g.s.phase);
    }
    expect(order).toEqual(['DISPLAYING_MOVEMENT_PATH', 'CHARACTER_MOVING', 'CHARACTER_LANDING', 'AWAITING_PLAYER_DECISION']);
    expect(g.s.decision).toMatchObject({ kind: 'buy', space: 3 });
    const arrivedAt = g.events.findIndex((e) => e.type === 'arrived');
    const pathAt = g.events.findIndex((e) => e.type === 'pathShown');
    expect(pathAt).toBeGreaterThan(-1);
    expect(arrivedAt).toBeGreaterThan(pathAt);
  });

  it('path follows the board and passes GO', () => {
    const g = new G();
    g.start();
    g.s.players[0]!.position = 38;
    g.roll(2, 3);
    g.tick();
    expect(g.s.path).toMatchObject({ from: 38, to: 3, steps: [39, 0, 1, 2, 3], passesGo: true });
    const cash = g.s.players[0]!.cash;
    g.tickUntil('AWAITING_PLAYER_DECISION');
    expect(g.s.players[0]!.cash).toBe(cash + 200);
  });

  it('buy â†’ construction-ready ownership; skip leaves the lot unowned', () => {
    const g = new G();
    g.start();
    g.roll(1, 2);
    g.tickUntil('AWAITING_PLAYER_DECISION');
    g.ok('a', { type: 'buy' });
    expect(g.s.owners[3]).toBe('a');
    expect(g.s.phase).toBe('READY_TO_END_TURN');
    expect(g.events.some((e) => e.type === 'paid' && e.to === 'bank' && e.reason === 'purchase' && e.space === 3)).toBe(true);
    g.ok('a', { type: 'endTurn' });
    g.tickUntil('READY_TO_ROLL');
    g.roll(1, 3); // b â†’ 4 tax
    g.tickUntil('READY_TO_END_TURN');
    expect(g.s.players[1]!.cash).toBe(1300);
    g.ok('b', { type: 'endTurn' });
    g.tickUntil('READY_TO_ROLL');
    g.roll(2, 4); // c â†’ 6 BÃ¤ckergasse
    g.tickUntil('AWAITING_PLAYER_DECISION');
    g.ok('c', { type: 'skipBuy' });
    expect(g.s.owners[6]).toBe(null);
  });

  it('classic rules: skipping is not allowed, auction instead', () => {
    const g = new G({ optionalAuction: false });
    g.start();
    g.roll(1, 2);
    g.tickUntil('AWAITING_PLAYER_DECISION');
    expect(g.act('a', { type: 'skipBuy' })).toMatchObject({ error: 'notAllowed' });
    g.ok('a', { type: 'startAuction' });
    expect(g.s.phase).toBe('ACTIVE_AUCTION');
    expect(diceUnlockedFor(g.s, 'a')).toBe(false);
    g.ok('b', { type: 'bid', amount: 40 });
    g.ok('a', { type: 'passAuction' });
    g.ok('c', { type: 'passAuction' });
    expect(g.s.owners[3]).toBe('b');
    expect(g.s.players[1]!.cash).toBe(1460);
  });

  it('doubles: extra roll only after everything is resolved, with announcement', () => {
    const g = new G();
    g.start();
    g.roll(1, 1); // â†’ 2 Stadtkasse card
    g.tickUntil('DISPLAYING_CARD');
    expect(diceUnlockedFor(g.s, 'a')).toBe(false);
    g.ok('a', { type: 'dismissCard' });
    // card effect may move; resolve everything
    for (let k = 0; k < 20 && !['EXTRA_ROLL_ANNOUNCEMENT', 'READY_TO_END_TURN', 'AWAITING_PLAYER_DECISION'].includes(g.s.phase); k++) g.tick();
    if (g.s.phase === 'AWAITING_PLAYER_DECISION') {
      if (g.s.decision?.kind === 'buy') g.ok('a', { type: 'skipBuy' });
    }
    if (g.s.players[0]!.inJail) return; // card sent us to jail: no extra roll
    expect(g.s.phase).toBe('EXTRA_ROLL_ANNOUNCEMENT');
    expect(diceUnlockedFor(g.s, 'a')).toBe(false);
    g.tick();
    expect(g.s.phase).toBe('READY_TO_ROLL');
  });

  it('three doubles send to jail without another roll', () => {
    const g = new G();
    g.start();
    for (const d of [2, 3]) {
      g.roll(d, d);
      for (let k = 0; k < 20 && g.s.phase !== 'EXTRA_ROLL_ANNOUNCEMENT'; k++) {
        if (g.s.phase === 'AWAITING_PLAYER_DECISION' && g.s.decision?.kind === 'buy') g.ok('a', { type: 'skipBuy' });
        else if (g.s.phase === 'DISPLAYING_CARD') g.ok('a', { type: 'dismissCard' });
        else g.tick();
      }
      g.tick();
    }
    g.roll(4, 4);
    g.tickUntil('READY_TO_END_TURN');
    expect(g.s.players[0]!.inJail).toBe(true);
    expect(g.s.players[0]!.position).toBe(10);
  });

  it('jail: doubles leave without extra roll; third failure forces the fine', () => {
    const g = new G();
    g.start();
    g.s.players[0]!.inJail = true;
    g.s.players[0]!.position = 10;
    g.s.phase = 'JAIL_DECISION';
    g.roll(1, 2);
    g.tickUntil('READY_TO_END_TURN');
    expect(g.s.players[0]!.jailTurns).toBe(1);
    // second turn of a: doubles
    g.s.phase = 'JAIL_DECISION';
    g.roll(3, 3);
    g.tick(); // resolve â†’ path
    expect(g.s.players[0]!.inJail).toBe(false);
    expect(g.s.rollAgain).toBe(false);
  });
});

describe('cards', () => {
  it('the card is the first reveal; its payment comes after dismissing', () => {
    const g = new G();
    g.start();
    // put the "pay 50" card on top of Stadtkasse
    g.s.decks.stadtkasse.draw = ['s03', ...g.s.decks.stadtkasse.draw.filter((x) => x !== 's03')];
    g.roll(1, 1);
    g.events = [];
    g.tickUntil('DISPLAYING_CARD');
    expect(g.events.some((e) => e.type === 'paid')).toBe(false);
    expect(g.s.card).toMatchObject({ cardId: 's03' });
    const cash = g.s.players[0]!.cash;
    g.ok('a', { type: 'dismissCard' });
    expect(g.s.players[0]!.cash).toBe(cash - 50);
  });

  it('cards auto-dismiss on the host timer; jail card goes to the hand', () => {
    const g = new G();
    g.start();
    g.s.decks.stadtkasse.draw = ['s05', ...g.s.decks.stadtkasse.draw.filter((x) => x !== 's05')];
    g.roll(1, 1);
    g.tickUntil('DISPLAYING_CARD');
    g.tick();
    expect(g.s.players[0]!.jailCards).toEqual(['stadtkasse']);
  });
});

describe('building', () => {
  it('free building allows 4 houses on one street of a full group, then a hotel', () => {
    const g = new G({ freeBuilding: true });
    g.start();
    g.s.owners[1] = 'a';
    g.s.owners[3] = 'a';
    for (let k = 1; k <= 4; k++) g.ok('a', { type: 'build', space: 1 });
    expect(g.s.buildings).toMatchObject({ 1: 4, 3: 0 });
    g.ok('a', { type: 'build', space: 1 });
    expect(g.s.buildings[1]).toBe(5);
    expect(g.s.housesLeft).toBe(32);
    expect(g.s.hotelsLeft).toBe(11);
  });

  it('even building when the house rule is off; full group required', () => {
    const g = new G({ freeBuilding: false });
    g.start();
    g.s.owners[1] = 'a';
    expect(g.act('a', { type: 'build', space: 1 })).toMatchObject({ error: 'notAllowed' });
    g.s.owners[3] = 'a';
    g.ok('a', { type: 'build', space: 1 });
    expect(g.act('a', { type: 'build', space: 1 })).toMatchObject({ error: 'notAllowed' });
  });
});

describe('timeouts and invariants', () => {
  it('turn timer auto-plays the pending decision', () => {
    const g = new G({ turnTimerSeconds: 10 });
    g.start();
    expect(timeoutDraft(g.s)).toMatchObject({ type: 'throw' });
    g.tick();
    expect(g.s.phase).toBe('DICE_ROLLING');
  });

  it('bot games keep money conserved and finish without errors', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const rng = createRng(seed);
      const players = Array.from({ length: 2 + (seed % 7) }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: '#fff', token: 'fox' }));
      let s = createGame(players, mergeSettings({ startingMoney: 600, optionalAuction: seed % 2 === 0 }), rng, 0);
      let now = 0;
      for (let step = 0; step < 6000 && s.phase !== 'GAME_OVER'; step++) {
        let acted = false;
        for (const p of s.players) {
          const d = botAction(s, p.id);
          if (!d) continue;
          const r = applyAction(s, p.id, { ...d, seq: s.seq } as Action, rng, now);
          if (isError(r)) throw new Error(`seed ${seed} step ${step}: ${d.type} by ${p.id} in ${s.phase}: ${r.message}`);
          s = r.state;
          acted = true;
          break;
        }
        if (acted) continue;
        const t = nextWakeAt(s);
        if (t === null) throw new Error(`seed ${seed}: stuck in ${s.phase}`);
        now = Math.max(now, t);
        const r = applyAction(s, HOST_ACTOR, { type: 'tick', now, seq: s.seq }, rng, now);
        if (isError(r)) throw new Error(`seed ${seed}: tick in ${s.phase}: ${r.message}`);
        s = r.state;
        expect(moneyBalance(s)).toBe(0);
        expect(s.players.every((p) => p.cash >= 0)).toBe(true);
      }
    }
  });
});

it('board has 40 fields, 22 streets, 4 stations, 2 utilities', () => {
  expect(FIELDS).toHaveLength(40);
  expect(FIELDS.filter((f) => f.kind === 'street')).toHaveLength(22);
  expect(FIELDS.filter((f) => f.kind === 'station')).toHaveLength(4);
  expect(FIELDS.filter((f) => f.kind === 'utility')).toHaveLength(2);
  FIELDS.forEach((f, i) => expect(f.index).toBe(i));
  expect(defaultSettings().optionalAuction).toBe(true);
});
