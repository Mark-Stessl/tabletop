// The brass portholes on the sea chart: all fields of the board in one mesh, turned so that the viewer
// can read them (see portholeArt.ts for the pictures).

import { useEffect, useMemo } from 'react';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BoardSize } from '@tabletop/shared';
import { BOARD_TOP } from './layout';
import { cellOf, portholes, portholeSheet } from './portholeArt';

const HEIGHT = 0.028;

export function Portholes({ board, actions, azimuth }: { board: BoardSize; actions: boolean; azimuth: number }) {
  const geometry = useMemo(() => {
    const parts = portholes(board, actions).map((p) => {
      const g = new T.CylinderGeometry(p.r, p.r * 1.03, HEIGHT, 40, 1);
      const pos = g.getAttribute('position');
      const uv = g.getAttribute('uv');
      const normal = g.getAttribute('normal');
      const cell = cellOf(p.kind);
      // the side takes the brass of the rim
      for (let i = 0; i < pos.count; i++) {
        const k = (cell.r / p.r) * (normal.getY(i) > 0.5 ? 1 : 0.94);
        uv.setXY(i, cell.u + pos.getX(i) * k, 1 - (cell.v + pos.getZ(i) * k));
      }
      return g.rotateY(azimuth).translate(p.x, BOARD_TOP + 0.004 + HEIGHT / 2, p.z);
    });
    const all = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    return all;
  }, [board, actions, azimuth]);
  const rings = useMemo(() => {
    const parts = portholes(board, actions).flatMap((p) => {
      if (!p.ring) return [];
      const { width, hue } = p.ring;
      const g = new T.TorusGeometry(p.r + width / 2, width / 2, 12, 56).rotateX(Math.PI / 2).scale(1, 1.5, 1).translate(p.x, BOARD_TOP + 0.004 + HEIGHT * 0.85, p.z);
      const tone = new T.Color(hue);
      const n = g.getAttribute('position').count;
      g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => [tone.r, tone.g, tone.b]).flat(), 3));
      return [g];
    });
    const all = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    return all;
  }, [board, actions]);
  const map = useMemo(() => {
    const t = new T.CanvasTexture(portholeSheet());
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => rings.dispose(), [rings]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <>
    <mesh geometry={rings} castShadow receiveShadow raycast={() => {}}>
      <meshStandardMaterial vertexColors roughness={0.38} toneMapped={false} />
    </mesh>
    <mesh geometry={geometry} receiveShadow raycast={() => {}}>
      {/* mostly its own light: the painted glass keeps its bright colours under the warm lamp */}
      <meshLambertMaterial map={map} color="#5a5a5a" emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.78} toneMapped={false} />
    </mesh>
    </>
  );
}
