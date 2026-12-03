// The city in the middle of the board (models/city.glb, built by assets/city_real.py in Blender), in a
// realistic style: the park with the big piggy bank on its fountain plinth inside the ring road, a
// downtown of glass and stone office towers round a landmark tower, the old town's closed rows of
// plastered and brick houses with shops round the market square (chance deck) and the church, the
// harbour with quays, warehouses, container cranes, a ship, the pier with its slowly turning Ferris
// wheel and a lighthouse, the stadium, villas with pools and the beach square (community deck).
// Every material has drawn textures (cityMaterials.ts); the harbour water has glossy moving waves;
// cars, people and birds move (SgCityLife). The dice bump into the buildings (cityColliders.ts).

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import cityUrl from './models/city.glb?url';
import piggyUrl from './models/piggy.glb?url';
import type { SgAnimator } from './animator';
import { CITY_K, PIGGY_BASE, PIGGY_K, PRINT_Y } from './geometry';
import { SgCityLife } from './SgCityLife';
import { cityMaterials } from './cityMaterials';

/** flat ground layers: they only receive shadows */
const GROUND_KEYS = new Set(['sidewalk', 'asphalt', 'grass', 'plaza', 'sand', 'paint']);

// ---------- water ----------
const WAVE_N = 128;
/** tileable wave normals: a few sines across the tile, encoded as a tangent-space normal map */
function waveNormals(): THREE.DataTexture {
  const d = new Uint8Array(WAVE_N * WAVE_N * 4);
  const waves = [
    [1, 2, 0.9, 0.3],
    [3, -1, 0.5, 1.7],
    [-2, 3, 0.35, 4.1],
    [5, 4, 0.18, 2.2],
    [-6, 1, 0.12, 0.6],
  ] as const;
  for (let j = 0; j < WAVE_N; j++) {
    for (let i = 0; i < WAVE_N; i++) {
      const u = (i / WAVE_N) * Math.PI * 2;
      const v = (j / WAVE_N) * Math.PI * 2;
      let dx = 0;
      let dy = 0;
      for (const [kx, ky, a, ph] of waves) {
        const c = Math.cos(kx * u + ky * v + ph) * a;
        dx += c * kx;
        dy += c * ky;
      }
      const n = new THREE.Vector3(-dx * 0.08, -dy * 0.08, 1).normalize();
      const k = (j * WAVE_N + i) * 4;
      d[k] = (n.x * 0.5 + 0.5) * 255;
      d[k + 1] = (n.y * 0.5 + 0.5) * 255;
      d[k + 2] = (n.z * 0.5 + 0.5) * 255;
      d[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, WAVE_N, WAVE_N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const waveMap = waveNormals();
const waveMap2 = waveMap.clone();
waveMap2.needsUpdate = true;
const waterMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.12,
  metalness: 0.05,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  normalMap: waveMap,
  normalScale: new THREE.Vector2(0.9, 0.9),
  clearcoatNormalMap: waveMap2,
  clearcoatNormalScale: new THREE.Vector2(0.6, 0.6),
  envMapIntensity: 1.4,
});
/** the exported water has no UVs: lay them out from the ground plane (one wave tile per ~0.8 units) */
function withPlanarUv(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.clone();
  const p = g.getAttribute('position')!;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / 0.8;
    uv[i * 2 + 1] = p.getZ(i) / 0.8;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function SgCity() {
  const { nodes } = useGLTF(cityUrl) as unknown as { nodes: Record<string, THREE.Mesh> };
  const wheel = useRef<THREE.Mesh>(null);
  const hub = useMemo(() => nodes.city_wheel!.position.clone(), [nodes]);
  const water = useMemo(() => (nodes.city_water ? withPlanarUv(nodes.city_water.geometry) : null), [nodes]);
  const mats = useMemo(() => cityMaterials(), []);
  // every city_m_<key> mesh of the model gets the material of its key
  const parts = useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.isMesh && n.name.startsWith('city_m_'))
        .map((n) => [n.name.slice(7), n.geometry] as const),
    [nodes],
  );
  useFrame((state, dt) => {
    if (wheel.current) wheel.current.rotation.z += Math.min(0.1, dt) * 0.12;
    // two wave layers drifting in different directions
    const t = state.clock.elapsedTime;
    waveMap.offset.set(t * 0.025, t * 0.012);
    waveMap2.offset.set(-t * 0.018, t * 0.02);
  });
  return (
    <group position={[0, PRINT_Y, 0]} scale={CITY_K}>
      {parts.map(([key, geo]) => (
        <mesh key={key} geometry={geo} material={mats[key] ?? mats.paint} castShadow={!GROUND_KEYS.has(key)} receiveShadow />
      ))}
      <mesh ref={wheel} geometry={nodes.city_wheel!.geometry} material={mats.paint} position={hub} castShadow />
      {water && <mesh geometry={water} material={waterMat} receiveShadow />}
      <SgCityLife nodes={nodes} />
    </group>
  );
}

useGLTF.preload(cityUrl);

// ---------- the piggy bank ----------
// Stands on its pedestal over the park fountain, snout turned towards the local player. Bank and
// pot payments fly into its slot (animator.partyPos): it squashes and glows when coins land, and
// hops a little when it pays out. Idle: slow breathing.

const piggyMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.42, metalness: 0.05, emissive: '#ffcf7a', emissiveIntensity: 0 });
const PIGGY_TURN = -0.6;

export function SgPiggy({ animator }: { animator?: SgAnimator }) {
  const { scene } = useGLTF(piggyUrl);
  const geo = useMemo(() => {
    let g: THREE.BufferGeometry | null = null;
    scene.traverse((o) => {
      if (!g && (o as THREE.Mesh).isMesh) g = (o as THREE.Mesh).geometry;
    });
    return g as THREE.BufferGeometry | null;
  }, [scene]);
  const body = useRef<THREE.Group>(null);
  useFrame((state) => {
    const g = body.current;
    if (!g) return;
    const now = animator?.clock ?? state.clock.elapsedTime * 1000;
    const t = state.clock.elapsedTime;
    g.rotation.y = (animator?.viewAz ?? 0) + PIGGY_TURN;
    // coins landed: squash and stretch, warm glow
    const u = (now - (animator?.piggyIn ?? -1e9)) / 600;
    const hit = u >= 0 && u < 1 ? Math.sin(u * Math.PI) * (1 - u) : 0;
    // paying out: a small hop
    const v = (now - (animator?.piggyOut ?? -1e9)) / 450;
    const hop = v >= 0 && v < 1 ? Math.sin(v * Math.PI) * 0.12 : 0;
    const breathe = 1 + Math.sin(t * 1.6) * 0.012;
    g.scale.set(PIGGY_K * (1 + hit * 0.14), PIGGY_K * (breathe - hit * 0.16), PIGGY_K * (1 + hit * 0.14));
    g.position.y = PIGGY_BASE + hop * PIGGY_K;
    piggyMat.emissiveIntensity = hit * 0.9;
  });
  if (!geo) return null;
  return (
    <group ref={body} position={[0, PIGGY_BASE, 0]} scale={PIGGY_K}>
      <mesh geometry={geo} material={piggyMat} castShadow receiveShadow />
    </group>
  );
}

useGLTF.preload(piggyUrl);
