// Where my boats would end up with this roll: a lit ring on every field one of them can reach. With the pointer on a
// boat (or on its ring) the way there is dotted out and the other rings step back. The rings can be clicked too.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Color, GameState } from '@tabletop/shared';
import { pieceKey, type SceneAnimator } from './animator';
import { hopPath, PIECE_COLORS, type Vec3 } from './layout';

const LIFT = 0.07;
const ring = new THREE.RingGeometry(0.27, 0.37, 48).rotateX(-Math.PI / 2);
const disc = new THREE.CircleGeometry(0.27, 40).rotateX(-Math.PI / 2);
const hitArea = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16);
const dot = new THREE.CircleGeometry(0.085, 20).rotateX(-Math.PI / 2);

function Target({ color, piece, path, animator, onSelect }: { color: Color; piece: number; path: Vec3[]; animator: SceneAnimator; onSelect?: (piece: number) => void }) {
  const key = pieceKey(color, piece);
  const group = useRef<THREE.Group>(null);
  const shown = useRef(0);
  const lit = useRef(0);
  const mats = useMemo(() => {
    const m = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    return { ring: m('#fff6d8'), fill: m(PIECE_COLORS[color]), dots: m('#fff6d8') };
  }, [color]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  useFrame(({ clock }, dt) => {
    const on = !animator.busy;
    const mine = on && animator.hovered === key;
    const other = on && !!animator.hovered && !mine;
    shown.current += ((on ? (other ? 0.3 : 1) : 0) - shown.current) * (1 - Math.exp(-dt * 12));
    lit.current += ((mine ? 1 : 0) - lit.current) * (1 - Math.exp(-dt * 14));
    const breath = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 4.5);
    mats.ring.opacity = shown.current * (0.72 + 0.2 * breath + 0.08 * lit.current);
    mats.fill.opacity = shown.current * (0.4 + 0.45 * lit.current);
    mats.dots.opacity = lit.current * 0.9;
    group.current?.scale.setScalar(1 + 0.05 * breath + 0.12 * lit.current);
  });
  const end = path.at(-1)!;
  return (
    <>
      <group ref={group} position={[end[0], end[1] + LIFT, end[2]]}>
        <mesh geometry={disc} material={mats.fill} renderOrder={3} raycast={() => {}} />
        <mesh geometry={ring} material={mats.ring} renderOrder={4} raycast={() => {}} />
        <mesh
          geometry={hitArea}
          onPointerOver={(e) => {
            if (animator.busy) return;
            e.stopPropagation();
            animator.hovered = key;
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            if (animator.hovered !== key) return;
            animator.hovered = null;
            document.body.style.cursor = '';
          }}
          onClick={(e) => {
            if (animator.busy) return;
            e.stopPropagation();
            onSelect?.(piece);
          }}
        >
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
      {path.slice(0, -1).map(([x, y, z], i) => (
        <mesh key={i} geometry={dot} material={mats.dots} position={[x, y + LIFT, z]} renderOrder={4} raycast={() => {}} />
      ))}
    </>
  );
}

export function Targets({ state, color, animator, onSelect }: { state: GameState; color: Color; animator: SceneAnimator; onSelect?: (piece: number) => void }) {
  const key = state.legalMoves.join();
  const paths = useMemo(() => {
    const own = state.pieces[color];
    // boats still in the harbour all come out on the same field: one ring is enough
    const first = state.legalMoves.find((i) => own[i]! < 0);
    return state.legalMoves
      .filter((i) => own[i]! >= 0 || i === first)
      .map((i) => ({ piece: i, path: hopPath(color, i, own[i]!, own[i]! < 0 ? 0 : own[i]! + state.dice!, state.board) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.version, key, color]);
  return paths.map(({ piece, path }) => <Target key={piece} color={color} piece={piece} path={path} animator={animator} onSelect={onSelect} />);
}
