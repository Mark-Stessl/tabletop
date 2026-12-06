// The dice tray: a felt-lined walnut box on the table in front of the player whose turn it is, to the
// right of their money. The dice
// are thrown into it and come to rest in it; when the turn passes they slide over to the next
// player's tray. The physics walls, the hand and the automatic gesture all use the current tray.

import * as THREE from 'three';
import { BOARD_SIZE, seatAzimuth, seatSpot } from '../stadtgold/geometry';
import { TABLE } from '../stadtgold/room/dims';

/** inner half size (along the seat's edge / towards the board), rim height and thickness */
export const TRAY = { hw: 4.0, hd: 2.7, rim: 0.38, wall: 0.18 } as const;
/** centre: this far from the table centre, this far to the side of the seat's money */
const TRAY_R = BOARD_SIZE / 2 + 3.2;
const TRAY_SIDE = 7.6;
/** the banker's tray in front of each seat (same as SgTable) */
const MONEY_R = BOARD_SIZE / 2 + 1.45;

export interface Tray {
  x: number;
  z: number;
  /** rotation about +Y; tray-local +z points to the player, +x to their right */
  yaw: number;
}

/** where a seat's money tray lies (SgTable): the seat spot, slid along the edge towards the middle when
 * the dice tray on its right would otherwise hang over the table's end */
export function seatBase(az: number): { x: number; z: number; yaw: number } {
  const own = cornerBase(az);
  if (seatCount < 2) return own;
  // two seats on one edge (7 players): slide further until this tray keeps off the others' money and
  // this money off the others' trays
  const others = Array.from({ length: seatCount }, (_, i) => seatAzimuth(i, seatCount))
    .filter((a) => Math.abs(a - az) > 1e-6)
    .map((a) => { const b = cornerBase(a); return { money: b, tray: trayFrom(b) }; });
  const c = Math.cos(own.yaw);
  const sn = Math.sin(own.yaw);
  for (let shift = 0; shift > -8; shift -= 0.25) {
    const b = { x: own.x + c * shift, z: own.z - sn * shift, yaw: own.yaw };
    const t = trayFrom(b);
    if (!trayOnTable(t)) break;
    if (others.every((o) => !hit(t, TRAY_EXT, o.money, MONEY_EXT) && !hit(b, MONEY_EXT, o.tray, TRAY_EXT))) return b;
  }
  return own;
}

/** how many seats are at the table (set by SgTable before it lays them out) */
let seatCount = 0;
export function setSeatCount(n: number) {
  seatCount = n;
}
const TRAY_EXT = [TRAY.hw + TRAY.wall + 0.2, TRAY.hd + TRAY.wall + 0.2] as const;
const MONEY_EXT = [2.65, 1.0] as const;
/** do two edge-aligned rectangles (half sizes along / across their edge) overlap? */
function hit(a: { x: number; z: number; yaw: number }, ea: readonly [number, number], b: { x: number; z: number; yaw: number }, eb: readonly [number, number]) {
  const ext = (p: { yaw: number }, e: readonly [number, number]) => (Math.abs(Math.sin(p.yaw)) > 0.5 ? [e[1], e[0]] : [e[0], e[1]]);
  const [ax, az] = ext(a, ea);
  const [bx, bz] = ext(b, eb);
  return Math.abs(a.x - b.x) < ax! + bx! && Math.abs(a.z - b.z) < az! + bz!;
}
function trayFrom(m: { x: number; z: number; yaw: number }): Tray {
  const out = TRAY_R - MONEY_R;
  const c = Math.cos(m.yaw);
  const sn = Math.sin(m.yaw);
  return { x: m.x + c * TRAY_SIDE + sn * out, z: m.z - sn * TRAY_SIDE + c * out, yaw: m.yaw };
}
function trayOnTable(t: Tray): boolean {
  const c = Math.cos(t.yaw);
  const sn = Math.sin(t.yaw);
  const ex = TRAY.hw + TRAY.wall + 0.25;
  const ez = TRAY.hd + TRAY.wall + 0.25;
  return [-1, 1].every((u) => [-1, 1].every((v) => onTable(t.x + c * u * ex + sn * v * ez, t.z - sn * u * ex + c * v * ez)));
}

