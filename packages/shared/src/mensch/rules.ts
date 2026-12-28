// Mensch ärgere dich nicht — pure rules engine (STUB: implemented by the test-writer agent).
//
// Contract (all functions are pure: they never mutate their input, they return a new state):
//
//   createGame(players)            -> GameState in phase 'playing', all pieces in base, turn 0,
//                                     dice null, rollsLeft 3 (everyone starts with all pieces home)
//   applyRoll(state, value 1..6)   -> { state, events }   current player rolls `value`
//   applyMove(state, piece)        -> { state, events }   current player moves `piece` by state.dice
//   legalMoves(state, color, dice) -> number[]            piece indices that may move
//   absoluteField(color, progress) -> 0..39 | null        track field for a progress (null if base/goal)
//   chooseBotMove(state)           -> number              a piece index from state.legalMoves
//
// Rules (standard German rules):
//  1. A 6 is needed to bring a piece out of the base onto its start field (progress 0).
//     With a 6, if a piece is in base and the own start field is not blocked by an own piece,
//     the player MUST bring a piece out (only base pieces are legal).
//  2. "Startfeld räumen": while the player still has pieces in base and one of their own pieces
//     stands on their start field, that piece must move off first if it can.
//  3. A piece moves exactly `dice` steps. It cannot land on a field occupied by an own piece.
//     Landing on an opponent piece captures it (sent back to base, progress -1).
//  4. Goal: progress 40..43, reached by exact count; a piece cannot move past 43 and cannot
//     jump over own pieces inside the goal.
//  5. If no piece is on the track (all in base or finished at the end of the goal so they cannot move),
//     the player gets up to 3 rolls to get a 6 (rollsLeft). Otherwise 1 roll.
//  6. Rolling a 6 grants another roll: after the move, or straight away when no piece can move.
//  7. If no legal move exists for the roll: event noMove; if rollsLeft > 0 the same player rolls
//     again, else the turn passes.
//  8. A player with all 4 pieces in 40..43 is finished (event finished, appended to ranking) and is
//     skipped from then on. When only one player is left unfinished, they are appended to the
//     ranking, phase becomes 'finished' and event gameOver is emitted.
//     Quick game (`quick`): two boats home finish a player, and the first one to do so ends the game;
//     the others rank by boats home, then by distance sailed.
// 10. With `actions`, a boat ending a dice move on a buoy triggers it (see actions.ts).
//  9. When the turn passes, rollsLeft is set to 3 if the next player has no piece that can ever
//     move without a 6 (i.e. all on-board pieces are either in base or packed at the goal end),
//     otherwise 1.

import {
  BASE,
  PIECES_PER_PLAYER,
  SIX_COLORS,
  boardColors,
  goalEnd,
  goalStart,
  isSafeField,
  startOffset,
  trackLength,
  type BoardSize,
  type Color,
  type GameEvent,
  type GameState,
  type Player,
} from './types';
import { CANNON_REACH, CURRENT_STEPS, WIND_STEPS, actionAt, type ActionKind } from './actions';

type Pieces = Record<Color, number[]>;

/** a full table of pieces; colours without one start in their base */
export function piecesOf(from?: Partial<Pieces>): Pieces {
  return Object.fromEntries(SIX_COLORS.map((c) => [c, [...(from?.[c] ?? Array<number>(PIECES_PER_PLAYER).fill(BASE))]])) as Pieces;
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    players: state.players.map((p) => ({ ...p })),
    pieces: piecesOf(state.pieces),
    legalMoves: [...state.legalMoves],
    ranking: [...state.ranking],
    opening: state.opening ? { rolls: { ...state.opening.rolls }, contenders: [...state.opening.contenders] } : null,
    ...(state.ringed ? { ringed: state.ringed.map((r) => ({ ...r })) } : {}),
    version: state.version + 1,
  };
}

export function currentPlayer(state: GameState): Player {
  return state.players[state.turn];
}

