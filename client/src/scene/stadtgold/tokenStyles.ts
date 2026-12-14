// Fallback pawn (characters/runtime/pawn.ts): a turned pawn in the seat colour with a small emblem
// on top that differs per character id (silhouette + colours). Used for characters that are not
// registered yet; its footprint (TOKEN_R) and height (TOKEN_H) are in ./geometry.ts.

import * as THREE from 'three';
import type { SgToken } from '@tabletop/shared';
import { TOKEN_R } from './geometry';

/** top of the pawn's neck, where the emblem sits */
export const EMBLEM_Y = 0.5;

/** turned pawn profile (x = radius, y = height) */
export const PAWN_PROFILE: THREE.Vector2[] = [
  [0, 0],
  [TOKEN_R, 0],
  [TOKEN_R + 0.004, 0.025],
  [TOKEN_R - 0.012, 0.06],
  [0.14, 0.085],
  [0.105, 0.13],
  [0.085, 0.26],
  [0.095, 0.38],
  [0.125, 0.43],
  [0.1, 0.47],
  [0.06, 0.495],
  [0, 0.5],
].map(([x, y]) => new THREE.Vector2(x, y));

export type PartShape = 'sphere' | 'box' | 'torus' | 'cone' | 'capsule' | 'cyl';

export interface EmblemPart {
  shape: PartShape;
  color: string;
  /** position relative to the emblem base (top of the pawn) */
  pos: [number, number, number];
  scale: [number, number, number];
  rot?: [number, number, number];
  metal?: boolean;
}

const P = (
  shape: PartShape,
  color: string,
  pos: [number, number, number],
  scale: number | [number, number, number],
  rot?: [number, number, number],
  metal?: boolean,
): EmblemPart => ({ shape, color, pos, scale: typeof scale === 'number' ? [scale, scale, scale] : scale, rot, metal });

