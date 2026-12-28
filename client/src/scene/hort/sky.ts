// The night over the castle: the milky way, stars that twinkle, a low moon, thin clouds drifting past it, and
// now and then a shooting star. It moves with the camera, so it is always infinitely far away.

import * as THREE from 'three';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';
import { canvas } from './look';

const FAR = 150;
const noise = new ImprovedNoise();
function cloudy(x: number, y: number, z: number, octaves: number) {
  let [sum, gain] = [0, 0.5];
  for (let o = 0; o < octaves; o++) {
    sum += noise.noise(x, y, z) * gain;
    [x, y, z, gain] = [x * 2.03, y * 2.03, z * 2.03, gain * 0.5];
  }
  return sum;
}
const smooth = THREE.MathUtils.smoothstep;

/** the milky way runs across the sky along this circle */
const POLE = new THREE.Vector3(0.62, 0.5, -0.6).normalize();

/** a picture for the inside of a sphere: `at` gets the direction and returns r, g, b, a (0..1) */
function wrap(w: number, h: number, at: (d: THREE.Vector3) => [number, number, number, number]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  const d = new THREE.Vector3();
  for (let y = 0; y < h; y++) {
    const up = (y / h) * Math.PI;
    for (let x = 0; x < w; x++) {
      const a = (x / w) * Math.PI * 2;
      // the way a sphere is unrolled
      d.set(-Math.cos(a) * Math.sin(up), Math.cos(up), Math.sin(a) * Math.sin(up));
      // a grain finer than one step of colour, so the dark sky shows no bands
      const grain = (Math.random() - 0.5) / 160;
      const [r, gr, b, al] = at(d);
      img.data.set([(r + grain) * 255, (gr + grain) * 255, (b + grain) * 255, al * 255], (y * w + x) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

const paintSky = () =>
  wrap(1024, 512, (d) => {
    const e = Math.max(0, d.y);
    // deep blue overhead, a paler haze over the walls
    const k = (1 - e) ** 7;
    let [r, g, b] = [0.018 + 0.15 * k, 0.03 + 0.19 * k, 0.1 + 0.33 * k];
    const off = Math.abs(d.dot(POLE) + cloudy(d.x * 2, d.y * 2, d.z * 2, 2) * 0.12);
    if (d.y > -0.1 && off < 0.6) {
      const mist = 0.5 + cloudy(d.x * 4 + 7, d.y * 4, d.z * 4, 4) * 1.3;
      const dust = smooth(cloudy(d.x * 6, d.y * 6 + 3, d.z * 6, 4), 0.02, 0.24) * Math.exp(-((off / 0.13) ** 2));
      const wide = Math.exp(-((off / 0.3) ** 2)) * Math.max(0, mist);
      const core = Math.exp(-((off / 0.12) ** 2)) * Math.max(0, mist);
      const lit = 1 - 0.75 * dust;
      r += (0.18 * wide + 0.42 * core) * lit;
      g += (0.17 * wide + 0.36 * core) * lit;
      b += (0.33 * wide + 0.46 * core) * lit;
    }
    return [r, g, b, 1];
  });

const paintClouds = () =>
  wrap(1024, 512, (d) => {
    if (d.y < -0.02 || d.y > 0.6) return [0, 0, 0, 0];
    const n = cloudy(d.x * 2.6, d.y * 11, d.z * 2.6, 5);
    return [0.5, 0.55, 0.85, 0.62 * smooth(n, 0.05, 0.42) * smooth(d.y, -0.02, 0.05) * (1 - smooth(d.y, 0.25, 0.6))];
  });

const paintMoon = () =>
  canvas((g) => {
    const img = g.createImageData(512, 512);
    const pits = Array.from({ length: 46 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, r: 0.02 + Math.random() ** 3 * 0.13 }));
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const [u, v] = [(x - 256) / 246, (y - 256) / 246];
        const d = Math.hypot(u, v);
        if (d > 1.02) continue;
        const z = Math.sqrt(Math.max(0, 1 - d * d));
        // the dark seas, then the craters with a lit and a shaded rim
        let light = 0.97 - 0.3 * smooth(cloudy(u * 1.5 + 4, v * 1.5, z * 1.5, 4), 0.0, 0.2) + cloudy(u * 7, v * 7, z * 7, 3) * 0.16;
        for (const p of pits) {
          const [dx, dy] = [(u - p.x) / p.r, (v - p.y) / p.r];
          const q = Math.hypot(dx, dy);
          if (q < 1.25) light += (q < 0.85 ? -0.07 : 0.07) + ((dx + dy) / (q + 0.01)) * 0.07 * smooth(q, 0.4, 0.95);
        }
        light *= 0.62 + 0.38 * z ** 0.5;
        img.data.set([light * 255, light * 246, light * 222, 255 * (1 - smooth(d, 0.985, 1.01))], (y * 512 + x) * 4);
      }
    }
    g.putImageData(img, 0, 0);
  }, 512);

const STAR_VERTEX = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
uniform float uTime;
uniform float uRatio;
varying vec3 vColor;
void main() {
  // near the ground the air makes them flicker more
  float low = 1.0 - smoothstep(0.0, 0.5, position.y / ${FAR.toFixed(1)});
  float blink = 1.0 - (0.18 + 0.3 * low) * (0.5 + 0.5 * sin(uTime * (1.2 + fract(aPhase) * 3.0) + aPhase * 6.28));
  vColor = aColor * blink * smoothstep(-0.01, 0.1, position.y / ${FAR.toFixed(1)});
  gl_PointSize = aSize * uRatio;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const STAR_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = exp(-d * d * 5.0) * (1.0 - smoothstep(0.8, 1.0, d));
  gl_FragColor = vec4(vColor * a, 1.0);
}`;

function stars() {
  const n = 3200;
  const [pos, color, size, phase]: number[][] = [[], [], [], []];
  const d = new THREE.Vector3();
  const tints = [[1, 1, 1], [0.75, 0.85, 1], [1, 0.9, 0.74], [0.86, 0.9, 1], [1, 0.8, 0.66]];
  while (size.length < n) {
    d.randomDirection();
    d.y = Math.abs(d.y);
    // half of them belong to the milky way
    if (size.length % 2 && Math.random() > Math.exp(-((d.dot(POLE) / 0.2) ** 2))) continue;
    pos.push(d.x * FAR * 0.98, d.y * FAR * 0.98, d.z * FAR * 0.98);
    const bright = Math.random() ** 9;
    const tint = tints[Math.floor(Math.random() * tints.length)]!;
    const l = 0.42 + 0.5 * Math.random() + bright * 0.6;
    color.push(tint[0]! * l, tint[1]! * l, tint[2]! * l);
    size.push(2.3 + Math.random() * 1.8 + bright * 7.5);
    phase.push(Math.random() * 10);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
  return g;
}

/** where the moon stands: low over the wall, right of the ruin as the game begins */
export const MOON = new THREE.Vector3(-Math.sin(0.7), 0, -Math.cos(0.7)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.16).setY(0.028).normalize();

/** returns what moves it; `eye` is where it is seen from */
export function createSky(scene: THREE.Scene, glowMap: THREE.Texture) {
  const sky = new THREE.Group();
  scene.add(sky);
  // from the back to the front, all of it behind everything else
  const layer = (o: THREE.Object3D, order: number) => {
    o.renderOrder = order;
    o.frustumCulled = false;
    sky.add(o);
    return o;
  };
  const plain = { depthWrite: false, depthTest: false, fog: false, toneMapped: false };
  layer(new THREE.Mesh(new THREE.SphereGeometry(FAR, 48, 24), new THREE.MeshBasicMaterial({ map: paintSky(), side: THREE.BackSide, ...plain })), -10);
  const uniforms = { uTime: { value: 0 }, uRatio: { value: 1 } };
  const transparentBehind = { transparent: false, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false };
  layer(new THREE.Points(stars(), new THREE.ShaderMaterial({ uniforms, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT, ...transparentBehind })), -9);

  const at = MOON.clone().multiplyScalar(FAR * 0.95);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(74, 74), new THREE.MeshBasicMaterial({ map: glowMap, color: '#8f9cf0', opacity: 0.5, ...plain, blending: THREE.AdditiveBlending }));
  const face = new THREE.CanvasTexture(paintMoon());
  face.colorSpace = THREE.SRGBColorSpace;
  face.anisotropy = 4;
  // drawn before anything solid, so blending has to be switched on by hand instead of `transparent`
  const over = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: face, ...plain, ...over }));
  for (const [o, order] of [[halo, -8], [moon, -7]] as const) {
    o.position.copy(at);
    o.lookAt(0, 0, 0);
    layer(o, order);
  }
  const clouds = layer(new THREE.Mesh(new THREE.SphereGeometry(FAR * 0.9, 48, 24), new THREE.MeshBasicMaterial({ map: paintClouds(), side: THREE.BackSide, ...plain, ...over })), -6);

  const trail = canvas((g) => {
    const fade = g.createLinearGradient(0, 0, 128, 0);
    fade.addColorStop(0, '#000');
    fade.addColorStop(0.9, '#aebcff');
    fade.addColorStop(1, '#fff');
    g.fillStyle = fade;
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(122, 40);
    g.arc(118, 64, 10, -Math.PI / 2, Math.PI / 2);
    g.fill();
  }, 128);
  const shot = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(trail), side: THREE.DoubleSide, ...plain, blending: THREE.AdditiveBlending });
  const star = layer(new THREE.Mesh(new THREE.PlaneGeometry(16, 0.9), shot), -8);
  star.visible = false;
  let next = 5;
  let from = new THREE.Vector3();
  let way = new THREE.Vector3();

  return (time: number, eye: THREE.Vector3) => {
    sky.position.copy(eye);
    uniforms.uTime.value = time;
    uniforms.uRatio.value = Math.min(devicePixelRatio, 2);
    clouds.rotation.y = time * 0.004;
    if (time > next + 0.8) next = time + 9 + Math.random() * 16;
    const k = (time - next) / 0.8;
    if (k >= 0 && !star.visible) {
      const a = Math.random() * Math.PI * 2;
      const up = 0.1 + Math.random() * 0.4;
      from = new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize().multiplyScalar(FAR * 0.93);
      way = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(Math.random() < 0.5 ? 1 : -1).setY(-0.35).normalize();
      const back = from.clone().negate().normalize();
      const side = new THREE.Vector3().crossVectors(back, way).normalize();
      star.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(way, side, new THREE.Vector3().crossVectors(way, side)));
    }
    star.visible = k >= 0;
    if (k < 0) return;
    star.position.copy(from).addScaledVector(way, k * 48);
    shot.color.setScalar(Math.sin(Math.min(1, k) * Math.PI));
  };
}
