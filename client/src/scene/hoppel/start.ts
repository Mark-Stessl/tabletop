// What stands on the play table round every Hoppelstumpf map: the start places in the corners, and the landing at the
// right-hand side of the table where the cards lie.
import * as THREE from 'three';
import { garden, type P2, Skin, solid, TABLE, V } from './parts';

/** the four places of a team in its corner */
export interface Seat {
  color: string;
  spots: P2[];
}
/** a rabbit sits this much above the table there */
export const PAD_H = 0.0095;
/** the middle of the landing, and how long it is */
const [SIDE, MIDDLE, LONG] = [0.665, 0.005, 0.46];
/** where the cards lie on it */
export const DECK = V(SIDE, TABLE + 0.0122, 0.115);
export const DISCARD = V(SIDE, TABLE + 0.0122, -0.105);

export function layStart(seats: Seat[], landing: boolean): THREE.Mesh {
  const K = garden();
  const { add } = K;
  for (const { color, spots } of seats) {
    const deep = new THREE.Color(color).multiplyScalar(0.62).getStyle();
    const pale = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.62).getStyle();
    for (const [x, z] of spots) {
      add(new THREE.CylinderGeometry(0.0325, 0.034, 0.0072, 34).translate(x, TABLE + 0.0036, z), deep, 0.02);
      add(new THREE.CylinderGeometry(0.0312, 0.0325, 0.0022, 34).translate(x, TABLE + 0.0082, z), color, 0.02);
      add(new THREE.TorusGeometry(0.0272, 0.0011, 5, 36).rotateX(Math.PI / 2).translate(x, TABLE + 0.0094, z), pale, 0);
    }
    // their flag behind them, at the edge of the table
    const [cx, cz] = [0, 1].map((q) => spots.reduce((s, p) => s + p[q]!, 0) / spots.length) as P2;
    const [x, z] = [cx + Math.sign(cx) * 0.078, cz - 0.08];
    add(new THREE.CylinderGeometry(0.0105, 0.0125, 0.005, 16).translate(x, TABLE + 0.0025, z), '#8a5a30');
    add(new THREE.CylinderGeometry(0.0022, 0.0028, 0.15, 8).translate(x, TABLE + 0.075, z), '#8a5a30');
    add(new THREE.SphereGeometry(0.0052, 9, 7).translate(x, TABLE + 0.152, z), '#f0b93a', 0.02);
    const f = new Skin();
    const q = x < 0 ? 1 : -1;
    for (const w of [0.0004, -0.0004]) f.tri([x, TABLE + 0.146, z + w], [x, TABLE + 0.112, z + w], [x + q * 0.046, TABLE + 0.129, z + w], color, 0.02);
    K.land.push(f.geometry());
  }
  if (landing) {
    for (let b = 0; b < 4; b++) add(new THREE.BoxGeometry(0.048, 0.014, LONG).translate(SIDE + (b - 1.5) * 0.0505, TABLE + 0.005, MIDDLE), b % 2 ? '#c98d4f' : '#d99f5e', 0.03);
    for (const a of [-1, 1])
      for (const c of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.008, 0.009, 0.14, 8).translate(SIDE + a * 0.1, TABLE - 0.045, MIDDLE + (c * LONG) / 2), '#7a4a26', 0.05);
        add(new THREE.SphereGeometry(0.0095, 9, 7).translate(SIDE + a * 0.1, TABLE + 0.028, MIDDLE + (c * LONG) / 2), '#f0b93a', 0.02);
      }
  }
  return solid(K.land);
}
