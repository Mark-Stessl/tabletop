// What tells a player's four rabbits apart: the runner's headband, heavy's belly and carrot, the digger's
// helmet and shovel, the rascal's eye patch. All shapes are made here, in metres round the rabbit's own
// parts (body on the ground, head round its joint). Heavy's carrot and the digger's lamp are gone once
// their one-time skill is used.

import * as THREE from 'three';
import { hoppel } from '@tabletop/shared';

const mm = 0.001;
type V3 = [number, number, number];

/** a little light of its own: the rabbits themselves are painted, not lit */
const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.28, roughness: 0.6, ...o });
const M = {
  band: mat('#ffc52e'),
  bolt: mat('#e2402f'),
  carrot: mat('#f58a2c'),
  leaf: mat('#58a03c'),
  helmet: mat('#f4b92c', { roughness: 0.35 }),
  steel: mat('#9aa3aa', { roughness: 0.4 }),
  wood: mat('#9a6433'),
  dark: mat('#2b2430'),
  plaster: mat('#e9b98c'),
  lamp: new THREE.MeshBasicMaterial({ color: '#fff8c8', toneMapped: false }),
  off: mat('#5b5648'),
};
const bolt = new THREE.Shape([[1, 5], [-2.6, -0.6], [-0.3, -0.6], [-1.2, -5], [2.6, 0.9], [0.3, 0.9]].map(([x, y]) => new THREE.Vector2(x! * mm, y! * mm)));
const G = {
  band: new THREE.TorusGeometry(12.1 * mm, 1.2 * mm, 8, 32),
  end: new THREE.BoxGeometry(3 * mm, 1 * mm, 15 * mm),
  bolt: new THREE.ExtrudeGeometry(bolt, { depth: 1 * mm, bevelEnabled: false }),
  root: new THREE.ConeGeometry(4 * mm, 17 * mm, 14),
  top: new THREE.SphereGeometry(4 * mm, 14, 8),
  leaf: new THREE.CapsuleGeometry(1.1 * mm, 6 * mm, 3, 6),
  dome: new THREE.SphereGeometry(14.6 * mm, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  brim: new THREE.CylinderGeometry(17 * mm, 17 * mm, 1.3 * mm, 28),
  socket: new THREE.CylinderGeometry(3.6 * mm, 3.6 * mm, 4 * mm, 16),
  lamp: new THREE.SphereGeometry(3 * mm, 12, 8),
  stick: new THREE.CylinderGeometry(1.1 * mm, 1.1 * mm, 38 * mm, 8),
  blade: new THREE.BoxGeometry(10 * mm, 12 * mm, 1.6 * mm),
  tip: new THREE.CylinderGeometry(5 * mm, 5 * mm, 1.6 * mm, 16, 1, false, -Math.PI / 2, Math.PI),
  patch: new THREE.SphereGeometry(3.7 * mm, 16, 10),
  strap: new THREE.TorusGeometry(13 * mm, 0.6 * mm, 6, 32),
  sling: new THREE.TorusGeometry(13.4 * mm, 0.9 * mm, 6, 36),
  plaster: new THREE.BoxGeometry(6 * mm, 1.8 * mm, 0.8 * mm),
};

interface Part {
  g: THREE.BufferGeometry;
  m: THREE.Material;
  /** in millimetres */
  at?: V3;
  turn?: V3;
  size?: number | V3;
}

/** how the rabbit itself is built: heavy is big and round */
export const BUILD = Array.from({ length: hoppel.RABBITS }, (_, k) =>
  k === hoppel.HEAVY
    ? { all: 1.06, body: [1.72, 1.12, 1.7] as V3, bib: [1.7, 1.1, 1.72] as V3, scarf: [1.3, 1, 1.3] as V3, head: 1.12, lift: 2.5 * mm }
    : { all: 1, body: [1, 1, 1] as V3, bib: [1, 1, 1] as V3, scarf: [1, 1, 1] as V3, head: 1, lift: 0 },
);
/** how the ears sit: [left, right] as [up, back, out] */
export const EARS: [V3, V3][] = [
  [[0, -0.45, 0], [0, -0.45, 0]],
  [[0, 0, 0], [0, 0, 0]],
  [[5 * mm, 0, 0.3], [5 * mm, 0, -0.3]],
  [[0, 0, 0.75], [0, 0, -0.1]],
];

/** worn on the head, round the head's joint */
function headParts(skill: number, used: boolean, eyes: V3): Part[] {
  if (skill === hoppel.RUNNER)
    return [
      { g: G.band, m: M.band, at: [0, 16, -0.8], turn: [Math.PI / 2 - 0.14, 0, 0], size: [1, 1, 1.4] },
      { g: G.end, m: M.band, at: [-4, 15.5, -18], turn: [-0.25, 0.3, 0] },
      { g: G.end, m: M.band, at: [4, 18.5, -18], turn: [0.25, -0.3, 0] },
      { g: G.bolt, m: M.bolt, at: [0, 17.2, 12], turn: [-0.3, 0, 0], size: 0.72 },
    ];
  if (skill === hoppel.DIGGER)
    return [
      { g: G.dome, m: M.helmet, at: [0, 15, -1.5], turn: [-0.2, 0, 0], size: [1, 0.72, 1] },
      { g: G.brim, m: M.helmet, at: [0, 15.2, 0], turn: [-0.2, 0, 0] },
      { g: G.socket, m: M.steel, at: [0, 21, 11.6], turn: [Math.PI / 2 - 0.3, 0, 0] },
      { g: G.lamp, m: used ? M.off : M.lamp, at: [0, 21.6, 13.4], size: [1, 1, 0.5] },
    ];
  if (skill === hoppel.RASCAL)
    return [
      { g: G.patch, m: M.dark, at: [eyes[0] / mm + 6, eyes[1] / mm + 2, eyes[2] / mm + 1.4], turn: [0, 0.45, 0], size: [1, 1, 0.42] },
      { g: G.strap, m: M.dark, at: [0, 12, -0.7], turn: [Math.PI / 2 - 0.05, 0.2, 0], size: [1.02, 1, 1] },
      { g: G.plaster, m: M.plaster, at: [-7, 16.5, 11.6], turn: [-0.5, -0.5, 0.6] },
      { g: G.plaster, m: M.plaster, at: [-7, 16.5, 11.6], turn: [-0.5, -0.5, -0.6] },
    ];
  return [];
}

/** carried on the body: where, how turned, and its parts */
function bodyParts(skill: number, used: boolean): { at: V3; turn: V3; parts: Part[] } | null {
  if (skill === hoppel.HEAVY && !used)
    return {
      at: [5, 15, 24],
      turn: [0.15, 0, 0.95],
      parts: [
        { g: G.root, m: M.carrot, turn: [Math.PI, 0, 0] },
        { g: G.top, m: M.carrot, at: [0, 8.4, 0], size: [1, 0.5, 1] },
        ...[-0.4, 0, 0.4].map((a): Part => ({ g: G.leaf, m: M.leaf, at: [a * -6, 13, 0], turn: [0, 0, a] })),
      ],
    };
  if (skill === hoppel.DIGGER)
    return {
      // across the back, the blade over the shoulder, on a strap round the chest
      at: [0, 19, -13.7],
      turn: [0, 0, 0.85],
      parts: [
        { g: G.sling, m: M.wood, at: [0, -1, 14.3], turn: [0, Math.PI / 2, 0], size: [1.04, 1.02, 1] },
        { g: G.stick, m: M.wood },
        { g: G.blade, m: M.steel, at: [0, 24, 0] },
        { g: G.tip, m: M.steel, at: [0, 30, 0], turn: [Math.PI / 2, Math.PI, 0] },
      ],
    };
  return null;
}

const metres = (v: V3) => v.map((x) => x * mm) as V3;
const Parts = ({ list }: { list: Part[] }) =>
  list.map((p, i) => <mesh key={i} geometry={p.g} material={p.m} position={p.at && metres(p.at)} rotation={p.turn} scale={p.size} castShadow />);

export const HeadGear = ({ skill, used, eyes }: { skill: number; used: boolean; eyes: V3 }) => <Parts list={headParts(skill, used, eyes)} />;

export function BodyGear({ skill, used }: { skill: number; used: boolean }) {
  const b = bodyParts(skill, used);
  return (
    b && (
      <group position={metres(b.at)} rotation={b.turn}>
        <Parts list={b.parts} />
      </group>
    )
  );
}

/** the same without React, for the podium */
export function gearOf(skill: number, eyes: V3): { head: THREE.Group; body: THREE.Group } {
  const fill = (to: THREE.Group, list: Part[]) => {
    for (const p of list) {
      const m = new THREE.Mesh(p.g, p.m);
      if (p.at) m.position.set(...metres(p.at));
      if (p.turn) m.rotation.set(...p.turn);
      if (typeof p.size === 'number') m.scale.setScalar(p.size);
      else if (p.size) m.scale.set(...p.size);
      to.add(m);
    }
    return to;
  };
  const body = new THREE.Group();
  const b = bodyParts(skill, false);
  if (b) {
    body.position.set(...metres(b.at));
    body.rotation.set(...b.turn);
    fill(body, b.parts);
  }
  return { head: fill(new THREE.Group(), headParts(skill, false, eyes)), body };
}
