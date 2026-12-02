// Steering: which pips are painted where. The collider is a symmetric cube, so the flight never
// depends on the pip layout; after a throw is simulated we only choose the constant rotation of the
// pip mesh inside the body (one of the cube's 24 symmetries) that puts the decided value on top.

import * as THREE from 'three';
import { DIE_FACE_NORMALS } from '@tabletop/shared';

const AXES = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
];

/** The 24 rotations that map the cube onto itself. */
export const CUBE_ROTATIONS: THREE.Quaternion[] = (() => {
  const out: THREE.Quaternion[] = [];
  const m = new THREE.Matrix4();
  for (const a of AXES) {
    for (const b of AXES) {
      if (Math.abs(a.dot(b)) > 0.5) continue;
      const c = new THREE.Vector3().crossVectors(a, b);
      m.makeBasis(a, b, c);
      out.push(new THREE.Quaternion().setFromRotationMatrix(m).normalize());
    }
  }
  return out;
})();

export function faceNormal(value: number): THREE.Vector3 {
  const n = DIE_FACE_NORMALS[value] ?? [0, 1, 0];
  return new THREE.Vector3(n[0], n[1], n[2]);
}

const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
const inv = new THREE.Quaternion();

/** Local axis of the body that points most upward, and how much (1 = flat). */
export function topLocalAxis(bodyQuat: THREE.Quaternion): { axis: THREE.Vector3; up: number } {
  let best = AXES[2];
  let bestDot = -2;
  for (const a of AXES) {
    const d = tmp.copy(a).applyQuaternion(bodyQuat).dot(UP);
    if (d > bestDot) {
      bestDot = d;
      best = a;
    }
  }
  return { axis: best.clone(), up: bestDot };
}

/**
 * Pip-mesh rotation R with R·N[value] = local top axis of the resting body. Of the four candidates
 * the one closest to `prev` is used, so as few pips as possible change place.
 */
export function chooseFaceOffset(value: number, restQuat: THREE.Quaternion, prev: THREE.Quaternion): THREE.Quaternion {
  const top = topLocalAxis(restQuat).axis;
  const n = faceNormal(value);
  let best: THREE.Quaternion | null = null;
  let bestDot = -1;
  for (const r of CUBE_ROTATIONS) {
    if (tmp.copy(n).applyQuaternion(r).dot(top) < 0.99) continue;
    const d = Math.abs(r.dot(prev));
    if (d > bestDot) {
      bestDot = d;
      best = r;
    }
  }
  return (best ?? CUBE_ROTATIONS[0]).clone();
}

/** Value shown on top for a body orientation and pip offset. */
export function valueOnTop(bodyQuat: THREE.Quaternion, offset: THREE.Quaternion): number {
  const top = topLocalAxis(bodyQuat).axis;
  // pip layout coordinates of the top face
  inv.copy(offset).invert();
  tmp.copy(top).applyQuaternion(inv);
  let best = 1;
  let bestDot = -2;
  for (let v = 1; v <= 6; v++) {
    const d = faceNormal(v).dot(tmp);
    if (d > bestDot) {
      bestDot = d;
      best = v;
    }
  }
  return best;
}
