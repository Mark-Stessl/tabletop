// The little city in the middle of the board (models/city.glb, built by assets/city.py in Blender):
// a round park where the dice land, the two card-deck plazas, a downtown with the Goldspire, a
// harbour with a lighthouse, boats and a slowly turning Ferris wheel, houses, gardens and trees.
// Vertex-coloured, flat shaded (the file carries no normals), three draw calls.
// The dice bump into its buildings (cityColliders.ts, used by ../dice2/physics.ts).

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import cityUrl from './models/city.glb?url';
import piggyUrl from './models/piggy.glb?url';
import type { SgAnimator } from './animator';
import { BOARD_K, PRINT_Y } from './geometry';

const cityMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.78 });
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0.02 });

export function SgCity() {
  const { nodes } = useGLTF(cityUrl) as unknown as { nodes: Record<string, THREE.Mesh> };
  const wheel = useRef<THREE.Mesh>(null);
  const hub = useMemo(() => nodes.city_wheel!.position.clone(), [nodes]);
  useFrame((_, dt) => {
    if (wheel.current) wheel.current.rotation.z += Math.min(0.1, dt) * 0.12;
  });
  return (
    <group position={[0, PRINT_Y, 0]} scale={BOARD_K}>
      <mesh geometry={nodes.city_ground!.geometry} material={groundMat} receiveShadow />
      <mesh geometry={nodes.city_blocks!.geometry} material={cityMat} castShadow receiveShadow />
      <mesh ref={wheel} geometry={nodes.city_wheel!.geometry} material={cityMat} position={hub} castShadow />
    </group>
  );
}

useGLTF.preload(cityUrl);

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
    g.scale.set(1 + hit * 0.14, breathe - hit * 0.16, 1 + hit * 0.14);
    g.position.y = PRINT_Y + hop;
    piggyMat.emissiveIntensity = hit * 0.9;
  });
  if (!geo) return null;
  return (
    <group ref={body} position={[0, PRINT_Y, 0]}>
      <mesh geometry={geo} material={piggyMat} castShadow receiveShadow />
    </group>
  );
}

useGLTF.preload(piggyUrl);
