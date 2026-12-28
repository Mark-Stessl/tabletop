import type { Rng } from './stadtgold/rng';

/** Everybody throws one die, the highest begins; a tie is thrown again by the tied players only.
 *  One round per throw with a face per player (0: not in that round). */
export function castLots(players: number, rng: Rng): { rounds: number[][]; first: number } {
  const rounds: number[][] = [];
  let tied = Array.from({ length: players }, (_, i) => i);
  while (tied.length > 1) {
    const faces = Array.from({ length: players }, (_, i) => (tied.includes(i) ? rng.int(1, 6) : 0));
    rounds.push(faces);
    const best = Math.max(...faces);
    tied = tied.filter((i) => faces[i] === best);
  }
  return { rounds, first: tied[0]! };
}
