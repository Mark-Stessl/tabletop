// What stands on the play table round every Hoppelstumpf map: the start places in the corners, and the tray at the
// right-hand side for the cards.
import * as THREE from 'three';
import { garden, type P2, Skin, solid, TABLE, V } from './parts';

/** the four places of a team in its corner */
export interface Seat {
  color: string;
  spots: P2[];
}
/** a rabbit sits this much above the table there */
export const PAD_H = 0.0095;
/** the middle of the tray, half its width and its length inside */
const [SIDE, MIDDLE, HALF, LONG] = [0.665, 0.005, 0.088, 0.45];
/** where the cards lie on it */
export const DECK = V(SIDE, TABLE + 0.0036, 0.115);
export const DISCARD = V(SIDE, TABLE + 0.0036, -0.105);

export function layStart(seats: Seat[], tray: boolean): THREE.Mesh {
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
  if (tray) {
    // a flat wooden tray with a rim
    const round = <X extends THREE.Path>(s: X, w: number, l: number, r: number): X => {
      s.moveTo(-w + r, -l);
      s.lineTo(w - r, -l).absarc(w - r, -l + r, r, -Math.PI / 2, 0, false);
      s.lineTo(w, l - r).absarc(w - r, l - r, r, 0, Math.PI / 2, false);
      s.lineTo(-w + r, l).absarc(-w + r, l - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(-w, -l + r).absarc(-w + r, -l + r, r, Math.PI, Math.PI * 1.5, false);
      return s;
    };
    const lay = (s: THREE.Shape, depth: number, bevel: number) =>
      new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(SIDE, TABLE + bevel, MIDDLE);
    const rim = round(new THREE.Shape(), HALF + 0.012, LONG / 2 + 0.012, 0.03);
    rim.holes.push(round(new THREE.Path(), HALF, LONG / 2, 0.02));
    add(lay(rim, 0.013, 0.002), '#96602f', 0.02);
    add(lay(round(new THREE.Shape(), HALF + 0.004, LONG / 2 + 0.004, 0.024), 0.003, 0), '#d9a062', 0);
  }
  return solid(K.land);
}
