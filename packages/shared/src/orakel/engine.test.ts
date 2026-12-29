import { describe, expect, it } from 'vitest';
import { createRng } from '../stadtgold/rng';
import {
  applyAction,
  botAction,
  canPlay,
  createGame,
  BLIND_CARD,
  minBid,
  isError,
  makeDeck,
  NARR,
  ORAKEL,
  roundsFor,
  scoreFor,
  trickWinner,
  viewFor,
  type Card,
  type Play,
  type State,
} from './engine';

const c = (suit: Card['suit'], rank: number, id = 0): Card => ({ id, suit, rank });
const orakel = (id = 52): Card => ({ id, suit: null, rank: ORAKEL });
const narr = (id = 56): Card => ({ id, suit: null, rank: NARR });
const plays = (...cards: Card[]): Play[] => cards.map((card, i) => ({ player: `p${i}`, card }));
const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, sign: 'aries' }));

function act(s: State, a: Parameters<typeof applyAction>[2], rng = createRng(1)): State {
  const r = applyAction(s, s.players[s.current]!.id, a, rng);
  if (isError(r)) throw new Error(r.message);
  return r.state;
}

describe('deck and setup', () => {
  it('has 60 cards: 52 suited, 4 Orakel, 4 Narren', () => {
    const d = makeDeck();
    expect(d).toHaveLength(60);
    expect(d.filter((x) => x.rank === ORAKEL)).toHaveLength(4);
    expect(d.filter((x) => x.rank === NARR)).toHaveLength(4);
    expect(new Set(d.map((x) => x.id)).size).toBe(60);
  });
  it('plays 60 / players rounds', () => {
    expect(roundsFor(3)).toBe(20);
    expect(roundsFor(4)).toBe(15);
    expect(roundsFor(6)).toBe(10);
  });
  it('round 1 deals one card each and turns up trump', () => {
    const { state } = createGame(seats(4), createRng(3));
    expect(state.round).toBe(1);
    expect(state.players.every((p) => p.hand.length === 1)).toBe(true);
    expect(state.trumpCard).not.toBeNull();
    expect(state.deck).toHaveLength(56);
  });
});

describe('tricks', () => {
  it('first Orakel wins', () => {
    expect(trickWinner(plays(c('wald', 13), orakel(52), orakel(53)), 'wald')).toBe(1);
  });
  it('highest trump beats the led suit', () => {
    expect(trickWinner(plays(c('wald', 13), c('feuer', 2), c('feuer', 5)), 'feuer')).toBe(2);
  });
  it('highest of the led suit wins without trump', () => {
    expect(trickWinner(plays(c('wald', 4), c('stern', 13), c('wald', 9)), null)).toBe(2);
  });
  it('a Narr lead lets the next card set the suit', () => {
    expect(trickWinner(plays(narr(), c('stern', 3), c('wald', 13)), null)).toBe(1);
  });
  it('only Narren: the first Narr wins', () => {
    expect(trickWinner(plays(narr(56), narr(57), narr(58)), 'wald')).toBe(0);
  });
  it('must follow suit, but Orakel and Narr may always be played', () => {
    const hand = [c('wald', 2, 1), c('stern', 9, 2), orakel(52), narr(56)];
    const trick = plays(c('wald', 7, 3));
    expect(canPlay(hand, trick, hand[0]!)).toBe(true);
    expect(canPlay(hand, trick, hand[1]!)).toBe(false);
    expect(canPlay(hand, trick, hand[2]!)).toBe(true);
    expect(canPlay(hand, trick, hand[3]!)).toBe(true);
  });
  it('after an Orakel lead anything may follow', () => {
    const hand = [c('wald', 2, 1), c('stern', 9, 2)];
    expect(canPlay(hand, plays(orakel()), hand[1]!)).toBe(true);
  });
});

describe('bids and scoring', () => {
  it('scores 20 + 10 per trick when exact, -10 per trick off', () => {
    expect(scoreFor(0, 0)).toBe(20);
    expect(scoreFor(2, 2)).toBe(40);
    expect(scoreFor(1, 3)).toBe(-20);
    expect(scoreFor(3, 1)).toBe(-20);
  });
  it('the first bidders may bid 0; the dealer must bid at least the missing tricks', () => {
    let { state: s } = createGame(seats(3), createRng(5));
    if (s.phase === 'trump') s = act(s, { type: 'trump', seq: s.seq, suit: 'wald' });
    expect(s.current).not.toBe(s.dealer);
    expect(minBid(s)).toBe(0);
    expect(viewFor(s, s.players[s.current]!.id).minBid).toBe(0);
    // round 1: two players bid 0, the dealer must bid 1
    s = act(s, { type: 'bid', seq: s.seq, bid: 0 });
    s = act(s, { type: 'bid', seq: s.seq, bid: 0 });
    expect(s.current).toBe(s.dealer);
    expect(minBid(s)).toBe(1);
    expect(viewFor(s, s.players[s.dealer]!.id).minBid).toBe(1);
    const r = applyAction(s, s.players[s.current]!.id, { type: 'bid', seq: s.seq, bid: 0 }, createRng(1));
    expect(isError(r)).toBe(true);
    s = act(s, { type: 'bid', seq: s.seq, bid: 1 });
    expect(s.phase).toBe('play');
    expect(s.current).toBe((s.dealer + 1) % 3);
  });
  it('the dealer may bid more than the missing tricks, and anything once they are reached', () => {
    let { state: s } = createGame(seats(3), createRng(5));
    if (s.phase === 'trump') s = act(s, { type: 'trump', seq: s.seq, suit: 'wald' });
    s = act(s, { type: 'bid', seq: s.seq, bid: 1 });
    s = act(s, { type: 'bid', seq: s.seq, bid: 0 });
    expect(minBid(s)).toBe(0);
    s = act(s, { type: 'bid', seq: s.seq, bid: 1 });
    expect(s.phase).toBe('play');
  });
  it('rejects actions out of turn and stale seqs', () => {
    const { state: s } = createGame(seats(3), createRng(5));
    const other = s.players[(s.current + 1) % 3]!.id;
    expect(isError(applyAction(s, other, { type: 'bid', seq: s.seq, bid: 0 }, createRng(1)))).toBe(true);
    expect(isError(applyAction(s, s.players[s.current]!.id, { type: 'bid', seq: s.seq + 3, bid: 0 }, createRng(1)))).toBe(true);
  });
});

