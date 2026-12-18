export type Placement = [number, number, 0 | 1];
export interface ShotAnim {
  side: 'me' | 'foe';
  cell: number;
  result: 'miss' | 'hit' | 'sunk';
  /** the ship that sank, to show it on the radar (my shots only) */
  sunk?: { ship: number; at: Placement; sunk: boolean };
  done?: () => void;
}
export interface SeaHooks {
  onFire?: (cell: number) => void;
  onFleet?: (fleet: Placement[], selection: number) => void;
  onNote?: (text: string) => void;
  onShotStart?: (q: ShotAnim) => void;
  /** the peg lands: play the sound now */
  onImpact?: (side: 'me' | 'foe', result: 'miss' | 'hit' | 'sunk', cell: number) => void;
  onSettled?: () => void;
}
export interface Sea {
  fire(cell: number): void;
  setPhase(p: 'setup' | 'aim' | 'wait' | 'over'): void;
  setCanFire(on: boolean): void;
  setFleet(f: Placement[]): void;
  getFleet(): Placement[];
  rotate(): void;
  select(i: number): void;
  sync(s: { mine: { cell: number; result: string }[]; theirs: { cell: number; result: string }[]; enemyShips: { ship: number; at: Placement; sunk: boolean }[] }): void;
  shot(q: ShotAnim): void;
  revealEnemy(ships: { ship: number; at: Placement; sunk: boolean }[]): void;
  look(v: 'own' | 'radar' | 'overview' | 'room'): void;
  readonly view: string;
  busy(): boolean;
  reset(): void;
  dispose(): void;
}
export function createSea(container: HTMLElement, hooks?: SeaHooks): Sea;
