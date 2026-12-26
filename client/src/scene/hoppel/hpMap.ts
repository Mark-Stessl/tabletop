// Which table Hoppelstumpf is played on. The lobby and the game set it while they render; the scene,
// the cards and the texts read it.

import type { HpMap } from '@tabletop/shared';

let current: HpMap = 'stump';

export const setHpMap = (map: HpMap) => {
  current = map;
};
export const hpMap = () => current;
/** what the rabbits are after: the golden acorn, or the lucky clover by the stream */
export const goalWord = () => (current === 'bach' ? 'Glücksklee' : 'Eichel');
/** the same as an object: "dreht die Eichel" */
export const theGoal = () => (current === 'bach' ? 'den Glücksklee' : 'die Eichel');
