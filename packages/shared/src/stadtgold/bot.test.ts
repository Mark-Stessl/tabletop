import { describe, expect, it } from 'vitest';
import { applyAction, timeoutAction } from './engine';
import { isError } from './types';
import { createRng } from './rng';
import { botAction, botActor } from './bot';
import type { Action } from './types';
import { checkInvariants, newGame } from './testutil';

/** plays an all-bot game; returns the final state and the number of actions */
function playOut(players: number, seed: number) {
  let s = newGame(players, { house: { timeLimitMinutes: 0 } }, seed);
  const bots = new Set(s.players.map((p) => p.id));
  const rng = createRng(seed * 7 + 1);
  let n = 0;
  for (; n < 1500 && s.phase !== 'gameOver'; n++) {
    const id = botActor(s, bots);
    expect(id).not.toBeNull();
    const draft = botAction(s, id!) ?? timeoutAction(s)!.action;
    const r = applyAction(s, id!, { ...draft, seq: s.seq } as Action, rng);
    if (isError(r)) throw new Error(`${draft.type}: ${r.message}`);
    s = r.state;
    if (n % 50 === 0) checkInvariants(s, `seed ${seed} step ${n}`);
  }
  return { s, n };
}

describe('Stadtgold bots', () => {
  it('play legal games without getting stuck (2–8 bots, several seeds)', () => {
    for (const [players, seed] of [[2, 1], [4, 3], [8, 5]] as const) {
      const { s, n } = playOut(players, seed);
      expect(n).toBeGreaterThan(10);
      // either finished or still moving after many turns (cautious bots can take long), never stuck
      checkInvariants(s);
    }
  });

  it('only bots that have to act are picked', () => {
    const s = newGame(3);
    expect(botActor(s, new Set(['p2']))).toBeNull(); // p1's turn, a human
    expect(botActor(s, new Set(['p1']))).toBe('p1');
    expect(botAction(s, 'p1')).toEqual({ type: 'roll' });
  });
});
