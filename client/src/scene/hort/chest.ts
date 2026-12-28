// The dragon chest beside the ruin (Schatzjagd): it holds the open haul of whoever is on turn. What comes out of
// the ruin flies in, securing shuts it, and whoever is caught finds it empty. There is one for everybody.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { drachenhort } from '@tabletop/shared';
import { block, canvas, painted, paintWood, type Skins } from './look';
import { coinGeometry } from './props';
import { hudScale } from './hud';
import { createSkull } from './skull';
import { createStand, STAND } from './yard';
import { cursed, found, lost, secured, stowed } from './sound';

type Find = drachenhort.Find;
type V = THREE.Vector3;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** where it stands: on its stand behind the ruin, its front to the ruin */
export const CHEST = { x: 0, y: STAND.top, z: -STAND.r, turn: 0, size: 1.45 };
/** width, depth and height of the box without its lid */
const [W, D, H] = [2.3, 1.45, 0.95];
/** the box is held up by its paws */
const FEET = 0.125 * CHEST.size;
export const CHEST_HALF = { x: (W / 2) * CHEST.size, y: 0.81 * CHEST.size, z: (D / 2) * CHEST.size };

const std = (color: string, roughness: number, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });

// ---------- building ----------

/** all parts that share a material become one mesh */
function fuse(group: THREE.Group) {
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  group.updateMatrixWorld(true);
  const home = group.matrixWorld.clone().invert();
  const meshes: THREE.Mesh[] = [];
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) meshes.push(o);
  });
  for (const o of meshes) {
    const g = (o.geometry as THREE.BufferGeometry).index ? (o.geometry as THREE.BufferGeometry).toNonIndexed() : (o.geometry as THREE.BufferGeometry).clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
    if (!g.getAttribute('color')) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(1), 3));
    g.applyMatrix4(home.clone().multiply(o.matrixWorld));
    const list = by.get(o.material as THREE.Material) ?? [];
    list.push(g);
    by.set(o.material as THREE.Material, list);
    o.removeFromParent();
    o.geometry.dispose();
  }
  for (const [material, list] of by) {
    const mesh = new THREE.Mesh(mergeGeometries(list)!, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    list.forEach((g) => g.dispose());
  }
  return group;
}

/** velvet close up: short threads, lying this way and that */
const paintVelvet = () =>
  canvas((g) => {
    g.fillStyle = '#a31f33';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) {
      const [x, y, r] = [between(0, 512), between(0, 512), between(30, 90)];
      const tone = Math.random() < 0.5 ? '255,120,130' : '40,0,10';
      // drawn over the edges too, so that it repeats without a seam
      for (const dx of [-512, 0, 512]) {
        for (const dy of [-512, 0, 512]) {
          const cloud = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          cloud.addColorStop(0, `rgba(${tone},0.09)`);
          cloud.addColorStop(1, `rgba(${tone},0)`);
          g.fillStyle = cloud;
          g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
        }
      }
    }
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,150,155,0.13)' : 'rgba(30,0,8,0.16)';
      g.fillRect(between(0, 512), between(0, 512), 1.3, between(2, 6));
    }
  });

/** how far apart the buttons sit in the quilting, and how thick its cushions are */
const TUFT = 0.34;
const PUFF = 0.075;
/** the cloth at a place: how far it bulges out (0..1), `edge` is how far it is to where it is tacked down */
function bulge(x: number, y: number, edge: number) {
  const [a, b] = [(x + y) / TUFT, (x - y) / TUFT];
  const [u, w] = [a - Math.round(a), b - Math.round(b)];
  // from the nearest button, and the folds that run away from it
  const [dx, dy] = [((u + w) * TUFT) / 2, ((u - w) * TUFT) / 2];
  const d = Math.hypot(dx, dy);
  const seam = Math.min(1, Math.min(Math.abs(u), Math.abs(w)) / 0.5);
  const fold = Math.cos(Math.atan2(dy, dx) * 8 + a * 3) * Math.exp(-(((d - 0.055) / 0.04) ** 2));
  const soft = Math.sin(x * 31 + y * 17) * Math.sin(y * 27 - x * 13) * 0.03;
  const h = 0.16 + 0.62 * (1 - (1 - seam) ** 2.4) + 0.24 * (1 - Math.exp(-((d / 0.07) ** 2))) + 0.09 * fold + soft;
  return h * Math.min(1, Math.max(0, edge) / 0.07) ** 0.5;
}
/** real stuffed cloth. `plane` lays the grid out flat (and says how near its edge is), `place` puts it where it belongs, `out` towards the viewer */
function quilt(nu: number, nv: number, plane: (u: number, v: number) => [x: number, y: number, edge: number], place: (x: number, y: number, out: number, u: number, v: number) => V) {
  const [pos, uv, color, index]: number[][] = [[], [], [], []];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const [x, y, edge] = plane(i / nu, j / nv);
      const h = bulge(x, y, edge);
      pos.push(...place(x, y, h * PUFF, i / nu, j / nv).toArray());
      uv.push(x * 1.6, y * 1.6);
      const light = 0.2 + 0.8 * Math.min(1, Math.max(0, h)) ** 1.3;
      color.push(light, light, light);
      if (i < nu && j < nv) {
        const k = j * (nu + 1) + i;
        index.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** where the buttons of a cloth of this size sit, its middle at 0 */
function buttons(w: number, h: number) {
  const list: [number, number][] = [];
  for (let a = -12; a <= 12; a++) {
    for (let b = -12; b <= 12; b++) {
      const [x, y] = [((a + b) * TUFT) / 2, ((a - b) * TUFT) / 2];
      if (Math.abs(x) < w / 2 - 0.05 && Math.abs(y) < h / 2 - 0.05) list.push([x, y]);
    }
  }
  return list;
}
/** a frame out of one piece, lying flat: nothing overlaps at its corners */
function frame(w: number, d: number, inW: number, inD: number, h: number) {
  const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2((x! * w) / 2, (y! * d) / 2)));
  s.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new THREE.Vector2((x! * inW) / 2, (y! * inD) / 2))));
  const e = 0.012;
  return new THREE.ExtrudeGeometry(s, { depth: h - e * 2, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: 2 }).translate(0, 0, e).rotateX(-Math.PI / 2);
}

