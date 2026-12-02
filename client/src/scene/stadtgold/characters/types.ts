// Stadtgold playable characters — modular contract.
//
// A character is a premium miniature figure. The INTEGRATION (SgTokens / animator) owns where the
// figure is and which way it faces (board position, yaw, hop height along a path). The CHARACTER owns
// how its body moves: walk cycle, waddle, slither, wheels, floating bob, blinking, breathing,
// reactions. Characters are purely cosmetic.
//
// Units: scene units (1 = 3.2 cm). Board space is 1.3 wide; up to 8 figures share one space, so
// keep `footprint` (radius of the figure's ground shadow / collision circle) ≤ 0.2 and `height`
// roughly 0.8–1.0. Origin = centre of the footprint on the ground, figure faces +z, y up.

import type * as THREE from 'three';
import type { SgToken } from '@tabletop/shared';

export type Locomotion = 'walk' | 'heavyWalk' | 'mechWalk' | 'hop' | 'waddle' | 'slither' | 'roll' | 'float' | 'drive';

export type ReactionKind =
  | 'celebrate' // passed GO / received money
  | 'disappointed' // paid rent / tax
  | 'excited' // bought a property / won an auction
  | 'jailIn'
  | 'jailOut'
  | 'bankrupt'
  | 'victory';

/** Per-frame animation input, written by the integration. */
export interface CharacterAnimState {
  /** seconds since the scene started (for idles, blinking, breathing) */
  time: number;
  /** true while travelling between spaces */
  moving: boolean;
  /** 0..1 progress through the current step/hop (one board space = one step) */
  stepPhase: number;
  /** 0..1 current hop height as a fraction of this hop's apex (0 on the ground) */
  airborne: number;
  /** travel speed, 0..1 (1 = normal animation speed) */
  speed: number;
  /** signed turn rate in rad/s (corners) — for leaning, tail swing, motorcycle lean */
  turnRate: number;
  /** current reaction or null; t = 0..1 progress, reactions last `REACTION_SECONDS[kind]` */
  reaction: { kind: ReactionKind; t: number } | null;
  /** true for the player whose turn it is (subtle extra liveliness) */
  active: boolean;
  /** 0..1 — 1 = fully visible; < 1 = ghosted (fallback when clearance is impossible) */
  opacity: number;
  /** reduced motion requested: keep idles minimal, no big squash/stretch */
  reducedMotion: boolean;
}

export const REACTION_SECONDS: Record<ReactionKind, number> = {
  celebrate: 1.2,
  disappointed: 1.2,
  excited: 1.1,
  jailIn: 1.0,
  jailOut: 0.9,
  bankrupt: 1.6,
  victory: 2.4,
};

export interface CharacterInstance {
  /** root object: origin at footprint centre on the ground, facing +z; the integration positions it */
  object: THREE.Object3D;
  /** advance the body animation; never move `object` itself (only its children) */
  update(dt: number, s: CharacterAnimState): void;
  dispose(): void;
}

export interface CharacterDef {
  id: SgToken;
  name: { de: string; en: string };
  /** one short personality line for the selection screen */
  tagline: { de: string; en: string };
  /** footprint radius (≤ 0.2) and overall height, used for arranging and hop clearance */
  footprint: number;
  height: number;
  locomotion: Locomotion;
  /** sound family hint for stage 4 audio (e.g. 'tap' | 'heavy' | 'mech' | 'glass' | 'air' | 'engine' | 'slither' | 'squeak' | 'hop') */
  voice: string;
  /** `color` = the player's seat colour (use it for an accent: scarf, stripe, light, base ring) */
  create(opts: { color: string }): CharacterInstance;
}
