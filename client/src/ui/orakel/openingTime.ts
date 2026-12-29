/** the opening draw in seconds: the first draw, between two draws, one flight, when the winner rises, when all go back, when the pile is mixed again */
export const OPENING = { from: 0.55, gap: 0.27, fly: 0.86, show: 0.35, home: 4.15, mix: 4.95 };
/** mixing in seconds: one pass, when its first slab falls, between two slabs, one fall; passes */
export const MIX = { pass: 0.98, from: 0.34, gap: 0.028, fall: 0.2, times: 2 };
