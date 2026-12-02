// Procedural canvas textures for the room (no image assets): oak planks, plaster, fabrics, rug,
// prints and the view out of the window. All ≤ 1024 px.

import * as THREE from 'three';
import { makeWoodTexture } from '../textures';
import { rng } from './kit';

export const OAK = { base: '#c79a63', dark: '#8a5c2e', light: '#e4c38e', seed: 31, rings: 150 };
const FLOOR_OAK = { base: '#b9874f', dark: '#6e4421', light: '#d8ad72', seed: 47, rings: 190 };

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

/** Light oak for the table, desk, shelves. Grain runs along u. */
export function oakTexture() {
  return makeWoodTexture({ ...OAK, size: 1024 }, 1);
}

export const PLANK_TILE = 36; // scene units covered by one floor texture tile

/** Oak floor planks (8 rows per tile, staggered joints) + a matching bump map for the seams. */
export function floorTextures() {
  const S = 1024;
  const src = makeWoodTexture({ ...FLOOR_OAK, size: S }, 1);
  const wood = src.image as HTMLCanvasElement;
  const [c, ctx] = canvas(S, S);
  const [bc, b] = canvas(S / 2, S / 2);
  b.fillStyle = '#9a9a9a';
  b.fillRect(0, 0, S / 2, S / 2);
  const r = rng(5);
  const rows = 8;
  const rh = S / rows;
  for (let i = 0; i < rows; i++) {
    const y = i * rh;
    // 1–2 joints per row, cyclic
    const j0 = r() * S;
    const joints = r() > 0.45 ? [j0, (j0 + S * (0.4 + r() * 0.25)) % S].sort((a, b2) => a - b2) : [j0];
    for (let k = 0; k < joints.length; k++) {
      const x0 = joints[k];
      const x1 = k + 1 < joints.length ? joints[k + 1] : joints[0] + S;
      const len = x1 - x0;
      const sx = r() * (S - Math.min(len, S - 1));
      const sy = Math.floor(r() * (rows - 1)) * rh;
      for (const off of [0, -S]) {
        ctx.drawImage(wood, sx, sy, Math.min(len, S - 1), rh, x0 + off, y, len, rh);
        // per-plank tone
        ctx.globalAlpha = 0.06 + r() * 0.12;
        ctx.fillStyle = r() > 0.5 ? '#3d240f' : '#f1d3a2';
        ctx.fillRect(x0 + off, y, len, rh);
        ctx.globalAlpha = 1;
      }
      // butt joint
      for (const off of [0, -S]) {
        ctx.fillStyle = 'rgba(40,22,10,0.75)';
        ctx.fillRect(x0 + off - 1, y, 2, rh);
        b.fillStyle = '#303030';
        b.fillRect((x0 + off) / 2 - 1, y / 2, 2, rh / 2);
      }
    }
    // long seam with a soft bevel highlight
    ctx.fillStyle = 'rgba(35,18,8,0.8)';
    ctx.fillRect(0, y, S, 2);
    ctx.fillStyle = 'rgba(255,230,190,0.12)';
    ctx.fillRect(0, y + 2, S, 2);
    b.fillStyle = '#303030';
    b.fillRect(0, y / 2, S / 2, 1.5);
  }
  src.dispose();
  const map = tex(c, true, 8);
  const bump = tex(bc, false, 4);
  return { map, bump };
}

/** Subtle plaster noise for the walls (used as map + bump). */
export function plasterTexture() {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);
  const r = rng(9);
  for (let i = 0; i < 2600; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 2 + r() * 14;
    ctx.globalAlpha = 0.02 + r() * 0.035;
    ctx.fillStyle = r() > 0.5 ? '#c9bba6' : '#ffffff';
    for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  return tex(c);
}

