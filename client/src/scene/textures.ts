// Procedural canvas textures (no image assets, works offline): wood grain.

import * as THREE from 'three';
import { BOARD_SIZE } from './layout';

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

export const EDGE_WOOD: WoodOptions = { base: '#a8743f', dark: '#5c3717', light: '#c99559', seed: 23 };
export const TABLE_WOOD: WoodOptions = { base: '#4a2e1c', dark: '#24140b', light: '#6b4428', seed: 5, rings: 160 };

/** Board printed area (plane on top of the board), world units. */
export const PRINT_SIZE = BOARD_SIZE - 0.24;
