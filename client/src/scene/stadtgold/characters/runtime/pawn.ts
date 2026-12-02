// Fallback figure: the stage-1 turned pawn in the seat colour with the character's emblem on top,
// wrapped as a CharacterInstance so the integration treats it like any real character. Used for
// characters that are not registered (yet) or whose builder throws.

import * as THREE from 'three';
import type { SgToken } from '@tabletop/shared';
import { TOKEN_H, TOKEN_R } from '../../geometry';
import { EMBLEMS, EMBLEM_Y, partGeometries, pawnGeometry } from '../../tokenStyles';
import type { CharacterAnimState, CharacterDef, CharacterInstance } from '../types';
import { TOKEN_LABEL } from './labels';

export function createPawn(token: SgToken | null, color: string): CharacterInstance {
  const object = new THREE.Group();
  object.name = `pawn:${token ?? 'none'}`;
  const body = new THREE.Group();
  object.add(body);
  const mats: THREE.Material[] = [];
  const bodyMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.02, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  mats.push(bodyMat);
  const pawn = new THREE.Mesh(pawnGeometry(), bodyMat);
  pawn.castShadow = true;
  pawn.receiveShadow = true;
  body.add(pawn);

  const head = new THREE.Group();
  head.position.y = EMBLEM_Y;
  body.add(head);
  const geos = partGeometries();
  for (const p of token ? EMBLEMS[token] : []) {
    const m = new THREE.MeshStandardMaterial({ color: p.color, roughness: p.metal ? 0.3 : 0.45, metalness: p.metal ? 0.6 : 0.02 });
    mats.push(m);
    const mesh = new THREE.Mesh(geos[p.shape], m);
    mesh.position.set(...p.pos);
    mesh.scale.set(...p.scale);
    if (p.rot) mesh.rotation.set(...p.rot);
    mesh.castShadow = true;
    head.add(mesh);
  }
  if (!token) {
    const knob = new THREE.Mesh(geos.sphere, bodyMat);
    knob.position.y = 0.08;
    knob.scale.setScalar(0.08);
    knob.castShadow = true;
    head.add(knob);
  }

  let wasAir = 0;
  let landT = 1;
  let lastOpacity = 1;

  return {
    object,
    update(dt: number, s: CharacterAnimState) {
      // landing squash after a hop
      if (wasAir > 0.05 && s.airborne <= 0.02) landT = 0;
      wasAir = s.airborne;
      landT = Math.min(1, landT + dt / 0.16);
      let squash = landT < 1 ? Math.sin(Math.PI * landT) * 0.13 : 0;
      let lean = s.airborne * 0.18 * (s.moving ? 1 : 0);
      let jump = 0;
      let spin = 0;
      let sink = 0;
      const r = s.reaction;
      if (r && !s.reducedMotion) {
        const t = r.t;
        const bell = Math.sin(Math.PI * t);
        switch (r.kind) {
          case 'celebrate':
          case 'excited':
            jump = Math.abs(Math.sin(t * Math.PI * (r.kind === 'excited' ? 3 : 2))) * 0.12 * (1 - t);
            spin = r.kind === 'celebrate' ? easeInOut(t) * Math.PI * 2 : 0;
            break;
          case 'victory':
            jump = Math.abs(Math.sin(t * Math.PI * 4)) * 0.16 * (1 - t * 0.5);
            spin = easeInOut(t) * Math.PI * 4;
            break;
          case 'disappointed':
            lean = -0.22 * bell;
            squash = 0.1 * bell;
            break;
          case 'jailIn':
          case 'jailOut':
            spin = Math.sin(t * Math.PI * 6) * 0.25 * (1 - t);
            break;
          case 'bankrupt':
            lean = 0.5 * easeInOut(Math.min(1, t * 1.5));
            sink = 0.12 * t;
            break;
        }
      }
      const breathe = s.reducedMotion ? 0 : Math.sin(s.time * 2.1) * 0.012 * (s.active ? 1.6 : 1);
      body.scale.set(1 + squash * 0.5, 1 - squash + breathe, 1 + squash * 0.5);
      body.rotation.set(lean, spin, 0);
      body.position.y = jump - sink;
      if (s.opacity !== lastOpacity) {
        lastOpacity = s.opacity;
        for (const m of mats) {
          m.transparent = s.opacity < 0.999;
          m.opacity = s.opacity;
          m.depthWrite = s.opacity > 0.6;
        }
      }
    },
    dispose() {
      for (const m of mats) m.dispose();
    },
  };
}

function easeInOut(u: number) {
  return u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
}

/** CharacterDef wrapper around the pawn (footprint / height of the stage-1 token). */
export function pawnDef(token: SgToken): CharacterDef {
  return {
    id: token,
    name: { de: TOKEN_LABEL[token].de, en: TOKEN_LABEL[token].en },
    tagline: { de: 'Bald in voller Pracht – vorerst als Spielfigur.', en: 'Full figure coming soon – a classic pawn for now.' },
    footprint: TOKEN_R,
    height: TOKEN_H,
    locomotion: 'hop',
    voice: 'tap',
    create: ({ color }) => createPawn(token, color),
  };
}
