/** how big everything over the scene is: it grows and shrinks with the window as one, 1 at 1600 × 900 */
export const hudScale = (w: number, h: number) => Math.min(1.4, Math.max(0.55, Math.min(w / 1600, h / 900)));
