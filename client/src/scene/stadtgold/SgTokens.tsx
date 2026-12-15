// Player figures: one animated character per seat (characters/registry.ts, the stage-1 pawn as
// fallback). Where a figure stands, which way it faces and how it travels come from the animator
// (./animator.ts); the character animates its own body from the CharacterAnimState filled here.

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { SgToken } from '@tabletop/shared';
import type { SgAnimator } from './animator';
import { TOKEN_R } from './geometry';
import { profileOf } from './characters/runtime/resolve';
import { play } from '../../audio/sound';
import { newAnimState, prefersReducedMotion, safeUpdate, useCharacterInstance } from './characters/runtime/useCharacter';

export interface TokenInfo {
  id: string;
  color: string;
  token: SgToken | null;
}

export interface SgTokensProps {
  animator: SgAnimator;
  players: TokenInfo[];
  /** id of the player whose turn it is (soft ring under the figure, a little extra liveliness) */
  current?: string | null;
}

export function SgTokens({ animator, players, current = null }: SgTokensProps) {
  // footprints / heights / locomotion of the chosen characters drive layout and paths
  const key = players.map((p) => `${p.id}:${p.token ?? ''}`).join(',');
  useLayoutEffect(() => {
    animator.setProfiles(new Map(players.map((p) => [p.id, profileOf(p.token)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animator, key]);

  return (
    <>
      {players.map((p) => (
        <Figure key={p.id} animator={animator} info={p} active={p.id === current} />
      ))}
    </>
  );
}

/** no two footfalls closer than this, however fast a figure is sent across the board */
const STEP_MIN_MS = 180;
const ringGeo = new THREE.RingGeometry(TOKEN_R * 1.15, TOKEN_R * 1.55, 40);

function Figure({ animator, info, active }: { animator: SgAnimator; info: TokenInfo; active: boolean }) {
  const root = useRef<THREE.Group>(null);
  const holder = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  const { inst, markBroken } = useCharacterInstance(holder, info.token, info.color);
  const anim = useMemo(newAnimState, []);
  const glow = useRef(0);
  const lastStep = useRef(-1);
  const stepAt = useRef(0);
  const stepped = useRef(false);

  useFrame((st, rawDt) => {
    const m = animator.motions.get(info.id);
    const g = root.current;
    if (!g) return;
    if (!m) {
      g.visible = false;
      return;
    }
    const dt = Math.min(0.1, rawDt);
    const s = m.scale * m.layoutScale;
    g.visible = m.scale > 0.002;
    g.position.copy(m.pos);
    g.rotation.y = m.yaw;
    g.scale.setScalar(Math.max(1e-3, s));

    anim.time = st.clock.elapsedTime;
    anim.moving = m.moving;
    anim.stepPhase = m.stepPhase;
    anim.airborne = m.airborne;
    anim.speed = m.speedNorm;
    anim.turnRate = m.turnRate;
    anim.reaction = m.reaction;
    anim.active = active;
    anim.opacity = m.opacity;
    anim.reducedMotion = prefersReducedMotion();
    // footsteps come from the figure's own gait: hoppers once per landing, walkers each time a foot
    // is set down (twice per stride); a ghost and a snake have no feet
    const gait = m.profile.locomotion;
    if (gait !== 'float' && gait !== 'slither') {
      const hops = gait === 'hop';
      const now = performance.now();
      const note = hops ? 2 : gait === 'heavyWalk' ? 1 : 0;
      const beat = hops ? 1 : 2;
      const step = () => {
        play('sgStep', { note });
        stepAt.current = now;
        stepped.current = true;
      };
      if (m.moving) {
        if (lastStep.current >= 0 && Math.floor(m.stepPhase * beat) !== Math.floor(lastStep.current * beat) && now - stepAt.current >= STEP_MIN_MS) step();
        lastStep.current = m.stepPhase;
      } else if (lastStep.current >= 0) {
        // coming to rest: a hopper lands; a walker only if its short move made no sound yet
        if ((hops || !stepped.current) && now - stepAt.current >= STEP_MIN_MS) step();
        lastStep.current = -1;
        stepped.current = false;
      }
    }
    const i = inst.current;
    if (i && g.visible) safeUpdate(i, dt, anim, markBroken);

    // turn ring: fades in when resting, hides while travelling
    const want = active && !m.moving ? 1 : 0;
    glow.current += (want - glow.current) * (1 - Math.exp(-dt * 6));
    if (ring.current && ringMat.current) {
      ring.current.visible = glow.current > 0.01;
      ring.current.scale.setScalar(m.profile.footprint / TOKEN_R);
      ringMat.current.opacity = glow.current * m.opacity * (0.45 + 0.2 * Math.sin(st.clock.elapsedTime * 3));
    }
  });

  return (
    <group ref={root} visible={false}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} geometry={ringGeo} visible={false} renderOrder={2}>
        <meshBasicMaterial ref={ringMat} color="#ffe08a" transparent opacity={0} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <group ref={holder} />
    </group>
  );
}
