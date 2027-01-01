// What flies off the star glass when it is thrown: four small pictures and the mark it leaves where it comes to rest.
// Used by the 3D die (sparks.ts) and by the flat start throws (dieBurst.ts). All other skins break: see debris.ts.

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export interface Sparks {
  /** four pictures, each drawn round the middle of a field from -1 to 1 */
  art: ((g: G) => void)[];
  /** how much each picture covers what is behind it: 0 = pure light, 1 = solid */
  solid: [number, number, number, number];
  /** the mark on the table, drawn from -1 to 1 */
  mark: (g: G) => void;
  /** pull downwards in edges of the die per second squared; negative = they rise */
  fall: number;
  /** seconds */
  life: number;
  /** in edges of the die */
  size: number;
  /** turns per second */
  spin: number;
  /** how many leave the die per edge travelled */
  trail: number;
  /** how many jump out at a hard knock */
  knock: number;
}

const glow = (g: G, inner: string, outer: string, r = 1) => {
  const f = g.createRadialGradient(0, 0, 0, 0, 0, r);
  f.addColorStop(0, inner);
  f.addColorStop(1, outer);
  g.fillStyle = f;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
};
/** a star with soft waists */
const star = (g: G, points: number, r: number, waist: number, fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * TAU - Math.PI / 2;
    const b = a - Math.PI / points;
    if (i) g.quadraticCurveTo(Math.cos(b) * waist, Math.sin(b) * waist, Math.cos(a) * r, Math.sin(a) * r);
    else g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.fill();
};
/** a seeded throw of the dice, so that a mark is the same every time */
const dicey = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

export const SPARKS: Record<number, Sparks> = {
  // Sternenglas: stardust, and a small constellation where it lies
  1: {
    art: [
      (g) => (glow(g, '#8f9bff88', '#8f9bff00', 0.8), star(g, 4, 1, 0.1, '#ffffff')),
      (g) => (glow(g, '#c79bff77', '#c79bff00', 0.8), star(g, 4, 0.9, 0.1, '#e6dcff')),
      (g) => (glow(g, '#9ad4ff', '#9ad4ff00', 0.5), glow(g, '#ffffff', '#ffffff00', 0.25)),
      (g) => (glow(g, '#ffe9a866', '#ffe9a800', 0.8), star(g, 5, 0.72, 0.24, '#fff3cc')),
    ],
    solid: [0.5, 0.5, 0.3, 0.5],
    mark: (g) => {
      glow(g, '#5b63e899', '#5b63e800', 1);
      const r = dicey(77);
      const at = Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * TAU + r() * 0.3;
        const d = 0.56 + r() * 0.34;
        return [Math.cos(a) * d, Math.sin(a) * d] as const;
      });
      g.strokeStyle = '#cfd8ffaa';
      g.lineWidth = 0.014;
      g.beginPath();
      at.forEach(([x, y]) => g.lineTo(x, y));
      g.closePath();
      g.stroke();
      at.forEach(([x, y], i) => (g.save(), g.translate(x, y), g.scale(0.11 + 0.05 * (i % 3), 0.11 + 0.05 * (i % 3)), star(g, 4, 1, 0.12, '#ffffff'), g.restore()));
    },
    fall: 1.1, life: 0.95, size: 0.4, spin: 0.25, trail: 2.6, knock: 18,
  },
  // Bernstein: splinters of resin and warm dust
};

const pictures = new Map<string, HTMLCanvasElement>();
function paint(key: string, size: number, draw: (g: G) => void) {
  let c = pictures.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d')!);
    pictures.set(key, c);
  }
  return c;
}
/** all four pictures of a skin, 2 x 2 */
export const sheetOf = (skin: number) =>
  paint(`sheet${skin}`, 256, (g) =>
    SPARKS[skin]!.art.forEach((draw, i) => {
      g.save();
      g.translate(64 + 128 * (i % 2), 64 + 128 * (i >> 1));
      g.scale(60, 60);
      draw(g);
      g.restore();
    }),
  );
export const markOf = (skin: number) =>
  paint(`mark${skin}`, 512, (g) => {
    g.translate(256, 256);
    g.scale(254, 254);
    SPARKS[skin]!.mark(g);
  });
