// The curtain of each game: what covers the screen on the way from the menu into a lobby and back. Everything heavy (wood,
// velvet, clouds, the cut-up picture) is painted once in `make`; a frame only lays finished pictures down.

import type { GameId } from '@tabletop/shared';

type Ctx = CanvasRenderingContext2D;
type Img = HTMLCanvasElement;
/** `u` 0..1 through the movement; `open` false: it closes (0 free, 1 covered), true: it opens (0 covered, 1 free) */
export type Draw = (c: Ctx, u: number, open: boolean) => void;
export interface Curtain {
  /** milliseconds to close and to open */
  ms: [number, number];
  /** stays closed at least this long: the lobby has a stage of its own to set up */
  hold?: number;
  /** it is made of the game's picture from the menu */
  picture?: boolean;
  make: (w: number, h: number, pic: Img | null) => Draw;
}

const { PI, sin, cos, min, max, abs, hypot, floor, round } = Math;
const clamp = (x: number) => min(1, max(0, x));
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const soft = (x: number) => x * x * (3 - 2 * x);
const out = (x: number) => 1 - (1 - x) ** 3;
/** the same random number for the same `i`, every time */
const rnd = (i: number) => {
  const x = sin(i * 127.1 + 11.7) * 43758.5453;
  return x - floor(x);
};
export const sheet = (w: number, h: number, paint: (c: Ctx) => void): Img => {
  const k = document.createElement('canvas');
  k.width = max(1, round(w));
  k.height = max(1, round(h));
  paint(k.getContext('2d')!);
  return k;
};
const dot = (c: Ctx, x: number, y: number, r: number) => {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
};
const line = (c: Ctx, p: [number, number][]) => {
  c.beginPath();
  p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
};
const steps = (g: CanvasGradient, ...s: [number, string][]) => {
  s.forEach(([at, col]) => g.addColorStop(at, col));
  return g;
};

// ---------- wood ----------
/** upright planks with grain, knots and dark joints */
function planks(c: Ctx, w: number, h: number, n: number, tones: string[], dark: string, light: string, seed = 0) {
  const pw = w / n;
  for (let i = 0; i < n; i++) {
    const x = i * pw;
    const r = (k: number) => rnd(seed + i * 53 + k);
    c.save();
    c.beginPath();
    c.rect(x, 0, pw + 1, h);
    c.clip();
    c.fillStyle = tones[i % tones.length]!;
    c.fillRect(x, 0, pw + 1, h);
    // the grain runs around a knot or two
    const knots = [0, 1].map((k) => ({ x: x + pw * (0.25 + 0.5 * r(k)), y: h * (0.1 + 0.42 * k + 0.35 * r(k + 4)), s: pw * (0.07 + 0.08 * r(k + 8)) }));
    for (let g = 0; g < 22; g++) {
      const gx = x + ((g + 0.5) / 22) * pw;
      c.strokeStyle = g % 3 ? dark : light;
      c.globalAlpha = 0.1 + 0.16 * r(g + 20);
      c.lineWidth = 0.7 + 1.6 * r(g + 50);
      c.beginPath();
      for (let y = -10; y <= h + 12; y += h / 60) {
        let d = 0;
        for (const k of knots) {
          const e = Math.exp(-(((y - k.y) / (k.s * 3.2)) ** 2));
          d += Math.sign(gx - k.x || 1) * e * k.s * 1.5 * Math.exp(-abs(gx - k.x) / (pw * 0.35));
        }
        c.lineTo(gx + d + sin(y * 0.006 + g + i) * pw * 0.02, y);
      }
      c.stroke();
    }
    for (const k of knots) {
      for (let q = 3; q >= 0; q--) {
        c.globalAlpha = q ? 0.22 : 0.75;
        c.fillStyle = dark;
        c.beginPath();
        c.ellipse(k.x, k.y, k.s * (0.42 + q * 0.2), k.s * (0.75 + q * 0.42), 0, 0, 7);
        c.fill();
      }
    }
    // round over the edges
    c.globalAlpha = 1;
    c.fillStyle = steps(c.createLinearGradient(x, 0, x + pw, 0), [0, '#000000b0'], [0.035, '#00000055'], [0.07, '#ffffff1c'], [0.14, '#ffffff00'], [0.86, '#00000000'], [0.965, '#00000050'], [1, '#000000c0']);
    c.fillRect(x, 0, pw + 1, h);
    c.restore();
  }
}
/** a flat piece of forged iron along the path that `shape` draws */
function iron(c: Ctx, shape: () => void, y: number, h: number, tone = ['#7f8a94', '#474f57', '#23282d']) {
  c.save();
  c.shadowColor = '#000c';
  c.shadowBlur = min(14, h * 0.22);
  c.shadowOffsetY = min(6, h * 0.1);
  shape();
  c.fillStyle = steps(c.createLinearGradient(0, y - h / 2, 0, y + h / 2), [0, tone[0]!], [0.16, tone[1]!], [0.8, tone[1]!], [1, tone[2]!]);
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = '#0c0e10';
  c.lineWidth = min(3, max(1, h * 0.03));
  c.stroke();
  c.restore();
}
function nail(c: Ctx, x: number, y: number, r: number, col = ['#c3ccd3', '#5d666e', '#15181b']) {
  c.fillStyle = '#0009';
  dot(c, x + r * 0.18, y + r * 0.35, r * 1.12);
  c.fillStyle = steps(c.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r), [0, col[0]!], [0.45, col[1]!], [1, col[2]!]);
  dot(c, x, y, r);
}
/**
 * A door leaf that turns on its hinge, away from whoever looks: cut into upright strips, each as large as its distance makes it.
 * `hinge` its x, `dir` 1: it reaches to the right; `a` how far it stands open (radians).
 */
function swing(c: Ctx, leaf: Img, hinge: number, dir: 1 | -1, w: number, top: number, h: number, mid: number, a: number, f: number) {
  if (a > 1.53) return;
  const n = a < 0.004 ? 1 : 46;
  const horizon = top + h * 0.52;
  const at = (s: number) => {
    const z = f / (f + s * w * sin(a));
    return [mid + (hinge + dir * s * w * cos(a) - mid) * z, z] as const;
  };
  for (let i = 0; i < n; i++) {
    const s0 = i / n;
    const [x0, z0] = at(s0);
    const [x1, z1] = at((i + 1) / n);
    const z = (z0 + z1) / 2;
    const left = min(x0, x1);
    const sx = dir > 0 ? s0 : 1 - (i + 1) / n;
    c.drawImage(leaf, sx * leaf.width, 0, leaf.width / n, leaf.height, left, horizon + (top - horizon) * z, abs(x1 - x0) + 0.7, h * z);
  }
  if (a < 0.004) return;
  // the further it turns, the less light it gets
  const [xa, za] = at(0);
  const [xb, zb] = at(1);
  line(c, [[xa, horizon + (top - horizon) * za - 1], [xb, horizon + (top - horizon) * zb - 1], [xb, horizon + (top + h - horizon) * zb + 1], [xa, horizon + (top + h - horizon) * za + 1]]);
  c.fillStyle = `rgba(6,4,8,${0.62 * sin(a)})`;
  c.fill();
  // its edge catches the light
  c.fillStyle = `rgba(255,214,150,${0.35 * sin(a)})`;
  c.fillRect(xb - (dir > 0 ? 3 : 0), horizon + (top - horizon) * zb, 3, h * zb);
}

