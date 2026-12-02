// Rest soft parts against each other without clipping: slide a shape along a direction until it
// touches a support (ray casts against the support's real geometry), then press the few vertices
// that still reach into it flat against its surface.

import * as THREE from 'three';

const ray = new THREE.Raycaster();
const hitMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const FAR = 400;

/** A ray-castable support built from a geometry already in its final (local-frame) position. */
export function support(g: THREE.BufferGeometry) {
  const m = new THREE.Mesh(g, hitMat);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  m.updateMatrixWorld();
  return m;
}

/**
 * Signed distance from p along dir to the support's first surface, measured from far upstream
 * (negative = p is already inside / past that surface). Infinity if the line misses the support.
 */
function along(p: THREE.Vector3, dir: THREE.Vector3, s: THREE.Mesh) {
  ray.set(p.clone().addScaledVector(dir, -FAR), dir);
  ray.far = FAR * 2;
  const hits = ray.intersectObject(s, false);
  return hits.length ? hits[0].distance - FAR : Infinity;
}

/** Translate g along dir until it is `gap` away from the support (also backs out of it). */
export function slideTo(g: THREE.BufferGeometry, s: THREE.Mesh, dir: THREE.Vector3, gap = 0.02) {
  const d = dir.clone().normalize();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  let t = Infinity;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    t = Math.min(t, along(p, d, s));
  }
  if (Number.isFinite(t)) g.translate(d.x * (t - gap), d.y * (t - gap), d.z * (t - gap));
  return Number.isFinite(t) ? t - gap : 0;
}

/**
 * Keep every vertex at least `gap` in front of the support (seen along dir): vertices that reach
 * into it are pressed onto its surface; those within `soft` are eased, so the shape looks squashed.
 */
export function pressOn(g: THREE.BufferGeometry, s: THREE.Mesh, dir: THREE.Vector3, gap = 0.02, soft = 0.25) {
  const d = dir.clone().normalize();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const t = along(p, d, s) - gap;
    if (!Number.isFinite(t) || t >= soft) continue;
    // t < soft: ease to a smooth minimum distance (never past the surface)
    const nt = soft * Math.exp(t / soft - 1);
    p.addScaledVector(d, t - nt);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Distance (along dir) from each vertex to the support, for contact shading. */
export function gapTo(p: THREE.Vector3, s: THREE.Mesh, dir: THREE.Vector3) {
  return along(p, dir.clone().normalize(), s);
}
