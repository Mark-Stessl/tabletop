// Farbblitz card faces and back, drawn on canvases (our own design: a colour field split by a
// lightning-bolt band, a big symbol in a rounded badge, corner indices). Cached per card look.

import * as THREE from 'three';
import type { farbblitz } from '@tabletop/shared';

type Card = farbblitz.Card;
type FbColor = farbblitz.FbColor;

export const CARD_HEX: Record<FbColor, string> = { red: '#e0413a', yellow: '#f2b51d', green: '#2f9e5b', blue: '#2f6fd6' };
const DARK: Record<FbColor, string> = { red: '#a92721', yellow: '#c98a00', green: '#1f7341', blue: '#1d4ea3' };
export const COLOR_LABEL: Record<FbColor, string> = { red: 'Rot', yellow: 'Gelb', green: 'Grün', blue: 'Blau' };

const W = 256;
const H = 358;
/** corner radius: the same share of the width as the card mesh's (CARD_R / CARD_W) */
const R = 29;
const FONT = '"Inter", "Segoe UI", system-ui, sans-serif';

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** the lightning band across the card */
function bolt(g: CanvasRenderingContext2D, fill: string) {
  g.save();
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(W * 0.62, 0);
  g.lineTo(W * 0.98, 0);
  g.lineTo(W * 0.56, H * 0.47);
  g.lineTo(W * 0.78, H * 0.47);
  g.lineTo(W * 0.3, H);
  g.lineTo(W * 0.02, H);
  g.lineTo(W * 0.42, H * 0.55);
  g.lineTo(W * 0.2, H * 0.55);
  g.closePath();
  g.fill();
  g.restore();
}