// ---------- Zinnenwacht: the castle gate ----------
const gate: Curtain = {
  ms: [560, 820],
  make(W, H) {
    const S = max(W, H * 1.5);
    const side = W * 0.085;
    const lw = W / 2 - side + 2;
    const top = -H * 0.02;
    const lh = H * 1.06;
    /** the opening: straight walls, a round arch */
    const spring = H * 0.36;
    const crown = H * 0.055;
    const arch = (c: Ctx, grow: number) => {
      c.moveTo(side - grow, H * 1.2);
      c.lineTo(side - grow, spring);
      c.bezierCurveTo(side - grow, spring - (spring - crown) * 0.9 - grow * 0.6, W * 0.28, crown - grow, W / 2, crown - grow);
      c.bezierCurveTo(W * 0.72, crown - grow, W - side + grow, spring - (spring - crown) * 0.9 - grow * 0.6, W - side + grow, spring);
      c.lineTo(W - side + grow, H * 1.2);
    };
    const leaf = (right: boolean) =>
      sheet(lw, lh, (c) => {
        if (right) {
          c.translate(lw, 0);
          c.scale(-1, 1);
        }
        planks(c, lw, lh, 6, ['#6b4226', '#5b3720', '#734a2b', '#613a21'], '#1f0f06', '#b98450', right ? 700 : 0);
        c.fillStyle = steps(c.createLinearGradient(0, 0, 0, lh), [0, '#00000080'], [0.3, '#00000018'], [0.7, '#00000010'], [1, '#00000078']);
        c.fillRect(0, 0, lw, lh);
        // three strap hinges that end in a lily
        for (const at of [0.3, 0.56, 0.84]) {
          const y = lh * at;
          const b = S * 0.034;
          const e = lw * 0.8;
          iron(c, () => {
            c.beginPath();
            c.moveTo(-4, y - b);
            c.lineTo(e * 0.55, y - b * 0.72);
            c.lineTo(e * 0.82, y - b * 0.42);
            c.bezierCurveTo(e * 0.84, y - b * 2.3, e * 0.95, y - b * 2.1, e * 0.93, y - b * 0.9);
            c.quadraticCurveTo(e * 1.0, y - b * 0.7, e * 1.11, y);
            c.quadraticCurveTo(e * 1.0, y + b * 0.7, e * 0.93, y + b * 0.9);
            c.bezierCurveTo(e * 0.95, y + b * 2.1, e * 0.84, y + b * 2.3, e * 0.82, y + b * 0.42);
            c.lineTo(e * 0.55, y + b * 0.72);
            c.lineTo(-4, y + b);
            c.closePath();
          }, y, b * 2);
          for (let i = 0; i < 6; i++) nail(c, lw * (0.05 + i * 0.118), y, b * 0.34);
          nail(c, e * 0.965, y, b * 0.3);
        }
        // the iron rim where the leaves meet
        const r = S * 0.017;
        iron(c, () => {
          c.beginPath();
          c.rect(lw - r, -4, r + 4, lh + 8);
        }, lh / 2, lh);
        for (let i = 0; i < 16; i++) nail(c, lw - r * 0.52, ((i + 0.5) / 16) * lh, r * 0.2);
        // rows of nails between the hinges
        for (const at of [0.43, 0.7]) for (let i = 0; i < 6; i++) for (const d of [-0.012, 0.012]) nail(c, ((i + 0.5) / 6) * lw - (i === 5 ? r * 0.6 : 0), lh * (at + d), S * 0.0042);
        // a heavy ring in a lion-gold plate
        const x = lw - S * 0.075;
        const y = lh * 0.565;
        const g = S * 0.036;
        c.save();
        c.shadowColor = '#000b';
        c.shadowBlur = g * 0.5;
        c.shadowOffsetY = g * 0.2;
        c.fillStyle = steps(c.createRadialGradient(x - g * 0.3, y - g * 0.4, 0, x, y, g), [0, '#ffe09a'], [0.5, '#c88a34'], [1, '#6a3c10']);
        c.beginPath();
        for (let i = 0; i <= 48; i++) {
          const q = (i / 48) * 2 * PI;
          const d = g * (0.92 + 0.08 * cos(q * 8));
          c.lineTo(x + d * cos(q), y + d * sin(q));
        }
        c.fill();
        c.lineWidth = g * 0.26;
        c.strokeStyle = steps(c.createLinearGradient(x - g, y, x + g, y + g * 2), [0, '#f2c56c'], [0.5, '#a96b22'], [1, '#5b330d']);
        c.beginPath();
        c.arc(x, y + g * 1.05, g * 1.02, 0, 7);
        c.stroke();
        c.restore();
        c.strokeStyle = '#ffeab855';
        c.lineWidth = g * 0.06;
        c.beginPath();
        c.arc(x, y + g * 1.05, g * 1.08, 2.4, 4.2);
        c.stroke();
        nail(c, x, y, g * 0.34, ['#fff0bd', '#d59a41', '#5b330d']);
      });
    const L = leaf(false);
    const R = leaf(true);
    // the wall around it, a good deal larger than the screen so it can be walked through
    const wall = sheet(W, H, (c) => {
      c.fillStyle = '#3e4349';
      c.fillRect(0, 0, W, H);
      const bh = H / 11;
      for (let j = 0; j < 11; j++) {
        let x = -rnd(j) * bh * 1.6;
        for (let i = 0; x < W; i++) {
          const bw = bh * (1.5 + 0.9 * rnd(j * 31 + i));
          const v = 66 + floor(26 * rnd(j * 17 + i * 5));
          c.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
          c.beginPath();
          c.roundRect(x + 2, j * bh + 2, bw - 4, bh - 4, bh * 0.1);
          c.fill();
          c.fillStyle = '#ffffff14';
          c.fillRect(x + 5, j * bh + 4, bw - 12, bh * 0.07);
          c.fillStyle = '#00000038';
          c.fillRect(x + 4, (j + 1) * bh - bh * 0.13, bw - 8, bh * 0.08);
          for (let k = 0; k < 7; k++) {
            c.fillStyle = k % 2 ? '#0000001f' : '#ffffff12';
            dot(c, x + bw * rnd(i * 9 + k + j), j * bh + bh * (0.15 + 0.7 * rnd(i * 5 + k * 3 + j)), 1 + 2.4 * rnd(k + i));
          }
          x += bw;
        }
      }
      // wedge stones around the arch
      const curve: [number, number, number][] = [];
      const bz = (a: number, b: number, d: number, e: number, t: number) => a * (1 - t) ** 3 + 3 * b * (1 - t) ** 2 * t + 3 * d * (1 - t) * t * t + e * t ** 3;
      for (let y = H * 1.05; y > spring; y -= H * 0.085) curve.push([side, y, PI]);
      for (let i = 0; i <= 11; i++) {
        const t = i / 11;
        const p = (q: number): [number, number] => [bz(side, side, W * 0.28, W / 2, q), bz(spring, spring - (spring - crown) * 0.9, crown, crown, q)];
        const [x, y] = p(t);
        const [x2, y2] = p(min(1, t + 0.01));
        const [x3, y3] = p(max(0, t - 0.01));
        curve.push([x, y, Math.atan2(y2 - y3, x2 - x3) - PI / 2]);
      }
      const deep = S * 0.045;
      for (const m of [false, true]) {
        c.save();
        if (m) {
          c.translate(W, 0);
          c.scale(-1, 1);
        }
        for (let i = 0; i < curve.length - 1; i++) {
          const [x, y, a] = curve[i]!;
          const [x2, y2, b] = curve[i + 1]!;
          const v = 112 + floor(24 * rnd(i * 3 + (m ? 50 : 0)));
          c.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
          line(c, [[x, y], [x + deep * cos(a), y + deep * sin(a)], [x2 + deep * cos(b), y2 + deep * sin(b)], [x2, y2]]);
          c.closePath();
          c.fill();
          c.strokeStyle = '#1b1d20';
          c.lineWidth = 3;
          c.stroke();
        }
        c.restore();
      }
      // the keystone carries the castle
      const kx = W / 2;
      const kw = S * 0.034;
      c.fillStyle = steps(c.createLinearGradient(0, 0, 0, crown + kw * 0.5), [0, '#b3ada0'], [1, '#7f7a70']);
      line(c, [[kx - kw * 1.15, -2], [kx + kw * 1.15, -2], [kx + kw * 0.8, crown + kw * 0.45], [kx - kw * 0.8, crown + kw * 0.45]]);
      c.closePath();
      c.fill();
      c.strokeStyle = '#1b1d20';
      c.stroke();
      c.fillStyle = steps(c.createLinearGradient(0, 0, 0, H), [0, '#00000070'], [0.4, '#00000020'], [1, '#00000060']);
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000';
      c.beginPath();
      arch(c, 0);
      c.fill();
    });
    const shade = sheet(W, H, (c) => {
      c.beginPath();
      arch(c, 0);
      c.clip();
      for (let i = 0; i < 24; i++) {
        c.strokeStyle = '#0000000b';
        c.lineWidth = S * 0.004 * (i + 1);
        c.beginPath();
        arch(c, 0);
        c.stroke();
      }
    });
    const beam = sheet(256, 4, (c) => {
      c.fillStyle = steps(c.createLinearGradient(0, 0, 256, 0), [0, '#ffcf7a00'], [0.4, '#ffd28a40'], [0.5, '#fff1c8'], [0.6, '#ffd28a40'], [1, '#ffcf7a00']);
      c.fillRect(0, 0, 256, 4);
    });
    const FAR = 2.5;
    return (c, u, open) => {
      // closing: a step back, and the leaves fall shut; opening: they give way and one walks through
      const a = open ? 1.5 * soft(part(u, 0.08, 0.86)) : u < 0.8 ? 1.5 * (1 - (u / 0.8) ** 2.1) : 0.028 * sin(PI * part(u, 0.8, 1));
      const z = open ? 1 + (FAR - 1) * part(u, 0.26, 1) ** 2.1 : 1 + (FAR - 1) * (1 - out(part(u, 0, 0.8)));
      const jolt = open ? 0 : u > 0.8 ? sin((u - 0.8) * 95) * (1 - part(u, 0.8, 1)) * H * 0.007 : 0;
      c.save();
      c.translate(W / 2, H * 0.56 + jolt);
      c.scale(z, z);
      c.translate(-W / 2, -H * 0.56);
      swing(c, L, side - 1, 1, lw, top, lh, W / 2, a, W * 1.15);
      swing(c, R, W - side + 1, -1, lw, top, lh, W / 2, a, W * 1.15);
      if (open && u > 0.02 && u < 0.62) {
        const g = part(u, 0.02, 0.14) * (1 - part(u, 0.24, 0.62));
        const wide = W * (0.05 + 0.9 * soft(part(u, 0.05, 0.6)));
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = g * 0.8;
        c.drawImage(beam, W / 2 - wide / 2, 0, wide, H);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
      }
      c.drawImage(shade, 0, 0);
      c.drawImage(wall, 0, 0);
      c.restore();
      const d = open ? 0 : part(u, 0.8, 1);
      if (d > 0 && d < 1)
        for (let i = 0; i < 26; i++) {
          c.globalAlpha = 0.24 * (1 - d) * min(1, d * 6);
          c.fillStyle = '#cdbb9d';
          dot(c, W * (0.5 + (rnd(i) - 0.5) * (0.5 + 0.4 * d)), H * (1 - 0.1 * d * rnd(i + 9)), H * (0.012 + 0.05 * d * rnd(i + 5)));
        }
      c.globalAlpha = 1;
    };
  },
};

