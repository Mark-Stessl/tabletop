export interface Soundscape {
  start(): void;
  stop(): void;
  result(victory: boolean): void;
  cue(name: string, house?: number, delay?: number): void;
}
export function soundscape(): Soundscape;
