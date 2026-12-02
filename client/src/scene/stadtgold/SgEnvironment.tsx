// Surroundings of the Stadtgold board: lighting, reflections and (for now) a simple wooden table.
//
// MOUNT POINT for stage 2 (the attic room): pass the room as `room` (or replace <PlaceholderTable/>).
// Contract for whatever goes here: the table top is at y = 0, the board (./geometry BOARD_SIZE) is
// centred on the origin and the camera orbits around it within roughly 12..40 units.

import { useEffect, useMemo, type ReactNode } from 'react';
import { Environment, Lightformer, RoundedBox } from '@react-three/drei';
import { TABLE_WOOD, makeWoodTexture } from '../textures';
import { BOARD_SIZE } from './geometry';

const BG = '#1b130d';

/** table top size (square), leaves room around the board for the token line-up and dice */
export const TABLE_SIZE = BOARD_SIZE + 6;
const TABLE_THICK = 0.5;

export interface SgEnvironmentProps {
  /** stage 2: the attic room (must include its own table with the top at y = 0) */
  room?: ReactNode;
  /** lower-cost lighting (shadow map) for the preview */
  lite?: boolean;
}

export function SgEnvironment({ room, lite = false }: SgEnvironmentProps) {
  return (
    <>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 45, 110]} />
      <Environment resolution={64} frames={1} environmentIntensity={0.75}>
        <color attach="background" args={['#2a1e15']} />
        <Lightformer form="rect" intensity={2.6} color="#ffe6c2" position={[2, 6, -10]} scale={[10, 6, 1]} />
        <Lightformer form="rect" intensity={1} color="#fff2df" position={[0, 10, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[14, 14, 1]} />
        <Lightformer form="rect" intensity={0.4} color="#ecd8bd" position={[-11, 2, 0]} rotation={[0, Math.PI / 2, 0]} scale={[16, 8, 1]} />
        <Lightformer form="rect" intensity={0.4} color="#ecd8bd" position={[11, 2, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[16, 8, 1]} />
        <Lightformer form="circle" intensity={2.2} color="#fff6e8" position={[3, 6, 8]} scale={2} />
      </Environment>
      <hemisphereLight args={['#ffe9cc', '#4a3020', 0.45]} />
      <ambientLight intensity={0.12} />
      {/* warm key light: the one shadow caster, its frustum sized to the table */}
      <directionalLight
        castShadow
        position={[-9, 26, 14]}
        intensity={2.1}
        color="#ffdcb0"
        shadow-mapSize={lite ? [1024, 1024] : [1536, 1536]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      >
        <orthographicCamera attach="shadow-camera" args={[-13, 13, 13, -13, 5, 60]} />
      </directionalLight>
      {/* cool fill from the opposite side so shadows never go black */}
      <directionalLight position={[10, 8, -12]} intensity={0.35} color="#c8d8ff" />
      {room ?? <PlaceholderTable />}
    </>
  );
}

/** Stage-1 stand-in: a plain oak table on a dark floor. Top surface at y = 0. */
export function PlaceholderTable() {
  const wood = useMemo(() => makeWoodTexture({ ...TABLE_WOOD, size: 1024 }, 2), []);
  useEffect(() => () => wood.dispose(), [wood]);
  const legX = TABLE_SIZE / 2 - 1.2;
  return (
    <group>
      <RoundedBox args={[TABLE_SIZE, TABLE_THICK, TABLE_SIZE]} radius={0.18} smoothness={3} position={[0, -TABLE_THICK / 2, 0]} receiveShadow>
        <meshStandardMaterial map={wood} color="#b98a62" roughness={0.6} metalness={0} envMapIntensity={0.6} />
      </RoundedBox>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * legX, -TABLE_THICK - 4.5, sz * legX]}>
            <boxGeometry args={[0.9, 9, 0.9]} />
            <meshStandardMaterial map={wood} color="#8a6446" roughness={0.7} />
          </mesh>
        )),
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -TABLE_THICK - 9, 0]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#2a1d14" roughness={0.95} />
      </mesh>
    </group>
  );
}