// ---------- Donnerbalken: the door with the heart ----------
const privy: Curtain = {
  ms: [520, 660],
  make(W, H) {
    const door = sheet(W, H, (c) => {
      planks(c, W, H, 8, ['#7a4a26', '#6a3e1e', '#83522c', '#71431f'], '#26120a', '#c98f52', 90);
      // two ledges and the brace between them
      const beam = (p: [number, number][]) => {
        c.save();
        c.shadowColor = '#000b';
        c.shadowBlur = H * 0.02;
        c.shadowOffsetY = H * 0.01;
        line(c, p);
        c.closePath();
        c.fillStyle = '#8f5a2f';
        c.fill();
        c.clip();
        c.shadowColor = 'transparent';
        for (let i = 0; i < 40; i++) {
          c.strokeStyle = i % 3 ? '#3a1c0b' : '#d9a163';
          c.globalAlpha = 0.18;
          c.lineWidth = 1.4;
          const y = H * (i / 40);
          c.beginPath();
          c.moveTo(0, y + 4);
          c.bezierCurveTo(W * 0.3, y - 5, W * 0.6, y + 9, W, y);
          c.stroke();
        }
        c.restore();
        c.strokeStyle = '#2a1408';
        c.lineWidth = 3;
        line(c, p);
        c.closePath();
        c.stroke();
      };
      const b = H * 0.115;
      beam([[W * 0.05, H * 0.2 + b], [W * 0.14, H * 0.2 + b], [W * 0.95, H * 0.76], [W * 0.86, H * 0.76]]);
      for (const y of [0.09, 0.76]) {
        beam([[W * 0.035, H * y], [W * 0.965, H * y], [W * 0.965, H * y + b], [W * 0.035, H * y + b]]);
        for (let i = 0; i < 8; i++) for (const d of [0.3, 0.7]) nail(c, ((i + 0.5) / 8) * W + (d - 0.5) * W * 0.02, H * y + b * d, H * 0.007, ['#f0d9a0', '#a77a35', '#3a230c']);
      }
      // the heart: the tavern shines through
      const x = W / 2;
      const y = H * 0.42;
      const s = H * 0.15;
      const heart = () => {
        c.beginPath();
        c.moveTo(x, y + s);
        c.bezierCurveTo(x - s * 1.5, y, x - s * 0.95, y - s * 1.05, x, y - s * 0.32);
        c.bezierCurveTo(x + s * 0.95, y - s * 1.05, x + s * 1.5, y, x, y + s);
      };
      heart();
      c.fillStyle = '#1b0c05';
      c.lineWidth = H * 0.026;
      c.strokeStyle = '#3a1d0c';
      c.stroke();
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = steps(c.createRadialGradient(x, y + s * 0.2, 0, x, y, s * 1.2), [0, '#fff0b8'], [0.5, '#ffc258'], [1, '#d9761f']);
      heart();
      c.fill();
      c.lineWidth = H * 0.02;
      c.strokeStyle = '#00000060';
      c.translate(0, H * 0.006);
      heart();
      c.stroke();
      c.restore();
      // a brass bolt
      iron(c, () => {
        c.beginPath();
        c.roundRect(W * 0.87, H * 0.5, W * 0.1, H * 0.06, 6);
      }, H * 0.53, H * 0.06, ['#ffdf93', '#b9812f', '#5d360f']);
      for (const q of [0.885, 0.955]) nail(c, W * q, H * 0.53, H * 0.008, ['#fff0bd', '#8a5a1e', '#3a230c']);
      c.fillStyle = steps(c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.65), [0, '#0000'], [1, '#0009']);
      c.fillRect(0, 0, W, H);
    });
    return (c, u, open) => {
      const a = open ? 1.55 * soft(part(u, 0.05, 1)) : u < 0.78 ? 1.55 * (1 - (u / 0.78) ** 1.9) : 0.045 * sin(PI * part(u, 0.78, 1)) * (1 - part(u, 0.78, 1));
      swing(c, door, 0, 1, W, 0, H, W / 2, a, W * 1.25);
    };
  },
};

