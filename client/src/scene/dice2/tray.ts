// The dice tray: a felt-lined walnut box on the table in front of the player whose turn it is, to the
// right of their money (left where the right side would run off the table's rounded corner). The dice
// are thrown into it and come to rest in it; when the turn passes they slide over to the next
// player's tray. The physics walls, the hand and the automatic gesture all use the current tray.

import * as THREE from 'three';
import { BOARD_SIZE, seatSpot } from '../stadtgold/geometry';
import { TABLE } from '../stadtgold/room/dims';

/** inner half size (along the seat's edge / towards the board), rim height and thickness */
export const TRAY = { hw: 2.85, hd: 1.9, rim: 0.34, wall: 0.16 } as const;
/** centre: this far from the table centre, this far to the side of the seat's money */
const TRAY_R = BOARD_SIZE / 2 + 2.4;
const TRAY_SIDE = 5.9;

export interface Tray {
  x: number;
  z: number;
  /** rotation about +Y; tray-local +z points to the player, +x to their right */
  yaw: number;
}

/** is world (x, z) at least `m` inside the rounded table top? */
function onTable(x: number, z: number, m: number): boolean {
  const h = TABLE.size / 2 - m;
  const r = Math.max(0.01, TABLE.radius - m);
  const qx = Math.max(Math.abs(x) - (h - r), 0);
  const qz = Math.max(Math.abs(z) - (h - r), 0);
  return Math.abs(x) <= h && Math.abs(z) <= h && Math.hypot(qx, qz) <= r;
}

export function trayAt(az: number): Tray {
  const s = seatSpot(az, TRAY_R);
  const at = (side: number) => ({ x: s.x + Math.cos(s.yaw) * side, z: s.z - Math.sin(s.yaw) * side, yaw: s.yaw });
  const right = at(TRAY_SIDE);
  return onTable(right.x, right.z, Math.hypot(TRAY.hw, TRAY.hd) + 0.3) ? right : at(-TRAY_SIDE);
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
