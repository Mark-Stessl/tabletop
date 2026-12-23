import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Color } from '@tabletop/shared';
import { BOARD_TOP, PIECE_COLORS } from './layout';
import { pieceKey, type SceneAnimator } from './animator';
import { cutter } from './seaChart';
import { SeaImpact } from './SeaImpact';
import { ClassicPiece } from './ClassicPiece';
import { mnClassic } from './mnMap';
import { FOOT_RADIUS, HEAD_R, HEAD_Y, PIECE_SCALE } from './pieceShape';

// ---- shared geometry (built once) -------------------------------------------------------------

const ring = new THREE.RingGeometry(0.29, 0.34, 48);
export { HEAD_Y };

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
  /** under a Rettungsring: a lifebuoy lies round the hull */
  ringed?: boolean;
  onSelect?: (piece: number) => void;
}

const tmp = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const knockQ = new THREE.Quaternion();
const knockAxis = new THREE.Vector3();
const knockArm = new THREE.Vector3();
const rollQ = new THREE.Quaternion();
const apex = new THREE.Vector3();
const bodyMid = new THREE.Vector3();
const UP_AXIS = new THREE.Vector3(0, 1, 0);

// ---- knocked over by the flying die (cosmetic: the piece keeps its field) ----------------------
// A tiny rigid-body model: the piece tips about the rim of its foot on the side away from the die.
// Gravity pulls it back below the critical angle and over beyond it; it comes to rest lying on its
// head (or leaning on a neighbour), waits a moment, then a spring stands it back up.
// A glancing hit also sets it rolling: the sideways part of the die's push turns the falling piece
// round its cone apex (foot wider than head), starting as it goes down, slowing on the board and
// bouncing off pieces in the way; standing up, it rolls back onto its field.
// Chain reactions: a piece that rolls into another, or falls hard against it, knocks that one too
// (through animator.pushes), a little weaker each time.

const RIM = FOOT_RADIUS;
/** centre of mass height (the foot is heavy) */
const COM_Y = 0.27;
const GRAV_K = 95;
const HIT_R = 0.64; // die half + foot radius + a little
const LIE_WAIT = 0.6;
/** cone apex distance from the foot centre along the piece axis: where foot rim and head meet */
const APEX = (HEAD_Y * PIECE_SCALE * FOOT_RADIUS) / (FOOT_RADIUS - HEAD_R * PIECE_SCALE);
const ROLL_FRICTION = 2.4;
/** head centre / radius in world units, relative to the tipping rim */
const HEAD_X = -RIM;
const HEAD_H = HEAD_Y * PIECE_SCALE;
const HEAD_RW = HEAD_R * PIECE_SCALE;
/** fully lying: the head touches the board */
const LIE_ANGLE = (() => {
  let a = 0;
  while (a < 2 && -HEAD_X * Math.sin(a) + HEAD_H * Math.cos(a) > HEAD_RW) a += 0.005;
  return a;
})();

interface Knock {
  phase: 'idle' | 'tip' | 'rest' | 'up';
  a: number;
  w: number;
  max: number;
  restFor: number;
  dir: THREE.Vector3;
  /** roll round the apex: angle (rad, about +y), speed, and the speed a full fall reaches */
  psi: number;
  rw: number;
  roll0: number;
  /** the piece it would fall against (null: nothing in the way) */
  blocker: string | null;
  /** how hard it landed against the blocker (0: not yet) */
  impact: number;
  /** hit once per throw */
  hit: boolean;
}

/** pieces touch when their body axes (on the board plane) come closer than this */
const TOUCH = 0.46;

/** distance between segments p1-p2 and q1-q2 on the board plane, and the parameter on q */
function segDist(p1x: number, p1z: number, p2x: number, p2z: number, q1x: number, q1z: number, q2x: number, q2z: number) {
  const pt = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const ex = bx - ax;
    const ez = bz - az;
    const l = ex * ex + ez * ez;
    const t = l > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / l)) : 0;
    return Math.hypot(px - ax - ex * t, pz - az - ez * t);
  };
  // the segments are short and never cross without one end coming close first: ends suffice,
  // sampled along p as well
  let d = Infinity;
  for (let i = 0; i <= 4; i++) {
    const u = i / 4;
    d = Math.min(d, pt(p1x + (p2x - p1x) * u, p1z + (p2z - p1z) * u, q1x, q1z, q2x, q2z));
  }
  return Math.min(d, pt(q1x, q1z, p1x, p1z, p2x, p2z), pt(q2x, q2z, p1x, p1z, p2x, p2z));
}

