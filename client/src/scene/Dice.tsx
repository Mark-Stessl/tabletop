import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { fromViewerSpace, type Vec3 } from './layout';
import { ROLL_MS, easeOutCubic, type SceneAnimator } from './animator';

export const DIE_SIZE = 0.62;
const H = DIE_SIZE / 2;

/** Face normals in die-local space; opposite faces sum to 7. */
const FACE_NORMAL: Record<number, THREE.Vector3> = {
  1: new THREE.Vector3(0, 1, 0),
  6: new THREE.Vector3(0, -1, 0),
  2: new THREE.Vector3(1, 0, 0),
  5: new THREE.Vector3(-1, 0, 0),
  3: new THREE.Vector3(0, 0, 1),
  4: new THREE.Vector3(0, 0, -1),
};

const D = 0.165;
const PIP_LAYOUT: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-D, -D], [D, D]],
  3: [[-D, -D], [0, 0], [D, D]],
  4: [[-D, -D], [D, -D], [-D, D], [D, D]],
  5: [[-D, -D], [D, -D], [0, 0], [-D, D], [D, D]],
  6: [[-D, -D], [D, -D], [-D, 0], [D, 0], [-D, D], [D, D]],
};

const UP = new THREE.Vector3(0, 1, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/** Orientation that shows `value` on top, turned by `yaw` around the vertical. */
function restQuaternion(value: number, yaw: number, out = new THREE.Quaternion()) {
  out.setFromUnitVectors(FACE_NORMAL[value] ?? UP, UP);
  return out.premultiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, yaw));
}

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
      const n = FACE_NORMAL[v];
      // two tangents on the face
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
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <sphereGeometry args={[0.058, 16, 10]} />
      <meshStandardMaterial color="#141110" roughness={0.6} />
    </instancedMesh>
  );
}

interface DiceProps {
  animator: SceneAnimator;
  /** camera azimuth: the die lies on the viewer's near-right side */
  azimuth: number;
  canRoll?: boolean;
  onRoll?: () => void;
}

const tmpQ = new THREE.Quaternion();
const spinQ = new THREE.Quaternion();
const vA = new THREE.Vector3();
const vB = new THREE.Vector3();

export const DIE_REST: Vec3 = [4.1, H, 7.0];
const DIE_THROW_FROM: Vec3 = [6.4, 1.9, 9.8];

export function Dice({ animator, azimuth, canRoll = false, onRoll }: DiceProps) {
  const group = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const glow = useRef(0);
  const lift = useRef(0);
  const hovered = useRef(false);
  const canRollRef = useRef(canRoll);
  canRollRef.current = canRoll;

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
  useEffect(() => () => {
    material.dispose();
    ringMat.dispose();
  }, [material, ringMat]);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const now = state.clock.elapsedTime * 1000;
    const rest = fromViewerSpace(DIE_REST, azimuth);
    const roll = animator.dice;

    if (roll) {
      const t = Math.min((now - roll.start) / ROLL_MS, 1);
      const from = fromViewerSpace(DIE_THROW_FROM, azimuth);
      vA.set(...from);
      vB.set(...rest);
      g.position.lerpVectors(vA, vB, easeOutCubic(t));
      g.position.y = H + (from[1] - H) * Math.exp(-3.2 * t) * Math.abs(Math.cos(3.4 * Math.PI * t)) * Math.pow(1 - t, 0.3);
      restQuaternion(roll.value, animator.diceYaw, tmpQ);
      spinQ.setFromAxisAngle(roll.axis, roll.spin * Math.pow(1 - t, 3));
      g.quaternion.copy(tmpQ).multiply(spinQ);
    } else {
      g.position.set(...rest);
      g.quaternion.copy(restQuaternion(animator.diceValue, animator.diceYaw, tmpQ));
      // press feedback: a tiny hop while waiting for the server's roll
      const p = (now - animator.dicePressAt) / 260;
      if (p >= 0 && p < 1) g.position.y += 0.18 * Math.sin(Math.PI * p);
    }

    const active = canRollRef.current && !animator.busy && !roll;
    glow.current += ((active ? 1 : 0) - glow.current) * (1 - Math.exp(-dt * 6));
    lift.current += ((active && hovered.current ? 0.12 : 0) - lift.current) * (1 - Math.exp(-dt * 14));
    g.position.y += lift.current;

    const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3);
    material.emissiveIntensity = glow.current * (0.05 + 0.12 * pulse);
    const r = ringRef.current;
    if (r) {
      r.visible = glow.current > 0.01;
      r.position.set(rest[0], 0.006, rest[2]);
      r.scale.setScalar(0.95 + 0.1 * pulse);
      ringMat.opacity = glow.current * (0.3 + 0.35 * pulse);
    }
  });

  const interactive = !!onRoll;
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hovered.current = true;
    if (canRollRef.current && !animator.busy) document.body.style.cursor = 'pointer';
  };
  const out = () => {
    hovered.current = false;
    document.body.style.cursor = '';
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!canRollRef.current || animator.busy || animator.dice) return;
    animator.dicePressAt = animator.time;
    onRoll?.();
  };

  return (
    <>
      <group
        ref={group}
        onPointerOver={interactive ? over : undefined}
        onPointerOut={interactive ? out : undefined}
        onClick={interactive ? click : undefined}
      >
        <RoundedBox args={[DIE_SIZE, DIE_SIZE, DIE_SIZE]} radius={0.085} smoothness={5} castShadow receiveShadow material={material} />
        <Pips />
      </group>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false} material={ringMat}>
        <ringGeometry args={[0.48, 0.6, 48]} />
      </mesh>
    </>
  );
}
