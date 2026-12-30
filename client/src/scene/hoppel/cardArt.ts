// Hoppelstumpf cards, drawn on canvases (no image assets): our own illustrated rabbit in a meadow for
// the hop cards (1, 2 or 3 paw prints), the golden acorn turning for the turn card, and the back (green
// with tree rings and an acorn). Used as textures on the table and as images in the HUD.

import type { hoppel } from '@tabletop/shared';
import { hpMap } from './hpMap';

export const CARD_W = 0.063;
export const CARD_H = 0.088;
const W = 360;
const H = 504;
const R = 30;

function canvas() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return [c, c.getContext('2d')!] as const;
}

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function ell(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, fill: string, stroke = '#5a4a44', lw = 4) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.lineWidth = lw;
    g.strokeStyle = stroke;
    g.stroke();
  }
}

/** our rabbit: round body, big feet, long ears; `leap` 0 sitting .. 1 stretched in mid-air */
function rabbit(g: CanvasRenderingContext2D, x: number, y: number, s: number, leap: number) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.rotate(-0.35 * leap);
  const fur = '#f7f3ee';
  const line = '#5a4a44';
  // back foot (stretched behind when leaping)
  ell(g, -30 - 26 * leap, 42 - 6 * leap, 30, 12, 0.25 * leap, fur, line);
  // tail
  ell(g, -52 - 8 * leap, 4, 14, 13, 0, '#ffffff', line, 3);
  // body
  ell(g, 0, 10, 52 + 10 * leap, 44 - 8 * leap, -0.1, fur, line);
  // belly shade
  ell(g, 12, 22, 26, 20, -0.2, '#efe6dc', '', 0);
  // front paws (forward when leaping)
  ell(g, 34 + 22 * leap, 46 - 14 * leap, 14, 8, -0.4 * leap, fur, line, 3);
  // ears
  for (const [ox, rot] of [
    [18, -0.25 - 0.35 * leap],
    [36, 0.08 - 0.3 * leap],
  ] as const) {
    g.save();
    g.translate(ox, -48);
    g.rotate(rot);
    ell(g, 0, -34, 12, 38, 0, fur, line);
    ell(g, 0, -30, 6, 28, 0, '#f4b8c4', '', 0);
    g.restore();
  }
  // head
  ell(g, 30, -28, 34, 30, 0.1, fur, line);
  // cheek blush, eye with a shine, nose, mouth, whiskers
  ell(g, 44, -16, 9, 6, 0, 'rgba(244,150,170,0.55)', '', 0);
  ell(g, 40, -34, 6.5, 8, 0, '#2a2020', '', 0);
  ell(g, 42, -37, 2.2, 2.6, 0, '#ffffff', '', 0);
  ell(g, 62, -24, 5, 4, 0, '#e48fa2', '', 0);
  g.strokeStyle = line;
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(62, -20);
  g.quadraticCurveTo(60, -12, 54, -12);
  g.stroke();
  g.lineWidth = 1.6;
  for (const dy of [-3, 3]) {
    g.beginPath();
    g.moveTo(58, -22 + dy);
    g.lineTo(80, -24 + dy * 2.2);
    g.stroke();
  }
  g.restore();
}

function paw(g: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = col;
  ell(g, 0, 6, 11, 9, 0, col, '', 0);
  for (const [dx, dy] of [
    [-11, -8],
    [-4, -14],
    [4, -14],
    [11, -8],
  ])
    ell(g, dx, dy, 4, 5, 0, col, '', 0);
  g.restore();
}

/** the goal of the stream map, drawn in the acorn's place and size */
function clover(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = '#2f6a26';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(4, 46, 28, 82);
  g.stroke();
  g.lineWidth = 4;
  for (let k = 0; k < 4; k++) {
    g.save();
    g.rotate(Math.PI / 4 + (k * Math.PI) / 2);
    g.fillStyle = k % 2 ? '#58b045' : '#69c255';
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-44, -18, -48, -68, -22, -68);
    g.quadraticCurveTo(-6, -68, 0, -54);
    g.quadraticCurveTo(6, -68, 22, -68);
    g.bezierCurveTo(48, -68, 44, -18, 0, 0);
    g.fill();
    g.stroke();
    // the pale band across each leaf
    g.save();
    g.strokeStyle = '#c4ec9c';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-24, -38);
    g.quadraticCurveTo(-10, -50, 0, -38);
    g.quadraticCurveTo(10, -50, 24, -38);
    g.stroke();
    g.restore();
    g.restore();
  }
  g.restore();
}

