// Procedural print of the Stadtgold board (no image assets): the 40 spaces with colour bars, names in
// the chosen language, prices in Taler, hand-drawn icons, the four corners, and the centre with the
// Stadtgold emblem and the two card-deck spots.
//
// The canvas is drawn in world units (see ./geometry.ts): canvas x = world x, canvas y = world z, the
// origin is the board centre. With the print plane lying flat (rotated -90 deg around X) the canvas
// top maps to -z, so the bottom row reads upright for the default viewer on +z.

import * as THREE from 'three';
import type { stadtgold } from '@tabletop/shared';
import * as G from './geometry';

// the print is laid out in the original board units (G.BOARD_K = 1); the texture is stretched
const K = G.BOARD_K;
const COLOR_BAR = G.COLOR_BAR / K;
const CORNER = G.CORNER / K;
const HALF = G.HALF / K;
const INNER_HALF = G.INNER_HALF / K;
const JAIL_CELL = G.JAIL_CELL / K;
const PLAQUE_DEPTH = G.PLAQUE_DEPTH / K;
const PLAQUE_INSET = G.PLAQUE_INSET / K;
const PRINT_SIZE = G.PRINT_SIZE / K;
const SPACE_W = G.SPACE_W / K;
const VISIT_STRIP = G.VISIT_STRIP / K;
const DECK_SPOTS = {
  chance: { ...G.DECK_SPOTS.chance, x: G.DECK_SPOTS.chance.x / K, z: G.DECK_SPOTS.chance.z / K },
  community: { ...G.DECK_SPOTS.community, x: G.DECK_SPOTS.community.x / K, z: G.DECK_SPOTS.community.z / K },
};
function spaceRect(i: number) {
  const r = G.spaceRect(i);
  return { ...r, cx: r.cx / K, cz: r.cz / K, w: r.w / K, d: r.d / K };
}
import type { SgLang } from './contract';

type Ctx = CanvasRenderingContext2D;

const TALER = '\uE000';
const SANS = "Taler, 'Inter Variable', Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const SERIF = "Taler, 'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";

const PAPER = '#f3ead3';
const INK = '#2a2018';
const LINE = '#3b2d1f';
const GOLD_DARK = '#8a6412';
const ACCENT = '#c0392b';
const CHANCE_COLOR = '#d9822b';
const COMMUNITY_COLOR = '#2f7f8f';

/** Deterministic PRNG so the paper grain looks the same every load. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shade(hex: string, f: number): string {
  const c = new THREE.Color(hex);
  if (f < 1) c.multiplyScalar(f);
  else c.lerp(new THREE.Color('#ffffff'), Math.min(1, f - 1));
  return `#${c.getHexString()}`;
}

/** Canvas with world-unit drawing helpers. */
class Painter {
  readonly k: number;
  constructor(readonly ctx: Ctx, size: number) {
    this.k = size / PRINT_SIZE;
    ctx.setTransform(this.k, 0, 0, this.k, size / 2, size / 2);
  }

  font(size: number, weight = 700, family = SANS, style = '') {
    return `${style ? `${style} ` : ''}${weight} ${Math.max(1, size * this.k).toFixed(2)}px ${family}`;
  }

  measure(text: string, size: number, weight = 700, family = SANS): number {
    const { ctx } = this;
    ctx.save();
    ctx.font = this.font(size, weight, family);
    const w = ctx.measureText(text).width / this.k;
    ctx.restore();
    return w;
  }

  /** text in world units; drawn at pixel scale so glyphs are hinted crisply */
  text(
    text: string,
    x: number,
    y: number,
    size: number,
    o: { weight?: number; family?: string; color?: string; align?: CanvasTextAlign; maxWidth?: number; stroke?: string; strokeWidth?: number; style?: string } = {},
  ) {
    const { ctx, k } = this;
    ctx.save();
    ctx.scale(1 / k, 1 / k);
    ctx.font = this.font(size, o.weight ?? 700, o.family ?? SANS, o.style ?? '');
    ctx.textAlign = o.align ?? 'center';
    ctx.textBaseline = 'middle';
    const mw = o.maxWidth != null ? o.maxWidth * k : undefined;
    if (o.stroke) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = o.stroke;
      ctx.lineWidth = (o.strokeWidth ?? 0.04) * k;
      ctx.strokeText(text, x * k, y * k, mw);
    }
    ctx.fillStyle = o.color ?? INK;
    ctx.fillText(text, x * k, y * k, mw);
    ctx.restore();
  }
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ---------- text layout ----------

const SUFFIXES = ['straße', 'strasse', 'platz', 'markt', 'gasse', 'allee', 'terrasse', 'bahnhof', 'garten', 'ufer', 'turm', 'werk', 'hof', 'weg', 'park', 'kai'];

