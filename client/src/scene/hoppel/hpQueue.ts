// When the 3D table (HpScene) has played every queued event, in performance.now() time. The HUD waits
// for it before it says "Du bist dran": the shared animTime() only estimates (a rabbit coming in from
// the table walks round the stump's foot in as many hops as the way needs). Kept tiny and free of
// three.js so the HUD can import it without the scene chunk.

export const hpQueue = { until: 0 };

/** run `cb` once at least `minMs` have passed and the table has finished; returns a cancel function */
export function afterTable(minMs: number, cb: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const check = () => {
    const left = hpQueue.until - performance.now();
    if (left > 15) timer = setTimeout(check, left);
    else cb();
  };
  timer = setTimeout(check, Math.max(0, minMs));
  return () => clearTimeout(timer);
}