function acorn(g: CanvasRenderingContext2D, x: number, y: number, s: number, glow = false) {
  if (hpMap() === 'bach') return clover(g, x, y, s);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  if (glow) {
    const gr = g.createRadialGradient(0, 0, 10, 0, 0, 120);
    gr.addColorStop(0, 'rgba(255,224,130,0.9)');
    gr.addColorStop(1, 'rgba(255,224,130,0)');
    g.fillStyle = gr;
    g.fillRect(-130, -130, 260, 260);
  }
  // nut
  const ng = g.createLinearGradient(-40, 0, 40, 0);
  ng.addColorStop(0, '#b47a1f');
  ng.addColorStop(0.45, '#f2cf6a');
  ng.addColorStop(1, '#c08a2a');
  g.beginPath();
  g.moveTo(-40, -6);
  g.bezierCurveTo(-42, 40, -10, 70, 0, 80);
  g.bezierCurveTo(10, 70, 42, 40, 40, -6);
  g.closePath();
  g.fillStyle = ng;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = '#6b4520';
  g.stroke();
  // cap with crossed scales, stalk
  g.beginPath();
  g.ellipse(0, -10, 48, 30, 0, Math.PI, 0);
  g.lineTo(48, -4);
  g.quadraticCurveTo(0, 8, -48, -4);
  g.closePath();
  g.fillStyle = '#8a6532';
  g.fill();
  g.stroke();
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(60,38,16,0.55)';
  g.lineWidth = 2.5;
  for (let k = -6; k <= 6; k++) {
    g.beginPath();
    g.moveTo(k * 12 - 30, -44);
    g.lineTo(k * 12 + 30, 10);
    g.moveTo(k * 12 + 30, -44);
    g.lineTo(k * 12 - 30, 10);
    g.stroke();
  }
  g.restore();
  g.fillStyle = '#5a4020';
  g.fillRect(-4, -52, 8, 16);
  g.restore();
}

function frame(g: CanvasRenderingContext2D, accent: string) {
  g.fillStyle = '#fffaf1';
  round(g, 0, 0, W, H, R);
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = accent;
  round(g, 12, 12, W - 24, H - 24, R - 10);
  g.stroke();
  // stitched inner line
  g.setLineDash([10, 8]);
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(90,74,68,0.35)';
  round(g, 26, 26, W - 52, H - 52, R - 16);
  g.stroke();
  g.setLineDash([]);
}

