// Dice on the plaza tray. The current player grabs both dice with the pointer (only while the
// central dice lock allows it), shakes them in the hand and lets go to throw; a tap throws at once.
// The host fixes the values; the flight is acted out on every client over the authoritative
// DICE_ROLLING phase (bounces, tumbling, settling on the rolled faces), so all screens agree.
// Starting order: every contender has one die in front of their money tray.
// shortcut: scripted tumble instead of rigid-body physics (dice2 is tied to Stadtgold's geometry);
// upgrade by giving dice2/physics.ts a configurable collider set.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bauland } from '@tabletop/shared';
import { DICE_TRAY, TRAY_HALF_X, TRAY_HALF_Z, inward, trayFrame } from './layout';
import type { BlView } from './view';
import { play } from '../../audio/sound';
import { sendBlDicePose, subscribeBlDicePose } from '../../net/blLink';

const SIZE = 2.4;
const HALF = SIZE / 2;
const HOLD_Y = 7;
const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
};
/** value on each box face in BoxGeometry group order (+x −x +y −y +z −z) */
const FACE_VALUES = [2, 5, 1, 6, 3, 4];
const NORMALS = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
];
const UP = new THREE.Vector3(0, 1, 0);

function faceTexture(value: number): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fbf6ea';
  ctx.fillRect(0, 0, s, s);
  for (const [x, y] of PIPS[value]!) {
    ctx.fillStyle = value === 1 ? '#b3261e' : '#1c1612';
    ctx.beginPath();
    ctx.arc(x * s, y * s, value === 1 ? s * 0.11 : s * 0.075, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const geo = new RoundedBoxGeometry(SIZE, SIZE, SIZE, 4, 0.32);
let faceMats: THREE.MeshPhysicalMaterial[] | null = null;
const getMats = () =>
  (faceMats ??= FACE_VALUES.map(
    (v) => new THREE.MeshPhysicalMaterial({ map: faceTexture(v), roughness: 0.3, clearcoat: 0.6, emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0 }),
  ));

/** orientation showing `value` on top, turned by `yaw` */
export function restQuat(value: number, yaw: number): THREE.Quaternion {
  const n = NORMALS[FACE_VALUES.indexOf(value)]!;
  const q = new THREE.Quaternion().setFromUnitVectors(n, UP);
  return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(q);
}

/** deterministic pseudo random 0..1 from a seed */
const rnd = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

interface Rest {
  pos: THREE.Vector3;
  yaw: number;
}
function restFor(rollId: number, k: number): Rest {
  const x = (rnd(rollId * 7 + k) * 2 - 1) * (TRAY_HALF_X - 3) * 0.8 + (k === 0 ? -3 : 3);
  const z = (rnd(rollId * 13 + k * 3) * 2 - 1) * (TRAY_HALF_Z - 3);
  return { pos: new THREE.Vector3(DICE_TRAY.x + x, HALF + 0.6, DICE_TRAY.z + z), yaw: rnd(rollId * 3 + k) * Math.PI * 2 };
}

/** pose of a die thrown from `from` to `rest` at progress u (0..1); writes pos/quat */
function flight(u: number, from: THREE.Vector3, rest: Rest, value: number, seed: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
  const e = Math.min(1, u / 0.8);
  pos.lerpVectors(from, rest.pos, 1 - Math.pow(1 - e, 2));
  // falling arc then three shrinking bounces
  const fall = Math.max(0, 1 - e / 0.35);
  const b = e < 0.35 ? 0 : Math.abs(Math.sin(((e - 0.35) / 0.65) * Math.PI * 3)) * (1 - (e - 0.35) / 0.65) * 3;
  pos.y = rest.pos.y + fall * fall * (from.y - rest.pos.y) + b;
  const final = restQuat(value, rest.yaw);
  const axis = new THREE.Vector3(rnd(seed) - 0.5, rnd(seed + 1) - 0.5, rnd(seed + 2) - 0.5).normalize();
  const spin = new THREE.Quaternion().setFromAxisAngle(axis, (1 - e) * (1 - e) * 14);
  quat.copy(final).premultiply(spin);
}

export interface BlDiceProps {
  view: BlView;
  onGrab: () => void;
  onThrow: () => void;
  onOrderThrow: () => void;
}

export function BlDice({ view, onGrab, onThrow, onOrderThrow }: BlDiceProps) {
  const { gl, camera } = useThree();
  const dice = useRef<(THREE.Mesh | null)[]>([]);
  const orderDice = useRef<(THREE.Mesh | null)[]>([]);
  const ring = useRef<THREE.Mesh>(null);
  const hand = useRef(new THREE.Vector3(DICE_TRAY.x, HOLD_Y, DICE_TRAY.z + TRAY_HALF_Z));
  const remoteHand = useRef<THREE.Vector3 | null>(null);
  const releasePos = useRef(hand.current.clone());
  const dragging = useRef(false);
  const shownRoll = useRef(-1);
  const poseSentAt = useRef(0);
  const orderAnim = useRef(new Map<string, number>());
  const mats = useMemo(getMats, []);

  // others' hands (x, z of the shaking dice)
  useEffect(
    () =>
      subscribeBlDicePose((id, p) => {
        if (id !== view.myId && p.length >= 2) remoteHand.current = new THREE.Vector3(p[0], HOLD_Y, p[1]);
      }),
    [view],
  );
  useEffect(
    () =>
      view.onEvents((events) => {
        for (const e of events) {
          if (e.type === 'orderRolled') orderAnim.current.set(e.player, performance.now());
          if (e.type === 'diceGrabbed') remoteHand.current = null;
        }
      }),
    [view],
  );

  // pointer → hand on a horizontal plane
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -HOLD_Y), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  useEffect(() => {
    const el = gl.domElement;
    const move = (e: PointerEvent) => {
      if (!dragging.current) return;
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = new THREE.Vector3();
      if (ray.ray.intersectPlane(plane, hit)) {
        hit.x = THREE.MathUtils.clamp(hit.x, DICE_TRAY.x - TRAY_HALF_X, DICE_TRAY.x + TRAY_HALF_X);
        hit.z = THREE.MathUtils.clamp(hit.z, DICE_TRAY.z - TRAY_HALF_Z, DICE_TRAY.z + TRAY_HALF_Z);
        hand.current.copy(hit);
      }
    };
    const up = () => {
      if (!dragging.current) return;
      dragging.current = false;
      document.body.style.cursor = '';
      releasePos.current.copy(hand.current);
      onThrowRef.current();
    };
    el.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [gl, camera, plane, ray, ndc]);
  const onThrowRef = useRef(onThrow);
  onThrowRef.current = onThrow;

  const down = (e: ThreeEvent<PointerEvent>) => {
    const g = view.game;
    if (!g || !view.myId || !bauland.diceUnlockedFor(g, view.myId)) return;
    e.stopPropagation();
    dragging.current = true;
    document.body.style.cursor = 'grabbing';
    onGrab();
  };
  const orderDown = (id: string) => (e: ThreeEvent<PointerEvent>) => {
    const g = view.game;
    if (!g || id !== view.myId || !bauland.orderDieUnlockedFor(g, id)) return;
    e.stopPropagation();
    onOrderThrow();
  };

  const tmpQ = useMemo(() => new THREE.Quaternion(), []);
  useFrame((st, dt) => {
    const g = view.game;
    const t = st.clock.elapsedTime;
    const unlocked = !!g && !!view.myId && bauland.diceUnlockedFor(g, view.myId);
    const holding = !!g && g.phase === 'HOLDING_DICE';
    const rolling = !!g && g.phase === 'DICE_ROLLING' && !!g.dice;
    // remember where the dice leave the hand
    if (holding) releasePos.current.copy(g!.holder === view.myId ? hand.current : (remoteHand.current ?? hand.current));
    if (dragging.current && performance.now() - poseSentAt.current > 85) {
      poseSentAt.current = performance.now();
      sendBlDicePose([Math.round(hand.current.x * 100) / 100, Math.round(hand.current.z * 100) / 100]);
    }
    for (let k = 0; k < 2; k++) {
      const m = dice.current[k];
      if (!m) continue;
      const values = g?.dice ?? [5, 2];
      const rollId = g?.rollId ?? 0;
      if (holding || dragging.current) {
        const h = g?.holder === view.myId || dragging.current ? hand.current : (remoteHand.current ?? hand.current);
        m.position.set(h.x + (k ? 1.5 : -1.5), h.y + Math.sin(t * 22 + k) * 0.35, h.z + Math.cos(t * 19 + k) * 0.3);
        m.rotation.set(t * 6 + k, t * 5, t * 4);
        if (Math.random() < dt * 6) play('diceHand', { strength: 0.5 });
      } else if (rolling) {
        const u = view.phaseProgress();
        flight(u, releasePos.current, restFor(rollId, k), values[k]!, rollId * 5 + k, m.position, tmpQ);
        m.quaternion.copy(tmpQ);
        if (shownRoll.current !== rollId && u > 0.3) {
          shownRoll.current = rollId;
          play('diceHit', { strength: 0.8 });
        }
      } else {
        const r = restFor(rollId, k);
        m.position.copy(r.pos);
        m.quaternion.copy(restQuat(values[k]!, r.yaw));
      }
      const glow = unlocked ? 0.12 + 0.1 * Math.sin(t * 3) : 0;
      for (const mat of mats) mat.emissiveIntensity = glow;
    }
    if (ring.current) ring.current.visible = unlocked;

    // starting order dice
    const so = g?.phase === 'STARTING_ORDER' ? g.startOrder : null;
    const ids = g ? g.players.map((p) => p.id) : [];
    ids.forEach((id, k) => {
      const m = orderDice.current[k];
      if (!m) return;
      const contender = !!so && bauland.orderContenders(g!).includes(id);
      m.visible = !!so && (contender || so.rolls[id] != null);
      if (!m.visible) return;
      const { pos } = trayFrame(view.seatOf.get(id) ?? k);
      const side = (view.seatOf.get(id) ?? k) % 4;
      const base = pos.clone().addScaledVector(inward(side), 6).setY(HALF + 0.1);
      const v = so!.rolls[id];
      const started = orderAnim.current.get(id);
      const u = started !== undefined ? (performance.now() - started) / 1400 : 1;
      if (v != null && u < 1) {
        flight(u, base.clone().setY(HOLD_Y), { pos: base, yaw: 0.4 }, v, k * 31, m.position, tmpQ);
        m.quaternion.copy(tmpQ);
      } else {
        m.position.copy(base);
        if (v != null) m.quaternion.copy(restQuat(v, 0.4));
        else m.rotation.set(0.3, t * 0.8, 0.2);
        if (v == null && id === view.myId) m.position.y += 0.4 + Math.sin(t * 4) * 0.3;
      }
    });
  });

  const maxPlayers = 8;
  return (
    <group>
      {/* felt tray */}
      <mesh position={[DICE_TRAY.x, 0.3, DICE_TRAY.z]} receiveShadow>
        <boxGeometry args={[TRAY_HALF_X * 2 + 1.2, 0.6, TRAY_HALF_Z * 2 + 1.2]} />
        <meshStandardMaterial color="#5a3b22" roughness={0.6} />
      </mesh>
      <mesh position={[DICE_TRAY.x, 0.62, DICE_TRAY.z]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[TRAY_HALF_X * 2, TRAY_HALF_Z * 2]} />
        <meshStandardMaterial color="#1f5a3a" roughness={0.95} />
      </mesh>
      <mesh ref={ring} position={[DICE_TRAY.x, 0.66, DICE_TRAY.z]} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[TRAY_HALF_X - 0.6, TRAY_HALF_X, 48]} />
        <meshBasicMaterial color="#ffe08a" transparent opacity={0.6} toneMapped={false} />
      </mesh>
      {[0, 1].map((k) => (
        <mesh
          key={k}
          ref={(el) => void (dice.current[k] = el)}
          geometry={geo}
          material={mats}
          castShadow
          onPointerDown={down}
          onPointerOver={() => {
            const g = view.game;
            if (g && view.myId && bauland.diceUnlockedFor(g, view.myId)) document.body.style.cursor = 'grab';
          }}
          onPointerOut={() => !dragging.current && (document.body.style.cursor = '')}
        />
      ))}
      {Array.from({ length: maxPlayers }, (_, k) => (
        <mesh
          key={`o${k}`}
          ref={(el) => void (orderDice.current[k] = el)}
          geometry={geo}
          material={mats}
          castShadow
          visible={false}
          onPointerDown={(e) => {
            const id = view.game?.players[k]?.id;
            if (id) orderDown(id)(e);
          }}
        />
      ))}
    </group>
  );
}