/** Break a single long word before a known German suffix ("Glockenturm-" / "straße"). */
function splitWord(word: string): [string, string] | null {
  const low = word.toLowerCase();
  for (const s of SUFFIXES) {
    if (low.endsWith(s) && low.length - s.length >= 3) return [`${word.slice(0, word.length - s.length)}-`, word.slice(word.length - s.length)];
  }
  return null;
}

/**
 * Wrap `text` into at most 3 lines that fit `maxW` at `size` (shrinking down to 78%); the final
 * fallback condenses the glyphs (fillText maxWidth).
 */
function layoutLines(p: Painter, text: string, maxW: number, size: number): { lines: string[]; size: number } {
  const words = text.split(/\s+/).filter(Boolean);
  for (const f of [1, 0.9, 0.82, 0.78]) {
    const s = size * f;
    const fits = (t: string) => p.measure(t, s) <= maxW;
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (fits(t)) cur = t;
      else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    if (lines.every(fits) && lines.length <= 3) return { lines, size: s };
  }
  // break long compound words
  const s = size * 0.84;
  const out: string[] = [];
  for (const w of words) {
    if (p.measure(w, s) > maxW) {
      const sp = splitWord(w);
      if (sp) out.push(...sp);
      else out.push(w);
    } else out.push(w);
  }
  return { lines: out.slice(0, 3), size: s };
}

function drawLines(p: Painter, lines: string[], x: number, yTop: number, size: number, maxW: number, color = INK) {
  const lh = size * 1.12;
  lines.forEach((l, i) => p.text(l, x, yTop + lh * (i + 0.5), size, { maxWidth: maxW, color }));
  return yTop + lh * lines.length;
}

// ---------- icons (centred at 0,0, roughly unit radius r) ----------

function iconTrain(ctx: Ctx, r: number) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#3a3f4b';
  roundRect(ctx, -r * 0.62, -r * 0.85, r * 1.24, r * 1.45, r * 0.32);
  ctx.fill();
  ctx.fillStyle = '#cfe3f0';
  roundRect(ctx, -r * 0.45, -r * 0.66, r * 0.9, r * 0.5, r * 0.1);
  ctx.fill();
  ctx.fillStyle = '#f5d76e';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sx * r * 0.32, r * 0.22, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-r * 0.62, -r * 0.05, r * 1.24, r * 0.09);
  // rails
  ctx.strokeStyle = '#3a3f4b';
  ctx.lineWidth = r * 0.1;
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, r * 0.6);
  ctx.lineTo(-r * 0.75, r * 0.98);
  ctx.moveTo(r * 0.45, r * 0.6);
  ctx.lineTo(r * 0.75, r * 0.98);
  ctx.stroke();
  ctx.restore();
}