export function absoluteField(color: Color, progress: number, board?: BoardSize): number | null {
  if (progress < 0 || progress >= trackLength(board)) return null;
  return (startOffset(color, board) + progress) % trackLength(board);
}

export function createGame(players: Player[], board: BoardSize = 4): GameState {
  if (players.length < 2 || players.length > board) throw new Error(`A game needs 2 to ${board} players`);
  const seen = new Set<Color>();
  for (const p of players) {
    if (!boardColors(board).includes(p.color)) throw new Error(`Unknown colour: ${p.color}`);
    if (seen.has(p.color)) throw new Error(`Duplicate colour: ${p.color}`);
    seen.add(p.color);
  }
  return {
    ...(board === 6 ? { board } : {}),
    phase: 'playing',
    players: players.map((p) => ({ ...p })),
    pieces: piecesOf(),
    turn: 0,
    dice: null,
    rollsLeft: 3,
    legalMoves: [],
    ranking: [],
    version: 0,
  };
}

/** Can this single piece move by `dice` (ignoring the base/start-field priority rules)? */
function canStep(own: number[], i: number, dice: number, color: Color, board?: BoardSize): boolean {
  const p = own[i];
  if (p < 0) return false;
  const target = p + dice;
  if (target > goalEnd(board)) return false;
  // none of my own jumped over inside the goal
  for (let f = Math.max(p + 1, goalStart(board)); f < target; f++) if (own.includes(f)) return false;
  // and none on the target, unless it is a safe field where pieces stand side by side
  const field = absoluteField(color, target, board);
  return !own.includes(target) || (field !== null && isSafeField(field, board));
}

export function isRinged(state: GameState, color: Color, piece: number): boolean {
  return !!state.ringed?.some((r) => r.color === color && r.piece === piece);
}

/** opponent pieces of `color` standing on the absolute track field */
function opponentsAt(state: GameState, color: Color, field: number): { color: Color; piece: number; from: number }[] {
  return state.players.flatMap((pl) =>
    pl.color === color
      ? []
      : state.pieces[pl.color].flatMap((q, piece) => (absoluteField(pl.color, q, state.board) === field ? [{ color: pl.color, piece, from: q }] : [])),
  );
}

/** an opponent under a Rettungsring sits on this field, so nobody else may end there */
function ringBlocks(state: GameState, color: Color, progress: number): boolean {
  const field = absoluteField(color, progress, state.board);
  return field !== null && !isSafeField(field, state.board) && opponentsAt(state, color, field).some((o) => isRinged(state, o.color, o.piece));
}

export function legalMoves(state: GameState, color: Color, dice: number): number[] {
  if (!Number.isInteger(dice) || dice < 1 || dice > 6) return [];
  const own = state.pieces[color];
  const baseIdx = own.map((p, i) => (p === BASE ? i : -1)).filter((i) => i >= 0);
  const startIdx = own.indexOf(0);
  const can = (i: number) => canStep(own, i, dice, color, state.board) && !ringBlocks(state, color, own[i] + dice);
  if (baseIdx.length > 0) {
    if (dice === 6 && startIdx === -1) return baseIdx; // rule 1
    if (startIdx !== -1 && can(startIdx)) return [startIdx]; // rule 2
  }
  const result: number[] = [];
  for (let i = 0; i < own.length; i++) if (can(i)) result.push(i);
  return result;
}

const boatsHome = (own: number[], board?: BoardSize) => own.filter((p) => p >= goalStart(board)).length;

/** boats in the goal that finish a player */
export const boatsToWin = (state: Pick<GameState, 'quick'>) => (state.quick ? 2 : PIECES_PER_PLAYER);

