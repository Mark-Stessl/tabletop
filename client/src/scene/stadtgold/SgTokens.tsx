// Stage-1 player tokens: turned pawns in the seat colour with a character emblem on top. Their
// position, heading, hop lean and landing squash all come from the animator (./animator.ts).

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { SgToken } from '@tabletop/shared';
import type { SgAnimator } from './animator';
import { TOKEN_R } from './geometry';
import { EMBLEMS, EMBLEM_Y, partGeometries, pawnGeometry } from './tokenStyles';

export interface TokenInfo {
  id: string;
  color: string;
  token: SgToken | null;
}

export interface SgTokensProps {
  animator: SgAnimator;
  players: TokenInfo[];
  /** id of the player whose turn it is (soft ring under the token) */
  current?: string | null;
}

export function SgTokens({ animator, players, current = null }: SgTokensProps) {
  return (
    <>
      {players.map((p) => (
        <Token key={p.id} animator={animator} info={p} active={p.id === current} />
      ))}
    </>
  );
}

const ringGeo = new THREE.RingGeometry(TOKEN_R * 1.15, TOKEN_R * 1.55, 40);

function Token({ animator, info, active }: { animator: SgAnimator; info: TokenInfo; active: boolean }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  const parts = info.token ? EMBLEMS[info.token] : [];
  const geos = partGeometries();
  const pawn = pawnGeometry();
  const glow = useRef(0);

  useFrame((st, dt) => {
    const m = animator.motions.get(info.id);
    const g = root.current;
    if (!g) return;
    if (!m) {
      g.visible = false;
      return;
    }
    g.visible = m.scale > 0.002;
    g.position.copy(m.pos);
    g.rotation.y = m.yaw;
    const s = m.scale;
    const q = m.squash * 0.13;
    if (body.current) {
      body.current.scale.set(s * (1 + q * 0.5), s * (1 - q), s * (1 + q * 0.5));
      body.current.rotation.x = m.lean;
    }
    // turn ring: fades in when resting, hides while hopping
    const want = active && !m.airborne ? 1 : 0;
    glow.current += (want - glow.current) * (1 - Math.exp(-dt * 6));
    if (ring.current && ringMat.current) {
      ring.current.visible = glow.current > 0.01;
      ringMat.current.opacity = glow.current * (0.45 + 0.2 * Math.sin(st.clock.elapsedTime * 3));
    }
  });

  const bodyMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: info.color,
        roughness: 0.32,
        metalness: 0.02,
        clearcoat: 0.7,
        clearcoatRoughness: 0.25,
      }),
    [info.color],
  );
  useEffect(() => () => bodyMat.dispose(), [bodyMat]);

  return (
    <group ref={root} visible={false}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} geometry={ringGeo} visible={false} renderOrder={2}>
        <meshBasicMaterial ref={ringMat} color="#ffe08a" transparent opacity={0} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <group ref={body}>
        <mesh geometry={pawn} material={bodyMat} castShadow receiveShadow />
        <group position={[0, EMBLEM_Y, 0]}>
          {parts.map((p, i) => (
            <mesh key={i} geometry={geos[p.shape]} position={p.pos} scale={p.scale} rotation={p.rot ?? [0, 0, 0]} castShadow>
              <meshStandardMaterial color={p.color} roughness={p.metal ? 0.3 : 0.45} metalness={p.metal ? 0.6 : 0.02} />
            </mesh>
          ))}
          {!info.token && (
            <mesh geometry={geos.sphere} position={[0, 0.08, 0]} scale={0.08} material={bodyMat} castShadow />
          )}
        </group>
      </group>
    </group>
  );
}
