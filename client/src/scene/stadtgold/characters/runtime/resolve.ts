// Resolve a token id to its character: the registered CharacterDef, or the pawn fallback.
// Everything the integration needs for layout and paths (footprint, height, locomotion) goes
// through `profileOf`, so a missing or half-finished character never breaks the board.

import type { SgToken } from '@tabletop/shared';
import { TOKEN_H, TOKEN_R } from '../../geometry';
import { getCharacter } from '../registry';
import type { CharacterDef, CharacterInstance, Locomotion } from '../types';
import { createPawn, pawnDef } from './pawn';

export interface MotionProfile {
  /** footprint radius (clamped to 0.08..0.2) */
  footprint: number;
  /** overall height (clamped to 0.3..1.2) */
  height: number;
  locomotion: Locomotion;
}

export const PAWN_PROFILE: MotionProfile = { footprint: TOKEN_R, height: TOKEN_H, locomotion: 'hop' };

const LOCOMOTIONS: readonly Locomotion[] = ['walk', 'heavyWalk', 'mechWalk', 'hop', 'waddle', 'slither', 'roll', 'float', 'drive'];

/** registered definition, or a pawn wrapper */
export function characterDef(token: SgToken): CharacterDef {
  return getCharacter(token) ?? pawnDef(token);
}

/** true when the token has a real (registered) character */
export function hasCharacter(token: SgToken | null): boolean {
  return !!token && !!getCharacter(token);
}

export function profileOf(token: SgToken | null): MotionProfile {
  const def = token ? getCharacter(token) : undefined;
  if (!def) return PAWN_PROFILE;
  const fp = Number.isFinite(def.footprint) ? def.footprint : TOKEN_R;
  const h = Number.isFinite(def.height) ? def.height : TOKEN_H;
  return {
    footprint: Math.min(0.2, Math.max(0.08, fp)),
    height: Math.min(1.2, Math.max(0.3, h)),
    locomotion: LOCOMOTIONS.includes(def.locomotion) ? def.locomotion : 'walk',
  };
}

/** Build the figure for a seat; falls back to the pawn if the character is missing or its builder throws. */
export function createCharacter(token: SgToken | null, color: string): CharacterInstance {
  const def = token ? getCharacter(token) : undefined;
  if (def) {
    try {
      return def.create({ color });
    } catch (err) {
      console.error(`[stadtgold] character "${token}" failed to build, using the pawn`, err);
    }
  }
  return createPawn(token, color);
}
