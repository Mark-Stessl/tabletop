/** how big everything over the scene is: it grows and shrinks with the window as one, 1 at about 1900 × 1060 */
export const hudScale = (w: number, h: number) => Math.min(1.1, Math.max(0.6, Math.min(w / 1880, h / 1058)));
