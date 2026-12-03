// Bauland assets: the three Draco-compressed GLBs built by assets/bauland/build.py (Blender) and
// the Poly Haven CC0 textures (resized to 512 px). GLB materials are named (brick, plaster_cream,
// asphalt …); `dress` swaps them for shared, textured PBR materials. The meshes carry UVs box-mapped
// in metres, so one texture tile = TILE metres.

import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import cityUrl from './models/city.glb?url';
import lotsUrl from './models/lots.glb?url';
import propsUrl from './models/props.glb?url';
import skyUrl from './tex/sky.hdr?url';
import asphaltD from './tex/asphalt_d.jpg?url';
import asphaltN from './tex/asphalt_n.jpg?url';
import brickD from './tex/brick_d.jpg?url';
import brickN from './tex/brick_n.jpg?url';
import concreteD from './tex/concrete_d.jpg?url';
import concreteN from './tex/concrete_n.jpg?url';
import oakD from './tex/oak_d.jpg?url';
import oakN from './tex/oak_n.jpg?url';
import pavementD from './tex/pavement_d.jpg?url';
import pavementN from './tex/pavement_n.jpg?url';
import plasterD from './tex/plaster_d.jpg?url';
import plasterN from './tex/plaster_n.jpg?url';
import sandD from './tex/sand_d.jpg?url';
import sandN from './tex/sand_n.jpg?url';
import slateD from './tex/slate_d.jpg?url';
import slateN from './tex/slate_n.jpg?url';

export { cityUrl, lotsUrl, propsUrl, skyUrl };

/** Draco decoder served from /public (no CDN) */
export const DRACO_PATH = `${import.meta.env.BASE_URL}draco/`;

export type Nodes = Record<string, THREE.Object3D>;
export function useModel(url: string): { nodes: Nodes; scene: THREE.Group } {
  return useGLTF(url, DRACO_PATH) as unknown as { nodes: Nodes; scene: THREE.Group };
}
export function preloadModels() {
  useGLTF.preload(cityUrl, DRACO_PATH);
  useGLTF.preload(lotsUrl, DRACO_PATH);
  useGLTF.preload(propsUrl, DRACO_PATH);
}

// ---------- textures ----------
const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
function tex(url: string, color: boolean, tile: number): THREE.Texture {
  const key = `${url}|${tile}`;
  let t = cache.get(key);
  if (!t) {
    t = loader.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / tile, 1 / tile);
    t.anisotropy = 8;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, t);
  }
  return t;
}

interface TexSet {
  d: string;
  n: string;
  tile: number;
  /** how far the GLB colour is pushed towards white before tinting the photo texture */
  lift: number;
  rough: number;
  normal: number;
}
const SETS: Record<string, TexSet> = {
  brick: { d: brickD, n: brickN, tile: 2.6, lift: 0.8, rough: 0.85, normal: 1 },
  plaster: { d: plasterD, n: plasterN, tile: 3.5, lift: 0.35, rough: 0.9, normal: 0.6 },
  concrete: { d: concreteD, n: concreteN, tile: 4, lift: 0.55, rough: 0.9, normal: 0.7 },
  slate: { d: slateD, n: slateN, tile: 2.5, lift: 0.6, rough: 0.75, normal: 1 },
  asphalt: { d: asphaltD, n: asphaltN, tile: 6, lift: 0.75, rough: 0.92, normal: 0.6 },
  pavement: { d: pavementD, n: pavementN, tile: 3, lift: 0.75, rough: 0.8, normal: 0.8 },
  sand: { d: sandD, n: sandN, tile: 6, lift: 0.75, rough: 0.95, normal: 0.8 },
  oak: { d: oakD, n: oakN, tile: 1, lift: 1, rough: 0.55, normal: 0.5 },
};

/** GLB material name → texture set (null = keep the flat colour) */
function setFor(name: string): string | null {
  if (name.startsWith('brick')) return 'brick';
  if (name.startsWith('plaster')) return 'plaster';
  if (name === 'concrete' || name === 'concrete_dark' || name === 'stone' || name === 'roof_flat') return 'concrete';
  if (name === 'roof_slate' || name === 'roof_tile') return 'slate';
  if (name === 'asphalt') return 'asphalt';
  if (name === 'sidewalk') return 'pavement';
  if (name === 'sand') return 'sand';
  if (name === 'wood' || name === 'wood_light') return 'oak';
  return null;
}

export function oakMaterial(tile = 1.2): THREE.MeshPhysicalMaterial {
  const s = SETS.oak!;
  return new THREE.MeshPhysicalMaterial({
    map: tex(s.d, true, tile),
    normalMap: tex(s.n, false, tile),
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.48,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    color: '#ffffff',
  });
}

// ---------- water ----------
const WAVE_N = 128;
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
  t.repeat.set(1 / 9, 1 / 9);
  t.needsUpdate = true;
  return t;
}
export const waveMap = waveNormals();
export const waveMap2 = waveMap.clone();
waveMap2.repeat.set(1 / 14, 1 / 14);
waveMap2.needsUpdate = true;
export const waterMaterial = new THREE.MeshPhysicalMaterial({
  color: '#2f7fa8',
  roughness: 0.08,
  metalness: 0.0,
  transmission: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
  normalMap: waveMap,
  normalScale: new THREE.Vector2(0.7, 0.7),
  clearcoatNormalMap: waveMap2,
  clearcoatNormalScale: new THREE.Vector2(0.5, 0.5),
  envMapIntensity: 1.3,
});
/** call every frame: two wave layers drifting in different directions */
export function animateWater(t: number) {
  waveMap.offset.set(t * 0.02, t * 0.011);
  waveMap2.offset.set(-t * 0.014, t * 0.017);
}

// ---------- material dressing ----------
const dressed = new Map<string, THREE.Material>();
const WHITE = new THREE.Color('#ffffff');

function dressOne(src: THREE.Material): THREE.Material {
  const name = src.name || '';
  const hit = dressed.get(name);
  if (hit) return hit;
  const std = src as THREE.MeshStandardMaterial;
  let out: THREE.Material = src;
  if (name === 'water') out = waterMaterial;
  else {
    const key = setFor(name);
    if (key && std.isMeshStandardMaterial) {
      const s = SETS[key]!;
      const m = std.clone();
      m.color = std.color.clone().lerp(WHITE, s.lift);
      m.map = tex(s.d, true, s.tile);
      m.normalMap = tex(s.n, false, s.tile);
      m.normalScale = new THREE.Vector2(s.normal, s.normal);
      m.roughness = s.rough;
      m.metalness = 0;
      out = m;
    } else if (std.isMeshStandardMaterial) {
      const m = std.clone();
      if (name.startsWith('glass') || name === 'window') {
        m.roughness = 0.06;
        m.metalness = 0.6;
        m.envMapIntensity = 1.6;
      } else if (name.startsWith('car_') || name === 'piggy' || name === 'gold') {
        m.envMapIntensity = 1.3;
      }
      out = m;
    }
  }
  out.side = THREE.FrontSide;
  dressed.set(name, out);
  return out;
}

/** swap every mesh's materials for the dressed library versions; enable shadows */
export function dress(root: THREE.Object3D, shadows = true) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.material = Array.isArray(m.material) ? m.material.map(dressOne) : dressOne(m.material);
    m.castShadow = shadows;
    m.receiveShadow = true;
  });
}