/** Fine woven fabric (grey, tinted by the material colour); also used as bump. */
export function weaveTexture() {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#ececec';
  ctx.fillRect(0, 0, S, S);
  const r = rng(13);
  for (let y = 0; y < S; y += 4) {
    ctx.fillStyle = `rgba(80,80,80,${0.08 + r() * 0.08})`;
    ctx.fillRect(0, y, S, 2);
  }
  for (let x = 0; x < S; x += 4) {
    ctx.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.1})`;
    ctx.fillRect(x, 0, 2, S);
  }
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(r() * S, r() * S, 1 + r() * 4, 1);
  }
  return tex(c);
}

/** Chunky knit (rows of V stitches). */
export function knitTexture() {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#6a6a6a';
  ctx.fillRect(0, 0, S, S);
  const cw = 32;
  const ch = 32;
  for (let y = -ch; y < S + ch; y += ch * 0.8) {
    for (let x = 0; x < S; x += cw) {
      for (const side of [-1, 1]) {
        const g = ctx.createRadialGradient(x + cw / 2 + side * 7, y + ch / 2, 2, x + cw / 2 + side * 7, y + ch / 2, 14);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.7, '#cfcfcf');
        g.addColorStop(1, 'rgba(110,110,110,0)');
        ctx.save();
        ctx.translate(x + cw / 2 + side * 7, y + ch / 2);
        ctx.rotate(side * 0.55);
        ctx.scale(0.55, 1);
        ctx.translate(-(x + cw / 2 + side * 7), -(y + ch / 2));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + cw / 2 + side * 7, y + ch / 2, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  return tex(c);
}

/** Quilted cream blanket: diamond stitching with puffy cells. */
export function quiltTexture() {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(0, 0, S, S);
  const cell = 64;
  for (let y = 0; y <= S; y += cell) {
    for (let x = 0; x <= S; x += cell) {
      for (const [ox, oy] of [[0, 0], [cell / 2, cell / 2]]) {
        const g = ctx.createRadialGradient(x + ox, y + oy, 2, x + ox, y + oy, cell * 0.5);
        g.addColorStop(0, 'rgba(255,255,255,0.9)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + ox - cell / 2, y + oy - cell / 2, cell, cell);
      }
    }
  }
  ctx.strokeStyle = 'rgba(90,90,90,0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  for (let k = -S; k <= S * 2; k += cell) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + S, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k - S, S);
    ctx.stroke();
  }
  return tex(c);
}

/** Caramel/cream gingham. */
export function ginghamTexture() {
  const S = 256;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#f4ecdc';
  ctx.fillRect(0, 0, S, S);
  const band = S / 8;
  ctx.fillStyle = 'rgba(176,112,52,0.45)';
  for (let i = 0; i < 8; i += 2) {
    ctx.fillRect(i * band, 0, band, S);
    ctx.fillRect(0, i * band, S, band);
  }
  const r = rng(3);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(r() * S, r() * S, 2, 1);
  }
  return tex(c);
}

/** Shag rug tufts: white blobs on dark (alpha for the fur shells, tone for the base). */
export function rugTexture() {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, S, S);
  const r = rng(21);
  for (let i = 0; i < 2600; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 3 + r() * 7;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const v = Math.round(190 + r() * 65);
    g.addColorStop(0, `rgb(${v},${v},${v})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      ctx.restore();
    }
  }
  const t = tex(c, false);
  return t;
}

