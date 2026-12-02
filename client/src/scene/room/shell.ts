// Floor, walls, ceiling, skirting, the window with its curtains and the door.

import * as THREE from 'three';
import { CM, ROOM } from './dims';
import { Kit, box, cyl, keyholePlate, rbox, sphere } from './kit';
import { PLANK_TILE } from './roomTextures';

const F = ROOM.floor;
const W = ROOM.maxX - ROOM.minX;
const D = ROOM.maxZ - ROOM.minZ;
const T = 2; // wall slab thickness (outside the room box)
/** window sill thickness (the wall under the opening stops at its underside) */
const SILL_H = 1.2;

/** Window opening in the back (-z) wall. */
export const WINDOW = {
  cx: 11,
  w: 120 * CM,
  y0: F + 85 * CM,
  y1: F + 215 * CM,
};

/** Door in the front (+z) wall, bottom right. */
export const DOOR = { cx: 112 * CM, w: 86 * CM, h: 205 * CM };

const WALL_UV = { density: 1 / 40 };

export function buildShell(kit: Kit) {
  const { minX, maxX, minZ, maxZ, ceil } = ROOM;
  const H = ceil - F;
  const yMid = (F + ceil) / 2;

  // floor & ceiling
  kit.add('floor', box(W + 2 * T, 1, D + 2 * T), { p: [0, F - 0.5, 0], proj: { density: 1 / PLANK_TILE, grain: 'x' } });
  kit.add('wall', box(W + 2 * T, 1, D + 2 * T), { p: [0, ceil + 0.5, 0], proj: WALL_UV });

  // side walls and front wall
  kit.add('wall', box(T, H, D + 2 * T), { p: [minX - T / 2, yMid, 0], proj: WALL_UV });
  kit.add('wall', box(T, H, D + 2 * T), { p: [maxX + T / 2, yMid, 0], proj: WALL_UV });
  kit.add('wall', box(W, H, T), { p: [0, yMid, maxZ + T / 2], proj: WALL_UV });

  // back wall around the window opening
  const wx0 = WINDOW.cx - WINDOW.w / 2;
  const wx1 = WINDOW.cx + WINDOW.w / 2;
  const bz = minZ - T / 2;
  kit.add('wall', box(wx0 - minX, H, T), { p: [(minX + wx0) / 2, yMid, bz], proj: WALL_UV });
  kit.add('wall', box(maxX - wx1, H, T), { p: [(maxX + wx1) / 2, yMid, bz], proj: WALL_UV });
  // (stops under the sill: its top must not share the sill's top plane)
  const sillY = WINDOW.y0 - SILL_H;
  kit.add('wall', box(WINDOW.w, sillY - F, T), { p: [WINDOW.cx, (F + sillY) / 2, bz], proj: WALL_UV });
  kit.add('wall', box(WINDOW.w, ceil - WINDOW.y1, T), { p: [WINDOW.cx, (WINDOW.y1 + ceil) / 2, bz], proj: WALL_UV });

  buildWindow(kit, wx0, wx1);
  buildSkirting(kit);
  buildDoor(kit);

  // light switch by the door
  kit.add('plastic', rbox(2.6, 2.6, 0.4, 0.2), { p: [DOOR.cx - DOOR.w / 2 - 5, F + 105 * CM, maxZ - 0.2] });
  kit.add('plastic', rbox(1.2, 1.4, 0.3, 0.1), { p: [DOOR.cx - DOOR.w / 2 - 5, F + 105 * CM, maxZ - 0.45], color: '#e8e4dc' });
}

