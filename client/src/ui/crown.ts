// The leaf crown behind "Von oben" in Hoppelstumpf: clumps of foliage round the button,
// round the button, which sits at 10..142 x 10..46. Domed on top like a real tree.

export interface Leaf {
  x: number;
  y: number;
  rx: number;
  ry: number;
  turn: number;
  fill: string;
}

const rnd = (i: number) => {
  const v = Math.sin(i * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

/** spots on the button's edge, each with the direction that points away from it */
function edge(): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < 9; i++) out.push([17 + i * 14.75, 12, 0, -1]);
  out.push([138, 20, 1, -0.3], [141, 31, 1, 0.2]);
  for (let i = 8; i >= 0; i--) out.push([17 + i * 14.75, 44, 0, 1]);
  out.push([11, 36, -1, 0.3], [14, 22, -1, -0.3]);
  return out;
}

export function crown(): Leaf[] {
  const spots = edge();
  const disc = (x: number, y: number, r: number, fill: string): Leaf => ({ x, y, rx: r, ry: r, turn: 0, fill });
  // the shadowy depth of the crown, then lighter clumps on top of it
  // the big domed bunches of the treetop, uneven like real foliage
  const tops: [number, number, number][] = [[24, 13, 11], [45, 7, 13], [70, 4, 15], [97, 6, 14], [119, 9, 12], [136, 18, 9], [13, 23, 10]];
  const dome = tops.flatMap(([x, y, r]) => [disc(x + 1, y + 1, r + 2, '#1f4416'), disc(x, y, r, '#3b7022'), disc(x - 2.5, y - 2.5, r * 0.66, '#4c8429'), disc(x - 4, y - 4.5, r * 0.3, '#6aa537')]);
  const back = spots.map(([x, y, dx, dy], i) => disc(x + dx * 1.5, y + dy * 1.5, 7.5 + rnd(i) * 3, '#1f4416'));
  const body = [0, 1, 2, 3, 4, 5].map((i) => disc(26 + i * 20, 28, 17, '#33651f'));
  const clumps = spots.map(([x, y], i) => disc(x - 1.5, y - 1.5, 5.5 + rnd(i + 40) * 2.5, y < 28 ? '#4c8429' : '#3b7022'));
  // single leaves: they break up the round outline and catch the light from above
  const leaves: Leaf[] = [];
  const tones3 = ['#6aa537', '#85bd47', '#a6d35c', '#5d9932'];
  tops.forEach(([x, y, r], i) => {
    for (let k = 0; k < 11; k++) {
      const n = 900 + i * 11 + k;
      const a = -Math.PI / 2 + (rnd(n) - 0.5) * 3.6;
      const d = r * (0.45 + rnd(n + 50) * 0.65);
      leaves.push({ x: x + Math.cos(a) * d, y: Math.min(y + Math.sin(a) * d, 15), rx: 3.2 + rnd(n + 60) * 1.4, ry: 1.6 + rnd(n + 70) * 0.7, turn: (a * 180) / Math.PI + (rnd(n + 80) - 0.5) * 110, fill: tones3[Math.floor(rnd(n + 90) * 4)] });
    }
  });
  spots.forEach(([x, y, dx, dy], i) => {
    if (dy < 0 && dx === 0) return;
    const out = (Math.atan2(dy, dx) * 180) / Math.PI;
    for (let k = 0; k < 4; k++) {
      const n = i * 4 + k;
      const spread = (rnd(n + 100) - 0.5) * 16;
      const far = 2 + rnd(n + 200) * 7;
      const top = dy < 0 || (dx !== 0 && y < 28);
      const tones = top ? ['#6aa537', '#85bd47', '#a6d35c', '#4c8429'] : ['#3b7022', '#4c8429', '#5d9932', '#2c5a1b'];
      leaves.push({
        x: x + dx * far - dy * spread * 0.6,
        y: y + dy * far + dx * spread * 0.6,
        rx: 3.4 + rnd(n + 300) * 1.6,
        ry: 1.7 + rnd(n + 400) * 0.8,
        turn: out + (rnd(n + 500) - 0.5) * 100,
        fill: tones[Math.floor(rnd(n + 600) * tones.length)],
      });
    }
  });
  return [...back, ...dome, ...body, ...clumps, ...leaves];
}