/** Emblems: all within ~0.26 above the pawn, facing local +z. Unit shapes have radius / half-size 1. */
export const EMBLEMS: Record<SgToken, EmblemPart[]> = {
  traveler: [P('sphere', '#f1c9a5', [0, 0.1, 0], 0.1), P('cyl', '#5b3a29', [0, 0.18, 0], [0.065, 0.045, 0.065]), P('cyl', '#5b3a29', [0, 0.14, 0], [0.13, 0.008, 0.13])],
  bigBear: [P('sphere', '#f4f4f0', [0, 0.11, -0.02], 0.13), P('sphere', '#f4f4f0', [0, 0.13, 0.09], 0.07), P('sphere', '#f4f4f0', [-0.055, 0.195, 0.09], 0.025), P('sphere', '#f4f4f0', [0.055, 0.195, 0.09], 0.025), P('sphere', '#222', [0, 0.12, 0.16], 0.018)],
  polarBear: [P('sphere', '#f4f4f0', [0, 0.11, 0], 0.11), P('sphere', '#f4f4f0', [-0.075, 0.2, 0], 0.035), P('sphere', '#f4f4f0', [0.075, 0.2, 0], 0.035), P('sphere', '#222', [0, 0.1, 0.105], 0.02)],
  robot: [P('box', '#b8c2cc', [0, 0.1, 0], [0.09, 0.08, 0.08], undefined, true), P('cyl', '#7d8790', [0, 0.21, 0], [0.008, 0.04, 0.008], undefined, true), P('sphere', '#e74c3c', [0, 0.255, 0], 0.022), P('box', '#4fd1ff', [0, 0.11, 0.081], [0.06, 0.018, 0.004])],
  snake: [P('torus', '#4caf50', [0, 0.04, 0], [0.085, 0.085, 0.085], [Math.PI / 2, 0, 0]), P('torus', '#43a047', [0, 0.1, 0], [0.06, 0.06, 0.06], [Math.PI / 2, 0, 0]), P('sphere', '#66bb6a', [0, 0.17, 0.02], [0.045, 0.04, 0.06])],
  beerMug: [P('cyl', '#e0a526', [0, 0.1, 0], [0.075, 0.1, 0.075]), P('cyl', '#fffaf0', [0, 0.2, 0], [0.08, 0.025, 0.08]), P('torus', '#c98d18', [0.085, 0.1, 0], [0.04, 0.04, 0.04])],
  redhead: [P('sphere', '#f1c9a5', [0, 0.1, 0], 0.1), P('sphere', '#d2462a', [0, 0.13, -0.02], [0.115, 0.1, 0.11]), P('sphere', '#d2462a', [-0.08, 0.06, -0.03], 0.045), P('sphere', '#d2462a', [0.08, 0.06, -0.03], 0.045)],
  capybara: [P('capsule', '#9c6b3f', [0, 0.08, 0], [0.075, 0.07, 0.075], [Math.PI / 2, 0, 0]), P('sphere', '#7a5230', [-0.04, 0.15, 0.06], 0.02), P('sphere', '#7a5230', [0.04, 0.15, 0.06], 0.02)],
  raccoon: [P('sphere', '#8d8d8d', [0, 0.1, 0], 0.1), P('torus', '#2b2b2b', [0, 0.11, 0], [0.098, 0.098, 0.13], [Math.PI / 2, 0, 0]), P('cone', '#6d6d6d', [-0.06, 0.2, 0], [0.03, 0.05, 0.03]), P('cone', '#6d6d6d', [0.06, 0.2, 0], [0.03, 0.05, 0.03])],
  frog: [P('sphere', '#5cb85c', [0, 0.07, 0], [0.12, 0.07, 0.1]), P('sphere', '#5cb85c', [-0.05, 0.14, 0.03], 0.04), P('sphere', '#5cb85c', [0.05, 0.14, 0.03], 0.04), P('sphere', '#111', [-0.05, 0.15, 0.065], 0.015), P('sphere', '#111', [0.05, 0.15, 0.065], 0.015)],
  fox: [P('cone', '#e8742a', [0, 0.1, 0.02], [0.09, 0.1, 0.09], [Math.PI / 2.4, 0, 0]), P('cone', '#e8742a', [-0.05, 0.19, -0.02], [0.03, 0.06, 0.03]), P('cone', '#e8742a', [0.05, 0.19, -0.02], [0.03, 0.06, 0.03]), P('sphere', '#222', [0, 0.06, 0.12], 0.018)],
  ghost: [P('capsule', '#f7f7ff', [0, 0.12, 0], [0.08, 0.06, 0.08]), P('sphere', '#222', [-0.03, 0.16, 0.072], 0.014), P('sphere', '#222', [0.03, 0.16, 0.072], 0.014)],
  penguin: [P('capsule', '#1f2430', [0, 0.11, 0], [0.075, 0.07, 0.07]), P('sphere', '#f4f4f0', [0, 0.09, 0.03], [0.055, 0.08, 0.05]), P('cone', '#f0a020', [0, 0.17, 0.075], [0.018, 0.04, 0.018], [Math.PI / 2, 0, 0])],
  astronaut: [P('sphere', '#f2f2f2', [0, 0.11, 0], 0.11), P('sphere', '#28324a', [0, 0.115, 0.035], [0.08, 0.065, 0.08], undefined, true), P('box', '#c0392b', [0.08, 0.06, 0], [0.01, 0.025, 0.04])],
  golem: [P('box', '#8a8580', [0, 0.1, 0], [0.1, 0.09, 0.08]), P('box', '#6a6560', [0, 0.21, 0.01], [0.05, 0.04, 0.045]), P('sphere', '#5e8a35', [0, 0.2, -0.02], [0.09, 0.025, 0.06]), P('sphere', '#ffb640', [-0.02, 0.215, 0.055], 0.01), P('sphere', '#ffb640', [0.02, 0.215, 0.055], 0.01)],
  duck: [P('sphere', '#f7d33c', [0, 0.1, 0], 0.095), P('box', '#f08a24', [0, 0.09, 0.1], [0.04, 0.012, 0.04]), P('sphere', '#111', [-0.04, 0.13, 0.08], 0.014), P('sphere', '#111', [0.04, 0.13, 0.08], 0.014)],
};

let shared: Record<PartShape, THREE.BufferGeometry> | null = null;
/** Shared unit geometries for emblem parts (never disposed: tiny and reused by every token). */
export function partGeometries(): Record<PartShape, THREE.BufferGeometry> {
  if (!shared) {
    shared = {
      sphere: new THREE.SphereGeometry(1, 20, 14),
      box: new THREE.BoxGeometry(2, 2, 2),
      torus: new THREE.TorusGeometry(1, 0.32, 10, 24),
      cone: new THREE.ConeGeometry(1, 2, 16),
      capsule: new THREE.CapsuleGeometry(1, 1, 6, 14),
      cyl: new THREE.CylinderGeometry(1, 1, 2, 20),
    };
  }
  return shared;
}

let pawn: THREE.LatheGeometry | null = null;
export function pawnGeometry(): THREE.LatheGeometry {
  if (!pawn) pawn = new THREE.LatheGeometry(PAWN_PROFILE, 32);
  return pawn;
}
