// Characters 1–8 (traveler, polarBear, robot, snake, beerMug, redhead, motorcycle, badger).
// shortcut: motorcycle and badger are not built yet and fall back to the pawn; add them here when done.
import type { CharacterDef } from './types';
import { traveler } from './set1/traveler';
import { polarBear } from './set1/polarBear';
import { robot } from './set1/robot';
import { snake } from './set1/snake';
import { beerMug } from './set1/beerMug';
import { redhead } from './set1/redhead';

export const SET1: CharacterDef[] = [traveler, polarBear, robot, snake, beerMug, redhead];
