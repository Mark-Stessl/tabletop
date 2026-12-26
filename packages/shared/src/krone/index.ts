import type { Rng } from '../stadtgold/rng';

export const factions = [
  [
    'Menschen',
    '#3484ea',
    'Löwenbund',
    'Ein zusätzlicher Rekrut je Zug. Mit drei oder mehr Angreifern einen zusätzlichen Würfel.',
    '♞',
  ],
  [
    'Elfen',
    '#19be89',
    'Immerhain',
    'In Wäldern und an Schreinen zwei Angriffswürfel mehr und ein zusätzlicher Block.',
    '❧',
  ],
  ['Zwerge', '#ffb229', 'Erzklamm', 'Befestigen kostet keinen Befehl. Einmal je Zug.', '⚒'],
  ['Orks', '#f35721', 'Glutwall', 'Ein zusätzlicher Treffer beim ersten Angriff im Zug.', '⚔'],
  [
    'Untote',
    '#b181fa',
    'Nachtwacht',
    'Nach eigenen Verlusten kehrt mit einer Chance von 1 zu 3 ein Krieger zur Burg zurück.',
    '☠',
  ],
  ['Drachen', '#ec3266', 'Drachenhort', 'Überfliegen für zwei Befehle einen Berg.', '♜'],
] as const;
export const colors = factions.map((f) => f[1]);
export const MAX_PLAYERS = 6,
  target = 18,
  limit = 8;
const names =
  'Kronenfels Dornpass Birkenhain Wolfsgrat Mondau Tannwacht Aschenfurt Westmark Silberquell Graustein Moosbach Lichtung Goldklipp Runenfeld Adlerhorst Nebelgrund Zinnwald Sonnenhang Herbsthain Frostwall Sturmkliff Eisbach Lindau Fuchshügel Falkentor Blutried Feuergrat Hohlweg Bernhain Salzgrund Dämmerhain Tiefwald Schieferau Schattenfels Waldruh Blaustein Sternwarte Löwenbund Seewind Silberwacht Graufurt Immerhain Lichtquell Weidenau Hirschgrund Erzklamm Eisenpass Donnergrat Klippenwacht Glutwall Schlackental Aschenkranz Rotfels Nachtwacht Moorhain Dämmerklamm Rabentor Drachenhort Feuermark Flammenau Sturmspitze'.split(
    ' ',
  );
export const directions = [
  [0, -1],
  [1, -1],
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
];
export const map = Array.from({ length: 61 }, (_, i) => {
  const ring = i === 0 ? 0 : i < 7 ? 1 : i < 19 ? 2 : i < 37 ? 3 : 4;
  const j = i - [0, 1, 7, 19, 37][ring],
    sector = ring ? Math.floor(j / ring) : 0,
    offset = ring ? j % ring : 0;
  const [q, r] = directions[sector].map((v, k) => (ring - offset) * v + offset * directions[(sector + 1) % 6][k]);
  const terrain = !i
    ? 'Thron'
    : ring === 4 && !offset
      ? 'Burg'
      : ring === 2 && offset
        ? 'Schrein'
        : (ring === 2 && sector % 2 === 0) || (ring === 4 && offset === 3) || (ring === 3 && offset === 2)
          ? 'Berg'
          : ring === 3 && offset === 1
            ? 'Dorf'
            : ring < 4 || offset === 1
              ? 'Wald'
              : 'Ebene';
  return {
    i,
    q,
    r,
    ring,
    terrain,
    name: terrain === 'Burg' ? factions[sector][2] : names[i],
    x: (Math.sqrt(3) * q) / 2,
    z: r + q / 2,
  };
});
export function distance(i: number, j: number) {
  const a = map[i],
    b = map[j],
    q = a.q - b.q,
    r = a.r - b.r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}