describe('views', () => {
  it('round 1 is blind: nobody sees their card, it is played face down', () => {
    let { state: s } = createGame(seats(4), createRng(2));
    const v = viewFor(s, 'p1');
    expect(v.blind).toBe(true);
    expect(v.hand).toEqual([]);
    expect(v.hidden).toBe(1);
    expect(JSON.stringify(v)).not.toContain('"deck"');
    expect(v.players.every((p) => p.count === 1)).toBe(true);
    while (s.phase !== 'play') s = act(s, botAction(s)!);
    const who = s.players[s.current]!;
    expect(viewFor(s, who.id).playable).toEqual([BLIND_CARD]);
    const card = who.hand[0]!;
    s = act(s, { type: 'play', seq: s.seq, card: BLIND_CARD });
    expect(s.trick[0]!.card).toEqual(card);
  });
  it('from round 2 on the own hand is shown, and only that', () => {
    let { state: s } = createGame(seats(4), createRng(2));
    while (s.round === 1) s = act(s, botAction(s)!);
    const v = viewFor(s, 'p1');
    expect(v.blind).toBe(false);
    expect(v.hand).toEqual(s.players[1]!.hand);
    expect(v.hidden).toBe(0);
  });
});

describe('a whole game of bots', () => {
  for (const n of [3, 4, 5, 6]) {
    it(`${n} players play every round to the end`, () => {
      const rng = createRng(11 + n);
      let { state: s } = createGame(seats(n), rng);
      let guard = 0;
      while (s.phase !== 'gameOver' && guard++ < 5000) {
        const a = botAction(s)!;
        const r = applyAction(s, s.players[s.current]!.id, a, rng);
        if (isError(r)) throw new Error(`${r.message} in round ${s.round}`);
        s = r.state;
        // bids always reach at least the round
        if (s.phase === 'play' && s.trick.length === 0 && s.trickNo === 0) expect(s.players.reduce((x, p) => x + (p.bid ?? 0), 0)).toBeGreaterThanOrEqual(s.round);
      }
      expect(s.phase).toBe('gameOver');
      expect(s.round).toBe(roundsFor(n));
      expect(s.players.every((p) => p.history.length === roundsFor(n))).toBe(true);
      // the last round deals every card: no trump card
      expect(s.trumpCard).toBeNull();
      const top = Math.max(...s.players.map((p) => p.score));
      expect(s.winners.length).toBeGreaterThan(0);
      for (const w of s.winners) expect(s.players.find((p) => p.id === w)!.score).toBe(top);
    });
  }
});

describe('sky signs', () => {
  const play = (seed: number) => {
    const rng = createRng(seed);
    let { state } = createGame(seats(4), rng, { rounds: 10, skies: true });
    const seen: { round: number; sky: unknown; trump: unknown }[] = [];
    const scored: { before: State; results: { player: string; bid: number; tricks: number; delta: number }[] }[] = [];
    for (let i = 0; i < 2000 && state.phase !== 'gameOver'; i++) {
      const before = state;
      const r = applyAction(state, state.players[state.current]!.id, botAction(state)!, rng);
      if (isError(r)) throw new Error(r.message);
      state = r.state;
      for (const e of r.events) {
        if (e.type === 'dealt') seen.push({ round: e.round, sky: e.sky, trump: e.trumpCard });
        if (e.type === 'scored') scored.push({ before, results: e.results });
      }
    }
    return { state, seen, scored };
  };
  it('a game in a room has 10 rounds, every second one under a sign, never the same twice in a row', () => {
    for (let seed = 1; seed < 12; seed++) {
      const { state, seen } = play(seed);
      expect(state.phase).toBe('gameOver');
      expect(state.round).toBe(10);
      expect(seen.every((x) => !!x.sky === (x.round % 2 === 0))).toBe(true);
      const signs = seen.filter((x) => x.sky).map((x) => x.sky);
      expect(signs.every((x, i) => x !== signs[i - 1])).toBe(true);
      // nothing can wander without a trump
      expect(seen.some((x) => x.sky === 'wandelstern' && (x.trump as Card | null)?.rank === NARR)).toBe(false);
    }
  });
  it('Doppelmond doubles the points, Sternschnuppe gives 20 for the last trick', () => {
    let moons = 0;
    let stars = 0;
    for (let seed = 1; seed < 12; seed++)
      for (const { before, results } of play(seed).scored) {
        const extra = results.map((r) => r.delta - scoreFor(r.bid, r.tricks));
        if (before.sky === 'doppelmond') {
          moons++;
          expect(results.every((r) => r.delta === 2 * scoreFor(r.bid, r.tricks))).toBe(true);
        } else if (before.sky === 'sternschnuppe') {
          stars++;
          expect(extra.filter((x) => x === 20)).toHaveLength(1);
          expect(extra.filter((x) => x === 0)).toHaveLength(results.length - 1);
        } else expect(extra.every((x) => x === 0)).toBe(true);
      }
    expect(moons).toBeGreaterThan(0);
    expect(stars).toBeGreaterThan(0);
  });
});
