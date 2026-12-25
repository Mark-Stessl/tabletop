// The things standing about in the yard: wrought-iron torches with living flames, and the coins of the hoard.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const turned = (profile: [number, number][], sides: number) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);

/** a coin with a raised rim and a boss in the middle, facets and all */
export function coinGeometry() {
  const g = flat(turned([[0.001, -0.025], [0.17, -0.025], [0.17, 0.022], [0.148, 0.036], [0.126, 0.018], [0.062, 0.018], [0.001, 0.04]], 14));
  g.computeVertexNormals();
  return g;
}

// ---------- the torches ----------

/** everything of a torch that stands still, one geometry per metal; the ground is at -0.62 */
function ironwork() {
  const parts = { stone: [] as THREE.BufferGeometry[], iron: [] as THREE.BufferGeometry[], brass: [] as THREE.BufferGeometry[], coal: [] as THREE.BufferGeometry[] };
  const add = (to: keyof typeof parts, g: THREE.BufferGeometry, x = 0, y = 0, z = 0) => parts[to].push(flat(g).translate(x, y, z));
  const ring = (r: number, thick: number) => new THREE.TorusGeometry(r, thick, 8, 20).rotateX(Math.PI / 2);

  add('stone', new THREE.CylinderGeometry(0.36, 0.48, 0.22, 8), 0, -0.51, 0);
  add('stone', new THREE.CylinderGeometry(0.22, 0.3, 0.16, 8), 0, -0.32, 0);
  add('iron', new THREE.CylinderGeometry(0.07, 0.1, 2.25, 10), 0, 0.88, 0);
  // two bands wound round the shaft
  for (const turn of [0, Math.PI]) {
    const wound = new THREE.CatmullRomCurve3(Array.from({ length: 29 }, (_, i) => new THREE.Vector3(Math.cos(turn + i * 0.45) * 0.1, 0.45 + i * 0.033, Math.sin(turn + i * 0.45) * 0.1)));
    add('iron', new THREE.TubeGeometry(wound, 60, 0.019, 6));
  }
  for (const [y, r] of [[-0.18, 0.12], [0.42, 0.11], [1.44, 0.1], [1.9, 0.1]] as const) add('brass', ring(r, 0.032), 0, y, 0);
  add('brass', new THREE.SphereGeometry(0.13, 16, 10), 0, 2.02, 0);
  // the fire basket: a cup, six claws with points, a band holding them
  add('iron', turned([[0.02, 0], [0.15, 0.02], [0.25, 0.1], [0.3, 0.22], [0.33, 0.23], [0.32, 0.25], [0.27, 0.22], [0.22, 0.14], [0.02, 0.1]], 24), 0, 2.04, 0);
  add('brass', ring(0.32, 0.022), 0, 2.28, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const at = (r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    add('iron', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0.22, 2.14), at(0.38, 2.32), at(0.37, 2.54), at(0.46, 2.7)]), 20, 0.024, 6));
    const tip = at(0.47, 2.75);
    add('brass', new THREE.ConeGeometry(0.038, 0.13, 8), tip.x, tip.y, tip.z);
  }
  add('iron', ring(0.375, 0.022), 0, 2.5, 0);
  for (let i = 0; i < 9; i++) {
    const r = i < 6 ? 0.17 : 0.07;
    add('coal', new THREE.DodecahedronGeometry(0.09), Math.cos(i * 1.9) * r, 2.22 + (i % 3) * 0.02, Math.sin(i * 1.9) * r);
  }
  return parts;
}

