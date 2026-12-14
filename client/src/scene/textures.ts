// Procedural canvas textures (no image assets, works offline): wood grain and the painted board top.

import * as THREE from 'three';
import { COLORS, SIX_COLORS, startOffset } from '@tabletop/shared';
import { HEX_FRAME_R, HEX_PRINT_R, HEX_TRACK, armAngle, hexBase, hexCorners, hexGoal, type Point } from './hex';
import {
  BASE_CELLS,
  BOARD_SIZE,
  GOAL_CELLS,
  PAINT_COLORS,
  TRACK_CELLS,
  viewAzimuth,
} from './layout';

/** Deterministic PRNG so textures look the same every load. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface WoodOptions {
  size?: number;
  base: string;
  dark: string;
  light: string;
  seed?: number;
  rings?: number;
}

/** Paints straight-ish wood grain (horizontal) into a 2D context. */
function paintWood(ctx: CanvasRenderingContext2D, w: number, h: number, o: WoodOptions) {
  const r = rng(o.seed ?? 7);
  ctx.fillStyle = o.base;
  ctx.fillRect(0, 0, w, h);

  // broad colour bands
  for (let i = 0; i < 14; i++) {
    const y = r() * h;
    const bh = (0.04 + r() * 0.12) * h;
    const g = ctx.createLinearGradient(0, y - bh, 0, y + bh);
    const c = r() > 0.5 ? o.dark : o.light;
    g.addColorStop(0, 'transparent');
    g.addColorStop(0.5, c);
    g.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.12 + r() * 0.12;
    ctx.fillStyle = g;
    ctx.fillRect(0, y - bh, w, bh * 2);
  }

  // fine grain lines
  const lines = o.rings ?? 110;
  ctx.strokeStyle = o.dark;
  for (let i = 0; i < lines; i++) {
    const y0 = r() * h;
    const amp = 2 + r() * 10;
    const freq = (0.5 + r() * 2) / w;
    const phase = r() * Math.PI * 2;
    ctx.globalAlpha = 0.05 + r() * 0.16;
    ctx.lineWidth = 0.5 + r() * 1.6;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = y0 + Math.sin(x * freq * Math.PI * 2 + phase) * amp + Math.sin(x * 0.013 + i) * 1.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // pores / speckles
  ctx.fillStyle = o.dark;
  for (let i = 0; i < (w * h) / 900; i++) {
    ctx.globalAlpha = 0.05 + r() * 0.1;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 0.6 + r() * 0.8);
  }
  ctx.globalAlpha = 1;
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

export function makeWoodTexture(o: WoodOptions, repeat = 1): THREE.CanvasTexture {
  const size = o.size ?? 512;
  const [c, ctx] = canvas(size, size);
  paintWood(ctx, size, size, o);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

export const BOARD_WOOD: WoodOptions = { base: '#d9b27a', dark: '#8a5a2b', light: '#f0d3a0', seed: 11 };
export const EDGE_WOOD: WoodOptions = { base: '#a8743f', dark: '#5c3717', light: '#c99559', seed: 23 };
export const TABLE_WOOD: WoodOptions = { base: '#4a2e1c', dark: '#24140b', light: '#6b4428', seed: 5, rings: 160 };

/** Board printed area (plane on top of the board), world units. */
export const PRINT_SIZE = BOARD_SIZE - 0.24;
export const FIELD_RADIUS = 0.37;

export interface BoardTextures {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
}

/** Wood + painted fields + lines, and a matching bump map so the fields read as slightly inlaid. */
export function makeBoardTextures(size = 2048): BoardTextures {
  const k = size / PRINT_SIZE; // px per world unit
  const toPx = ([col, row]: [number, number]): [number, number] => [
    ((col - 5) + PRINT_SIZE / 2) * k,
    ((row - 5) + PRINT_SIZE / 2) * k,
  ];
  const R = FIELD_RADIUS * k;

  const [c, ctx] = canvas(size, size);
  paintWood(ctx, size, size, { ...BOARD_WOOD, rings: 260 });

  // inner frame line
  ctx.strokeStyle = 'rgba(70, 40, 20, 0.55)';
  ctx.lineWidth = 0.03 * k;
  ctx.strokeRect(0.18 * k, 0.18 * k, size - 0.36 * k, size - 0.36 * k);

  // connecting path lines
  ctx.strokeStyle = '#2a1a10';
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 0.07 * k;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  TRACK_CELLS.forEach((cell, i) => {
    const [x, y] = toPx(cell);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.globalAlpha = 1;

  // centre rosette
  {
    const [cx, cy] = toPx([5, 5]);
    // each quadrant faces its colour's goal lane
    const dir: Record<(typeof COLORS)[number], number> = { red: Math.PI, blue: -Math.PI / 2, green: 0, yellow: Math.PI / 2 };
    COLORS.forEach((col) => {
      ctx.fillStyle = PAINT_COLORS[col];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R * 0.95, dir[col] - Math.PI / 4, dir[col] + Math.PI / 4);
      ctx.closePath();
      ctx.fill();
    });
    ctx.strokeStyle = '#2a1a10';
    ctx.lineWidth = 0.05 * k;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.95, 0, Math.PI * 2);
    ctx.stroke();
  }

  const paint = fieldPainter(ctx, k);
  const field = (cell: [number, number], fill: string, ring: string, ringW = 0.06) => paint(toPx(cell), fill, ring, ringW);

  const cream = '#f4ead2';
  const ink = '#2a1a10';

  TRACK_CELLS.forEach((cell, i) => {
    const owner = COLORS.find((col) => startOffset(col) === i);
    if (owner) {
      field(cell, PAINT_COLORS[owner], ink);
      startLetter(ctx, toPx(cell), R, viewAzimuth(owner));
    } else {
      field(cell, cream, ink);
    }
  });

  for (const col of COLORS) {
    for (const cell of GOAL_CELLS[col]) field(cell, PAINT_COLORS[col], ink, 0.05);
    // base area: painted rounded backing square
    const cells = BASE_CELLS[col];
    const xs = cells.map((cc) => toPx(cc)[0]);
    const ys = cells.map((cc) => toPx(cc)[1]);
    const pad = R * 1.35;
    const x0 = Math.min(...xs) - pad;
    const y0 = Math.min(...ys) - pad;
    const w = Math.max(...xs) - Math.min(...xs) + pad * 2;
    const h = Math.max(...ys) - Math.min(...ys) + pad * 2;
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = PAINT_COLORS[col];
    roundRect(ctx, x0, y0, w, h, R * 0.6);
    ctx.fill();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = PAINT_COLORS[col];
    ctx.lineWidth = 0.04 * k;
    roundRect(ctx, x0, y0, w, h, R * 0.6);
    ctx.stroke();
    ctx.globalAlpha = 1;
    for (const cell of cells) field(cell, PAINT_COLORS[col], ink, 0.05);
  }
  const all: Point[] = [...TRACK_CELLS, ...COLORS.flatMap((col) => [...GOAL_CELLS[col], ...BASE_CELLS[col]])];
  return boardTextures(c, k, all.map(toPx));
}

/** the printed face of the hexagon for six, in the same style; the canvas covers its bounding square */
export function makeHexTextures(size = 2048): BoardTextures {
  const S = 2 * HEX_PRINT_R;
  const k = size / S;
  const toPx = ([x, z]: Point): Point => [(x + S / 2) * k, (z + S / 2) * k];
  const R = FIELD_RADIUS * k;
  const ink = '#2a1a10';
  const [c, ctx] = canvas(size, size);
  paintWood(ctx, size, size, { ...BOARD_WOOD, rings: 260 });

  const path = (points: Point[]) => {
    ctx.beginPath();
    points.map(toPx).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  ctx.strokeStyle = 'rgba(70, 40, 20, 0.55)';
  ctx.lineWidth = 0.035 * k;
  path(hexCorners(HEX_FRAME_R));
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 0.07 * k;
  ctx.lineJoin = 'round';
  path(HEX_TRACK);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // centre rosette, one slice towards each goal lane
  const [cx, cy] = toPx([0, 0]);
  SIX_COLORS.forEach((col, i) => {
    const mid = (armAngle(i) * Math.PI) / 180;
    ctx.fillStyle = PAINT_COLORS[col];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 0.8 * k, mid - Math.PI / 6, mid + Math.PI / 6);
    ctx.closePath();
    ctx.fill();
  });
  ctx.strokeStyle = ink;
  ctx.lineWidth = 0.05 * k;
  ctx.beginPath();
  ctx.arc(cx, cy, 0.8 * k, 0, Math.PI * 2);
  ctx.stroke();

  const field = fieldPainter(ctx, k);
  HEX_TRACK.forEach((p, i) => {
    const owner = SIX_COLORS.find((col) => startOffset(col, 6) === i);
    field(toPx(p), owner ? PAINT_COLORS[owner] : '#f4ead2', ink);
    if (owner) startLetter(ctx, toPx(p), R, viewAzimuth(owner, 6));
    // safe field: a second ring round it and an S, upright for the player whose stretch it is
    if (i % 10 === 4) safeMark(ctx, toPx(p), R, viewAzimuth(SIX_COLORS[Math.floor(i / 10)]!, 6));
  });

  SIX_COLORS.forEach((col, i) => {
    for (const p of hexGoal(i)) field(toPx(p), PAINT_COLORS[col], ink, 0.05);
    const cells = hexBase(i);
    const [mx, my] = toPx([(cells[0]![0] + cells[2]![0]) / 2, (cells[0]![1] + cells[2]![1]) / 2]);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(((armAngle(i) + 30) * Math.PI) / 180);
    ctx.fillStyle = PAINT_COLORS[col];
    ctx.strokeStyle = PAINT_COLORS[col];
    ctx.lineWidth = 0.04 * k;
    const half = 0.45 * k + R * 1.3;
    roundRect(ctx, -half, -half, 2 * half, 2 * half, R * 0.6);
    ctx.globalAlpha = 0.22;
    ctx.fill();
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    ctx.restore();
    for (const p of cells) field(toPx(p), PAINT_COLORS[col], ink, 0.05);
  });

  const all: Point[] = [...HEX_TRACK, ...SIX_COLORS.flatMap((_, i) => [...hexGoal(i), ...hexBase(i)])];
  return boardTextures(c, k, all.map(toPx));
}

/** a painted field: soft shadow edge, fill, ring and a small highlight */
function fieldPainter(ctx: CanvasRenderingContext2D, k: number) {
  const R = FIELD_RADIUS * k;
  return ([x, y]: Point, fill: string, ring: string, ringW = 0.06) => {
    // soft painted shadow edge
    ctx.fillStyle = 'rgba(40, 22, 10, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, R + 0.035 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ring;
    ctx.lineWidth = ringW * k;
    ctx.beginPath();
    ctx.arc(x, y, R - (ringW * k) / 2, 0, Math.PI * 2);
    ctx.stroke();
    // subtle highlight
    const g = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.1, x, y, R);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.fill();
  };
}

/** the white A on a start field, upright for the player seated on that side (canvas y = world +z) */
function startLetter(ctx: CanvasRenderingContext2D, [x, y]: Point, R: number, azimuth: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-azimuth);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `bold ${Math.round(R * 1.1)}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('A', 0, R * 0.06);
  ctx.restore();
}

/** marks a safe field: a ring round it and an S for "sicher" */
function safeMark(ctx: CanvasRenderingContext2D, [x, y]: Point, R: number, azimuth: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-azimuth);
  ctx.strokeStyle = '#2a1a10';
  ctx.lineWidth = R * 0.13;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a1a10';
  ctx.font = `bold ${Math.round(R * 1.15)}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', 0, R * 0.06);
  ctx.restore();
}

/** finishes a painted board: the colour map, and a bump map that sinks the fields a little */
function boardTextures(c: HTMLCanvasElement, k: number, fields: Point[]): BoardTextures {
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  // bump: fields are slightly recessed with a raised rim
  const bs = c.width / 2;
  const [bc, b] = canvas(bs, bs);
  const kb = k / 2;
  b.fillStyle = '#808080';
  b.fillRect(0, 0, bs, bs);
  for (const [px, py] of fields) {
    const x = px / 2;
    const y = py / 2;
    const r = FIELD_RADIUS * kb;
    b.fillStyle = '#a0a0a0';
    b.beginPath();
    b.arc(x, y, r + 0.02 * kb, 0, Math.PI * 2);
    b.fill();
    b.fillStyle = '#5a5a5a';
    b.beginPath();
    b.arc(x, y, r - 0.03 * kb, 0, Math.PI * 2);
    b.fill();
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.anisotropy = 4;
  return { map, bump };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
