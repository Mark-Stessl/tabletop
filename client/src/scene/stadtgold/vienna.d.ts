import type { Group } from 'three';
import type { stadtgold } from '@tabletop/shared';

export function makeVienna(spaces: readonly stadtgold.Space[]): {
  board: Group;
  frame(owners: (string | null)[], dt: number, hit: number, hop: number, paused: boolean): void;
  dispose(): void;
};
