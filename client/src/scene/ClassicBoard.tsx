import { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { BoardSize } from '@tabletop/shared';
import { HEX_PRINT_R, HEX_R, hexCorners } from './hex';
import { BOARD_SIZE, BOARD_THICKNESS, BOARD_TOP } from './layout';
import { EDGE_WOOD, PRINT_SIZE, makeBoardTextures, makeHexTextures, makeWoodTexture } from './textures';
import { Room } from './room/Room';

/** Wooden game board with painted fields, sitting on a wooden table. */
export function ClassicBoard({ board = 4 }: { board?: BoardSize }) {
  const hex = board === 6;
  const { map, bump } = useMemo(() => (hex ? makeHexTextures(2048) : makeBoardTextures(2048)), [hex]);
  // the hexagon's wood is mapped by world units, the box by its faces
  const edge = useMemo(() => makeWoodTexture(EDGE_WOOD, hex ? 2 / BOARD_SIZE : 2), [hex]);
  const shapes = useMemo(() => (hex ? hexGeometries() : null), [hex]);
  useEffect(
    () => () => {
      map.dispose();
      bump.dispose();
      edge.dispose();
      shapes?.body.dispose();
      shapes?.print.dispose();
    },
    [map, bump, edge, shapes],
  );

  return (
    <group>
      {shapes ? (
        <mesh geometry={shapes.body} castShadow receiveShadow>
          <meshStandardMaterial map={edge} color="#c08a52" roughness={0.55} metalness={0} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={8} />
        </mesh>
      ) : (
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
      )}
      {/* the print lies a hair above the wood, and the wood is pushed back in depth: phones have less
          depth precision, and without this the far half of the board flickered in stripes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BOARD_TOP + 0.004, 0]} receiveShadow>
        {shapes ? <primitive object={shapes.print} attach="geometry" /> : <planeGeometry args={[PRINT_SIZE, PRINT_SIZE]} />}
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

/** wood body and printed face of the hexagon; the face lies flat in x-y like the plane it replaces */
function hexGeometries() {
  const outline = (r: number) => new THREE.Shape(hexCorners(r).map(([x, z]) => new THREE.Vector2(x, z)));
  const bevel = 0.1;
  const body = new THREE.ExtrudeGeometry(outline(HEX_R - bevel), {
    depth: BOARD_THICKNESS - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  });
  body.rotateX(-Math.PI / 2);
  body.translate(0, bevel, 0);
  const print = new THREE.ShapeGeometry(outline(HEX_PRINT_R));
  // the print texture covers the square around the hexagon
  const pos = print.getAttribute('position');
  const uv = print.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (2 * HEX_PRINT_R) + 0.5, pos.getY(i) / (2 * HEX_PRINT_R) + 0.5);
  return { body, print };
}

/** The oak game table (top surface at y = 0) inside the cozy room around it. */
export function Table() {
  return <Room />;
}
