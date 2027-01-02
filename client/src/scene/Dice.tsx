// The physical die: picked up with the pointer (mouse or touch), shaken in the hand, thrown, and
// tumbling with real physics (Rapier, simulated offscreen and replayed). The state machine lives in
// ./dice/controller.ts; this component renders it and turns pointer input into a hand position.

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type { Color, DiceThrow } from '@tabletop/shared';
import { fromViewerSpace, type Vec3 } from './layout';
import type { SceneAnimator } from './animator';
import { diceBoard, diceTown, DIE_EDGE_RADIUS, DIE_HALF, DIE_SIZE as SIZE, HOLD_Y, surfaceAt } from './dice/constants';
import { DieController } from './dice/controller';
import { loadPhysics } from './dice/physics';
import { faceNormal } from './dice/steer';
import { BASIN } from './harbour/plan';
import { DieCoat } from './dice/coat';

export const DIE_SIZE = SIZE;
const H = DIE_HALF;

/** where the die lies before the first throw (viewer space: near right of the board) */
export const DIE_REST: Vec3 = [4.1, H, 7.0];
/** in the harbour town it floats in the basin between two jetties */
const townRest = (): Vec3 => (diceBoard === 6 ? [1.45, BASIN.water + H, 2.5] : [1.75, BASIN.water + H, 1.75]);

const D = 0.165;
/** pip positions on a face (u, w = the face's two tangents); faces follow DIE_FACE_NORMALS */
const PIP_LAYOUT: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-D, -D], [D, D]],
  3: [[-D, -D], [0, 0], [D, D]],
  4: [[-D, -D], [D, -D], [-D, D], [D, D]],
  5: [[-D, -D], [D, -D], [0, 0], [-D, D], [D, D]],
  6: [[-D, -D], [D, -D], [-D, 0], [D, 0], [-D, D], [D, D]],
};

function Pips() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = 21;
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const z = new THREE.Vector3(0, 0, 1);
    const scale = new THREE.Vector3(1, 1, 0.45);
    let i = 0;
    for (let v = 1; v <= 6; v++) {
      const n = faceNormal(v);
      const u = Math.abs(n.y) > 0.5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const w = new THREE.Vector3().crossVectors(n, u);
      q.setFromUnitVectors(z, n);
      for (const [a, b] of PIP_LAYOUT[v]) {
        const p = n.clone().multiplyScalar(H - 0.004).addScaledVector(u, a).addScaledVector(w, b);
        m.compose(p, q, scale);
        mesh.setMatrixAt(i++, m);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow={false}>
      <sphereGeometry args={[0.058, 16, 10]} />
      <meshStandardMaterial color="#141110" roughness={0.6} />
    </instancedMesh>
  );
}

interface DiceProps {
  animator: SceneAnimator;
  /** my seat's camera azimuth: the die first lies on the viewer's near-right side */
  azimuth: number;
  canRoll?: boolean;
  /** the dice skin of the player whose turn it is; 0 = this game's own die */
  skin?: number;
  /** the skin of whoever threw it: at the start of a match the turn has passed on before the die rests */
  skinOf?: (color: Color) => number;
  /** legacy, unused: taps on the die throw it automatically */
  onRoll?: () => void;
  myColor?: Color | null;
  preroll?: number | null;
  /** increment to throw automatically (Roll button / Space) */
  autoThrow?: number;
  onThrowStart?: () => void;
  onThrow?: (t: DiceThrow | null) => void;
  onDicePose?: (p: number[]) => void;
  subscribeDicePose?: (fn: (color: Color, p: number[]) => void) => () => void;
}

/** a press shorter than this without moving is a tap: the die throws itself */
const TAP_MS = 220;
const TAP_PX = 10;
/** on touch the die floats a little above the finger so it stays visible */
const TOUCH_LIFT_PX = 56;

const HAND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -HOLD_Y);