// ---------- a crowd of soft shapes that closes in from both sides ----------
function crowd(W: number, H: number, sprites: Img[], n: number, size: number, drift: number, ground: string, extra?: Draw): Draw {
  const items = Array.from({ length: n }, (_, i) => {
    const layer = floor((i / n) * sprites.length);
    return { s: sprites[layer]!, side: i % 2 ? 1 : -1, x: W * 0.52 * rnd(i + 30), far: W * (0.8 + 0.35 * rnd(i + 60)), y: H * (-0.05 + 1.12 * ((((i * 0.618) % 1) + 0.06 * (rnd(i + 90) - 0.5)))), r: size * (0.8 + 0.5 * rnd(i)), turn: (rnd(i + 7) - 0.5) * 0.5 };
  });
  return (c, u, open) => {
    const k = open ? 1 - soft(u) : out(u);
    // behind them all, so that nothing shines through in the end
    c.globalAlpha = part(k, 0.72, 0.97);
    c.fillStyle = ground;
    if (c.globalAlpha > 0) c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;
    const t = (open ? u : u - 1) * drift * H;
    for (const o of items) {
      const x = W / 2 + o.side * (o.x + (1 - k) * o.far);
      if (x < -o.r * 1.4 || x > W + o.r * 1.4) continue;
      const w = o.r * 2.6;
      const h = (w * o.s.height) / o.s.width;
      c.drawImage(o.s, x - w / 2, o.y + t - h / 2, w, h);
    }
    extra?.(c, u, open);
  };
}

const clouds: Curtain = {
  ms: [560, 720],
  make(W, H) {
    const puff = (lo: string, hi: string, rim: string) =>
      sheet(420, 280, (c) => {
        const p: [number, number, number][] = [[210, 150, 110], [105, 180, 72], [318, 176, 78], [150, 105, 72], [265, 100, 70], [60, 205, 45], [365, 205, 45]];
        c.fillStyle = rim;
        p.forEach(([x, y, r]) => dot(c, x, y - 3, r));
        c.fillStyle = steps(c.createLinearGradient(0, 30, 0, 260), [0, hi], [1, lo]);
        p.forEach(([x, y, r]) => dot(c, x, y + 3, r - 2));
      });
    const balloon = sheet(200, 300, (c) => {
      c.translate(100, 105);
      c.scale(1.25, 1.25);
      c.strokeStyle = '#2a150a';
      c.lineWidth = 3.5;
      c.lineJoin = 'round';
      const hull = () => {
        c.beginPath();
        c.moveTo(0, -74);
        c.bezierCurveTo(-46, -74, -62, -40, -62, -14);
        c.bezierCurveTo(-62, 20, -30, 40, -18, 62);
        c.lineTo(18, 62);
        c.bezierCurveTo(30, 40, 62, 20, 62, -14);
        c.bezierCurveTo(62, -40, 46, -74, 0, -74);
      };
      hull();
      c.fillStyle = steps(c.createLinearGradient(-60, 0, 60, 0), [0, '#c5382a'], [0.4, '#ff7a5c'], [1, '#9e271d']);
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = '#ffe3a6';
      for (const [a, b] of [[-46, -28], [-10, 10], [28, 46]] as const) {
        c.beginPath();
        c.moveTo(0, -78);
        c.quadraticCurveTo(a * 1.35, -16, a * 0.36, 64);
        c.lineTo(b * 0.36, 64);
        c.quadraticCurveTo(b * 1.35, -16, 0, -78);
        c.fill();
      }
      c.restore();
      hull();
      c.stroke();
      line(c, [[-17, 63], [-13, 90]]);
      c.stroke();
      line(c, [[17, 63], [13, 90]]);
      c.stroke();
      c.fillStyle = '#b5772f';
      c.beginPath();
      c.roundRect(-17, 89, 34, 24, 5);
      c.fill();
      c.stroke();
    });
    const tones = [puff('#2f2a6b', '#46408a', '#5a54a0'), puff('#4d4896', '#6a64b4', '#837dcb'), puff('#7a74c0', '#9d96da', '#b9b3ec'), puff('#a59ddd', '#d3ccf4', '#efeaff')];
    return crowd(W, H, tones, 54, max(W, H) * 0.135, 0.3, '#6a64b4', (c, u, open) => {
      // the balloon carries on where it was
      const t = open ? 0.5 + u / 2 : u / 2;
      const h = H * 0.42;
      c.save();
      c.translate(W * (0.2 + 0.6 * soft(t)), H * (1.35 - 1.75 * t));
      c.rotate(0.1 * sin(t * 11));
      c.drawImage(balloon, -h / 3, -h / 2, (h * 2) / 3, h);
      c.restore();
    });
  },
};

const thicket: Curtain = {
  ms: [540, 700],
  make(W, H) {
    const bush = (cols: string[], seed: number) =>
      sheet(420, 330, (c) => {
        for (let i = 0; i < 150; i++) {
          const a = rnd(seed + i) * 2 * PI;
          const d = Math.sqrt(rnd(seed + i + 200)) * 0.86;
          const x = 210 + 165 * d * cos(a);
          const y = 165 + 120 * d * sin(a);
          const r = 26 + 20 * rnd(seed + i + 400);
          c.save();
          c.translate(x, y);
          c.rotate(a + (rnd(seed + i + 600) - 0.5) * 1.6);
          c.fillStyle = cols[floor(rnd(seed + i + 800) * cols.length)]!;
          c.beginPath();
          c.moveTo(-r, 0);
          c.quadraticCurveTo(-r * 0.1, -r * 0.75, r, 0);
          c.quadraticCurveTo(-r * 0.1, r * 0.75, -r, 0);
          c.fill();
          c.strokeStyle = '#ffffff22';
          c.lineWidth = 1.5;
          line(c, [[-r * 0.8, 0], [r * 0.8, 0]]);
          c.stroke();
          c.restore();
        }
      });
    const leaf = (col: string, vein: string) =>
      sheet(80, 80, (c) => {
        c.translate(40, 40);
        c.fillStyle = col;
        c.beginPath();
        for (let i = 0; i <= 60; i++) {
          const y = -34 + i * 1.13;
          const w = (0.35 + 0.65 * abs(sin(i * 0.26))) * 20 * sin((PI * (i + 3)) / 66) ** 0.6;
          c.lineTo(w, y);
        }
        for (let i = 60; i >= 0; i--) c.lineTo(-(0.35 + 0.65 * abs(sin(i * 0.26))) * 20 * sin((PI * (i + 3)) / 66) ** 0.6, -34 + i * 1.13);
        c.fill();
        c.strokeStyle = vein;
        c.lineWidth = 2.5;
        line(c, [[0, -28], [0, 39]]);
        c.stroke();
      });
    const leaves = [leaf('#e8932f', '#8d4a10'), leaf('#d9602b', '#7c2a0c'), leaf('#f2c14e', '#94681a')];
    return crowd(W, H, [bush(['#0b2a20', '#0f3528', '#0a241c'], 1), bush(['#12402f', '#184e39', '#0f3729'], 2), bush(['#1e6044', '#277450', '#17513a'], 3), bush(['#2f8a57', '#3f9f62', '#267549', '#c98a35'], 4)], 60, max(W, H) * 0.13, 0.08, '#0f3528', (c, u, open) => {
      const t = open ? 0.5 + u / 2 : u / 2;
      for (let i = 0; i < 26; i++) {
        const q = (t * 1.1 + rnd(i)) % 1;
        const s = H * (0.035 + 0.035 * rnd(i + 3));
        c.save();
        c.globalAlpha = min(1, 5 * t, 5 * (1 - t));
        c.translate(W * rnd(i + 40) + sin(q * 9 + i) * W * 0.03, H * (q * 1.2 - 0.1));
        c.rotate(q * 7 + i);
        c.scale(1, 0.35 + 0.65 * abs(cos(q * 8 + i)));
        c.drawImage(leaves[i % 3]!, -s, -s, s * 2, s * 2);
        c.restore();
      }
    });
  },
};

