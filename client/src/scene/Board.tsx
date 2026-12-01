import { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import { BOARD_SIZE, BOARD_THICKNESS, BOARD_TOP } from './layout';
import { EDGE_WOOD, PRINT_SIZE, TABLE_WOOD, makeBoardTextures, makeWoodTexture } from './textures';

/** Wooden game board with painted fields, sitting on a wooden table. */
export function Board() {
  const { map, bump } = useMemo(() => makeBoardTextures(2048), []);
  const edge = useMemo(() => makeWoodTexture(EDGE_WOOD, 2), []);
  useEffect(
    () => () => {
      map.dispose();
      bump.dispose();
      edge.dispose();
    },
    [map, bump, edge],
  );

  return (
    <group>
      <RoundedBox
        args={[BOARD_SIZE, BOARD_THICKNESS, BOARD_SIZE]}
        radius={0.12}
        smoothness={4}
        position={[0, BOARD_THICKNESS / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={edge} color="#c08a52" roughness={0.55} metalness={0} />
      </RoundedBox>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BOARD_TOP + 0.002, 0]} receiveShadow>
        <planeGeometry args={[PRINT_SIZE, PRINT_SIZE]} />
        <meshPhysicalMaterial
          map={map}
          bumpMap={bump}
          bumpScale={1.2}
          roughness={0.42}
          clearcoat={0.35}
          clearcoatRoughness={0.35}
        />
      </mesh>
    </group>
  );
}

export function Table() {
  const wood = useMemo(() => makeWoodTexture({ ...TABLE_WOOD, size: 1024 }, 4), []);
  useEffect(() => () => wood.dispose(), [wood]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <circleGeometry args={[48, 64]} />
      <meshStandardMaterial map={wood} roughness={0.7} metalness={0} color="#9a7a66" />
    </mesh>
  );
}
