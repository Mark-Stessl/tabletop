// The harbour town on the table: built once per board, then only its flags, birds and boats move.

import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import type { BoardSize } from '@tabletop/shared';
import { discard } from '../bites';
import { buildHarbour, type Harbour as Built } from './build';
import { HARBOUR_LIFT, harbourScale } from './plan';

export function Harbour({ board, azimuth }: { board: BoardSize; azimuth: number }) {
  const town = useMemo(() => buildHarbour(board, azimuth), [board, azimuth]);
  useEffect(() => () => discard(town.group), [town]);
  return (
    <>
      <HarbourTown town={town} board={board} />
      <Lamp town={town} board={board} />
    </>
  );
}

/** the light of the lighthouse; without a town it is there but dark */
export function Lamp({ town, board }: { town: Built | null; board: BoardSize }) {
  const { color, distance, decay, intensity, position } = town?.glow ?? { color: '#ffc05a', distance: 5, decay: 1.8, intensity: 0, position: { y: 0 } };
  return <pointLight color={color} distance={distance} decay={decay} intensity={intensity} position={[0, HARBOUR_LIFT + position.y * harbourScale(board), 0]} />;
}

/** a town that has been built already */
export function HarbourTown({ town, board, visible = true }: { town: Built; board: BoardSize; visible?: boolean }) {
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  useEffect(() => town.tick(3), [town]);
  useFrame(({ clock }) => {
    if (!still && visible) town.tick(clock.elapsedTime);
  });
  return (
    <group visible={visible}>
      <primitive object={town.group} scale={harbourScale(board)} position-y={HARBOUR_LIFT} dispose={null} />
    </group>
  );
}
