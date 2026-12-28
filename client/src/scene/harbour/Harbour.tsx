// The harbour town on the table: built once per board, then only its flags, birds and boats move.

import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import type { BoardSize } from '@tabletop/shared';
import { buildHarbour } from './build';
import { HARBOUR_LIFT, harbourScale } from './plan';

export function Harbour({ board, azimuth }: { board: BoardSize; azimuth: number }) {
  const town = useMemo(() => buildHarbour(board, azimuth), [board, azimuth]);
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  useEffect(() => {
    town.tick(3);
    return () =>
      town.group.traverse((o) => {
        const { geometry, material } = o as T.Mesh;
        geometry?.dispose();
        for (const m of [material ?? []].flat()) {
          (m as T.MeshStandardMaterial).map?.dispose();
          m.dispose();
        }
      });
  }, [town]);
  useFrame(({ clock }) => {
    if (!still) town.tick(clock.elapsedTime);
  });
  return <primitive object={town.group} scale={harbourScale(board)} position-y={HARBOUR_LIFT} dispose={null} />;
}