/** symbol text / drawing for a card, centred at (x, y) with size s */
function symbol(g: CanvasRenderingContext2D, c: Card, x: number, y: number, s: number, fill: string, stroke: string | null) {
  g.save();
  g.translate(x, y);
  g.fillStyle = fill;
  g.strokeStyle = fill;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const text = (t: string, size: number) => {
    g.font = `900 ${size}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (stroke) {
      g.lineWidth = size * 0.12;
      g.strokeStyle = stroke;
      g.strokeText(t, 0, size * 0.04);
    }
    g.fillText(t, 0, size * 0.04);
  };
  const ring = (r: number, w: number) => {
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = w * 2;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = fill;
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  };
  if (c.kind === 'num') text(String(c.n), s);
  else if (c.kind === 'draw2') text('+2', s * 0.8);
  else if (c.kind === 'wild4' || c.kind === 'wild4r') text('+4', s * 0.8);
  else if (c.kind === 'wild6') text('+6', s * 0.8);
  else if (c.kind === 'wild10') text('+10', s * 0.62);
  else if (c.kind === 'skipAll') {
    // the skip sign inside a second ring: everybody
    symbol(g, { ...c, kind: 'skip' }, 0, 0, s * 0.72, fill, stroke);
    ring(s * 0.42, s * 0.07);
  } else if (c.kind === 'discardAll') {
    // three cards fanned, dropping down
    const cardAt = (dx: number, rot: number) => {
      g.save();
      g.translate(dx, 0);
      g.rotate(rot);
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = s * 0.16;
        roundRect(g, -s * 0.15, -s * 0.22, s * 0.3, s * 0.44, s * 0.06);
        g.stroke();
      }
      g.fillStyle = fill;
      roundRect(g, -s * 0.15, -s * 0.22, s * 0.3, s * 0.44, s * 0.06);
      g.fill();
      g.restore();
    };
    cardAt(-s * 0.16, -0.3);
    cardAt(0, 0);
    cardAt(s * 0.16, 0.3);
  } else if (c.kind === 'roulette') {
    // a colour wheel with a pointer
    const cols = [CARD_HEX.red, CARD_HEX.yellow, CARD_HEX.blue, CARD_HEX.green];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = cols[i]!;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, s * 0.36, (i * Math.PI) / 2 - Math.PI / 4, ((i + 1) * Math.PI) / 2 - Math.PI / 4);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#fbf8f2';
    g.beginPath();
    g.arc(0, 0, s * 0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = stroke ? fill : '#22232b';
    g.beginPath();
    g.moveTo(0, -s * 0.3);
    g.lineTo(-s * 0.09, -s * 0.5);
    g.lineTo(s * 0.09, -s * 0.5);
    g.closePath();
    g.fill();
  } else if (c.kind === 'skip') {
    // a ring with a slash
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = s * 0.26;
      g.beginPath();
      g.arc(0, 0, s * 0.34, 0, Math.PI * 2);
      g.moveTo(-s * 0.24, s * 0.24);
      g.lineTo(s * 0.24, -s * 0.24);
      g.stroke();
    }
    g.strokeStyle = fill;
    g.lineWidth = s * 0.13;
    g.beginPath();
    g.arc(0, 0, s * 0.34, 0, Math.PI * 2);
    g.moveTo(-s * 0.24, s * 0.24);
    g.lineTo(s * 0.24, -s * 0.24);
    g.stroke();
  } else if (c.kind === 'reverse') {
    // two arrows chasing each other round a circle
    const arrow = (w: number, col: string) => {
      g.strokeStyle = col;
      g.fillStyle = col;
      g.lineWidth = w;
      for (const a0 of [0, Math.PI]) {
        g.beginPath();
        g.arc(0, 0, s * 0.3, a0 + 0.35, a0 + 2.5);
        g.stroke();
        const a = a0 + 2.5;
        const px = Math.cos(a) * s * 0.3;
        const py = Math.sin(a) * s * 0.3;
        const tx = -Math.sin(a);
        const ty = Math.cos(a);
        const k = s * 0.16 + w * 0.3;
        g.beginPath();
        g.moveTo(px + tx * k, py + ty * k);
        g.lineTo(px + Math.cos(a) * k * 0.8, py + Math.sin(a) * k * 0.8);
        g.lineTo(px - Math.cos(a) * k * 0.8, py - Math.sin(a) * k * 0.8);
        g.closePath();
        g.fill();
      }
    };
    if (stroke) arrow(s * 0.24, stroke);
    arrow(s * 0.12, fill);
  } else if (c.kind === 'wild') {
    // a four-colour lightning star
    const cols = [CARD_HEX.red, CARD_HEX.yellow, CARD_HEX.green, CARD_HEX.blue];
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * Math.PI) / 2 + Math.PI / 4);
      g.fillStyle = cols[i]!;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(s * 0.12, -s * 0.12);
      g.lineTo(0, -s * 0.48);
      g.lineTo(-s * 0.12, -s * 0.12);
      g.closePath();
      g.fill();
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = s * 0.03;
        g.stroke();
      }
      g.restore();
    }
  }
  g.restore();
}

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return [c, c.getContext('2d')!];
}

function texture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const faces = new Map<string, THREE.CanvasTexture>();

export const cardKey = (c: Card) => `${c.color ?? 'wild'}-${c.kind}-${c.n ?? ''}`;

/** tiny seeded random, so a card's cracks are the same every time */
function seeded(key: string) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** yellow-black warning tape over the whole rect (the frame shows it around the field) */
function hazardTape(g: CanvasRenderingContext2D) {
  g.save();
  roundRect(g, 0, 0, W, H, R);
  g.clip();
  g.fillStyle = '#16161a';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#f5c518';
  for (let x = -H; x < W + H; x += 34) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 17, 0);
    g.lineTo(x + 17 + H, H);
    g.lineTo(x + H, H);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** shattered-glass cracks spreading from a few impact points */
function cracks(g: CanvasRenderingContext2D, rnd: () => number, strong: boolean) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const hits = strong ? 3 : 2;
  for (let h = 0; h < hits; h++) {
    const ox = W * (0.1 + rnd() * 0.8);
    const oy = h % 2 ? H * (0.72 + rnd() * 0.2) : H * (0.08 + rnd() * 0.2);
    const arms = 4 + Math.floor(rnd() * 3);
    for (let a = 0; a < arms; a++) {
      let ang = rnd() * Math.PI * 2;
      let x = ox;
      let y = oy;
      const pts: [number, number][] = [[x, y]];
      const len = (strong ? 70 : 45) + rnd() * 60;
      for (let d = 0; d < len; d += 9 + rnd() * 9) {
        ang += (rnd() - 0.5) * 0.9;
        x += Math.cos(ang) * 12;
        y += Math.sin(ang) * 12;
        pts.push([x, y]);
      }
      for (const [col, w, dy] of [['rgba(0,0,0,0.55)', 2.6, 1], ['rgba(255,255,255,0.32)', 1.1, 0]] as const) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        pts.forEach(([px, py], i) => (i ? g.lineTo(px, py + dy) : g.moveTo(px, py + dy)));
        g.stroke();
      }
    }
  }
  g.restore();
}

/** a little skull: the +10's warning sign */
function skull(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  g.scale(s / 40, s / 40);
  g.shadowColor = '#ff2a1a';
  g.shadowBlur = 14;
  g.fillStyle = '#f4efe6';
  g.beginPath();
  g.arc(0, -4, 17, Math.PI * 0.85, Math.PI * 0.15);
  g.lineTo(9, 12);
  g.lineTo(-9, 12);
  g.closePath();
  g.fill();
  g.fillRect(-8, 10, 16, 8);
  g.shadowBlur = 0;
  g.fillStyle = '#121318';
  g.beginPath();
  g.ellipse(-7, -3, 5, 6, 0.2, 0, Math.PI * 2);
  g.ellipse(7, -3, 5, 6, -0.2, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(0, 4);
  g.lineTo(-3, 9);
  g.lineTo(3, 9);
  g.closePath();
  g.fill();
  for (const tx of [-4, 0, 4]) g.fillRect(tx - 0.8, 12, 1.6, 6);
  g.restore();
}

/** a warning triangle with an exclamation mark */
function warning(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  g.shadowColor = '#ff2a1a';
  g.shadowBlur = 10;
  g.fillStyle = '#f5c518';
  g.strokeStyle = '#121318';
  g.lineWidth = s * 0.08;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(0, -s * 0.5);
  g.lineTo(s * 0.55, s * 0.42);
  g.lineTo(-s * 0.55, s * 0.42);
  g.closePath();
  g.fill();
  g.shadowBlur = 0;
  g.stroke();
  g.fillStyle = '#121318';
  g.font = `900 ${s * 0.62}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('!', 0, s * 0.1);
  g.restore();
}

/** `hex` mixed towards `to` by `k` (0..1) */
function mix(hex: string, to: number, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(v + (to - v) * k);
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

/** Gnadenlos look: cracked dark glass in the card's colour; action cards in warning tape with a red core */
function hazardFace(g: CanvasRenderingContext2D, c: Card) {
  const wild = c.color === null;
  const chaos = c.kind !== 'num';
  const base = wild ? '#2a1714' : CARD_HEX[c.color!];
  const glow = wild ? '#ff3b2f' : CARD_HEX[c.color!];
  const rnd = seeded(cardKey(c));
  if (chaos) hazardTape(g);
  else {
    g.fillStyle = '#16161a';
    roundRect(g, 0, 0, W, H, R);
    g.fill();
  }
  g.save();
  roundRect(g, 12, 12, W - 24, H - 24, R - 8);
  g.clip();
  const grad = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, H * 0.62);
  grad.addColorStop(0, wild ? base : mix(base, 255, 0.3));
  grad.addColorStop(0.7, wild ? '#1e100e' : mix(base, 0, 0.35));
  grad.addColorStop(1, wild ? '#0b0b0d' : mix(base, 0, 0.7));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  bolt(g, 'rgba(0,0,0,0.28)');
  if (chaos) {
    // a red-hot core behind the badge
    const core = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 150);
    core.addColorStop(0, 'rgba(255,60,30,0.85)');
    core.addColorStop(0.5, 'rgba(255,30,20,0.25)');
    core.addColorStop(1, 'rgba(255,30,20,0)');
    g.fillStyle = core;
    g.fillRect(0, 0, W, H);
  }
  cracks(g, rnd, chaos);
  g.restore();
  // dark badge with a glowing rim
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(chaos ? -0.18 : -0.12);
  g.shadowColor = chaos ? '#ff2a1a' : glow;
  g.shadowBlur = chaos ? 30 : 16;
  g.fillStyle = '#121318';
  roundRect(g, -78, -92, 156, 184, 44);
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = glow;
  g.lineWidth = 4;
  g.stroke();
  g.restore();
  g.save();
  g.shadowColor = glow;
  g.shadowBlur = 22;
  symbol(g, c, W / 2, H / 2, c.kind === 'wild4r' ? 100 : 120, '#fbf8f2', glow);
  g.restore();
  if (c.kind === 'wild4r') {
    symbol(g, { ...c, kind: 'reverse' }, W / 2 - 46, H / 2 - 64, 50, '#fbf8f2', null);
    symbol(g, { ...c, kind: 'reverse' }, W / 2 + 46, H / 2 + 64, 50, '#fbf8f2', null);
  }
  if (c.kind === 'wild10') skull(g, W / 2, H / 2 - 66, 46);
  else if (chaos && c.kind !== 'wild4r') warning(g, W / 2 - 48, H / 2 - 66, 34);
  const corner = (x: number, y: number, rot: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    symbol(g, c, 0, 0, 48, '#fbf8f2', '#000');
    g.restore();
  };
  corner(40, 46, 0);
  corner(W - 40, H - 46, Math.PI);
}