// ---------- Flutwacht: a wave rolls over the table ----------
const wave: Curtain = {
  ms: [520, 620],
  make: (W, H) => {
    const body = ['#0c566a', '#0f6a7a', '#168a90', '#2bb0ab', '#7ae0d3'];
    return (c, u, open) => {
      const e = open ? soft(u) : 1 - (1 - u) ** 1.9;
      const t = (open ? 1 : 0) + u;
      const reach = W * 0.24;
      const x0 = -reach + (W + 2 * reach) * e;
      const edge = (y: number, o: number, k: number) => x0 + o + H * 0.05 * sin((y / H) * 9 + t * 4 + k) + H * 0.02 * sin((y / H) * 26 - t * 6 + k * 2) - (y - H / 2) * 0.24;
      const path = (o: number, k: number) => {
        c.beginPath();
        for (let i = -1; i <= 40; i++) c.lineTo(edge((i / 39) * H, o, k), (i / 39) * H);
      };
      // closing, the water lies behind its front; opening, it runs out after its tail
      const wall = open ? W * 3 : -W * 3;
      for (let i = 0; i < 5; i++) {
        const o = (open ? 1 : -1) * W * 0.055 * i;
        const n = open ? 4 - i : i;
        path(o, n * 0.8);
        c.lineTo(wall, H + 20);
        c.lineTo(wall, -20);
        c.closePath();
        c.fillStyle = body[4 - i]!;
        c.fill();
        path(o, n * 0.8);
        c.strokeStyle = i ? '#ffffff30' : '#f4fffc';
        c.lineWidth = i ? H * 0.004 : H * 0.024;
        c.lineCap = 'round';
        c.stroke();
      }
      // spray and foam bubbles
      for (let i = 0; i < 60; i++) {
        const q = (u * 2.2 + rnd(i + 7)) % 1;
        const y = rnd(i) * H;
        const s = open ? -1 : 1;
        c.globalAlpha = 1 - q;
        c.fillStyle = i % 3 ? '#f1fffc' : '#8fe9dd';
        dot(c, edge(y, 0, 0) + s * q * H * (0.05 + 0.14 * rnd(i + 20)), y - q * H * 0.09 + q * q * H * 0.15, H * (0.003 + 0.008 * rnd(i + 3)) * (1 - q * 0.5));
      }
      c.globalAlpha = 1;
    };
  },
};

// ---------- Stadtgold: the curtain of the theatre ----------
const theatre: Curtain = {
  ms: [600, 760],
  hold: 560,
  make(W, H) {
    const hw = W * 0.54;
    const cloth = (seed: number) =>
      sheet(hw, H * 1.04, (c) => {
        const n = 11;
        const h = H * 1.04;
        for (let i = 0; i < n; i++) {
          const x = (i / n) * hw;
          const w = hw / n + 1;
          const v = rnd(seed + i) * 0.1;
          c.fillStyle = steps(c.createLinearGradient(x, 0, x + w, 0), [0, '#070d1f'], [0.22 + v, '#17264e'], [0.48 + v, '#2c4380'], [0.6 + v, '#3c569b'], [0.74, '#1c2d5a'], [1, '#070d1f']);
          c.fillRect(x, 0, w, h);
        }
        c.fillStyle = steps(c.createLinearGradient(0, 0, 0, h), [0, '#000000a0'], [0.2, '#00000000'], [0.75, '#00000000'], [1, '#00000070']);
        c.fillRect(0, 0, hw, h);
        // a gold border and its fringe
        const y = h - H * 0.115;
        c.fillStyle = steps(c.createLinearGradient(0, y, 0, y + H * 0.03), [0, '#ffe9a8'], [0.5, '#d9a233'], [1, '#8a5a12']);
        c.fillRect(0, y, hw, H * 0.03);
        for (let i = 0; i < 90; i++) {
          const x = (i / 90) * hw;
          c.fillStyle = steps(c.createLinearGradient(0, y + H * 0.03, 0, h), [0, '#b97f22'], [0.5, i % 2 ? '#f0c65a' : '#d9a233'], [1, '#8a5a12']);
          c.fillRect(x, y + H * 0.032, hw / 90 - 1.4, H * (0.05 + 0.006 * sin(i * 1.9)));
        }
        for (let i = 0; i < n; i++) {
          c.fillStyle = steps(c.createLinearGradient((i / n) * hw, 0, ((i + 1) / n) * hw, 0), [0, '#000a'], [0.4, '#0000'], [0.7, '#0000'], [1, '#000a']);
          c.fillRect((i / n) * hw, y, hw / n + 1, h - y);
        }
      });
    const L = cloth(3);
    const R = cloth(40);
    return (c, u, open) => {
      const k = open ? 1 - (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2) : out(u);
      // the cloth is gathered at the side: the folds get narrow, and the hem trails behind
      const rows = 26;
      const lag = (open ? 1 : -1) * W * 0.05 * sin(PI * u);
      for (const [img, s] of [[L, -1], [R, 1]] as const)
        for (let j = 0; j < rows; j++) {
          const v = j / rows;
          const w = max(0, hw * k + lag * v * v + W * 0.004 * sin(v * 7 + u * 9) * (1 - abs(2 * k - 1)));
          if (w < 2) continue;
          c.drawImage(img, 0, v * img.height, img.width, img.height / rows, s < 0 ? 0 : W - w, v * H * 1.02, w, (H * 1.02) / rows + 0.8);
        }
    };
  },
};

// ---------- Farbblitz: four big cards, and lightning ----------
const colours: Curtain = {
  ms: [500, 560],
  make(W, H) {
    const cw = W / 4 + H * 0.02;
    const ch = H * 1.24;
    const bolt = (c: Ctx, x: number, y: number, s: number) => {
      line(c, [[x + s * 0.18, y - s], [x - s * 0.52, y + s * 0.14], [x - s * 0.04, y + s * 0.14], [x - s * 0.2, y + s], [x + s * 0.54, y - s * 0.2], [x + s * 0.06, y - s * 0.2]]);
      c.closePath();
    };
    const cards = ([['#ef4a3f', '#a81f1c'], ['#ffc82e', '#d48a08'], ['#35b45f', '#12733a'], ['#2f86ea', '#134a9c']] as const).map(([a, b]) =>
      sheet(cw, ch, (c) => {
        c.fillStyle = '#fffaf0';
        c.beginPath();
        c.roundRect(0, 0, cw, ch, H * 0.035);
        c.fill();
        c.beginPath();
        c.roundRect(H * 0.02, H * 0.02, cw - H * 0.04, ch - H * 0.04, H * 0.024);
        c.fillStyle = steps(c.createRadialGradient(cw * 0.35, ch * 0.3, 0, cw / 2, ch / 2, ch * 0.62), [0, a], [1, b]);
        c.fill();
        c.clip();
        c.strokeStyle = '#ffffff16';
        c.lineWidth = H * 0.03;
        for (let i = -6; i < 16; i++) {
          line(c, [[i * H * 0.09, 0], [i * H * 0.09 + ch * 0.4, ch]]);
          c.stroke();
        }
        c.save();
        c.shadowColor = '#0008';
        c.shadowBlur = H * 0.03;
        c.shadowOffsetY = H * 0.012;
        c.fillStyle = '#fffaf0';
        bolt(c, cw / 2, ch / 2, H * 0.17);
        c.fill();
        c.restore();
        for (const s of [1, -1]) {
          c.save();
          c.translate(cw / 2, ch / 2);
          c.scale(s, s);
          c.fillStyle = '#fffaf0';
          bolt(c, -cw / 2 + H * 0.075, -ch / 2 + H * 0.1, H * 0.042);
          c.fill();
          c.restore();
        }
      }),
    );
    return (c, u, open) => {
      for (let i = 0; i < 4; i++) {
        const q = part(u, i * 0.1, 0.7 + i * 0.1);
        const k = open ? 1 - q ** 2.4 : out(q);
        if (k <= 0) continue;
        const s = i % 2 ? 1 : -1;
        c.save();
        c.translate(W * (i + 0.5) * 0.25, H / 2 + s * (open ? -1 : 1) * (1 - k) * H * 1.35);
        c.rotate((1 - k) * 0.32 * (open ? -s : s));
        c.drawImage(cards[i]!, -cw / 2, -ch / 2);
        c.restore();
      }
      // it flashes when the last one is there
      const f = open ? 0 : sin(PI * part(u, 0.86, 1)) * 0.5;
      if (f > 0) {
        c.fillStyle = `rgba(255,255,255,${f})`;
        c.fillRect(0, 0, W, H);
      }
    };
  },
};

