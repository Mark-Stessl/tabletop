// Procedural canvas textures for the attic furniture (no image assets, all ≤ 1024 px): the round
// rug, an atlas of original board-game box art, and the wall prints.

import * as THREE from 'three';
import { rng } from '../../../room/kit';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function tex(c: HTMLCanvasElement, wrap = THREE.ClampToEdgeWrapping) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = wrap;
  t.anisotropy = 4;
  return t;
}

/** Cream wool rug seen from above (uv 0..1 = the whole disc): beige border, sage dotted ring. */
export function atticRugTexture() {
  const S = 1024;
  const [c, ctx] = canvas(S, S);
  const C = S / 2;
  ctx.fillStyle = '#e6d9c0';
  ctx.fillRect(0, 0, S, S);
  const ring = (r: number, w: number, col: string) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(C, C, r * C, 0, Math.PI * 2);
    ctx.stroke();
  };
  // body
  ctx.fillStyle = '#efe5d1';
  ctx.beginPath();
  ctx.arc(C, C, C * 0.985, 0, Math.PI * 2);
  ctx.fill();
  // soft beige border band
  ring(0.94, C * 0.07, '#e1d2b4');
  ring(0.9, 3, '#c9b48e');
  // sage dotted ring between two fine lines
  ring(0.82, 4, '#9aab88');
  ring(0.7, 4, '#9aab88');
  const dots = 96;
  for (let i = 0; i < dots; i++) {
    const a = (i / dots) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? '#a9b796' : '#8ea07c';
    ctx.beginPath();
    ctx.arc(C + Math.cos(a) * C * 0.76, C + Math.sin(a) * C * 0.76, i % 2 ? 5 : 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // a faint inner ring
  ring(0.5, 2, 'rgba(176,150,110,0.45)');
  // wool: tiny loops of light and dark
  const r = rng(77);
  for (let i = 0; i < 90000; i++) {
    const x = r() * S;
    const y = r() * S;
    ctx.fillStyle = r() > 0.5 ? 'rgba(90,70,40,0.07)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, 1.5 + r() * 2, 1.5);
  }
  return tex(c);
}

/** Box art for 8 original games: atlas cell d = top art (128 px) + side band (128 x 32) below it. */
export const BOX_DESIGNS = 8;
export const BOX_ATLAS = { w: 1024, h: 256, top: 128, side: 32 };

export function boxAtlasTexture() {
  const { w, h, top, side } = BOX_ATLAS;
  const [c, ctx] = canvas(w, h);
  const bg = ['#c8952a', '#3f5a3c', '#b5653f', '#efe3c8', '#34466a', '#8ea07c', '#6b4a33', '#d9c39a'];
  const ink = ['#f4ead3', '#e8c55a', '#f4ead3', '#b5653f', '#e8c55a', '#f4ead3', '#e8c55a', '#3f5a3c'];
  const r = rng(5);
  for (let d = 0; d < BOX_DESIGNS; d++) {
    const x0 = d * top;
    // --- top art ---
    ctx.fillStyle = bg[d];
    ctx.fillRect(x0, 0, top, top);
    ctx.fillStyle = ink[d];
    ctx.strokeStyle = ink[d];
    ctx.lineWidth = 5;
    const cx = x0 + top / 2;
    const cy = top * 0.46;
    switch (d % 4) {
      case 0: // sun / coin
        ctx.beginPath();
        ctx.arc(cx, cy, 26, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
          ctx.lineTo(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42);
          ctx.stroke();
        }
        break;
      case 1: // mountains
        ctx.beginPath();
        ctx.moveTo(x0 + 14, cy + 30);
        ctx.lineTo(cx - 16, cy - 24);
        ctx.lineTo(cx + 4, cy + 4);
        ctx.lineTo(cx + 22, cy - 14);
        ctx.lineTo(x0 + top - 14, cy + 30);
        ctx.closePath();
        ctx.fill();
        break;
      case 2: // hexagon tiles
        for (const [ox, oy] of [[0, 0], [-22, 13], [22, 13], [0, 26], [-22, -13], [22, -13]]) {
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = Math.PI / 6 + (k / 6) * Math.PI * 2;
            const px = cx + ox + Math.cos(a) * 11;
            const py = cy - 6 + oy + Math.sin(a) * 11;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.globalAlpha = 0.55 + r() * 0.45;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      default: // stacked blocks / skyline
        for (let k = 0; k < 5; k++) {
          const bh = 18 + r() * 40;
          ctx.fillRect(x0 + 16 + k * 20, cy + 30 - bh, 15, bh);
        }
    }
    // title bar
    ctx.fillStyle = ink[d];
    ctx.globalAlpha = 0.9;
    ctx.fillRect(x0 + 18, top * 0.8, top - 36, 9);
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x0 + 34, top * 0.8 + 14, top - 68, 5);
    ctx.globalAlpha = 1;
    // --- side band ---
    ctx.fillStyle = bg[d];
    ctx.fillRect(x0, top, top, side);
    ctx.fillStyle = ink[d];
    ctx.fillRect(x0 + 10, top + side / 2 - 4, top * 0.55, 8);
    ctx.beginPath();
    ctx.arc(x0 + top - 18, top + side / 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x0, top, top, 2);
    ctx.fillRect(x0, top + side - 2, top, 2);
  }
  // spare row: plain cardboard
  ctx.fillStyle = '#d8c4a0';
  ctx.fillRect(0, top + side, w, h - top - side);
  return tex(c);
}

/** Abstract city map print: cream paper, warm street grid, a river and a few gold blocks. */
export function cityMapTexture() {
  const W = 512;
  const H = 384;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#f3ead8';
  ctx.fillRect(0, 0, W, H);
  const r = rng(12);
  // blocks
  const cols = ['#e3d3b2', '#d9c49d', '#c9d0b5', '#e8dcc2'];
  for (let y = 24; y < H - 24; y += 34)
    for (let x = 24; x < W - 24; x += 42) {
      ctx.fillStyle = r() < 0.08 ? '#d4a63a' : cols[Math.floor(r() * cols.length)];
      ctx.fillRect(x + 3, y + 3, 36, 28);
    }
  // river
  ctx.strokeStyle = '#9fb3a6';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(-10, H * 0.7);
  ctx.bezierCurveTo(W * 0.3, H * 0.45, W * 0.55, H * 0.95, W + 10, H * 0.55);
  ctx.stroke();
  // avenues
  ctx.strokeStyle = '#b5653f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.25);
  ctx.lineTo(W, H * 0.4);
  ctx.moveTo(W * 0.62, 0);
  ctx.lineTo(W * 0.48, H);
  ctx.stroke();
  // park
  ctx.fillStyle = '#8ea07c';
  ctx.beginPath();
  ctx.ellipse(W * 0.25, H * 0.3, 40, 26, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // border
  ctx.strokeStyle = '#3f3a30';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  return tex(c);
}

/** Retro "City Gold" coin print: a big gold coin on forest green with a simple star. */
export function coinPrintTexture() {
  const S = 384;
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#3f5a3c';
  ctx.fillRect(0, 0, S, S);
  const C = S / 2;
  // sunburst
  ctx.fillStyle = 'rgba(232,197,90,0.16)';
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(C, C - 10);
    ctx.lineTo(C + Math.cos(a) * S, C - 10 + Math.sin(a) * S);
    ctx.lineTo(C + Math.cos(a + 0.18) * S, C - 10 + Math.sin(a + 0.18) * S);
    ctx.closePath();
    ctx.fill();
  }
  const g = ctx.createRadialGradient(C - 30, C - 40, 10, C, C - 10, 110);
  g.addColorStop(0, '#f6d77a');
  g.addColorStop(1, '#c48f1e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(C, C - 10, 100, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6214';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(C, C - 10, 84, 0, Math.PI * 2);
  ctx.stroke();
  // star
  ctx.fillStyle = '#8a6214';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? 22 : 52;
    const x = C + Math.cos(a) * rad;
    const y = C - 10 + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4ead3';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('CITY GOLD', C, S - 40);
  return tex(c);
}

/** Speaker cloth / dial for the little radio. */
export function radioFaceTexture() {
  const W = 256;
  const H = 128;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#e9dcc2';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#b9a47e';
  for (let y = 10; y < H - 10; y += 8) ctx.fillRect(12, y, 130, 3);
  ctx.fillStyle = '#3b2a1c';
  ctx.fillRect(160, 20, 82, 34);
  ctx.fillStyle = '#e8c55a';
  for (let x = 166; x < 238; x += 8) ctx.fillRect(x, 30, 2, 14);
  ctx.fillStyle = '#b5653f';
  ctx.fillRect(196, 24, 3, 26);
  return tex(c);
}
