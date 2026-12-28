// When things happen while a bought figure is unlocked, in seconds. The picture and the sound share these.
/** the drums' beat after the break */
export const BEAT = 0.19;
export const UNLOCK = [
  // common: two cracks, one hit, a nod
  { marks: [0.3, 0.85], boom: 1.4, hush: 0.06, pulses: [[2, 0.35]] },
  // rare: three cracks, ta-dam — DAM
  { marks: [0.35, 0.92, 1.44], boom: 2.1, hush: 0.075, pulses: [[2, 0.3], [3, 0.4], [4, 0.9]] },
  // legendary: four cracks, a long roll, two answers and a last hit from everybody
  { marks: [0.4, 1.1, 1.72, 2.26], boom: 3.05, hush: 0.13, pulses: [[2, 0.3], [3, 0.4], [4, 0.8], [8, 0.85], [12, 1.5]] },
] as const satisfies { marks: readonly number[]; boom: number; hush: number; pulses: readonly (readonly [beat: number, power: number])[] }[];
export type Tier = 0 | 1 | 2;