/** the seat spot slid along the edge until its dice tray lies wholly on the table */
function cornerBase(az: number): { x: number; z: number; yaw: number } {
  const m = seatSpot(az, MONEY_R);
  const c = Math.cos(m.yaw);
  const sn = Math.sin(m.yaw);
  const out = TRAY_R - MONEY_R;
  const ex = TRAY.hw + TRAY.wall + 0.25;
  const ez = TRAY.hd + TRAY.wall + 0.25;
  // slide left in small steps until all four corners of the tray lie on the rounded table top
  for (let shift = 0; shift > -16; shift -= 0.25) {
    const tx = m.x + c * (TRAY_SIDE + shift) + sn * out;
    const tz = m.z - sn * (TRAY_SIDE + shift) + c * out;
    const ok = [-1, 1].every((u) => [-1, 1].every((v) => onTable(tx + c * u * ex + sn * v * ez, tz - sn * u * ex + c * v * ez)));
    if (ok) return { x: m.x + c * shift, z: m.z - sn * shift, yaw: m.yaw };
  }
  return m;
}

/** is world (x, z) on the rounded table top? */
function onTable(x: number, z: number): boolean {
  const h = TABLE.size / 2;
  const r = TABLE.radius;
  const qx = Math.max(Math.abs(x) - (h - r), 0);
  const qz = Math.max(Math.abs(z) - (h - r), 0);
  return Math.abs(x) <= h && Math.abs(z) <= h && Math.hypot(qx, qz) <= r;
}

export function trayAt(az: number): Tray {
  // measured from the seat's money tray (SgTable MONEY_R), so a corner seat's tray never lands on its own
  // money: to the player's right along the edge, a bit further out from the board
  return trayFrom(seatBase(az));
}

/** the tray the dice are thrown into now (set every frame by SgDice) */
export let tray: Tray = trayAt(0);
export function setTray(t: Tray) {
  tray = t;
}

/** world -> tray-local (u along the seat's edge, v towards the player) */
export function toTray(x: number, z: number, t: Tray = tray): [number, number] {
  const dx = x - t.x;
  const dz = z - t.z;
  const c = Math.cos(t.yaw);
  const s = Math.sin(t.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}
/** tray-local -> world (x, z) */
export function fromTray(u: number, v: number, t: Tray = tray): [number, number] {
  const c = Math.cos(t.yaw);
  const s = Math.sin(t.yaw);
  return [t.x + u * c + v * s, t.z - u * s + v * c];
}

/** keeps a point's x / z at least `m` inside the current tray's walls (in place) */
export function clampToTray(p: THREE.Vector3, m: number): THREE.Vector3 {
  const [u, v] = toTray(p.x, p.z);
  const [x, z] = fromTray(THREE.MathUtils.clamp(u, -TRAY.hw + m, TRAY.hw - m), THREE.MathUtils.clamp(v, -TRAY.hd + m, TRAY.hd - m));
  p.x = x;
  p.z = z;
  return p;
}

export function inTray(p: THREE.Vector3, t: Tray = tray): boolean {
  const [u, v] = toTray(p.x, p.z, t);
  return Math.abs(u) < TRAY.hw && Math.abs(v) < TRAY.hd;
}

/** where the dice lie in a tray before anyone threw them */
export function trayRest(t: Tray, y: number): THREE.Vector3[] {
  return [
    [-0.45, 0.15],
    [0.5, -0.2],
  ].map(([u, v]) => {
    const [x, z] = fromTray(u!, v!, t);
    return new THREE.Vector3(x, y, z);
  });
}

/** set while a player holds the dice in their hand (the free camera then ignores the drag) */
export const diceHold = { held: false };
