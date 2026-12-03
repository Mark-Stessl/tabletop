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

export function faceTexture(c: Card): THREE.CanvasTexture {
  const key = cardKey(c);
  let t = faces.get(key);
  if (t) return t;
  const [cv, g] = canvas();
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
  symbol(g, c, W / 2, H / 2, 120, wild ? '#22232b' : base, wild ? null : dark);
  if (wild && (c.kind === 'wild4' || c.kind === 'wild6' || c.kind === 'wild10')) {
    // little colour star in a corner of the badge
    symbol(g, { ...c, kind: 'wild' }, W / 2 + 44, H / 2 + 62, 52, '#fff', '#fbf8f2');
  }
  if (c.kind === 'wild4r') {
    // the reverse arrows under the +4
    symbol(g, { ...c, kind: 'reverse' }, W / 2 + 40, H / 2 + 60, 54, '#22232b', null);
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
