// The goal of the stream map: a four-leaf clover with three small blossoms, as one vertex-coloured shape.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

function painted(geo: THREE.BufferGeometry, color: string) {
  const c = new THREE.Color(color);
  geo.deleteAttribute('uv');
  geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position!.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return geo;
}

/** one heart-shaped leaf: u runs from the stem outwards, v from side to side */
function leaf() {
  const [nu, nv] = [22, 26];
  const pos: number[] = [];
  const rgb: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const u = i / nu;
      const a = (j / nv - 0.5) * 2;
      const notch = 1 - 0.3 * Math.exp(-((a / 0.2) ** 2));
      const r = 0.052 * u * notch * Math.max(0, 1 - Math.abs(a) ** 7) ** 0.35;
      pos.push(Math.cos(a * 0.867) * r + 0.002, 0.046 + 0.017 * Math.sin(u * 2.3) - 0.011 * (1 - Math.min(1, Math.abs(a) * 2.2)) * u, Math.sin(a * 0.867) * r);
      const band = Math.abs(u - (0.62 - Math.abs(a) * 0.16)) < 0.055;
      const c = band ? new THREE.Color('#c4ec9c') : mix('#3f9a3a', '#63bd4a', u);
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
  const parts = [painted(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 48), '#86ad45'), painted(new THREE.CylinderGeometry(0.0034, 0.0046, 0.052, 12).translate(0, 0.022, 0), '#4e9440')];
  for (let i = 0; i < 4; i++) parts.push(leaf().rotateY(0.4 + (i * Math.PI) / 2));
  for (const [x, z, h, s] of [[0.044, 0.036, 0.03, 1], [-0.046, 0.03, 0.024, 0.85], [0.006, -0.054, 0.026, 0.9]] as const) {
    parts.push(painted(new THREE.CylinderGeometry(0.0014, 0.0018, h, 8).translate(x, h / 2, z), '#5d9f48'));
    for (let i = 0; i < 26; i++) {
      const y = 1 - (i / 25) * 1.5;
      const r = Math.sqrt(Math.max(0, 1 - y * y)) * 0.0085 * s;
      const bud = new THREE.SphereGeometry(0.0031 * s, 8, 6).translate(x + Math.cos(i * 2.4) * r, h + 0.004 + y * 0.0085 * s, z + Math.sin(i * 2.4) * r);
      parts.push(painted(bud, i > 16 ? '#f2a8c8' : '#fff6fa'));
    }
  }
  return mergeGeometries(parts).scale(1.3, 1.3, 1.3).translate(0, 0.007, 0);
}