function meadow(g: CanvasRenderingContext2D) {
  g.save();
  round(g, 30, 30, W - 60, H - 150, 18);
  g.clip();
  const sky = g.createLinearGradient(0, 30, 0, H - 120);
  sky.addColorStop(0, '#bfe3f5');
  sky.addColorStop(1, '#eaf6fb');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // a soft hill and a cloud
  g.fillStyle = '#9fd08a';
  g.beginPath();
  g.ellipse(W / 2, H - 70, W * 0.75, 120, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#86c06a';
  g.beginPath();
  g.ellipse(W * 0.2, H - 80, W * 0.5, 80, 0, 0, Math.PI * 2);
  g.fill();
  for (const [cx, cy] of [
    [90, 80],
    [124, 70],
    [150, 84],
  ])
    ell(g, cx, cy, 26, 18, 0, '#ffffff', '', 0);
  // flowers
  for (let k = 0; k < 7; k++) {
    const fx = 50 + k * 42;
    const fy = H - 150 + (k % 2) * 16;
    for (let p = 0; p < 5; p++) ell(g, fx + Math.cos(p * 1.26) * 5, fy + Math.sin(p * 1.26) * 5, 4, 4, 0, k % 3 ? '#ffffff' : '#f6b9c8', '', 0);
    ell(g, fx, fy, 2.6, 2.6, 0, '#f4c84a', '', 0);
  }
  g.restore();
}

// ---------- the special cards ----------
function hole(g: CanvasRenderingContext2D, x: number, y: number, s = 1) {
  ell(g, x, y, 92 * s, 34 * s, 0, '#a8703c', '#6e3f1c', 5); ell(g, x, y + 3 * s, 74 * s, 25 * s, 0, '#2a1710', '', 0);
}
function carrot(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#5a4a44';
  for (const r of [-0.5, 0, 0.5]) { g.save(); g.translate(0, -58); g.rotate(r); ell(g, 0, -28, 9, 30, 0, '#6cb04a', '#3f7a2c', 4); g.restore(); }
  const c = g.createLinearGradient(-36, 0, 36, 0); c.addColorStop(0, '#ffab52'); c.addColorStop(1, '#ec7424');
  g.beginPath(); g.moveTo(-34, -44); g.quadraticCurveTo(0, -78, 34, -44); g.quadraticCurveTo(32, 30, 0, 96); g.quadraticCurveTo(-32, 30, -34, -44); g.closePath(); g.fillStyle = c; g.fill(); g.stroke();
  g.lineWidth = 4; g.strokeStyle = '#c65a15'; g.lineCap = 'round';
  for (const [a, b, yy] of [[-28, -8, -22], [10, 27, -2], [-22, -4, 24], [4, 15, 48]]) { g.beginPath(); g.moveTo(a!, yy!); g.lineTo(b!, yy! + 3); g.stroke(); }
  g.restore();
}
function plank(g: CanvasRenderingContext2D, x: number, y: number, w: number, rot: number) {
  g.save(); g.translate(x, y); g.rotate(rot); g.lineWidth = 5; g.strokeStyle = '#6e3f1c';
  const c = g.createLinearGradient(0, -20, 0, 20); c.addColorStop(0, '#e2b271'); c.addColorStop(1, '#bf8443'); g.fillStyle = c;
  g.beginPath(); g.roundRect(-w / 2, -20, w, 40, 7); g.fill(); g.stroke();
  g.lineWidth = 2.5; g.strokeStyle = '#94602c'; for (const yy of [-7, 6]) { g.beginPath(); g.moveTo(-w / 2 + 26, yy); g.bezierCurveTo(-w / 6, yy - 5, w / 6, yy + 6, w / 2 - 26, yy); g.stroke(); }
  for (const sx of [-1, 1]) ell(g, sx * (w / 2 - 14), 0, 5, 5, 0, '#d9dde0', '#5b6166', 2.5);
  g.restore();
}
function arrow(g: CanvasRenderingContext2D, a0: number, a1: number, r: number, y: number) {
  g.strokeStyle = g.fillStyle = '#5b3f86'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.arc(W / 2, y, r, a0, a1); g.stroke();
  g.save(); g.translate(W / 2 + Math.cos(a0) * r, y + Math.sin(a0) * r); g.rotate(a0 - Math.PI / 2);
  g.beginPath(); g.moveTo(20, 0); g.lineTo(-6, -15); g.lineTo(-6, 15); g.closePath(); g.fill(); g.restore();
}

interface Special {
  color: string;
  /** in the corners */
  sign: string;
  size?: number;
  name: string;
  draw: (g: CanvasRenderingContext2D) => void;
}
const SPECIAL: Partial<Record<hoppel.HpCard, Special>> = {
  carrot: { color: '#f08a3c', sign: '?', name: 'Karotte', draw: (g) => (rabbit(g, 142, 262, 1.35, 0), carrot(g, 262, 238, 1.12, 0.32)) },
  pair: { color: '#59b5c9', sign: '2×', size: 38, name: 'Zu zweit', draw: (g) => (rabbit(g, 128, 222, 0.98, 0.75), rabbit(g, 226, 304, 0.98, 0.75)) },
  rewind: {
    color: '#8d6cc0',
    sign: '↺',
    name: 'Rückwärts!',
    draw: (g) => {
      acorn(g, W / 2, 200, hpMap() === 'bach' ? 1.15 : 1.3, true);
      // the clover is wider: its arrows sit left and right
      const [a, b] = hpMap() === 'bach' ? [2.75, -0.4] : [-2.75, 0.05];
      arrow(g, a, a + 0.8, 122, 205);
      arrow(g, b, b + 0.8, 122, 205);
    },
  },
  plank: { color: '#b98246', sign: '▬', size: 34, name: 'Brett', draw: (g) => (hole(g, W / 2, 322, 1.25), plank(g, W / 2, 312, 268, -0.05), rabbit(g, W / 2 - 14, 226, 1.18, 0)) },
  push: {
    color: '#e2606a',
    sign: '±1',
    size: 36,
    name: 'Schubser',
    draw: (g) => {
      rabbit(g, 116, 268, 0.98, 0.15);
      rabbit(g, 258, 246, 0.86, 0.9);
      g.strokeStyle = '#e2606a';
      g.lineWidth = 7;
      g.lineCap = 'round';
      for (const [x, y, x2, y2] of [[196, 206, 186, 184], [212, 200, 214, 174], [192, 336, 214, 352]] as const) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x2, y2);
        g.stroke();
      }
    },
  },
  rope: {
    color: '#5fa657',
    sign: '↑',
    name: 'Rettungsseil',
    draw: (g) => {
      hole(g, W / 2, 330, 1.3);
      // only what sticks out of the hole
      g.save();
      g.beginPath();
      g.rect(0, 0, W, 334);
      g.ellipse(W / 2, 334, 90, 28, 0, 0, Math.PI);
      g.clip();
      rabbit(g, W / 2 - 30, 318, 1.3, 0);
      g.restore();
      g.beginPath();
      g.ellipse(W / 2, 334, 96, 32, 0, 0, Math.PI);
      g.lineWidth = 9;
      g.strokeStyle = '#a8703c';
      g.stroke();
      for (const [w, c] of [[15, '#6e3f1c'], [9, '#e8c88a']] as const) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(268, 34);
        g.bezierCurveTo(282, 120, 254, 210, 240, 322);
        g.stroke();
      }
      g.strokeStyle = '#a87c3e';
      g.lineWidth = 2.5;
      for (let y = 44; y < 300; y += 18) {
        const x = y < 160 ? 4 : -((y - 160) * 0.15);
        g.beginPath();
        g.moveTo(262 + x, y);
        g.lineTo(275 + x, y + 8);
        g.stroke();
      }
    },
  },
};
/** the name on the card */
export const cardName = (card: hoppel.HpCard) => SPECIAL[card]?.name;

