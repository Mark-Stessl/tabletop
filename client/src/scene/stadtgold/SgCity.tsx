// The board's world (models/board.glb, assets/board.py; see boardModel.ts): one big city round the
// plaza with the piggy bank and the card tables, packed blocks of towers and houses with pocket parks,
// four rail lines to the stations, the amusement park; the corners (Start with its arch and the bank,
// the fenced prison with its court and quarry, the campsite, the police station), and every lot's
// front garden. The lots' sites and buildings are drawn by SgLandmarks, the houses by SgProperties.

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import piggyUrl from './models/piggy.glb?url';
import type { SgAnimator } from './animator';
import { PIGGY_BASE, PIGGY_K } from './geometry';
import { BOARD_LIFT, boardMaterials, partMeshes, useBoardNodes } from './boardModel';

export function SgCity() {
  const nodes = useBoardNodes();
  const parts = useMemo(() => partMeshes(nodes, 'sg'), [nodes]);
  const mats = boardMaterials();
  return (
    <group position={[0, BOARD_LIFT, 0]}>
      {parts.map(({ kind, geo }) => (
        <mesh key={kind} geometry={geo} material={mats[kind]} castShadow={kind !== 'glow' && kind !== 'text'} receiveShadow />
      ))}
    </group>
  );
}

// ---------- the piggy bank ----------
// Stands on its pedestal over the park fountain, snout turned towards the local player. Bank and
// pot payments fly into its slot (animator.partyPos): it squashes and glows when coins land, and
// hops a little when it pays out. Idle: slow breathing.

const piggyMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.42, metalness: 0.05, emissive: '#ffcf7a', emissiveIntensity: 0 });
const PIGGY_TURN = -0.6;

export function SgPiggy({ animator }: { animator?: SgAnimator }) {
  const { scene } = useGLTF(piggyUrl);
  const geo = useMemo(() => {
    let g: THREE.BufferGeometry | null = null;
    scene.traverse((o) => {
      if (!g && (o as THREE.Mesh).isMesh) g = (o as THREE.Mesh).geometry;
    });
    return g as THREE.BufferGeometry | null;
  }, [scene]);
  const body = useRef<THREE.Group>(null);
  useFrame((state) => {
    const g = body.current;
    if (!g) return;
    const now = animator?.clock ?? state.clock.elapsedTime * 1000;
    const t = state.clock.elapsedTime;
    g.rotation.y = (animator?.viewAz ?? 0) + PIGGY_TURN;
    // coins landed: squash and stretch, warm glow
    const u = (now - (animator?.piggyIn ?? -1e9)) / 600;
    const hit = u >= 0 && u < 1 ? Math.sin(u * Math.PI) * (1 - u) : 0;
    // paying out: a small hop
    const v = (now - (animator?.piggyOut ?? -1e9)) / 450;
    const hop = v >= 0 && v < 1 ? Math.sin(v * Math.PI) * 0.12 : 0;
    const breathe = 1 + Math.sin(t * 1.6) * 0.012;
    g.scale.set(PIGGY_K * (1 + hit * 0.14), PIGGY_K * (breathe - hit * 0.16), PIGGY_K * (1 + hit * 0.14));
    g.position.y = PIGGY_BASE + hop * PIGGY_K;
    piggyMat.emissiveIntensity = hit * 0.9;
  });
  if (!geo) return null;
  return (
    <group ref={body} position={[0, PIGGY_BASE, 0]} scale={PIGGY_K}>
      <mesh geometry={geo} material={piggyMat} castShadow receiveShadow />
    </group>
  );
}

useGLTF.preload(piggyUrl);