/** energy kept when one piece knocks the next */
const CHAIN = 0.8;

/** steepest tilt before the head touches a piece standing in the way (or LIE_ANGLE), and that piece */
function maxTilt(self: THREE.Vector3, dir: THREE.Vector3, others: Map<string, THREE.Vector3>): [number, string | null] {
  let room = Infinity;
  let by: string | null = null;
  for (const [key, o] of others) {
    if (o === self) continue;
    const dx = o.x - self.x;
    const dz = o.z - self.z;
    const f = dx * dir.x + dz * dir.z;
    const side = Math.abs(dx * dir.z - dz * dir.x);
    if (f > 0 && f < room && side < 0.42 && Math.abs(o.y - self.y) < 0.5) {
      room = f;
      by = key;
    }
  }
  if (!by) return [LIE_ANGLE, null];
  // the head's outer side must stay clear of the neighbour's head
  const clear = room - RIM - HEAD_RW * 2 - 0.01;
  let a = 0;
  while (a < LIE_ANGLE && HEAD_X * Math.cos(a) + HEAD_H * Math.sin(a) + HEAD_RW < clear) a += 0.005;
  return [Math.max(0.12, a), by];
}

/** tip speed a push of normal speed vn / sideways speed vt gives */
const tipSpeed = (vn: number, vt: number) => Math.min(11, 1.2 + vn * 0.8 + vt * 0.15);
/** tip speed that topples a piece (below it only wobbles): energy over the critical angle */
const TOPPLE_W = Math.sqrt(2 * GRAV_K * (Math.hypot(RIM, COM_Y) - COM_Y)) * 1.05;

/**
 * Knocks the piece at `pos` from contact point (px, pz) by a hitter moving at (vx, vz): the push
 * along the line contact -> piece tips it over, the sideways part drags it a little and makes it roll.
 */
function strike(k: Knock, pos: THREE.Vector3, others: Map<string, THREE.Vector3>, px: number, pz: number, vx: number, vz: number) {
  const dx = pos.x - px;
  const dz = pos.z - pz;
  const d = Math.hypot(dx, dz);
  const nx = d > 1e-4 ? dx / d : 1;
  const nz = d > 1e-4 ? dz / d : 0;
  const along = vx * nx + vz * nz;
  const vn = Math.max(0, along);
  const tx = vx - along * nx;
  const tz = vz - along * nz;
  const vt = Math.hypot(tx, tz);
  k.dir.set(nx + tx * 0.08, 0, nz + tz * 0.08).normalize();
  [k.max, k.blocker] = maxTilt(pos, k.dir, others);
  k.impact = 0;
  k.phase = 'tip';
  k.w = Math.max(k.w, tipSpeed(vn, vt));
  // the foot swings the way the hitter slid past; the apex lies ahead along dir
  const side = k.dir.x * tz - k.dir.z * tx;
  k.roll0 = k.max >= LIE_ANGLE - 1e-6 ? Math.sign(side) * Math.min(2.4, vt * 0.32) : 0;
}