export const adjacent = map.map((a) => map.filter((b) => distance(a.i, b.i) === 1).map((b) => b.i));
export const tactics = ['Sturm', 'Flanke', 'Belagerung'],
  guards = ['Schildwall', 'Hinterhalt', 'Ausfall'];
export const faces = ['Schwerter', 'Schild', 'Pfeil', 'Krone', 'Banner', 'Schädel'];
export type Seat = { id: string; name: string; color: string };
export type Player = Seat & { f: number; home: number; score: number; guard: number };
export type Tile = { owner: number; n: number; fort: boolean };
export type Action = {
  seq: number;
  type: 'march' | 'fort' | 'recruit' | 'end';
  from?: number;
  to?: number;
  n?: number;
  plan?: number;
};
export type Battle = {
  from: number;
  to: number;
  att: number;
  def: number;
  left: number;
  right: number;
  ad: number[];
  dd: number[];
  attack: number;
  guard: number;
  lost: number;
  kills: number;
  taken: boolean;
  blocked: number;
  revive: number;
  // Preserve the actual pre-capture situation for the after-action report.
  detail?: {
    siege?: number;
    hits: number;
    blocks: number;
    retaliation: number;
    cover: number;
    firstStrike: boolean;
    fort: boolean;
  };
};
export type State = {
  players: Player[];
  tiles: Tile[];
  round: number;
  throneUntil?: number; // Inclusive. Capture round plus two full rounds.
  seq: number;
  current: number;
  first: number;
  ap: number;
  pool: number;
  built: boolean;
  attacked: boolean;
  phase: 'play' | 'gameOver';
  battle: Battle | null;
  log: string[];
};
export type View = State;
export function viewFor(s: State, id: string): View {
  return { ...s, players: s.players.map((p) => (p.id === id ? p : { ...p, guard: -1 })) };
}
export function owned(s: State, p: number) {
  return s.tiles.flatMap((t, i) => (t.owner === p ? [i] : []));
}
export function yieldPoints(s: State, i: number) {
  const t = s.tiles[i];
  if (t.owner < 0) return 0;
  switch (map[i].terrain) {
    case 'Thron':
      return throneIncome;
    case 'Schrein':
      return 1;
    case 'Dorf':
      return Number(t.fort);
    case 'Burg':
      return Number(!s.players.some((p) => p.home === i));
    default:
      return 0;
  }
}
export function fortCost(s: State, i: number) {
  return s.players[s.current].f === 2 || map[i].terrain === 'Wald' ? 0 : 1;
}
export function income(s: State, p: number) {
  const ids = owned(s, p);
  return Math.floor(ids.length / 3) + ids.reduce((sum, i) => sum + yieldPoints(s, i), 0);
}
export function rank(s: State, p: number) {
  return s.players[p].score * 100000 + owned(s, p).length * 1000 + owned(s, p).reduce((n, i) => n + s.tiles[i].n, 0);
}
function begin(s: State) {
  s.ap = 3;
  s.attacked = false;
  s.built = false;
  const lands = new Set(owned(s, s.current).map((i) => map[i].terrain));
  s.pool = 3 + Number(lands.has('Dorf')) + Number(lands.has('Ebene')) + (s.players[s.current].f === 0 ? 1 : 0);
}
export function createGame(seats: Seat[], rng: Rng): State {
  const first = rng.int(0, seats.length - 1);
  const players = seats.map((p) => {
    const f = colors.findIndex((c) => c === p.color);
    return { ...p, f, home: 37 + 4 * f, score: 0, guard: rng.int(0, 2) };
  });
  const tiles = map.map((a) => {
    const owner = players.findIndex((p) => p.home === a.i);
    return { owner, n: owner >= 0 ? 5 : a.i === 0 ? throneGuards : a.terrain === 'Schrein' ? 2 : 1, fort: false };
  });
  const s: State = {
    players,
    tiles,
    round: 1,
    seq: 0,
    current: first,
    first,
    ap: 3,
    pool: 0,
    built: false,
    attacked: false,
    phase: 'play',
    battle: null,
    log: ['Der Rat ruft zur Krönung.'],
  };
  begin(s);
  return s;
}
export const throneIncome = 4;
/** The crown seat is a fortress: its wall always blocks. The unclaimed guard rolls
 *  more dice, strikes back once more and calls new men every round. */