// ---------- Hoppelstumpf: the stump and its rings ----------
const stump: Curtain = {
  ms: [540, 620],
  make(W, H) {
    const R = hypot(W, H) * 0.56;
    const D = 1024;
    const wobble = (a: number) => 1 + 0.012 * sin(a * 5 + 1) + 0.008 * sin(a * 9);
    const ring = (c: Ctx, r: number) => {
      c.beginPath();
      for (let i = 0; i <= 120; i++) c.lineTo(D / 2 + r * wobble((i / 60) * PI) * cos((i / 60) * PI), D / 2 + r * wobble((i / 60) * PI) * sin((i / 60) * PI));
    };
    const disc = sheet(D, D, (c) => {
      const o = D * 0.485;
      ring(c, o);
      c.fillStyle = '#5a2f16';
      c.fill();
      ring(c, o * 0.955);
      c.fillStyle = steps(c.createRadialGradient(D / 2, D / 2, 0, D / 2, D / 2, o), [0, '#c98d4c'], [0.35, '#eabb78'], [0.8, '#f3cf95'], [1, '#d49a58']);
      c.fill();
      for (let i = 1; i < 25; i++) {
        ring(c, o * 0.94 * (i / 25 + 0.012 * sin(i * 2.3)));
        c.strokeStyle = i % 4 ? '#a8692f66' : '#7f4619aa';
        c.lineWidth = 1.4 + 2.6 * rnd(i);
        c.stroke();
      }
      // cracks from the heart outwards
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + rnd(i) * 0.4;
        c.strokeStyle = '#6b38147a';
        c.lineWidth = 2.5;
        const from = o * (i % 3 ? 0.62 : 0.02);
        line(c, [0, 1, 2, 3].map((k) => {
          const d = from + (o * 0.93 - from) * (k / 3) * (0.5 + 0.5 * rnd(i + 5));
          return [D / 2 + d * cos(a + 0.03 * sin(k * 3 + i)), D / 2 + d * sin(a + 0.03 * sin(k * 3 + i))];
        }));
        c.stroke();
      }
    });
    return (c, u, open) => {
      if (!open) {
        const r = R * 1.12 * (1 - (1 - u) ** 2.4);
        c.save();
        c.translate(W / 2, H / 2);
        c.rotate((1 - u) * -0.7);
        c.drawImage(disc, -r, -r, r * 2, r * 2);
        c.restore();
        return;
      }
      const hole = R * 1.02 * soft(u) ** 1.25;
      c.save();
      c.beginPath();
      c.rect(0, 0, W, H);
      for (let i = 60; i >= 0; i--) {
        const a = (i / 30) * PI;
        c[i === 60 ? 'moveTo' : 'lineTo'](W / 2 + hole * wobble(a) * cos(a), H / 2 + hole * wobble(a) * sin(a));
      }
      c.clip();
      const r = R * 1.12 * (1 + 0.25 * u);
      c.drawImage(disc, W / 2 - r, H / 2 - r, r * 2, r * 2);
      c.restore();
      c.beginPath();
      for (let i = 0; i <= 60; i++) c.lineTo(W / 2 + hole * wobble((i / 30) * PI) * cos((i / 30) * PI), H / 2 + hole * wobble((i / 30) * PI) * sin((i / 30) * PI));
      c.lineWidth = H * 0.03 * min(1, u * 8);
      c.strokeStyle = '#5a2f16';
      c.stroke();
      c.lineWidth = H * 0.008 * min(1, u * 8);
      c.strokeStyle = '#8a4d25';
      c.stroke();
    };
  },
};

// ---------- Schnappalarm: it snaps ----------
const jaws: Curtain = {
  ms: [440, 620],
  make(W, H) {
    const n = 9;
    const tw = W / n;
    const th = H * 0.2;
    const jh = H * 0.56;
    const jaw = (shift: number) =>
      sheet(W, jh + th, (c) => {
        // drawn as the upper jaw: skin above, gum, teeth hanging down
        c.fillStyle = steps(c.createLinearGradient(0, 0, 0, jh), [0, '#0b4f7d'], [0.6, '#1583ab'], [1, '#27a9c4']);
        c.fillRect(0, 0, W, jh);
        for (let i = 0; i < 130; i++) {
          const x = ((i % 17) + (floor(i / 17) % 2) * 0.5) * (W / 16);
          const y = floor(i / 17) * jh * 0.115;
          c.strokeStyle = '#0a3f66';
          c.globalAlpha = 0.5;
          c.lineWidth = 3;
          c.beginPath();
          c.arc(x, y, W / 32, 0.1, PI - 0.1);
          c.stroke();
          c.globalAlpha = 0.16;
          c.fillStyle = '#9ff1ff';
          c.beginPath();
          c.ellipse(x, y + W * 0.012, W / 55, W / 110, 0, 0, 7);
          c.fill();
        }
        c.globalAlpha = 1;
        // the gum dips between the teeth
        c.fillStyle = '#c2476b';
        c.beginPath();
        c.moveTo(0, jh - H * 0.075);
        c.lineTo(W, jh - H * 0.075);
        c.lineTo(W, jh);
        for (let i = 2 * n; i >= -1; i--) c.lineTo((i + shift) * tw * 0.5, jh + (i % 2 ? H * 0.018 : -H * 0.012));
        c.lineTo(0, jh);
        c.fill();
        c.fillStyle = '#ffffff40';
        c.fillRect(0, jh - H * 0.07, W, H * 0.01);
        c.fillStyle = '#062f4e';
        c.fillRect(0, jh - H * 0.087, W, H * 0.014);
        for (let i = -1; i <= n; i++) {
          const x = (i + 0.5 + shift / 2) * tw;
          const w = tw * 0.47;
          const h = th * (0.86 + 0.14 * rnd(i + 5));
          c.beginPath();
          c.moveTo(x - w, jh - H * 0.03);
          c.bezierCurveTo(x - w * 0.92, jh + h * 0.45, x - w * 0.3, jh + h * 0.95, x, jh + h);
          c.bezierCurveTo(x + w * 0.3, jh + h * 0.95, x + w * 0.92, jh + h * 0.45, x + w, jh - H * 0.03);
          c.quadraticCurveTo(x, jh - H * 0.05, x - w, jh - H * 0.03);
          c.fillStyle = steps(c.createLinearGradient(x - w, 0, x + w, 0), [0, '#e6dcc0'], [0.35, '#fffdf4'], [0.7, '#fff6df'], [1, '#c9b88f']);
          c.fill();
          c.strokeStyle = '#0a2f4c';
          c.lineWidth = 3.5;
          c.stroke();
        }
      });
    const up = jaw(0);
    const low = jaw(1);
    return (c, u, open) => {
      // closed, the teeth stand between each other
      const k = open ? 1 - (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2) : u < 0.72 ? (u / 0.72) ** 2.2 : 1 - 0.035 * sin(PI * part(u, 0.72, 1));
      const gap = (1 - k) * (H * 0.62 + th);
      // the throat, so that nothing shines through between the teeth
      c.globalAlpha = part(k, 0.75, 1);
      c.fillStyle = '#3a0d22';
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
      // both jaws, the lower one mirrored
      const edge = H * 0.5 - th * 0.42;
      c.save();
      c.translate(0, H);
      c.scale(1, -1);
      c.drawImage(low, 0, edge - jh - gap);
      c.restore();
      c.drawImage(up, 0, edge - jh - gap);
    };
  },
};

