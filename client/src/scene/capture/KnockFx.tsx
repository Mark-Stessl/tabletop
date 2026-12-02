// Subtle impact accent for a knock: a soft ring spreading on the board under the contact point and
// a few warm sparkles that pop out and fall. Rendered by the victim piece; idle (invisible) otherwise.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BOARD_TOP } from '../layout';
import type { SceneAnimator } from '../animator';

const RING_MS = 420;
const SPARK_MS = 460;
const SPARKS = 7;
const GRAVITY = 9;

let ringGeo: THREE.RingGeometry | null = null;
let sparkGeo: THREE.OctahedronGeometry | null = null;

function fxGeometries() {
  if (!ringGeo) {
    ringGeo = new THREE.RingGeometry(0.3, 0.38, 48);
    sparkGeo = new THREE.OctahedronGeometry(0.035, 0);
  }
  return { ring: ringGeo!, spark: sparkGeo! };
}

interface KnockFxProps {
  animator: SceneAnimator;
  pieceKey: string;
}

export function KnockFx({ animator, pieceKey }: KnockFxProps) {
  const { ring, spark } = fxGeometries();
  const ringRef = useRef<THREE.Mesh>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const seen = useRef<object | null>(null);
  const vel = useMemo(() => Array.from({ length: SPARKS }, () => new THREE.Vector3()), []);

  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fff1d0',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );
  const sparkMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffe6a8',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );
  useEffect(
    () => () => {
      ringMat.dispose();
      sparkMat.dispose();
    },
    [ringMat, sparkMat],
  );

  useFrame(() => {
    const tw = animator.tweens.get(pieceKey);
    const plan = tw?.kind === 'knock' && !tw.knock?.simple ? tw.knock : undefined;
    const ms = tw ? animator.time - tw.start : -1;
    const on = !!plan && ms >= 0 && ms < Math.max(RING_MS, SPARK_MS);
    const r = ringRef.current;
    if (r) r.visible = on;
    sparkRefs.current.forEach((s) => s && (s.visible = on));
    if (!on || !plan) return;

    // new knock: give the sparkles fresh directions (mostly back and up from the contact)
    if (seen.current !== plan) {
      seen.current = plan;
      vel.forEach((v, i) => {
        const a = (i / SPARKS) * Math.PI * 2 + Math.random() * 0.6;
        v.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.9 + Math.random() * 0.8);
        v.y = 1.4 + Math.random() * 1.2;
      });
    }

    if (r) {
      const u = Math.min(ms / RING_MS, 1);
      const e = 1 - Math.pow(1 - u, 3);
      r.position.set(plan.contact.x, BOARD_TOP + 0.02, plan.contact.z);
      r.scale.setScalar(0.5 + 1.3 * e);
      ringMat.opacity = 0.45 * (1 - u) * (1 - u);
    }
    const s = ms / 1000;
    const su = Math.min(ms / SPARK_MS, 1);
    sparkMat.opacity = 0.95 * (1 - su * su);
    sparkRefs.current.forEach((m, i) => {
      if (!m) return;
      const v = vel[i];
      m.position.set(
        plan.contact.x + v.x * s,
        Math.max(BOARD_TOP + 0.03, plan.contact.y + v.y * s - 0.5 * GRAVITY * s * s),
        plan.contact.z + v.z * s,
      );
      m.scale.setScalar(1 - 0.6 * su);
      m.rotation.set(s * 9 + i, s * 7, 0);
    });
  });

  return (
    <>
      <mesh ref={ringRef} geometry={ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={4} />
      {vel.map((_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            sparkRefs.current[i] = m;
          }}
          geometry={spark}
          material={sparkMat}
          visible={false}
          renderOrder={4}
        />
      ))}
    </>
  );
}
