// Player figures on the field ring: the chosen characters scaled up to the city (≈ 3.5 m). Where a
// figure is comes from the authoritative timeline (view.figureTarget): it walks the path only during
// CHARACTER_MOVING, hopping field by field; figures sharing a field step aside into slots.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { BlToken } from '@tabletop/shared';
import type { CharacterInstance } from '../stadtgold/characters/types';
import { newAnimState, prefersReducedMotion, safeUpdate } from '../stadtgold/characters/runtime/useCharacter';
import { createBlCharacter } from './characters';
import { figureTarget, type BlView } from './view';
import { play } from '../../audio/sound';

export const FIGURE_SCALE = 4.2;
const ringGeo = new THREE.RingGeometry(1.4, 2.0, 40);

export interface TokenInfo {
  id: string;
  color: string;
  token: BlToken | null;
}

export function BlTokens({ view, players }: { view: BlView; players: TokenInfo[] }) {
  return (
    <>
      {players.map((p) => (
        <Figure key={p.id} view={view} info={p} />
      ))}
    </>
  );
}

function Figure({ view, info }: { view: BlView; info: TokenInfo }) {
  const root = useRef<THREE.Group>(null);
  const holder = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const inst = useRef<CharacterInstance | null>(null);
  const anim = useMemo(newAnimState, []);
  const lastStep = useRef(0);

  useEffect(() => {
    const g = holder.current!;
    const i = createBlCharacter(info.token, info.color);
    g.add(i.object);
    inst.current = i;
    return () => {
      g.remove(i.object);
      inst.current = null;
      i.dispose();
    };
  }, [info.token, info.color]);

  useFrame((st, raw) => {
    const g = root.current;
    if (!g) return;
    const tg = figureTarget(view, info.id);
    if (!tg) {
      g.visible = false;
      view.figures.delete(info.id);
      return;
    }
    const dt = Math.min(0.1, raw);
    g.visible = tg.opacity > 0.02;
    if (tg.exact || g.position.lengthSq() === 0) g.position.copy(tg.pos);
    else g.position.lerp(tg.pos, 1 - Math.exp(-dt * 6));
    let dy = tg.yaw - g.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    g.rotation.y += dy * (1 - Math.exp(-dt * 10));

    const current = view.game?.current === info.id && view.game.phase !== 'GAME_OVER';
    anim.time = st.clock.elapsedTime;
    anim.moving = tg.moving;
    anim.stepPhase = tg.stepPhase;
    anim.airborne = tg.airborne;
    anim.speed = tg.moving ? 1 : 0;
    anim.turnRate = dy / Math.max(dt, 1e-3);
    anim.active = current;
    anim.opacity = tg.opacity;
    anim.reducedMotion = prefersReducedMotion();
    if (tg.moving && tg.stepPhase < lastStep.current - 0.5) play('hop', { volume: 0.6 });
    lastStep.current = tg.moving ? tg.stepPhase : 0;
    if (inst.current) safeUpdate(inst.current, dt, anim, () => (inst.current = null));
    if (ring.current) ring.current.visible = current && !tg.moving;

    const f = view.figures.get(info.id);
    if (f) {
      f.pos.copy(g.position);
      f.yaw = g.rotation.y;
      f.moving = tg.moving;
      f.field = tg.field;
    } else
      view.figures.set(info.id, {
        id: info.id,
        pos: g.position.clone(),
        yaw: g.rotation.y,
        moving: tg.moving,
        stepPhase: 0,
        airborne: 0,
        opacity: 1,
        field: tg.field,
      });
  });

  return (
    <group ref={root}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.12, 0]} geometry={ringGeo} visible={false}>
        <meshBasicMaterial color={info.color} transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <group ref={holder} scale={FIGURE_SCALE} />
    </group>
  );
}