/** moves a piece (which loses its ring) and throws out whoever it lands on */
function sail(s: GameState, color: Color, piece: number, to: number, events: GameEvent[]): void {
  const from = s.pieces[color][piece];
  s.pieces[color][piece] = to;
  if (s.ringed) s.ringed = s.ringed.filter((r) => r.color !== color || r.piece !== piece);
  events.push({ type: 'moved', color, piece, from, to });
  const field = absoluteField(color, to, s.board);
  if (field === null || isSafeField(field, s.board)) return;
  for (const o of opponentsAt(s, color, field)) {
    s.pieces[o.color][o.piece] = BASE;
    events.push({ type: 'captured', color: o.color, piece: o.piece, by: color, from: o.from });
  }
}

/** may a buoy carry this piece to `to`? Not onto an own boat or one under a ring. */
function free(s: GameState, color: Color, to: number): boolean {
  const field = absoluteField(color, to, s.board);
  const own = field !== null && isSafeField(field, s.board) ? false : s.pieces[color].includes(to);
  return !own && !ringBlocks(s, color, to);
}

/** the nearest opponent boat the cannon on `field` can hit */
function cannonTarget(s: GameState, color: Color, field: number) {
  for (let d = 1; d <= CANNON_REACH; d++) {
    const at = (field + d) % trackLength(s.board);
    if (isSafeField(at, s.board)) continue;
    const hit = opponentsAt(s, color, at).find((o) => !isRinged(s, o.color, o.piece));
    if (hit) return hit;
  }
  return null;
}

/** where Rückenwind or Strömung would carry a boat from `progress`; null = it stays */
function carried(s: GameState, color: Color, action: ActionKind, progress: number): number | null {
  if (action !== 'wind' && action !== 'current') return null;
  const to = progress + (action === 'wind' ? WIND_STEPS : CURRENT_STEPS);
  return to < trackLength(s.board) && free(s, color, to) ? to : null;
}

/** triggers the buoy the piece has just landed on; returns true when the player rolls again */
function trigger(s: GameState, color: Color, piece: number, events: GameEvent[]): boolean {
  const progress = s.pieces[color][piece];
  const field = absoluteField(color, progress, s.board);
  const action = field === null ? null : actionAt(field);
  if (field === null || !action) return false;
  const event: Extract<GameEvent, { type: 'action' }> = { type: 'action', action, field, color, piece, done: false };
  events.push(event);
  const to = carried(s, color, action, progress);
  if (to !== null) {
    event.done = true;
    sail(s, color, piece, to, events);
  } else if (action === 'gull') {
    event.done = true;
    return true;
  } else if (action === 'ring') {
    event.done = true;
    s.ringed = [...(s.ringed ?? []), { color, piece }];
  } else if (action === 'cannon') {
    const hit = cannonTarget(s, color, field);
    if (hit) {
      event.done = true;
      s.pieces[hit.color][hit.piece] = BASE;
      events.push({ type: 'captured', color: hit.color, piece: hit.piece, by: color, from: hit.from, shot: true });
    }
  } else if (action === 'tug') {
    const waiting = s.pieces[color].indexOf(BASE);
    if (waiting !== -1 && !s.pieces[color].includes(0)) {
      event.done = true;
      sail(s, color, waiting, 0, events);
    }
  }
  return false;
}

/** quick game: the winner, then everyone else by boats home and distance sailed */
function quickRanking(s: GameState, winner: Color): Color[] {
  const sailed = (c: Color) => s.pieces[c].reduce((sum, p) => sum + Math.max(0, p + 1), 0);
  const rest = s.players
    .map((p) => p.color)
    .filter((c) => c !== winner)
    .sort((a, b) => boatsHome(s.pieces[b], s.board) - boatsHome(s.pieces[a], s.board) || sailed(b) - sailed(a));
  return [winner, ...rest];
}

/** Rule 9: 3 rolls when nothing can move without first rolling a 6, otherwise 1. */
function rollsFor(own: number[], board?: BoardSize): number {
  const stuck = own.every((p) => {
    if (p === BASE) return true;
    if (p < goalStart(board)) return false;
    for (let f = p + 1; f <= goalEnd(board); f++) if (!own.includes(f)) return false;
    return true;
  });
  return stuck ? 3 : 1;
}