function build(skins: Skins) {
  const box = new THREE.Group();
  const lid = new THREE.Group();
  const wood = ['#6a3216', '#5a2a14', '#74391b'].map((c) => painted(paintWood(c), 3.4, { vertexColors: true, roughness: 0.68, envMapIntensity: 0.3, color: '#d8c0b4' }));
  const gold = Object.assign(skins.coin.clone(), { vertexColors: true, roughness: 0.34 });
  const velvet = new THREE.MeshPhysicalMaterial({ color: '#c79a9a', roughness: 0.95, sheen: 0.45, sheenRoughness: 0.45, sheenColor: new THREE.Color('#d8404f'), envMapIntensity: 0.2, side: THREE.DoubleSide, vertexColors: true });
  const cloth = painted(paintVelvet(), 1.6, {});
  velvet.map = cloth.map;
  velvet.normalMap = cloth.normalMap;
  const eyeSkin = std('#ffb21f', 0.15, 0.2, { emissive: '#ff8a10', emissiveIntensity: 0.7 });
  const pupil = std('#120402', 0.3);

  const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };
  let nth = 0;
  // worn boards like the beams of the ruin, and hammered gold round them
  const board = (x: number, y: number, z: number) => block({ x, y, z }, 0.028, 0.012, 0.09, nth++);
  const band = (x: number, y: number, z: number) => block({ x, y, z }, Math.min(x, y, z) * 0.35, 0.002, 0.01, nth++);
  const knob = new THREE.SphereGeometry(0.024, 10, 8);
  /** a cushioned wall: `put3` turns its flat plane into the room */
  const cushion = (to: THREE.Object3D, w: number, h: number, put3: (x: number, y: number, out: number) => V) => {
    put(to, quilt(Math.round(w / 0.024), Math.round(h / 0.024), (u, t) => [(u - 0.5) * w, (t - 0.5) * h, Math.min(u, 1 - u) * w < Math.min(t, 1 - t) * h ? Math.min(u, 1 - u) * w : Math.min(t, 1 - t) * h], put3), velvet, 0, 0, 0);
    for (const [x, y] of buttons(w, h)) put(to, knob.clone(), gold, ...put3(x, y, PUFF * 0.3).toArray());
  };

  // ---- the box ----
  const rows = 3;
  const h = (H - 0.08) / rows;
  for (let r = 0; r < rows; r++) {
    const y = 0.08 + h * (r + 0.5);
    for (const z of [-1, 1]) put(box, board(W, h - 0.004, 0.12), wood[(r + (z > 0 ? 1 : 0)) % 3]!, 0, y, z * (D / 2 - 0.06));
    for (const x of [-1, 1]) put(box, board(0.12, h - 0.004, D - 0.14), wood[(r + 1) % 3]!, x * (W / 2 - 0.06), y, 0);
  }
  // the lining: four cushioned walls, a cushioned floor, and a rolled hem where the cloth meets the wood
  const [iw, id, floor, top] = [W - 0.24, D - 0.24, 0.27, H - 0.05];
  for (const z of [-1, 1]) cushion(box, iw, top - floor, (x, y, o) => v(x, (floor + top) / 2 + y, z * (id / 2 - o)));
  for (const x of [-1, 1]) cushion(box, id, top - floor, (z, y, o) => v(x * (iw / 2 - o), (floor + top) / 2 + y, z));
  cushion(box, iw, id, (x, z, o) => v(x, floor + o, z));
  const hem = new THREE.CurvePath<V>();
  const corners = [v(-iw / 2, top, -id / 2), v(iw / 2, top, -id / 2), v(iw / 2, top, id / 2), v(-iw / 2, top, id / 2)];
  corners.forEach((c, i) => hem.add(new THREE.LineCurve3(c, corners[(i + 1) % 4]!)));
  put(box, new THREE.TubeGeometry(hem, 160, 0.03, 8, true), velvet, 0, 0, 0);

  // ---- the lid: an arch of boards ----
  const tall = 0.5;
  const arc = (t: number, off = 0) => v(0, Math.sin(t) * (tall + off), D / 2 - Math.cos(t) * (D / 2 + off));
  const along = (n: number, make: (long: number, i: number) => THREE.BufferGeometry, m: (i: number) => THREE.Material, x = 0, off = 0) => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [arc((i / n) * Math.PI, off), arc(((i + 1) / n) * Math.PI, off)];
      put(lid, make(a.distanceTo(b), i), m(i), x, (a.y + b.y) / 2, (a.z + b.z) / 2).rotation.x = -Math.atan2(b.y - a.y, b.z - a.z);
    }
  };
  /** a gold strap bent over the arch in one piece */
  const strap = (wide: number, from: number, to: number) => {
    const s = new THREE.Shape();
    for (let i = 0; i <= 32; i++) {
      const p = arc((i / 32) * Math.PI, to);
      if (i) s.lineTo(-p.z, p.y);
      else s.moveTo(-p.z, p.y);
    }
    for (let i = 32; i >= 0; i--) {
      const p = arc((i / 32) * Math.PI, from);
      s.lineTo(-p.z, p.y);
    }
    return new THREE.ExtrudeGeometry(s, { depth: wide - 0.02, bevelSize: 0.01, bevelOffset: -0.01, bevelThickness: 0.01, bevelSegments: 2 }).translate(0, 0, -wide / 2 + 0.01).rotateY(Math.PI / 2);
  };
  along(8, (l) => board(W, 0.1, l + 0.05), (i) => wood[i % 3]!, 0, -0.03);
  const end = new THREE.Shape();
  end.moveTo(-D / 2 + 0.03, 0);
  for (let i = 0; i <= 20; i++) end.lineTo(-Math.cos((i / 20) * Math.PI) * (D / 2 - 0.03), Math.sin((i / 20) * Math.PI) * (tall - 0.03));
  for (const x of [-1, 1]) put(lid, new THREE.ExtrudeGeometry(end, { depth: 0.1, bevelEnabled: false, curveSegments: 4 }), wood[1]!, x * (W / 2 - 0.05) - 0.05, 0, D / 2).rotation.y = Math.PI / 2;
  // its lining follows the arch, with a cushion at each end
  const long = Math.PI * 0.62;
  const wide = W - 0.22;
  const under = (x: number, y: number, o: number) => arc((y / long + 0.5) * Math.PI, -0.09 - o).setX(x);
  cushion(lid, wide, long, under);
  const middle = v(0, 0, D / 2);
  for (const x of [-1, 1]) {
    const g = quilt(48, 14, (u, r) => {
      const p = arc(u * Math.PI, -0.09).sub(middle).multiplyScalar(r);
      return [p.z, p.y - 0.17, Math.min((1 - r) * 0.45, p.y)];
    }, (z, y, o) => v(x * (wide / 2 - o), y + 0.17, z + D / 2));
    put(lid, g, velvet, 0, 0, 0);
  }

  // ---- gold: a frame below and above, straps between them, corners bent out of one piece, claws to stand on ----
  const stud = new THREE.SphereGeometry(0.045, 14, 10);
  const [sill, brim] = [0.13, H - 0.075];
  put(box, frame(W + 0.12, D + 0.12, W - 0.1, D - 0.1, sill), gold, 0, 0, 0);
  put(box, frame(W + 0.12, D + 0.12, W - 0.04, D - 0.04, 0.072), gold, 0, brim, 0);
  const tallStrap = brim - sill + 0.02;
  const ruby = (x: number, y: number, z: number, turn: number) => {
    put(box, new THREE.TorusGeometry(0.05, 0.014, 8, 18), gold, x, y, z).rotation.y = turn;
    const r = put(box, stud.clone(), skins.ruby, x, y, z);
    r.rotation.y = turn;
    r.scale.z = 0.7;
  };
  const corner = new THREE.Shape([[0, 0], [0.17, 0], [0.17, 0.05], [0.05, 0.05], [0.05, 0.17], [0, 0.17]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const g = new THREE.ExtrudeGeometry(corner, { depth: tallStrap, bevelSize: 0.008, bevelOffset: -0.008, bevelThickness: 0.001, bevelSegments: 2 });
      // the bend points outwards, whichever corner it is
      const turn = x > 0 ? (z > 0 ? Math.PI : -Math.PI / 2) : z > 0 ? Math.PI / 2 : 0;
      put(box, g.rotateX(Math.PI / 2).translate(0, tallStrap, 0), gold, x * (W / 2 + 0.035), sill - 0.01, z * (D / 2 + 0.035)).rotation.y = turn;
      for (const y of [0.3, 0.7]) {
        ruby(x * (W / 2 - 0.05), y, z * (D / 2 + 0.036), 0);
        ruby(x * (W / 2 + 0.036), y, z * (D / 2 - 0.05), Math.PI / 2);
      }
      // a paw under the corner, three claws reaching out of it
      const paw = new THREE.Group();
      paw.position.set(x * (W / 2 - 0.03), 0, z * (D / 2 - 0.03));
      paw.rotation.y = Math.atan2(x, z);
      put(paw, new THREE.SphereGeometry(0.17, 18, 12), gold, 0, -0.03, 0).scale.set(1.05, 0.62, 1);
      for (const k of [-1, 0, 1]) {
        const toe = new THREE.Group();
        toe.rotation.y = k * 0.62;
        put(toe, new THREE.SphereGeometry(0.066, 12, 10), gold, 0, -0.055, 0.17);
        const claw = new THREE.ConeGeometry(0.046, 0.21, 12, 6);
        const p = claw.getAttribute('position');
        for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 1.3 * (p.getY(i) + 0.105) ** 2);
        claw.computeVertexNormals();
        put(toe, claw, gold, 0, -0.075, 0.275).rotation.x = Math.PI / 2 + 0.12;
        paw.add(toe);
      }
      box.add(paw);
    }
    put(box, new THREE.TorusGeometry(0.17, 0.033, 10, 26), gold, x * (W / 2 + 0.07), 0.47, 0).rotation.y = Math.PI / 2;
    put(box, new THREE.SphereGeometry(0.065, 14, 10), gold, x * (W / 2 + 0.03), 0.64, 0);
    // straps
    for (const z of [-1, 1]) {
      put(box, band(0.17, tallStrap, 0.05), gold, x * 0.62, sill - 0.01 + tallStrap / 2, z * (D / 2 + 0.01));
      for (const y of [0.3, 0.5, 0.7]) ruby(x * 0.62, y, z * (D / 2 + 0.036), 0);
    }
    put(lid, strap(0.17, 0, 0.125), gold, x * 0.62, 0, 0);
    put(lid, strap(0.13, -0.09, 0.125), gold, x * (W / 2 - 0.045), 0, 0);
    for (const at of [x * 0.62, x * (W / 2 - 0.045)]) {
      for (let i = 1; i < 6; i++) {
        const p = arc((i / 6) * Math.PI, 0.128);
        put(lid, stud.clone(), gold, at, p.y, p.z).scale.setScalar(0.8);
      }
    }
  }
  put(lid, new THREE.TorusGeometry(0.2, 0.05, 12, 30), gold, 0, 0, D + 0.07);
  // the lock is the eye of a dragon
  put(lid, new THREE.SphereGeometry(0.17, 22, 16), eyeSkin, 0, 0, D + 0.05).scale.z = 0.5;
  put(lid, new THREE.SphereGeometry(0.1, 14, 12), pupil, 0, 0, D + 0.11).scale.set(0.28, 1.35, 0.4);
  fuse(box);
  fuse(lid);

  // ---- scales over the arch, row over row ----
  const places: [V, number, number][] = [];
  // none right at the hinge: they would stick out into the open chest
  for (let r = 1; r < 13; r++) {
    const t = 0.18 + r * 0.225;
    for (let k = 0; k < 10; k++) {
      const x = -0.9 + (k + (r % 2) / 2) * 0.2;
      if (x < 0.91 && t < Math.PI - 0.1) places.push([arc(t, 0.03).setX(x), t, r]);
    }
  }
  const scales = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 14, 9), std('#8e1626', 0.4, 0.25), places.length);
  const m = new THREE.Matrix4();
  places.forEach(([p, t, r], i) => {
    const [a, b] = [arc(t - 0.05, 0.03), arc(t + 0.05, 0.03)];
    m.compose(p, new THREE.Quaternion().setFromAxisAngle(v(1), -Math.atan2(b.y - a.y, b.z - a.z) - 0.2), v(0.82, 0.3, 1.15));
    scales.setMatrixAt(i, m);
    scales.setColorAt(i, new THREE.Color().setHSL(0.98 + (r % 3) * 0.008, 0.55, 0.62 + ((i * 7) % 5) * 0.07));
  });
  scales.castShadow = scales.receiveShadow = true;
  lid.add(scales);
  lid.position.set(0, H, -D / 2);
  return { box, lid, eye: eyeSkin };
}

