// Surroundings of the Stadtgold board: lighting, reflections and the room.
//
// With `room` (the attic, ./room/AtticRoom) the lights are the attic's evening mood: a warm pool
// of light on the table from the pendant lamps (one shadow-casting spot sized to the table, two
// shadowless warm point lights at the lamps), dusk light from the gable window and cool fill from
// the roof windows. Colours and strengths come from the AtticTheme (./room/theme.ts).
// Without `room` (menu preview) it is the plain stage-1 setup with <PlaceholderTable/>.
// Contract for the room: the table top is at y = 0, the board (./geometry BOARD_SIZE) is centred
// on the origin.

import { useEffect, useMemo, type ReactNode } from 'react';
import { Environment, Lightformer, RoundedBox } from '@react-three/drei';
import { TABLE_WOOD, makeWoodTexture } from '../textures';
import { BOARD_SIZE } from './geometry';
import { PENDANTS } from './room/dims';
import { DEFAULT_ATTIC_THEME, atticLook, type AtticTheme } from './room/theme';

const BG = '#1b130d';

/** table top size (square), leaves room around the board for the token line-up and dice */
export const TABLE_SIZE = BOARD_SIZE + 6;
const TABLE_THICK = 0.5;

export interface SgEnvironmentProps {
  /** stage 2: the attic room (must include its own table with the top at y = 0) */
  room?: ReactNode;
  /** lower-cost lighting (shadow map) for the preview */
  lite?: boolean;
  /** cosmetic mood of the attic (time of day, weather); only used with `room` */
  theme?: AtticTheme;
}

export function SgEnvironment({ room, lite = false, theme = DEFAULT_ATTIC_THEME }: SgEnvironmentProps) {
  if (room) {
    return (
      <>
        <AtticLighting theme={theme} lite={lite} />
        {room}
      </>
    );
  }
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
      <PlaceholderTable />
    </>
  );
}

/** spot over the table: the one shadow caster; its cone covers the whole table top */
const KEY_POS: [number, number, number] = [0, 50, 8];

/**
 * Evening mood of the attic. Performance: one shadow-casting light (map <= 2048), every other
 * light is shadowless; reflections come from a small Lightformer environment rendered once.
 */
function AtticLighting({ theme, lite }: { theme: AtticTheme; lite: boolean }) {
  const look = atticLook(theme);
  const map = lite ? 1024 : 2048;
  return (
    <>
      <color attach="background" args={[look.background]} />
      {/* gentle depth falloff towards the far corners of the attic */}
      <fog attach="fog" args={[look.fog.color, look.fog.near, look.fog.far]} />
      {/* reflections that match the room: dusk window, roof windows, the two lamps, cream walls, oak floor */}
      <Environment resolution={64} frames={1} environmentIntensity={look.envIntensity}>
        <color attach="background" args={['#21170f']} />
        <Lightformer form="rect" intensity={1.6} color={look.window.color} position={[0, 4, -40]} scale={[60, 22, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#7a6aa0" position={[0, 28, -40]} scale={[60, 24, 1]} />
        <Lightformer form="rect" intensity={1.1} color={look.skylight.color} position={[-34, 40, -21]} rotation={[Math.PI / 2, 0, 0]} scale={[16, 10, 1]} />
        <Lightformer form="rect" intensity={1.1} color={look.skylight.color} position={[34, 40, 21]} rotation={[Math.PI / 2, 0, 0]} scale={[16, 10, 1]} />
        {PENDANTS.positions.map((p, i) => (
          <Lightformer key={i} form="circle" intensity={4} color="#ffd29a" position={p} rotation={[Math.PI / 2, 0, 0]} scale={5} />
        ))}
        <Lightformer form="rect" intensity={0.25} color="#ead7bc" position={[-60, 10, 0]} rotation={[0, Math.PI / 2, 0]} scale={[100, 40, 1]} />
        <Lightformer form="rect" intensity={0.25} color="#ead7bc" position={[60, 10, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[100, 40, 1]} />
        <Lightformer form="rect" intensity={0.25} color="#ead7bc" position={[0, 10, 50]} rotation={[0, Math.PI, 0]} scale={[100, 40, 1]} />
        <Lightformer form="rect" intensity={0.3} color="#6a4528" position={[0, -20, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[120, 120, 1]} />
      </Environment>
      <hemisphereLight args={[look.hemi.sky, look.hemi.ground, look.hemi.intensity]} />
      <ambientLight intensity={look.ambient} />
      {/* the pool of warm light on the table; decay 0 keeps it even across the board */}
      <spotLight
        castShadow
        position={KEY_POS}
        color={look.key.color}
        intensity={look.key.intensity}
        angle={0.62}
        penumbra={0.55}
        decay={0}
        shadow-mapSize={[map, map]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
        shadow-camera-near={20}
        shadow-camera-far={70}
      />
      {/* the pendant lamps themselves: warm, shadowless, light the table, beams and ceiling */}
      {PENDANTS.positions.map((p, i) => (
        <pointLight key={i} position={p} color={look.pendant.color} intensity={look.pendant.intensity} decay={2} />
      ))}
      {/* dusk light through the gable window and cool fill from the roof windows */}
      <directionalLight position={[-20, 22, -90]} color={look.window.color} intensity={look.window.intensity} />
      <directionalLight position={[25, 80, 10]} color={look.skylight.color} intensity={look.skylight.intensity} />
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