/** advances the tilt by dt; returns the angle */
function stepKnock(k: Knock, dt: number): number {
  const h = Math.min(dt, 1 / 30) / 4;
  for (let i = 0; i < 4; i++) {
    if (k.phase === 'tip') {
      // gravity about the rim: back towards upright below the critical angle, over beyond it
      k.w += GRAV_K * (COM_Y * Math.sin(k.a) - RIM * Math.cos(k.a)) * h - k.w * 0.6 * h;
      // the sideways push turns it more the further it is down (a standing piece cannot roll)
      const down = Math.max(0, k.a) / LIE_ANGLE;
      k.rw = k.roll0 * down * down;
      k.psi += k.rw * h;
    } else if (k.phase === 'up') {
      k.w += (-120 * k.a - 14 * k.w) * h;
      // rolls back onto its field while it rises
      k.rw += (-110 * k.psi - 21 * k.rw) * h;
      k.psi += k.rw * h;
    } else if (k.phase === 'rest') {
      // rolls on, slowing down on the board, then lies still a moment
      k.psi += k.rw * h;
      k.rw *= Math.exp(-ROLL_FRICTION * h);
      if (Math.abs(k.rw) > 0.15) k.restFor = 0;
      k.restFor += h;
      if (k.restFor > LIE_WAIT) k.phase = 'up';
      continue;
    }
    k.a += k.w * h;
    if (k.a >= k.max) {
      // landed on its head / against the neighbour: a small bounce, then it lies still
      k.a = k.max;
      if (k.max < LIE_ANGLE - 1e-6 && k.impact === 0) k.impact = k.w;
      k.w = k.w > 1.2 ? -k.w * 0.22 : 0;
      if (k.w === 0) {
        k.phase = 'rest';
        k.restFor = 0;
        // leaning on a neighbour: it cannot roll on
        if (k.max < LIE_ANGLE - 1e-6) k.rw = 0;
      }
    } else if (k.a <= 0) {
      // back on its foot: a little clack, then still
      k.a = 0;
      k.w = k.w < -0.8 ? -k.w * 0.25 : 0;
      if (k.w === 0) {
        if (Math.abs(k.psi) < 0.01) {
          k.phase = 'idle';
          k.psi = k.rw = 0;
        } else k.phase = 'up';
      }
    }
  }
  return k.a;
}

export function Piece(props: PieceProps) {
  return mnClassic() ? <ClassicPiece {...props} /> : <Cutter {...props} />;
}

/** the Rettungsring: orange with four cream bands, shared by every protected boat */
const lifeRing = new THREE.TorusGeometry(0.27, 0.04, 10, 40);
const lifeBand = new THREE.TorusGeometry(0.27, 0.043, 10, 8, Math.PI / 7);

function Lifebuoy() {
  return (
    <>
      <mesh geometry={lifeRing} raycast={() => {}}>
        <meshStandardMaterial color="#f0801f" roughness={0.45} emissive="#f0801f" emissiveIntensity={0.25} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} geometry={lifeBand} rotation={[0, 0, (i * Math.PI) / 2 + 0.55]} raycast={() => {}}>
          <meshStandardMaterial color="#fff2ca" roughness={0.45} />
        </mesh>
      ))}
    </>
  );
}

const foam = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
const WAKE = 9;
const wakeAt = new THREE.Vector3();
const wakeSpot = new THREE.Object3D();