export function faceTexture(c: Card, harsh = false): THREE.CanvasTexture {
  const key = cardKey(c) + (harsh ? '-h' : '');
  let t = faces.get(key);
  if (t) return t;
  const [cv, g] = canvas();
  if (harsh) {
    hazardFace(g, c);
    t = texture(cv);
    faces.set(key, t);
    return t;
  }
  // white border, coloured field
  g.fillStyle = '#fbf8f2';
  roundRect(g, 0, 0, W, H, R);
  g.fill();
  const wild = c.color === null;
  const base = wild ? '#22232b' : CARD_HEX[c.color!];
  const dark = wild ? '#14151a' : DARK[c.color!];
  g.save();
  roundRect(g, 12, 12, W - 24, H - 24, R - 8);
  g.clip();
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  bolt(g, wild ? '#33343e' : 'rgba(255,255,255,0.16)');
  g.restore();
  // centre badge
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(-0.12);
  g.fillStyle = '#fbf8f2';
  roundRect(g, -78, -92, 156, 184, 44);
  g.fill();
  g.restore();
  // Umkehr +4: the reverse arrows sit big on top of the +4, where they are seen
  const r4 = c.kind === 'wild4r';
  symbol(g, c, W / 2, H / 2, r4 ? 100 : 120, wild ? '#22232b' : base, wild ? null : dark);
  if (wild && (c.kind === 'wild4' || c.kind === 'wild6' || c.kind === 'wild10')) {
    // little colour star in a corner of the badge
    symbol(g, { ...c, kind: 'wild' }, W / 2 + 44, H / 2 + 62, 52, '#fff', '#fbf8f2');
  }
  if (c.kind === 'wild4r') {
    // one in two opposite corners of the badge, like the stars on the other +4 cards
    symbol(g, { ...c, kind: 'reverse' }, W / 2 - 46, H / 2 - 64, 50, '#22232b', null);
    symbol(g, { ...c, kind: 'reverse' }, W / 2 + 46, H / 2 + 64, 50, '#22232b', null);
  }
  // corner indices
  const corner = (x: number, y: number, rot: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    symbol(g, c, 0, 0, 48, '#fbf8f2', dark);
    g.restore();
  };
  corner(40, 46, 0);
  corner(W - 40, H - 46, Math.PI);
  t = texture(cv);
  faces.set(key, t);
  return t;
}

