// Procedural textures for the attic (no image assets): the painted evening skyline seen through the
// windows, painted beadboard for the knee walls and the darker oak of the exposed timber framing.
// Plaster and floor planks come from the Mensch room (../../room/roomTextures).

import * as THREE from 'three';
import { makeWoodTexture } from '../../textures';
import { rng } from '../../room/kit';
import type { AtticLook } from './theme';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function tex(c: HTMLCanvasElement, srgb = true, aniso = 4) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

/** Warm oak with a walnut tone for rafters, purlins and collar beams. Grain runs along u. */
export function timberTexture() {
  return makeWoodTexture({ base: '#9b6a3f', dark: '#4e2e16', light: '#c48d57', seed: 61, rings: 150, size: 1024 }, 1);
}

/** Scene units covered by one timber texture tile (density for kit `proj`). */
export const TIMBER_TILE = 38;
/** Scene units covered by one beadboard tile (4 boards ≈ 12 cm each). */
export const BEAD_TILE = 15;

/** Painted tongue-and-groove boards (white, tinted by the material): colour map + bump map. */
export function beadboardTextures() {
  const S = 512;
  const boards = 4;
  const bw = S / boards;
  const [c, ctx] = canvas(S, S);
  const [bc, b] = canvas(S / 2, S / 2);
  const r = rng(23);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);
  b.fillStyle = '#a0a0a0';
  b.fillRect(0, 0, S / 2, S / 2);
  for (let i = 0; i < boards; i++) {
    const x = i * bw;
    // per-board tone and faint vertical brush strokes
    ctx.globalAlpha = 0.04 + r() * 0.05;
    ctx.fillStyle = r() > 0.5 ? '#d8d2c6' : '#ffffff';
    ctx.fillRect(x, 0, bw, S);
    for (let k = 0; k < 40; k++) {
      ctx.globalAlpha = 0.03 + r() * 0.04;
      ctx.fillStyle = r() > 0.5 ? '#cfc8bb' : '#ffffff';
      ctx.fillRect(x + r() * bw, 0, 1 + r() * 2, S);
    }
    ctx.globalAlpha = 1;
    // groove at the board edge with a soft bevel either side
    const g = ctx.createLinearGradient(x - 6, 0, x + 6, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.35, 'rgba(120,110,95,0.35)');
    g.addColorStop(0.5, 'rgba(60,52,42,0.85)');
    g.addColorStop(0.65, 'rgba(120,110,95,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 6, 0, 12, S);
    if (x === 0) {
      ctx.save();
      ctx.translate(S, 0);
      ctx.fillRect(-6, 0, 12, S);
      ctx.restore();
    }
    // centre bead line
    ctx.fillStyle = 'rgba(90,80,66,0.35)';
    ctx.fillRect(x + bw / 2 - 1, 0, 2, S);
    // bump: groove dark, bead line slightly dark
    b.fillStyle = '#202020';
    b.fillRect(x / 2 - 2, 0, 4, S / 2);
    if (x === 0) b.fillRect(S / 2 - 2, 0, 4, S / 2);
    b.fillStyle = '#707070';
    b.fillRect((x + bw / 2) / 2 - 0.5, 0, 1, S / 2);
  }
  return { map: tex(c, true, 8), bump: tex(bc, false, 4) };
}

/**
 * The view out of the windows: a relaxing evening skyline. Soft sunset gradient, a few clouds,
 * distant hills and three layers of generic building silhouettes with some warm lit windows.
 * u = 0 is the viewer's left (looking out of the -z gable), v = 1 is the top; the horizon sits at
 * HORIZON_V. The top strip (night-blue sky, a few stars) is also used above the roof windows.
 */
export const HORIZON_V = 0.48;

