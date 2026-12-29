// The physical Stadtgold board: a thick wooden slab with rounded edges and the procedurally printed
// top (./boardTexture.ts). Handles hover / click on spaces and draws the hover and selection glow.

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { stadtgold } from '@tabletop/shared';
import { EDGE_WOOD, makeWoodTexture } from '../textures';
import { lettered, makeBoardTexture } from './boardTexture';
import { BOARD_SIZE, BOARD_THICKNESS, BOARD_TOP, PRINT_SIZE, PRINT_Y, spaceAt, spaceRect } from './geometry';
import type { SgLang } from './contract';

/** Texture resolution: phones get 2048, mouse devices a sharper 3072. */
export function printResolution(maxTex: number): number {
  const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  return Math.min(maxTex, coarse ? 2048 : 3072);
}

export interface SgBoardProps {
  lang: SgLang;
  boardId?: string;
  goSalary?: number;
  vienna?: boolean;
  selectedSpace?: number | null;
  /** omit for a non-interactive board */
  onSpaceClick?: (space: number) => void;
}

export function SgBoard({ lang, vienna = false, boardId = 'city-gold', goSalary = 200, selectedSpace = null, onSpaceClick }: SgBoardProps) {
  const gl = useThree((s) => s.gl);
  const board = useMemo(() => {
    try {
      return stadtgold.getBoard(boardId);
    } catch {
      return stadtgold.CITY_GOLD_BOARD;
    }
  }, [boardId]);

  // repaint once web fonts are ready (the first paint may have used a fallback face)
  const [fontTick, setFontTick] = useState(0);
  useEffect(() => {
    if (lettered()) return;
    let alive = true;
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    // the Taler sign font loads on demand: draw the print again once it is there
    fonts?.load('16px Taler').then(() => alive && setFontTick((t) => t + 1)).catch(() => {});
    if (fonts && fonts.status !== 'loaded') fonts.ready.then(() => alive && setFontTick((t) => t + 1));
    return () => {
      alive = false;
    };
  }, []);

  const print = useMemo(
    () =>
      makeBoardTexture(
        { board, lang, goSalary, vienna, size: printResolution(gl.capabilities.maxTextureSize) },
        Math.min(8, gl.capabilities.getMaxAnisotropy()),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [board, lang, goSalary, vienna, gl, fontTick],
  );
  useEffect(() => () => print.dispose(), [print]);
  const edge = useMemo(() => makeWoodTexture(EDGE_WOOD, 2), []);
  useEffect(() => () => edge.dispose(), [edge]);

  const [hover, setHover] = useState<number | null>(null);
  const interactive = !!onSpaceClick;
  useEffect(() => {
    if (!interactive) return;
    document.body.style.cursor = hover != null ? 'pointer' : '';
  }, [hover, interactive]);
  useEffect(() => () => void (document.body.style.cursor = ''), []);

  const handlers = interactive
    ? {
        onPointerMove: (e: ThreeEvent<PointerEvent>) => {
          if (e.pointerType === 'touch') return;
          const s = spaceAt(e.point.x, e.point.z);
          setHover((h) => (h === s ? h : s));
        },
        onPointerOut: () => setHover(null),
        onClick: (e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 8) return; // that was an orbit drag
          const s = spaceAt(e.point.x, e.point.z);
          if (s != null) {
            e.stopPropagation();
            onSpaceClick!(s);
          }
        },
      }
    : {};

  return (
    <group>
      <RoundedBox
        args={[BOARD_SIZE, BOARD_THICKNESS, BOARD_SIZE]}
        radius={0.1}
        smoothness={4}
        position={[0, BOARD_THICKNESS / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={edge} color="#b07a45" roughness={0.5} metalness={0} />
      </RoundedBox>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BOARD_TOP + 0.002, 0]} receiveShadow {...handlers}>
        <planeGeometry args={[PRINT_SIZE, PRINT_SIZE]} />
        <meshPhysicalMaterial map={print} roughness={0.55} clearcoat={0.25} clearcoatRoughness={0.45} />
      </mesh>
      {hover != null && hover !== selectedSpace && <SpaceHighlight index={hover} kind="hover" />}
      {selectedSpace != null && selectedSpace >= 0 && selectedSpace < 40 && <SpaceHighlight index={selectedSpace} kind="selected" />}
    </group>
  );
}

function roundedRect(path: THREE.Path, w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
}

/** Flat rounded-rect ring (outer w x h, band width t), lying in XY. */
function ringGeometry(w: number, h: number, t: number, r: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  roundedRect(s, w, h, r);
  const hole = new THREE.Path();
  roundedRect(hole, w - 2 * t, h - 2 * t, Math.max(0.01, r - t));
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s, 6);
}

function fillGeometry(w: number, h: number, r: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  roundedRect(s, w, h, r);
  return new THREE.ShapeGeometry(s, 6);
}

const GLOW = '#ffd36b';

/** Soft glow outline around a space (selected: gold, pulsing; hover: light tint). */
function SpaceHighlight({ index, kind }: { index: number; kind: 'hover' | 'selected' }) {
  const r = spaceRect(index);
  const geos = useMemo(() => {
    const w = r.w - 0.04;
    const d = r.d - 0.04;
    return {
      fill: fillGeometry(w, d, 0.08),
      line: ringGeometry(w, d, 0.05, 0.08),
      halo: ringGeometry(w + 0.22, d + 0.22, 0.2, 0.18),
    };
  }, [r.w, r.d]);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const line = useRef<THREE.MeshBasicMaterial>(null);
  const born = useRef(-1);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    if (born.current < 0) born.current = t;
    const fadeIn = Math.min(1, (t - born.current) / 0.18);
    const pulse = kind === 'selected' ? 0.75 + 0.25 * Math.sin(t * 3.2) : 1;
    if (halo.current) halo.current.opacity = (kind === 'selected' ? 0.35 : 0.12) * pulse * fadeIn;
    if (line.current) line.current.opacity = (kind === 'selected' ? 0.95 : 0.55) * fadeIn;
  });

  const color = kind === 'selected' ? GLOW : '#fff6e0';
  const mat = { transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 } as const;
  return (
    <group position={[r.cx, PRINT_Y + 0.002, r.cz]} rotation={[0, r.yaw, 0]}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh geometry={geos.fill} renderOrder={2}>
          <meshBasicMaterial color={color} opacity={kind === 'selected' ? 0.1 : 0.14} {...mat} />
        </mesh>
        <mesh geometry={geos.line} renderOrder={3}>
          <meshBasicMaterial ref={line} color={color} opacity={0} {...mat} />
        </mesh>
        <mesh geometry={geos.halo} renderOrder={2}>
          <meshBasicMaterial ref={halo} color={color} opacity={0} blending={THREE.AdditiveBlending} {...mat} />
        </mesh>
      </group>
    </group>
  );
}
