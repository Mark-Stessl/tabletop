// Test helpers for the Stadtgold engine (not part of the public API).
import { applyAction } from './engine';
import { getBoard } from './boards';
import { createGame } from './engine';
import { createRng, scriptedRng } from './rng';
import type { SettingsInput } from './settings';
import { isOwnable, type OwnableSpace } from './board';
import type { Action, ActionDraft, ActionError, ActionOk, State } from './types';

export const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

export function newGame(n = 3, settings: SettingsInput = {}, seed = 1, now = 0): State {
  return createGame(
    ids(n).map((id, i) => ({ id, name: `Player ${i + 1}`, color: `#${i}${i}${i}`, token: `token${i}` })),
    // the engine tests start straight in the first turn; the opening roll has its own tests
    { ...settings, house: { rollForStart: false, ...settings.house } },
    createRng(seed),
    now,
  );
}

/**
 * Deep-copy `s`, let `fn` mutate the copy, return it. Unless `fn` changed `supply` itself, every
 * player's house/hotel supply is recomputed from their buildings (so setups that place buildings stay valid).
 */
export function edit(s: State, fn: (c: State) => void): State {
  const c = structuredClone(s);
  const supplyBefore = JSON.stringify(c.supply);
  fn(c);
  if (JSON.stringify(c.supply) === supplyBefore) syncSupply(c);
  // test setup may change cash directly: keep the bank balance consistent so the invariant stays meaningful
  c.bankBalance = -(c.players.reduce((a, p) => a + p.cash, 0) + c.pot);
  return c;
}

/** Set every player's supply to the full supply minus what they have built. */
export function syncSupply(c: State): void {
  c.supply = {};
  for (const p of c.players) {
    let houses = 0;
    let hotels = 0;
    c.owners.forEach((o, i) => {
      if (o !== p.id) return;
      const l = c.buildings[i] ?? 0;
      if (l === 5) hotels++;
      else houses += l;
    });
    c.supply[p.id] = { houses: c.settings.official.houseSupply - houses, hotels: c.settings.official.hotelSupply - hotels };
  }
}

export const pl = (s: State, id: string) => s.players.find((p) => p.id === id)!;

/** Apply with pre-rolled dice (consumed by rng.int(1,6)); throws if the engine rejects. */
export function act(s: State, pid: string, draft: ActionDraft, dice: number[] = []): ActionOk {
  const r = applyAction(s, pid, { ...draft, seq: s.seq } as Action, scriptedRng(dice));
  if ('error' in r) throw new Error(`${draft.type} by ${pid} rejected: ${r.error} (${r.message})`);
  return r;
}

/** Apply and expect an error; returns it. The input state must be unchanged. */
export function actErr(s: State, pid: string, draft: ActionDraft, dice: number[] = []): ActionError {
  const before = JSON.stringify(s);
  const r = applyAction(s, pid, { ...draft, seq: s.seq } as Action, scriptedRng(dice));
  if (!('error' in r)) throw new Error(`${draft.type} by ${pid} should have been rejected`);
  expectUnchanged(before, s);
  return r;
}

function expectUnchanged(before: string, s: State) {
  if (JSON.stringify(s) !== before) throw new Error('input state was mutated');
}

/** Make `pid` the current player at the start of their turn, standing on `position`. */
export function turnOf(s: State, pid: string, position = 0): State {
  return edit(s, (c) => {
    c.current = pid;
    c.phase = pl(c, pid).inJail ? 'jailDecision' : 'awaitRoll';
    pl(c, pid).position = position;
    c.dice = null;
    c.doublesCount = 0;
    c.rollAgain = false;
  });
}

export function give(s: State, pid: string, spaces: number[]): State {
  return edit(s, (c) => {
    for (const i of spaces) c.owners[i] = pid;
  });
}

/** Put a specific card on top of a deck. */
export function topCard(s: State, deck: 'chance' | 'community', id: string): State {
  return edit(s, (c) => {
    const d = c.decks[deck];
    d.draw = [id, ...d.draw.filter((x) => x !== id)];
    d.discard = d.discard.filter((x) => x !== id);
  });
}

/** Check all global invariants; throws a descriptive error on violation. */
export function checkInvariants(s: State, label = ''): void {
  const board = getBoard(s.boardId);
  const bad = (msg: string): never => {
    throw new Error(`Invariant violated${label ? ` (${label})` : ''}: ${msg}`);
  };
  const cash = s.players.reduce((a, p) => a + p.cash, 0);
  if (cash + s.pot + s.bankBalance !== 0) bad(`money not conserved: ${cash} + ${s.pot} + ${s.bankBalance}`);
  if (s.pot < 0) bad('negative pot');
  const houses: Record<string, number> = {};
  const hotels: Record<string, number> = {};
  board.spaces.forEach((sp, i) => {
    const lvl = s.buildings[i]!;
    if (lvl > 0) {
      if (sp.kind !== 'property') bad(`building on non-property ${i}`);
      if (!s.owners[i]) bad(`building on unowned ${i}`);
      if (s.mortgaged[i]) bad(`building on mortgaged ${i}`);
      const o = s.owners[i] ?? '';
      if (lvl === 5) hotels[o] = (hotels[o] ?? 0) + 1;
      else houses[o] = (houses[o] ?? 0) + lvl;
    }
    if (s.mortgaged[i] && !s.owners[i]) bad(`mortgaged but unowned ${i}`);
    if (s.owners[i] && !isOwnable(sp)) bad(`owner on non-ownable ${i}`);
  });
  // every player has an own supply: built + left === the per-player supply
  for (const p of s.players) {
    const sup = s.supply[p.id];
    if (!sup) bad(`${p.id} has no building supply`);
    const h = houses[p.id] ?? 0;
    const H = hotels[p.id] ?? 0;
    if (sup!.houses < 0 || sup!.hotels < 0) bad(`${p.id} negative supply`);
    if (h + sup!.houses !== s.settings.official.houseSupply) bad(`${p.id} house supply: ${h} + ${sup!.houses}`);
    if (H + sup!.hotels !== s.settings.official.hotelSupply) bad(`${p.id} hotel supply: ${H} + ${sup!.hotels}`);
  }
  for (const p of s.players) {
    if (p.cash < 0) bad(`${p.id} has negative cash`);
    if (p.eliminated) {
      if (s.owners.includes(p.id)) bad(`${p.id} eliminated but owns property`);
      if (p.getOutCards.length) bad(`${p.id} eliminated but holds cards`);
    }
    if (p.position < 0 || p.position >= 40) bad('position out of range');
    if (p.inJail && p.position !== board.jailIndex) bad('in jail but not on jail space');
  }
  // card conservation: each deck's cards are in draw, discard or hands
  for (const deck of ['chance', 'community'] as const) {
    const total = s.decks[deck].draw.length + s.decks[deck].discard.length;
    const held = s.players.reduce((a, p) => a + p.getOutCards.filter((d) => d === deck).length, 0);
    if (total + held !== board[deck].length) bad(`${deck} deck lost cards`);
  }
  for (const sp of board.spaces) {
    if (isOwnable(sp as OwnableSpace) && s.owners[sp.index] && !s.players.some((p) => p.id === s.owners[sp.index])) bad('unknown owner');
  }
}
