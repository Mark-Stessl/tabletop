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