export const throneWall = 1,
  throneGuards = 30,
  throneDice = 5,
  throneRecovery = 2;
export function protectedThrone(s: State) {
  return s.tiles[0].owner >= 0 && s.round <= (s.throneUntil ?? 0);
}
function claimThrone(s: State) {
  s.throneUntil = s.round + 2;
  log(s, 'Kronenfels geschützt bis Ende Runde ' + s.throneUntil + ' · +' + throneIncome + ' Splitter je Wertung');
}
export function siegeBonus(s: State, to: number, n: number, attack: number) {
  return to === 0 && s.tiles[0].owner < 0 && attack === 2 ? Math.min(3, Math.floor(n / 4)) : 0;
}
export function reachable(s: State, from: number) {
  if (!map[from] || s.tiles[from].owner !== s.current) return [];
  const destinations = new Set(adjacent[from]);
  if (s.players[s.current].f === 5 && s.ap >= 2)
    for (const m of adjacent[from]) if (map[m].terrain === 'Berg') for (const i of adjacent[m]) destinations.add(i);
  return [...destinations].filter(
    (i) =>
      i !== from &&
      (i !== 0 || !protectedThrone(s) || s.tiles[0].owner === s.current) &&
      !s.players.some((p, k) => p.home === i && k !== s.current),
  );
}
const valid = (x: unknown, min: number, max: number): x is number =>
  Number.isInteger(x) && Number(x) >= min && Number(x) <= max;