// ---------- what is hidden in the stones ----------

function finds(skins: Skins): Record<Find, THREE.Group> {
  const gold = std('#ffc640', 0.24, 0.95, { side: THREE.DoubleSide });
  const add = (to: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };

  const juwel = new THREE.Group();
  const cut = new THREE.LatheGeometry([[0.001, -0.3], [0.3, 0.02], [0.3, 0.06], [0.19, 0.17], [0.001, 0.17]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  add(juwel, cut, std('#1fa8ff', 0.06, 0.25, { flatShading: true, emissive: '#0a3f9a', emissiveIntensity: 0.55, envMapIntensity: 2.6 }));

  const krone = new THREE.Group();
  add(krone, new THREE.CylinderGeometry(0.4, 0.34, 0.2, 40, 1, true), gold);
  add(krone, new THREE.SphereGeometry(0.34, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std('#7a1230', 0.85), 0, 0.02, 0).scale.y = 0.75;
  for (const [y, r] of [[-0.1, 0.345], [0.1, 0.405]] as const) add(krone, new THREE.TorusGeometry(r, 0.03, 8, 40), gold, 0, y, 0).rotation.x = Math.PI / 2;
  const [pearl, emerald] = [std('#fff4e0', 0.2, 0.1), std('#22b573', 0.1, 0.3, { emissive: '#06402a' })];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const big = i % 2 === 0;
    const s = new THREE.Shape();
    s.moveTo(-0.13, 0);
    s.quadraticCurveTo(-0.05, 0.09, 0, big ? 0.34 : 0.22);
    s.quadraticCurveTo(0.05, 0.09, 0.13, 0);
    add(krone, new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 6 }), gold, Math.sin(a) * 0.385, 0.1, Math.cos(a) * 0.385).rotation.set(0.13, a, 0, 'YXZ');
    add(krone, new THREE.SphereGeometry(big ? 0.05 : 0.036, 12, 10), big ? gold : pearl, Math.sin(a) * 0.43, big ? 0.46 : 0.34, Math.cos(a) * 0.43);
    const stone = add(krone, new THREE.OctahedronGeometry(0.062), big ? skins.ruby : emerald, Math.sin(a) * 0.385, 0, Math.cos(a) * 0.385);
    stone.rotation.y = a;
    stone.scale.z = 0.6;
  }

  const ei = new THREE.Group();
  const wide = (t: number) => Math.sin(t) * 0.36 * (1 + 0.16 * Math.cos(t));
  const on = (t: number, a: number) => v(Math.cos(a) * wide(t), -Math.cos(t) * 0.5, Math.sin(a) * wide(t));
  add(ei, new THREE.LatheGeometry(Array.from({ length: 24 }, (_, i) => new THREE.Vector2(Math.max(0.001, wide((i / 23) * Math.PI)) * 0.98, -Math.cos((i / 23) * Math.PI) * 0.49)), 28), std('#8e1626', 0.4, 0.2));
  const plates: [THREE.Matrix4, number][] = [];
  for (let row = 0; row < 14; row++) {
    const t = 0.32 + row * 0.195;
    const n = Math.max(3, Math.round((wide(t) * Math.PI * 2) / 0.15));
    for (let k = 0; k < n; k++) {
      const a = ((k + (row % 2) / 2) / n) * Math.PI * 2;
      const up = on(t + 0.05, a).sub(on(t - 0.05, a)).normalize();
      const away = v().crossVectors(up, v(-Math.sin(a), 0, Math.cos(a))).normalize();
      if (away.dot(on(t, a)) < 0) away.negate();
      plates.push([new THREE.Matrix4().makeBasis(v().crossVectors(up, away), up, away).multiply(new THREE.Matrix4().makeRotationX(0.24)).scale(v(0.9, 1.25, 0.34)).setPosition(on(t, a)), row]);
    }
  }
  const shell = new THREE.InstancedMesh(new THREE.SphereGeometry(0.095, 10, 8), std('#ffffff', 0.3, 0.3, { emissive: '#5a0c04', emissiveIntensity: 0.6 }), plates.length);
  plates.forEach(([m, row], i) => {
    shell.setMatrixAt(i, m);
    shell.setColorAt(i, new THREE.Color().setHSL(0.98 + row * 0.005, 0.9, 0.22 + row * 0.018 + (i % 3) * 0.02));
  });
  shell.castShadow = shell.receiveShadow = true;

  const fluch = createSkull(skins, gold);

  const all = { juwel: fuse(juwel), krone: fuse(krone), ei: fuse(ei), fluch: fuse(fluch) };
  ei.add(shell);
  return all;
}

