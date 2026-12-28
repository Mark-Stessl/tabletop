import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { BoardSize } from '@tabletop/shared';
import { HEX_PRINT_R, HEX_R, hexCorners } from './hex';
import { BOARD_SIZE, BOARD_THICKNESS, BOARD_TOP } from './layout';
import { EDGE_WOOD, PRINT_SIZE, makeWoodTexture } from './textures';
import { seaChart } from './seaChart';
import { Room } from './room/Room';
import { Harbour } from './harbour/Harbour';
import { Portholes } from './Portholes';
import { mnHarbour } from './mnMap';

/** The board on the table: the harbour town or the sea chart. */
export function Board({ board = 4, actions = false, azimuth = 0 }: { board?: BoardSize; actions?: boolean; azimuth?: number }) {
  return mnHarbour() ? <Harbour board={board} azimuth={azimuth} /> : <SeaBoard board={board} actions={actions} azimuth={azimuth} />;
}

export function SeaBoard({ board, actions = false, azimuth, visible = true }: { board: BoardSize; actions?: boolean; azimuth: number; visible?: boolean }) {
  const tide = useRef({value: 0});
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  useFrame(({clock}) => {
    if (!reduced) tide.current.value = clock.elapsedTime;
  });
  const hex = board === 6;
  const { map, bump } = useMemo(() => seaChart(board), [board]);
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
    <group visible={visible}>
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
          map={map} emissiveMap={map} emissive="#ffffff" emissiveIntensity={0.16}
          onBeforeCompile={shader => {
            shader.uniforms.uTide = tide.current;
            shader.fragmentShader = 'uniform float uTide;\n' + shader.fragmentShader.replace(
              '#include <map_fragment>',
              `#include <map_fragment>
              vec2 sea = vMapUv * 100.0;
              float water = smoothstep(.03, .17, diffuseColor.g - diffuseColor.r)
                          * smoothstep(.06, .18, diffuseColor.b - diffuseColor.r);
              float swell = sin(sea.y * 3.0 + uTide * 1.6 + sin(sea.x * .6 + uTide));
              float foam = smoothstep(1.70, 2.0, swell + sin(sea.x * 1.4 - sea.y + uTide));
              diffuseColor.rgb += water * (vec3(.11,.18,.18) * foam + .016 * swell);`
            );
          }}
          bumpMap={bump}
          bumpScale={0.018}
          roughness={0.82}
          clearcoat={0.04}
          clearcoatRoughness={0.72}
        />
      </mesh>
      <Portholes board={board} actions={actions} azimuth={azimuth} />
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
