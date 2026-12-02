// Stage-1 dice: two rounded ivory dice with a scripted throw (no physics). On every diceRolled step
// the animator starts a roll; the dice fly in from the roller's side, bounce twice and come to rest
// on the board centre showing exactly the rolled values. Stage 3 swaps this file for physical dice:
// it only reads `animator.dice` / `animator.diceShown` / `animator.diceAz`.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { SgAnimator } from './animator';
import { HALF, PRINT_Y, fromViewer } from './geometry';

export const DIE_SIZE = 0.5;
const GROUND = PRINT_Y + DIE_SIZE / 2;

/** value on each box face, in BoxGeometry group order (+x, -x, +y, -y, +z, -z); opposite faces sum to 7 */
const FACE_VALUES = [3, 4, 1, 6, 2, 5];

/** where the dice rest, in the roller's frame (roller sits on +z) */
const REST: [number, number][] = [
  [-0.45, 1.9],
  [0.48, 1.3],
];
const IDLE_YAW = [0.35, -0.55];

const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
};

function faceTexture(value: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s * 0.4, s * 0.35, s * 0.1, s / 2, s / 2, s * 0.75);
  g.addColorStop(0, '#fffdf6');
  g.addColorStop(1, '#efe6d2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  for (const [x, y] of PIPS[value]) {
    const r = value === 1 ? s * 0.11 : s * 0.075;
    const pg = ctx.createRadialGradient(x * s - r * 0.3, y * s - r * 0.3, r * 0.1, x * s, y * s, r);
    pg.addColorStop(0, value === 1 ? '#7a1010' : '#1c1612');
    pg.addColorStop(1, value === 1 ? '#b3261e' : '#3a2e24');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(x * s, y * s, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** orientation that puts `value` on top (before any yaw) */
function upright(value: number): THREE.Quaternion {
  const q = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  switch (value) {
    case 6:
      return q.setFromAxisAngle(X, Math.PI);
    case 3:
      return q.setFromAxisAngle(Z, Math.PI / 2);
    case 4:
      return q.setFromAxisAngle(Z, -Math.PI / 2);
    case 2:
      return q.setFromAxisAngle(X, -Math.PI / 2);
    case 5:
      return q.setFromAxisAngle(X, Math.PI / 2);
    default:
      return q;
  }
}

function easeOutCubic(u: number) {
  return 1 - (1 - u) ** 3;
}

/** height above the resting height: fall, two shrinking bounces, settle */
function bounceY(u: number, drop: number): number {
  if (u < 0.5) {
    const v = u / 0.5;
    return drop * (1 - v * v);
  }
  if (u < 0.74) {
    const v = (u - 0.5) / 0.24;
    return 0.42 * 4 * v * (1 - v);
  }
  if (u < 0.88) {
    const v = (u - 0.74) / 0.14;
    return 0.12 * 4 * v * (1 - v);
  }
  return 0;
}

interface ThrowPlan {
  id: number;
  start: THREE.Vector3;
  rest: THREE.Vector3;
  final: THREE.Quaternion;
  axis: THREE.Vector3;
  spin: number;
  delay: number;
}

export interface SgDiceProps {
  animator: SgAnimator;
  onClick?: () => void;
}

export function SgDice({ animator, onClick }: SgDiceProps) {
  const geo = useMemo(() => new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, 0.075), []);
  const mats = useMemo(
    () =>
      FACE_VALUES.map(
        (v) => new THREE.MeshPhysicalMaterial({ map: faceTexture(v), roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
      ),
    [],
  );
  useEffect(
    () => () => {
      geo.dispose();
      for (const m of mats) {
        m.map?.dispose();
        m.dispose();
      }
    },
    [geo, mats],
  );

  const dice = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const plans = useRef<ThrowPlan[] | null>(null);
  const tmpQ = useMemo(() => new THREE.Quaternion(), []);
  const yawQ = useMemo(() => new THREE.Quaternion(), []);
  const Y = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const hovered = useRef(false);
  const hoverScale = useRef(1);

  useFrame((st, dt) => {
    const now = st.clock.elapsedTime * 1000;
    const roll = animator.dice;
    const rolling = roll && now < roll.start + roll.ms;
    hoverScale.current += ((hovered.current && !rolling ? 1.06 : 1) - hoverScale.current) * (1 - Math.exp(-dt * 12));

    if (roll && (!plans.current || plans.current[0].id !== roll.id)) {
      plans.current = roll.values.map((v, i) => {
        const [rx, rz] = REST[i];
        const [sx, sz] = [rx * 0.6 + (Math.random() - 0.5) * 0.6, HALF + 1.4];
        const [wx, wz] = fromViewer(sx, sz, roll.az);
        const [ex, ez] = fromViewer(rx + (Math.random() - 0.5) * 0.25, rz + (Math.random() - 0.5) * 0.25, roll.az);
        const yaw = Math.random() * Math.PI * 2;
        const final = new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(upright(v));
        const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.4, Math.random() - 0.5).normalize();
        return {
          id: roll.id,
          start: new THREE.Vector3(wx, GROUND + 2.4 + i * 0.2, wz),
          rest: new THREE.Vector3(ex, GROUND, ez),
          final,
          axis,
          spin: Math.PI * 2 * (2.2 + Math.random()),
          delay: i * 70,
        };
      });
    }

    for (let i = 0; i < 2; i++) {
      const mesh = dice[i].current;
      if (!mesh) continue;
      const plan = plans.current?.[i];
      if (roll && plan) {
        const u = Math.min(1, Math.max(0, (now - roll.start - plan.delay) / (roll.ms - plan.delay)));
        const e = easeOutCubic(u);
        mesh.position.lerpVectors(plan.start, plan.rest, e);
        mesh.position.y = GROUND + bounceY(u, plan.start.y - GROUND);
        tmpQ.setFromAxisAngle(plan.axis, plan.spin * (1 - easeOutCubic(Math.min(1, u / 0.9))));
        mesh.quaternion.copy(tmpQ).multiply(plan.final);
      } else {
        // idle (nothing rolled yet in this session): lie on the centre showing the last values
        const [rx, rz] = REST[i];
        const [wx, wz] = fromViewer(rx, rz, animator.diceAz);
        mesh.position.set(wx, GROUND, wz);
        yawQ.setFromAxisAngle(Y, IDLE_YAW[i] + animator.diceAz);
        mesh.quaternion.copy(yawQ).multiply(upright(animator.diceShown[i]));
      }
      mesh.scale.setScalar(hoverScale.current);
    }
  });

  const handlers = onClick
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 8) return;
          e.stopPropagation();
          onClick();
        },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          hovered.current = true;
          document.body.style.cursor = 'pointer';
        },
        onPointerOut: () => {
          hovered.current = false;
          document.body.style.cursor = '';
        },
      }
    : {};

  return (
    <>
      {dice.map((ref, i) => (
        <mesh key={i} ref={ref} geometry={geo} material={mats} castShadow receiveShadow {...handlers} />
      ))}
    </>
  );
}