/** Adds the start roll-off to a fresh game: everyone rolls once, the highest number begins. */
export function withOpening(state: GameState): GameState {
  return { ...state, opening: { rolls: {}, contenders: state.players.map((p) => p.color) }, rollsLeft: 1 };
}

const seatOf = (s: GameState, c: Color) => s.players.findIndex((p) => p.color === c);

/** One roll of the start roll-off; the next contender rolls, or the round is decided. */
function openingRoll(s: GameState, color: Color, value: number, events: GameEvent[]): void {
  const o = s.opening!;
  o.rolls[color] = value;
  s.dice = null;
  s.legalMoves = [];
  const next = o.contenders.find((c) => o.rolls[c] === undefined);
  if (next) {
    s.turn = seatOf(s, next);
    s.rollsLeft = 1;
    events.push({ type: 'turnPassed', to: next });
    return;
  }
  const best = Math.max(...o.contenders.map((c) => o.rolls[c]!));
  const top = o.contenders.filter((c) => o.rolls[c] === best);
  if (top.length > 1) {
    for (const c of top) delete o.rolls[c];
    o.contenders = top;
    s.turn = seatOf(s, top[0]);
    s.rollsLeft = 1;
    events.push({ type: 'openingTie', colors: top, value: best }, { type: 'turnPassed', to: top[0] });
    return;
  }
  s.opening = null;
  s.turn = seatOf(s, top[0]);
  s.rollsLeft = rollsFor(s.pieces[top[0]], s.board);
  events.push({ type: 'openingWinner', color: top[0], value: best, rolls: { ...o.rolls } }, { type: 'turnPassed', to: top[0] });
}

function nextTurn(state: GameState): number {
  const n = state.players.length;
  for (let k = 1; k <= n; k++) {
    const idx = (state.turn + k) % n;
    if (!state.ranking.includes(state.players[idx].color)) return idx;
  }
  return state.turn;
}

/** uses up a throw earned on top; false when there is none */
function takeExtra(s: GameState): boolean {
  if (!s.extra) return false;
  s.extra -= 1;
  s.rollsLeft = rollsFor(s.pieces[currentPlayer(s).color], s.board);
  return true;
}

function passTurn(s: GameState, events: GameEvent[]): void {
  delete s.extra;
  s.turn = nextTurn(s);
  s.dice = null;
  s.legalMoves = [];
  const c = s.players[s.turn].color;
  s.rollsLeft = rollsFor(s.pieces[c], s.board);
  events.push({ type: 'turnPassed', to: c });
}

export function applyRoll(
  state: GameState,
  value: number,
): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing') throw new Error(`Cannot roll: game phase is '${state.phase}'`);
  if (state.dice !== null) throw new Error('Cannot roll: the dice was already rolled, move a piece first');
  if (!Number.isInteger(value) || value < 1 || value > 6)
    throw new Error(`Invalid dice value: ${value}`);
  const s = cloneState(state);
  const color = currentPlayer(s).color;
  const events: GameEvent[] = [{ type: 'rolled', color, value }];
  if (s.opening) {
    openingRoll(s, color, value, events);
    return { state: s, events };
  }
  s.rollsLeft = Math.max(0, s.rollsLeft - 1);
  const moves = legalMoves(s, color, value);
  if (moves.length > 0) {
    s.dice = value;
    s.legalMoves = moves;
    return { state: s, events };
  }
  events.push({ type: 'noMove', color });
  s.dice = null;
  s.legalMoves = [];
  // a 6 always earns another roll, even when no piece can use it
  if (value === 6) s.rollsLeft = Math.max(s.rollsLeft, 1);
  if (s.rollsLeft <= 0 && !takeExtra(s)) passTurn(s, events);
  return { state: s, events };
}

