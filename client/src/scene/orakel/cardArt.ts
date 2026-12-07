// Canvas textures for Orakel: placeholder card faces (same design as ui/orakel/OrCard), the card back,
// the seat medallions on the table rim and the starry sky behind the tower window. Cached per key.

import * as THREE from 'three';
import { orakel } from '@tabletop/shared';
import { GLYPH_FILLED, GLYPH_PATHS, SIGN_COLOR, SUIT_COLOR, SUIT_GLYPH, type OrSuit } from '../../ui/orakel/OrIcons';

const cache = new Map<string, THREE.CanvasTexture>();
const W = 256;
const H = 358;

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function finish(key: string, c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** draws one of the 24×24 glyphs centred at (x, y), `size` px tall */
export function drawGlyph(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, color: string) {
  const d = GLYPH_PATHS[name] ?? GLYPH_PATHS.star!;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  if (GLYPH_FILLED[name] ?? true) ctx.fill(new Path2D(d));
  else {
    const [disc, ...rest] = d.split('M').filter(Boolean).map((p) => 'M' + p);
    ctx.fill(new Path2D(disc));
    ctx.stroke(new Path2D(rest.join(' ')));
  }
  ctx.restore();
}

function drawOrb(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#e4f2ff');
  g.addColorStop(0.45, '#5b9cf2');
  g.addColorStop(1, '#14306a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.3);
  ctx.strokeStyle = '#e9c77b';
  ctx.lineWidth = r * 0.12;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.65, r * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawCap(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x - s / 2, y - s / 2);
  ctx.scale(s / 32, s / 32);
  ctx.fillStyle = color;
  ctx.fill(new Path2D('M5 24c2-8 4-14 3-19 3 3 6 8 8 12 2-4 5-9 8-12-1 5 1 11 3 19Z'));
  ctx.beginPath();
  ctx.arc(8, 4.5, 2, 0, Math.PI * 2);
  ctx.arc(24, 4.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(4, 24, 24, 3.6);
  ctx.restore();
}

/** shared frame: dark night card, coloured inner border, gold edge */
function frame(ctx: CanvasRenderingContext2D, col: string) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1d2a52');
  g.addColorStop(1, '#0f1733');
  roundRect(ctx, 0, 0, W, H, 22);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#d6b169';
  ctx.stroke();
  roundRect(ctx, 14, 14, W - 28, H - 28, 14);
  ctx.lineWidth = 4;
  ctx.strokeStyle = col;
  ctx.stroke();
  // soft glow of the suit colour in the middle
  const rg = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.7);
  rg.addColorStop(0, col + '55');
  rg.addColorStop(1, col + '00');
  ctx.fillStyle = rg;
  ctx.fillRect(14, 14, W - 28, H - 28);
}

export function cardFace(c: orakel.Card): THREE.CanvasTexture {
  const key = `face:${c.id}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [cv, ctx] = canvas(W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (c.rank === orakel.ORAKEL) {
    frame(ctx, '#9fc4ff');
    drawOrb(ctx, W / 2, H * 0.44, 58);
    ctx.fillStyle = '#e9d9a8';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText('ORAKEL', W / 2, H * 0.8);
  } else if (c.rank === orakel.NARR) {
    frame(ctx, '#d9b8ff');
    drawCap(ctx, W / 2, H * 0.44, 120, '#d9b8ff');
    ctx.fillStyle = '#e9d9a8';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText('NARR', W / 2, H * 0.8);
  } else {
    const suit = c.suit as OrSuit;
    const col = SUIT_COLOR[suit];
    frame(ctx, col);
    ctx.fillStyle = col;
    ctx.font = '800 150px Georgia, serif';
    ctx.fillText(String(c.rank), W / 2, H * 0.47);
    drawGlyph(ctx, SUIT_GLYPH[suit], W / 2, H * 0.8, 64, col);
    // corners
    ctx.font = '800 40px Georgia, serif';
    ctx.fillText(String(c.rank), 42, 46);
    drawGlyph(ctx, SUIT_GLYPH[suit], 42, 86, 28, col);
    ctx.save();
    ctx.translate(W, H);
    ctx.rotate(Math.PI);
    ctx.fillText(String(c.rank), 42, 46);
    drawGlyph(ctx, SUIT_GLYPH[suit], 42, 86, 28, col);
    ctx.restore();
  }
  return finish(key, cv);
}

export function cardBack(): THREE.CanvasTexture {
  const hit = cache.get('back');
  if (hit) return hit;
  const [cv, ctx] = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1b2b5e');
  g.addColorStop(1, '#0c1430');
  roundRect(ctx, 0, 0, W, H, 22);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#d6b169';
  ctx.stroke();
  roundRect(ctx, 20, 20, W - 40, H - 40, 12);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // compass star + ring
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 70, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.stroke();
  drawGlyph(ctx, 'star', W / 2, H / 2, 120, '#e3bf6f');
  // tiny stars
  let x = 99;
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = '#e9d9a8';
  for (let i = 0; i < 26; i++) {
    ctx.globalAlpha = 0.3 + rnd() * 0.5;
    ctx.beginPath();
    ctx.arc(30 + rnd() * (W - 60), 30 + rnd() * (H - 60), 0.8 + rnd() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return finish('back', cv);
}

/** round medallion with a sky sign, set into the table rim at each seat */
export function medallion(sign: string): THREE.CanvasTexture {
  const key = `med:${sign}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [cv, ctx] = canvas(128, 128);
  ctx.fillStyle = '#0d1530';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#d6b169';
  ctx.stroke();
  drawGlyph(ctx, sign, 64, 64, 70, SIGN_COLOR[sign] ?? '#fff');
  return finish(key, cv);
}

/** night sky with stars and distant hills, for the arched window */
export function skyTexture(): THREE.CanvasTexture {
  const hit = cache.get('sky');
  if (hit) return hit;
  const [cv, ctx] = canvas(512, 768);
  const g = ctx.createLinearGradient(0, 0, 0, 768);
  g.addColorStop(0, '#060b24');
  g.addColorStop(0.7, '#14246a');
  g.addColorStop(1, '#2b3f93');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 768);
  let x = 7;
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 220; i++) {
    ctx.globalAlpha = 0.25 + rnd() * 0.75;
    ctx.beginPath();
    ctx.arc(rnd() * 512, rnd() * 620, 0.5 + rnd() * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0d1640';
  ctx.beginPath();
  ctx.moveTo(0, 768);
  for (let i = 0; i <= 8; i++) ctx.lineTo(i * 64, 690 - Math.sin(i * 1.7) * 30 - (i % 3) * 12);
  ctx.lineTo(512, 768);
  ctx.fill();
  return finish('sky', cv);
}

/** a hanging banner with a gold sign */
export function bannerTexture(color: string, sign: string): THREE.CanvasTexture {
  const key = `banner:${color}:${sign}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [cv, ctx] = canvas(128, 320);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(128, 0);
  ctx.lineTo(128, 250);
  ctx.lineTo(64, 316);
  ctx.lineTo(0, 250);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#d6b169';
  ctx.stroke();
  drawGlyph(ctx, sign, 64, 130, 80, '#e3bf6f');
  return finish(key, cv);
}
