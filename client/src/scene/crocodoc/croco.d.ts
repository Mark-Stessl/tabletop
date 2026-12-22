export interface CrocoHooks {
  onPress?: (tooth: number) => void;
  onReady?: () => void;
  /** one press has been shown completely */
  onSettled?: () => void;
  /** the jaws just snapped shut */
  onSnap?: () => void;
}
export interface Croco {
  sync(used: boolean[]): void;
  press(tooth: number, bite: boolean, color?: string): void;
  setCanPress(on: boolean): void;
  setTurnColor(color: string): void;
  setHandColor(color: string): void;
  setOverhead(on: boolean): void;
  resetCamera(): void;
  dispose(): void;
}
export type CrocoAnimal = 'croco' | 'bear' | 'lion' | 'dragon';
export function createCroco(container: HTMLElement, hooks: CrocoHooks, animal?: CrocoAnimal): Croco;
