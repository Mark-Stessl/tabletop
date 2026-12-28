// What flies off a skinned die when it is thrown: four small pictures per skin and the mark it leaves where it
// comes to rest. Used by the 3D dice (sparks.ts) and by the flat start throws (burst.ts).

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
const poly = (g: G, at: number[], fill: string) => {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < at.length; i += 2) g.lineTo(at[i]!, at[i + 1]!);
  g.closePath();
  g.fill();
};
const bubble = (tint: string) => (g: G) => {
  const f = g.createRadialGradient(0, 0, 0.35, 0, 0, 0.86);
  f.addColorStop(0, '#ffffff10');
  f.addColorStop(0.75, tint + '55');
  f.addColorStop(0.94, '#ffffffee');
  f.addColorStop(1, '#ffffff00');
  g.fillStyle = f;
  g.beginPath();
  g.arc(0, 0, 0.86, 0, TAU);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(-0.34, -0.4, 0.2, 0.11, -0.8, 0, TAU);
  g.fill();
};
const RUNES = [
  'M-.3-.7V.7M-.3-.6L.35-.2L-.3.1M-.3.1L.4.7',
  'M0-.7V.7M0-.7L.45-.25M0-.7L-.45-.25',
  'M-.35-.7V.7M.35-.7V.7M-.35-.35L.35.15',
  'M0-.75L.42-.25L-.1.2L.36.72M0-.75L-.42-.25L.1.2L-.36.72',
];
const rune = (d: string) => (g: G) => {
  glow(g, '#3dffa04d', '#3dffa000');
  g.lineCap = g.lineJoin = 'round';
  for (const [w, c] of [[0.34, '#2bff9a55'], [0.2, '#5cffb4'], [0.08, '#f2fff8']] as const) {
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke(new Path2D(d));
  }
};
const ring = (g: G, r: number, w: number, c: string) => {
  g.lineWidth = w;
  g.strokeStyle = c;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.stroke();
};
/** always the same picture, although it looks thrown together */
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
  2: {
    art: [
      (g) => (poly(g, [-0.5, -0.3, 0.1, -0.75, 0.6, 0.1, 0, 0.7], '#e08a1e'), poly(g, [-0.5, -0.3, 0.1, -0.75, 0.05, 0.05], '#ffe08a'), poly(g, [0.1, -0.75, 0.6, 0.1, 0.05, 0.05], '#ffb83d')),
      (g) => (poly(g, [-0.35, -0.6, 0.45, -0.35, 0.3, 0.5, -0.45, 0.35], '#c86e12'), poly(g, [-0.35, -0.6, 0.45, -0.35, 0, 0], '#ffd873'), poly(g, [-0.35, -0.6, 0, 0, -0.45, 0.35], '#f4a02c')),
      (g) => (glow(g, '#ffcf5e', '#ff9a1f00', 0.6), glow(g, '#fff6d0', '#fff6d000', 0.25)),
      (g) => glow(g, '#ffb53a99', '#ff8a1500', 0.9),
    ],
    solid: [1, 1, 0.1, 0],
    mark: (g) => {
      glow(g, '#ffb53a99', '#ff8a1500', 1);
      ring(g, 0.86, 0.03, '#ffdf8f');
      ring(g, 0.7, 0.015, '#ffcf6b99');
      for (let i = 0; i < 12; i++) (g.save(), g.rotate((i / 12) * TAU), poly(g, [0.78, -0.035, 0.9 + (i % 2) * 0.08, 0, 0.78, 0.035], '#ffe9ae'), g.restore());
    },
    fall: 13, life: 0.75, size: 0.3, spin: 1.6, trail: 2.2, knock: 20,
  },
  // Perlmutt: bubbles
  3: {
    art: [bubble('#ff9fd8'), bubble('#8fe6ff'), bubble('#c9b0ff'), (g) => (glow(g, '#ffffffcc', '#ffe3f600', 0.45), glow(g, '#ffffff', '#ffffff00', 0.2))],
    solid: [0.25, 0.25, 0.25, 0],
    mark: (g) => {
      const f = g.createConicGradient(0, 0, 0);
      ['#ffb3de', '#b9a7ff', '#8fe0ff', '#a8ffe0', '#ffeab0', '#ffb3de'].forEach((c, i, a) => f.addColorStop(i / (a.length - 1), c));
      g.strokeStyle = f;
      for (const [r, w, a] of [[0.92, 0.035, 1], [0.76, 0.02, 0.7], [0.62, 0.012, 0.45]] as const) {
        g.globalAlpha = a;
        g.lineWidth = w;
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
      glow(g, '#ffffff66', '#ffd9f200', 0.9);
    },
    fall: -2.6, life: 1.15, size: 0.34, spin: 0, trail: 2, knock: 15,
  },
  // Runenstein: runes rise from it, and it lies in a circle of them
  4: {
    art: RUNES.map(rune),
    solid: [0.7, 0.7, 0.7, 0.7],
    mark: (g) => {
      glow(g, '#2bff9a66', '#2bff9a00', 1);
      ring(g, 0.93, 0.02, '#7dffc4');
      ring(g, 0.66, 0.012, '#7dffc4aa');
      for (let i = 0; i < 10; i++) (g.save(), g.rotate((i / 10) * TAU), g.translate(0, -0.795), g.scale(0.115, 0.115), rune(RUNES[i % 4]!)(g), g.restore());
    },
    fall: -2.2, life: 1.05, size: 0.42, spin: 0, trail: 1.5, knock: 12,
  },
  // Glutstein: embers and a breath of smoke, a glowing crack where it lies
  5: {
    art: [
      (g) => (glow(g, '#ff7a1e', '#ff3a0000', 0.7), glow(g, '#fff0b0', '#ffb03000', 0.34)),
      (g) => (glow(g, '#ff5510cc', '#ff2a0000', 0.6), glow(g, '#ffd36b', '#ff902000', 0.26)),
      (g) => (glow(g, '#ff8a2a', '#ff4a0000', 0.42), glow(g, '#ffffff', '#ffd98000', 0.18)),
      (g) => glow(g, '#2a211d8c', '#2a211d00', 0.95),
    ],
    solid: [0, 0, 0, 1],
    mark: (g) => {
      glow(g, '#ff5a1499', '#ff2a0000', 1);
      const r = dicey(4242);
      g.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        let a = (i / 9) * TAU + r() * 0.4;
        const way = new Path2D();
        let [x, y] = [Math.cos(a) * 0.2, Math.sin(a) * 0.2];
        way.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          a += (r() - 0.5) * 1.1;
          x += Math.cos(a) * 0.17;
          y += Math.sin(a) * 0.17;
          way.lineTo(x, y);
        }
        for (const [w, c] of [[0.09, '#ff3c0066'], [0.04, '#ff8a2a'], [0.015, '#fff2b8']] as const) (g.lineWidth = w, g.strokeStyle = c, g.stroke(way));
      }
    },
    fall: -3.4, life: 0.9, size: 0.34, spin: 0.2, trail: 3, knock: 22,
  },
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
