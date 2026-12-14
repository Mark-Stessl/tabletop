import type { Rng } from '../stadtgold/rng';

export const groups = ['Senator', 'Bürger', 'Sklave', 'Römerin'] as const;
export type Guest = { id: number; group: (typeof groups)[number]; time: number; fee: number; left: number };
export const tricks = {
  haste: ['Große Hast', 'Entferne einen Marker bei einem eigenen Gast.', 5],
  front: ['Vordrängler', 'Stelle einen Wartenden an die Spitze seiner Schlange.', 5],
  fish: ['Fischvergiftung', 'Ein fremder Gast bleibt eine Runde länger.', 4],
  villa: ['Villa Dixius', 'Öffne einen separaten Platz bis zur Abreise eines Gastes.', 4],
  swap: ['Latrinenwechsel', 'Tausche zwei Wartende unterschiedlicher Schlangen.', 4],
  tip: ['Trinkgeld', 'Bei der nächsten Auszahlung erhältst du eine Sesterze extra.', 4],
  back: ['Rauswurf', 'Stelle einen Wartenden ans Ende seiner Schlange.', 4],
  bribe: ['Bestechung', 'Zahle eine Sesterze und ziehe zwei Aktionskarten.', 4],
  clean: ['Frühjahrsputz', 'Entferne bei zwei eigenen Gästen je einen Marker.', 3],
  rumor: ['Schlechte Gerüchte', 'Ein Gegner verliert eine zufällige Aktionskarte.', 3],
} as const;
export type Trick = keyof typeof tricks;
type Player = {
  id: string;
  name: string;
  seats: Guest[][];
  queue: Guest[];
  coins: number;
  tips: number;
  hand: Trick[];
};
export type State = {
  players: Player[];
  current: number;
  opening?: { round: number; dice: number[]; winner?: number; tiedAt?: number };
  phase: 'roll' | 'setup' | 'tick' | 'pay' | 'seat' | 'gameOver';
  seq: number;
  target: number;
  supply: Guest[];
  used: Guest[];
  deck: Trick[];
  discard: Trick[];
  log: string;
  event: string;
  plays: number;
  lost?: Lost;
};
type Lost = { player: number; card: Trick };
export type Action = { seq: number; key: string };
type Choice = { key: string; label: string; card?: Trick; targets: string[] };
export type View = Pick<State, 'opening' | 'current' | 'phase' | 'seq' | 'target' | 'log' | 'event'> & {
  players: (Omit<Player, 'hand'> & { cards: number })[];
  hand: Trick[];
  choices: Choice[];
  lastGuest?: Guest;
  lastCard?: Trick;
  /** the card a player just lost to a rumor; it is on top of the discard pile */
  lost?: Lost;
  remaining: number[];
};
const profiles = [
  [
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 5],
    [3, 3],
  ],
  [
    [1, 1],
    [2, 2],
    [3, 3],
    [2, 3],
    [4, 3],
  ],
  [
    [1, 1],
    [2, 1],
    [2, 2],
    [3, 2],
    [1, 1],
  ],
  [
    [1, 1],
    [2, 2],
    [3, 3],
    [3, 2],
    [4, 3],
  ],
];
/** every kind of guest card in the box, with how often it is there (for the card list) */
export const guestKinds = groups.map((group, k) => {
  const size = [15, 20, 20, 15];
  const first = size.slice(0, k).reduce((a, b) => a + b, 0);
  return profiles[k]!.map(([time, fee], i) => ({ id: first + i, group, time: time!, fee: fee!, left: time!, count: size[k]! / 5 }));
});
function draw<T>(pile: T[], spent: T[], rng: Rng) {
  if (!pile.length) pile.push(...rng.shuffle(spent.splice(0)));
  return pile.pop();
}
function refill(s: State, p: Player, rng: Rng) {
  if (p.queue.length) return;
  for (let i = 0; i < 5; i++) {
    const g = draw(s.supply, s.used, rng);
    if (g) p.queue.push({ ...g, left: g.time });
  }
}
/** guests without counters pay their owner and leave the latrine */
function settle(s: State, p: Player) {
  const leaving = p.seats.flat().filter((g) => !g.left);
  if (!leaving.length) return false;
  const amount = leaving.reduce((a, g) => a + g.fee, p.tips);
  p.coins += amount;
  p.tips = 0;
  s.used.push(...leaving);
  if (p.seats[3]?.some((g) => !g.left)) p.seats.pop();
  p.seats = p.seats.map((a) => a.filter((g) => g.left));
  s.log = p.name + ' kassiert ' + amount + ' HS.';
  return true;
}
function deal(s: State, p: Player, rng: Rng) {
  const card = draw(s.deck, s.discard, rng);
  if (card) p.hand.push(card);
  return !!card;
}
export function createGame(seats: { id: string; name: string; color?: string }[], rng: Rng): State {
  const n = seats.length;
  if (n < 2 || n > 6) throw Error('2–6 Spieler erforderlich');
  const guests: Guest[] = [];
  groups.forEach((group, k) => {
    for (let i = 0; i < [15, 20, 20, 15][k]; i++) {
      const [time, fee] = profiles[k][i % 5];
      guests.push({ id: guests.length, group, time, fee, left: time });
    }
  });
  const cards = (Object.keys(tricks) as Trick[]).flatMap((k) => Array<Trick>(tricks[k][2]).fill(k));
  const s: State = {
    seq: 1,
    players: [],
    phase: 'roll',
    opening: { round: 1, dice: seats.map(() => 0) },
    current: 0,
    target: n === 2 ? 30 : n === 3 ? 25 : 20,
    deck: rng.shuffle(cards),
    supply: rng.shuffle(guests),
    discard: [],
    used: [],
    log: 'Die Taverne öffnet.',
    event: 'start',
    plays: 0,
  };
  for (const { id, name } of seats)
    s.players.push({
      id,
      name,
      seats: [[], [], []],
      coins: 0,
      tips: 0,
      hand: [],
      queue: [s.supply.pop()!, s.supply.pop()!],
    });
  for (const p of s.players) {
    deal(s, p, rng);
    deal(s, p, rng);
  }
  return s;
}
function fits(p: Player, i: number, g: Guest) {
  const spot = p.seats[i];
  if (spot.length) return i < 3 && spot.length === 1 && g.group === 'Römerin' && spot[0].group === g.group;
  if (i === 3) return true;
  const forbidden = g.group === 'Senator' ? 'Sklave' : g.group === 'Sklave' ? 'Senator' : null;
  return !p.seats.some((a, j) => j < 3 && Math.abs(i - j) === 1 && a.some((h) => h.group === forbidden));
}