export function applyMove(
  state: GameState,
  piece: number,
): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing') throw new Error(`Cannot move: game phase is '${state.phase}'`);
  if (state.dice === null) throw new Error('Cannot move: the dice has not been rolled yet');
  const color = currentPlayer(state).color;
  const dice = state.dice;
  if (!legalMoves(state, color, dice).includes(piece))
    throw new Error(`Illegal move: piece ${piece} of ${color} cannot move ${dice}`);
  const s = cloneState(state);
  const events: GameEvent[] = [];
  const from = s.pieces[color][piece];
  sail(s, color, piece, from === BASE ? 0 : from + dice, events);
  const again = s.actions ? trigger(s, color, piece, events) : false;

  let finishedNow = false;
  if (boatsHome(s.pieces[color], s.board) >= boatsToWin(s)) {
    finishedNow = true;
    s.ranking.push(color);
    events.push({ type: 'finished', color, place: s.ranking.length });
    const left = s.players.filter((p) => !s.ranking.includes(p.color));
    if (s.quick || left.length <= 1) {
      if (s.quick) s.ranking = quickRanking(s, color);
      else if (left.length === 1) s.ranking.push(left[0].color);
      s.phase = 'finished';
      s.dice = null;
      s.legalMoves = [];
      s.rollsLeft = 0;
      events.push({ type: 'gameOver', ranking: [...s.ranking] });
      return { state: s, events };
    }
  }

  s.dice = null;
  s.legalMoves = [];
  if ((dice === 6 || again) && !finishedNow) {
    s.rollsLeft = rollsFor(s.pieces[color], s.board);
    if (dice === 6 && again) s.extra = (s.extra ?? 0) + 1;
  } else if (finishedNow || !takeExtra(s)) {
    passTurn(s, events);
  }
  return { state: s, events };
}

/** Deterministic bot: capture > bring out > into goal > save endangered piece > furthest ahead. */
export function chooseBotMove(state: GameState): number {
  if (state.legalMoves.length === 0) throw new Error('Bot has no legal move to choose from');
  const color = currentPlayer(state).color;
  const dice = state.dice ?? 0;
  const own = state.pieces[color];
  const others = state.players.filter((p) => p.color !== color);

  /** what the buoy at the end of this move is worth */
  const buoy = (to: number): number => {
    const field = absoluteField(color, to, state.board);
    const action = state.actions && field !== null ? actionAt(field) : null;
    if (!action || field === null) return 0;
    if (action === 'gull') return 400;
    if (action === 'ring') return 300;
    if (action === 'cannon') return cannonTarget(state, color, field) ? 8000 : 0;
    if (action === 'tug') return own.includes(BASE) && !own.includes(0) ? 4000 : 0;
    const carry = carried(state, color, action, to);
    return carry === null ? 0 : (carry - to) * 40;
  };

  const threatened = (abs: number | null): boolean => {
    if (abs === null || isSafeField(abs, state.board)) return false;
    return others.some((pl) =>
      state.pieces[pl.color].some((q) => {
        const a = absoluteField(pl.color, q, state.board);
        if (a === null) return false;
        const dist = (abs - a + trackLength(state.board)) % trackLength(state.board);
        return dist >= 1 && dist <= 6;
      }),
    );
  };

  let best = state.legalMoves[0];
  let bestScore = -Infinity;
  for (const i of state.legalMoves) {
    const from = own[i];
    const to = from === BASE ? 0 : from + dice;
    const abs = absoluteField(color, to, state.board);
    let score = to + buoy(to); // furthest ahead, plus what the buoy there does
    const captures =
      abs !== null &&
      !isSafeField(abs, state.board) &&
      others.some((pl) => state.pieces[pl.color].some((q) => absoluteField(pl.color, q, state.board) === abs));
    if (captures) score += 10000;
    if (from === BASE) score += 5000;
    if (to >= goalStart(state.board) && from < goalStart(state.board)) score += 3000;
    if (threatened(absoluteField(color, from, state.board))) score += 1000;
    if (threatened(abs)) score -= 500;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}
