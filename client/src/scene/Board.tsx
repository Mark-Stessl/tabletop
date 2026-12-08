import { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import { BOARD_SIZE, BOARD_THICKNESS, BOARD_TOP } from './layout';
import { EDGE_WOOD, PRINT_SIZE, makeBoardTextures, makeWoodTexture } from './textures';
import { Room } from './room/Room';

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
        <meshStandardMaterial map={edge} color="#c08a52" roughness={0.55} metalness={0} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={8} />
      </RoundedBox>
      {/* the print lies a hair above the wood, and the wood is pushed back in depth: phones have less
          depth precision, and without this the far half of the board flickered in stripes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BOARD_TOP + 0.004, 0]} receiveShadow>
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

/** The oak game table (top surface at y = 0) inside the cozy room around it. */
export function Table() {
  return <Room />;
}
