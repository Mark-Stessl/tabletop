// Bauland characters: the 14 Stadtgold figures (reused read-only through their resolver) plus two
// new ones, the badger and the motorcycle, built with the same set2 kit and contract.

import * as THREE from 'three';
import type { BlToken, SgToken } from '@tabletop/shared';
import type { CharacterAnimState, CharacterInstance } from '../stadtgold/characters/types';
import { createCharacter } from '../stadtgold/characters/runtime/resolve';
import { getCharacter } from '../stadtgold/characters/registry';
import { Materials, Motion, TAU, blob, capsule, finish, mesh, node, skeleton, sphere, torus } from '../stadtgold/characters/set2/lib';

export interface BlCharacterDef {
  id: 'badger' | 'motorcycle';
  name: string;
  tagline: string;
  create(opts: { color: string }): CharacterInstance;
}

const badger: BlCharacterDef = {
  id: 'badger',
  name: 'Dachs',
  tagline: 'Gräbt sich durch jede Baugrube.',
  create({ color }) {
    const M = new Materials();
    const grey = M.fur('#7d7a76');
    const dark = M.fur('#2a2826');
    const white = M.fur('#f1eee8');
    const eye = M.gloss('#0f0d0c', 0.1);
    const helmet = M.vinyl(color, 0.35, 0.6);
    const body = blob(0.15, 0.12, 0.22, 2.4);
    const ball = sphere(1, 20, 14);
    const limb = capsule(1, 1, 5, 10);
    const { object, rig } = skeleton();
    mesh(rig, body, grey, 0, 0.2, 0);
    const head = node(rig, 0, 0.27, 0.2);
    mesh(head, ball, white, 0, 0, 0.04, 0.1, 0.085, 0.13);
    for (const sx of [-1, 1]) {
      mesh(head, ball, dark, sx * 0.05, 0.015, 0.05, 0.035, 0.05, 0.12); // the two dark stripes
      mesh(head, ball, eye, sx * 0.045, 0.03, 0.12, 0.014);
      mesh(head, ball, dark, sx * 0.07, 0.07, -0.02, 0.028, 0.02, 0.02);
    }
    mesh(head, ball, eye, 0, -0.005, 0.17, 0.022, 0.018, 0.018);
    // a little hard hat in the player's colour: a builder badger
    mesh(head, blob(0.085, 0.05, 0.09, 2), helmet, 0, 0.08, 0.02);
    mesh(head, torus(0.085, 0.012, 8, 24), helmet, 0, 0.065, 0.02).rotation.x = Math.PI / 2;
    const legs: THREE.Group[] = [];
    for (const [x, z] of [[-0.09, 0.12], [0.09, 0.12], [-0.09, -0.12], [0.09, -0.12]] as const) {
      const l = node(rig, x, 0.1, z);
      mesh(l, limb, dark, 0, -0.05, 0, 0.035, 0.05, 0.035);
      legs.push(l);
    }
    const mo = new Motion();
    return finish(object, M, () => undefined, (dt: number, s: CharacterAnimState) => {
      mo.update(dt, s);
      const c = s.stepPhase * TAU * 2;
      legs.forEach((l, k) => (l.rotation.x = Math.sin(c + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.6 * mo.move));
      rig.position.y = Math.abs(Math.sin(c)) * 0.02 * mo.move + s.airborne * 0.02;
      head.rotation.y = Math.sin(s.time * 0.7) * 0.25 * (1 - mo.move);
      head.rotation.x = s.reaction?.kind === 'disappointed' ? 0.4 : s.reaction?.kind === 'celebrate' ? -0.4 : 0;
    });
  },
};

const motorcycle: BlCharacterDef = {
  id: 'motorcycle',
  name: 'Motorrad',
  tagline: 'Nimmt jede Kurve auf der Ringstraße.',
  create({ color }) {
    const M = new Materials();
    const paint = M.vinyl(color, 0.25, 1);
    const black = M.vinyl('#141414', 0.6, 0.2);
    const chrome = M.metal('#d8d8d8', 0.15);
    const lamp = M.phys({ color: '#fff6c8', emissive: new THREE.Color('#fff2b0'), emissiveIntensity: 1.2 });
    const { object, rig } = skeleton();
    const wheelGeo = torus(0.11, 0.04, 10, 28);
    const rimGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16);
    const wheels: THREE.Group[] = [];
    for (const z of [0.24, -0.24]) {
      const w = node(rig, 0, 0.15, z);
      mesh(w, wheelGeo, black).rotation.y = Math.PI / 2;
      mesh(w, rimGeo, chrome).rotation.z = Math.PI / 2;
      wheels.push(w);
    }
    mesh(rig, blob(0.08, 0.08, 0.18, 2.2), paint, 0, 0.3, 0.02); // tank + body
    mesh(rig, blob(0.07, 0.04, 0.12, 2), black, 0, 0.36, -0.12); // seat
    mesh(rig, capsule(0.03, 0.2, 4, 8), chrome, 0, 0.25, 0.2).rotation.x = -0.5; // fork
    const bar = mesh(rig, capsule(0.015, 0.22, 4, 8), chrome, 0, 0.4, 0.17);
    bar.rotation.z = Math.PI / 2;
    mesh(rig, sphere(0.035, 12, 10), lamp, 0, 0.35, 0.25);
    mesh(rig, capsule(0.025, 0.2, 4, 8), chrome, 0.07, 0.17, -0.12).rotation.x = Math.PI / 2 - 0.2; // exhaust
    const mo = new Motion();
    return finish(object, M, () => undefined, (dt: number, s: CharacterAnimState) => {
      mo.update(dt, s);
      for (const w of wheels) w.rotation.x += dt * mo.move * 18;
      rig.rotation.z = -mo.turn * 0.08;
      rig.position.y = Math.sin(s.time * 30) * 0.003 + s.airborne * 0.02;
      rig.rotation.x = s.reaction?.kind === 'celebrate' || s.reaction?.kind === 'victory' ? -0.35 : 0; // wheelie
    });
  },
};

export const BL_NEW_CHARACTERS: Record<string, BlCharacterDef> = { badger, motorcycle };

export function blCharacterName(token: BlToken | null): string {
  if (!token) return '—';
  return BL_NEW_CHARACTERS[token]?.name ?? getCharacter(token as SgToken)?.name.de ?? token;
}

export function createBlCharacter(token: BlToken | null, color: string): CharacterInstance {
  const def = token ? BL_NEW_CHARACTERS[token] : undefined;
  if (def) {
    try {
      return def.create({ color });
    } catch (err) {
      console.error(`[bauland] character "${token}" failed to build`, err);
    }
  }
  return createCharacter(def ? null : (token as SgToken | null), color);
}
