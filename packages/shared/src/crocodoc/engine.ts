// Crocodoc: a crocodile at the dentist. Pure rules engine (the host keeps the state; views leave out
// the one tooth that triggers the bite).
//
// Rules
// - 2-6 players sit round the crocodile. It has 13 teeth in its lower jaw; one of them, picked at
//   random, snaps the mouth shut.
// - On your turn you press one tooth that is still up. A pressed tooth stays down for the round.
// - If it was the wrong one the crocodile bites: you are out. The teeth come up again, a new tooth is
//   picked, and the next player after you goes on.
// - The last player left wins.

import type { Rng } from '../stadtgold/rng';

export const TEETH = 13;
export const EGG_SLOTS=24;
/** one laid egg in this many is golden */
export const GOLD_ONE_IN=25;
export const eggDuration=(launch:boolean)=>launch?4250:1150;
export const CR_MIN_PLAYERS = 2;
export const CR_MAX_PLAYERS = 6;

/** How long the table animates events (ms), shared so the host's bots wait for it. */
export const CR_ANIM = {
  /** the finger presses a safe tooth and pulls back */
  press: 480,
  /** the finger presses the wrong tooth, the jaws snap shut and open again */
  bite: 1700,
  /** the teeth come up again for the next round */
  round: 700,
};

export interface Player {
  id: string;
  name: string;
  color: string;
  out: boolean;
  /** 1 for the first to be bitten, 2 for the next ... */
  outRank?: number;
}

export type Phase = 'play' | 'gameOver';

export interface State {
  players: Player[];
  current: number;
  phase: Phase;
  /** per tooth: pressed down in this round */
  used: boolean[];
  /** Corn colours persist across reconnects; only Ei Alarm uses this. */
  pegs?: (string|null)[];
  /** the tooth that snaps the jaws shut (secret: views leave it out) */
  trap: number;
  /** 1 for the first round, counts up after every bite */
  round: number;
  winner: string | null;
  /** bumps with every accepted action */
  seq: number;
}

export type Action = { type: 'press'; seq: number; tooth: number };

export type GameEvent =
  | { type: 'started'; players: string[] }
  | { type: 'pressed'; player: string; tooth: number; bite: boolean; /** Ei Alarm: what Hildegard does (4: she lays an egg), and whether the egg is golden */ gag?: number; gold?: boolean }
  | { type: 'out'; player: string }
  | { type: 'round'; round: number }
  | { type: 'won'; player: string }
  | { type: 'turnStarted'; player: string };

export type Result = { state: State; events: GameEvent[] } | { error: 'NOT_YOUR_TURN' | 'ILLEGAL' | 'STALE'; message: string };

export function isError(r: Result): r is Extract<Result, { error: string }> {
  return 'error' in r;
}

export function createGame(seats: { id: string; name: string; color: string }[], rng: Rng, egg=false): State {
  const count=egg?EGG_SLOTS:TEETH;
  return {
    players: seats.map((s) => ({ id: s.id, name: s.name, color: s.color, out: false })),
    current: rng.int(0, seats.length - 1),
    phase: 'play',
    used: Array<boolean>(count).fill(false),
    ...(egg?{pegs:Array<string|null>(count).fill(null)}:{}),
    trap: rng.int(0, count - 1),
    round: 1,
    winner: null,
    seq: 0,
  };
}

/** teeth that may still be pressed */
export const teethUp = (s: Pick<State, 'used'>): number[] => s.used.flatMap((u, i) => (u ? [] : [i]));

const clone = (s: State): State => ({ ...s, players: s.players.map((p) => ({ ...p })), used: [...s.used] });

function nextAlive(s: State, from: number): number {
  let i = from;
  do i = (i + 1) % s.players.length;
  while (s.players[i]!.out);
  return i;
}

export function applyAction(state: State, playerId: string, action: Action, rng: Rng): Result {
  if (state.phase === 'gameOver') return { error: 'ILLEGAL', message: 'Das Spiel ist vorbei.' };
  if (action.seq !== state.seq) return { error: 'STALE', message: 'Der Tisch hat sich schon weiterbewegt.' };
  const cur = state.players[state.current]!;
  if (cur.id !== playerId) return { error: 'NOT_YOUR_TURN', message: 'Du bist nicht dran.' };
  if (action.type !== 'press' || !Number.isInteger(action.tooth) || action.tooth < 0 || action.tooth >= state.used.length) return { error: 'ILLEGAL', message: state.pegs?'Ungültiger Steckplatz.':'Diesen Zahn gibt es nicht.' };
  if (state.used[action.tooth]) return { error: 'ILLEGAL', message: state.pegs?'Hier steckt schon Mais.':'Dieser Zahn ist schon unten.' };

  const s = clone(state);
  const events: GameEvent[] = [];
  const bite = action.tooth === s.trap;
  s.used[action.tooth] = true;
  if(s.pegs){s.pegs=[...s.pegs];s.pegs[action.tooth]=cur.color;}
  const gag = s.pegs && !bite ? rng.int(0, 5) : undefined;
  events.push({ type: 'pressed', player: cur.id, tooth: action.tooth, bite, ...(gag === undefined ? {} : { gag }), ...(gag === 4 && rng.int(1, GOLD_ONE_IN) === 1 ? { gold: true } : {}) });
  if (!bite) {
    s.current = nextAlive(s, s.current);
    events.push({ type: 'turnStarted', player: s.players[s.current]!.id });
  } else {
    const me = s.players[s.current]!;
    me.out = true;
    me.outRank = s.players.filter((p) => p.out).length;
    events.push({ type: 'out', player: me.id });
    const left = s.players.filter((p) => !p.out);
    if (left.length <= 1) {
      s.phase = 'gameOver';
      s.winner = left[0]?.id ?? null;
      if (s.winner) events.push({ type: 'won', player: s.winner });
    } else {
      s.used.fill(false);
      s.pegs?.fill(null);
      s.trap = rng.int(0, s.used.length - 1);
      s.round += 1;
      s.current = nextAlive(s, s.current);
      events.push({ type: 'round', round: s.round }, { type: 'turnStarted', player: s.players[s.current]!.id });
    }
  }
  s.seq += 1;
  return { state: s, events };
}

// ---------- views ----------

/** what the players see: everything but the tooth that bites */
export type View = Omit<State, 'trap'>;

export function viewFor(s: State): View {
  const { trap: _trap, ...rest } = s;
  return rest;
}

/** Time the table needs to show these events. */
export function animTime(events: GameEvent[]): number {
  let t = 0;
  for (const e of events) {
    if (e.type === 'pressed') t += e.bite ? CR_ANIM.bite : CR_ANIM.press;
    else if (e.type === 'round') t += CR_ANIM.round;
  }
  return t;
}

// ---------- bot ----------

/** A bot presses any tooth that is still up: nobody knows which one bites. */
export function botAction(s: State, rng: Rng): Action | null {
  if (s.phase === 'gameOver') return null;
  const up = teethUp(s);
  if (!up.length) return null;
  return { type: 'press', seq: s.seq, tooth: up[rng.int(0, up.length - 1)]! };
}
