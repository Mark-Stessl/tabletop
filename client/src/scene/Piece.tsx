import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Color } from '@tabletop/shared';
import { BOARD_TOP, PIECE_COLORS, piecePosition } from './layout';
import { pieceKey, type SceneAnimator } from './animator';
import { KnockFx } from './capture/KnockFx';

// ---- shared geometry (built once) -------------------------------------------------------------

let bodyGeo: THREE.LatheGeometry | null = null;
let headGeo: THREE.SphereGeometry | null = null;
let ringGeo: THREE.RingGeometry | null = null;

/** Classic "Pöppel" profile: wide rounded foot, waisted body, collar, ball head. */
function pieceGeometries() {
  if (!bodyGeo) {
    const pts: THREE.Vector2[] = [];
    pts.push(new THREE.Vector2(0, 0));
    pts.push(new THREE.Vector2(0.255, 0));
    // rounded foot
    for (let i = 0; i <= 6; i++) {
      const a = -Math.PI / 2 + (i / 6) * Math.PI * 0.75;
      pts.push(new THREE.Vector2(0.255 + Math.cos(a) * 0.035, 0.035 + Math.sin(a) * 0.035));
    }
    // waisted body: quadratic curve from foot shoulder to neck
    const body = new THREE.QuadraticBezierCurve(
      new THREE.Vector2(0.262, 0.07),
      new THREE.Vector2(0.11, 0.18),
      new THREE.Vector2(0.085, 0.42),
    );
    body.getPoints(14).slice(1).forEach((p) => pts.push(p));
    // collar
    pts.push(new THREE.Vector2(0.105, 0.44));
    pts.push(new THREE.Vector2(0.125, 0.455));
    pts.push(new THREE.Vector2(0.12, 0.475));
    pts.push(new THREE.Vector2(0.075, 0.49));
    pts.push(new THREE.Vector2(0.0, 0.5));
    bodyGeo = new THREE.LatheGeometry(pts, 40);
    bodyGeo.computeVertexNormals();
    headGeo = new THREE.SphereGeometry(0.15, 32, 20);
    ringGeo = new THREE.RingGeometry(0.36, 0.5, 64);
  }
  return { body: bodyGeo!, head: headGeo!, ring: ringGeo! };
}

export const HEAD_Y = 0.61;
const PIECE_SCALE = 1.12;

// ---- legal-move highlight ----------------------------------------------------------------------

/** One slow breath every 1.4 s: easy to spot on a phone, calm enough to watch all game. */
const PULSE_W = (Math.PI * 2) / 1.4;
const WARM_WHITE = new THREE.Color('#fff6d8');
const DIM_TO = new THREE.Color('#2a221c');

let haloTex: THREE.CanvasTexture | null = null;
let haloGeo: THREE.PlaneGeometry | null = null;
let markerGeo: THREE.ConeGeometry | null = null;

/** Soft radial glow under a selectable piece and a small pointer above it (built once). */
function highlightAssets() {
  if (!haloTex) {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.15)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    haloTex = new THREE.CanvasTexture(c);
    haloTex.colorSpace = THREE.SRGBColorSpace;
    haloGeo = new THREE.PlaneGeometry(1.8, 1.8);
    markerGeo = new THREE.ConeGeometry(0.12, 0.24, 24);
    markerGeo.rotateX(Math.PI); // point down at the piece
  }
  return { halo: haloTex!, haloPlane: haloGeo!, marker: markerGeo! };
}

const reducedMotion =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

// ---- component -------------------------------------------------------------------------------

interface PieceProps {
  color: Color;
  index: number;
  animator: SceneAnimator;
  /** may be clicked right now (my turn, in legalMoves) */
  legal?: boolean;
  /** my piece that cannot move while I choose: toned down so the legal ones stand out */
  dimmed?: boolean;
  onSelect?: (piece: number) => void;
}

const tmp = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const UPRIGHT = new THREE.Quaternion();