// Enumerate commands on the host. A client submits only the sequence and the opaque key.
function options(s: State) {
  const ops = new Map<string, { choice: Choice; run: (rng: Rng) => void }>();
  if (s.phase === 'gameOver') return ops;
  const p = s.players[s.current],
    sitting = p.seats.flat(),
    waiting = p.queue[0];
  const add = (name: string, label: string, run: (r: Rng) => void, targets: string[] = [], card?: Trick) => {
    const key = [name, ...targets].join('/');
    ops.set(key, { choice: { key, label, targets, card }, run });
  };
  if (s.phase === 'roll') {
    const opening = s.opening!;
    if (opening.winner !== undefined)
      add('begin', 'Zum Aufbau', () => {
        s.phase = 'setup';
        s.log = p.name + ' beginnt.';
        delete s.opening;
      });
    else
      add('roll', 'Würfeln', (r) => {
        // Zero is a pending roll, -1 marks a player eliminated in the previous round.
        const dice = opening.dice;
        dice[s.current] = r.int(1, 6);
        s.log = p.name + ' würfelt eine ' + dice[s.current] + '.';
        const pending = dice.indexOf(0);
        if (pending >= 0) {
          s.current = pending;
          return;
        }
        const best = Math.max(...dice);
        s.current = dice.indexOf(best);
        if (dice.lastIndexOf(best) === s.current) {
          opening.winner = s.current;
          return;
        }
        opening.round++;
        opening.tiedAt = best;
        opening.dice = dice.map((d) => (d === best ? 0 : -1));
      });
    return ops;
  }
  // Deal the public queues only after everyone has seated both starting guests.
  if (s.phase === 'setup') {
    for (const g of p.queue)
      for (const i of [0, 2]) {
        if (p.seats[i].length) continue;
        add(
          'setup',
          i === 0 ? 'Links' : 'Rechts',
          (r) => {
            p.queue.splice(p.queue.indexOf(g), 1);
            p.seats[i].push(g);
            s.log = g.group + (i === 0 ? ' sitzt jetzt links.' : ' sitzt jetzt rechts.');
            if (p.queue.length) return;
            s.current = (s.current + 1) % s.players.length;
            if (s.players[s.current].queue.length === 0) {
              for (const q of s.players) refill(s, q, r);
              s.phase = 'tick';
            }
          },
          ['g' + g.id, 's' + i],
        );
      }
    return ops;
  }
  // Removing counters and paying guests is a single host command. A restored
  // pre-V14 match may already have removed the counters and only need payment.
  if (s.phase === 'tick' || s.phase === 'pay') {
    const tick = s.phase === 'tick';
    add(tick ? 'tick' : 'pay', tick ? 'Rundenmarker entfernen' : 'Sesterzen kassieren', () => {
      if (tick) for (const g of sitting) g.left = Math.max(0, g.left - 1);
      if (settle(s, p)) s.event = 'coins';
      s.phase = p.coins >= s.target ? 'gameOver' : 'seat';
    });
    return ops;
  }
  if (s.phase === 'seat') {
    let must = false;
    p.seats.forEach((a, i) => {
      if (!waiting || !fits(p, i, waiting)) return;
      if (!a.length) must = true;
      add(
        'seat',
        'Platz ' + (i + 1),
        (r) => {
          a.push(p.queue.shift()!);
          s.log = waiting.group + ' sitzt jetzt auf Platz ' + (i + 1) + '.';
          refill(s, p, r);
        },
        ['g' + waiting.id, 's' + i],
      );
    });
    if (!must)
      add('draw', 'Aktionskarte ziehen', (r) => {
        if (!deal(s, p, r)) s.log = 'Alle Aktionskarten sind auf der Hand. Zug beendet.';
        s.current = (s.current + 1) % s.players.length;
        s.phase = 'tick';
        s.plays = 0;
      });
  }
  for (const k of new Set(p.hand)) {
    const card = (ids: string[], run: (r: Rng) => void) =>
      add(
        k,
        tricks[k][0],
        (r) => {
          p.hand.splice(p.hand.indexOf(k), 1);
          run(r);
          s.discard.push(k);
          // the lost card lands on top of the rumor, for all to see
          if (s.lost) s.discard.push(s.lost.card);
          s.plays++;
        },
        ids,
        k,
      );
    // the event stays the card, so everyone still sees it being played
    const paid = () => {
      if (settle(s, p) && p.coins >= s.target) s.phase = 'gameOver';
    };
    if (k === 'tip') card([], () => p.tips++);
    if (k === 'villa' && p.seats.length === 3) card([], () => p.seats.push([]));
    if (k === 'bribe' && p.coins && s.deck.length + s.discard.length >= 2)
      card([], (r) => {
        p.coins--;
        deal(s, p, r);
        deal(s, p, r);
      });
    if (k === 'haste' || k === 'clean')
      for (const g of sitting) {
        if (!g.left) continue;
        if (k === 'haste')
          card(['g' + g.id], () => {
            g.left--;
            paid();
          });
        else
          for (const h of sitting)
            if (h !== g && h.left)
              card(['g' + g.id, 'g' + h.id], () => {
                g.left--;
                h.left--;
                paid();
              });
      }
    s.players.forEach((q, i) => {
      if (k === 'rumor' && p !== q && q.hand.length)
        card(['p' + i], (r) => (s.lost = { player: i, card: q.hand.splice(r.int(0, q.hand.length - 1), 1)[0]! }));
      if (k === 'fish' && p !== q) for (const g of q.seats.flat()) card(['g' + g.id], () => g.left++);
      q.queue.forEach((g, j) => {
        if (k === 'front' && j) card(['g' + g.id], () => q.queue.unshift(...q.queue.splice(j, 1)));
        if (k === 'back' && j < q.queue.length - 1)
          card(['g' + g.id], () => q.queue.push(...q.queue.splice(j, 1)));
        if (k === 'swap')
          for (const o of s.players)
            if (o !== q)
              o.queue.forEach((h, l) =>
                card(['g' + g.id, 'g' + h.id], () => {
                  q.queue[j] = h;
                  o.queue[l] = g;
                }),
              );
      });
    });
  }
  return ops;
}
// Wait for the opening deal or the previous player's draw to land. Only the
// host advances this phase, once per sequence, including restored matches.
export function turnStart(s: State) {
  // everyone has rolled: a short look at the dice, then on to the setup
  if (s.phase === 'roll' && s.opening?.winner !== undefined) return { action: { seq: s.seq, key: 'begin' }, delay: 1900 };
  if (s.phase !== 'tick' && s.phase !== 'pay') return null;
  return { action: { seq: s.seq, key: s.phase }, delay: s.event === 'setup' ? 1350 : 550 };
}
export function viewFor(s: State, id: string): View {
  const { current, phase, seq, target, log, event } = s;
  return {
    current,
    opening: s.opening,
    phase,
    seq,
    target,
    log,
    event,
    players: s.players.map(({ hand, ...p }) => ({ ...p, cards: hand.length })),
    hand: s.players.find((p) => p.id === id)?.hand ?? [],
    choices:
      !turnStart(s) && s.players[current].id === id ? [...options(s).values()].map((o) => o.choice) : [],
    lastGuest: s.used.at(-1),
    lastCard: s.discard.at(-1),
    lost: s.lost,
    remaining: [s.supply.length, s.deck.length],
  };
}
export function applyAction(state: State, id: string, a: Action, rng: Rng) {
  if (state.seq !== a.seq || state.players[state.current].id !== id) return null;
  const s = structuredClone(state),
    op = options(s).get(a.key);
  if (!op) return null;
  s.seq++;
  s.log = s.players[s.current].name + ' · ' + op.choice.label;
  s.event = a.key.split('/')[0];
  delete s.lost;
  op.run(rng);
  return s;
}
export function botAction(s: State): Action | null {
  const automatic = turnStart(s);
  if (automatic) return automatic.action;
  if (s.phase === 'roll' || s.phase === 'setup') return { seq: s.seq, key: options(s).keys().next().value! };
  const choices = [...options(s).values()].map((o) => o.choice),
    p = s.players[s.current];
  // Resolve ties clockwise from the acting seat, never by absolute seat number.
  const rivals = [...s.players.slice(s.current + 1), ...s.players.slice(0, s.current)];
  const leader = rivals.sort((a, b) => b.coins - a.coins)[0];
  const useful = choices
    .filter((c) => c.card !== 'fish' || leader.seats.flat().some((g) => c.targets[0] === 'g' + g.id))
    .filter((c) => c.card !== 'rumor' || c.targets[0] === 'p' + s.players.indexOf(leader))
    .find(
      (c) =>
        c.card &&
        (['tip', 'villa', 'fish', 'rumor', 'bribe'].includes(c.card) || ['haste', 'clean'].includes(c.card)),
    );
  const best = choices
    .filter((c) => c.key.startsWith('seat/'))
    .sort((a, b) => p.seats[+b.targets[1][1]].length - p.seats[+a.targets[1][1]].length)[0];
  const blocked = s.phase === 'seat' && !best && p.seats.some((a) => !a.length);
  const rescue =
    blocked &&
    choices.find((c) => {
      if (!c.card || !['front', 'back', 'swap'].includes(c.card)) return false;
      const findGuest = (key: string) => s.players.flatMap((q) => q.queue).find((g) => 'g' + g.id === key);
      const head = 'g' + p.queue[0]?.id;
      const candidate =
        c.card === 'front'
          ? p.queue.find((g) => 'g' + g.id === c.targets[0])
          : c.targets[0] !== head
            ? undefined
            : c.card === 'back'
              ? p.queue[1]
              : findGuest(c.targets[1]);
      return candidate && p.seats.some((a, i) => !a.length && fits(p, i, candidate));
    });
  const pick = (s.plays < 2 && (useful || rescue)) || best || choices.find((c) => !c.card);
  return pick ? { seq: s.seq, key: pick.key } : null;
}
