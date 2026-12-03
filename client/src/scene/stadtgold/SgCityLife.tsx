// Life in the centre city (cosmetic only, never touches the game): cars drive round the ring road and
// along the avenues and downtown streets, people stroll the park paths and the sidewalks, a flock of
// birds circles over the towers. Cars and people are Blender models (city_car_*, city_person_* in
// models/city.glb), drawn as instances that follow the routes in cityLife.ts (written by
// assets/city.py). Lives inside SgCity's group, so everything is in city units.

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CAR_ROUTES, WALK_ROUTES } from './cityLife';

const CAR_COLORS = ['#d2463a', '#f2c14e', '#3d78c0', '#f6f2ea', '#274c77', '#f08a3a', '#5aa06a', '#2b2b2e', '#a9b4bf', '#8e2f3c'];
const SHIRTS = ['#d2463a', '#3d78c0', '#f2c14e', '#5aa06a', '#f6f2ea', '#8c5fb5', '#f08a3a', '#2f9fa0'];
const FADE = 0.15;

interface Route {
  loop: boolean;
  pts: THREE.Vector2[];
  /** cumulative length at each point */
  acc: number[];
  len: number;
}

function prepare(list: typeof CAR_ROUTES): Route[] {
  return list.map((r) => {
    const pts = r.pts.map(([x, z]) => new THREE.Vector2(x, z));
    if (r.loop) pts.push(pts[0]!.clone());
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!));
    return { loop: r.loop, pts, acc, len: acc[acc.length - 1]! };
  });
}

/** position and heading at distance s along the route */
function sample(r: Route, s: number, out: THREE.Vector3): number {
  let i = 1;
  while (i < r.acc.length - 1 && r.acc[i]! < s) i++;
  const a = r.pts[i - 1]!;
  const b = r.pts[i]!;
  const seg = r.acc[i]! - r.acc[i - 1]! || 1;
  const u = THREE.MathUtils.clamp((s - r.acc[i - 1]!) / seg, 0, 1);
  out.set(a.x + (b.x - a.x) * u, 0, a.y + (b.y - a.y) * u);
  return Math.atan2(-(b.y - a.y), b.x - a.x);
}

interface Agent {
  route: number;
  s: number;
  speed: number;
}

function agents(routes: Route[], perLoop: number, perLine: number, speed: [number, number], seed: number): Agent[] {
  const out: Agent[] = [];
  let k = seed;
  const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  routes.forEach((r, i) => {
    const n = r.loop ? perLoop : perLine;
    const v = speed[0] + rnd() * (speed[1] - speed[0]);
    // one speed per route: nobody drives into the one in front
    for (let j = 0; j < n; j++) out.push({ route: i, s: (r.len * (j + rnd() * 0.4)) / n, speed: v });
  });
  return out;
}

function Movers({
  routes,
  list,
  body,
  detail,
  colors,
  bob,
}: {
  routes: Route[];
  list: Agent[];
  body: THREE.BufferGeometry;
  detail: THREE.BufferGeometry;
  colors: string[];
  bob: boolean;
}) {
  const a = useRef<THREE.InstancedMesh>(null);
  const b = useRef<THREE.InstancedMesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const colored = useRef(false);
  useFrame((state, rawDt) => {
    const ma = a.current;
    const mb = b.current;
    if (!ma || !mb) return;
    if (!colored.current) {
      colored.current = true;
      const c = new THREE.Color();
      list.forEach((_, i) => ma.setColorAt(i, c.set(colors[(i * 7 + 3) % colors.length]!)));
      if (ma.instanceColor) ma.instanceColor.needsUpdate = true;
    }
    const dt = Math.min(0.1, rawDt);
    const t = state.clock.elapsedTime;
    list.forEach((ag, i) => {
      const r = routes[ag.route]!;
      ag.s += ag.speed * dt;
      if (ag.s > r.len) ag.s -= r.len;
      const yaw = sample(r, ag.s, p);
      // lines end at the board edge / the ring: fade in and out there
      const f = r.loop ? 1 : Math.min(1, ag.s / FADE, (r.len - ag.s) / FADE);
      o.position.set(p.x, 0.009 + (bob ? Math.abs(Math.sin(t * 9 + i)) * 0.004 : 0), p.z);
      o.rotation.set(0, yaw, 0);
      o.scale.setScalar(Math.max(0.001, f));
      o.updateMatrix();
      ma.setMatrixAt(i, o.matrix);
      mb.setMatrixAt(i, o.matrix);
    });
    ma.instanceMatrix.needsUpdate = true;
    mb.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={a} args={[body, bodyMat, list.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={b} args={[detail, detailMat, list.length]} castShadow frustumCulled={false} />
    </>
  );
}

const bodyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 0.3, metalness: 0.35 });
const detailMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.35, metalness: 0.2 });

// ---------- birds ----------
const birdGeo = (() => {
  const g = new THREE.BufferGeometry();
  // two wings in a shallow V, the body along +x
  const v = [0.03, 0, 0, -0.02, 0, 0.05, -0.01, 0, 0, 0.03, 0, 0, -0.01, 0, 0, -0.02, 0, -0.05];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
})();
const birdMat = new THREE.MeshBasicMaterial({ color: '#2b2b30', side: THREE.DoubleSide });
const BIRDS = 9;

function Birds() {
  const m = useRef<THREE.InstancedMesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((state) => {
    const mesh = m.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < BIRDS; i++) {
      // a loose flock on a slow, wobbling circle over downtown
      const a = t * 0.12 + i * 0.09;
      const r = 2.2 + Math.sin(i * 2.1) * 0.25;
      o.position.set(1.2 + Math.cos(a) * r + Math.sin(i * 5.3) * 0.12, 3.1 + Math.sin(t * 0.7 + i) * 0.12 + (i % 3) * 0.08, -1.2 + Math.sin(a) * r);
      o.rotation.set(0, -a - Math.PI / 2, 0);
      const flap = Math.sin(t * 7 + i * 1.7);
      o.scale.set(1.6, 1, 1.6 * (0.55 + 0.45 * Math.abs(flap)));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={m} args={[birdGeo, birdMat, BIRDS]} frustumCulled={false} />;
}

export function SgCityLife({ nodes }: { nodes: Record<string, THREE.Mesh> }) {
  const cars = useMemo(() => prepare(CAR_ROUTES), []);
  const walks = useMemo(() => prepare(WALK_ROUTES), []);
  const carList = useMemo(() => agents(cars, 6, 2, [0.32, 0.42], 7), [cars]);
  const walkList = useMemo(() => agents(walks, 7, 2, [0.045, 0.07], 11), [walks]);
  const cb = nodes.city_car_body?.geometry;
  const cd = nodes.city_car_detail?.geometry;
  const pb = nodes.city_person_body?.geometry;
  const pd = nodes.city_person_detail?.geometry;
  return (
    <>
      {cb && cd && <Movers routes={cars} list={carList} body={cb} detail={cd} colors={CAR_COLORS} bob={false} />}
      {pb && pd && <Movers routes={walks} list={walkList} body={pb} detail={pd} colors={SHIRTS} bob />}
      <Birds />
    </>
  );
}
