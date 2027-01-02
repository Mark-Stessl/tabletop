// The window between the menu and a room has the shape of its game.

import type { GameId } from '@tabletop/shared';

const { PI, cos, sin, hypot, min } = Math;
/** a ring of points at the distance r(i) */
const ring = (n: number, r: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * PI) / n - PI / 2;
    return `${i ? 'L' : 'M'}${(50 + r(i) * cos(a)).toFixed(2)} ${(50 + r(i) * sin(a)).toFixed(2)}`;
  }).join('') + 'Z';

/** drawn on 100 × 100, and the point you walk through (as much room around it as there is) */
export const SHAPES: Record<GameId, { d: string; at: [number, number] }> = {
  // a drop of the flood
  mensch: { d: 'M50 2C64 26 84 42 84 64A34 34 0 0 1 16 64C16 42 36 26 50 2Z', at: [50, 64] },
  // the town's stepped tower
  stadtgold: { d: 'M16 96V32H25V20H36V9H46V2H54V9H64V20H75V32H84V96Z', at: [50, 62] },
  // a card
  farbblitz: { d: 'M27 3H73Q82 3 82 12V88Q82 97 73 97H27Q18 97 18 88V12Q18 3 27 3Z', at: [50, 50] },
  // a hare's head
  hoppel: { d: 'M19 68C19 54 25 46 33 42C25 26 23 4 35 2C45 1 47 24 47 38L53 38C53 24 55 1 65 2C77 4 75 26 67 42C75 46 81 54 81 68C81 86 66 97 50 97C34 97 19 86 19 68Z', at: [50, 68] },
  // a tooth
  eialarm: { d:'M50 4C13 4 -8 96 50 96C108 96 87 4 50 4Z',at:[50,50]},
  crocodoc: { d: 'M50 17C37 3 8 5 9 38C10 62 22 97 33 97C43 97 39 69 50 69C61 69 57 97 67 97C78 97 90 62 91 38C92 5 63 3 50 17Z', at: [50, 42] },
  // a submarine
  seeschlacht: { d: 'M3 60C3 46 18 40 33 40L36 24Q37 20 41 20H46V8H52V20H58Q62 20 63 24L66 40C78 40 86 44 90 50L98 42V78L90 70C84 80 70 84 50 84C20 84 3 76 3 60Z', at: [50, 61] },
  // an acorn
  eichhoernchen: { d: 'M50 98C30 90 17 72 17 48L11 45C9 27 26 14 45 13L46 2H54L55 13C74 14 91 27 89 45L83 48C83 72 70 90 50 98Z', at: [50, 47] },
  // a shield
  zinnenwacht: { d: 'M8 14Q50 26 92 14V52Q90 82 50 98Q10 82 8 52Z', at: [50, 54] },
  // a star
  orakel: { d: ring(24, (i) => (i % 2 ? 31 : i % 4 ? 41 : 49)), at: [50, 50] },
  krone: { d: 'M6 24L30 48L50 10L70 48L94 24L84 88H16Z', at: [50, 65] },
  // a balloon
  wolkenkurbel: { d: 'M50 3C22 3 8 24 8 44C8 66 30 80 40 97H60C70 80 92 66 92 44C92 24 78 3 50 3Z', at: [50, 44] },
  // the heart in the door
  donnerbalken: { d: 'M50 94C30 78 2 58 2 34C2 12 34 4 50 28C66 4 98 12 98 34C98 58 70 78 50 94Z', at: [50, 52] },
  // a dragon's eye
  drachenhort: { d: 'M1 50Q26 14 50 14Q74 14 99 50Q74 86 50 86Q26 86 1 50Z', at: [50, 50] },
};

export interface Outline {
  /** around the middle, in the shape's own size */
  points: [number, number][];
  /** the nearest edge */
  near: number;
}
const known = new Map<GameId, Outline>();
export function outline(game: GameId): Outline {
  let o = known.get(game);
  if (!o) {
    const { d, at } = SHAPES[game];
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    const l = p.getTotalLength();
    const points = Array.from({ length: 260 }, (_, i) => {
      const q = p.getPointAtLength((l * i) / 260);
      return [q.x - at[0], q.y - at[1]] as [number, number];
    });
    o = { points, near: min(...points.map(([x, y]) => hypot(x, y))) };
    known.set(game, o);
  }
  return o;
}
