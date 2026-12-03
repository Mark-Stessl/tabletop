// Bauland scene layout (1 unit = 1 m, board centre = origin, y up). Must match assets/bauland/city.py:
//   |x|,|z| < 45  inner plaza (piggy bank, dice tray, card decks, money trays)
//   45..59        field tiles (corners 14 × 14, side tiles 10 wide)
//   61..81        lots (10 wide × 20 deep, front faces the board)
//   84            rail loop centre line (corner radius 14)
//   88..96        ring road (corner radius 18), 96..98 sidewalk, 98..172 districts

import * as THREE from 'three';

export const TILE_IN = 45;
export const TILE_OUT = 59;
export const TILE_MID = 52;
export const LOT_MID = 71;
export const RAIL = 84;
export const RAIL_R = 14;
export const ROAD_MID = 92;
export const ROAD_R = 18;
export const EDGE = 175;
/** board surface height (tiles, plaza) */
export const GROUND_Y = 0;
/** table top under the city slab */
export const TABLE_Y = -3.2;

/** side of the board a field lies on: 0 south (+z), 1 west (−x), 2 north (−z), 3 east (+x) */
export const sideOf = (i: number) => Math.floor(((i % 40) + 40) % 40 / 10);
export const isCorner = (i: number) => i % 10 === 0;

/** centre of a field tile */
export function tileCenter(i: number): THREE.Vector3 {
  const k = ((i % 40) + 40) % 40;
  const side = sideOf(k);
  const j = k % 10;
  // fields 1..9 along a side: 40, 30 … −40 (side 0), mirrored per side
  const t = j === 0 ? 52 : 50 - j * 10;
  switch (side) {
    case 0:
      return new THREE.Vector3(j === 0 ? 52 : t, 0, 52);
    case 1:
      return new THREE.Vector3(-52, 0, j === 0 ? 52 : t);
    case 2:
      return new THREE.Vector3(j === 0 ? -52 : -t, 0, -52);
    default:
      return new THREE.Vector3(52, 0, j === 0 ? -52 : -t);
  }
}

/** yaw that turns a lot's local +z (its front) towards the board */
export function sideYaw(side: number): number {
  return [Math.PI, Math.PI / 2, 0, -Math.PI / 2][side]!;
}

/** inward unit vector of a side (from the tiles towards the plaza) */
export function inward(side: number): THREE.Vector3 {
  return [new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)][side]!;
}
/** walking direction along a side (towards the next field) */
export function along(side: number): THREE.Vector3 {
  return [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)][side]!;
}

/** lot frame of a purchasable field: centre + yaw (lot front = +z local faces the board) */
export function lotFrame(i: number): { pos: THREE.Vector3; yaw: number } {
  const c = tileCenter(i);
  const side = sideOf(i);
  const pos = c.clone().addScaledVector(inward(side), -(LOT_MID - TILE_MID));
  return { pos, yaw: sideYaw(side) };
}

/** Up to 8 figures share one field: offsets inside the tile (local: x along the side, z inward). */
const SLOTS: [number, number][] = [
  [0, 0],
  [-2.4, 2.2],
  [2.4, 2.2],
  [-2.4, -2.2],
  [2.4, -2.2],
  [0, 4.2],
  [0, -4.2],
  [-2.4, 0],
];
export function slotOffset(i: number, slot: number, count: number): THREE.Vector3 {
  if (count <= 1) return new THREE.Vector3();
  const side = sideOf(i);
  const [a, b] = SLOTS[slot % SLOTS.length]!;
  const k = count <= 2 ? 1.2 : 1;
  const out = along(side).multiplyScalar(a * k).addScaledVector(inward(side), b * k);
  if (count === 2) out.set(0, 0, 0).addScaledVector(along(side), slot === 0 ? -2.4 : 2.4);
  return out;
}

/** figures face the next field (corners: the next side) */
export function walkYaw(i: number): number {
  const d = along(sideOf(i));
  return Math.atan2(d.x, d.z);
}

// ---------- plaza ----------
export const PIGGY_POS = new THREE.Vector3(0, 0, -14);
export const DICE_TRAY = new THREE.Vector3(0, 0, 16);
export const TRAY_HALF_X = 13;
export const TRAY_HALF_Z = 8.5;
export const DECK_POS = { zufall: new THREE.Vector3(-26, 0, -14), stadtkasse: new THREE.Vector3(26, 0, -14) } as const;

/** money tray of the n-th seat (8 seats: two per side, near the inner edge of the tiles) */
export function trayFrame(seat: number): { pos: THREE.Vector3; yaw: number } {
  const side = seat % 4;
  const k = Math.floor(seat / 4) % 2;
  const a = k === 0 ? -16 : 16;
  const d = 37;
  const pos = [new THREE.Vector3(a, 0, d), new THREE.Vector3(-d, 0, a), new THREE.Vector3(-a, 0, -d), new THREE.Vector3(d, 0, -a)][side]!;
  return { pos, yaw: sideYaw(side) + Math.PI };
}

// ---------- loops (rail, ring road) ----------
/** point on a rounded-square loop of half size `half` and corner radius `r`, u in [0,1) (clockwise from above) */
export function loopPoint(half: number, r: number, u: number, out = new THREE.Vector3()): { p: THREE.Vector3; yaw: number } {
  const s = half - r;
  const straight = 2 * s;
  const arc = (Math.PI / 2) * r;
  const seg = straight + arc;
  const total = 4 * seg;
  let d = (((u % 1) + 1) % 1) * total;
  const side = Math.floor(d / seg);
  d -= side * seg;
  // local frame of side 0: east side going +z (x = half)
  let x: number;
  let z: number;
  let dirx: number;
  let dirz: number;
  if (d < straight) {
    x = half;
    z = -s + d;
    dirx = 0;
    dirz = 1;
  } else {
    const a = (d - straight) / r; // 0..π/2 turning towards −x
    x = s + Math.cos(a) * r;
    z = s + Math.sin(a) * r;
    dirx = -Math.sin(a);
    dirz = Math.cos(a);
  }
  // rotate by side × 90° (east → south → west → north)
  for (let k = 0; k < side; k++) {
    [x, z] = [-z, x];
    [dirx, dirz] = [-dirz, dirx];
  }
  out.set(x, 0, z);
  return { p: out, yaw: Math.atan2(dirx, dirz) };
}
export function loopLength(half: number, r: number): number {
  return 4 * (2 * (half - r) + (Math.PI / 2) * r);
}