// ---------- Seeschlacht: the bulkhead's iris ----------
const iris: Curtain = {
  ms: [520, 640],
  make(W, H) {
    const N = 8;
    const L = hypot(W, H);
    // one blade: its lower edge is the edge of the opening
    const blade = sheet(L, L * 0.75, (c) => {
      const h = L * 0.75;
      c.fillStyle = steps(c.createLinearGradient(0, 0, L * 0.5, h), [0, '#4b6484'], [0.35, '#2b4362'], [0.7, '#1b2f49'], [1, '#101e33']);
      c.fillRect(0, 0, L, h);
      for (let i = 0; i < 240; i++) {
        c.fillStyle = i % 2 ? '#ffffff08' : '#0000000d';
        c.fillRect(0, rnd(i) * h, L, 1 + 2 * rnd(i + 9));
      }
      c.fillStyle = '#9fc3e6';
      c.fillRect(0, 0, L, H * 0.006);
      c.fillStyle = '#0a1524';
      c.fillRect(0, H * 0.04, L, H * 0.004);
      c.fillStyle = '#ffffff22';
      c.fillRect(0, H * 0.044, L, H * 0.002);
      for (let i = 0; i < 26; i++) nail(c, (i + 0.5) * H * 0.075, H * 0.022, H * 0.0062, ['#d9ecff', '#6d8bab', '#132338']);
      for (let i = 0; i < 12; i++) nail(c, (i + 0.7) * H * 0.16, H * 0.2, H * 0.008, ['#d9ecff', '#54708f', '#132338']);
      c.strokeStyle = '#0a152466';
      c.lineWidth = H * 0.004;
      line(c, [[0, H * 0.16], [L, H * 0.16]]);
      c.stroke();
    });
    return (c, u, open) => {
      const k = open ? 1 - soft(part(u, 0.1, 1)) : 1 - (1 - u) ** 2.2;
      const r = L * 0.56 * (1 - k);
      const twist = (1 - k) * 1.5;
      const a = (2 * PI) / N;
      const t = Math.tan(a / 2);
      c.save();
      c.translate(W / 2, H / 2);
      for (let i = 0; i < N; i++) {
        c.save();
        c.rotate(i * a + twist);
        // from this corner of the opening along its edge, and back along the next one
        const x0 = r * t;
        const dx = cos(a);
        const dy = sin(a);
        line(c, [[-x0 - 0.6, r - 0.6], [L * 1.2, r - 0.6], [L * 1.2, r + L * 0.6], [dx * L * 1.2 - x0, r + dy * L * 1.2]]);
        c.closePath();
        c.save();
        c.clip();
        c.drawImage(blade, -x0, r - 1);
        c.restore();
        c.strokeStyle = '#060d18';
        c.lineWidth = 3;
        line(c, [[-x0, r], [dx * L * 1.2 - x0, r + dy * L * 1.2]]);
        c.stroke();
        c.restore();
      }
      c.restore();
    };
  },
};

// ---------- made of the menu's picture ----------
const plain = (w: number, h: number, col: string) =>
  sheet(w, h, (c) => {
    c.fillStyle = col;
    c.fillRect(0, 0, w, h);
  });

