import type { Rng } from '../stadtgold/rng';

export const factions = [
  [
    'Menschen',
    '#3484ea',
    'Löwenbund',
    'Ein zusätzlicher Rekrut je Zug. Beim ersten Angriff im Zug mit drei oder mehr Angreifern einen zusätzlichen Würfel.',
    '♞',
  ],
  [
    'Elfen',
    '#19be89',
    'Immerhain',
    'In Wäldern und an Schreinen zwei Angriffswürfel mehr und ein zusätzlicher Block.',
    '❧',
  ],
  ['Zwerge', '#ffb229', 'Erzklamm', 'Befestigen und Ausbauen kosten keinen Befehl. Einmal je Zug.', '⚒'],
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
  /** splinters that win; there is no last round */
  target = 30,
  /** from this round on home castles can be attacked */
  homesOpen = 5,
  /** men who leave the ranks to build a city */
  cityMen = 4,
  /** men who stay behind for every stage of a mine or a harbour */
  siteMen = 3,
  /** how often a land can be extended */
  stages: Partial<Record<Terrain, number>> = { Mine: 3, Hafen: 3, Burg: 5 },
  /** the most men one land can feed */
  maxMen = 50,
  /** men a ship carries out of a harbour, by the stage of that harbour; a finished one takes a whole army */
  berths = [5, 10, 15, maxMen - 1];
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
export type Terrain = 'Thron' | 'Burg' | 'Schrein' | 'Berg' | 'Dorf' | 'Wald' | 'Ebene' | 'Mine' | 'Hafen' | 'Ruine';
export const map = Array.from({ length: 61 }, (_, i) => {
  const ring = i === 0 ? 0 : i < 7 ? 1 : i < 19 ? 2 : i < 37 ? 3 : 4;
  const j = i - [0, 1, 7, 19, 37][ring],
    sector = ring ? Math.floor(j / ring) : 0,
    offset = ring ? j % ring : 0;
  const [q, r] = directions[sector].map((v, k) => (ring - offset) * v + offset * directions[(sector + 1) % 6][k]);
  const odd = sector % 2 === 1;
  const terrain: Terrain = !i
    ? 'Thron'
    : ring === 4
      ? (['Burg', 'Wald', odd ? 'Ebene' : 'Hafen', 'Berg'] as const)[offset]
      : ring === 3
        ? (['Wald', 'Dorf', odd ? 'Mine' : 'Berg'] as const)[offset]
        : ring === 2
          ? offset
            ? 'Schrein'
            : odd
              ? 'Wald'
              : 'Berg'
          : odd
            ? 'Wald'
            : 'Ruine';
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
/** what lies where on the island everybody knows */
export const classic: Terrain[] = map.map((m) => m.terrain);
const castles = map.filter((m) => m.terrain === 'Burg').map((m) => m.i);
const toCastle = map.map((m) => Math.min(...castles.map((c) => distance(m.i, c))));
/** how much a land helps a house that starts near it */
const worth: Record<Terrain, number> = { Thron: 0, Burg: 0, Schrein: 4, Dorf: 3, Mine: 3, Hafen: 2, Ebene: 2, Ruine: 2.5, Wald: 1, Berg: 0.6 };
/** The same lands in new places. Castles and the throne stay, shrines and ruins keep their distance from the
 *  castles, harbours lie on the coast, and of many shuffles the one that treats the six houses most evenly wins. */
export function shuffleLands(rng: Rng): Terrain[] {
  let best: Terrain[] = classic,
    gap = Infinity;
  for (let k = 0; k < 160; k++) {
    const lands: (Terrain | null)[] = classic.map((t) => (t === 'Thron' || t === 'Burg' ? t : null));
    const place = (t: Terrain, fits: (i: number) => boolean) => {
      const free = rng.shuffle(map.map((m) => m.i).filter((i) => !lands[i] && fits(i)));
      for (let n = classic.filter((x) => x === t).length; n > 0; n--) {
        const at = free.findIndex((i) => t === 'Dorf' || adjacent[i].every((j) => lands[j] !== t));
        if (at < 0) return false;
        lands[free.splice(at, 1)[0]] = t;
      }
      return true;
    };
    const fine =
      place('Schrein', (i) => toCastle[i] >= 3) &&
      place('Hafen', (i) => map[i].ring === 4) &&
      place('Ruine', (i) => toCastle[i] >= 2) &&
      place('Mine', () => true) &&
      place('Dorf', () => true) &&
      place('Ebene', () => true);
    if (!fine) continue;
    const rest = rng.shuffle(classic.filter((t) => t === 'Berg' || t === 'Wald'));
    const full = lands.map((t) => t ?? rest.pop()!);
    const luck = castles.map((c) =>
      map.reduce((sum, m) => {
        const d = distance(c, m.i);
        return d && d < 4 ? sum + worth[full[m.i]] / d : sum;
      }, 0),
    );
    // no castle may be walled in by mountains
    const shut = castles.some((c) => adjacent[c].filter((i) => full[i] === 'Berg').length > 1);
    const spread = Math.max(...luck) - Math.min(...luck) + (shut ? 9 : 0);
    if (spread < gap) [best, gap] = [full, spread];
  }
  return best;
}
/** The rules as one table sees them: its own lands on the map. */
export const mapOf = (lands: Terrain[]) => map.map((m) => ({ ...m, terrain: lands[m.i] }));
export const tactics = ['Sturm', 'Flanke', 'Belagerung'],
  guards = ['Schildwall', 'Hinterhalt', 'Ausfall'];
export const faces = ['Schwerter', 'Schild', 'Pfeil', 'Krone', 'Banner', 'Schädel'];
export type Seat = { id: string; name: string; color: string };
export type Player = Seat & {
  f: number;
  home: number;
  score: number;
  guard: number;
  /** the order in which players lost their last land (1 = first), so their place is final */
  out?: number;
};
export type Tile = {
  owner: number;
  n: number;
  fort: boolean;
  /** how far a mine, a harbour or a castle has been extended */
  level?: number;
  /** a ruin that still hides its treasure */
  loot?: boolean;
};
export type Action = {
  seq: number;
  type: 'march' | 'move' | 'fort' | 'recruit' | 'end';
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
    /** blocks from the stages of a castle */
    keep?: number;
  };
};
export type State = {
  players: Player[];
  /** what lies where in this match */
  lands: Terrain[];
  tiles: Tile[];
  round: number;
  throneUntil?: number; // Inclusive. Capture round plus two full rounds.
  seq: number;
  current: number;
  first: number;
  /** the throws for the first turn: one number per player in every round, 0 for whoever sits a repeat out */
  start?: number[][];
  ap: number;
  pool: number;
  built: boolean;
  attacked: boolean;
  /** the free move of this turn is used up */
  moved: boolean;
  /** what the last order dug out of a ruin */
  find: { i: number; who: number; what: 'splitter' | 'truppen'; n: number } | null;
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
  switch (s.lands[i]) {
    case 'Thron':
      return throneIncome;
    case 'Schrein':
      return 1;
    case 'Dorf':
      return Number(t.fort);
    case 'Burg':
      return Number(s.players[t.owner].home !== i);
    default:
      return 0;
  }
}
export function fortCost(s: State, i: number) {
  return s.players[s.current].f === 2 || s.lands[i] === 'Wald' ? 0 : 1;
}
export const level = (s: State, i: number) => s.tiles[i].level ?? 0;
/** men it takes, who stay there for good: four for a city, three for a mine or harbour, two to six for a castle */
export function fortMen(s: State, i: number) {
  switch (s.lands[i]) {
    case 'Dorf':
      return cityMen;
    case 'Burg':
      return level(s, i) + 2;
    case 'Mine':
    case 'Hafen':
      return siteMen;
    default:
      return 0;
  }
}
/** nothing is left to build here */
export const finished = (s: State, i: number) => {
  const most = stages[s.lands[i]];
  return most ? level(s, i) >= most : s.tiles[i].fort;
};
export function canFort(s: State, i: number) {
  return !s.built && !finished(s, i) && s.ap >= fortCost(s, i) && s.tiles[i].n > fortMen(s, i);
}
/** Castles grow in turn: the first, third and fifth stage strengthen the wall, the second and fourth call a recruit. */
export const keepWall = (s: State, i: number) => (s.lands[i] === 'Burg' ? Math.ceil(level(s, i) / 2) : 0);
/** recruits a land adds every turn on its own */
export const barracks = (s: State, i: number) =>
  s.lands[i] === 'Mine' ? 1 + level(s, i) : s.lands[i] === 'Burg' ? Math.floor(level(s, i) / 2) : 0;
export function income(s: State, p: number) {
  const ids = owned(s, p);
  return Math.floor(ids.length / 3) + ids.reduce((sum, i) => sum + yieldPoints(s, i), 0);
}
/** whoever still holds land stands before those who lost everything, the last to fall first among them */
export function rank(s: State, p: number) {
  const { out } = s.players[p];
  if (out) return out - 100;
  return s.players[p].score * 100000 + owned(s, p).length * 1000 + owned(s, p).reduce((n, i) => n + s.tiles[i].n, 0);
}
function begin(s: State) {
  s.ap = 3;
  s.attacked = s.built = s.moved = false;
  s.pool = levy(s, s.current);
}
/** recruits per turn: a village and a plain count once, every mine counts */
export function levy(s: State, p: number) {
  const own = owned(s, p),
    lands = own.map((i) => s.lands[i]);
  return (
    3 +
    Number(lands.includes('Dorf')) +
    Number(lands.includes('Ebene')) +
    own.reduce((sum, i) => sum + barracks(s, i), 0) +
    Number(s.players[p].f === 0)
  );
}
/** Everybody throws a die for the first turn. The highest begins, and whoever shares it throws again. */
export function castLots(count: number, rng: Rng): { first: number; start: number[][] } {
  let still = Array.from({ length: count }, (_, i) => i);
  const start: number[][] = [];
  while (still.length > 1 && start.length < 9) {
    const roll = Array.from({ length: count }, (_, i) => (still.includes(i) ? rng.int(1, 6) : 0)),
      best = Math.max(...roll);
    start.push(roll);
    still = still.filter((i) => roll[i] === best);
  }
  return { first: still[0], start };
}
export function createGame(seats: Seat[], rng: Rng, lands: Terrain[] = classic): State {
  const { first, start } = castLots(seats.length, rng);
  const players = seats.map((p) => {
    const f = colors.findIndex((c) => c === p.color);
    return { ...p, f, home: 37 + 4 * f, score: 0, guard: rng.int(0, 2) };
  });
  const tiles = map.map(({ i }): Tile => {
    const owner = players.findIndex((p) => p.home === i),
      t = lands[i];
    if (owner >= 0) return { owner, n: 5, fort: false };
    if (t === 'Ruine') return { owner, n: 3, fort: false, loot: true };
    // a capital without a player is no gift
    if (t === 'Burg') return { owner, n: capitalGuards, fort: false };
    // every third free land has a second guard, though never right beside a castle
    const pair = toCastle[i] > 1 && rng.int(0, 2) === 0;
    return { owner, n: !i ? throneGuards : t === 'Schrein' || pair ? 2 : 1, fort: false };
  });
  const s: State = {
    players,
    lands,
    tiles,
    round: 1,
    seq: 0,
    current: first,
    first,
    start,
    ap: 3,
    pool: 0,
    built: false,
    attacked: false,
    moved: false,
    find: null,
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
  capitalGuards = 10,
  throneDice = 5,
  /** the Tempelritter of a free shrine always roll three, however few are left */
  shrineDice = 3,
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
/** neighbours by land, and from a harbour every other harbour by ship */
export const linked = (s: State, i: number) =>
  s.lands[i] === 'Hafen' ? [...adjacent[i], ...map.flatMap((m) => (m.i !== i && s.lands[m.i] === 'Hafen' ? [m.i] : []))] : adjacent[i];
/** men who fit through one step: any number by land, by ship what the harbour can load */
const width = (s: State, from: number, to: number) => (adjacent[from].includes(to) ? maxMen - 1 : berths[level(s, from)]);
/** the most men who can march from one land into another at once */
export const marchMax = (s: State, from: number, to: number) =>
  Math.min(s.tiles[from].n - 1, linked(s, from).includes(to) ? width(s, from, to) : maxMen - 1);
/** orders a march costs: one, or two for the dragons' flight over a mountain */
export const marchCost = (s: State, from: number, to: number) => (linked(s, from).includes(to) ? 1 : 2);
/** a home nobody may attack yet */
export const sealedHome = (s: State, i: number) =>
  s.round < homesOpen && s.players.some((p, k) => p.home === i && k !== s.current && s.tiles[i].owner === k);
/** lands of others that can be marched into */
export function reachable(s: State, from: number) {
  if (!map[from] || s.tiles[from].owner !== s.current) return [];
  const destinations = new Set(linked(s, from));
  if (s.players[s.current].f === 5 && s.ap >= 2)
    for (const m of adjacent[from]) if (s.lands[m] === 'Berg') for (const i of adjacent[m]) destinations.add(i);
  return [...destinations].filter(
    (i) => i !== from && s.tiles[i].owner !== s.current && (i !== 0 || !protectedThrone(s)) && !sealedHome(s, i),
  );
}
/** Own lands that troops can move to. Once a turn that is free and goes as far as the own lands hang together;
 *  after that it costs an order and only reaches the neighbours. */
export function movable(s: State, from: number) {
  if (!map[from] || s.tiles[from].owner !== s.current) return [];
  const mine = (i: number) => s.tiles[i].owner === s.current;
  if (s.moved) return s.ap ? linked(s, from).filter(mine) : [];
  const seen = new Set([from]);
  for (const i of seen) for (const j of linked(s, i)) if (mine(j)) seen.add(j);
  seen.delete(from);
  return [...seen];
}
/** the way n troops take between two own lands, both ends included; ships that are too small are passed by */
export function route(s: State, from: number, to: number, n = 1) {
  const before = new Map([[from, from]]);
  for (const i of before.keys())
    for (const j of linked(s, i))
      if (!before.has(j) && s.tiles[j].owner === s.tiles[from].owner && width(s, i, j) >= n) before.set(j, i);
  const way = [to];
  while (way[0] !== from && before.has(way[0])) way.unshift(before.get(way[0])!);
  return way;
}
/** the most men who can move between two own lands at once */
export function moveMax(s: State, from: number, to: number) {
  const most = Math.min(s.tiles[from].n - 1, maxMen - s.tiles[to].n);
  if (s.moved) return Math.min(most, width(s, from, to));
  const pass = [...berths].reverse().find((n) => route(s, from, to, n)[0] === from) ?? 0;
  return Math.min(most, pass);
}
const valid = (x: unknown, min: number, max: number): x is number =>
  Number.isInteger(x) && Number(x) >= min && Number(x) <= max;
function log(s: State, msg: string) {
  s.log = [msg, ...s.log].slice(0, 10);
}
/** A player without land is out for good. The last one standing has won. */
function fallen(s: State) {
  s.players.forEach((p, i) => {
    if (p.out || owned(s, i).length) return;
    p.out = 1 + s.players.filter((o) => o.out).length;
    log(s, factions[p.f][0] + ' hat kein Land mehr');
  });
  if (s.players.filter((p) => !p.out).length < 2) s.phase = 'gameOver';
}
/** The first to hold a ruin finds what lies in it: splinters or men. */
function dig(s: State, i: number, rng: Rng) {
  const t = s.tiles[i];
  if (!t.loot) return;
  t.loot = false;
  const what = rng.int(0, 1) ? 'splitter' : 'truppen',
    n = what === 'splitter' ? 2 : Math.min(3, maxMen - t.n);
  if (what === 'splitter') s.players[s.current].score += n;
  else t.n += n;
  s.find = { i, who: s.current, what, n };
  log(s, map[i].name + ' · Fund: ' + n + (what === 'splitter' ? ' Splitter' : ' Truppen'));
}
function end(s: State, guard: number) {
  const l = s.players.length;
  s.players[s.current].guard = guard;
  let scored = false;
  // The order never changes, so nobody plays twice in a row. Those without land are passed over.
  do {
    s.current = (s.current + 1) % l;
    scored ||= s.current === s.first;
  } while (s.players[s.current].out);
  if (scored) {
    s.players.forEach((v, i) => {
      v.score += income(s, i);
    });
    const crown = s.tiles[0];
    if (crown.owner < 0 && crown.n) crown.n = Math.min(throneGuards, crown.n + throneRecovery);
    log(s, 'Wertung ' + s.round + ' · ' + s.players.map((v, i) => factions[v.f][0] + ' +' + income(s, i)).join(' · '));
    if (s.players.some((p) => !p.out && p.score >= target)) {
      s.phase = 'gameOver';
      return;
    }
    s.round++;
  }
  begin(s);
}
/** dice of the player on turn who marches with n men, and dice of the land */
export function diceCount(s: State, to: number, n: number) {
  const f = s.players[s.current].f,
    t = s.tiles[to],
    free = t.owner < 0,
    forest = s.lands[to] === 'Schrein' || s.lands[to] === 'Wald';
  return [
    Math.min(4, n) + Number(f === 0 && n >= 3 && !s.attacked) + (f === 1 && forest ? 2 : 0),
    free && s.lands[to] === 'Schrein' ? shrineDice : Math.min(free && to === 0 ? throneDice : 3, t.n),
  ];
}
function battle(s: State, from: number, to: number, n: number, attack: number, rng: Rng) {
  const a = s.tiles[from],
    b = s.tiles[to],
    att = s.current,
    def = b.owner,
    // siege engines bring down two blocks of a castle, the rest holds
    keep = Math.max(0, keepWall(s, to) - (attack === 2 ? 2 : 0));
  const af = s.players[att].f,
    df = s.players[def]?.f ?? -1,
    guard = s.players[def]?.guard ?? rng.int(0, 2);
  const forest = s.lands[to] === 'Wald' || s.lands[to] === 'Schrein';
  const roll = (len: number) => Array.from({ length: len }, () => rng.int(0, 5));
  const dice = diceCount(s, to, n);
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
      Number(def >= 0 && s.lands[to] === 'Berg') +
      (to === 0 ? throneWall : 0) +
      (df === 1 && forest ? 1 : 0) +
      (counter ? 1 : 0) +
      (b.fort && attack !== 2 ? 1 : 0) +
      keep -
      (attack === 1 ? 1 : 0),
  );
  const kills = Math.min(b.n, Math.max(0, hits - blocks) + (count(dd, 5) >= 2 ? 1 : 0));
  // both sides strike at the same moment, so even those who fall land their blows
  const retaliation =
    count(dd, 0) + count(dd, 2) + (guard === 2 ? 1 : 0) + (counter && guard === 1 ? 1 : 0) + (to === 0 && def < 0 ? 1 : 0);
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
      keep,
    },
  };
  a.n -= lost;
  b.n -= kills;
  if (attack === 2) b.fort = false;
  // whoever breaks in leaves one stage in ruins
  if (b.level && !b.n) b.level--;
  if (taken) {
    a.n -= n - lost;
    b.owner = att;
    if (to === 0) claimThrone(s);
    b.fort = false;
    b.n = n - lost;
    dig(s, to, rng);
  } else if (!b.n) {
    b.owner = -1;
    b.fort = false;
  }
  if (((af === 4 && lost) || (df === 4 && kills)) && rng.int(0, 2) === 0) {
    const who = af === 4 ? att : def,
      home = s.tiles[s.players[who].home];
    // a castle that has fallen calls nobody back
    if (home.owner === who && home.n < maxMen) {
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
    find: null,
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
    if (!s.pool || src.n >= maxMen) return null;
    const maximum = Math.min(maxMen - src.n, s.pool);
    if (a.n !== undefined && !valid(a.n, 1, maximum)) return null;
    const amount = a.n ?? maximum;
    s.pool -= amount;
    src.n += amount;
    log(s, map[from].name + ' · +' + amount + ' Verstärkung');
    return s;
  }
  if (type === 'fort') {
    if (!canFort(s, from)) return null;
    s.ap -= fortCost(s, from);
    src.n -= fortMen(s, from);
    if (stages[s.lands[from]]) src.level = level(s, from) + 1;
    else src.fort = true;
    s.built = true;
    log(s, map[from].name + (src.level ? ' · Stufe ' + src.level : s.lands[from] === 'Dorf' ? ' zur Stadt ausgebaut' : ' befestigt'));
    return s;
  }
  if (type === 'move') {
    if (!valid(to, 0, map.length - 1) || !movable(s, from).includes(to) || !valid(n, 1, moveMax(s, from, to))) return null;
    if (s.moved) s.ap--;
    s.moved = true;
    src.n -= n;
    s.tiles[to].n += n;
    log(s, map[from].name + ' → ' + map[to].name + ' · ' + n);
    return s;
  }
  if (
    type !== 'march' ||
    !s.ap ||
    !valid(to, 0, map.length - 1) ||
    !reachable(s, from).includes(to) ||
    !valid(n, 1, marchMax(s, from, to)) ||
    !valid(plan, 0, 2)
  )
    return null;
  const dest = s.tiles[to];
  s.ap -= marchCost(s, from, to);
  if (!dest.n) {
    if (to === 0) claimThrone(s);
    dest.owner = s.current;
    dest.n = n;
    src.n -= n;
    log(s, map[to].name + ' · Einmarsch');
    dig(s, to, rng);
  } else battle(s, from, to, n, plan, rng);
  fallen(s);
  return s;
}
export function botAction(s: State): Action {
  const seq = s.seq,
    own = owned(s, s.current);
  const lands = new Set(own.map((i) => s.lands[i]));
  const value = (i: number) => {
    switch (s.lands[i]) {
      case 'Thron':
        return 10;
      case 'Schrein':
        return 4;
      case 'Dorf':
        return lands.has('Dorf') ? 2.3 : 3.4;
      case 'Ebene':
        return lands.has('Ebene') ? 1 : 2.6;
      case 'Mine':
        return 3.2;
      case 'Hafen':
        return 2;
      case 'Ruine':
        return s.tiles[i].loot ? 4 : 1;
      case 'Burg':
        return 3.5;
      case 'Berg':
        return 1.4;
      default:
        return 1;
    }
  };
  // no rhythm by house here: whoever always comes at the right moment wins far too often
  const seekThrone = s.tiles[0].owner < 0;
  const choices = own
    .flatMap((from) =>
      reachable(s, from)
        .map((to) => {
          const t = s.tiles[to],
            strength = marchMax(s, from, to);
          return {
            from,
            to,
            strength,
            weight:
              value(to) +
              (seekThrone ? (4 - map[to].ring) * 0.66 : 0) -
              (marchCost(s, from, to) - 1) +
              (t.owner >= 0 ? 2 : 0) +
              Math.min(5, strength) * 1.1 -
              (to === 0 && t.owner < 0 ? 1 + t.n * 0.2 + Math.max(0, 11 - strength) : t.n * 1.35) -
              Number(t.owner >= 0 && s.lands[to] === 'Berg') -
              (t.fort ? 1 : 0) -
              keepWall(s, to) -
              map[to].ring * 0.3,
          };
        }),
    )
    .sort((a, b) => b.weight - a.weight);
  const best = choices.find((c) => c.strength > 0);
  // every other round a village grows into a city: enough men gather there first
  const village = own.find(
    (i) => s.lands[i] === 'Dorf' && !s.tiles[i].fort && !s.built && s.ap >= fortCost(s, i) && s.tiles[i].n + s.pool > cityMen,
  );
  if (village !== undefined && s.pool && s.tiles[village].n <= cityMen && s.round % 2)
    return { seq, type: 'recruit', from: village, n: cityMen + 1 - s.tiles[village].n };
  // sixteen men are plenty for one land; only when all fronts stand that strong do they grow further
  const recruit = choices.find((c) => s.tiles[c.from].n < 17) ?? choices.find((c) => s.tiles[c.from].n < maxMen);
  if (s.pool && recruit) return { seq, type: 'recruit', from: recruit.from };
  // men who stand where nobody is left to fight move up to the front
  if (!s.moved && best) {
    const back = own
      .filter((i) => s.tiles[i].n > 3 && !reachable(s, i).length && movable(s, i).includes(best.from))
      .sort((a, b) => s.tiles[b].n - s.tiles[a].n)[0];
    const n = back === undefined ? 0 : moveMax(s, back, best.from);
    if (n > 1) return { seq, type: 'move', from: back, to: best.from, n };
  }
  // mines pay for themselves; a castle grows once homes can be attacked and enough men are left to hold it
  const grows = (i: number) =>
    s.lands[i] === 'Dorf' || s.lands[i] === 'Mine' || (s.lands[i] === 'Burg' && s.round >= homesOpen - 1);
  const fort = own
    .filter((i) => canFort(s, i) && (s.lands[i] !== 'Burg' || s.tiles[i].n - fortMen(s, i) > 2))
    .sort((a, b) => Number(grows(b)) - Number(grows(a)) || value(b) - value(a))[0];
  if (
    fort !== undefined &&
    (grows(fort) ||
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
        s.tiles[to].fort || keepWall(s, to) || (to === 0 && s.tiles[0].owner < 0 && strength >= 6) ? 2 : (seq + from) % 3 === 1 ? 1 : 0,
    };
  }
  return { seq, type: 'end', plan: (seq + s.current) % 3 };
}