/** flecks of foam where the boat has just been */
function Wake({ animator, pieceKey }: { animator: SceneAnimator; pieceKey: string }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useFrame(() => {
    const m = mesh.current!;
    let shown = 0;
    for (let i = 1; i <= WAKE; i++) {
      if (!animator.wakePoint(pieceKey, i * 55, wakeAt)) continue;
      const size = 0.15 * (1 - i / (WAKE + 2));
      wakeSpot.position.set(wakeAt.x, BOARD_TOP + 0.014, wakeAt.z);
      // two lines spreading out, like the wash of a small boat
      wakeSpot.position.x += Math.sin(i * 2.4) * 0.012 * i;
      wakeSpot.position.z += Math.cos(i * 2.4) * 0.012 * i;
      wakeSpot.scale.set(size, 1, size);
      wakeSpot.updateMatrix();
      m.setMatrixAt(shown++, wakeSpot.matrix);
    }
    m.count = shown;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[foam, undefined, WAKE]} frustumCulled={false} raycast={() => {}}>
      <meshBasicMaterial color="#e9fdff" transparent opacity={0.55} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}

function Cutter({ color, index, animator, legal = false, dimmed = false, ringed = false, onSelect }: PieceProps) {
  const lifebuoy = useRef<THREE.Group>(null);
  const boat = useMemo(() => cutter(color), [color]);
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
  const knock = useRef<Knock>({ phase: 'idle', a: 0, w: 0, max: LIE_ANGLE, restFor: 0, dir: new THREE.Vector3(), psi: 0, rw: 0, roll0: 0, blocker: null, impact: 0, hit: false });
  // the bow points the way of travel, from the first frame on
  const baseQ = useMemo(() => animator.restTurn(color, index, new THREE.Quaternion()), [animator, color, index]);
  const restQ = useMemo(() => new THREE.Quaternion(), []);
  const dimmedRef = useRef(dimmed);
  dimmedRef.current = dimmed;

  const base = useMemo(() => new THREE.Color(PIECE_COLORS[color]), [color]);
  const light = useMemo(() => base.clone().lerp(WARM_WHITE, 0.5), [base]);
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.22,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        // whitened tint: reads as a soft light on the glossy piece when it glows
        emissive: base.clone(),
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
      new THREE.Vector3(...animator.restPosition(color, index)),
    [animator, key, color, index],
  );
  useEffect(() => {
    animator.positions.set(key, pos);
    return () => {
      if (animator.positions.get(key) === pos) animator.positions.delete(key);
      animator.bodies.delete(key);
    };
  }, [animator, key, pos]);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    if (!animator.tweenPosition(key, pos)) {
      tmp.set(...animator.restPosition(color, index));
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
    // the lifebuoy goes on once the boat has arrived
    if (lifebuoy.current) lifebuoy.current.visible = !animator.tweens.has(key);
    // knocked over / tumbling while animated; eases back upright if an animation is cut short
    if (animator.tweenOrientation(key, tmpQ)) baseQ.copy(tmpQ);
    else baseQ.slerp(animator.restTurn(color, index, restQ), 1 - Math.exp(-dt * 12));
    g.quaternion.copy(baseQ);

    // the flying die hits this piece: it tips about its foot rim, away from the die
    const k = knock.current;
    const die = animator.flyingDie;
    if (!die) k.hit = false;
    if (animator.tweens.has(key) || still) {
      k.phase = 'idle';
      k.a = k.w = k.psi = k.rw = 0;
    } else {
      const push = animator.pushes.get(key);
      if (push) animator.pushes.delete(key);
      if (die && !k.hit) {
        const d = Math.hypot(pos.x - die.x, pos.z - die.z);
        if (d < HIT_R && die.y < pos.y + PIECE_SCALE * 0.85) {
          k.hit = true;
          const v = animator.flyingDieVel;
          strike(k, pos, animator.positions, die.x, die.z, v.x, v.z);
        }
      }
      // knocked by another piece: only a standing (or barely wobbling) piece reacts
      if (push && (k.phase === 'idle' || (k.phase === 'tip' && k.a < 0.4))) strike(k, pos, animator.positions, push.x, push.z, push.vx, push.vz);
    }
    const fx0 = g.position.x;
    const fz0 = g.position.z;
    let body = animator.bodies.get(key);
    if (!body) animator.bodies.set(key, (body = { fx: fx0, fz: fz0, hx: fx0, hz: fz0 }));
    if (k.phase !== 'idle') {
      const a0 = k.a;
      const psi0 = k.psi;
      let a = stepKnock(k, dt);
      if (k.impact > 0 && k.blocker) {
        // fell against a neighbour: the head pushes it along; if that topples it, fall on after it
        const v = k.impact * HEAD_H * CHAIN;
        const o = animator.bodies.get(k.blocker);
        if (o) {
          animator.pushes.set(k.blocker, { x: o.fx - k.dir.x * 0.4, z: o.fz - k.dir.z * 0.4, vx: k.dir.x * v, vz: k.dir.z * v });
          if (tipSpeed(v, 0) > TOPPLE_W) {
            const others = new Map([...animator.positions].filter(([kk]) => kk !== k.blocker));
            [k.max, k.blocker] = maxTilt(pos, k.dir, others);
            k.phase = 'tip';
            k.w = Math.max(k.w, k.impact * 0.45);
            a = k.a;
          }
        }
        k.impact = -1;
      }
      const foot = tmp.copy(g.position);
      const placed = () => {
        // tip about the foot rim on the falling side, then roll round the apex on the board
        knockAxis.set(k.dir.z, 0, -k.dir.x);
        knockQ.setFromAxisAngle(knockAxis, a);
        knockArm.copy(k.dir).multiplyScalar(-RIM).applyQuaternion(knockQ);
        g.position.copy(foot).addScaledVector(k.dir, RIM).add(knockArm);
        apex.set(0, APEX, 0).applyQuaternion(knockQ).add(g.position);
        apex.y = g.position.y;
        rollQ.setFromAxisAngle(UP_AXIS, k.psi);
        g.position.sub(apex).applyQuaternion(rollQ).add(apex);
        g.quaternion.copy(baseQ).premultiply(knockQ).premultiply(rollQ);
        bodyMid.set(0, HEAD_H, 0).applyQuaternion(g.quaternion).add(g.position);
      };
      placed();
      if (k.phase === 'tip' || k.phase === 'rest') {
        // the body (foot -> head) must not pass through another piece as it is right now
        for (const [ok, o] of animator.bodies) {
          if (ok === key) continue;
          const d = segDist(g.position.x, g.position.z, bodyMid.x, bodyMid.z, o.fx, o.fz, o.hx, o.hz);
          if (d >= TOUCH) continue;
          // only a contact that got closer this frame counts (no sticking once apart)
          const before = segDist(body.fx, body.fz, body.hx, body.hz, o.fx, o.fz, o.hx, o.hz);
          if (d >= before - 1e-5) continue;
          const standing = Math.hypot(o.hx - o.fx, o.hz - o.fz) < 0.2;
          // speed of the touching part: the tilt (along dir) plus the roll round the apex (w x r)
          const cx = (g.position.x + bodyMid.x) / 2;
          const cz = (g.position.z + bodyMid.z) / 2;
          const tilt = Math.abs(k.w) * HEAD_H * 0.6;
          const vx = k.dir.x * tilt + k.rw * (cz - apex.z);
          const vz = k.dir.z * tilt - k.rw * (cx - apex.x);
          if (standing) animator.pushes.set(ok, { x: cx, z: cz, vx: vx * CHAIN * 1.4, vz: vz * CHAIN * 1.4 });
          // stop where it touched: falling, it leans there; rolling, it bounces back
          k.psi = psi0;
          k.rw *= -0.3;
          k.roll0 *= -0.3;
          if (k.phase === 'tip' && a > a0) {
            a = k.a = a0;
            k.max = Math.max(0.12, a0);
            k.w = 0;
            k.phase = 'rest';
            k.restFor = 0;
          }
          placed();
          break;
        }
      }
    }
    body.fx = g.position.x;
    body.fz = g.position.z;
    body.hx = k.phase === 'idle' ? g.position.x : bodyMid.x;
    body.hz = k.phase === 'idle' ? g.position.z : bodyMid.z;
    const sq = animator.tweenSquash(key);
    const wide = PIECE_SCALE / Math.sqrt(sq);
    g.scale.set(wide, PIECE_SCALE * sq, wide);

    material.color.set(0xffffff).lerp(DIM_TO, 0.42 * dim.current);
    // fallback when another piece cannot fly clear of this one: briefly see-through
    const alpha = animator.ghostAlpha(key);
    const ghosted = alpha < 0.999;
    if (material.transparent !== ghosted) {
      material.transparent = ghosted;
      material.depthWrite = !ghosted;
      material.needsUpdate = true;
    }
    material.opacity = ghosted ? alpha : 1;
    material.emissiveIntensity = 0.22 + glow.current * (0.16 + 0.14 * pulse) + (hovered ? 0.12 : 0);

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
        <mesh geometry={boat} material={material} castShadow receiveShadow />
        {ringed && (
          <group ref={lifebuoy} position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, -0.48]}>
            <Lifebuoy />
          </group>
        )}
      </group>
      <mesh ref={haloRef} geometry={haloPlane} material={haloMat} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={1} />
      <mesh ref={ringRef} geometry={ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={2} />
      <mesh ref={markerRef} geometry={marker} material={markerMat} visible={false} renderOrder={3} />
      <SeaImpact animator={animator} pieceKey={key} />
      <Wake animator={animator} pieceKey={key} />
    </>
  );
}

