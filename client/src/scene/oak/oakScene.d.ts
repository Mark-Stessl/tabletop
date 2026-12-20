export const ready: Promise<unknown>;
export interface OakCallbacks {
  onPick?: (rod: number, sign: 1 | -1) => void;
  onFilled?: () => void;
  onHint?: (text: string) => void;
  onCount?: (remaining: number, total: number, filling: boolean) => void;
  onCaught?: (caught: number, scored: number) => void;
}
export interface Oak {
  build(players: number, seed: number, names: string[], instant?: boolean, furs?: string[]): void;
  pull(rod: number, sign: 1 | -1, by: number, instant?: boolean): Promise<number>;
  focus(rod: number): void;
  highlight(list: number[]): void;
  scores(turn: number, points: number[], done: boolean): void;
  setWide(v: boolean): void;
  resize(): void;
  dispose(): void;
}
export function createOak(canvas: HTMLCanvasElement, cb: OakCallbacks): Oak;