export function skylineTexture(look: AtticLook) {
  const W = 2048;
  const H = 1024;
  const [c, ctx] = canvas(W, H);
  const r = rng(101);
  const hy = H * (1 - HORIZON_V);

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  for (const [o, col] of look.sky) sky.addColorStop(o, col);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, hy + 2);
  ctx.fillStyle = look.sky[look.sky.length - 1][1];
  ctx.fillRect(0, hy, W, H - hy);

  // stars, fading towards the horizon
  for (let i = 0; i < look.stars; i++) {
    const y = Math.pow(r(), 1.6) * hy * 0.45;
    ctx.globalAlpha = (0.25 + r() * 0.6) * (1 - y / (hy * 0.45));
    ctx.fillStyle = '#fff6e6';
    const s = 0.8 + r() * 1.6;
    ctx.fillRect(r() * W, y, s, s);
  }
  ctx.globalAlpha = 1;

  // glow of the sun just below the horizon
  const sx = look.sun.u * W;
  const glow = ctx.createRadialGradient(sx, hy, 0, sx, hy, W * 0.34);
  glow.addColorStop(0, look.sun.color);
  glow.addColorStop(0.35, hexA(look.sun.color, 0.45));
  glow.addColorStop(1, hexA(look.sun.color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, hy + 4);

  // soft streaky clouds, lit from below
  ctx.filter = 'blur(7px)';
  for (let i = 0; i < look.clouds.count; i++) {
    const cx = r() * W;
    const cy = hy * (0.38 + r() * 0.42);
    const cw = 120 + r() * 260;
    const ch = 8 + r() * 14;
    for (let k = 0; k < 4; k++) {
      const ox = (r() - 0.5) * cw * 0.8;
      const oy = (r() - 0.5) * ch;
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = look.clouds.body;
      ellipse(ctx, cx + ox, cy + oy, cw * (0.4 + r() * 0.4), ch);
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = look.clouds.lit;
      ellipse(ctx, cx + ox, cy + oy + ch * 0.55, cw * (0.35 + r() * 0.3), ch * 0.45);
    }
  }
  ctx.filter = 'none';
  ctx.globalAlpha = 1;

  // distant hills
  ctx.fillStyle = look.hills;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(0, hy + 4);
  for (let x = 0; x <= W; x += 8) {
    const y = hy - H * (0.035 + 0.025 * Math.sin(x * 0.0021 + 1.3) + 0.012 * Math.sin(x * 0.0067 + 0.4) + 0.006 * Math.sin(x * 0.019));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, hy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  haze(ctx, W, hy, H * 0.08, look.sky[look.sky.length - 2][1], 0.45);

  // building layers: far (hazy, low), mid (a few towers), near (roofs below the horizon: we look
  // down from the attic, lots of facade and the warm windows)
  const [far, mid, near] = look.city;
  buildings(ctx, r, { W, H, top: [hy - H * 0.075, hy - H * 0.015], color: far, lit: look.windows.lit[0], win: [2, 3], light: look.windows.color, towers: 0.05 });
  haze(ctx, W, hy, H * 0.06, look.sky[look.sky.length - 2][1], 0.35);
  buildings(ctx, r, { W, H, top: [hy - H * 0.13, hy + H * 0.01], color: mid, lit: look.windows.lit[1], win: [3, 5], light: look.windows.color, towers: 0.12 });
  haze(ctx, W, hy + H * 0.03, H * 0.08, look.sky[look.sky.length - 3][1], 0.18);
  buildings(ctx, r, { W, H, top: [hy + H * 0.05, hy + H * 0.16], color: near, lit: look.windows.lit[2], win: [6, 9], light: look.windows.color, towers: 0.04 });

  // street-level glow and dark tree tops in the foreground
  const street = ctx.createLinearGradient(0, H * 0.78, 0, H);
  street.addColorStop(0, hexA(look.windows.color, 0));
  street.addColorStop(1, hexA(look.windows.color, 0.18));
  ctx.fillStyle = street;
  ctx.fillRect(0, H * 0.78, W, H * 0.22);
  ctx.filter = 'blur(2px)';
  for (let i = 0; i < 170; i++) {
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = r() > 0.5 ? '#1a1d1f' : '#22261f';
    const x = r() * W;
    const y = H * (0.86 + r() * 0.16);
    ctx.beginPath();
    ctx.arc(x, y, 14 + r() * 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  ctx.globalAlpha = 1;

  const t = tex(c, true, 4);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** '#rrggbb' + alpha -> rgba() */
function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Atmospheric haze band rising from y (fades upwards and downwards). */
function haze(ctx: CanvasRenderingContext2D, W: number, y: number, h: number, color: string, a: number) {
  const g = ctx.createLinearGradient(0, y - h, 0, y + h * 0.6);
  g.addColorStop(0, hexA(color, 0));
  g.addColorStop(0.6, hexA(color, a));
  g.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, y - h, W, h * 1.6);
}

interface LayerOptions {
  W: number;
  H: number;
  /** range of roof heights (canvas y) */
  top: [number, number];
  color: string;
  /** share of lit windows */
  lit: number;
  /** window size in px */
  win: [number, number];
  light: string;
  /** chance of a tall tower */
  towers: number;
}

function buildings(ctx: CanvasRenderingContext2D, r: () => number, o: LayerOptions) {
  const { W, H, win } = o;
  let x = -20;
  while (x < W + 20) {
    const bw = win[0] * (6 + Math.floor(r() * 14));
    const tower = r() < o.towers;
    let top = o.top[0] + r() * (o.top[1] - o.top[0]);
    if (tower) top -= H * (0.04 + r() * 0.06);
    ctx.fillStyle = o.color;
    ctx.fillRect(x, top, bw, H - top);
    // roof shapes: flat, pitched, stepped, a small dome or an antenna
    const kind = r();
    if (kind < 0.22) {
      ctx.beginPath();
      ctx.moveTo(x - 1, top + 1);
      ctx.lineTo(x + bw / 2, top - bw * (0.18 + r() * 0.2));
      ctx.lineTo(x + bw + 1, top + 1);
      ctx.fill();
    } else if (kind < 0.4) {
      const sw = bw * (0.4 + r() * 0.3);
      ctx.fillRect(x + (bw - sw) * r(), top - win[1] * (2 + r() * 4), sw, win[1] * 6);
    } else if (kind < 0.47) {
      ctx.beginPath();
      ctx.arc(x + bw / 2, top, bw * 0.22, Math.PI, 0);
      ctx.fill();
    } else if (kind < 0.58) {
      ctx.fillRect(x + bw * (0.2 + r() * 0.6), top - win[1] * (3 + r() * 6), Math.max(1, win[0] * 0.4), win[1] * 8);
    }
    // windows in a loose grid
    const cols = Math.max(1, Math.floor(bw / (win[0] * 2.4)));
    const gapX = bw / cols;
    for (let row = 0; ; row++) {
      const wy = top + win[1] * 1.6 + row * win[1] * 2.2;
      if (wy > H) break;
      for (let k = 0; k < cols; k++) {
        if (r() > o.lit) continue;
        ctx.globalAlpha = 0.55 + r() * 0.45;
        ctx.fillStyle = r() > 0.25 ? o.light : '#ffe9c0';
        ctx.fillRect(x + k * gapX + (gapX - win[0]) / 2, wy, win[0], win[1]);
      }
    }
    ctx.globalAlpha = 1;
    x += bw + (r() < 0.3 ? win[0] * (1 + r() * 4) : 0);
  }
}