function log(s: State, msg: string) {
  s.log = [msg, ...s.log].slice(0, 10);
}
function end(s: State, guard: number) {
  const p = s.current,
    l = s.players.length;
  s.players[p].guard = guard;
  s.current = (p + 1) % l;
  if (s.current === s.first) {
    s.players.forEach((v, i) => {
      v.score += income(s, i);
    });
    const crown = s.tiles[0];
    if (crown.owner < 0 && crown.n) crown.n = Math.min(throneGuards, crown.n + throneRecovery);
    log(s, 'Wertung ' + s.round + ' · ' + s.players.map((v, i) => factions[v.f][0] + ' +' + income(s, i)).join(' · '));
    if (s.round >= limit || s.players.some((p) => p.score >= target)) {
      s.phase = 'gameOver';
      return;
    }
    s.round++;
    s.first = s.current = (s.first + 1) % l;
  }
  begin(s);
}
export function diceCount(faction: number, to: number, n: number, defenders: number, guarded = false) {
  const forest = ['Schrein', 'Wald'].includes(map[to].terrain);
  return [Math.min(4, n) + Number(faction === 0 && n >= 3) + (faction === 1 && forest ? 2 : 0), Math.min(guarded ? throneDice : 3, defenders)];
}
function battle(s: State, from: number, to: number, n: number, attack: number, rng: Rng) {
  const a = s.tiles[from],
    b = s.tiles[to],
    att = s.current,
    def = b.owner;
  const af = s.players[att].f,
    df = s.players[def]?.f ?? -1,
    guard = s.players[def]?.guard ?? rng.int(0, 2);
  const forest = map[to].terrain === 'Wald' || map[to].terrain === 'Schrein';
  const roll = (len: number) => Array.from({ length: len }, () => rng.int(0, 5));
  const dice = diceCount(af, to, n, b.n, to === 0 && def < 0);
  const ad = roll(dice[0]),
    dd = roll(dice[1]);
  const count = (d: number[], k: number) => d.filter((x) => x === k).length;
  // 0 blades, 1 shield, 2 ranged, 3 crown, 4 paired morale, 5 setback.
  const power = (d: number[]) => count(d, 0) + count(d, 2) + count(d, 3) + Math.floor(count(d, 4) / 2);
  const wall = (d: number[]) => count(d, 1) + count(d, 3) + Math.floor(count(d, 4) / 2);
  const counter = attack === guard;
  const siege = siegeBonus(s, to, n, attack);
  const hits = siege + power(ad) + (af === 3 && !s.attacked ? 1 : 0) + (attack === 0 ? 1 : 0);
  const blocks = Math.max(
    0,
    wall(dd) +
      Number(def >= 0 && map[to].terrain === 'Berg') +
      (to === 0 ? throneWall : 0) +
      (df === 1 && forest ? 1 : 0) +
      (counter ? 1 : 0) +
      (b.fort && attack !== 2 ? 1 : 0) -
      (attack === 1 ? 1 : 0),
  );
  const kills = Math.min(b.n, Math.max(0, hits - blocks) + (count(dd, 5) >= 2 ? 1 : 0));
  // only those still standing can strike back
  const retaliation =
    kills === b.n
      ? 0
      : count(dd, 0) + count(dd, 2) + (guard === 2 ? 1 : 0) + (counter && guard === 1 ? 1 : 0) + (to === 0 && def < 0 ? 1 : 0);
  const lost = Math.min(n, Math.max(0, retaliation - wall(ad) - (attack === 0 ? 0 : 1)) + (count(ad, 5) >= 2 ? 1 : 0));
  const taken = kills === b.n && lost < n;
  const e: Battle = {
    from,
    to,
    att,
    def,
    left: n,
    right: b.n,
    ad,
    dd,
    attack,
    guard,
    lost,
    kills,
    taken,
    blocked: Math.min(hits, blocks),
    revive: -1,
    detail: {
      siege,
      hits,
      blocks,
      retaliation,
      cover: wall(ad) + (attack === 0 ? 0 : 1),
      firstStrike: af === 3 && !s.attacked,
      fort: b.fort,
    },
  };
  a.n -= lost;
  b.n -= kills;
  if (attack === 2) b.fort = false;
  if (taken) {
    a.n -= n - lost;
    b.owner = att;
    if (to === 0) claimThrone(s);
    b.fort = false;
    b.n = n - lost;
  } else if (!b.n) {
    b.owner = -1;
    b.fort = false;
  }
  if (((af === 4 && lost) || (df === 4 && kills)) && rng.int(0, 2) === 0) {
    const who = af === 4 ? att : def,
      home = s.tiles[s.players[who].home];
    if (home.n < 20) {
      home.n++;
      e.revive = who;
    }
  }
  s.battle = e;
  s.attacked = true;
  log(s, factions[af][0] + ' · ' + map[to].name + (taken ? ' erobert' : ' umkämpft') + ' · −' + lost + ' / −' + kills);
}
export function applyAction(state: State, id: string, a: Action, rng: Rng): State | null {
  if (!a || a.seq !== state.seq || state.phase !== 'play' || state.players[state.current].id !== id) return null;
  const s: State = {
    ...state,
    tiles: state.tiles.map((t) => ({ ...t })),
    players: state.players.map((p) => ({ ...p })),
    battle: null,
    seq: state.seq + 1,
  };
  const { type, from, to, n, plan } = a;
  if (type === 'end') {
    if (!valid(plan, 0, 2)) return null;
    end(s, plan);
    return s;
  }
  if (!valid(from, 0, map.length - 1) || s.tiles[from].owner !== s.current) return null;
  const src = s.tiles[from];
  if (type === 'recruit') {
    if (!s.pool || src.n >= 20) return null;
    const maximum = Math.min(20 - src.n, s.pool);
    if (a.n !== undefined && !valid(a.n, 1, maximum)) return null;
    const amount = a.n ?? maximum;
    s.pool -= amount;
    src.n += amount;
    log(s, map[from].name + ' · +' + amount + ' Verstärkung');
    return s;
  }
  if (type === 'fort') {
    const cost = fortCost(s, from);
    if (s.built || src.fort || s.ap < cost) return null;
    s.ap -= cost;
    src.fort = true;
    s.built = true;
    log(s, map[from].name + (map[from].terrain === 'Dorf' ? ' zur Stadt ausgebaut' : ' befestigt'));
    return s;
  }
  if (
    type !== 'march' ||
    !s.ap ||
    !valid(to, 0, map.length - 1) ||
    !valid(n, 1, src.n - 1) ||
    !reachable(s, from).includes(to) ||
    !valid(plan, 0, 2)
  )
    return null;
  const dest = s.tiles[to];
  s.ap -= distance(from, to);
  if (dest.owner === s.current || !dest.n) {
    if (dest.n + n > 20) return null;
    if (to === 0 && dest.owner !== s.current) claimThrone(s);
    dest.owner = s.current;
    dest.n += n;
    src.n -= n;
    log(s, map[to].name + ' · Einmarsch');
  } else battle(s, from, to, n, plan, rng);
  return s;
}
export function botAction(s: State): Action {
  const seq = s.seq,
    own = owned(s, s.current);
  const lands = new Set(own.map((i) => map[i].terrain));
  const value = (i: number) => {
    switch (map[i].terrain) {
      case 'Thron':
        return 10;
      case 'Schrein':
        return 4;
      case 'Dorf':
        return lands.has('Dorf') ? 2.3 : 3.4;
      case 'Ebene':
        return lands.has('Ebene') ? 1 : 2.6;
      case 'Burg':
        return s.players.some((p) => p.home === i) ? 1 : 3.5;
      case 'Berg':
        return 1.4;
      default:
        return 1;
    }
  };
  const seekThrone = s.tiles[0].owner < 0 && (s.players[s.current].f + s.round) % 3 !== 0;
  const choices = own
    .flatMap((from) =>
      reachable(s, from)
        .filter((j) => s.tiles[j].owner !== s.current)
        .map((to) => {
          const t = s.tiles[to],
            strength = s.tiles[from].n - 1;
          return {
            from,
            to,
            strength,
            weight:
              value(to) +
              (seekThrone ? (4 - map[to].ring) * 0.66 : 0) -
              (distance(from, to) === 2 ? 1 : 0) +
              (t.owner >= 0 ? 2 : 0) +
              Math.min(5, strength) * 1.1 -
              (to === 0 && t.owner < 0 ? 1 + t.n * 0.2 + Math.max(0, 11 - strength) : t.n * 1.35) -
              Number(t.owner >= 0 && map[to].terrain === 'Berg') -
              (t.fort ? 1 : 0) -
              map[to].ring * 0.3,
          };
        }),
    )
    .sort((a, b) => b.weight - a.weight);
  const best = choices.find((c) => c.strength > 0);
  const recruit = choices.find((c) => c.strength < 16);
  if (s.pool && recruit) return { seq, type: 'recruit', from: recruit.from };
  const fort = own.filter((i) => !s.tiles[i].fort && s.ap >= fortCost(s, i)).sort((a, b) => value(b) - value(a))[0];
  if (
    fort !== undefined &&
    !s.built &&
    (map[fort].terrain === 'Dorf' ||
      !fortCost(s, fort) ||
      (value(fort) > 1 && s.ap === 1 && (!best || best.weight < 3)))
  )
    return { seq, type: 'fort', from: fort };
  if (s.ap && best && best.weight > -2) {
    const { from, to, strength } = best;
    return {
      seq,
      type: 'march',
      from,
      to,
      n: strength,
      plan:
        s.tiles[to].fort || (to === 0 && s.tiles[0].owner < 0 && strength >= 6) ? 2 : (seq + from) % 3 === 1 ? 1 : 0,
    };
  }
  return { seq, type: 'end', plan: (seq + s.current) % 3 };
}