/** Krone: it breaks to pieces like the crown */
const shatter: Curtain = {
  ms: [360, 860],
  picture: true,
  make(W, H, pic) {
    const img = pic ?? plain(W, H, '#17324a');
    const X = 13;
    const Y = 8;
    const p: [number, number][] = [];
    for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) p.push([((i + (i && i < X ? (rnd(j * 40 + i) - 0.5) * 0.75 : 0)) * W) / X, ((j + (j && j < Y ? (rnd(j * 70 + i + 9) - 0.5) * 0.75 : 0)) * H) / Y]);
    const shards: { p: [number, number][]; m: [number, number]; d: number; i: number }[] = [];
    for (let j = 0; j < Y; j++)
      for (let i = 0; i < X; i++) {
        const a = j * (X + 1) + i;
        const [b, d, e] = [a + 1, a + X + 1, a + X + 2];
        for (const t of (i + j) % 2 ? [[a, b, d], [b, e, d]] : [[a, b, e], [a, e, d]]) {
          const q = t.map((k) => p[k]!);
          const m: [number, number] = [(q[0]![0] + q[1]![0] + q[2]![0]) / 3, (q[0]![1] + q[1]![1] + q[2]![1]) / 3];
          shards.push({ p: q, m, d: hypot(m[0] - W / 2, m[1] - H / 2) / hypot(W / 2, H / 2), i: shards.length });
        }
      }
    const seams = (c: Ctx, k: number) => {
      c.strokeStyle = `rgba(255,232,160,${0.95 * k})`;
      c.lineWidth = 1 + 1.5 * k;
      c.beginPath();
      for (const s of shards) {
        if (part(k * 1.4, s.d * 0.9, s.d * 0.9 + 0.1) <= 0) continue;
        s.p.forEach(([x, y], n) => (n ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
      }
      c.stroke();
    };
    return (c, u, open) => {
      if (!open) {
        // the picture comes forward and cracks
        c.globalAlpha = part(u, 0, 0.45);
        c.drawImage(img, 0, 0);
        c.globalAlpha = 1;
        const k = part(u, 0.3, 1);
        if (k > 0) seams(c, k);
        return;
      }
      for (const s of shards) {
        const f0 = part(u, s.d * 0.3 + 0.05 * rnd(s.i), 0.58 + s.d * 0.32 + 0.08 * rnd(s.i + 5));
        if (f0 >= 1) continue;
        const f = f0 * f0;
        const a = (rnd(s.i + 3) - 0.5) * 4.5 * f;
        const z = 1 + f * 0.8;
        const w = cos(f * (3 + 4 * rnd(s.i + 8)));
        c.setTransform(z * w * cos(a), z * w * sin(a), -z * sin(a), z * cos(a), s.m[0] + (s.m[0] - W / 2) * f * 1.4, s.m[1] + (s.m[1] - H / 2) * f + f * f * H * 0.5);
        c.globalAlpha = 1 - part(f0, 0.72, 1);
        line(c, s.p.map(([x, y]) => [x - s.m[0], y - s.m[1]]));
        c.closePath();
        c.save();
        c.clip();
        const [xs, ys] = [s.p.map((q) => q[0]), s.p.map((q) => q[1])];
        const [x, y] = [max(0, min(...xs) - 1), max(0, min(...ys) - 1)];
        const [sw, sh] = [min(W - x, max(...xs) - x + 1), min(H - y, max(...ys) - y + 1)];
        c.drawImage(img, x, y, sw, sh, x - s.m[0], y - s.m[1], sw, sh);
        c.fillStyle = `rgba(255,${200 + floor(30 * rnd(s.i))},90,${0.6 * f})`;
        if (f > 0.01) c.fillRect(x - s.m[0], y - s.m[1], sw, sh);
        c.restore();
        c.strokeStyle = '#ffe8a0f2';
        c.lineWidth = 2.5;
        c.stroke();
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
    };
  },
};

/** Orakel: the table is laid with cards, they turn over and leave */
const cards: Curtain = {
  ms: [620, 640],
  picture: true,
  make(W, H, pic) {
    const img = pic ?? plain(W, H, '#120c30');
    const X = W / H > 1.9 ? 10 : 8;
    const Y = 3;
    const w = W / X;
    const h = H / Y;
    const back = sheet(w, h, (c) => {
      c.fillStyle = steps(c.createLinearGradient(0, 0, 0, h), [0, '#2b1c63'], [1, '#150e38']);
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#e8c066';
      c.lineWidth = w * 0.02;
      c.strokeRect(w * 0.045, w * 0.045, w * 0.91, h - w * 0.09);
      c.lineWidth = w * 0.007;
      c.strokeRect(w * 0.085, w * 0.085, w * 0.83, h - w * 0.17);
      for (const [x, y] of [[0.17, 0], [0.83, 0], [0.17, 1], [0.83, 1]] as const) {
        c.fillStyle = '#e8c066';
        dot(c, w * x, y ? h - w * 0.17 : w * 0.17, w * 0.016);
      }
      c.translate(w / 2, h / 2);
      for (let i = 0; i < 16; i++) {
        c.rotate(PI / 8);
        line(c, [[0, -w * 0.13], [w * 0.028, -w * 0.17], [0, -w * (i % 2 ? 0.25 : 0.34)], [-w * 0.028, -w * 0.17]]);
        c.fillStyle = '#e8c066';
        c.fill();
      }
      c.fillStyle = '#f6d98a';
      dot(c, 0, 0, w * 0.12);
      c.fillStyle = '#22164f';
      dot(c, w * 0.045, -w * 0.02, w * 0.1);
    });
    const each = (c: Ctx, u: number, one: (q: number, i: number, j: number) => void) => {
      for (let j = 0; j < Y; j++)
        for (let i = 0; i < X; i++) {
          const d = (hypot(i, (j - 2) * 1.4) / hypot(X, 2.8)) * 0.45;
          const q = soft(part(u, d, d + 0.55));
          c.save();
          c.translate((i + 0.5) * w, (j + 0.5) * h);
          one(q, i, j);
          c.restore();
        }
      for (let i = 0; i < 40; i++) {
        const q = part(u, 0.6 * rnd(i), 0.35 + 0.6 * rnd(i));
        if (q <= 0 || q >= 1) continue;
        c.globalAlpha = sin(PI * q);
        c.fillStyle = '#ffe7a6';
        const [x, y, r] = [W * rnd(i + 4), H * rnd(i + 9) - 40 * q, H * (0.003 + 0.006 * rnd(i + 2))];
        c.beginPath();
        for (let k = 0; k < 8; k++) c.lineTo(x + (k % 2 ? r * 0.35 : r * 1.5) * cos((k * PI) / 4), y + (k % 2 ? r * 0.35 : r * 1.5) * sin((k * PI) / 4));
        c.fill();
      }
      c.globalAlpha = 1;
    };
    return (c, u, open) => {
      if (!open) {
        const f = part(u, 0, 0.16);
        c.globalAlpha = f;
        c.fillStyle = '#0a0720';
        c.fillRect(0, 0, W, H);
        c.globalAlpha = 1;
        each(c, part(u, 0.08, 1), (q, i, j) => {
          const s = cos(q * PI);
          c.scale(max(0.004, abs(s)) * (1 - 0.06 * sin(PI * q)), 1 - 0.06 * sin(PI * q));
          c.globalAlpha = f;
          if (s > 0) c.drawImage(img, i * w, j * h, w, h, -w / 2, -h / 2, w + 0.7, h + 0.7);
          else c.drawImage(back, -w / 2, -h / 2, w + 0.7, h + 0.7);
          c.globalAlpha = 1;
          c.fillStyle = `rgba(${s > 0 ? '0,0,0' : '255,225,150'},${0.3 * sin(PI * q)})`;
          c.fillRect(-w / 2, -h / 2, w, h);
        });
        return;
      }
      each(c, u, (q) => {
        if (q >= 1) return;
        // up and away, turning on its edge
        c.translate(0, -h * 0.2 * q * q);
        c.scale(max(0.004, cos((q * PI) / 2)) * (1 + 0.1 * q), 1 + 0.1 * q);
        c.globalAlpha = 1 - part(q, 0.7, 1);
        c.drawImage(back, -w / 2, -h / 2, w + 0.7, h + 0.7);
        c.fillStyle = `rgba(255,225,150,${0.4 * q})`;
        c.fillRect(-w / 2, -h / 2, w, h);
      });
    };
  },
};

/** Glutruine: the picture burns away */
const burn: Curtain = {
  ms: [320, 1050],
  picture: true,
  make(W, H, pic) {
    const img = pic ?? plain(W, H, '#17122a');
    const w = 288;
    const h = 162;
    const n = new Float32Array(w * h);
    const val = (x: number, y: number) => {
      const [i, j] = [floor(x), floor(y)];
      const [f, e] = [soft(x - i), soft(y - j)];
      const r = (a: number, b: number) => rnd(a * 57 + b * 131);
      return (r(i, j) * (1 - f) + r(i + 1, j) * f) * (1 - e) + (r(i, j + 1) * (1 - f) + r(i + 1, j + 1) * f) * e;
    };
    let lo = 9;
    let hi = -9;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = 0.5 * val(x / 32, y / 32) + 0.28 * val(x / 12 + 9, y / 12) + 0.16 * val(x / 5, y / 5 + 7) + 0.6 * hypot((x - w / 2) / w, ((y - h * 0.62) / h) * 0.6);
        n[y * w + x] = v;
        lo = min(lo, v);
        hi = max(hi, v);
      }
    for (let i = 0; i < n.length; i++) n[i] = (n[i]! - lo) / (hi - lo);
    const small = () => {
      const k = document.createElement('canvas');
      k.width = w;
      k.height = h;
      return k.getContext('2d', { willReadFrequently: true })!;
    };
    const M = small();
    const F = small();
    const a = M.createImageData(w, h);
    const b = F.createImageData(w, h);
    const tmp = sheet(W, H, () => {});
    const x = tmp.getContext('2d')!;
    const embers = Array.from({ length: 70 }, (_, i) => floor(rnd(i) * w * h));
    return (c, u, open) => {
      if (!open) {
        c.globalAlpha = part(u, 0, 0.8);
        c.drawImage(img, 0, 0);
        c.globalAlpha = 1;
        return;
      }
      const e = -0.1 + 1.15 * (u < 0.5 ? 2 ** 0.4 * u ** 1.4 : 1 - 2 ** 0.4 * (1 - u) ** 1.4);
      for (let i = 0, o = 0; i < w * h; i++, o += 4) {
        const d = n[i]! - e;
        a.data[o + 3] = d <= 0 ? 0 : d > 0.017 ? 255 : d * 15000;
        if (d > -0.03 && d < 0.085) {
          const k = d < 0 ? 1 + d / 0.03 : 1 - d / 0.085;
          const hot = d < 0.012;
          b.data[o] = 255;
          b.data[o + 1] = hot ? 225 : 110 * k + 30;
          b.data[o + 2] = hot ? 140 : 20;
          b.data[o + 3] = 255 * k * (hot ? 1 : 0.9);
        } else b.data[o + 3] = 0;
      }
      M.putImageData(a, 0, 0);
      F.putImageData(b, 0, 0);
      x.globalCompositeOperation = 'copy';
      x.drawImage(M.canvas, 0, 0, W, H);
      x.globalCompositeOperation = 'source-in';
      x.drawImage(img, 0, 0);
      c.drawImage(tmp, 0, 0);
      c.globalCompositeOperation = 'lighter';
      c.drawImage(F.canvas, 0, 0, W, H);
      // its glow: the same, a little larger each time
      c.globalAlpha = 0.16;
      for (const g of [6, 12, 20]) for (const s of [-1, 1]) {
        c.drawImage(F.canvas, s * g, 0, W, H);
        c.drawImage(F.canvas, 0, s * g, W, H);
      }
      embers.forEach((k, i) => {
        const q = (e - n[k]!) / 0.32;
        if (q < 0 || q > 1) return;
        c.globalAlpha = 1 - q;
        c.fillStyle = i % 3 ? '#ff9a3c' : '#ffe08a';
        dot(c, ((k % w) * W) / w + 26 * sin(q * 7 + i), (floor(k / w) * H) / h - q * H * 0.22, H * 0.0036 * (0.4 + rnd(i + 3)) * (1 - q));
      });
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    };
  },
};

export const CURTAINS: Record<GameId, Curtain> = {
  mensch: wave,
  stadtgold: theatre,
  farbblitz: colours,
  hoppel: stump,
  crocodoc: jaws,
  seeschlacht: iris,
  eichhoernchen: thicket,
  zinnenwacht: gate,
  orakel: cards,
  krone: shatter,
  wolkenkurbel: clouds,
  donnerbalken: privy,
  drachenhort: burn,
};
