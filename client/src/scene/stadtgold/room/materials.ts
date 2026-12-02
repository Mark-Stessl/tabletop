// Materials of the attic shell. One material = one draw call (the shell is merged per material,
// see ../../room/kit.ts). Colours per part come from vertex colours (kit `color`).

import * as THREE from 'three';
import { floorTextures, plasterTexture } from '../../room/roomTextures';
import { beadboardTextures, skylineTexture, timberTexture } from './textures';
import type { AtticLook } from './theme';

export interface AtticMaterials {
  mats: Record<string, THREE.Material>;
  dispose: () => void;
}

/** paint colours used on 'paint' and 'panel' parts */
export const PAINT = {
  cream: '#f2eadc',
  sage: '#8d9f82',
  forest: '#3f5a48',
  forestDark: '#33493a',
} as const;

export function createAtticMaterials(look: AtticLook): AtticMaterials {
  const textures: THREE.Texture[] = [];
  const keep = <T extends THREE.Texture>(t: T) => (textures.push(t), t);

  const floor = floorTextures();
  keep(floor.map);
  keep(floor.bump);
  const plaster = keep(plasterTexture());
  const bead = beadboardTextures();
  keep(bead.map);
  keep(bead.bump);
  const timber = keep(timberTexture());
  const sky = keep(skylineTexture(look));

  const mats: Record<string, THREE.Material> = {
    floor: new THREE.MeshStandardMaterial({ map: floor.map, bumpMap: floor.bump, bumpScale: 1.5, roughness: 0.5, color: '#f0dcc4' }),
    wall: new THREE.MeshStandardMaterial({
      color: '#efe4d2',
      map: plaster,
      bumpMap: plaster,
      bumpScale: 0.6,
      roughness: 0.95,
      vertexColors: true,
    }),
    // painted beadboard (knee walls), tinted per part
    panel: new THREE.MeshStandardMaterial({ map: bead.map, bumpMap: bead.bump, bumpScale: 1.2, roughness: 0.62, vertexColors: true }),
    // painted joinery: skirting, casings, window frames, the door
    paint: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, vertexColors: true }),
    timber: new THREE.MeshStandardMaterial({ map: timber, color: '#ffffff', roughness: 0.62, vertexColors: true }),
    brass: new THREE.MeshStandardMaterial({ color: '#c9a36a', roughness: 0.3, metalness: 0.85, vertexColors: true }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#f4f1ff',
      roughness: 0.04,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      envMapIntensity: 1.4,
    }),
    // the view outside: unlit, not fogged, not tone mapped (it is the light source)
    outside: new THREE.MeshBasicMaterial({ map: sky, toneMapped: false, fog: false, side: THREE.DoubleSide }),
  };

  return {
    mats,
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const m of Object.values(mats)) m.dispose();
    },
  };
}