const FLAME_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uPhase;
varying float vH;
varying vec3 vN;
varying vec3 vView;
void main() {
  vec3 p = position;
  float h = p.y / 0.82;
  float a = atan(p.z, p.x);
  float lick = 1.0 + 0.22 * sin(a * 3.0 + uTime * 9.0 - p.y * 12.0 + uPhase) * h;
  p.xz *= lick;
  p.x += (sin(uTime * 7.0 + p.y * 9.0 + uPhase) + 0.5 * sin(uTime * 13.0 - p.y * 17.0 + uPhase)) * 0.07 * h * h;
  p.z += cos(uTime * 6.0 + p.y * 11.0 + uPhase * 1.7) * 0.065 * h * h;
  p.y *= 1.0 + 0.14 * sin(uTime * 8.0 + uPhase) + 0.09 * sin(uTime * 19.0 + a * 4.0 + uPhase) * h;
  vH = h;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FLAME_FRAGMENT = /* glsl */ `
uniform vec3 uLow;
uniform vec3 uHigh;
uniform float uAlpha;
varying float vH;
varying vec3 vN;
varying vec3 vView;
void main() {
  float facing = abs(dot(normalize(vN), normalize(vView)));
  float a = uAlpha * smoothstep(0.05, 0.8, facing) * (1.0 - smoothstep(0.5, 1.0, vH)) * smoothstep(0.0, 0.1, vH);
  gl_FragColor = vec4(mix(uLow, uHigh, smoothstep(0.0, 0.85, vH)), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * The torches at the given spots. The ironwork of all of them is drawn in one go per metal; each has its own
 * three tongues of flame and a few sparks. Returns what moves them.
 */
export function createTorches(scene: THREE.Scene, spots: THREE.Vector3[], spark: THREE.Texture) {
  const metal = (color: string, roughness: number, metalness: number) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const skin = {
    stone: new THREE.MeshStandardMaterial({ color: '#453d60', roughness: 0.95, flatShading: true }),
    iron: metal('#4a4456', 0.42, 0.75),
    brass: metal('#d59a3a', 0.3, 0.9),
    coal: new THREE.MeshStandardMaterial({ color: '#2a0e06', emissive: '#ff5a14', emissiveIntensity: 1.6, roughness: 1, flatShading: true }),
  };
  const parts = ironwork();
  const m = new THREE.Matrix4();
  for (const name of Object.keys(parts) as (keyof typeof parts)[]) {
    const mesh = new THREE.InstancedMesh(mergeGeometries(parts[name])!, skin[name], spots.length);
    spots.forEach((s, i) => mesh.setMatrixAt(i, m.makeTranslation(s.x, 0, s.z)));
    mesh.castShadow = name !== 'coal';
    scene.add(mesh);
  }

  const shape = turned([[0.001, 0], [0.15, 0.05], [0.23, 0.17], [0.2, 0.32], [0.12, 0.5], [0.055, 0.66], [0.001, 0.82]], 24);
  const time = { value: 0 };
  spots.forEach((s, i) => {
    for (const [wide, tall, low, high, alpha] of [
      [1.1, 1.35, '#ff6a10', '#b01c06', 0.85],
      [0.8, 1.05, '#ffae26', '#ff4a0a', 0.9],
      [0.46, 0.7, '#fff4c0', '#ffb62c', 1],
    ] as const) {
      const flame = new THREE.Mesh(
        shape,
        new THREE.ShaderMaterial({
          uniforms: { uTime: time, uPhase: { value: i * 1.7 + wide * 5 }, uLow: { value: new THREE.Color(low) }, uHigh: { value: new THREE.Color(high) }, uAlpha: { value: alpha } },
          vertexShader: FLAME_VERTEX,
          fragmentShader: FLAME_FRAGMENT,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      flame.position.set(s.x, 2.2, s.z);
      flame.scale.set(wide, tall, wide);
      scene.add(flame);
    }
  });

  const each = 9;
  const pos = new Float32Array(spots.length * each * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffc066', map: spark, size: 0.11, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparks.frustumCulled = false;
  scene.add(sparks);

  return (t: number) => {
    time.value = t;
    spots.forEach((s, i) => {
      for (let k = 0; k < each; k++) {
        const up = (t * (0.55 + (k % 4) * 0.12) + k * 0.37 + i * 0.21) % 1;
        const n = (i * each + k) * 3;
        pos[n] = s.x + Math.sin(k * 2.4 + t * 2) * (0.08 + up * 0.22);
        pos[n + 1] = 2.5 + up * 1.5;
        pos[n + 2] = s.z + Math.cos(k * 1.7 + t * 1.6) * (0.08 + up * 0.22);
      }
    });
    geo.attributes.position!.needsUpdate = true;
  };
}
