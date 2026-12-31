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
  /** the hands of a clock over the mark, pointing up: hour and minute */
  hands?: [(g: G) => void, (g: G) => void];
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
/** a sugar stick */
const sprinkle = (c: string) => (g: G) => {
  g.lineCap = 'round';
  for (const [w, s, y] of [[0.42, c, 0], [0.12, '#ffffffaa', -0.09]] as const) (g.lineWidth = w, g.strokeStyle = s, g.beginPath(), g.moveTo(-0.5, y), g.lineTo(0.5, y), g.stroke());
};
const disc = (g: G, x: number, y: number, r: number, c: string) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};
const button = (c: string, yarn: string) => (g: G) => {
  disc(g, 0, 0, 0.8, c);
  ring(g, 0.76, 0.08, '#0000003a');
  ring(g, 0.52, 0.06, '#0000002c');
  g.lineCap = 'round';
  g.lineWidth = 0.13;
  g.strokeStyle = yarn;
  g.stroke(new Path2D('M-.2-.2L.2 .2M.2-.2L-.2 .2'));
};
const thread = (c: string) => (g: G) => {
  g.lineCap = 'round';
  g.lineWidth = 0.13;
  g.strokeStyle = c;
  g.stroke(new Path2D('M-.8 .2C-.4-.7 0-.5 .05 0S.5 .7 .8-.2'));
};
/** a snowflake with so many pairs of twigs on each arm */
const flake = (twigs: number) => (g: G) => {
  g.lineCap = 'round';
  g.strokeStyle = '#ffffff';
  g.lineWidth = twigs > 3 ? 0.022 : 0.09;
  for (let k = 0; k < 6; k++) {
    g.save();
    g.rotate((k / 6) * TAU);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -0.92);
    for (let i = 1; i <= twigs; i++) {
      const y = -0.92 * (i / (twigs + 0.6));
      const l = 0.3 * (1.15 - i / (twigs + 1.4));
      g.moveTo(-l, y - l);
      g.lineTo(0, y);
      g.lineTo(l, y - l);
    }
    g.stroke();
    g.restore();
  }
};
const cog = (c: string, dark: string, teeth: number) => (g: G) => {
  g.fillStyle = c;
  for (let i = 0; i < teeth; i++) (g.save(), g.rotate((i / teeth) * TAU), g.fillRect(-0.13, -0.9, 0.26, 0.4), g.restore());
  disc(g, 0, 0, 0.66, c);
  ring(g, 0.44, 0.12, dark);
  disc(g, 0, 0, 0.16, dark);
};
/** always the same picture, although it looks thrown together */
const dicey = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** darker where the die stands: a mark that covers the table hides its shadow */
const stand = (g: G) => glow(g, '#00000088', '#0000', 0.62);
/** paints only inside a shape */
const inside = (g: G, shape: Path2D, draw: () => void) => {
  g.save();
  g.clip(shape);
  draw();
  g.restore();
};
/** a round gingerbread with icing and sweets, and a bite out of it */
const cookie = (g: G) => {
  const r = dicey(31);
  const edge = new Path2D();
  for (let i = 0; i <= 240; i++) {
    const a = (i / 240) * TAU;
    const d = 0.86 + 0.05 * Math.abs(Math.sin(a * 9)) + 0.008 * Math.sin(a * 5);
    edge.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  g.save();
  g.translate(0.02, 0.035);
  g.fillStyle = '#2c140699';
  g.fill(edge);
  g.restore();
  const f = g.createRadialGradient(0, 0, 0.2, 0, 0, 0.92);
  f.addColorStop(0, '#c98240');
  f.addColorStop(0.8, '#b0682a');
  f.addColorStop(1, '#74390f');
  g.fillStyle = f;
  g.fill(edge);
  inside(g, edge, () => {
    for (let i = 0; i < 420; i++) disc(g, (r() - 0.5) * 1.9, (r() - 0.5) * 1.9, 0.006 + r() * 0.022, r() < 0.5 ? '#6a340f55' : '#eab87a55');
  });
  const ice = new Path2D();
  for (let i = 0; i <= 300; i++) {
    const a = (i / 300) * TAU;
    const d = 0.76 + 0.035 * Math.sin(a * 24);
    ice.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  g.lineCap = g.lineJoin = 'round';
  for (const [w, c, y] of [[0.055, '#5a2c1088', 0.012], [0.042, '#e9ddcb', 0.004], [0.028, '#fffaf2', 0]] as const) (g.save(), g.translate(0, y), g.lineWidth = w, g.strokeStyle = c, g.stroke(ice), g.restore());
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.2;
    const [x, y] = [Math.cos(a) * 0.58, Math.sin(a) * 0.58];
    disc(g, x + 0.008, y + 0.016, 0.07, '#4a220a88');
    disc(g, x, y, 0.066, '#fffaf2');
    disc(g, x, y, 0.052, ['#e23b3b', '#f2b21c', '#3c9a4a', '#2f7fd6', '#b04fc0'][i % 5]!);
    disc(g, x - 0.016, y - 0.02, 0.014, '#ffffffcc');
  }
  stand(g);
  // the bite, and what fell off
  g.globalCompositeOperation = 'destination-out';
  for (const [a, d, q] of [[-0.62, 0.93, 0.13], [-0.42, 0.88, 0.14], [-0.2, 0.92, 0.13]] as const) disc(g, Math.cos(a) * d, Math.sin(a) * d, q, '#000');
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 9; i++) disc(g, 0.8 + r() * 0.16, -0.55 + r() * 0.42, 0.008 + r() * 0.016, i % 2 ? '#c98240' : '#8a4a1a');
};
/** a frayed piece of jeans with a seam, a patch and a button */
const denim = (g: G) => {
  const r = dicey(57);
  const [h, q] = [0.72, 0.06];
  const cloth = new Path2D();
  cloth.roundRect(-h, -h, h * 2, h * 2, q);
  g.lineCap = 'round';
  // loose threads all round
  for (let i = 0; i < 230; i++) {
    const [u, l, lean] = [(r() - 0.5) * 2 * h, 0.05 + r() * 0.1, (r() - 0.5) * 0.07];
    g.save();
    g.rotate((i % 4) * (Math.PI / 2));
    g.lineWidth = 0.009;
    g.strokeStyle = ['#dfeaf6', '#8fb0d4', '#5f86b2'][i % 3]!;
    g.beginPath();
    g.moveTo(u, -h + 0.02);
    g.lineTo(u + lean, -h - l);
    g.stroke();
    g.restore();
  }
  g.fillStyle = '#3d648f';
  g.fill(cloth);
  inside(g, cloth, () => {
    g.lineWidth = 0.011;
    for (let i = -80; i < 80; i++) {
      const l = r();
      g.strokeStyle = l < 0.33 ? '#6f97c266' : l < 0.66 ? '#2a4a7088' : '#89aed444';
      g.beginPath();
      g.moveTo(i * 0.02 - 0.8, 0.8);
      g.lineTo(i * 0.02 + 0.8, -0.8);
      g.stroke();
    }
    for (let i = 0; i < 9; i++) (g.save(), g.translate((r() - 0.5) * 1.3, (r() - 0.5) * 1.3), glow(g, i % 2 ? '#cfe4ff2e' : '#0e234038', '#0000', 0.4), g.restore());
  });
  // a patch in one corner, a button in the other
  g.save();
  g.translate(-0.45, 0.45);
  g.rotate(-0.14);
  g.fillStyle = '#c0483e';
  g.fillRect(-0.17, -0.17, 0.34, 0.34);
  g.fillStyle = '#fff3dc55';
  for (let i = -3; i < 4; i++) (g.fillRect(i * 0.05 - 0.011, -0.17, 0.022, 0.34), g.fillRect(-0.17, i * 0.05 - 0.011, 0.34, 0.022));
  g.setLineDash([0.035, 0.03]);
  g.lineWidth = 0.013;
  g.strokeStyle = '#fff1d2';
  g.strokeRect(-0.145, -0.145, 0.29, 0.29);
  g.restore();
  g.save();
  g.translate(0.48, -0.48);
  disc(g, 0.012, 0.025, 0.13, '#06142888');
  g.scale(0.15, 0.15);
  button('#fff3dc', '#c8372f')(g);
  g.restore();
  for (const [w, c, at, dash] of [[0.018, '#1c3454', 0.055, []], [0.02, '#ffb75c', 0.095, [0.055, 0.038]]] as const) {
    g.save();
    g.setLineDash([...dash]);
    g.lineWidth = w;
    g.strokeStyle = c;
    g.beginPath();
    g.roundRect(-h + at, -h + at, (h - at) * 2, (h - at) * 2, 0.05);
    g.stroke();
    g.restore();
  }
  stand(g);
};
/** a red plate that broke once: every seam is filled with gold */
const plate = (g: G) => {
  const r = dicey(909);
  const round = new Path2D();
  round.arc(0, 0, 0.9, 0, TAU);
  disc(g, 0.02, 0.035, 0.91, '#20040899');
  // nine shards, each a little lighter or darker, round a middle that is not quite in the middle
  const [mx, my] = [0.07, -0.05];
  const cuts = Array.from({ length: 9 }, (_, i) => ((i + (r() - 0.5) * 0.5) / 9) * TAU);
  const way = cuts.map((a) => [0, 0.2, 0.42, 0.66, 1.1].map((d) => (d ? [mx + Math.cos(a + (r() - 0.5) * 0.24) * d, my + Math.sin(a + (r() - 0.5) * 0.24) * d] : [mx, my])));
  inside(g, round, () => {
    way.forEach((p, i) => {
      const next = way[(i + 1) % 9]!;
      poly(g, [...p, ...[...next].reverse()].flat(), ['#b51f2e', '#8f1424', '#c93440', '#a01a2a', '#7c0f1e'][i % 5]!);
    });
    glow(g, '#ff8a7a3a', '#ff8a7a00', 0.8);
    ring(g, 0.64, 0.012, '#ffd98a88');
  });
  g.lineCap = g.lineJoin = 'round';
  inside(g, round, () => {
    for (const [w, c] of [[0.062, '#3c0610aa'], [0.04, '#d8962a'], [0.024, '#ffd467'], [0.008, '#fff6d0']] as const)
      way.forEach((p) => {
        g.lineWidth = w;
        g.strokeStyle = c;
        g.beginPath();
        p.forEach(([x, y]) => g.lineTo(x!, y!));
        g.stroke();
      });
  });
  ring(g, 0.9, 0.05, '#b8781c');
  ring(g, 0.9, 0.032, '#ffd467');
  ring(g, 0.905, 0.008, '#fff6d0');
  stand(g);
};
/** a hand of the clock, as long and as wide as said */
const hand = (l: number, w: number) => (g: G) => {
  g.save();
  g.shadowColor = '#000';
  g.shadowBlur = 10;
  poly(g, [-w * 0.5, 0.14, -w, -l * 0.62, 0, -l, w, -l * 0.62, w * 0.5, 0.14], '#ffd27a');
  g.restore();
  poly(g, [0, 0.14, 0, -l, w, -l * 0.62, w * 0.5, 0.14], '#c98d34');
  disc(g, 0, 0, 0.075, '#ffd27a');
  disc(g, 0, 0, 0.035, '#8a1420');
};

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
  // Lebkuchen: crumbs and sugar sprinkles, and it lies on a gingerbread somebody has bitten into
  6: {
    art: [
      (g) => (poly(g, [-0.6, -0.2, -0.1, -0.6, 0.5, -0.4, 0.6, 0.3, 0, 0.6, -0.5, 0.4], '#8a4a1a'), poly(g, [-0.6, -0.2, -0.1, -0.6, 0.5, -0.4, 0, 0], '#c98442')),
      sprinkle('#e8483f'),
      sprinkle('#ffcf3a'),
      sprinkle('#5cc46a'),
    ],
    solid: [1, 1, 1, 1],
    mark: cookie,
    fall: 14, life: 0.8, size: 0.32, spin: 1.8, trail: 2, knock: 20,
  },
  // Knopfstoff: buttons and ends of thread, a frayed piece of jeans under it
  7: {
    art: [button('#fff3dc', '#c8372f'), button('#e2574c', '#fff3dc'), thread('#f0a94c'), thread('#8fb6e4')],
    solid: [1, 1, 1, 1],
    mark: denim,
    fall: 11, life: 0.85, size: 0.3, spin: 1.1, trail: 1.5, knock: 14,
  },
  // Frosteis: snowflakes that sink slowly, splinters, and frost on the table
  8: {
    art: [flake(3), flake(2), (g) => (poly(g, [-0.2, -0.8, 0.3, -0.1, 0.05, 0.8, -0.3, 0.1], '#8fd8ff'), poly(g, [-0.2, -0.8, 0.02, 0, 0.05, 0.8, -0.3, 0.1], '#ffffff')), (g) => glow(g, '#e8f8ffaa', '#bfeaff00', 0.95)],
    solid: [0.6, 0.6, 0.8, 0.1],
    mark: (g) => {
      glow(g, '#9fdcff88', '#9fdcff00', 1);
      flake(5)(g);
    },
    fall: 1.6, life: 1.15, size: 0.36, spin: 0.35, trail: 2.2, knock: 16,
  },
  // Goldriss: gold leaf and splinters of red glaze; under it a broken plate, mended with gold
  9: {
    art: [
      (g) => (poly(g, [-0.6, -0.2, 0, -0.65, 0.65, -0.15, 0.25, 0.55, -0.4, 0.45], '#e0a02a'), poly(g, [-0.6, -0.2, 0, -0.65, 0.65, -0.15, 0, 0.05], '#ffe9a0')),
      (g) => (poly(g, [-0.5, -0.45, 0.5, -0.3, 0.1, 0.6], '#9c1626'), poly(g, [-0.5, -0.45, 0.5, -0.3, 0, -0.05], '#ff6a62')),
      (g) => (glow(g, '#ffd76a88', '#ffb02a00', 0.7), star(g, 4, 0.85, 0.09, '#fff6d0')),
      (g) => (glow(g, '#ffd76a', '#ffb02a00', 0.45), glow(g, '#ffffff', '#fff0', 0.2)),
    ],
    solid: [0.99, 1, 0.3, 0],
    mark: plate,
    fall: 5, life: 0.95, size: 0.28, spin: 1.3, trail: 2.4, knock: 20,
  },
  // Uhrwerk: little cogs and ruby sparks, a clock face where it lies, its hands run on to the full hour
  10: {
    art: [cog('#e2b04c', '#8a5a1c', 9), cog('#c9ced6', '#6b727c', 7), (g) => (glow(g, '#ff4a2c', '#ff1a0000', 0.6), glow(g, '#ffe0c0', '#ff6a3000', 0.26)), (g) => (glow(g, '#ffb84a99', '#ff8a1500', 0.7), star(g, 4, 0.8, 0.09, '#fff0c8'))],
    solid: [0.99, 1, 0, 0.3],
    mark: (g) => {
      glow(g, '#ff5a2c66', '#ff2a0000', 1);
      const f = g.createRadialGradient(0, 0, 0.1, 0, 0, 0.94);
      f.addColorStop(0, '#0d0a10');
      f.addColorStop(1, '#2b2028');
      disc(g, 0, 0, 0.93, '#1a141a');
      g.fillStyle = f;
      g.fill();
      ring(g, 0.92, 0.055, '#8a5a1c');
      ring(g, 0.925, 0.03, '#ffd27a');
      ring(g, 0.66, 0.01, '#ffd27a88');
      for (let i = 0; i < 60; i++) (g.save(), g.rotate((i / 60) * TAU), g.fillStyle = i % 5 ? '#ffd27a' : '#ff6a4a', g.fillRect(-(i % 5 ? 0.006 : 0.02), -0.86, i % 5 ? 0.012 : 0.04, i % 5 ? 0.05 : 0.15), g.restore());
    },
    // the hour first, then the minutes
    hands: [hand(0.64, 0.085), hand(0.86, 0.055)],
    fall: 8, life: 0.95, size: 0.32, spin: 1.2, trail: 2, knock: 18,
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
export const handOf = (skin: number, i: 0 | 1) =>
  paint(`hand${skin}${i}`, 512, (g) => {
    g.translate(256, 256);
    g.scale(254, 254);
    SPARKS[skin]!.hands![i](g);
  });
/** how far the hands have turned at u (0 to 1) of the mark's life: the minutes run once round and stop at the full hour */
export const clockAt = (u: number, hour: number): [number, number] => {
  const k = 1 - (1 - Math.min(1, u * 1.5)) ** 3;
  return [((hour - 1 + k) / 12) * TAU, k * TAU];
};
