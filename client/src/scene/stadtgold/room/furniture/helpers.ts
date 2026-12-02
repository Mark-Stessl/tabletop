// Small geometry helpers shared by the attic furniture builders.

import * as THREE from 'three';
import { Kit, cyl, lathe, type PartOptions, type V3 } from '../../../room/kit';

const UP = new THREE.Vector3(0, 1, 0);

/** A tapered round rod from a (radius ra) to b (radius rb). */
export function taperRod(kit: Kit, mat: string, a: V3, b: V3, ra: number, rb: number, o: PartOptions = {}, seg = 12) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  const m = va.add(vb).multiplyScalar(0.5);
  kit.add(mat, cyl(rb, ra, len, seg), { ...o, p: [m.x, m.y, m.z], r: [e.x, e.y, e.z] });
}

/** Rounded rectangle shape in the xy plane, centred. */
export function roundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/**
 * A slab with a rounded-rectangle outline in the xz plane (w along x, d along z), rounded
 * (bevelled) edges, from y = 0 to y = h.
 */
export function roundSlab(w: number, d: number, h: number, corner: number, bevel: number, curveSeg = 10, hole?: THREE.Path) {
  const b = Math.min(bevel, h / 2 - 1e-3);
  const shape = roundedRectShape(w - 2 * b, d - 2 * b, Math.max(0.01, corner - b));
  if (hole) shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: h - 2 * b,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: curveSeg,
  });
  // extrusion runs along +z from -b to h - b: stand it up (z -> y)
  g.rotateX(-Math.PI / 2);
  g.translate(0, b, 0);
  return g;
}

/** Terracotta pot with a rim and a saucer; base at y = 0. Returns the soil height. */
export function terracottaPot(kit: Kit, r: number, h: number, color = '#b9683f') {
  // saucer
  kit.add('terracotta', lathe([[0, 0], [r * 0.95, 0], [r * 1.05, 0.12], [r * 1.12, 0.45], [r * 1.04, 0.45], [r * 0.98, 0.2], [0, 0.2]], 24), {
    color: new THREE.Color(color).multiplyScalar(0.92),
  });
  // pot body (tapered) with a thick rolled rim, open top with an inner wall down to the soil
  const rim = Math.min(1.1, h * 0.16);
  kit.add(
    'terracotta',
    lathe(
      [
        [0, 0.2],
        [r * 0.74, 0.2],
        [r * 0.8, 0.32],
        [r * 0.93, h - rim],
        [r * 1.04, h - rim],
        [r * 1.06, h - rim + 0.15],
        [r * 1.06, h - 0.1],
        [r * 1.02, h],
        [r * 0.92, h],
        [r * 0.9, h - 0.6],
        [0, h - 0.6],
      ],
      24,
    ),
    { color, cast: true },
  );
  // soil, slightly mounded
  kit.add('matte', lathe([[0, h - 0.62], [r * 0.9, h - 0.62], [r * 0.89, h - 0.4], [r * 0.5, h - 0.28], [0, h - 0.22]], 18), {
    color: '#3b2a1c',
  });
  return h - 0.3;
}
