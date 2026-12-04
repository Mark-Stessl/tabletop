// Shared physically based materials for the room. One material = one draw call (see kit.ts).

import * as THREE from 'three';
import {
  contactTexture,
  floorTextures,
  ginghamTexture,
  knitTexture,
  leafPrintTexture,
  oakTexture,
  outsideTexture,
  paintingTexture,
  plasterTexture,
  quiltTexture,
  rugTexture,
  starsTexture,
  weaveTexture,
} from './roomTextures';

export interface RoomMaterials {
  mats: Record<string, THREE.Material>;
  dispose: () => void;
}

/** Glowing surfaces: bright enough to read as light sources after tone mapping. */
function glow(color: string, k: number) {
  const m = new THREE.MeshBasicMaterial({ color, vertexColors: true });
  m.color.multiplyScalar(k);
  return m;
}

export function createRoomMaterials(): RoomMaterials {
  const textures: THREE.Texture[] = [];
  const keep = <T extends THREE.Texture>(t: T) => (textures.push(t), t);

  const oak = keep(oakTexture());
  const floor = floorTextures();
  keep(floor.map);
  keep(floor.bump);
  const plaster = keep(plasterTexture());
  const weave = keep(weaveTexture());
  const knit = keep(knitTexture());
  const quilt = keep(quiltTexture());
  const gingham = keep(ginghamTexture());
  const rug = keep(rugTexture());
  const outside = keep(outsideTexture());
  const stars = keep(starsTexture());
  const contact = keep(contactTexture());

  const fabric = (color: string, map: THREE.Texture, sheen = 0.8, rough = 0.88, bump = 0.6) =>
    new THREE.MeshPhysicalMaterial({
      color,
      map,
      bumpMap: map,
      bumpScale: bump,
      roughness: rough,
      sheen,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#fff1d6'),
      vertexColors: true,
    });

  const mats: Record<string, THREE.Material> = {
    oak: new THREE.MeshStandardMaterial({ map: oak, color: '#f1dcc0', roughness: 0.5, vertexColors: true }),
    floor: new THREE.MeshStandardMaterial({
      map: floor.map,
      bumpMap: floor.bump,
      bumpScale: 1.5,
      roughness: 0.46,
      color: '#efdcc8',
    }),
    wall: new THREE.MeshStandardMaterial({ color: '#efe5d6', map: plaster, bumpMap: plaster, bumpScale: 0.6, roughness: 0.95 }),
    trim: new THREE.MeshStandardMaterial({ color: '#f3eee6', roughness: 0.42, vertexColors: true }),
    mustard: fabric('#c48f1e', weave, 1, 0.82, 0.8),
    cream: fabric('#efe5d2', weave, 0.6, 0.9, 0.5),
    quilt: fabric('#f2e9d8', quilt, 0.5, 0.9, 1.6),
    knit: fabric('#cf9626', knit, 0.6, 0.95, 2.2),
    gingham: fabric('#ffffff', gingham, 0.5, 0.88, 0.4),
    plush: new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 1,
      sheen: 1,
      sheenRoughness: 0.35,
      sheenColor: new THREE.Color('#ffffff'),
      bumpMap: rug,
      bumpScale: 1.5,
    }),
    // plain wool under the tufts: the tuft map on it showed as black speckle between the shells
    rugBase: new THREE.MeshStandardMaterial({ color: '#b9ab90', roughness: 1 }),
    rugShell: new THREE.MeshStandardMaterial({
      color: '#f3ead8',
      alphaMap: rug,
      alphaTest: 0.42,
      // soft tuft edges with MSAA instead of hard sparkling cut-outs at a grazing view
      alphaToCoverage: true,
      roughness: 1,
      vertexColors: true,
    }),
    curtain: new THREE.MeshPhysicalMaterial({
      color: '#f6eddd',
      map: weave,
      roughness: 0.9,
      sheen: 0.6,
      sheenColor: new THREE.Color('#fff4e0'),
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      emissive: new THREE.Color('#ffd9a0'),
      emissiveIntensity: 0.12,
    }),
    book: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
    leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }),
    ceramic: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }),
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, map: weave }),
    black: new THREE.MeshStandardMaterial({ color: '#1e1c1b', roughness: 0.38, metalness: 0.55, vertexColors: true }),
    metal: new THREE.MeshStandardMaterial({ color: '#c8c6c2', roughness: 0.3, metalness: 0.9, vertexColors: true }),
    plastic: new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.35, vertexColors: true }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#fff7ea',
      roughness: 0.05,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      vertexColors: true,
    }),
    glow: glow('#ffd29a', 2.2),
    wax: new THREE.MeshStandardMaterial({ color: '#f3e3c2', emissive: '#ff9b45', emissiveIntensity: 0.55, roughness: 0.6, vertexColors: true }),
    screen: new THREE.MeshBasicMaterial({ color: '#56627e', vertexColors: true }),
    globe: new THREE.MeshStandardMaterial({
      color: '#1b2547',
      emissive: '#ffcf7a',
      emissiveMap: stars,
      emissiveIntensity: 2.2,
      roughness: 0.25,
      vertexColors: true,
    }),
    // soft contact shadows where things rest on each other (decals, see soft.ts contactBlob)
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
    outside: new THREE.MeshBasicMaterial({ map: outside, toneMapped: false, fog: false }),
    printA: new THREE.MeshStandardMaterial({ map: keep(leafPrintTexture(4, '#56704a')), roughness: 0.85 }),
    printB: new THREE.MeshStandardMaterial({ map: keep(leafPrintTexture(19, '#7d8c55')), roughness: 0.85 }),
    painting: new THREE.MeshStandardMaterial({ map: keep(paintingTexture()), roughness: 0.8 }),
  };

  return {
    mats,
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const m of Object.values(mats)) m.dispose();
    },
  };
}
