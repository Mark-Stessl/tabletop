// The table and the board on it: a thick oak slab carrying the whole city (±175 m), the printed
// field ring (canvas texture, readable from outside), the paved inner plaza and the lot strips.
// Clicking a field reports its index (property card).

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { bauland } from '@tabletop/shared';
import { EDGE, TABLE_Y, TILE_IN, TILE_OUT } from './layout';
import { oakMaterial } from './assets';

const { FIELDS, GROUPS } = bauland;

const PX = 4096;
const M = (TILE_OUT + 1) * 2; // 120 m across the ring texture
const s = PX / M;

function fieldName(i: number) {
  return FIELDS[i]!.name;
}

/** draws one tile in a local frame: origin = tile's outer-left corner, x along, y inward (canvas units) */
function drawTile(ctx: CanvasRenderingContext2D, i: number, w: number, h: number, currency: string) {
  const f = FIELDS[i]!;
  ctx.fillStyle = '#f3ecd9';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#3b3328';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#231d16';
  const name = (txt: string, y: number, size: number) => {
    ctx.font = `700 ${size}px "Inter", "Segoe UI", sans-serif`;
    const words = txt.split(/(?<=-)|\s+/);
    const lines: string[] = [];
    let cur = '';
    for (const wd of words) {
      const t = cur ? (cur.endsWith('-') ? cur + wd : `${cur} ${wd}`) : wd;
      if (ctx.measureText(t).width > w * 0.86 && cur) {
        lines.push(cur);
        cur = wd;
      } else cur = t;
    }
    lines.push(cur);
    lines.forEach((l, k) => ctx.fillText(l.toUpperCase(), w / 2, y + k * size * 1.1));
  };
  if (f.kind === 'street') {
    // colour band on the inner edge (far from the reader)
    ctx.fillStyle = f.color;
    ctx.fillRect(6, 6, w - 12, h * 0.2);
    ctx.fillStyle = '#231d16';
    name(f.name, h * 0.36, 30);
    ctx.font = '600 34px "Inter", sans-serif';
    ctx.fillText(`${f.price} ${currency}`, w / 2, h * 0.9);
  } else if (f.kind === 'station' || f.kind === 'utility') {
    name(f.name, h * 0.18, 30);
    ctx.font = `${f.kind === 'station' ? 120 : 110}px serif`;
    ctx.fillText(f.kind === 'station' ? '🚆' : f.archetype === 'powerPlant' ? '⚡' : '💧', w / 2, h * 0.68);
    ctx.font = '600 34px "Inter", sans-serif';
    ctx.fillText(`${f.price} ${currency}`, w / 2, h * 0.92);
  } else if (f.kind === 'card') {
    ctx.fillStyle = f.deck === 'zufall' ? '#e9762b' : '#2b78b8';
    ctx.fillRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#fffaf0';
    name(f.name, h * 0.25, 32);
    ctx.font = '150px serif';
    ctx.fillText(f.deck === 'zufall' ? '?' : '🏛', w / 2, h * 0.75);
  } else if (f.kind === 'tax') {
    name(f.name, h * 0.24, 32);
    ctx.font = '100px serif';
    ctx.fillText('🧾', w / 2, h * 0.62);
    ctx.font = '600 34px "Inter", sans-serif';
    ctx.fillText(`${f.amount} ${currency} zahlen`, w / 2, h * 0.9);
  }
}

function drawCorner(ctx: CanvasRenderingContext2D, i: number, w: number, goSalary: number, currency: string) {
  ctx.fillStyle = '#efe4c8';
  ctx.fillRect(0, 0, w, w);
  ctx.strokeStyle = '#3b3328';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, w - 8);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#231d16';
  const big = (t: string, y: number, size = 64) => {
    ctx.font = `800 ${size}px "Inter", sans-serif`;
    ctx.fillText(t, w / 2, y);
  };
  if (i === 0) {
    ctx.fillStyle = '#2f9a63';
    ctx.fillRect(16, 16, w - 32, w - 32);
    ctx.fillStyle = '#fffaf0';
    big('LOS', w * 0.42, 150);
    ctx.font = '600 38px "Inter", sans-serif';
    ctx.fillText(`${goSalary} ${currency} kassieren`, w / 2, w * 0.62);
    ctx.font = '120px serif';
    ctx.fillText('➜', w / 2, w * 0.88);
  } else if (i === 10) {
    ctx.fillStyle = '#d6c8a6';
    ctx.fillRect(w * 0.3, 16, w * 0.7 - 16, w * 0.7);
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = 12;
    for (let k = 1; k < 6; k++) {
      const x = w * 0.3 + (k * (w * 0.7 - 16)) / 6;
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x, w * 0.7);
      ctx.stroke();
    }
    ctx.fillStyle = '#231d16';
    big('GEFÄNGNIS', w * 0.84, 56);
    ctx.font = '600 32px "Inter", sans-serif';
    ctx.fillText('nur zu Besuch', w / 2, w * 0.93);
  } else if (i === 20) {
    ctx.fillStyle = '#7bb661';
    ctx.fillRect(16, 16, w - 32, w - 32);
    ctx.fillStyle = '#fffaf0';
    ctx.font = '160px serif';
    ctx.fillText('🌳', w / 2, w * 0.55);
    big('STADTPARK', w * 0.82, 60);
  } else {
    ctx.fillStyle = '#c84a3a';
    ctx.fillRect(16, 16, w - 32, w - 32);
    ctx.fillStyle = '#fffaf0';
    ctx.font = '150px serif';
    ctx.fillText('👮', w / 2, w * 0.52);
    big('AB INS', w * 0.72, 56);
    big('GEFÄNGNIS', w * 0.84, 56);
  }
}

