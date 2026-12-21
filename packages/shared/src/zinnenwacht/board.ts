// Zinnenwacht: the board (a graph of stones from the four courts to the castle gate) and the move rules.
// The scene reads the same graph, so what you see is what the rules use. Positions are in table units.

export interface Node {
  x: number;
  z: number;
  zone: 'road' | 'low' | 'village' | 'goal';
  links: number[];
}
export interface Man {
  /** house 0-3 (Rotfels, Seeburg, Goldhain, Tannwacht) */
  h: number;
  slot: number;
  /** stone index, -1 in the court */
  at: number;
}

export const nodes: Node[] = [];
export const edges: [number, number][] = [];

function tile(x: number, z: number, zone: Node['zone'] = 'road'): number {
  return nodes.push({ x, z, zone, links: [] }) - 1;
}
function line(...ids: number[]): void {
  for (let i = 1; i < ids.length; i++) {
    const a = ids[i - 1]!;
    const b = ids[i]!;
    nodes[a]!.links.push(b);
    nodes[b]!.links.push(a);
    edges.push([a, b]);
  }
}

export const courts = [-7.5, -2.5, 2.5, 7.5];
const low = Array.from({ length: 13 }, (_, i) => tile((i - 6) * 1.25, 4.2 + 0.22 * Math.sin((i * Math.PI) / 2), 'low'));
line(...low);
export const entries = [0, 4, 8, 12];
const south = [-6, 0, 6].map((x) => tile(x, 1.52));
const north = Array.from({ length: 11 }, (_, i) => tile((i - 5) * 1.2, -1.55 - 0.29 * Math.sin((i * Math.PI) / 5) ** 2));
line(...north);
const ford: number[] = [];
for (let j = 0; j < 3; j++) {
  const x = (j - 1) * 6;
  ford.push(tile(x, 0));
  line(south[j]!, ford[j]!, north[j * 5]!);
}
const forks: number[] = [];
for (let j = 0; j < 4; j++) {
  const x = courts[j]!;
  const s = Math.sign(x);
  const bend = tile(x + s * 0.36, 2.83);
  const fork = tile(x + s * 0.33, 1.56);
  forks.push(fork);
  line(entries[j]!, bend, fork);
  if (j === 0 || j === 3) line(fork, south[j === 0 ? 0 : 2]!);
  else line(south[j === 1 ? 0 : 2]!, tile(s * 4.43, 1.95), fork, tile(s * 1.41, 1.94), south[1]!);
}
export const grove = north[5]!;
export const gate = tile(0, -4.83, 'village');
export const goal = tile(0, -5.99, 'goal');
line(gate, goal);
const passes: number[] = [];
const towers: number[] = [];
for (const s of [-1, 1]) {
  const junction = tile(s * 3.48, -3.18, 'village');
  const pass = tile(s * 3.03, -4.78, 'village');
  passes.push(pass);
  line(north[s < 0 ? 0 : 10]!, tile(s * 6.38, -3.02), tile(s * 5, -3.65), junction, pass, tile(s * 1.54, -5.06, 'village'), gate);
  line(north[s < 0 ? 2 : 8]!, junction);
  const tower = tile(s * 1.47, -3.17, 'village');
  towers.push(tower);
  line(junction, tower, grove);
}
export const refuges = new Set([north[1]!, north[9]!, south[1]!, ...towers]);

/** barriers at the start: on the forks, the fords, the mountain passes and two stones north of the grove */
const START_BLOCKS = [...forks, ...ford, ...passes, north[3]!, north[7]!];

/** shortest number of steps to the gate, per stone */
export const distance = new Map<number, number>([[goal, 0]]);
for (const [k, d] of distance) for (const j of nodes[k]!.links) if (!distance.has(j)) distance.set(j, d + 1);

export const KNIGHTS = 5;
/** the houses at a table of 2 / 3 / 4 */
export const HOUSES: readonly (readonly number[])[] = [[0, 3], [0, 1, 3], [0, 1, 2, 3]];
export const HOUSE_NAMES = ['Rotfels', 'Seeburg', 'Goldhain', 'Tannwacht'] as const;
export const HOUSE_COLORS = ['#d23d39', '#297ccc', '#df9a15', '#168663'] as const;

/** the game as the move rules see it (barriers as a set) */
export interface Board {
  men: Man[];
  blocks: Set<number>;
  /** the short variant is not played online; the scene still asks */
  fast: boolean;
}

export function newBoard(count: number): { board: Board; houses: number[] } {
  const houses = [...HOUSES[count - 2]!];
  const men = houses.flatMap((h) => Array.from({ length: KNIGHTS }, (_, slot) => ({ h, slot, at: -1 })));
  return { board: { men, blocks: new Set(START_BLOCKS), fast: false }, houses };
}

/** every stone `p` can reach with exactly `roll` steps, with the path that leads there */
export function moves(g: Board, p: Man, roll: number): Map<number, number[]> {
  const found = new Map<number, number[]>();
  function visit(k: number, path: number[]): void {
    if (path.includes(k) || k === p.at) return;
    const next = [...path, k];
    if (next.length === roll) {
      if (g.men.some((m) => m.at === k && m.h === p.h)) return;
      if (!found.has(k)) found.set(k, next);
    } else if (!g.blocks.has(k) && k !== goal) {
      for (const to of nodes[k]!.links) visit(to, next);
    }
  }
  for (const k of p.at < 0 ? [entries[p.h]!] : nodes[p.at]!.links) visit(k, []);
  return found;
}

/** a stone a captured-by-barrier knight's owner may put a barrier on */
export function open(g: Board, k: number): boolean {
  return nodes[k]!.zone !== 'low' && k !== goal && !g.blocks.has(k) && !g.men.some((m) => m.at === k);
}

/** move `p` to `k`: an enemy there goes home, a barrier there is picked up (and must be placed again) */
export function land(g: Board, p: Man, k: number): { victim: Man | undefined; relocate: boolean; won: boolean } {
  const victim = g.men.find((m) => m.at === k);
  if (victim) victim.at = -1;
  p.at = k;
  return { victim, relocate: g.blocks.delete(k), won: k === goal };
}

/** how far a house has come: the sum of steps its knights have walked */
export function progress(g: Board, h: number): number {
  const far = distance.get(entries[h]!)! + 2;
  return g.men.filter((m) => m.h === h).reduce((sum, m) => sum + (m.at < 0 ? 0 : far - distance.get(m.at)!), 0);
}
