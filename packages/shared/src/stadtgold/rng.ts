// Injected randomness. The host owns the Rng so it controls dice and card order.

export interface Rng {
  /** Inclusive integer in [min, max]. */
  int(min: number, max: number): number;
  /** Returns a shuffled COPY. */
  shuffle<T>(a: readonly T[]): T[];
}

/** The ONE place where dice values are produced (two calls of rng.int(1,6)). */
export function rollDice(rng: Rng): [number, number] {
  const a = rng.int(1, 6);
  const b = rng.int(1, 6);
  return [a, b];
}

/** Deterministic seeded Rng (mulberry32). */
export function createRng(seed: number): Rng {
  let t = seed >>> 0;
  const next = () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  return {
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    shuffle: (a) => {
      const r = [...a];
      for (let i = r.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [r[i], r[j]] = [r[j]!, r[i]!];
      }
      return r;
    },
  };
}

/**
 * Rng that returns the given dice values in order from int(1,6) (then falls back to `fallback`),
 * and does NOT shuffle (identity). Handy for tests and for physical-dice stages with pre-rolled values.
 */
export function scriptedRng(dice: number[], fallback: Rng = createRng(1)): Rng & { rest(): number[] } {
  const q = [...dice];
  return {
    int: (min, max) => (min === 1 && max === 6 && q.length ? q.shift()! : fallback.int(min, max)),
    shuffle: (a) => [...a],
    rest: () => [...q],
  };
}