const ACCENT: Partial<Record<hoppel.HpCard, string>> = { hop1: '#7cc4b4', hop2: '#f2a65a', hop3: '#e88aa0', turn: '#e0ae3a' };

function face(card: hoppel.HpCard): HTMLCanvasElement {
  const [c, g] = canvas();
  const special = SPECIAL[card];
  const accent = special?.color ?? ACCENT[card]!;
  frame(g, accent);
  meadow(g);
  if (special) {
    g.save();
    g.beginPath();
    g.roundRect(30, 30, W - 60, H - 150, 18);
    g.clip();
    special.draw(g);
    g.restore();
  } else if (card === 'turn') {
    // the acorn turning: motion arcs round it
    const bach = hpMap() === 'bach';
    acorn(g, W / 2, bach ? 200 : 190, bach ? 1.2 : 1.35, true);
    g.strokeStyle = '#6b4520';
    g.lineWidth = 7;
    g.lineCap = 'round';
    // the clover is round: its two arrows sit left and right, clear of the leaves
    const arcs: [number, number][] = bach ? [[2.7, 3.6], [-0.45, 0.45]] : [[-2.6, -1.7], [-0.4, 0.5]];
    for (const [a0, a1] of arcs) {
      g.beginPath();
      g.arc(W / 2, 200, 120, a0, a1);
      g.stroke();
    }
    g.fillStyle = '#6b4520';
    for (const [, a] of arcs) {
      const dir = 1;
      const x = W / 2 + Math.cos(a) * 120;
      const y = 200 + Math.sin(a) * 120;
      g.save();
      g.translate(x, y);
      g.rotate(a + (Math.PI / 2) * dir);
      g.beginPath();
      g.moveTo(10, 0);
      g.lineTo(-10, -9);
      g.lineTo(-10, 9);
      g.closePath();
      g.fill();
      g.restore();
    }
  } else {
    const n = card === 'hop1' ? 1 : card === 'hop2' ? 2 : 3;
    rabbit(g, W / 2 - 10, 230 - (n - 1) * 16, 1.45, (n - 1) / 2);
    // the hop arc
    if (n > 1) {
      g.strokeStyle = 'rgba(90,74,68,0.35)';
      g.setLineDash([8, 10]);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(50, 320);
      g.quadraticCurveTo(W / 2 - 40, 120 - n * 10, W / 2 - 60, 230);
      g.stroke();
      g.setLineDash([]);
    }
  }
  // the bottom band: paw prints (hops) or the acorn word
  const by = H - 92;
  if (special) {
    g.fillStyle = '#6b4520';
    g.font = `800 ${special.name.length > 10 ? 32 : 34}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(special.name, W / 2 - 30, by + 26);
  } else if (card === 'turn') {
    g.fillStyle = '#6b4520';
    g.font = '800 33px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // the full word does not fit beside the corner number
    g.fillText(hpMap() === 'bach' ? 'Klee dreht!' : 'Eichel dreht!', W / 2 - 30, by + 26); // clear of the corner number
  } else {
    const n = card === 'hop1' ? 1 : card === 'hop2' ? 2 : 3;
    // clear of the corner number on the right
    for (let k = 0; k < n; k++) paw(g, W / 2 - 22 + (k - (n - 1) / 2) * 62, by + 32, 1.65, '#6b4f3a');
  }
  // corner numbers
  const label = special ? special.sign : card === 'turn' ? '↻' : String(card === 'hop1' ? 1 : card === 'hop2' ? 2 : 3);
  g.font = `900 ${special ? (special.size ?? 46) : 54}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [x, y, rot] of [
    [58, 64, 0],
    [W - 58, H - 64, Math.PI],
  ] as const) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(0, 0, 32, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = accent;
    g.stroke();
    g.fillStyle = '#5a4a44';
    g.fillText(label, 0, 3);
    g.restore();
  }
  return c;
}

