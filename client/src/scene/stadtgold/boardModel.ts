// The board's model (models/board.glb, built by assets/board.py in Blender, Draco-compressed): the big
// city round the plaza, the four corners, every lot's front garden and, per street, station and
// utility, a building site and the finished building as separate meshes; plus the green house and
// the red hotel players build. Meshes are named <part>_<kind>; the kind picks the material:
//   bld   facades: vertex colour, windows drawn from the world position (some lit)
//   plain painted / stone surfaces   metal  shiny metal   glow  lamps and gold trim   glass  glass, water
// The model's coordinates are the board's (Blender TOP = BOARD_TOP), lifted onto the print.

import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import boardUrl from './models/board.glb?url';
import { PRINT_Y, BOARD_TOP, MODEL_S } from './geometry';

export type BoardNodes = Record<string, THREE.Mesh>;

// the decoder ships with the site (public/draco)
useGLTF.setDecoderPath(import.meta.env.BASE_URL + 'draco/');
export const useBoardNodes = () => (useGLTF(boardUrl, true) as unknown as { nodes: BoardNodes }).nodes;
useGLTF.preload(boardUrl, true);

/** the model stands this much higher than built (Blender's board top is the wood, the print is a hair above) */
export const BOARD_LIFT = PRINT_Y - BOARD_TOP;

export const KINDS = ['bld', 'plain', 'metal', 'glow', 'glass'] as const;
export type Kind = (typeof KINDS)[number];

/** facades: window bays and floors from the world position (FLOOR / BAY as in the Blender preview) */
function facade(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.62, metalness: 0.05 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nfloat hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          // the model has no normals (flat shaded): the face normal from the world position
          vec3 n = normalize(cross(dFdx(vWp), dFdy(vWp)));
          if (abs(n.y) < 0.5 && vWp.y > ${(PRINT_Y + 0.06 * MODEL_S).toFixed(3)}) {
            float u = abs(n.x) > abs(n.z) ? vWp.z : vWp.x;
            float v = vWp.y - ${PRINT_Y.toFixed(3)};
            vec2 cell = vec2(u / ${(0.085 * MODEL_S).toFixed(4)}, v / ${(0.11 * MODEL_S).toFixed(4)});
            vec2 f = fract(cell);
            float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.28, f.y) * step(f.y, 0.82);
            vec2 id = floor(cell) + floor(vWp.xz * ${(3 / MODEL_S).toFixed(3)});
            float lit = step(0.72, hh(id));
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.06, 0.08, 0.11), vec3(0.95, 0.78, 0.45), lit), win * 0.88);
            totalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * lit * win * 0.55;
          }
        }`,
      );
  };
  return m;
}

let mats: Record<Kind | 'text', THREE.Material> | null = null;
/** a copy of a kind's material (own clipping / fading); keeps the facade shader */
export function cloneMaterial(m: THREE.Material): THREE.Material {
  const c = m.clone();
  c.onBeforeCompile = m.onBeforeCompile;
  return c;
}

/** one shared material per kind */
export function boardMaterials(): Record<Kind | 'text', THREE.Material> {
  if (!mats)
    mats = {
      bld: facade(),
      plain: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82 }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.32, metalness: 0.65 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      glass: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.06, metalness: 0.35, envMapIntensity: 1.6 }),
      text: new THREE.MeshBasicMaterial({ color: '#ffe7b0', toneMapped: false }),
    };
  return mats;
}

/** the meshes of a part (`sg`, `lot_3_own`, `house`, ...) with their kind */
export function partMeshes(nodes: BoardNodes, part: string): { kind: Kind | 'text'; geo: THREE.BufferGeometry }[] {
  const out: { kind: Kind | 'text'; geo: THREE.BufferGeometry }[] = [];
  for (const k of [...KINDS, 'text'] as const) {
    const n = nodes[`${part}_${k}`];
    if (n?.geometry) out.push({ kind: k, geo: n.geometry });
  }
  return out;
}
