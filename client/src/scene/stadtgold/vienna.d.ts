import type { Group } from 'three';
import type { stadtgold } from '@tabletop/shared';
import type { Steps } from '../bites';

export interface Vienna {
  board: Group;
  frame(owners: (string | null)[], dt: number, hit: number, hop: number, paused: boolean): void;
  dispose(): void;
}
export function makeVienna(spaces: readonly stadtgold.Space[], lang?: 'de' | 'en'): Vienna;
export function viennaSteps(spaces: readonly stadtgold.Space[], lang?: 'de' | 'en'): Steps<Vienna>;