let back: THREE.CanvasTexture | null = null;

export function backTexture(): THREE.CanvasTexture {
  if (back) return back;
  const [cv, g] = canvas();
  g.fillStyle = '#fbf8f2';
  roundRect(g, 0, 0, W, H, R);
  g.fill();
  g.save();
  roundRect(g, 12, 12, W - 24, H - 24, R - 8);
  g.clip();
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#1b1d2e');
  grad.addColorStop(1, '#2c2250');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // four colour stripes in the corners
  const cols = [CARD_HEX.red, CARD_HEX.yellow, CARD_HEX.green, CARD_HEX.blue];
  cols.forEach((col, i) => {
    g.fillStyle = col;
    g.globalAlpha = 0.85;
    const x = i % 2 ? W : 0;
    const y = i < 2 ? 0 : H;
    g.beginPath();
    g.arc(x, y, 70, 0, Math.PI * 2);
    g.fill();
  });
  g.globalAlpha = 1;
  bolt(g, '#ffd23a');
  g.restore();
  // name along the diagonal, sized so it stays inside the border
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(-Math.atan2(H - 24, W - 24) * 0.82);
  let size = 46;
  g.font = `900 ${size}px ${FONT}`;
  const fit = 230;
  const w = g.measureText('FARBBLITZ').width;
  if (w > fit) size = Math.floor((size * fit) / w);
  g.font = `900 ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = Math.max(6, size * 0.2);
  g.lineJoin = 'round';
  g.strokeStyle = '#1b1d2e';
  g.strokeText('FARBBLITZ', 0, 0);
  g.fillStyle = '#fbf8f2';
  g.fillText('FARBBLITZ', 0, 0);
  g.restore();
  back = texture(cv);
  return back;
}

/** what a played card means, for the big indicator over the piles (null: plain number card) */
export function cardBadge(c: Card): string | null {
  if (c.kind === 'draw2') return '+2';
  if (c.kind === 'wild4') return '+4';
  if (c.kind === 'skip') return '⊘';
  if (c.kind === 'reverse') return '⇄';
  if (c.kind === 'wild') return '★';
  if (c.kind === 'wild4r') return '⇄+4';
  if (c.kind === 'wild6') return '+6';
  if (c.kind === 'wild10') return '+10';
  if (c.kind === 'skipAll') return '⊘⊘';
  if (c.kind === 'discardAll') return '▼';
  if (c.kind === 'roulette') return '◔';
  return null;
}