/** View out of the window: warm late-afternoon sky behind sunlit trees and a hedge. */
export function outsideTexture() {
  const W = 512;
  const H = 512;
  const [c, ctx] = canvas(W, H);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#b9d2e0');
  sky.addColorStop(0.45, '#f3e2bf');
  sky.addColorStop(0.75, '#ffd59a');
  sky.addColorStop(1, '#f6c27c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // low sun glow
  const sun = ctx.createRadialGradient(W * 0.28, H * 0.55, 0, W * 0.28, H * 0.55, W * 0.5);
  sun.addColorStop(0, 'rgba(255,240,200,0.95)');
  sun.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);
  const r = rng(77);
  const blob = (x: number, y: number, rad: number, col: string, a: number) => {
    ctx.globalAlpha = a;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.filter = 'blur(3px)';
  // far trees
  for (let i = 0; i < 90; i++) blob(r() * W, H * (0.35 + r() * 0.25), 18 + r() * 40, r() > 0.5 ? '#8fa36a' : '#a7b27a', 0.55);
  // near tree canopy (right) and branches
  for (let i = 0; i < 140; i++) {
    const x = W * (0.55 + r() * 0.5);
    const y = H * (r() * 0.55);
    blob(x, y, 10 + r() * 34, ['#4f6b33', '#6a8840', '#8aa452', '#c2c46a'][Math.floor(r() * 4)], 0.75);
  }
  // hedge / garden at the bottom
  ctx.filter = 'blur(2px)';
  for (let i = 0; i < 160; i++) {
    blob(r() * W, H * (0.72 + r() * 0.3), 12 + r() * 30, ['#3f5a2a', '#55733a', '#7a9a4a', '#a9b964'][Math.floor(r() * 4)], 0.85);
  }
  // sun-kissed highlights
  for (let i = 0; i < 70; i++) blob(r() * W, H * (0.55 + r() * 0.45), 4 + r() * 10, '#f2dc8a', 0.5);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Botanical print on cream paper. */
export function leafPrintTexture(seed: number, ink: string) {
  const W = 256;
  const H = 336;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#f3ecdf';
  ctx.fillRect(0, 0, W, H);
  const r = rng(seed);
  ctx.translate(W / 2, H * 0.86);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(10, -H * 0.4, -4, -H * 0.72);
  ctx.stroke();
  const leaves = 9 + Math.floor(r() * 3);
  for (let i = 0; i < leaves; i++) {
    const t = 0.12 + (i / leaves) * 0.82;
    const y = -H * 0.72 * t;
    const x = 10 * Math.sin(t * 2.4) - 4 * t;
    for (const side of [-1, 1]) {
      if (i === leaves - 1 && side === 1) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(side * (0.9 - t * 0.4) + (i === leaves - 1 ? 0 : 0));
      const len = (1 - t * 0.55) * 70;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.35, -len * 0.28, 0, -len);
      ctx.quadraticCurveTo(-len * 0.35, -len * 0.28, 0, 0);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#f3ecdf';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -len * 0.9);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Small warm landscape painting (hills and a low sun). */
export function paintingTexture() {
  const W = 320;
  const H = 256;
  const [c, ctx] = canvas(W, H);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f1d9a8');
  sky.addColorStop(1, '#f6e8cf');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e3a24a';
  ctx.beginPath();
  ctx.arc(W * 0.66, H * 0.45, 30, 0, Math.PI * 2);
  ctx.fill();
  const hill = (y: number, amp: number, col: string, ph: number) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + Math.sin(x / 60 + ph) * amp + Math.sin(x / 23 + ph * 2) * amp * 0.3);
    ctx.lineTo(W, H);
    ctx.fill();
  };
  hill(H * 0.55, 14, '#b9a77a', 0.4);
  hill(H * 0.66, 18, '#8d9a63', 2.1);
  hill(H * 0.8, 12, '#5f7448', 4.0);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Night-light globe: navy with warm stars (emissive map). */
export function starsTexture() {
  const W = 256;
  const H = 128;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  const r = rng(101);
  for (let i = 0; i < 160; i++) {
    const v = 120 + r() * 135;
    ctx.fillStyle = `rgb(${v},${v * 0.85},${v * 0.55})`;
    const s = r() < 0.08 ? 3 : 1.2;
    ctx.beginPath();
    ctx.arc(r() * W, H * 0.15 + r() * H * 0.7, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffdf9a';
  ctx.beginPath();
  ctx.arc(W * 0.3, H * 0.4, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(W * 0.3 + 4, H * 0.4 - 2, 6, 0, Math.PI * 2);
  ctx.fill();
  return tex(c);
}

/** Soft radial glow for light halos (additive sprites/points). */
export function glowTexture() {
  const S = 128;
  const [c, ctx] = canvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft dark blob for contact-shadow decals: used as an alpha map (green channel), linear. */
export function contactTexture() {
  const S = 128;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  // a soft plateau: dark over most of the footprint, fading out at the rim
  g.addColorStop(0, 'rgb(255,255,255)');
  g.addColorStop(0.55, 'rgb(230,230,230)');
  g.addColorStop(0.75, 'rgb(120,120,120)');
  g.addColorStop(0.9, 'rgb(30,30,30)');
  g.addColorStop(1, 'rgb(0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}
