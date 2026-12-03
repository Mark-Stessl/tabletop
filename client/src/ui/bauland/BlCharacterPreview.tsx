// Small 3D turntable of one Bauland character for the lobby picker (loaded lazily).
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import type { BlToken } from '@tabletop/shared';
import { createBlCharacter } from '../../scene/bauland/characters';
import { newAnimState, safeUpdate } from '../../scene/stadtgold/characters/runtime/useCharacter';
import type { CharacterInstance } from '../../scene/stadtgold/characters/types';

function Figure({ token, color }: { token: BlToken; color: string }) {
  const holder = useRef<THREE.Group>(null);
  const inst = useRef<CharacterInstance | null>(null);
  const anim = useMemo(newAnimState, []);
  useEffect(() => {
    const g = holder.current!;
    const i = createBlCharacter(token, color);
    g.add(i.object);
    inst.current = i;
    return () => {
      g.remove(i.object);
      i.dispose();
    };
  }, [token, color]);
  useFrame((st, dt) => {
    const g = holder.current;
    if (!g) return;
    g.rotation.y = st.clock.elapsedTime * 0.6;
    anim.time = st.clock.elapsedTime;
    anim.active = true;
    if (inst.current) safeUpdate(inst.current, dt, anim, () => (inst.current = null));
  });
  return <group ref={holder} position={[0, -0.45, 0]} />;
}

export default function BlCharacterPreview({ token, color }: { token: BlToken; color: string }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 30, position: [0, 0.5, 2.6] }} style={{ width: '100%', height: '100%' }}>
      <hemisphereLight args={['#fff4e0', '#3b2f22', 1.2]} />
      <directionalLight position={[2, 3, 2]} intensity={1.6} />
      <Figure token={token} color={color} />
    </Canvas>
  );
}