function back(): HTMLCanvasElement {
  const [c, g] = canvas();
  g.fillStyle = '#fffaf1';
  round(g, 0, 0, W, H, R);
  g.fill();
  g.save();
  round(g, 14, 14, W - 28, H - 28, R - 10);
  g.clip();
  const bg = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, H * 0.6);
  bg.addColorStop(0, '#6fa356');
  bg.addColorStop(1, '#3f6e36');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // tree rings
  g.strokeStyle = 'rgba(255,240,200,0.22)';
  for (let r = 18; r < 320; r += 16 + (r % 3) * 3) {
    g.lineWidth = r % 2 ? 3 : 1.5;
    g.beginPath();
    g.ellipse(W / 2 + 6, H / 2 - 4, r, r * 0.96, 0.2, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
  acorn(g, W / 2, H / 2 - 14, 1.0, true);
  g.fillStyle = '#fffaf1';
  g.font = '900 36px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('HOPPELSTUMPF', W / 2, H - 56);
  return c;
}

const cache = new Map<string, HTMLCanvasElement>();
export function cardCanvas(card: hoppel.HpCard | 'back'): HTMLCanvasElement {
  const key = `${card}:${hpMap()}`;
  let c = cache.get(key);
  if (!c) cache.set(key, (c = card === 'back' ? back() : face(card)));
  return c;
}

const urls = new Map<string, string>();
/** a data URL of the card (for the HUD) */
export function cardUrl(card: hoppel.HpCard | 'back'): string {
  const key = `${card}:${hpMap()}`;
  let u = urls.get(key);
  if (!u) urls.set(key, (u = cardCanvas(card).toDataURL('image/png')));
  return u;
}

