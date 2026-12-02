// Shared materials for the attic furniture: one material = one draw call after the kit merges
// everything per material. Colours mostly come from vertex colours, so one fabric material serves
// mustard, forest and sage upholstery alike.

import * as THREE from 'three';
import { makeWoodTexture } from '../../../textures';
import { contactTexture, knitTexture, leafPrintTexture, oakTexture, weaveTexture } from '../../../room/roomTextures';
import { atticRugTexture, boxAtlasTexture, cityMapTexture, coinPrintTexture, radioFaceTexture } from './textures';

export const WALNUT = { base: '#6e4528', dark: '#3a2312', light: '#94653d', seed: 57, rings: 170 };

export interface AtticMaterials {
  mats: Record<string, THREE.Material>;
  dispose: () => void;
}

function glow(color: string, k: number) {
  const m = new THREE.MeshBasicMaterial({ color, vertexColors: true });
  m.color.multiplyScalar(k);
  return m;
}

export function createAtticMaterials(): AtticMaterials {
  const textures: THREE.Texture[] = [];
  const keep = <T extends THREE.Texture>(t: T) => (textures.push(t), t);

  const walnut = keep(makeWoodTexture({ ...WALNUT, size: 1024 }, 1));
  const oak = keep(oakTexture());
  const weave = keep(weaveTexture());
  const knit = keep(knitTexture());
  const contact = keep(contactTexture());
  const rug = keep(atticRugTexture());
  const boxes = keep(boxAtlasTexture());

  const fabric = (map: THREE.Texture, sheen: number, rough: number, bump: number) =>
    new THREE.MeshPhysicalMaterial({
      map,
      bumpMap: map,
      bumpScale: bump,
      roughness: rough,
      sheen,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#fff1d6'),
      vertexColors: true,
    });
  const print = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map: keep(map), roughness: 0.85 });

  const mats: Record<string, THREE.Material> = {
    walnut: new THREE.MeshStandardMaterial({ map: walnut, roughness: 0.48, vertexColors: true }),
    oak: new THREE.MeshStandardMaterial({ map: oak, color: '#f1dcc0', roughness: 0.5, vertexColors: true }),
    fabric: fabric(weave, 0.9, 0.85, 0.7),
    knit: fabric(knit, 0.6, 0.95, 2.2),
    rug: new THREE.MeshStandardMaterial({ map: rug, bumpMap: rug, bumpScale: 1.2, roughness: 1, vertexColors: true }),
    book: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
    boxArt: new THREE.MeshStandardMaterial({ map: boxes, roughness: 0.62, vertexColors: true }),
    leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }),
    // glazed pots / bowls (props.ts pots use this name)
    ceramic: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }),
    terracotta: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, bumpMap: weave, bumpScale: 0.3 }),
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: weave }),
    trim: new THREE.MeshStandardMaterial({ color: '#f3eee6', roughness: 0.6, vertexColors: true }),
    enamel: new THREE.MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.25, vertexColors: true }),
    black: new THREE.MeshStandardMaterial({ color: '#1e1c1b', roughness: 0.38, metalness: 0.55, vertexColors: true }),
    metal: new THREE.MeshStandardMaterial({ color: '#d8d4cc', roughness: 0.25, metalness: 0.9, vertexColors: true }),
    brass: new THREE.MeshStandardMaterial({ color: '#c9a25a', roughness: 0.32, metalness: 0.85, vertexColors: true }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#fff7ea',
      roughness: 0.05,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      vertexColors: true,
    }),
    // tinted liquid / bottle glass: opaque enough to read as a drink
    bottle: new THREE.MeshPhysicalMaterial({ roughness: 0.12, transparent: true, opacity: 0.82, vertexColors: true }),
    glow: glow('#ffd29a', 2.2),
    wax: new THREE.MeshStandardMaterial({ color: '#f3e3c2', emissive: '#ff9b45', emissiveIntensity: 0.55, roughness: 0.6, vertexColors: true }),
    // inside of the pendant shades: lit by the bulb
    shadeIn: new THREE.MeshStandardMaterial({
      color: '#f6e3bd',
      emissive: '#ffb45e',
      emissiveIntensity: 0.9,
      roughness: 0.8,
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
    contact: new THREE.MeshBasicMaterial({
      color: '#2b1a0e',
      alphaMap: contact,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    cityMap: print(cityMapTexture()),
    coinPrint: print(coinPrintTexture()),
    printA: print(leafPrintTexture(4, '#56704a')),
    printB: print(leafPrintTexture(19, '#7d8c55')),
    radioFace: print(radioFaceTexture()),
  };

  return {
    mats,
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const m of Object.values(mats)) m.dispose();
    },
  };
}

/** Planar uv projections for wood (grain along x / y / z). */
export const WOOD_UV = { density: 1 / 24, grain: 'x' as const };
export const WOOD_UV_Y = { density: 1 / 24, grain: 'y' as const };
export const WOOD_UV_Z = { density: 1 / 24, grain: 'z' as const };
/** Fabric weave density. */
export const FAB_UV = { density: 0.25 };

export const COLORS = {
  mustard: '#c48f1e',
  forest: '#3f5a3c',
  sage: '#8ea07c',
  cream: '#efe5d2',
  beige: '#d9c7a6',
  terracotta: '#b9683f',
  brown: '#6b4a33',
};
