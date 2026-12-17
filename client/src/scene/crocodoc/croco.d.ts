export interface CrocoHooks {
  onPress?: (tooth: number) => void;
  onReady?: () => void;
  /** one press has been shown completely */
  onSettled?: () => void;
}
export interface Croco {
  sync(used: boolean[]): void;
  press(tooth: number, bite: boolean, color?: string): void;
  setCanPress(on: boolean): void;
  setHandColor(color: string): void;
  setOverhead(on: boolean): void;
  resetCamera(): void;
  dispose(): void;
}
export function createCroco(container: HTMLElement, hooks: CrocoHooks): Croco;
