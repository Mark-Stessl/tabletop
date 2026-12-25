// How Drachenhort looks: stone, wood and gold painted onto canvases, the dragon, and the night around the ruin.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { drachenhort } from '@tabletop/shared';

/** a speckled or grained surface, painted once per colour */
function skin(base: string, mode: 'stone' | 'wood' | 'gold') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  if (mode === 'wood') {
    for (let y = 4; y < 256; y += 7 + Math.random() * 9) {
      g.strokeStyle = `rgba(60,30,10,${0.15 + Math.random() * 0.25})`;
      g.lineWidth = 1 + Math.random() * 2.5;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(80, y + (Math.random() - 0.5) * 14, 170, y + (Math.random() - 0.5) * 14, 256, y);
      g.stroke();
    }
  } else {
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${Math.random() * 0.16})` : `rgba(255,255,255,${Math.random() * (mode === 'gold' ? 0.4 : 0.13)})`;
      const s = 1 + Math.random() * (mode === 'gold' ? 2 : 5);
      g.fillRect(Math.random() * 256, Math.random() * 256, s, s);
    }
    if (mode === 'stone') {
      g.strokeStyle = 'rgba(20,15,25,0.28)';
      for (let i = 0; i < 3; i++) {
        let x = Math.random() * 256;
        let y = Math.random() * 256;
        g.lineWidth = 1 + Math.random();
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 4; k++) g.lineTo((x += (Math.random() - 0.5) * 60), (y += Math.random() * 30));
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const flat = (color: string, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

export function createSkins() {
  const stone = (c: string) => new THREE.MeshStandardMaterial({ map: skin(c, 'stone'), roughness: 0.92 });
  const wood = (c: string) => new THREE.MeshStandardMaterial({ map: skin(c, 'wood'), roughness: 0.7 });
  const gold = new THREE.MeshStandardMaterial({ map: skin('#ffcf55', 'gold'), roughness: 0.3, metalness: 0.3 });
  return {
    stein: [stone('#9a96a0'), stone('#87828e'), stone('#a8a19f')],
    quader: [stone('#8d8778'), stone('#9c9486')],
    balken: [wood('#8a5a36'), wood('#7b4c2b'), wood('#99683f')],
    gold: [gold],
    platte: [stone('#6f6a78')],
    floor: stone('#4c4757'),
    wall: stone('#3b3650'),
    coin: gold,
  };
}
export type Skins = ReturnType<typeof createSkins>;

export function pieceMesh(skins: Skins, p: drachenhort.Piece, index: number) {
  const set = skins[p.kind as 'stein' | 'quader' | 'balken' | 'gold' | 'platte'];
  const m = new THREE.Mesh(new RoundedBoxGeometry(p.size.x, p.size.y, p.size.z, 3, 0.045), set[index % set.length]!.clone());
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** the dragon, sitting; its centre is where its physics box has its centre, and it looks towards +z */
export function dragonMesh() {
  const g = new THREE.Group();
  const red = flat('#c8453b', 0.5);
  const dark = flat('#8f2f2f', 0.6, { side: THREE.DoubleSide });
  const belly = flat('#f0b269', 0.6);
  const horn = flat('#f1e0b8', 0.5);
  const black = flat('#15111c', 0.3);
  const white = flat('#fff6dd', 0.35, { emissive: '#ffb020', emissiveIntensity: 0.35 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const ball = (r: number) => new THREE.SphereGeometry(r, 24, 18);

  add(ball(0.42), red, 0, -0.22, -0.02).scale.set(1, 1.05, 1);
  // belly plates
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.2 - i * 0.022, 0.055, 8, 20, Math.PI), belly, 0, -0.4 + i * 0.12, 0.31 - i * 0.008).rotation.set(0.15 - i * 0.12, 0, Math.PI);
  add(new THREE.CylinderGeometry(0.17, 0.25, 0.34, 16), red, 0, 0.12, 0.08).rotation.x = 0.3;
  const head = new THREE.Group();
  head.position.set(0, 0.36, 0.16);
  g.add(head);
  add(ball(0.27), red, 0, 0, 0, head).scale.set(1.05, 0.95, 1);
  add(ball(0.17), red, 0, -0.07, 0.24, head).scale.set(1.1, 0.72, 1.2);
  const eyes: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    add(ball(0.028), black, s * 0.075, -0.03, 0.43, head);
    const eye = add(ball(0.078), white, s * 0.12, 0.08, 0.2, head);
    add(ball(0.04), black, 0, 0, 0.055, eye).scale.set(0.55, 1.25, 0.6);
    eyes.push(eye);
    const h = add(new THREE.ConeGeometry(0.065, 0.3, 10), horn, s * 0.17, 0.3, -0.08, head);
    h.rotation.set(-0.45, 0, -s * 0.32);
    add(new THREE.ConeGeometry(0.06, 0.18, 8), dark, s * 0.3, 0.04, -0.04, head).rotation.z = -s * 1.35;
    // wing: a bony arm and three scallops
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.4, 0.72, 0.98, 0.5);
    shape.quadraticCurveTo(0.74, 0.38, 0.8, 0.08);
    shape.quadraticCurveTo(0.6, 0.2, 0.52, -0.1);
    shape.quadraticCurveTo(0.36, 0.08, 0.22, -0.18);
    shape.quadraticCurveTo(0.18, -0.02, 0, -0.1);
    const wing = new THREE.Group();
    wing.position.set(s * 0.28, -0.08, -0.2);
    wing.rotation.y = s * 0.45;
    wing.scale.x = s;
    add(new THREE.ShapeGeometry(shape), dark, 0, 0, 0, wing);
    add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0.012), new THREE.Vector3(0.4, 0.66, 0.012), new THREE.Vector3(0.98, 0.5, 0.012)), 16, 0.026, 8), red, 0, 0, 0, wing);
    g.add(wing);
    // paws
    add(ball(0.13), red, s * 0.23, -0.55, 0.24).scale.set(1, 0.7, 1.35);
    for (let c = -1; c <= 1; c++) add(new THREE.ConeGeometry(0.022, 0.07, 6), horn, s * 0.23 + c * 0.055, -0.58, 0.41).rotation.x = Math.PI / 2;
  }
  // tail curled around the front, with a spade at the end
  const tail = new THREE.CatmullRomCurve3(
    [[0, -0.42, -0.32], [0.38, -0.52, -0.26], [0.54, -0.55, 0.08], [0.42, -0.57, 0.42], [0.08, -0.57, 0.52]].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  add(new THREE.TubeGeometry(tail, 40, 0.085, 10), red, 0, 0, 0);
  const tip = add(new THREE.ConeGeometry(0.13, 0.22, 4), dark, -0.02, -0.57, 0.53);
  tip.rotation.z = Math.PI / 2;
  // spines down the neck and back
  [[0, 0.66, 0.02], [0, 0.45, -0.14], [0, 0.18, -0.16], [0, -0.02, -0.38], [0, -0.26, -0.44]].forEach(([x, y, z], i) => {
    add(new THREE.ConeGeometry(0.05, 0.14, 6), horn, x!, y!, z!).rotation.x = -0.4 - i * 0.28;
  });
  return { group: g, eyes };
}

/** sky, floor, hoard, the broken walls around and the torches; returns what flickers */
export function createNight(skins: Skins, scene: THREE.Scene) {
  const sky = document.createElement('canvas');
  sky.width = 1024;
  sky.height = 512;
  const g = sky.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0d0a1f');
  grad.addColorStop(0.45, '#2a2048');
  grad.addColorStop(0.62, '#6a3350');
  grad.addColorStop(0.72, '#2a1e33');
  grad.addColorStop(1, '#171220');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(255,240,220,${0.25 + Math.random() * 0.7})`;
    const s = Math.random() < 0.06 ? 2.4 : 1.2;
    g.fillRect(Math.random() * 1024, Math.random() * 250, s, s);
  }
  const moon = g.createRadialGradient(760, 110, 4, 760, 110, 60);
  moon.addColorStop(0, '#fff3d0');
  moon.addColorStop(0.35, '#ffe2a8');
  moon.addColorStop(0.4, 'rgba(255,210,150,0.25)');
  moon.addColorStop(1, 'rgba(255,210,150,0)');
  g.fillStyle = moon;
  g.fillRect(690, 40, 140, 140);
  const skyTex = new THREE.CanvasTexture(sky);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
  scene.add(dome);
  scene.fog = new THREE.Fog('#2a1e33', 30, 70);

  scene.add(new THREE.HemisphereLight('#c9c4ff', '#3a2a1c', 1.05));
  const moonLight = new THREE.DirectionalLight('#ffd9a8', 2.3);
  moonLight.position.set(7, 15, 6);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  Object.assign(moonLight.shadow.camera, { left: -10, right: 10, top: 16, bottom: -6 });
  moonLight.shadow.bias = -0.0004;
  scene.add(moonLight);

  // the yard of the castle, and the round dais the ruin stands on
  const ground = new THREE.Mesh(new THREE.CircleGeometry(75, 64), skins.wall);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.62;
  ground.receiveShadow = true;
  scene.add(ground);
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.4, 0.62, 64), skins.floor);
  dais.position.y = -0.311;
  dais.receiveShadow = true;
  scene.add(dais);

  const coinGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16);
  const coins = new THREE.InstancedMesh(coinGeo, skins.coin, 320);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  // a few heaps and a scatter around them
  const heaps = [0.6, 2.4, 3.9, 5.4];
  for (let i = 0; i < 320; i++) {
    const heap = i < 240;
    const a = heap ? heaps[i % 4]! + (Math.random() - 0.5) * 0.3 : Math.random() * Math.PI * 2;
    const r = heap ? 5.7 + (Math.random() - 0.5) * 1.1 : 4.6 + Math.random() * 2.2;
    const lift = heap ? Math.max(0, 0.5 - Math.abs(r - 5.7)) * Math.random() : 0;
    e.set((Math.random() - 0.5) * (heap ? 0.9 : 0.3), Math.random() * 3, (Math.random() - 0.5) * (heap ? 0.9 : 0.3));
    m.compose(new THREE.Vector3(Math.cos(a) * r, 0.03 + lift, Math.sin(a) * r), q.setFromEuler(e), one);
    coins.setMatrixAt(i, m);
  }
  coins.receiveShadow = true;
  scene.add(coins);

  // broken walls and towers all the way round, so no angle looks into nothing
  const block = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const r = 24 + (i % 3) * 1.6;
    const tall = i % 6 === 0;
    const h = tall ? 11 + (i % 4) : 2.5 + ((i * 37) % 11) * 0.45;
    const wall = new THREE.Mesh(tall ? new THREE.CylinderGeometry(1.9, 2.2, 1, 10) : block, skins.wall);
    wall.position.set(Math.cos(a) * r, h / 2 - 0.62, Math.sin(a) * r);
    wall.scale.set(tall ? 1 : 5.4, h, tall ? 1 : 1.3);
    wall.rotation.y = -a + Math.PI / 2;
    scene.add(wall);
    for (let k = 0; k < 3; k++) {
      const tooth = new THREE.Mesh(block, skins.wall);
      const off = (k - 1) * (tall ? 1.1 : 1.9);
      tooth.position.set(Math.cos(a) * r + Math.sin(a) * off, h - 0.62 + 0.35, Math.sin(a) * r - Math.cos(a) * off);
      tooth.scale.set(0.8, (k + i) % 3 === 0 ? 0.35 : 0.75, tall ? 0.8 : 1.3);
      tooth.rotation.y = wall.rotation.y;
      scene.add(tooth);
    }
  }

  const torches: { light: THREE.PointLight; flame: THREE.Mesh; phase: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const at = new THREE.Vector3(Math.cos(a) * 8.4, 0, Math.sin(a) * 8.4);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 2.6, 8), flat('#2a1c14', 0.9));
    post.position.set(at.x, 0.68, at.z);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.16, 0.28, 10), flat('#3a3440', 0.5, { metalness: 0.6 }));
    bowl.position.set(at.x, 2.05, at.z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 10), new THREE.MeshBasicMaterial({ color: '#ffb347' }));
    flame.position.set(at.x, 2.48, at.z);
    const light = new THREE.PointLight('#ff9a3c', 14, 16, 1.6);
    light.position.set(at.x, 2.6, at.z);
    scene.add(post, bowl, flame, light);
    torches.push({ light, flame, phase: i * 1.7 });
  }

  // embers drifting up
  const n = 90;
  const pos = new Float32Array(n * 3);
  const seed = Array.from({ length: n }, () => ({ a: Math.random() * Math.PI * 2, r: 5 + Math.random() * 10, s: 0.2 + Math.random() * 0.5, o: Math.random() * 9 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const embers = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffb066', size: 0.09, transparent: true, opacity: 0.85 }));
  embers.frustumCulled = false;
  scene.add(embers);

  return (time: number) => {
    for (const t of torches) {
      const f = 1 + Math.sin(time * 11 + t.phase) * 0.12 + Math.sin(time * 27 + t.phase * 3) * 0.08;
      t.light.intensity = 14 * f;
      t.flame.scale.set(1, f * f, 1);
    }
    seed.forEach((e, i) => {
      const y = (e.o + time * e.s) % 9;
      pos[i * 3] = Math.cos(e.a + time * 0.05) * e.r + Math.sin(time * e.s * 3 + e.o) * 0.3;
      pos[i * 3 + 1] = y - 0.4;
      pos[i * 3 + 2] = Math.sin(e.a + time * 0.05) * e.r;
    });
    geo.attributes.position!.needsUpdate = true;
  };
}