function iconBolt(ctx: Ctx, r: number) {
  ctx.save();
  ctx.fillStyle = '#f2c230';
  ctx.strokeStyle = '#7a5a10';
  ctx.lineWidth = r * 0.08;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(r * 0.18, -r);
  ctx.lineTo(-r * 0.55, r * 0.12);
  ctx.lineTo(-r * 0.02, r * 0.12);
  ctx.lineTo(-r * 0.22, r);
  ctx.lineTo(r * 0.58, -r * 0.18);
  ctx.lineTo(r * 0.04, -r * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function iconDrop(ctx: Ctx, r: number) {
  ctx.save();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, '#7cc6e8');
  g.addColorStop(1, '#1f6fa3');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#174d72';
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.25, -r * 0.45, r * 0.72, -r * 0.05, r * 0.72, r * 0.32);
  ctx.arc(0, r * 0.32, r * 0.72, 0, Math.PI);
  ctx.bezierCurveTo(-r * 0.72, -r * 0.05, -r * 0.25, -r * 0.45, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, r * 0.3, r * 0.1, r * 0.22, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function iconQuestion(p: Painter, r: number, color = CHANCE_COLOR) {
  const { ctx } = p;
  ctx.save();
  ctx.fillStyle = shade(color, 1.75);
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  p.text('?', 0, r * 0.08, r * 1.55, { family: SERIF, weight: 800, color, stroke: shade(color, 0.6), strokeWidth: r * 0.05 });
}

function iconChest(ctx: Ctx, r: number) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#4a2e14';
  ctx.lineWidth = r * 0.08;
  // body
  ctx.fillStyle = '#a5672f';
  roundRect(ctx, -r, -r * 0.1, r * 2, r * 0.95, r * 0.1);
  ctx.fill();
  ctx.stroke();
  // lid
  ctx.fillStyle = '#c07a3a';
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.1);
  ctx.lineTo(-r, -r * 0.35);
  ctx.quadraticCurveTo(0, -r * 1.05, r, -r * 0.35);
  ctx.lineTo(r, -r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // gold bands + lock
  ctx.fillStyle = '#e9c46a';
  for (const x of [-0.62, 0.5]) ctx.fillRect(x * r, -r * 0.62, r * 0.12, r * 1.45);
  roundRect(ctx, -r * 0.17, -r * 0.22, r * 0.34, r * 0.36, r * 0.06);
  ctx.fill();
  ctx.stroke();
  // coins peeking out
  ctx.fillStyle = '#f2cf5b';
  for (const [x, y] of [[-0.3, -0.62], [0.05, -0.72], [0.32, -0.6]]) {
    ctx.beginPath();
    ctx.ellipse(x * r, y * r, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function iconCoin(p: Painter, r: number) {
  const { ctx } = p;
  ctx.save();
  for (let i = 2; i >= 0; i--) {
    const y = i * r * 0.22;
    ctx.fillStyle = i === 0 ? '#f0c94c' : '#d6a62a';
    ctx.strokeStyle = GOLD_DARK;
    ctx.lineWidth = r * 0.06;
    ctx.beginPath();
    ctx.ellipse(0, y, r * 0.85, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  p.text(TALER, 0, 0, r * 0.75, { family: SERIF, weight: 800, color: GOLD_DARK });
}

function iconCup(ctx: Ctx, r: number) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a2e14';
  ctx.lineWidth = r * 0.08;
  // saucer
  ctx.fillStyle = '#e8e1d0';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.72, r * 0.95, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // cup
  ctx.fillStyle = '#c8553d';
  ctx.beginPath();
  ctx.moveTo(-r * 0.62, -r * 0.1);
  ctx.lineTo(r * 0.62, -r * 0.1);
  ctx.quadraticCurveTo(r * 0.6, r * 0.62, 0, r * 0.66);
  ctx.quadraticCurveTo(-r * 0.6, r * 0.62, -r * 0.62, -r * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.72, r * 0.18, r * 0.2, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  // steam
  ctx.strokeStyle = 'rgba(90,70,50,0.55)';
  for (const x of [-0.25, 0.05, 0.35]) {
    ctx.beginPath();
    ctx.moveTo(x * r, -r * 0.25);
    ctx.bezierCurveTo((x - 0.18) * r, -r * 0.5, (x + 0.18) * r, -r * 0.65, x * r, -r * 0.95);
    ctx.stroke();
  }
  ctx.restore();
}

function iconTower(ctx: Ctx, r: number) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#3b2d1f';
  ctx.lineWidth = r * 0.07;
  ctx.fillStyle = '#9c9488';
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, r);
  ctx.lineTo(-r * 0.42, -r * 0.55);
  for (let i = 0; i < 4; i++) {
    const x0 = -r * 0.42 + (i * r * 0.84) / 4;
    const x1 = x0 + (r * 0.84) / 8;
    ctx.lineTo(x0, -r * 0.8);
    ctx.lineTo(x1, -r * 0.8);
    ctx.lineTo(x1, -r * 0.62);
    ctx.lineTo(x1 + (r * 0.84) / 8, -r * 0.62);
  }
  ctx.lineTo(r * 0.42, -r * 0.8);
  ctx.lineTo(r * 0.42, -r * 0.55);
  ctx.lineTo(r * 0.5, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // barred window
  ctx.fillStyle = '#2a2018';
  roundRect(ctx, -r * 0.2, -r * 0.3, r * 0.4, r * 0.5, r * 0.18);
  ctx.fill();
  ctx.strokeStyle = '#d8d2c4';
  ctx.lineWidth = r * 0.05;
  for (const x of [-0.08, 0.08]) {
    ctx.beginPath();
    ctx.moveTo(x * r, -r * 0.26);
    ctx.lineTo(x * r, r * 0.18);
    ctx.stroke();
  }
  ctx.restore();
}

function arrow(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, color: string) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(a);
  ctx.fillStyle = color;
  ctx.strokeStyle = shade(color, 0.55);
  ctx.lineWidth = w * 0.12;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -w * 0.3);
  ctx.lineTo(len - w * 1.1, -w * 0.3);
  ctx.lineTo(len - w * 1.1, -w * 0.75);
  ctx.lineTo(len, 0);
  ctx.lineTo(len - w * 1.1, w * 0.75);
  ctx.lineTo(len - w * 1.1, w * 0.3);
  ctx.lineTo(0, w * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ---------- spaces ----------

interface Labels {
  pay: string;
  collect: (n: number) => string;
  visiting: string[];
  jail: string;
  chanceDeck: string;
  communityDeck: string;
  tagline: string;
}

function labels(lang: SgLang, board: stadtgold.Board): Labels {
  const jailName = board.spaces[board.jailIndex]?.name[lang] ?? '';
  const [jail, visit] = jailName.includes('/') ? jailName.split('/').map((s) => s.trim()) : [jailName, lang === 'de' ? 'Zu Besuch' : 'Just Visiting'];
  const vw = visit.split(/\s+/);
  const chance = board.spaces.find((s) => s.kind === 'chance')?.name[lang] ?? 'Zufall';
  const community = board.spaces.find((s) => s.kind === 'community')?.name[lang] ?? 'Gemeinschaft';
  return lang === 'de'
    ? {
        pay: 'Zahle',
        collect: (n) => `Ziehe ${n} T ein`,
        visiting: vw.length > 1 ? [vw[0], vw.slice(1).join(' ')] : ['', visit],
        jail,
        chanceDeck: chance,
        communityDeck: community,
        tagline: 'Das Spiel um die goldene Stadt',
      }
    : {
        pay: 'Pay',
        collect: (n) => `Collect ${n} ${TALER}`,
        visiting: vw.length > 1 ? [vw[0], vw.slice(1).join(' ')] : ['', visit],
        jail,
        chanceDeck: chance,
        communityDeck: community,
        tagline: 'The game of the golden city',
      };
}

/** Rotate the canvas so local "up" points to the board centre (text reads from outside). */
function faceInward(ctx: Ctx, ix: number, iz: number) {
  ctx.rotate(Math.atan2(ix, -iz));
}

function drawSideSpace(p: Painter, space: stadtgold.Space, lang: SgLang, L: Labels) {
  const { ctx } = p;
  const r = spaceRect(space.index);
  const w = r.w;
  const d = r.d;
  const top = -d / 2;
  const bottom = d / 2;
  const maxW = w - 0.14;
  ctx.save();
  ctx.translate(r.cx, r.cz);
  ctx.rotate(-r.yaw);

  const name = space.name[lang];
  const priceY = bottom - PLAQUE_INSET - PLAQUE_DEPTH - 0.17;
  const price = (n: number) => p.text(`${n} ${TALER}`, 0, priceY, 0.19, { weight: 700, color: INK });

  switch (space.kind) {
    case 'property': {
      const g = ctx.createLinearGradient(0, top, 0, top + COLOR_BAR);
      g.addColorStop(0, shade(space.color, 1.18));
      g.addColorStop(1, space.color);
      ctx.fillStyle = g;
      ctx.fillRect(-w / 2, top, w, COLOR_BAR);
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.moveTo(-w / 2, top + COLOR_BAR);
      ctx.lineTo(w / 2, top + COLOR_BAR);
      ctx.stroke();
      const { lines, size } = layoutLines(p, name.toUpperCase(), maxW, 0.165);
      drawLines(p, lines, 0, top + COLOR_BAR + 0.12, size, maxW);
      price(space.price);
      break;
    }
    case 'station': {
      const { lines, size } = layoutLines(p, name.toUpperCase(), maxW, 0.155);
      const y = drawLines(p, lines, 0, top + 0.12, size, maxW);
      ctx.save();
      ctx.translate(0, (y + priceY) / 2);
      iconTrain(ctx, 0.36);
      ctx.restore();
      price(space.price);
      break;
    }
    case 'utility': {
      const { lines, size } = layoutLines(p, name.toUpperCase(), maxW, 0.155);
      const y = drawLines(p, lines, 0, top + 0.12, size, maxW);
      ctx.save();
      ctx.translate(0, (y + priceY) / 2);
      if (/wasser|water/i.test(`${space.name.de} ${space.name.en}`)) iconDrop(ctx, 0.36);
      else iconBolt(ctx, 0.38);
      ctx.restore();
      price(space.price);
      break;
    }
    case 'chance': {
      const { lines, size } = layoutLines(p, name.toUpperCase(), maxW, 0.17);
      drawLines(p, lines, 0, top + 0.16, size, maxW, shade(CHANCE_COLOR, 0.7));
      ctx.save();
      ctx.translate(0, 0.25);
      iconQuestion(p, 0.42);
      ctx.restore();
      break;
    }
    case 'community': {
      const { lines, size } = layoutLines(p, name.toUpperCase(), maxW, 0.15);
      drawLines(p, lines, 0, top + 0.16, size, maxW, shade(COMMUNITY_COLOR, 0.8));
      ctx.save();
      ctx.translate(0, 0.3);
      iconChest(ctx, 0.4);
      ctx.restore();
      break;
    }
    case 'tax': {
      const { lines, size } = layoutLines(p, name.toUpperCase(), maxW, 0.15);
      const y = drawLines(p, lines, 0, top + 0.16, size, maxW);
      ctx.save();
      ctx.translate(0, (y + priceY) / 2 - 0.02);
      iconCoin(p, 0.34);
      ctx.restore();
      p.text(`${L.pay} ${space.amount} ${TALER}`, 0, priceY, 0.15, { maxWidth: maxW });
      break;
    }
    default:
      p.text(name, 0, 0, 0.15, { maxWidth: maxW });
  }
  ctx.restore();
}

function drawCorner(p: Painter, space: stadtgold.Space, lang: SgLang, L: Labels, goSalary: number) {
  const { ctx } = p;
  const r = spaceRect(space.index);
  const c = CORNER;
  const sx = Math.sign(r.cx);
  const sz = Math.sign(r.cz);
  const ix = -sx * Math.SQRT1_2;
  const iz = -sz * Math.SQRT1_2;
  const name = space.name[lang];
  // Start, the camp and the police station are 3D models on the board that cover their corner and carry
  // their own signs: printed words there only peeked out at the models' edges. The jail keeps its strips.
  if (space.kind !== 'jail') return;
  ctx.save();
  ctx.translate(r.cx, r.cz);

  switch (space.kind) {
    case 'jail': {
      const v = VISIT_STRIP;
      const j = JAIL_CELL;
      // cell (inner square)
      const x0 = sx > 0 ? c / 2 - v - j : -c / 2 + v;
      const z0 = sz > 0 ? c / 2 - v - j : -c / 2 + v;
      ctx.fillStyle = '#e2a14a';
      ctx.fillRect(x0, z0, j, j);
      ctx.fillStyle = 'rgba(60,35,10,0.18)';
      ctx.fillRect(x0 + 0.12, z0 + 0.12, j - 0.24, j - 0.24);
      ctx.strokeStyle = '#3b2d1f';
      ctx.lineWidth = 0.045;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(x0 + (i * j) / 6, z0 + 0.12);
        ctx.lineTo(x0 + (i * j) / 6, z0 + j - 0.12);
        ctx.stroke();
      }
      ctx.lineWidth = 0.03;
      ctx.strokeRect(x0, z0, j, j);
      ctx.save();
      ctx.translate(x0 + j / 2, z0 + j / 2);
      faceInward(ctx, ix, iz);
      ctx.fillStyle = 'rgba(243,234,211,0.92)';
      roundRect(ctx, -0.62, -0.17, 1.24, 0.34, 0.08);
      ctx.fill();
      p.text(L.jail.toUpperCase(), 0, 0, 0.15, { maxWidth: 1.15, weight: 800 });
      ctx.restore();
      // "just / visiting" along the two outer strips
      const [w1, w2] = L.visiting;
      const stripX = sx * (c / 2 - v / 2);
      const stripZ = sz * (c / 2 - v / 2);
      // strip along the x edge (side 1 for the jail corner): reads from the left side
      ctx.save();
      ctx.translate(stripX, -sz * (v / 2));
      faceInward(ctx, -sx, 0);
      if (w1) p.text(w1.toUpperCase(), 0, 0, 0.17, { maxWidth: c - v - 0.2, weight: 800 });
      ctx.restore();
      ctx.save();
      ctx.translate(-sx * (v / 2), stripZ);
      faceInward(ctx, 0, -sz);
      p.text(w2.toUpperCase(), 0, 0, 0.17, { maxWidth: c - v - 0.2, weight: 800 });
      ctx.restore();
      break;
    }
    default:
      p.text(name, 0, 0, 0.2, { maxWidth: 1.8 });
  }
  ctx.restore();
}

// ---------- centre ----------

/** The Stadtgold emblem: a golden coin with a night skyline inside. */
function drawEmblem(ctx: Ctx, r: number) {
  ctx.save();
  // soft shadow
  ctx.fillStyle = 'rgba(80,55,10,0.22)';
  ctx.beginPath();
  ctx.arc(r * 0.04, r * 0.06, r * 1.02, 0, Math.PI * 2);
  ctx.fill();
  // coin rim
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#fbe08a');
  g.addColorStop(0.45, '#d9a52b');
  g.addColorStop(0.7, '#f5d06a');
  g.addColorStop(1, '#a8771a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD_DARK;
  ctx.lineWidth = r * 0.04;
  ctx.stroke();
  // milled ring
  ctx.strokeStyle = 'rgba(122,88,16,0.7)';
  ctx.lineWidth = r * 0.012;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
    ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    ctx.stroke();
  }
  // night sky window
  const ri = r * 0.8;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, ri, 0, Math.PI * 2);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, -ri, 0, ri);
  sky.addColorStop(0, '#16284a');
  sky.addColorStop(0.65, '#2d4f7c');
  sky.addColorStop(1, '#e9a948');
  ctx.fillStyle = sky;
  ctx.fillRect(-ri, -ri, ri * 2, ri * 2);
  // moon + stars
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(ri * 0.45, -ri * 0.5, ri * 0.13, 0, Math.PI * 2);
  ctx.fill();
  const rnd = rng(99);
  for (let i = 0; i < 18; i++) {
    ctx.globalAlpha = 0.5 + rnd() * 0.5;
    ctx.beginPath();
    ctx.arc((rnd() * 2 - 1) * ri * 0.9, -ri * (0.2 + rnd() * 0.7), ri * (0.012 + rnd() * 0.015), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // skyline in gold
  const base = ri * 0.48;
  const sg = ctx.createLinearGradient(0, -ri * 0.6, 0, base);
  sg.addColorStop(0, '#ffe39a');
  sg.addColorStop(1, '#c89120');
  ctx.fillStyle = sg;
  const blocks: [number, number, number][] = [
    [-0.95, 0.22, 0.3], [-0.74, 0.16, 0.52], [-0.58, 0.2, 0.36], [-0.38, 0.14, 0.62],
    [0.18, 0.2, 0.44], [0.38, 0.16, 0.7], [0.54, 0.22, 0.34], [0.76, 0.24, 0.48],
  ];
  for (const [x, w, h] of blocks) ctx.fillRect(x * ri, base - h * ri, w * ri, h * ri + ri);
  // town hall tower with spire
  ctx.fillRect(-0.22 * ri, base - 0.82 * ri, 0.4 * ri, 0.82 * ri + ri);
  ctx.beginPath();
  ctx.moveTo(-0.26 * ri, base - 0.82 * ri);
  ctx.lineTo(-0.02 * ri, base - 1.28 * ri);
  ctx.lineTo(0.22 * ri, base - 0.82 * ri);
  ctx.closePath();
  ctx.fill();
  // dome
  ctx.beginPath();
  ctx.arc(0.58 * ri, base - 0.34 * ri, 0.13 * ri, Math.PI, 0);
  ctx.fill();
  // lit windows
  ctx.fillStyle = '#3a2a0c';
  const wr = rng(7);
  for (const [x, w, h] of blocks) {
    for (let yy = base - h * ri + 0.07 * ri; yy < base - 0.05 * ri; yy += 0.11 * ri) {
      for (let xx = x * ri + 0.04 * ri; xx < (x + w) * ri - 0.06 * ri; xx += 0.08 * ri) {
        if (wr() > 0.45) ctx.fillRect(xx, yy, 0.035 * ri, 0.05 * ri);
      }
    }
  }
  // clock face
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(-0.02 * ri, base - 0.62 * ri, 0.08 * ri, 0, Math.PI * 2);
  ctx.fill();
  // ground / river
  ctx.fillStyle = '#7a5410';
  ctx.fillRect(-ri, base, ri * 2, ri);
  ctx.strokeStyle = 'rgba(255,230,150,0.55)';
  ctx.lineWidth = ri * 0.025;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-ri, base + ri * (0.12 + i * 0.1));
    ctx.bezierCurveTo(-ri * 0.3, base + ri * (0.06 + i * 0.1), ri * 0.3, base + ri * (0.18 + i * 0.1), ri, base + ri * (0.1 + i * 0.1));
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = GOLD_DARK;
  ctx.lineWidth = r * 0.035;
  ctx.beginPath();
  ctx.arc(0, 0, ri, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawDeckSpot(p: Painter, spot: { x: number; z: number; yaw: number; w: number; d: number }, label: string, kind: 'chance' | 'community') {
  const { ctx } = p;
  ctx.save();
  ctx.translate(spot.x, spot.z);
  ctx.rotate(-spot.yaw);
  const color = kind === 'chance' ? CHANCE_COLOR : COMMUNITY_COLOR;
  ctx.fillStyle = 'rgba(120,90,40,0.08)';
  roundRect(ctx, -spot.w / 2, -spot.d / 2, spot.w, spot.d, 0.16);
  ctx.fill();
  ctx.setLineDash([0.12, 0.08]);
  ctx.strokeStyle = shade(color, 0.85);
  ctx.lineWidth = 0.035;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(0, -0.25);
  if (kind === 'chance') iconQuestion(p, 0.45, color);
  else iconChest(ctx, 0.45);
  ctx.restore();
  p.text(label.toUpperCase(), 0, 0.65, 0.2, { weight: 800, color: shade(color, 0.75), maxWidth: spot.w - 0.2 });
  ctx.restore();
}

function drawCentre(p: Painter, L: Labels) {
  const { ctx } = p;
  const e = INNER_HALF;
  // soft panel gradient + faint street map
  const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, e * 1.4);
  g.addColorStop(0, '#f8f0da');
  g.addColorStop(1, '#e7d9b6');
  ctx.fillStyle = g;
  ctx.fillRect(-e, -e, e * 2, e * 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-e, -e, e * 2, e * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(140,100,40,0.07)';
  ctx.lineWidth = 0.05;
  const r = rng(3);
  for (let i = -6; i <= 6; i++) {
    const o = i * 1.05 + (r() - 0.5) * 0.3;
    ctx.beginPath();
    ctx.moveTo(o - e, -e);
    ctx.lineTo(o + e, e);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(o + e, -e);
    ctx.lineTo(o - e, e);
    ctx.stroke();
  }
  // a winding river
  ctx.strokeStyle = 'rgba(70,120,160,0.09)';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.moveTo(-e, e * 0.3);
  ctx.bezierCurveTo(-e * 0.3, e * 0.9, e * 0.2, -e * 0.7, e, -e * 0.2);
  ctx.stroke();
  ctx.restore();
  // double frame
  ctx.strokeStyle = 'rgba(138,100,18,0.55)';
  ctx.lineWidth = 0.03;
  ctx.strokeRect(-e + 0.22, -e + 0.22, (e - 0.22) * 2, (e - 0.22) * 2);
  ctx.lineWidth = 0.012;
  ctx.strokeRect(-e + 0.3, -e + 0.3, (e - 0.3) * 2, (e - 0.3) * 2);

  // logo along the diagonal (bottom-left -> top-right)
  ctx.save();
  ctx.rotate(-Math.PI / 4);
  ctx.save();
  ctx.translate(0, -1.35);
  drawEmblem(ctx, 1.0);
  ctx.restore();
  // wordmark
  const wy = 0.55;
  ctx.save();
  ctx.scale(1 / p.k, 1 / p.k);
  const k = p.k;
  ctx.font = p.font(1.05, 800, SERIF);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const word = 'STADTGOLD';
  ctx.fillStyle = 'rgba(70,45,5,0.35)';
  ctx.fillText(word, 0.05 * k, (wy + 0.06) * k, 7.6 * k);
  const wg = ctx.createLinearGradient(0, (wy - 0.5) * k, 0, (wy + 0.45) * k);
  wg.addColorStop(0, '#fff0b0');
  wg.addColorStop(0.45, '#e2ad34');
  wg.addColorStop(0.55, '#c08a1c');
  wg.addColorStop(1, '#f0c95a');
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#5a3c08';
  ctx.lineWidth = 0.09 * k;
  ctx.strokeText(word, 0, wy * k, 7.6 * k);
  ctx.fillStyle = wg;
  ctx.fillText(word, 0, wy * k, 7.6 * k);
  ctx.restore();
  // ornament lines + tagline
  ctx.strokeStyle = GOLD_DARK;
  ctx.lineWidth = 0.03;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.9, 1.35);
    ctx.lineTo(s * 3.2, 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.75, 1.35, 0.05, 0, Math.PI * 2);
    ctx.fillStyle = GOLD_DARK;
    ctx.fill();
  }
  p.text(L.tagline, 0, 1.75, 0.3, { family: SERIF, weight: 600, style: 'italic', color: '#6b4c12', maxWidth: 6.5 });
  ctx.restore();

  drawDeckSpot(p, DECK_SPOTS.chance, L.chanceDeck, 'chance');
  drawDeckSpot(p, DECK_SPOTS.community, L.communityDeck, 'community');
}

export interface BoardPrintOptions {
  board: stadtgold.Board;
  lang: SgLang;
  size?: number;
  goSalary?: number;
  vienna?: boolean;
}

/** Paint the whole board into a canvas (size x size px). */
export function paintBoard(canvas: HTMLCanvasElement, { board, lang, size = 2048, vienna = false, goSalary = 200 }: BoardPrintOptions) {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const p = new Painter(ctx, size);
  const L = labels(lang, board);

  // paper
  ctx.fillStyle = PAPER;
  ctx.fillRect(-HALF, -HALF, PRINT_SIZE, PRINT_SIZE);
  const r = rng(17);
  ctx.fillStyle = '#8a6a3a';
  for (let i = 0; i < 9000; i++) {
    ctx.globalAlpha = 0.03 + r() * 0.05;
    const s = 0.008 + r() * 0.02;
    ctx.fillRect((r() * 2 - 1) * HALF, (r() * 2 - 1) * HALF, s, s);
  }
  ctx.globalAlpha = 1;

  drawCentre(p, L);
  for (const s of board.spaces) {
    if (vienna && s.index % 10 === 0) {
      const r = spaceRect(s.index);
      ctx.save();
      ctx.translate(r.cx, r.cz);
      ctx.rotate(-r.yaw);
      const start = s.index === 0;
      const prison = s.index === 10;
      const camp = s.index === 20;
      ctx.fillStyle = ['#c39566', '#595e62', '#84b84c', '#9c9993'][s.index / 10];
      ctx.fillRect(-CORNER / 2, -CORNER / 2, CORNER, CORNER);
      // Paving stops at the tile boundary. The walking path is drawn over it.
      if (!camp) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-CORNER / 2, -CORNER / 2, CORNER, CORNER);
        ctx.clip();
        const paving = start ? ['#efdaa7', '#ddbf8a', '#f8eaca'] :
          prison ? ['#787d81', '#6b7176', '#858886'] : ['#b2b5b4', '#d2cfbf', '#c5c6ba'];
        for (let row = 0; row < 17; row++) {
          for (let col = -1; col < 10; col++) {
            ctx.fillStyle = paving[(row * 7 + col * 2 + 3) % 3];
            ctx.fillRect(-CORNER / 2 + (col + (row % 2) / 2) * .221, -CORNER / 2 + row * .132, .212, .124);
          }
        }
        ctx.restore();
      }
      const bands: [number, string][] = start
        ? [[.809, '#15574a'], [.759, '#ffce67'], [.696, '#782238'], [.603, '#eab459'], [.574, '#bc3642']]
        : camp ? [[.72, '#ad946e'], [.655, '#f4dfb6']]
        : prison ? [[.673, '#29303b'], [.636, '#ffba34'], [.57, '#dfd4af']]
        : [[.727, '#f8f6df'], [.671, '#434c59']];
      for (const [width, color] of bands) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-CORNER / 2, 0);
        ctx.lineTo(0, 0);
        ctx.lineTo(0, -CORNER / 2);
        ctx.stroke();
      }
      if (start) {
        ctx.fillStyle = '#ffdb83';
        for (let i = 0; i < 2; i++) {
          ctx.save();
          if (i === 1) { ctx.rotate(Math.PI / 2); ctx.scale(-1, 1); }
          for (const x of i ? [.831, .577, .323] : [-.398, -.194]) {
            ctx.beginPath();
            ctx.moveTo(x + .086, -.132);
            ctx.lineTo(x - .056, 0);
            ctx.lineTo(x + .086, .132);
            ctx.lineTo(x + .008, .132);
            ctx.lineTo(x - .144, 0);
            ctx.lineTo(x + .008, -.132);
            ctx.fill();
          }
          ctx.restore();
        }
      } else if (s.index === 30) {
        ctx.strokeStyle = '#f9efce';
        ctx.lineWidth = .026;
        ctx.setLineDash([.139, .094]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (s.kind === 'jail') {
        p.text(lang === 'de' ? 'ZU BESUCH' : 'VISITING', -.538, 0, .107, { color: '#674d32', maxWidth: .83 });
      }
      ctx.restore();
    } else if (s.index % 10 === 0) drawCorner(p, s, lang, L, goSalary);
    else drawSideSpace(p, s, lang, L);
  }

  // grid lines: outer border, inner border, dividers between side spaces
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.03;
  ctx.strokeRect(-HALF + 0.015, -HALF + 0.015, PRINT_SIZE - 0.03, PRINT_SIZE - 0.03);
  const e = INNER_HALF;
  ctx.strokeRect(-e, -e, e * 2, e * 2);
  ctx.lineWidth = 0.022;
  ctx.beginPath();
  for (let k = 0; k <= 9; k++) {
    const t = e - k * SPACE_W;
    // bottom & top rows (vertical dividers), left & right columns (horizontal dividers)
    ctx.moveTo(t, e);
    ctx.lineTo(t, HALF);
    ctx.moveTo(t, -e);
    ctx.lineTo(t, -HALF);
    ctx.moveTo(-e, t);
    ctx.lineTo(-HALF, t);
    ctx.moveTo(e, t);
    ctx.lineTo(HALF, t);
  }
  ctx.stroke();
}

/** Board print as a texture (sRGB, mipmapped, anisotropic). Dispose when done. */
export function makeBoardTexture(o: BoardPrintOptions, anisotropy = 8): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  paintBoard(c, o);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