export function Dice({
  animator,
  azimuth,
  canRoll = false,
  myColor = null,
  preroll = null,
  autoThrow = 0,
  onThrowStart,
  onThrow,
  onDicePose,
  subscribeDicePose,
  skin = 0,
  skinOf,
}: DiceProps) {
  const group = useRef<THREE.Group>(null);
  const pipGroup = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const glow = useRef(0);
  const hovered = useRef(false);
  const body = useRef<THREE.Group>(null);
  const own = useRef<THREE.Group>(null);
  const { gl, camera, scene } = useThree();
  const coat = useMemo(() => new DieCoat(gl, DIE_SIZE, DIE_EDGE_RADIUS, { scene, camera }, false, 1), [gl, scene, camera]);
  useEffect(() => () => coat.dispose(), [coat]);
  const wears = useRef<{ coat: DieCoat; skin: number } | null>(null);
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const interactive = !!onThrow;

  const ctl = useMemo(
    () =>
      new DieController(
        { animator, myColor, azimuth, canRoll, preroll },
        new THREE.Vector3(...fromViewerSpace(diceTown ? townRest() : DIE_REST, azimuth)),
        0.4 + azimuth,
        animator.diceValue,
      ),
    // one die per scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [animator],
  );
  // latest props, read by the controller every frame
  ctl.env.myColor = myColor;
  ctl.env.azimuth = azimuth;
  ctl.env.canRoll = canRoll && interactive;
  ctl.env.preroll = preroll;
  ctl.env.onThrowStart = onThrowStart;
  ctl.env.onThrow = onThrow;
  ctl.env.onDicePose = onDicePose;

  useEffect(() => subscribeDicePose?.((color, p) => ctl.onRemotePose(color, p)), [ctl, subscribeDicePose]);

  // fetch the physics engine early in a real game (not for the decorative preview)
  useEffect(() => {
    if (interactive) loadPhysics().catch(() => undefined);
  }, [interactive]);

  // Roll button / Space
  const lastAuto = useRef(autoThrow);
  useEffect(() => {
    if (autoThrow === lastAuto.current) return;
    lastAuto.current = autoThrow;
    ctl.autoThrow();
  }, [autoThrow, ctl]);

  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#f7f2e8',
        roughness: 0.3,
        clearcoat: 0.8,
        clearcoatRoughness: 0.15,
        sheen: 0.2,
        emissive: new THREE.Color('#ffd27a'),
        emissiveIntensity: 0,
      }),
    [],
  );
  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffe2a0',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  const hitMat = useMemo(
    () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    [],
  );
  useEffect(
    () => () => {
      material.dispose();
      ringMat.dispose();
      hitMat.dispose();
    },
    [material, ringMat, hitMat],
  );

  // ---- pointer → hand ----
  const drag = useRef<{ id: number; x: number; y: number; at: number; moved: number; touch: boolean } | null>(null);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  const handAt = (clientX: number, clientY: number, touch: boolean) => {
    const rect = gl.domElement.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - (touch ? TOUCH_LIFT_PX : 0) - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(HAND_PLANE, hit)) ctl.setHandTarget(hit);
  };

  const endDrag = useRef<(e: PointerEvent) => void>(() => undefined);
  const moveDrag = useRef<(e: PointerEvent) => void>(() => undefined);
  moveDrag.current = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    e.preventDefault();
    d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
    handAt(e.clientX, e.clientY, d.touch);
  };
  endDrag.current = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    const el = gl.domElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
    if (controls) controls.enabled = true;
    document.body.style.cursor = '';
    const tap = performance.now() - d.at < TAP_MS && d.moved < TAP_PX;
    ctl.letGo(tap);
  };
  // stable listener identities for add/removeEventListener
  const onMove = useMemo(() => (e: PointerEvent) => moveDrag.current(e), []);
  const onUp = useMemo(() => (e: PointerEvent) => endDrag.current(e), []);

  useEffect(
    () => () => {
      const el = gl.domElement;
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      if (drag.current && controls) controls.enabled = true;
      document.body.style.cursor = '';
    },
    [gl, onMove, onUp, controls],
  );

  const down = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || drag.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!ctl.pickUp()) return;
    e.stopPropagation();
    const ne = e.nativeEvent;
    ne.preventDefault();
    const el = gl.domElement;
    if (controls) controls.enabled = false;
    try {
      el.setPointerCapture(ne.pointerId);
    } catch {
      /* pointer already gone */
    }
    el.addEventListener('pointermove', onMove, { passive: false });
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    const touch = ne.pointerType !== 'mouse';
    drag.current = { id: ne.pointerId, x: ne.clientX, y: ne.clientY, at: performance.now(), moved: 0, touch };
    document.body.style.cursor = 'grabbing';
    handAt(ne.clientX, ne.clientY, touch);
  };
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hovered.current = true;
    if (!drag.current && ctl.canPickUp()) document.body.style.cursor = 'grab';
  };
  const out = () => {
    hovered.current = false;
    if (!drag.current) document.body.style.cursor = '';
  };

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    ctl.update(state.clock.elapsedTime * 1000, dt);
    if (drag.current && document.body.style.cursor !== 'grabbing') document.body.style.cursor = 'grabbing';
    const flying = ctl.mode === 'flight';
    if (flying && animator.flyingDie && dt > 0) animator.flyingDieVel.subVectors(ctl.pos, g.position).divideScalar(dt);
    else animator.flyingDieVel.set(0, 0, 0);
    animator.flyingDie = flying ? ctl.pos : null;
    g.position.copy(ctl.pos);
    g.quaternion.copy(ctl.quat);
    pipGroup.current?.quaternion.copy(ctl.pip);
    const thrown = animator.dice && skinOf?.(animator.dice.color);
    const wear = thrown ?? (animator.busy && wears.current ? wears.current.skin : skin);
    if (wears.current?.coat !== coat || wears.current.skin !== wear) {
      wears.current = { coat, skin: wear };
      coat.set(wear);
    }
    coat.held = ctl.carried;
    coat.tick(dt);
    if (body.current && own.current) {
      body.current.visible = own.current.visible = coat.cover < 1;
      body.current.scale.setScalar(coat.under);
      own.current.scale.setScalar(coat.under);
    }

    const active = ctl.canPickUp();
    glow.current += ((active ? 1 : 0) - glow.current) * (1 - Math.exp(-dt * 6));
    // hovering a die you may pick up: it lifts a hair, as if the hand were already under it
    if (active && hovered.current) g.position.y += 0.05 + 0.02 * Math.sin(state.clock.elapsedTime * 6);

    const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3);
    material.emissiveIntensity = glow.current * (0.05 + 0.12 * pulse) + (ctl.inHand ? 0.04 : 0);
    const r = ringRef.current;
    if (r) {
      r.visible = glow.current > 0.01;
      r.position.set(ctl.pos.x, surfaceAt(ctl.pos.x, ctl.pos.z) + 0.006, ctl.pos.z);
      r.scale.setScalar(0.95 + 0.1 * pulse);
      ringMat.opacity = glow.current * (0.3 + 0.35 * pulse);
    }
  });

  return (
    <>
      <group ref={group}>
        <group ref={body}>
          <RoundedBox args={[DIE_SIZE, DIE_SIZE, DIE_SIZE]} radius={DIE_EDGE_RADIUS} smoothness={5} castShadow receiveShadow material={material} />
        </group>
        <group ref={pipGroup}>
          <group ref={own}>
            <Pips />
          </group>
          <primitive object={coat.group} />
        </group>
        {interactive && (
          // generous, invisible grab area (fingers are bigger than a die)
          <mesh material={hitMat} onPointerDown={down} onPointerOver={over} onPointerOut={out}>
            <sphereGeometry args={[0.85, 12, 8]} />
          </mesh>
        )}
      </group>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false} material={ringMat}>
        <ringGeometry args={[0.48, 0.6, 48]} />
      </mesh>
    </>
  );
}