function buildWindow(kit: Kit, wx0: number, wx1: number) {
  const { minZ } = ROOM;
  const { y0, y1, w, cx } = WINDOW;
  const wh = y1 - y0;
  const zIn = minZ; // inner wall face
  const zMid = minZ - T / 2;

  // reveal boards inside the opening (the head board sits between the side boards)
  kit.add('trim', box(w - 0.6, 0.3, T), { p: [cx, y1 - 0.15, zMid] });
  kit.add('trim', box(0.3, wh, T), { p: [wx0 + 0.15, (y0 + y1) / 2, zMid] });
  kit.add('trim', box(0.3, wh, T), { p: [wx1 - 0.15, (y0 + y1) / 2, zMid] });
  // casing on the wall
  const cw = 2.2;
  kit.add('trim', rbox(w + cw * 2, cw, 0.6, 0.15), { p: [cx, y1 + cw / 2, zIn + 0.3] });
  kit.add('trim', rbox(cw, wh, 0.6, 0.15), { p: [wx0 - cw / 2, (y0 + y1) / 2, zIn + 0.3] });
  kit.add('trim', rbox(cw, wh, 0.6, 0.15), { p: [wx1 + cw / 2, (y0 + y1) / 2, zIn + 0.3] });
  // deep sill (its back stops just short of the wall's outer face)
  const sillD = T - 0.05 + 5.5;
  kit.add('trim', rbox(w + 8, SILL_H, sillD, 0.3), { p: [cx, y0 - SILL_H / 2, zIn + 5.5 - sillD / 2] });
  kit.add('trim', rbox(w + 4, 1.6, 0.5, 0.15), { p: [cx, y0 - 2, zIn + 0.25] });

  // sashes: outer frame, centre mullion, transom (members butt against each other, no overlaps)
  const fz = zMid - 0.2;
  const fw = 1.4;
  const mw = fw * 1.3;
  const fy0 = y0 + fw;
  const fy1 = y1 - 0.3 - fw;
  kit.add('trim', box(w - 0.6, fw, 1), { p: [cx, y0 + fw / 2, fz] });
  kit.add('trim', box(w - 0.6, fw, 1), { p: [cx, y1 - fw / 2 - 0.3, fz] });
  kit.add('trim', box(mw, fy1 - fy0, 1), { p: [cx, (fy0 + fy1) / 2, fz] });
  const ty = y0 + wh * 0.72;
  const tw = (w - 0.6 - mw) / 2;
  for (const s of [-1, 1]) kit.add('trim', box(tw, fw, 1), { p: [cx + s * (mw / 2 + tw / 2), ty, fz] });
  // handles on the centre mullion, one per sash
  for (const s of [-1, 1]) {
    kit.add('metal', rbox(0.4, 2.8, 0.5, 0.15), { p: [cx + s * 0.5, y0 + wh * 0.42, fz + 0.74] });
  }
  // glass and the view outside
  const glass = new THREE.PlaneGeometry(w - 0.6, wh - 0.6);
  kit.add('glass', glass, { p: [cx, (y0 + y1) / 2, fz - 0.1] });
  kit.add('outside', new THREE.PlaneGeometry(w * 2.2, wh * 1.9), { p: [cx - 4, (y0 + y1) / 2 - 3, minZ - 26] });

  // curtain rod with finials, far enough from the wall that the curtains clear the deep sill
  const rodY = y1 + 6;
  const rodZ = zIn + 7.4;
  const rodW = w + 26;
  kit.add('black', cyl(0.35, 0.35, rodW, 10), { p: [cx, rodY, rodZ], r: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) {
    kit.add('black', sphere(0.75, 10, 8), { p: [cx + s * (rodW / 2 + 0.6), rodY, rodZ] });
    // wall bracket: plate on the wall + arm out to the rod
    kit.add('black', rbox(1.2, 2.2, 0.3, 0.1), { p: [cx + s * (rodW / 2 - 3), rodY - 0.3, zIn + 0.15] });
    kit.add('black', cyl(0.25, 0.25, rodZ - zIn - 0.25, 8), { p: [cx + s * (rodW / 2 - 3), rodY, zIn + 0.25 + (rodZ - zIn - 0.25) / 2], r: [Math.PI / 2, 0, 0] });
  }

  // sheer curtains: pleated panels from the rod nearly to the floor
  const ch = rodY - (F + 1.2);
  for (const s of [-1, 1]) {
    kit.add('curtain', curtainPanel(17, ch, s), {
      p: [cx + s * (w / 2 + 4.5), rodY - ch / 2 - 0.4, rodZ],
    });
    // curtain rings around the rod (axis along x), hanging on it: top of the ring rests on the rod
    for (let i = 0; i < 8; i++) {
      kit.add('black', new THREE.TorusGeometry(0.55, 0.12, 6, 12), {
        p: [cx + s * (w / 2 + 4.5) - 7.5 + i * 2.15, rodY - 0.08, rodZ],
        r: [0, Math.PI / 2, 0],
      });
    }
  }
}

/** A pleated curtain panel; pleats deepen and the hem flares toward the floor. */
function curtainPanel(width: number, height: number, side: number) {
  const g = new THREE.PlaneGeometry(width, height, 48, 12);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const down = 0.5 - y / height; // 0 at top, 1 at bottom
    const amp = 0.7 + down * 0.6;
    const z = Math.sin((x / width) * Math.PI * 2 * 6.5) * amp + Math.sin((x / width) * 19 + 1) * 0.2;
    // gathered toward the wall side at the bottom
    const nx = x + side * down * down * 1.4;
    pos.setXYZ(i, nx, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function buildSkirting(kit: Kit) {
  const { minX, maxX, minZ, maxZ } = ROOM;
  const h = 8 * CM;
  const t = 0.5;
  const y = F + h / 2;
  // back and front runs stop at the side runs (no overlapping corners)
  kit.add('trim', box(maxX - minX - 2 * t, h, t), { p: [0, y, minZ + t / 2] });
  kit.add('trim', box(t, h, maxZ - minZ), { p: [minX + t / 2, y, 0] });
  kit.add('trim', box(t, h, maxZ - minZ), { p: [maxX - t / 2, y, 0] });
  // front wall: leave the door gap
  const dx0 = DOOR.cx - DOOR.w / 2 - 2.2;
  const dx1 = DOOR.cx + DOOR.w / 2 + 2.2;
  kit.add('trim', box(dx0 - minX - t, h, t), { p: [(minX + t + dx0) / 2, y, maxZ - t / 2] });
  kit.add('trim', box(maxX - t - dx1, h, t), { p: [(maxX - t + dx1) / 2, y, maxZ - t / 2] });
}

function buildDoor(kit: Kit) {
  const { maxZ } = ROOM;
  const { cx, w, h } = DOOR;
  const z = maxZ - 0.7;
  // slab
  kit.add('trim', rbox(w, h, 1.4, 0.15), { p: [cx, F + h / 2, z], color: '#fbf8f2' });
  // raised panels (upper and lower)
  const pw = w - 7;
  kit.add('trim', rbox(pw, h * 0.38, 0.5, 0.2), { p: [cx, F + h * 0.72, z - 0.75], color: '#f7f3ec' });
  kit.add('trim', rbox(pw, h * 0.38, 0.5, 0.2), { p: [cx, F + h * 0.26, z - 0.75], color: '#f7f3ec' });
  // casing
  const cw = 2.4;
  kit.add('trim', rbox(w + cw * 2, cw, 0.8, 0.2), { p: [cx, F + h + cw / 2, maxZ - 0.4] });
  kit.add('trim', rbox(cw, h, 0.8, 0.2), { p: [cx - w / 2 - cw / 2, F + h / 2, maxZ - 0.4] });
  kit.add('trim', rbox(cw, h, 0.8, 0.2), { p: [cx + w / 2 + cw / 2, F + h / 2, maxZ - 0.4] });
  // lever handle (hinges on the right, opens into the room): rose and keyhole escutcheon just off
  // the leaf face, the lever ~5.5 cm in front of it, parallel to the door
  const hx = cx - w / 2 + 3.2;
  const hy = F + 105 * CM;
  const face = z - 0.7;
  const off = 0.01; // gap between the leaf face and the back of the fittings
  kit.add('metal', cyl(0.9, 0.9, 0.35, 16), { p: [hx, hy, face - off - 0.175], r: [Math.PI / 2, 0, 0] });
  const leverZ = face - 1.75;
  const roseFront = face - off - 0.35;
  kit.add('metal', cyl(0.3, 0.3, roseFront - leverZ + 0.1, 10), { p: [hx, hy, (roseFront + leverZ) / 2], r: [Math.PI / 2, 0, 0] });
  kit.add('metal', rbox(3.6, 0.55, 0.55, 0.25), { p: [hx + 1.6, hy, leverZ] });
  // keyhole escutcheon: the keyhole is cut through it, with a dark recess behind
  kit.add('metal', keyholePlate(1.1, 1.1, 0.3, 0.55, 0.1, 0.17), { p: [hx, hy - 3.2, face - off - 0.15] });
  kit.add('metal', box(0.6, 0.8, 0.1), { p: [hx, hy - 3.2, face - off - 0.3 + 0.17], color: '#2a2420' });
  // hinges
  for (const fy of [0.12, 0.88]) {
    kit.add('metal', box(0.5, 3.2, 0.6), { p: [cx + w / 2 - 0.1, F + h * fy, z - 0.5] });
  }
}