// ---------- the living chest ----------

const COINS = 260;
/** how high the gold stands with so many coins in it */
const level = (n: number) => 0.38 + (n / COINS) * 0.62;
const coinsFor = (haul: number) => Math.min(COINS, Math.round(COINS * (1 - Math.exp(-haul / 13))));
const SEATS = [[0, 0.12], [-0.62, 0.05], [0.62, 0.08], [-0.32, -0.22], [0.34, -0.22]] as const;
const RESTS: Record<Find, number> = { juwel: 0.2, krone: 0.14, ei: 0.3, fluch: 0 };
const OPEN = -1.95;

const out = (k: number) => 1 - (1 - k) ** 3;
const inOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const back = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
const hop = (k: number) => Math.sin(k * Math.PI);

export interface Chest {
  /** everything that can appear, for the renderer to get ready */
  samples: THREE.Object3D;
  show(on: boolean): void;
  /** this much is in it, at once */
  reset(haul: number): void;
  coins(at: V, kind: drachenhort.Kind, points: number): void;
  find(at: V, find: Find, words: { name: string; text: string }, points: number): void;
  /** the gold goes to its owner: `goal` is their place on the screen */
  secure(goal: () => DOMRect | undefined): void;
  lose(): void;
  /** `haul`: what the state says is in it (null: not to be trusted right now) */
  step(dt: number, time: number, owner: string, haul: number | null): void;
  dispose(): void;
}

