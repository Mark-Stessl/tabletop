// The goal of the stream map: a four-leaf clover, as one vertex-coloured shape.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

function painted(geo: THREE.BufferGeometry, color: string) {
  const c = new THREE.Color(color);
  geo.deleteAttribute('uv');
  geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position!.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return geo;
}

/** one heart-shaped leaf: u runs from the stem outwards, v from side to side. It stays inside its quarter
 * and its height follows the way out, not u: sides that stand up in the middle or leaves in each other flicker */
function leaf() {
  const [nu, nv] = [36, 48];
  const pos: number[] = [];
  const rgb: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const u = i / nu;
      const a = (j / nv - 0.5) * 2;
      const notch = 1 - 0.3 * Math.exp(-((a / 0.2) ** 2));
      const out = u * notch * Math.max(0, 1 - Math.abs(a) ** 7) ** 0.35;
      const r = 0.052 * out;
      pos.push(Math.cos(a * 0.77) * r + 0.002, 0.046 + 0.017 * Math.sin(out * 2.3) - 0.011 * (1 - Math.min(1, Math.abs(a) * 2.2)) * out, Math.sin(a * 0.77) * r);
      const band = Math.exp(-(((u - 0.62 + Math.abs(a) * 0.16) / 0.055) ** 4));
      const c = mix('#3f9a3a', '#63bd4a', u).lerp(new THREE.Color('#c4ec9c'), band);
      rgb.push(c.r, c.g, c.b);
    }
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + nv + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export function cloverGeometry() {
  const parts = [painted(new THREE.CylinderGeometry(0.0034, 0.0046, 0.047, 12).translate(0, 0.0205, 0), '#8ccf62')];
  // a knob where the leaves meet
  parts.push(painted(new THREE.SphereGeometry(0.0046, 16, 12).translate(0, 0.045, 0), '#8ccf62'));
  for (let i = 0; i < 4; i++) parts.push(leaf().rotateY(0.4 + (i * Math.PI) / 2));
  return mergeGeometries(parts).scale(1.3, 1.3, 1.3).translate(0, 0.007, 0);
}
