// React glue: mount one CharacterInstance under a group, rebuild it when the token or colour
// changes, dispose it on unmount. Works with StrictMode (create + dispose live in one effect).

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type * as THREE from 'three';
import type { SgToken } from '@tabletop/shared';
import type { CharacterAnimState, CharacterInstance } from '../types';
import { createPawn } from './pawn';
import { createCharacter } from './resolve';

export function useCharacterInstance(
  holder: RefObject<THREE.Group | null>,
  token: SgToken | null,
  color: string,
): { inst: RefObject<CharacterInstance | null>; markBroken: () => void } {
  const inst = useRef<CharacterInstance | null>(null);
  // a figure whose update throws is swapped for the pawn (per token, until the token changes)
  const [broken, setBroken] = useState<SgToken | null>(null);
  const fallback = !!token && broken === token;
  useEffect(() => {
    const g = holder.current;
    if (!g) return;
    const i = fallback ? createPawn(token, color) : createCharacter(token, color);
    g.add(i.object);
    inst.current = i;
    return () => {
      g.remove(i.object);
      if (inst.current === i) inst.current = null;
      i.dispose();
    };
  }, [holder, token, color, fallback]);
  const markBroken = useCallback(() => {
    inst.current = null;
    setBroken(token);
  }, [token]);
  return { inst, markBroken };
}

export function newAnimState(): CharacterAnimState {
  return {
    time: 0,
    moving: false,
    stepPhase: 0,
    airborne: 0,
    speed: 0,
    turnRate: 0,
    reaction: null,
    active: false,
    opacity: 1,
    reducedMotion: false,
  };
}

const reducedQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
/** read every frame (cheap): follows the OS setting live */
export const prefersReducedMotion = () => reducedQuery?.matches ?? false;

/** Call a character's update without letting a buggy figure take the whole scene down. */
export function safeUpdate(i: CharacterInstance, dt: number, s: CharacterAnimState, onFail: () => void) {
  try {
    i.update(dt, s);
  } catch (err) {
    console.error('[stadtgold] character update failed', err);
    onFail();
  }
}