export function createChest(skins: Skins, scene: THREE.Scene, camera: THREE.PerspectiveCamera, el: HTMLElement): Chest {
  const { box, lid, eye } = build(skins);
  const kinds = finds(skins);
  const place = new THREE.Group();
  place.position.set(CHEST.x, CHEST.y + FEET, CHEST.z);
  place.rotation.y = CHEST.turn;
  place.scale.setScalar(CHEST.size);
  place.add(box, lid);
  scene.add(place);
  const stand = createStand(skins, scene);
  // always there and only dimmed: a light that comes and goes would make every material start over
  const shine = new THREE.PointLight('#ffb84a', 0, 6, 1.7);
  shine.position.set(0, 1.25, 0.25);
  place.add(shine);

  const heap = new THREE.InstancedMesh(coinGeometry(), skins.coin, COINS);
  const m = new THREE.Matrix4();
  for (let i = 0; i < COINS; i++) {
    const [x, z, k] = [between(-1, 1), between(-1, 1), i / COINS];
    m.compose(v(x * (W / 2 - 0.32), 0.38 + k * 0.5 + (1 - x * x) * (1 - z * z) * k * 0.34, z * (D / 2 - 0.32)), new THREE.Quaternion().setFromEuler(new THREE.Euler(between(-0.45, 0.45), between(0, 6), between(-0.45, 0.45))), v(0.82, 0.82, 0.82));
    heap.setMatrixAt(i, m);
  }
  heap.castShadow = heap.receiveShadow = true;
  heap.frustumCulled = false;
  const treasures = new THREE.Group();
  place.add(heap, treasures);

  /** whatever is in the air right now */
  const air = new THREE.Group();
  scene.add(air);
  const words = new Set<HTMLElement>();
  const spot = canvas((g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(1, '#fff0');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }, 64);
  const mist = new THREE.CanvasTexture(spot);

  const label = document.createElement('div');
  label.className = 'dh-haul';
  const plate = label.appendChild(document.createElement('div'));
  plate.append(document.createElement('i'));
  const sum = plate.appendChild(document.createElement('b'));
  const whose = plate.appendChild(document.createElement('span'));
  el.append(label);

  // ---- motion ----
  const moves = new Set<{ t: number; d: number; f: (k: number) => void; end: () => void }>();
  const run = (d: number, f: (k: number) => void = () => {}) => new Promise<void>((end) => moves.add({ t: 0, d, f, end }));
  let queue = Promise.resolve();
  let waiting = 0;
  let round = 0;
  let haul = 0;
  let shown = 0;
  /** a find is in the air: the label steps aside, or it would lie across it */
  let aside = false;
  let drift = 0;
  const setLid = (k: number) => (lid.rotation.x = OPEN * k);

  function reset(to: number) {
    round++;
    waiting = drift = 0;
    queue = Promise.resolve();
    moves.clear();
    for (const o of [...air.children]) {
      if (o instanceof THREE.Sprite) o.material.dispose();
      o.removeFromParent();
    }
    words.forEach((w) => w.remove());
    words.clear();
    haul = shown = to;
    aside = false;
    heap.count = coinsFor(to);
    treasures.clear();
    heap.visible = treasures.visible = true;
    place.position.y = CHEST.y + FEET;
    place.scale.setScalar(CHEST.size);
    setLid(1);
  }
  /** one after the other; after a long pause of the tab nothing is caught up on */
  function then(after: number, act: () => Promise<void>) {
    if (waiting > 2) return reset(after);
    const mine = round;
    waiting++;
    queue = queue.then(async () => {
      if (mine !== round) return;
      await act();
      if (mine === round) waiting--;
    });
  }

  const screen = (p: V) => {
    const q = p.clone().project(camera);
    return [((q.x + 1) / 2) * el.clientWidth, ((1 - q.y) / 2) * el.clientHeight] as const;
  };
  const inside = (x = 0, z = 0) => place.localToWorld(v(x, level(heap.count) + 0.05, z));
  const above = (y = 1.2) => inside().add(v(0, y));
  const arch = (a: V, b: V, lift: number) => new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + lift), b);

  function say(text: string, at: () => V, tone = '', seconds = 1.3, small = '') {
    const w = document.createElement('div');
    w.className = 'dh-word';
    w.dataset.tone = tone;
    w.setAttribute('role', 'status');
    const card = w.appendChild(document.createElement('div'));
    card.appendChild(document.createElement('b')).append(text);
    if (small) {
      card.dataset.band = '';
      card.appendChild(document.createElement('span')).append(small);
    }
    el.append(w);
    words.add(w);
    void run(seconds, (k) => {
      let [x, y] = screen(at());
      // always whole on the screen, and clear of the banners
      const [halfW, halfH] = [w.offsetWidth / 2, w.offsetHeight / 2];
      x = Math.max(halfW + 8, Math.min(el.clientWidth - halfW - 8, x));
      y = Math.max(halfH + 44, y);
      w.style.transform = `translate(${x}px,${y - 58 * out(k)}px) translate(-50%,-50%) scale(${Math.min(1, 0.85 + k)})`;
      w.style.opacity = String(Math.min(1, k * 8, (1 - k) * 4));
    }).then(() => {
      w.remove();
      words.delete(w);
    });
  }
  function haze(color: string, glow: boolean) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mist, color, transparent: true, opacity: 0, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
    air.add(s);
    return s;
  }
  const drop = (s: THREE.Sprite) => {
    s.removeFromParent();
    s.material.dispose();
  };
  function puff(at: V, color: string, n: number, size: number, up: number, glow = false, wide = 1) {
    for (let i = 0; i < n; i++) {
      const s = haze(color, glow);
      const way = v(between(-1, 1) * wide, between(0.2, 1) * up, between(-1, 1) * wide);
      const big = size * between(0.6, 1.3);
      void run(between(0.6, 1.3), (k) => {
        s.position.copy(at).addScaledVector(way, 0.15 + out(k));
        s.scale.setScalar(big * (0.5 + k));
        s.material.opacity = (glow ? 0.8 : 0.4) * Math.min(1, k * 8) * (1 - k);
      }).then(() => drop(s));
    }
  }
  /** the gold rises or sinks to what is in it now */
  function fill(seconds: number) {
    const [a, b, from, to] = [heap.count, coinsFor(haul), shown, haul];
    return run(seconds, (k) => {
      heap.count = Math.round(a + (b - a) * k);
      shown = Math.round(from + (to - from) * k);
      for (const t of treasures.children) t.position.y = level(heap.count) + (t.userData.lift as number);
    });
  }
  const shrink = (o: THREE.Object3D, seconds: number) => {
    const s = o.scale.x;
    void run(seconds, (k) => o.scale.setScalar(s * (1 - k))).then(() => o.removeFromParent());
  };

  async function rain(from: V, n: number) {
    await Promise.all(
      Array.from({ length: n }, async (_, i) => {
        await run(0.01 + i * 0.05);
        const c = new THREE.Mesh(heap.geometry, skins.coin);
        c.castShadow = true;
        c.scale.setScalar(1.35);
        air.add(c);
        const path = arch(from.clone().add(v(between(-0.4, 0.4), between(-0.2, 0.3), between(-0.4, 0.4))), inside(between(-0.6, 0.6), between(-0.25, 0.25)), between(1, 2));
        const [rx, rz] = [between(6, 14), between(4, 10)];
        await run(between(0.55, 0.7), (k) => {
          c.position.copy(path.getPoint(k ** 1.25));
          c.rotation.set(k * rx, 0, k * rz);
        });
        c.removeFromParent();
      }),
    );
  }

  return {
    samples: new THREE.Group().add(...Object.values(kinds)),
    show(on) {
      place.visible = stand.visible = on;
      label.hidden = !on;
      if (!on) reset(0);
    },
    reset,
    coins(at, kind, points) {
      puff(at, kind === 'balken' ? '#9a6a44' : kind === 'gold' ? '#ffcf5a' : '#a79dbb', 14, 1.1, 0.8);
      then(haul + points, async () => {
        haul += points;
        void run(0.6).then(() => stowed(kind === 'gold' || kind === 'balken' ? kind : 'stein'));
        void run(0.5).then(() => {
          void fill(Math.min(0.8, 0.35 + points * 0.09));
          say(`+${points}`, () => above());
        });
        await rain(at, points > 4 ? 20 : points > 1 ? 9 : 5);
      });
    },
    find(at, find, { name, text }, points) {
      const bad = find === 'fluch';
      puff(at, bad ? '#5f8a3a' : '#a79dbb', 14, 1.1, 0.8);
      then(haul + points, async () => {
        // it shows itself first, close to the viewer
        aside = true;
        const o = kinds[find].clone();
        const halo = haze(bad ? '#5dff3a' : '#ffb84a', true);
        air.add(o);
        const face = Math.atan2(camera.position.x - at.x, camera.position.z - at.z);
        const near = at.clone().lerp(camera.position, 0.24).add(v(0, 0.6));
        if (find === 'fluch') cursed();
        else found(find);
        puff(at, bad ? '#7dff5a' : '#ffcf5a', 12, 0.8, 1.2, true);
        say(name, () => near.clone().add(v(0, 2.3)), bad ? 'bad' : '', 1.5, text);
        await run(0.4, (k) => {
          o.position.lerpVectors(at, near, out(k));
          o.scale.setScalar(0.3 + 1.7 * back(k));
          o.rotation.y = face - 1.6 * (1 - out(k));
          halo.position.copy(o.position);
          halo.scale.setScalar(5 * out(k));
          halo.material.opacity = 0.5 * k;
        });
        await run(0.95, (k) => {
          o.rotation.y = face + Math.sin(k * 3) * 0.5;
          o.position.y = near.y + hop(k) * 0.08;
        });
        const n = treasures.children.length;
        const [x, z] = bad ? [0, 0] : SEATS[n % SEATS.length]!;
        const path = arch(o.position.clone(), inside(x, z).add(v(0, bad ? 0 : 0.2)), 1.6);
        const turn = o.rotation.y;
        const size = bad ? 0.8 : 1.3;
        await run(0.62, (k) => {
          o.position.copy(path.getPoint(inOut(k)));
          o.rotation.y = turn + (CHEST.turn - turn) * k + (bad ? 0 : k * Math.PI * 2);
          o.scale.setScalar(2 + (size - 2) * k);
          halo.position.copy(o.position);
          halo.material.opacity = 0.5 * (1 - k);
        });
        drop(halo);
        aside = false;
        o.removeFromParent();
        haul = Math.max(0, haul + points);
        if (find !== 'fluch') stowed(find);
        if (bad) {
          puff(inside(), '#6bd14a', 20, 1.4, 2.2, false, 1.2);
          puff(inside(), '#8dff5a', 14, 0.7, 2.6, true, 1.1);
          say(points ? `−${-points}` : 'Nichts verloren', () => above(), 'bad');
          if (n > 1) shrink(treasures.children[n - 1]!, 0.3);
          await fill(0.8);
          return;
        }
        if (n >= SEATS.length) treasures.children[0]!.removeFromParent();
        o.userData.lift = RESTS[find];
        o.scale.setScalar(size / CHEST.size);
        o.position.set(x, level(heap.count) + RESTS[find], z);
        o.rotation.set(between(-0.15, 0.2), between(-0.4, 0.4), between(-0.2, 0.2));
        treasures.add(o);
        puff(inside(x, z), '#ffcf5a', 10, 0.5, 1.6, true);
        await fill(0.45);
      });
    },
    secure(goal) {
      then(0, async () => {
        secured();
        await run(0.3);
        await run(0.34, (k) => setLid(1 - k ** 2.2));
        void run(0.3, (k) => {
          place.position.y = CHEST.y + FEET - 0.04 * hop(k);
          place.scale.y = CHEST.size * (1 - 0.05 * hop(k));
        });
        void run(0.18, (k) => setLid(0.07 * hop(k)));
        puff(place.position.clone().add(v(0, 0.4)), '#cbbfae', 12, 1.2, 0.5, false, 1.8);
        heap.visible = treasures.visible = false;
        haul = 0;
        say('Gesichert!', () => place.position.clone().add(v(0, 3.4)), '', 1.6);
        await run(0.3);
        const to = goal();
        if (to) {
          const [x, y] = screen(place.position.clone().add(v(0, 1.8)));
          for (let i = 0; i < 12; i++) {
            const s = document.createElement('i');
            s.className = 'dh-spark';
            document.body.append(s);
            words.add(s);
            const bend = between(-120, 120);
            void run(0.5 + i * 0.05, (k) => {
              const e = inOut(k);
              s.style.transform = `translate(${x + (to.left + to.width / 2 - x) * e + bend * hop(k)}px,${y + (to.top + to.height / 2 - y) * e}px) scale(${1.6 - k * 0.6})`;
              s.style.opacity = String(Math.min(1, k * 6));
            }).then(() => {
              s.remove();
              words.delete(s);
            });
          }
        }
        await run(0.9);
        shown = heap.count = 0;
        treasures.clear();
        heap.visible = treasures.visible = true;
        await run(0.5, (k) => setLid(back(k)));
      });
    },
    lose() {
      then(0, async () => {
        const gone = haul;
        if (gone) lost();
        for (let i = 0; i < 3; i++) puff(inside(), i % 2 ? '#ff7a1a' : '#ffc04a', gone ? 22 : 6, 0.6, 4.5, true, 1.3);
        if (gone) {
          puff(inside(), '#3a2a35', 14, 1.6, 2.5, false, 1.1);
          say(`${gone} Beute weg`, () => place.position.clone().add(v(0, 3.6)), 'lost', 1.7);
        }
        for (const t of [...treasures.children]) shrink(t, 0.45);
        haul = 0;
        await fill(0.7);
        await run(0.35, (k) => setLid(1 - 0.35 * hop(k)));
      });
    },
    step(dt, time, owner, state) {
      if (!place.visible) return;
      for (const t of [...moves]) {
        if (!moves.has(t)) continue;
        t.t += dt;
        const k = Math.min(1, t.t / t.d);
        t.f(k);
        if (k < 1) continue;
        moves.delete(t);
        t.end();
      }
      // something was missed (joined late, a lost message): it simply shows what is there
      drift = state === null || waiting || state === haul ? 0 : drift + dt;
      if (drift > 1.2) reset(state!);
      shine.intensity = heap.visible ? (heap.count / COINS) * 9 * (1 + Math.sin(time * 5) * 0.06) : 0;
      eye.emissiveIntensity = 0.4 + (heap.count / COINS) * 1.6 + Math.sin(time * 2.2) * 0.25;
      const [x, y] = screen(place.localToWorld(v(0, -0.4, D / 2 + 0.1)));
      // never behind the banner at the bottom
      label.style.transform = `translate(${x}px,${Math.min(y, el.clientHeight - 150 * hudScale(el.clientWidth, el.clientHeight))}px) translate(-50%,-20%)`;
      label.style.opacity = shown && heap.visible && !aside ? '1' : '0';
      if (sum.textContent !== String(shown)) {
        // every step rolls in from below, or from above when it shrinks
        const from = shown < Number(sum.textContent) ? -0.6 : 0.6;
        sum.textContent = String(shown);
        sum.animate([{ transform: `translateY(${from}em) scale(1.25)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 190, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      }
      if (whose.textContent !== owner) whose.textContent = owner;
    },
    dispose() {
      reset(0);
      label.remove();
      mist.dispose();
      for (const kind of Object.values(kinds)) kind.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    },
  };
}
