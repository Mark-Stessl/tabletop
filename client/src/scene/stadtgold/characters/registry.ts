// Registry of all playable characters. Add new characters (or skins) by appending a CharacterDef
// to one of the sets; ids must be unique and match SG_TOKENS.
import type { SgToken } from '@tabletop/shared';
import { SET1 } from './set1';
import { SET2 } from './set2';
import type { CharacterDef } from './types';

const ALL: CharacterDef[] = [...SET1, ...SET2];

/** Character definition for a token id, or undefined if not built yet (integration falls back to a pawn). */
export function getCharacter(id: SgToken): CharacterDef | undefined {
  return ALL.find((c) => c.id === id);
}

export function allCharacters(): readonly CharacterDef[] {
  return ALL;
}
