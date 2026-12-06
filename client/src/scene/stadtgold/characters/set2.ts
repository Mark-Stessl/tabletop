// Characters 9–16 (capybara, raccoon, frog, fox, ghost, penguin, astronaut, duck).
// One file per character in ./set2/, shared helpers in ./set2/lib.ts.
import type { CharacterDef } from './types';
import { capybara } from './set2/capybara';
import { raccoon } from './set2/raccoon';
import { frog } from './set2/frog';
import { fox } from './set2/fox';
import { ghost } from './set2/ghost';
import { penguin } from './set2/penguin';
import { astronaut } from './set2/astronaut';
import { duck } from './set2/duck';
import { golem } from './set2/golem';

export const SET2: CharacterDef[] = [capybara, raccoon, frog, fox, ghost, penguin, astronaut, duck, golem];