export function Piece({ color, index, animator, legal = false, dimmed = false, onSelect }: PieceProps) {
  const { body, head, ring } = pieceGeometries();
  const { halo, haloPlane, marker } = highlightAssets();
  const key = pieceKey(color, index);
  const group = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const markerRef = useRef<THREE.Mesh>(null);
  const lift = useRef(0);
  const glow = useRef(0);
  const dim = useRef(0);
  const legalRef = useRef(legal);
  legalRef.current = legal;
  const dimmedRef = useRef(dimmed);
  dimmedRef.current = dimmed;

  const base = useMemo(() => new THREE.Color(PIECE_COLORS[color]), [color]);
  const light = useMemo(() => base.clone().lerp(WARM_WHITE, 0.5), [base]);
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: base.clone(),
        roughness: 0.22,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        // whitened tint: reads as a soft light on the glossy piece when it glows
        emissive: base.clone().lerp(WARM_WHITE, 0.35),
        emissiveIntensity: 0,
      }),
    [base],
  );
  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: light,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [light],
  );
  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: light,
        map: halo,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [light, halo],
  );
  const markerMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: base.clone().lerp(WARM_WHITE, 0.7),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [base],
  );
  useEffect(
    () => () => {
      material.dispose();
      ringMat.dispose();
      haloMat.dispose();
      markerMat.dispose();
    },
    [material, ringMat, haloMat, markerMat],
  );

  // persistent world position, shared with the animator
  const pos = useMemo(
    () =>
      animator.positions.get(key) ??
      new THREE.Vector3(...piecePosition(color, animator.restProgress(color, index), index)),
    [animator, key, color, index],
  );
  useEffect(() => {
    animator.positions.set(key, pos);
    return () => {
      if (animator.positions.get(key) === pos) animator.positions.delete(key);
    };
  }, [animator, key, pos]);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    if (!animator.tweenPosition(key, pos)) {
      tmp.set(...piecePosition(color, animator.restProgress(color, index), index));
      pos.lerp(tmp, 1 - Math.exp(-dt * 12));
    }
    const still = reducedMotion?.matches ?? false;
    const active = legalRef.current && !animator.busy;
    const hovered = active && animator.hovered === key;
    const pulse = still ? 0.6 : 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * PULSE_W);

    // gentle bob while selectable, a clear lift on hover
    const liftTo = hovered ? 0.24 : active ? (still ? 0.1 : 0.06 + 0.08 * pulse) : 0;
    lift.current += (liftTo - lift.current) * (1 - Math.exp(-dt * 10));
    glow.current += ((active ? 1 : 0) - glow.current) * (1 - Math.exp(-dt * 8));
    const dimTo = dimmedRef.current && !animator.busy ? 1 : 0;
    dim.current += (dimTo - dim.current) * (1 - Math.exp(-dt * 6));

    g.position.copy(pos);
    g.position.y += lift.current;
    // knocked over / tumbling while animated; eases back upright if an animation is cut short
    if (animator.tweenOrientation(key, tmpQ)) g.quaternion.copy(tmpQ);
    else g.quaternion.slerp(UPRIGHT, 1 - Math.exp(-dt * 12));
    const sq = animator.tweenSquash(key);
    const wide = PIECE_SCALE / Math.sqrt(sq);
    g.scale.set(wide, PIECE_SCALE * sq, wide);

    material.color.copy(base).lerp(DIM_TO, 0.42 * dim.current);
    material.emissiveIntensity = glow.current * (0.16 + 0.14 * pulse) + (hovered ? 0.12 : 0);

    const visible = glow.current > 0.01;
    const r = ringRef.current;
    if (r) {
      r.visible = visible;
      r.position.set(pos.x, BOARD_TOP + 0.014, pos.z);
      r.scale.setScalar(0.94 + 0.14 * pulse);
      ringMat.opacity = glow.current * (0.7 + 0.3 * pulse);
    }
    const h = haloRef.current;
    if (h) {
      h.visible = visible;
      h.position.set(pos.x, BOARD_TOP + 0.01, pos.z);
      h.scale.setScalar(0.9 + 0.15 * pulse);
      haloMat.opacity = glow.current * (0.32 + 0.28 * pulse);
    }
    const m = markerRef.current;
    if (m) {
      m.visible = visible;
      m.position.set(pos.x, pos.y + lift.current + 1.28 + (still ? 0 : 0.07 * pulse), pos.z);
      markerMat.opacity = glow.current * 0.92;
    }
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    animator.hovered = key;
    if (legalRef.current && !animator.busy) document.body.style.cursor = 'pointer';
  };
  const out = () => {
    if (animator.hovered === key) animator.hovered = null;
    document.body.style.cursor = '';
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!legalRef.current || animator.busy) return;
    onSelect?.(index);
  };
  const interactive = !!onSelect;

  return (
    <>
      <group
        ref={group}
        scale={PIECE_SCALE}
        onPointerOver={interactive ? over : undefined}
        onPointerOut={interactive ? out : undefined}
        onClick={interactive ? click : undefined}
      >
        <mesh geometry={body} material={material} castShadow receiveShadow />
        <mesh geometry={head} material={material} position={[0, HEAD_Y, 0]} castShadow />
      </group>
      <mesh ref={haloRef} geometry={haloPlane} material={haloMat} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={1} />
      <mesh ref={ringRef} geometry={ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={2} />
      <mesh ref={markerRef} geometry={marker} material={markerMat} visible={false} renderOrder={3} />
      <KnockFx animator={animator} pieceKey={key} />
    </>
  );
}
