import type { zinnenwacht } from '@tabletop/shared';
import type { TrayDie } from './die';

type Man = zinnenwacht.Man;

/** the game as the scene draws it (the mirror ZwScene keeps) */
export interface Shown {
  men: Man[];
  blocks: Set<number>;
  fast: boolean;
}
export interface World {
  die: TrayDie;
  destroy(): void;
  sync(g: Shown, allowed: Map<number, number[]>, selectable: Man[], chosen: Man | null | undefined): void;
  /** the name plates in front of the courts; `on`: it is their turn */
  names(list: { house: number; name: string; on: boolean }[]): void;
  magnify(step: number): void;
  setPan(on: boolean): void;
  home(): void;
  /** stops drawing while the winners' page covers the board */
  rest(on: boolean): void;
  stube(): void;
  place(at: number): Promise<void>;
  walk(g: Shown, man: Man, path: number[]): Promise<void>;
}
export function world(canvas: HTMLCanvasElement, onPick: (id: number | Man | undefined) => void, cue: (name: string, house?: number, delay?: number) => void, onThrow: () => void): World;