function ringTexture(goSalary: number, currency: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = PX;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, PX, PX);
  // canvas: x → world +x, y → world +z, origin at world (−60, −60)
  const W = (x: number) => (x + M / 2) * s;
  const tileW = 10 * s;
  const tileH = (TILE_OUT - TILE_IN) * s;
  const corner = 14 * s;
  // side → rotation so text reads upright from outside, and the tile's outer-left corner
  for (let i = 0; i < 40; i++) {
    const side = Math.floor(i / 10);
    const j = i % 10;
    if (j === 0) continue;
    ctx.save();
    // frame for each side: rotate around the board centre so side 0 (south) is upright
    ctx.translate(PX / 2, PX / 2);
    ctx.rotate([0, Math.PI / 2, Math.PI, -Math.PI / 2][side]!);
    ctx.translate(-PX / 2, -PX / 2);
    const x = 50 - j * 10; // centre along x in side-0 frame
    // tile occupies x−5..x+5, z 45..59; inner edge z = 45 at the top of the drawing
    ctx.translate(W(x - 5), W(TILE_IN));
    drawTile(ctx, i, tileW, tileH, currency);
    ctx.restore();
  }
  // corners: the one starting each side sits at x 45..59, z 45..59 in that side's frame
  for (const i of [0, 10, 20, 30]) {
    const side = i / 10;
    ctx.save();
    ctx.translate(PX / 2, PX / 2);
    ctx.rotate([0, Math.PI / 2, Math.PI, -Math.PI / 2][side]!);
    ctx.translate(-PX / 2, -PX / 2);
    ctx.translate(W(TILE_IN), W(TILE_IN));
    drawCorner(ctx, i, corner, goSalary, currency);
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** world point on the board plane → field index (or null) */
export function fieldAtPoint(x: number, z: number): number | null {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (Math.max(ax, az) > TILE_OUT || Math.max(ax, az) < TILE_IN) return null;
  if (ax >= TILE_IN && az >= TILE_IN) {
    if (x > 0 && z > 0) return 0;
    if (x < 0 && z > 0) return 10;
    if (x < 0 && z < 0) return 20;
    return 30;
  }
  if (z >= TILE_IN) return Math.min(9, Math.max(1, Math.round((50 - x) / 10)));
  if (x <= -TILE_IN) return 10 + Math.min(9, Math.max(1, Math.round((50 - z) / 10)));
  if (z <= -TILE_IN) return 20 + Math.min(9, Math.max(1, Math.round((50 + x) / 10)));
  return 30 + Math.min(9, Math.max(1, Math.round((50 + z) / 10)));
}

export interface BlBoardProps {
  goSalary?: number;
  currency?: string;
  onFieldClick?: (i: number) => void;
}

export function BlBoard({ goSalary = 200, currency = '€', onFieldClick }: BlBoardProps) {
  const ring = useMemo(() => ringTexture(goSalary, currency), [goSalary, currency]);
  useEffect(() => () => ring.dispose(), [ring]);
  const oak = useMemo(() => oakMaterial(3), []);
  const tableOak = useMemo(() => oakMaterial(6), []);

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (!onFieldClick) return;
    const f = fieldAtPoint(e.point.x, e.point.z);
    if (f !== null) {
      e.stopPropagation();
      onFieldClick(f);
    }
  };
  const over = (e: ThreeEvent<PointerEvent>) => {
    if (onFieldClick && fieldAtPoint(e.point.x, e.point.z) !== null) document.body.style.cursor = 'pointer';
  };
  const out = () => (document.body.style.cursor = '');

  return (
    <group>
      {/* table: a wide oak top under the board */}
      <mesh position={[0, TABLE_Y - 1.5, 0]} material={tableOak} receiveShadow>
        <boxGeometry args={[EDGE * 2 + 120, 3, EDGE * 2 + 90]} />
      </mesh>
      {/* the board slab carrying the city */}
      <mesh position={[0, (TABLE_Y - 0.06) / 2, 0]} material={oak} receiveShadow castShadow>
        <boxGeometry args={[EDGE * 2, -TABLE_Y + 0.06, EDGE * 2]} />
      </mesh>
      {/* base lawn of the inner board (districts bring their own ground) */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.0, 0]} receiveShadow>
        <planeGeometry args={[196, 196]} />
        <meshStandardMaterial color="#6f8f4e" roughness={0.95} />
      </mesh>
      {/* lot strips: light gravel */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]} receiveShadow>
        <ringGeometry args={[TILE_OUT * Math.SQRT2, 82 * Math.SQRT2, 4, 1, Math.PI / 4]} />
        <meshStandardMaterial color="#a39c8c" roughness={0.95} />
      </mesh>
      {/* plaza */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]} receiveShadow>
        <planeGeometry args={[TILE_IN * 2, TILE_IN * 2]} />
        <meshStandardMaterial color="#cfc6b4" roughness={0.85} />
      </mesh>
      {/* the printed field ring */}
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, 0.06, 0]}
        receiveShadow
        onClick={click}
        onPointerMove={over}
        onPointerOut={out}
      >
        <planeGeometry args={[M, M]} />
        <meshStandardMaterial map={ring} transparent alphaTest={0.5} roughness={0.7} />
      </mesh>
      {/* tile ring rim */}
      {[TILE_IN, TILE_OUT].map((r) => (
        <mesh key={r} rotation-x={-Math.PI / 2} position={[0, 0.07, 0]}>
          <ringGeometry args={[r * Math.SQRT2 - 0.35, r * Math.SQRT2 + 0.35, 4, 1, Math.PI / 4]} />
          <meshStandardMaterial color="#3b3328" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

export const GROUP_COLORS = GROUPS;
export { fieldName };
