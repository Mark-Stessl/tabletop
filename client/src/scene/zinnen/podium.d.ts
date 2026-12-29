/** draws the winners' towers until the returned function is called */
export function podium(canvas: HTMLCanvasElement, houses: number[], place: (i: number, x: number, y: number) => void, arrive: (i: number) => void): () => void;
