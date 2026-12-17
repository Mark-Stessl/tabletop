// 3D Farbblitz table (metres, y up). Pure view of the player's game view: the round table
// (models/farbblitz.glb, assets/farbblitz.py), your own fan of cards held in front of the camera,
// the other players' hands holding their card backs round the table with name plates, the draw
// pile and the discard pile in the middle, a ring of arrows that turns the way play goes, a glow
// at the edge in front of whoever's turn it is, and a big bold indicator over the piles when an
// action card is played. Cards fly between hands and piles.

import { LOW_POWER, SCENE_DPR } from '../quality';
import { AdaptiveQuality } from '../AdaptiveQuality';
import { Exposure } from '../Exposure';
import { PreviewWarmup, SceneReady } from '../SceneReady';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, OrbitControls, useGLTF } from '@react-three/drei';
import { farbblitz } from '@tabletop/shared';
import { tableGeometry, tableMaterials } from './tableLook';
import modelUrl from './models/farbblitz.glb?url';
import roomUrl from './models/livingroom.glb?url';
import charUrl from './models/fbchar.glb?url';
import handsUrl from './models/fbhands.glb?url';
import { play } from '../../audio/sound';
import { plateOnScreen } from '../onScreen';
import { ShadowThrottle } from '../ShadowThrottle';
import { backTexture, CARD_HEX, COLOR_LABEL, faceTexture } from './cardArt';
import { TableIndicators } from './Indicators';

type Card = farbblitz.Card;
type View = farbblitz.View;
type GameEvent = farbblitz.GameEvent;

/** where the wild card being placed is (the played flight starts there) */
let wildPose: { id: number; pos: THREE.Vector3; quat: THREE.Quaternion; s: number } | null = null;

export interface FbSceneProps {
  /** the scene has loaded and drawn its first frames */
  onReady?: () => void;
  game: View;
  events: GameEvent[];
  /** game.seq the events belong to */
  eventsSeq: number;
  myId: string | null;
  /** ids of my cards I may play right now */
  playable: ReadonlySet<number>;
  onPlay: (card: Card) => void;
  onDraw: () => void;
  /** the draw pile can be clicked */
  canDraw: boolean;
  /** a wild card I am placing: it lies on the pile and the colours pop out of it */
  wild: Card | null;
  onPickColor: (color: farbblitz.FbColor) => void;
}

// ---------- dimensions ----------
export const CARD_W = 0.063;
export const CARD_H = 0.088;
const FELT_Y = 0.7445;
/** opponents' fans: distance from the centre and height */
const SEAT_R = 0.86;
const FAN_Y = 0.95;
/** the cards in the middle are bigger, so they read well from the seats */
/** the piles in the middle; on a narrow (phone) screen the table is far away, so they lie a lot bigger to stay readable */
const NARROW = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 640px)').matches;
const PILE_S = NARROW ? 2.3 : 1.6;
const DRAW_POS = new THREE.Vector3(NARROW ? -0.15 : -0.13, FELT_Y, 0.03);
const DISCARD_POS = new THREE.Vector3(NARROW ? 0.14 : 0.12, FELT_Y, 0.01);
/** my fan, in camera space */
const MY_FAN = new THREE.Vector3(0, -0.13, -0.45);
const MY_R = 0.2;

/** seat k places after me (k = 0: me), clockwise seen from above; the next player sits on my left */
function seatXZ(k: number, n: number, r = SEAT_R): [number, number] {
  const a = (k * Math.PI * 2) / n;
  return [-Math.sin(a) * r, Math.cos(a) * r];
}

// ---------- card mesh ----------
const CARD_R = 0.0072;
function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
}
/** uvs that stretch the card art over the card outline */
function cardUv(g: THREE.BufferGeometry) {
  const pos = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / CARD_W + 0.5, pos.getY(i) / CARD_H + 0.5);
  return g;
}
const cardShape = roundedRect(CARD_W / 2, CARD_H / 2, CARD_R);
// smooth round corners (many curve segments)
const cardGeo = cardUv(new THREE.ShapeGeometry(cardShape, 12));

const mats = new Map<string, THREE.MeshStandardMaterial>();
function cardMat(tex: THREE.Texture, key: string, dim = false): THREE.MeshStandardMaterial {
  const k = `${key}:${dim}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0, color: dim ? '#8a8a8a' : '#ffffff' });
    mats.set(k, m);
  }
  return m;
}
/** Gnadenlos deck look; set from the game on every render of the scene (only one game shows at a time) */
let harshDeck = false;
const faceMat = (c: Card, dim = false) => cardMat(faceTexture(c, harshDeck), `f${c.color}${c.kind}${c.n}${harshDeck ? 'h' : ''}`, dim);
const backMat = () => cardMat(backTexture(), 'back');

/** a two-sided card: front faces +z, back faces -z */
function CardMesh({ card, dim = false, shadow = true }: { card: Card | null; dim?: boolean; shadow?: boolean }) {
  return (
    <>
      <mesh geometry={cardGeo} material={card ? faceMat(card, dim) : backMat()} position={[0, 0, 0.0002]} castShadow={shadow} />
      <mesh geometry={cardGeo} material={backMat()} rotation={[0, Math.PI, 0]} position={[0, 0, -0.0002]} castShadow={shadow} />
    </>
  );
}

// ---------- table + room ----------
interface Model {
  nodes: Record<string, THREE.Mesh>;
}
const skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7 });

function Table() {
  const { nodes } = useGLTF(modelUrl) as unknown as Model;
  // the glb has no normals: the materials shade flat (without it the felt renders black)
  const m = tableMaterials();
  return (
    <group>
      <mesh geometry={tableGeometry(nodes.fb_table!.geometry, false)} material={m.wood} castShadow receiveShadow />
      <mesh geometry={tableGeometry(nodes.fb_felt!.geometry, true)} material={m.felt} receiveShadow />
    </group>
  );
}

// the living room around the table (models/livingroom.glb, assets/livingroom.py)
const roomShellMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
const roomFurnMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
const roomGlassMat = new THREE.MeshPhysicalMaterial({ color: '#d8e8ff', transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
const roomOutMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const roomGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const chairMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 });
const cushionMats = new Map<string, THREE.MeshStandardMaterial>();
const cushionMat = (color: string) => {
  let m = cushionMats.get(color);
  if (!m) cushionMats.set(color, (m = new THREE.MeshStandardMaterial({ vertexColors: true, color, roughness: 0.9 })));
  return m;
};

function LivingRoom({ seats }: { seats: string[] }) {
  const { nodes: r } = useGLTF(roomUrl) as unknown as Model;
  const n = seats.length;
  // the room surrounds the camera: never cull it as a whole
  return (
    <group>
      <mesh geometry={r.lr_shell!.geometry} material={roomShellMat} receiveShadow frustumCulled={false} />
      <mesh geometry={r.lr_furn!.geometry} material={roomFurnMat} castShadow receiveShadow frustumCulled={false} />
      <mesh geometry={r.lr_out!.geometry} material={roomOutMat} frustumCulled={false} />
      <mesh geometry={r.lr_glow!.geometry} material={roomGlowMat} frustumCulled={false} />
      <mesh geometry={r.lr_glass!.geometry} material={roomGlassMat} frustumCulled={false} renderOrder={1} />
      {/* a chair at every seat but mine (it is behind the camera), its cushion in the seat colour */}
      {seats.map((color, k) => {
        if (k === 0) return null;
        const [x, z] = seatXZ(k, n, 1.12);
        return (
          <group key={k} position={[x, 0, z]} rotation={[0, Math.PI - (k * Math.PI * 2) / n, 0]}>
            <mesh geometry={r.lr_chair!.geometry} material={chairMat} castShadow receiveShadow />
            <mesh geometry={r.lr_cushion!.geometry} material={cushionMat(color)} castShadow receiveShadow />
          </group>
        );
      })}
    </group>
  );
}

/** the fire's light flickers */
function FireLight() {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ref.current) ref.current.intensity = 1.5 + Math.sin(t * 7.3) * 0.18 + Math.sin(t * 13.1 + 1) * 0.12 + Math.sin(t * 2.1) * 0.15;
  });
  return <pointLight ref={ref} position={[0, 0.35, -2.05]} distance={4.5} decay={2} color="#ff9a4a" />;
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#ffe9cf', '#2a1d16', 0.65]} />
      <directionalLight
        position={[0.6, 3, 0.9]}
        intensity={2.2}
        color="#fff2dd"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={2}
        shadow-camera-bottom={-2}
        shadow-camera-near={0.5}
        shadow-camera-far={6}
      />
      {/* warm lamp over the table */}
      <pointLight position={[0, 1.6, 0]} intensity={1.8} distance={4} decay={2} color="#ffd9a0" />
      <FireLight />
    </>
  );
}

// ---------- camera ----------
/** how far the head may turn: left/right about 55°, a little up and down, so nobody can see past their own seat */
const LOOK_YAW = 0.95;
const LOOK_PITCH: [number, number] = [-0.3, 0.24];
const LOOK_DRAG = 0.0042;

function CameraRig() {
  const { camera, size, gl } = useThree();
  const base = useRef(new THREE.Quaternion());
  const look = useRef({ yaw: 0, pitch: 0, ty: 0, tp: 0, down: false, moved: false, x: 0, y: 0 });
  // look around by dragging: the head turns in place, then settles back softly
  useEffect(() => {
    const el = gl.domElement;
    const l = look.current;
    const down = (e: PointerEvent) => {
      l.down = true;
      l.moved = false;
      l.x = e.clientX;
      l.y = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (!l.down) return;
      const dx = e.clientX - l.x;
      const dy = e.clientY - l.y;
      if (!l.moved && Math.hypot(dx, dy) < 5) return;
      l.moved = true;
      l.x = e.clientX;
      l.y = e.clientY;
      l.ty = THREE.MathUtils.clamp(l.ty + dx * LOOK_DRAG, -LOOK_YAW, LOOK_YAW);
      l.tp = THREE.MathUtils.clamp(l.tp + dy * LOOK_DRAG, LOOK_PITCH[0], LOOK_PITCH[1]);
    };
    const up = () => (l.down = false);
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [gl]);
  useFrame((_, dt) => {
    const l = look.current;
    if (!l.down) {
      // let go: the target drifts back to the middle
      const back = 1 - Math.exp(-dt * 2.2);
      l.ty -= l.ty * back;
      l.tp -= l.tp * back;
    }
    const k = 1 - Math.exp(-dt * 14);
    l.yaw += (l.ty - l.yaw) * k;
    l.pitch += (l.tp - l.pitch) * k;
    if (Math.abs(l.yaw) < 1e-4 && Math.abs(l.pitch) < 1e-4 && l.ty === 0) return;
    camera.quaternion.copy(base.current).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(l.pitch, l.yaw, 0, 'YXZ')));
  });
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    // keep the table's width in view: a horizontal half-angle of ~44°, more distance on tall screens
    const vfov = THREE.MathUtils.clamp((2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(44)) / aspect) * 180) / Math.PI, 52, 80);
    const back = aspect < 1 ? (1 - aspect) * 0.9 : 0;
    cam.fov = vfov;
    if (aspect < 0.75) {
      // tall phone screens: look down more steeply, so the cards in the middle are not squashed flat
      // (my hand is glued to the camera, so it comes along)
      cam.position.set(0, 1.62 + back * 0.75, 0.92 + back * 0.7);
      cam.lookAt(0, 0.66, -0.06);
    } else {
      cam.position.set(0, 1.3 + back * 0.6, 1.12 + back);
      cam.lookAt(0, 0.68, -0.12);
    }
    cam.updateProjectionMatrix();
    base.current.copy(cam.quaternion);
    look.current.yaw = look.current.pitch = look.current.ty = look.current.tp = 0;
  }, [camera, size]);
  return null;
}

// ---------- my hand ----------
const handOrder = (a: Card, b: Card) => {
  const ca = a.color ? ['red', 'yellow', 'green', 'blue'].indexOf(a.color) : 4;
  const cb = b.color ? ['red', 'yellow', 'green', 'blue'].indexOf(b.color) : 4;
  const ka = ['num', 'skip', 'reverse', 'draw2', 'wild', 'wild4'].indexOf(a.kind);
  const kb = ['num', 'skip', 'reverse', 'draw2', 'wild', 'wild4'].indexOf(b.kind);
  return ca - cb || ka - kb || (a.n ?? 0) - (b.n ?? 0) || a.id - b.id;
};

/** fan angles (positive = left) for n cards */
function fanAngles(n: number, step: number, maxSpread: number): number[] {
  const s = n > 1 ? Math.min(step, maxSpread / (n - 1)) : 0;
  return Array.from({ length: n }, (_, i) => ((n - 1) / 2 - i) * s);
}

/** a group that glides towards its target position / z rotation (fan re-layouts, hands following the fan) */
function Glide({ pos, rotZ, rotX = 0, speed = 9, children }: { pos: [number, number, number]; rotZ: number; rotX?: number; speed?: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const first = useRef(true);
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    if (first.current) {
      first.current = false;
      o.position.set(...pos);
      o.rotation.z = rotZ;
      o.rotation.x = rotX;
      return;
    }
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * speed);
    o.position.x += (pos[0] - o.position.x) * k;
    o.position.y += (pos[1] - o.position.y) * k;
    o.position.z += (pos[2] - o.position.z) * k;
    o.rotation.z += (rotZ - o.rotation.z) * k;
    o.rotation.x += (rotX - o.rotation.x) * k;
  });
  return <group ref={g}>{children}</group>;
}

const calm = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const SHAKE_MS = 320;
/** the part under a lifted card that still counts as hovering it, so the lift never flickers */
const hoverTailGeo = new THREE.PlaneGeometry(CARD_W, 0.045);
const hoverTailMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

/** world matrices of my cards, for flights that start or end in my hand */
const myCardWorld = new Map<number, THREE.Matrix4>();

function MyCard({
  card,
  angle,
  index,
  playable,
  myTurn,
  onPlay,
  hiddenUntil,
  lockedUntil,
  aside,
  top,
  onHover,
}: {
  card: Card;
  angle: number;
  index: number;
  playable: boolean;
  myTurn: boolean;
  onPlay: (c: Card) => void;
  /** clock ms until which the card is still flying in (it waits in its slot, invisible) */
  hiddenUntil: number;
  /** clock ms until the whole hand has landed: no hover lift or play before that */
  lockedUntil: number;
  /** extra fan angle: making room for the hovered neighbour */
  aside: number;
  /** how far forward the hovered card comes: clear of every other card, even while it leans */
  top: number;
  onHover: (id: number, over: boolean) => void;
}) {
  const g = useRef<THREE.Group>(null);
  /** clock ms an unplayable card was clicked */
  const shake = useRef(-1e9);
  /** where the pointer is on the card, -1..1: it leans towards it */
  const lean = useRef({ x: 0, y: 0 });
  const clock = useThree((s) => s.clock);
  const [hover, setHover] = useState(false);
  const locked = useRef(true);
  const start = useRef(true);
  useFrame((state, dt) => {
    const o = g.current;
    if (!o) return;
    const waiting = state.clock.elapsedTime * 1000 < hiddenUntil;
    o.visible = !waiting;
    if (waiting) start.current = true;
    locked.current = state.clock.elapsedTime * 1000 < lockedUntil;
    const up = hover && !locked.current;
    const still = calm();
    const fan = angle + aside;
    const lift = (up ? (playable ? 0.012 : 0.008) : 0) + (playable && myTurn ? 0.014 : 0);
    const r = MY_R + lift;
    const tx = -Math.sin(fan) * r;
    const ty = Math.cos(fan) * r - MY_R;
    const slotZ = index * 0.0016;
    const tz = up ? top : slotZ;
    // the hovered card stands a bit straighter
    const rz = up ? fan * 0.55 : fan;
    const d = o.userData as { x: number; turn: number; tip: number };
    if (start.current) {
      // the flight ends exactly in the slot
      start.current = false;
      o.position.set(tx, ty, tz);
      o.rotation.set(0, 0, rz);
      d.x = tx;
      d.turn = 0;
      d.tip = 0;
    }
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 11);
    const since = state.clock.elapsedTime * 1000 - shake.current;
    const wobble = since < SHAKE_MS && !still ? Math.sin(since * 0.055) * (1 - since / SHAKE_MS) : 0;
    d.x += (tx - d.x) * k;
    // cards only lean once they are out in front (flat cards can never cut into each other), and stop at once
    const quick = 1 - Math.exp(-Math.min(dt, 0.05) * (up ? 11 : 30));
    d.turn += ((up && !still ? lean.current.x * 0.12 : 0) - d.turn) * quick;
    d.tip += ((up && !still ? -lean.current.y * 0.1 : 0) - d.tip) * quick;
    const out = THREE.MathUtils.clamp((o.position.z - slotZ) / Math.max(0.001, top - slotZ), 0, 1) ** 3;
    o.position.x = d.x + wobble * 0.0035;
    o.position.y += (ty - o.position.y) * k;
    o.position.z += (tz - o.position.z) * (1 - Math.exp(-Math.min(dt, 0.05) * 16));
    o.rotation.z += (rz - o.rotation.z) * k;
    o.rotation.x = d.tip * out;
    o.rotation.y = d.turn * out;
    o.rotation.z += wobble * 0.008;
    o.scale.setScalar(o.scale.x + ((up ? 1.08 : 1) - o.scale.x) * k);
    o.updateMatrixWorld();
    let m = myCardWorld.get(card.id);
    if (!m) myCardWorld.set(card.id, (m = new THREE.Matrix4()));
    m.copy(o.matrixWorld);
  });
  useEffect(() => () => void setTimeout(() => myCardWorld.delete(card.id), 1000), [card.id]);
  return (
    <group
      ref={g}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHover(true);
        onHover(card.id, true);
        if (!locked.current) document.body.style.cursor = playable ? 'pointer' : 'not-allowed';
      }}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        // the tail below the card is not part of the lean
        if (!e.uv || (e.object as THREE.Mesh).geometry === hoverTailGeo) return;
        lean.current.x = THREE.MathUtils.clamp(e.uv.x * 2 - 1, -1, 1);
        lean.current.y = THREE.MathUtils.clamp(e.uv.y * 2 - 1, -1, 1);
      }}
      onPointerOut={() => {
        setHover(false);
        onHover(card.id, false);
        document.body.style.cursor = '';
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (locked.current) return;
        if (playable) onPlay(card);
        else shake.current = clock.elapsedTime * 1000;
      }}
    >
      <CardMesh card={card} dim={myTurn && !playable} shadow={false} />
      {hover && <mesh geometry={hoverTailGeo} material={hoverTailMat} position={[0, -CARD_H / 2 - 0.022, -0.0004]} />}
    </group>
  );
}

const NONE: ReadonlySet<number> = new Set();

function MyHand({
  hand,
  playable,
  myTurn,
  onPlay,
  color,
  arriving,
  held,
}: {
  hand: Card[];
  playable: ReadonlySet<number>;
  myTurn: boolean;
  onPlay: (c: Card) => void;
  color: string;
  /** card id -> clock ms its flight lands */
  arriving: ReadonlyMap<number, number>;
  /** the wild card being placed (shown by the picker, not in the fan) */
  held: number | null;
}) {
  const { camera, size } = useThree();
  const root = useRef<THREE.Group>(null);
  const { nodes } = useGLTF(modelUrl) as unknown as Model;
  // the wild card being placed leaves the fan
  const sorted = useMemo(() => hand.filter((c) => c.id !== held).sort(handOrder), [hand, held]);
  const aspect = size.width / Math.max(1, size.height);
  const cuff = useMemo(() => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8 }), [color]);
  // narrow screens: a tighter fan
  const spread = Math.min(1.5, aspect < 1 ? 0.9 + aspect * 0.4 : 1.5);
  const angles = fanAngles(sorted.length, 0.17, spread);
  const [over, setOver] = useState<number | null>(null);
  const onHover = (id: number, on: boolean) => setOver((cur) => (on ? id : cur === id ? null : cur));
  const at = sorted.findIndex((c) => c.id === over);
  /** the neighbours of the hovered card step aside, the near ones further (index 0 is leftmost: positive angle) */
  const aside = (i: number) => (at < 0 || i === at ? 0 : ((i < at ? 1 : -1) * 0.075) / (1 + (Math.abs(i - at) - 1) * 0.8));
  const first = angles[0] ?? 0;
  const last = angles[angles.length - 1] ?? 0;
  useFrame(() => {
    const o = root.current;
    if (!o) return;
    // glued to the camera
    o.position.copy(MY_FAN).applyMatrix4(camera.matrixWorld);
    o.quaternion.copy(camera.quaternion);
  });
  /** a point on a fanned card (card-local x, y from its centre) in fan space */
  const onCard = (a: number, x: number, y: number): [number, number, number] => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const px = x;
    const py = y + MY_R;
    return [px * c - py * s, px * s + py * c - MY_R, 0];
  };
  /** the hand only reacts once every incoming card has landed */
  const landed = useMemo(() => Math.max(0, ...sorted.map((c) => arriving.get(c.id) ?? 0)), [sorted, arriving]);
  const showHands = sorted.length > 0;
  return (
    <group ref={root}>
      {sorted.map((c, i) => (
        <MyCard key={c.id} card={c} angle={angles[i]!} index={i} playable={playable.has(c.id)} myTurn={myTurn} onPlay={onPlay} hiddenUntil={c.id === held ? Infinity : (arriving.get(c.id) ?? 0)} lockedUntil={landed} aside={aside(i)} top={(sorted.length - 1) * 0.0016 + 0.012} onHover={onHover} />
      ))}
      {showHands && (
        <>
          {/* turned to face the camera (the holder); the fan angle is applied outside the half turn */}
          <Glide pos={onCard(first, -CARD_W / 2 + 0.004, -CARD_H / 2 + 0.012)} rotZ={first}>
            <group rotation={[0, Math.PI, 0]}>
              <mesh geometry={nodes.fb_hand_l!.geometry} material={skinMat} />
              <mesh geometry={nodes.fb_cuff_l!.geometry} material={cuff} />
            </group>
          </Glide>
          <Glide pos={onCard(last, CARD_W / 2 - 0.004, -CARD_H / 2 + 0.012)} rotZ={last}>
            <group rotation={[0, Math.PI, 0]}>
              <mesh geometry={nodes.fb_hand_r!.geometry} material={skinMat} />
              <mesh geometry={nodes.fb_cuff_r!.geometry} material={cuff} />
            </group>
          </Glide>
        </>
      )}
    </group>
  );
}

// ---------- figures: a character on every opponent's chair (desktop only) ----------
/** phones and weak devices keep the floating hands only; `?figures=on|off` forces it either way */
const FIGURES = (() => {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('figures') : null;
  return q === 'on' ? true : q === 'off' ? false : !LOW_POWER;
})();
/** where the figure sits relative to the fan holder's frame: the chair is 1.12 from the centre, the fan 0.86 */
const FIG_Z = -0.26;
const FIG_Y = -FAN_Y;
const figMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
const figTints = new Map<string, THREE.MeshStandardMaterial>();
const figTint = (color: string) => {
  let m = figTints.get(color);
  if (!m) figTints.set(color, (m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, color })));
  return m;
};
const cuffMats = new Map<string, THREE.MeshStandardMaterial>();
const cuffMat = (color: string) => {
  let m = cuffMats.get(color);
  if (!m) cuffMats.set(color, (m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 })));
  return m;
};
const sleeveMat = new THREE.MeshStandardMaterial({ color: '#3f4c93', flatShading: true, roughness: 0.85 });
const sleeveGeo = new THREE.CylinderGeometry(0.86, 1, 1, 8);
const elbowGeo = new THREE.SphereGeometry(1, 8, 6);
/** the wrist of the hands in models/fbhands.glb (assets/fb_hands_cut.py): where the sleeve ends */
const WRIST_R: [number, number, number] = [-0.0368, -0.0542, -0.0057];
const WRIST_L: [number, number, number] = [0.0368, -0.0542, -0.0057];
/** direction of the forearm in the hand's space (away from the hand, right hand; the left one mirrors x) */
const HAND_AXIS = [-0.506, -0.825, -0.252] as const;
const CUFF_LEN = 0.05;
/** a hand with no cards lies flat on the table: turned by a quarter turn (plus the lean of the fan frame) */
const REST_ROT = Math.PI / 2 + 0.3;
const tmpW = new THREE.Vector3();
const tmpV = new THREE.Vector3();
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const SHOULDER_X = 0.2;
const SHOULDER_Y = 0.82;
const ARM_UP = 0.25;
const ARM_LOW = 0.27;

type Mood = { kind: 'shock' | 'grin' | 'sad' | 'angry'; key: number };
const mouthMat = new THREE.MeshBasicMaterial({ color: '#3a1717' });
const mouthOGeo = new THREE.SphereGeometry(0.02, 12, 8).scale(0.85, 1.15, 0.45);
const smileGeo = new THREE.TorusGeometry(0.04, 0.0065, 6, 18, Math.PI);
const frownGeo = new THREE.TorusGeometry(0.032, 0.0065, 6, 18, Math.PI);

/** body, head and eyes: the head turns and the eyes follow whose turn it is, a breath, a small bob */
function Figure({ k, color, mood }: { k: number; color: string; mood?: Mood }) {
  const { nodes } = useGLTF(charUrl) as unknown as Model;
  const chest = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const pl = useRef<THREE.Group>(null);
  const pr = useRef<THREE.Group>(null);
  const tint = figTint(color);
  const mouthO = useRef<THREE.Mesh>(null);
  const smile = useRef<THREE.Mesh>(null);
  const frown = useRef<THREE.Mesh>(null);
  const moodAt = useRef({ key: -1, start: 0 });
  useFrame((state) => {
    const t = state.clock.elapsedTime + k * 2.3;
    // a reaction: quick onset, short hold, soft fade (about 2 s)
    if (mood && mood.key !== moodAt.current.key) moodAt.current = { key: mood.key, start: state.clock.elapsedTime };
    const age = mood ? state.clock.elapsedTime - moodAt.current.start : 9;
    const m = mood ? Math.min(1, age / 0.14) * (1 - THREE.MathUtils.smoothstep(age, 1.3, 2.0)) : 0;
    const shock = mood?.kind === 'shock' ? m : 0;
    const grin = mood?.kind === 'grin' ? m : 0;
    const sad = mood?.kind === 'sad' ? m : 0;
    const angry = mood?.kind === 'angry' ? m : 0;
    const look = Math.sin(t * 0.35) * 0.5;
    const breath = Math.sin(t * 1.5);
    if (chest.current) chest.current.scale.set(1, 1 + breath * 0.006, 1 + breath * 0.009);
    if (head.current) {
      head.current.position.y = 0.9 + Math.sin(t * 1.5 + 0.4) * 0.004 + shock * 0.012 + grin * Math.abs(Math.sin(age * 11)) * 0.012;
      // shock: head jerks back and up; grin: a happy wobble
      // sad: the head sinks forward; angry: a quick headshake
      head.current.rotation.set(-shock * 0.2 + sad * 0.22, THREE.MathUtils.clamp(look, -1, 1) * 0.4 * (1 - shock) * (1 - angry) + angry * Math.sin(age * 20) * 0.32, Math.sin(t * 0.7) * 0.03 + grin * Math.sin(age * 14) * 0.07);
    }
    // shock: the pupils shrink to dots in wide-open eyes (scaled about their own centres)
    const ps = 1 - shock * 0.5;
    const dx = THREE.MathUtils.clamp(look * 0.02, -0.012, 0.012) * (1 - shock) + Math.sin(t * 0.9) * 0.002;
    pl.current?.scale.setScalar(ps);
    pr.current?.scale.setScalar(ps);
    pl.current?.position.set(dx - 0.058 * (1 - ps), 1.115 * (1 - ps), 0.163 * (1 - ps));
    pr.current?.position.set(dx + 0.058 * (1 - ps), 1.115 * (1 - ps), 0.163 * (1 - ps));
    if (mouthO.current) {
      mouthO.current.visible = shock > 0.2;
      mouthO.current.scale.setScalar(Math.max(0.01, shock));
    }
    if (frown.current) {
      frown.current.visible = sad + angry > 0.2;
      frown.current.scale.set(0.8 + (sad + angry) * 0.3, 0.6 + (sad + angry) * 0.6, 1);
    }
    if (smile.current) {
      smile.current.visible = grin > 0.2;
      smile.current.scale.set(0.6 + grin * 0.5, 0.6 + grin * 0.7, 1);
    }
    if (chest.current && shock > 0) chest.current.scale.y += Math.sin(age * 30) * 0.004 * shock;
  });
  return (
    <group position={[0, FIG_Y, FIG_Z]}>
      <mesh geometry={nodes.fbc_low!.geometry} material={figMat} castShadow />
      <mesh geometry={nodes.fbc_low_tint!.geometry} material={tint} castShadow />
      <group ref={chest} position={[0, 0.47, 0]}>
        <group position={[0, -0.47, 0]}>
          <mesh geometry={nodes.fbc_chest!.geometry} material={figMat} castShadow />
          <mesh geometry={nodes.fbc_chest_tint!.geometry} material={tint} castShadow />
        </group>
      </group>
      <group ref={head} position={[0, 0.9, 0.005]}>
        <group position={[0, -0.9, -0.005]}>
          <mesh geometry={nodes.fbc_head!.geometry} material={figMat} castShadow />
          <group ref={pl}>
            <mesh geometry={nodes.fbc_pupil_l!.geometry} material={figMat} />
          </group>
          <group ref={pr}>
            <mesh geometry={nodes.fbc_pupil_r!.geometry} material={figMat} />
          </group>
          {/* the face overlays of a reaction: an open mouth (shock) and a wide smile (grin) */}
          <mesh ref={mouthO} geometry={mouthOGeo} material={mouthMat} position={[0, 0.968, 0.118]} visible={false} />
          <mesh ref={smile} geometry={smileGeo} material={mouthMat} position={[0, 0.992, 0.12]} rotation={[0, 0, Math.PI]} visible={false} />
          <mesh ref={frown} geometry={frownGeo} material={mouthMat} position={[0, 0.956, 0.12]} visible={false} />
        </group>
      </group>
    </group>
  );
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpD = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpE = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** put a unit cylinder between a and b, radius r */
function stretch(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number) {
  tmpD.subVectors(b, a);
  const len = Math.max(1e-4, tmpD.length());
  m.position.copy(a).addScaledVector(tmpD, 0.5);
  m.quaternion.setFromUnitVectors(UP, tmpD.multiplyScalar(1 / len));
  m.scale.set(r, len, r);
}

/** sleeves from each shoulder to the cuff of the hand that holds the cards: the elbow is solved every frame */
function Arms({ outer, wrists, color }: { outer: React.RefObject<THREE.Group | null>; wrists: [React.RefObject<THREE.Object3D | null>, React.RefObject<THREE.Object3D | null>]; color: string }) {
  const cuffM = cuffMat(color);
  const root = useRef<THREE.Group>(null);
  const parts = useRef<THREE.Mesh[][]>([[], []]);
  useFrame(() => {
    const o = outer.current;
    if (!o || !root.current) return;
    for (let side = 0; side < 2; side++) {
      const w = wrists[side].current;
      const [up, low, elbow, cuff, wrist] = parts.current[side] ?? [];
      if (!w || !up || !low || !elbow || !cuff || !wrist) continue;
      const sx = side === 0 ? -1 : 1;
      w.getWorldPosition(tmpB);
      o.worldToLocal(tmpB);
      tmpA.set(sx * SHOULDER_X, SHOULDER_Y + FIG_Y, FIG_Z);
      // the cuff sits on the hand's own wrist axis, covering the whole wrist
      tmpD.set(-sx * HAND_AXIS[0], HAND_AXIS[1], HAND_AXIS[2]).applyQuaternion(w.getWorldQuaternion(qa));
      tmpD.applyQuaternion(o.getWorldQuaternion(qb).invert()).normalize();
      tmpW.copy(tmpB).addScaledVector(tmpD, CUFF_LEN);
      // two-bone arm from the shoulder to the end of the cuff: the elbow drops down, out and back
      tmpV.subVectors(tmpW, tmpA);
      const dist = tmpV.length();
      const d = THREE.MathUtils.clamp(dist, Math.abs(ARM_UP - ARM_LOW) + 0.02, ARM_UP + ARM_LOW - 0.005);
      tmpV.multiplyScalar(1 / Math.max(dist, 1e-4));
      const a = (ARM_UP * ARM_UP - ARM_LOW * ARM_LOW + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, ARM_UP * ARM_UP - a * a));
      tmpP.set(sx * 0.6, -1, -0.35);
      tmpP.addScaledVector(tmpV, -tmpP.dot(tmpV)).normalize();
      tmpE.copy(tmpA).addScaledVector(tmpV, a).addScaledVector(tmpP, h);
      stretch(up, tmpA, tmpE, 0.05);
      stretch(low, tmpE, tmpW, 0.04);
      tmpA.copy(tmpB).addScaledVector(tmpD, -0.016);
      stretch(cuff, tmpW, tmpA, 0.05);
      wrist.position.copy(tmpW);
      wrist.scale.setScalar(0.043);
      elbow.position.copy(tmpE);
      elbow.scale.setScalar(0.051);
    }
  });
  const add = (side: number, i: number) => (m: THREE.Mesh | null) => {
    if (m) (parts.current[side] ??= [])[i] = m;
  };
  return (
    <group ref={root}>
      {[0, 1].map((side) => (
        <group key={side}>
          <mesh ref={add(side, 0)} geometry={sleeveGeo} material={sleeveMat} castShadow />
          <mesh ref={add(side, 1)} geometry={sleeveGeo} material={sleeveMat} castShadow />
          <mesh ref={add(side, 2)} geometry={elbowGeo} material={sleeveMat} castShadow />
          <mesh ref={add(side, 3)} geometry={sleeveGeo} material={cuffM} castShadow />
          <mesh ref={add(side, 4)} geometry={elbowGeo} material={cuffM} castShadow />
        </group>
      ))}
    </group>
  );
}

// ---------- opponents ----------
const OPP_R = 0.13;

/** world position + rotation of an opponent's fan */
function oppFrame(k: number, n: number): { pos: THREE.Vector3; rotY: number } {
  const [x, z] = seatXZ(k, n);
  return { pos: new THREE.Vector3(x, FAN_Y, z), rotY: Math.atan2(-x, -z) };
}

function Opponent({ p, k, n, current, shown, limit, mood }: { p: farbblitz.ViewPlayer; k: number; n: number; current: boolean; /** cards in hand so far (flying cards not yet) */ shown: number; /** Gnadenlos: cards at which a player is out (else 0) */ limit: number; mood?: Mood }) {
  const { nodes } = useGLTF(modelUrl) as unknown as Model;
  // with a figure the hands come without forearm and cuff: its sleeves end at the wrist
  const { nodes: hn } = useGLTF(FIGURES ? handsUrl : modelUrl) as unknown as Model;
  const { pos, rotY } = useMemo(() => oppFrame(k, n), [k, n]);
  const count = Math.min(Math.max(0, shown), 30);
  /** out, and the cards are already laid down */
  const gone = !!p.out && count === 0;
  const angles = fanAngles(count, 0.16, 1.3);
  const cuff = useMemo(() => new THREE.MeshStandardMaterial({ color: p.color, flatShading: true, roughness: 0.8 }), [p.color]);
  const bob = useRef<THREE.Group>(null);
  const outer = useRef<THREE.Group>(null);
  const wristR = useRef<THREE.Group>(null);
  const wristL = useRef<THREE.Group>(null);
  useFrame((state) => {
    const o = bob.current;
    if (o) o.position.y = Math.sin(state.clock.elapsedTime * 1.3 + k * 1.7) * 0.004;
  });
  const onCard = (a: number, x: number, y: number): [number, number, number] => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const py = y + OPP_R;
    return [x * c - py * s, x * s + py * c - OPP_R, 0];
  };
  const first = angles[0] ?? 0;
  const last = angles[angles.length - 1] ?? 0;
  const holding = count > 0;
  /** no cards: the hands rest on the table edge in front of the figure (in the leaned frame of the fan) */
  const rest = (sx: number): [number, number, number] => {
    const y = FELT_Y + 0.035 - FAN_Y;
    const z = 0.06;
    return [sx * 0.15, y * Math.cos(0.3) - z * Math.sin(0.3), y * Math.sin(0.3) + z * Math.cos(0.3)];
  };
  return (
    <group ref={outer} position={pos} rotation={[0, rotY, 0]}>
      {FIGURES && !gone && <Figure k={k} color={p.color} mood={mood} />}
      {FIGURES && !gone && <Arms outer={outer} wrists={[wristR, wristL]} color={p.color} />}
      <group ref={bob}>
        {/* leaned back towards the holder (local -z), backs towards the table */}
        <group rotation={[-0.3, 0, 0]}>
          {angles.map((a, i) => (
            <Glide key={i} pos={[-Math.sin(a) * OPP_R, Math.cos(a) * OPP_R - OPP_R, -i * 0.0012]} rotZ={a}>
              <group rotation={[0, Math.PI, 0]}>
                <CardMesh card={null} />
              </group>
            </Glide>
          ))}
          {/* who is out has left the table: no hands without a figure, the chair is just empty */}
          {!gone && (holding || FIGURES) && (
            <>
              <Glide pos={holding ? onCard(first, -CARD_W / 2 + 0.004, -CARD_H / 2 + 0.012) : rest(-1)} rotZ={holding ? first : 0} rotX={holding ? 0 : REST_ROT}>
                {FIGURES ? (
                  <>
                    <group ref={wristR} position={WRIST_R} />
                    <mesh geometry={hn.fbh_r!.geometry} material={skinMat} castShadow />
                  </>
                ) : (
                  <>
                    <mesh geometry={nodes.fb_hand_r!.geometry} material={skinMat} castShadow />
                    <mesh geometry={nodes.fb_cuff_r!.geometry} material={cuff} castShadow />
                  </>
                )}
              </Glide>
              <Glide pos={holding ? onCard(last, CARD_W / 2 - 0.004, -CARD_H / 2 + 0.012) : rest(1)} rotZ={holding ? last : 0} rotX={holding ? 0 : REST_ROT}>
                {FIGURES ? (
                  <>
                    <group ref={wristL} position={WRIST_L} />
                    <mesh geometry={hn.fbh_l!.geometry} material={skinMat} castShadow />
                  </>
                ) : (
                  <>
                    <mesh geometry={nodes.fb_hand_l!.geometry} material={skinMat} castShadow />
                    <mesh geometry={nodes.fb_cuff_l!.geometry} material={cuff} castShadow />
                  </>
                )}
              </Glide>
            </>
          )}
        </group>
      </group>
      {/* with a figure the plate floats above its head, so the face (and its reactions) stay visible */}
      <Html position={[0, FIGURES ? 0.44 : 0.2, 0]} center zIndexRange={[20, 0]} portal={overlayHost} calculatePosition={plateOnScreen}>
        <div
          className="fb-plate"
          data-current={current || undefined}
          data-out={p.out || undefined}
          data-danger={(!p.out && p.count >= farbblitz.MERCY_LIMIT - 5 && p.count > 0) || undefined}
          style={{ ['--pc' as string]: p.color }}
        >
          <span className="fb-plate__dot" />
          <span className="fb-plate__name">{p.name}</span>
          {!p.out && !p.done && (
            <span className="fb-plate__count" aria-label={`${Math.max(0, shown)} Karten`}>
              {Math.max(0, shown)}
              {limit > 0 && <small className="opacity-60">/{limit}</small>}
            </span>
          )}
          {p.out && <span className="fb-plate__tag">Raus</span>}
          {p.done && <span className="fb-plate__tag">{p.place}. Platz</span>}
          {p.called && p.count === 1 && <span className="fb-plate__tag">Farbblitz!</span>}
          {p.exposed && <span className="fb-plate__tag fb-plate__tag--warn">1 Karte!</span>}
        </div>
      </Html>
    </group>
  );
}

// ---------- piles ----------
const pileSide = new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 0.8 });
/** every other little bundle of cards a shade darker, so the edges read as single cards */
const pileSideDark = new THREE.MeshStandardMaterial({ color: '#d9d1c2', roughness: 0.85 });
/** cards per bundle in the drawn pile */
const PILE_BUNDLE = 3;
/** a hand-squared pile: each bundle a little shifted and turned (fixed per height, so it never jitters) */
const bundleJitter = (i: number): [number, number, number] => [Math.sin(i * 12.9898) * 0.0011, Math.sin(i * 78.233) * 0.0009, Math.sin(i * 37.719) * 0.03];
/** the pile's top face: the card under the lifted top card shows the cover too */
let pileCap: THREE.MeshStandardMaterial | null = null;
const pileCapMat = () => (pileCap ??= new THREE.MeshStandardMaterial({ map: backTexture(), roughness: 0.5 }));

/** a diagonal band of light (additive), swept across the top card by scrolling the texture */
// a soft stripe that tiles: black at both ends, so the texture repeats without a seam. Turned to a
// diagonal and scrolled forever (no reset), it glides across the card, leaves it, and comes back.
const glintTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 4;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.38, 'rgba(0,0,0,1)');
  grad.addColorStop(0.46, 'rgba(255,240,190,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,1)');
  grad.addColorStop(0.54, 'rgba(255,240,190,1)');
  grad.addColorStop(0.62, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // one stripe per two card widths, so there is a pause between passes
  t.repeat.set(0.5, 1);
  t.center.set(0.5, 0.5);
  t.rotation = -0.5;
  return t;
})();

function DrawPile({ count, canDraw, onDraw }: { count: number; canDraw: boolean; onDraw: () => void }) {
  const h = Math.max(0.001, count * 0.00028);
  const top = useMemo(() => new THREE.MeshStandardMaterial({ map: backTexture(), emissiveMap: backTexture(), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0 }), []);
  // the pile is bundles of a few cards in the card's own rounded outline (shape y -> -z, extruded up),
  // each a touch thinner than its slot so a fine line shows between them, and a little out of line
  const bundles = Math.max(1, Math.ceil(count / PILE_BUNDLE));
  const bh = h / bundles;
  const geo = useMemo(() => cardUv(new THREE.ExtrudeGeometry(cardShape, { depth: bh * 0.86, bevelEnabled: false, curveSegments: 12 })), [bh]);
  useEffect(() => () => geo.dispose(), [geo]);
  const lift = useRef<THREE.Group>(null);
  const glint = useMemo(() => {
    const t = glintTex.clone();
    t.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 });
  }, []);
  useEffect(() => () => glint.dispose(), [glint]);
  useFrame((state, dt) => {
    // a glint glides over the card every 2.4 s: the tiling stripe scrolls on without ever jumping back
    glint.map!.offset.set(-((state.clock.elapsedTime / 2.4) % 1), 0);
    glint.opacity += ((canDraw ? 0.4 : 0) - glint.opacity) * Math.min(1, dt * 3);
    // my turn to draw: the top card blinks and rises a little
    const t = state.clock.elapsedTime;
    // a soft breathing glow (eased so it never snaps)
    const pulse = canDraw ? Math.pow(0.5 + 0.5 * Math.sin(t * 3.2), 2) : 0;
    // the glow brightens the cover itself (emissive map), so the card never washes out white
    top.emissiveIntensity += ((canDraw ? 0.08 + pulse * 0.3 : 0) - top.emissiveIntensity) * Math.min(1, dt * 6);
    const o = lift.current;
    if (o) o.position.y += ((canDraw ? 0.006 + pulse * 0.004 : 0) - o.position.y) * Math.min(1, dt * 8);
  });
  if (count === 0) return null;
  return (
    <group position={DRAW_POS} rotation={[0, PILE_YAW, 0]} scale={PILE_S}>
      {Array.from({ length: bundles }, (_, i) => {
        const [dx, dz, r] = bundleJitter(i);
        return (
          <group key={i} position={[dx, i * bh, dz]} rotation={[0, r, 0]}>
            <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} material={[pileCapMat(), i % 2 ? pileSideDark : pileSide]} castShadow={i === 0} receiveShadow />
          </group>
        );
      })}
      {/* the top card on its own, so it can blink and lift */}
      <group ref={lift}>
      <mesh
        geometry={cardGeo}
        position={[0, h + 0.0004, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={top}
        castShadow
        onPointerOver={() => (document.body.style.cursor = canDraw ? 'pointer' : '')}
        onPointerOut={() => (document.body.style.cursor = '')}
        onClick={(e) => {
          e.stopPropagation();
          if (canDraw) onDraw();
        }}
      />
      <mesh geometry={cardGeo} position={[0, h + 0.0009, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glint} raycast={() => null} />
      </group>
      {/* a bigger invisible target over the whole pile */}
      <mesh
        position={[0, h / 2, 0]}
        visible={false}
        onPointerOver={() => (document.body.style.cursor = canDraw ? 'pointer' : '')}
        onPointerOut={() => (document.body.style.cursor = '')}
        onClick={(e) => {
          e.stopPropagation();
          if (canDraw) onDraw();
        }}
      >
        <boxGeometry args={[CARD_W, h + 0.01, CARD_H]} />
      </mesh>
    </group>
  );
}

const PILE_YAW = 0.08;
/** top of the draw pile, a card lying face down on it */
const pileTop = (count: number) => ({
  pos: DRAW_POS.clone().add(new THREE.Vector3(0, Math.max(0.001, count * 0.00028 * PILE_S) + 0.002, 0)),
  quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, PILE_YAW, 0, 'YXZ')),
});

/** the shuffle before a deal: the top of the pile is cut into two halves that riffle back together, three times */
function Shuffle({ start, now, height }: { start: number; now: () => number; height: number }) {
  const N = 14;
  const PASSES = 3;
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = (now() - start) / farbblitz.FB_ANIM.shuffle;
    const on = t >= 0 && t < 1;
    refs.current.forEach((o, i) => {
      if (!o) return;
      o.visible = on;
      if (!on) return;
      const u = (t * PASSES) % 1;
      const side = i % 2 ? 1 : -1;
      const order = Math.floor(i / 2) + (i % 2) * 0.5;
      // split: both halves slide out and tilt up; riffle: the cards drop back in turn
      const split = THREE.MathUtils.smoothstep(u, 0, 0.3);
      const drop = THREE.MathUtils.smoothstep(u, 0.35 + (order / N) * 1.0, 0.45 + (order / N) * 1.0);
      const out = split * (1 - drop);
      o.position.set(side * out * CARD_W * 0.75, height + 0.002 + i * 0.0007 + out * 0.012 + Math.sin(Math.PI * drop) * 0.01, 0);
      o.rotation.set(Math.PI / 2, 0, side * out * -0.35);
    });
  });
  return (
    <group position={DRAW_POS} rotation={[0, PILE_YAW, 0]} scale={PILE_S}>
      {Array.from({ length: N }, (_, i) => (
        <group key={i} ref={(o) => void (refs.current[i] = o)} visible={false}>
          <CardMesh card={null} shadow={false} />
        </group>
      ))}
    </group>
  );
}

// ---------- wild colour picker ----------
// The wild card flies up over the pile, spins small and bursts into a colour wheel: four glowing
// petals round a lightning-bolt hub, always turned to the camera. Hovering a petal pushes it out
// and tints the hub; clicking picks the colour.
const PETAL_GAP = 0.16;
const PETAL_ARC = Math.PI / 2 - PETAL_GAP;
const petalGeo = new THREE.RingGeometry(0.032, 0.09, 24, 1, -PETAL_ARC / 2, PETAL_ARC);
const petalRimGeo = new THREE.RingGeometry(0.027, 0.096, 24, 1, -PETAL_ARC / 2 - 0.05, PETAL_ARC + 0.1);
const hubGeo = new THREE.CircleGeometry(0.024, 32);
const boltGeo = (() => {
  // the Farbblitz bolt (same outline as the UI icon, 48 units), centred and scaled down
  const pts: [number, number][] = [
    [28, 4],
    [10, 27],
    [22, 27],
    [18, 44],
    [38, 19],
    [26, 19],
  ];
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2((x - 24) * 0.00075, (24 - y) * 0.00075)));
  return new THREE.ShapeGeometry(sh);
})();
// the wheel is drawn on top of everything (no depth test, drawn last), so no part of it can sink into the table
const petalRimMat = new THREE.MeshBasicMaterial({ color: '#fff8ec', toneMapped: false, depthTest: false });
const PETAL_ANGLE: Record<farbblitz.FbColor, number> = { red: (3 * Math.PI) / 4, yellow: Math.PI / 4, green: (5 * Math.PI) / 4, blue: (7 * Math.PI) / 4 };
const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const WHEEL_POS = new THREE.Vector3(DISCARD_POS.x - 0.04, FELT_Y + 0.15, DISCARD_POS.z + 0.08);

/** for players who cannot tell the colours apart: every petal carries its own shape and its name */
const PETAL_MARK: Record<farbblitz.FbColor, string> = { red: 'ROT', yellow: 'GELB', green: 'GRÜN', blue: 'BLAU' };
const markTex: Partial<Record<farbblitz.FbColor, THREE.CanvasTexture>> = {};
function petalMark(col: farbblitz.FbColor): THREE.CanvasTexture {
  let t = markTex[col];
  if (t) return t;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 192;
  const g = cv.getContext('2d')!;
  g.lineJoin = 'round';
  g.lineWidth = 12;
  g.strokeStyle = 'rgba(20,10,5,0.85)';
  g.fillStyle = '#fff';
  g.translate(96, 78);
  g.beginPath();
  if (col === 'red') {
    g.moveTo(0, -46);
    g.lineTo(46, 38);
    g.lineTo(-46, 38);
    g.closePath();
  } else if (col === 'yellow') {
    g.rect(-38, -38, 76, 76);
  } else if (col === 'green') {
    g.moveTo(0, -48);
    g.lineTo(46, 0);
    g.lineTo(0, 48);
    g.lineTo(-46, 0);
    g.closePath();
  } else {
    g.arc(0, 0, 42, 0, Math.PI * 2);
  }
  g.stroke();
  g.fill();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = '900 40px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 9;
  g.strokeText(PETAL_MARK[col], 96, 160);
  g.fillText(PETAL_MARK[col], 96, 160);
  t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  markTex[col] = t;
  return t;
}
const markMats: Partial<Record<farbblitz.FbColor, THREE.MeshBasicMaterial>> = {};
const markMat = (col: farbblitz.FbColor) => (markMats[col] ??= new THREE.MeshBasicMaterial({ map: petalMark(col), transparent: true, toneMapped: false, depthTest: false }));
const markGeo = new THREE.PlaneGeometry(0.05, 0.05);

function WildPicker({ card, onPick }: { card: Card; onPick: (c: farbblitz.FbColor) => void }) {
  const camera = useThree((st) => st.camera);
  const cardRef = useRef<THREE.Group>(null);
  const wheel = useRef<THREE.Group>(null);
  const petals = useRef<(THREE.Group | null)[]>([]);
  const flash = useRef<THREE.Mesh>(null);
  const hover = useRef<farbblitz.FbColor | null>(null);
  const t0 = useRef<number | null>(null);
  const mats = useMemo(
    () => Object.fromEntries(farbblitz.FB_COLORS.map((c) => [c, new THREE.MeshBasicMaterial({ color: CARD_HEX[c], toneMapped: false, depthTest: false })])) as Record<farbblitz.FbColor, THREE.MeshBasicMaterial>,
    [],
  );
  const hubMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#1b1d2e', toneMapped: false, depthTest: false }), []);
  const flashMat = useMemo(() => new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }), []);
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      hubMat.dispose();
      flashMat.dispose();
    },
    [mats, hubMat, flashMat],
  );
  const from = useMemo(() => {
    const m = myCardWorld.get(card.id);
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    if (m) m.decompose(pos, quat, new THREE.Vector3());
    else pos.copy(WHEEL_POS);
    return { pos, quat };
  }, [card.id]);
  const tmpQ = useMemo(() => new THREE.Quaternion(), []);
  const spinQ = useMemo(() => new THREE.Quaternion(), []);
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  const base = useMemo(() => new THREE.Color(), []);

  useFrame((state, dt) => {
    const now = state.clock.elapsedTime;
    if (t0.current === null) t0.current = now;
    const el = now - t0.current;
    // the card: up to the wheel's spot, spinning and shrinking away
    const c = cardRef.current;
    if (c) {
      const t = THREE.MathUtils.clamp(el / 0.45, 0, 1);
      const e = 1 - Math.pow(1 - t, 3);
      c.visible = t < 1;
      c.position.lerpVectors(from.pos, WHEEL_POS, e);
      tmpQ.slerpQuaternions(from.quat, camera.quaternion, e);
      spinQ.setFromAxisAngle(zAxis, e * Math.PI * 1.5);
      c.quaternion.copy(tmpQ).multiply(spinQ);
      c.scale.setScalar(THREE.MathUtils.lerp(1, 0.05, Math.pow(t, 2)));
    }
    // a flash where the card vanishes
    const f = flash.current;
    if (f) {
      const u = THREE.MathUtils.clamp((el - 0.32) / 0.5, 0, 1);
      f.scale.setScalar(0.4 + u * 1.4);
      flashMat.opacity = u > 0 && u < 1 ? Math.sin(Math.PI * u) * 0.9 : 0;
    }
    // the wheel: faces the camera, spins in, breathes
    const w = wheel.current;
    if (!w) return;
    w.position.copy(WHEEL_POS);
    w.position.y += Math.sin(now * 1.6) * 0.003;
    const intro = THREE.MathUtils.clamp((el - 0.3) / 0.6, 0, 1);
    const ie = 1 - Math.pow(1 - intro, 3);
    spinQ.setFromAxisAngle(zAxis, (1 - ie) * -Math.PI * 0.9);
    w.quaternion.copy(camera.quaternion).multiply(spinQ);
    w.scale.setScalar(PILE_S * (0.98 + Math.sin(now * 2.2) * 0.015));
    const h = hover.current;
    farbblitz.FB_COLORS.forEach((col, i) => {
      const g = petals.current[i];
      if (!g) return;
      const u = THREE.MathUtils.clamp((el - 0.32 - i * 0.06) / 0.45, 0, 1);
      const pop = u <= 0 ? 0.001 : easeOutBack(u);
      const push = h === col ? 0.012 : 0;
      const a = PETAL_ANGLE[col];
      g.position.x += (Math.cos(a) * push - g.position.x) * Math.min(1, dt * 14);
      g.position.y += (Math.sin(a) * push - g.position.y) * Math.min(1, dt * 14);
      const want = Math.max(0.001, pop) * (h === col ? 1.1 : 1);
      g.scale.setScalar(u >= 1 ? g.scale.x + (want - g.scale.x) * Math.min(1, dt * 14) : want);
      // the others dim a little while one is hovered
      base.set(CARD_HEX[col]);
      if (h && h !== col) base.multiplyScalar(0.6);
      else if (h === col) base.lerp(new THREE.Color('#ffffff'), 0.12);
      mats[col].color.lerp(base, Math.min(1, dt * 12));
    });
    hubMat.color.lerp(base.set(h ? CARD_HEX[h] : '#1b1d2e'), Math.min(1, dt * 10));
    wildPose = { id: card.id, pos: w.position.clone(), quat: w.quaternion.clone(), s: 0.35 };
  });

  return (
    <>
      <group ref={cardRef}>
        <CardMesh card={card} shadow={false} />
      </group>
      <mesh ref={flash} position={WHEEL_POS} material={flashMat} raycast={() => null} onUpdate={(m) => m.quaternion.copy(camera.quaternion)}>
        <planeGeometry args={[0.32, 0.32]} />
      </mesh>
      <group ref={wheel}>
        {farbblitz.FB_COLORS.map((col, i) => (
          <group key={col} ref={(o) => void (petals.current[i] = o)} scale={0.001}>
            <group rotation={[0, 0, PETAL_ANGLE[col]]}>
              <mesh geometry={petalRimGeo} material={petalRimMat} renderOrder={20} />
              <mesh
                geometry={petalGeo}
                material={mats[col]}
                renderOrder={21}
                position={[0, 0, 0.0008]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  hover.current = col;
                  document.body.style.cursor = 'pointer';
                }}
                onPointerOut={() => {
                  if (hover.current === col) hover.current = null;
                  document.body.style.cursor = '';
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  document.body.style.cursor = '';
                  onPick(col);
                }}
              />
            </group>
            <mesh geometry={markGeo} material={markMat(col)} renderOrder={24} position={[Math.cos(PETAL_ANGLE[col]) * 0.061, Math.sin(PETAL_ANGLE[col]) * 0.061, 0.002]} raycast={() => null} />
          </group>
        ))}
        {/* the hub: white disc with the bolt, tinted by the hovered colour */}
        <mesh geometry={hubGeo} material={petalRimMat} renderOrder={22} position={[0, 0, 0.0004]} />
        <mesh geometry={boltGeo} material={hubMat} renderOrder={23} position={[0, 0, 0.0012]} />
      </group>
    </>
  );
}

/** a card's resting yaw and offset on the discard pile (stable per card) */
function discardPose(id: number): { yaw: number; x: number; z: number } {
  const h = Math.sin(id * 12.9898) * 43758.5453;
  const f = h - Math.floor(h);
  const g = (Math.sin(id * 78.233) * 12345.678) % 1;
  return { yaw: (f - 0.5) * 0.9, x: (g - 0.5) * 0.02, z: (f - 0.5) * 0.02 };
}

function discardTarget(id: number, layer: number): { pos: THREE.Vector3; quat: THREE.Quaternion } {
  const p = discardPose(id);
  return {
    pos: new THREE.Vector3(DISCARD_POS.x + p.x, FELT_Y + 0.0006 + layer * 0.0005, DISCARD_POS.z + p.z),
    quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, p.yaw, 'YXZ')),
  };
}

/** radial alpha textures: a soft light pool, and a thin ring for the ripple */
function radialTex(stops: [number, number][]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of stops) grad.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const poolTex = radialTex([
  [0, 1],
  [0.42, 0.85],
  [0.7, 0.3],
  [1, 0],
]);

function DiscardPile({ top, hidden }: { top: Card[]; hidden: ReadonlySet<number> }) {
  return (
    <group>
      {top.map((c, i) =>
        hidden.has(c.id) ? null : (
          <group key={c.id} {...(() => {
            const t = discardTarget(c.id, i);
            return { position: t.pos, quaternion: t.quat, scale: PILE_S };
          })()}>
            <CardMesh card={c} />
          </group>
        ),
      )}
    </group>
  );
}

// ---------- flights ----------
interface Flight {
  card: Card | null;
  from: THREE.Vector3;
  fromQ: THREE.Quaternion;
  to: THREE.Vector3;
  toQ: THREE.Quaternion;
  /** live target (a slot in my hand that is still gliding) */
  target?: () => { pos: THREE.Vector3; quat: THREE.Quaternion } | null;
  start: number;
  dur: number;
  /** where it really leaves from, read once as it sets off (a card still gliding in my hand) */
  source?: () => { pos: THREE.Vector3; quat: THREE.Quaternion } | null;
  /** card scale at the start / end (piles are bigger), default 1 */
  fromS?: number;
  toS?: number;
  /** card id to un-hide on the discard pile when it lands */
  reveal?: number;
  /** clock ms it stays lying where it landed (a card the pile does not draw any more) */
  until?: number;
  /** it rolls a little on the way and settles with a small hop */
  bounce?: boolean;
}

function FlyingCard({ f, now }: { f: Flight; now: () => number }) {
  const g = useRef<THREE.Group>(null);
  const left = useRef(false);
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    if (f.source && !left.current && now() >= f.start) {
      left.current = true;
      const at = f.source();
      if (at) {
        f.from.copy(at.pos);
        f.fromQ.copy(at.quat);
      }
    }
    const t = THREE.MathUtils.clamp((now() - f.start) / f.dur, 0, 1);
    o.visible = now() >= f.start;
    // a discard stays until the card on the pile has taken over, so nothing blinks
    o.visible = o.visible && now() < Math.max(f.until ?? 0, f.start + f.dur) + (f.reveal === undefined ? 0 : 120);
    const live = f.target?.();
    if (live) {
      f.to.copy(live.pos);
      f.toQ.copy(live.quat);
    }
    // smooth start and soft landing
    const bounce = f.bounce && !calm();
    // with a bounce the card arrives early and uses the rest of the time to hop once
    const go = bounce ? Math.min(1, t / 0.85) : t;
    const hop = bounce && t > 0.85 && t < 1 ? Math.sin((Math.PI * (t - 0.85)) / 0.15) : 0;
    const e = 0.5 - Math.cos(Math.PI * go) / 2;
    const e2 = 1 - Math.pow(1 - go, 3);
    o.position.lerpVectors(f.from, f.to, e);
    o.position.y += Math.sin(Math.PI * go) * 0.1 + hop * 0.005;
    o.quaternion.slerpQuaternions(f.fromQ, f.toQ, e2 * 0.6 + e * 0.4);
    if (bounce) o.rotateZ(Math.sin(Math.PI * go) * 0.18);
    const size = THREE.MathUtils.lerp(f.fromS ?? 1, f.toS ?? 1, e);
    o.scale.setScalar(size * (1 + hop * 0.02));
    // while it is still tilted near the pile, its lower edge stays above it
    if (bounce && go > 0.5) o.position.y = Math.max(o.position.y, f.to.y + 0.0004 + (CARD_H / 2) * size * Math.sin(Math.min(o.quaternion.angleTo(f.toQ), Math.PI / 2)));
  });
  return (
    <group ref={g} visible={false}>
      <CardMesh card={f.card} />
    </group>
  );
}

// ---------- indicator ----------
type BadgeIcon = 'draw' | 'draw4' | 'skip' | 'reverse' | 'wild' | 'caught' | 'call' | 'turn';
interface Badge {
  key: number;
  text: string;
  sub?: string;
  color: string;
  icon: BadgeIcon;
}

/** "your turn" is only a quick flash: the glow around my hand keeps saying it */
const TURN_BADGE_MS = 1200;
/** how long a badge stays (matches the fb-badge animations in styles.css) */
const BADGE_MS = 1900;

function BadgeGlyph({ icon }: { icon: BadgeIcon }) {
  const common = { className: 'fb-badge__icon', viewBox: '0 0 48 48', 'aria-hidden': true } as const;
  switch (icon) {
    case 'draw':
      return (
        <svg {...common}>
          <rect x="7" y="13" width="20" height="28" rx="5" transform="rotate(-12 17 27)" />
          <rect x="21" y="7" width="20" height="28" rx="5" transform="rotate(10 31 21)" />
        </svg>
      );
    case 'draw4':
      return (
        <svg {...common}>
          {(['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6'] as const).map((c, i) => (
            <rect key={c} x={6 + (i % 2) * 19} y={6 + Math.floor(i / 2) * 19} width="17" height="17" rx="5" style={{ fill: c }} />
          ))}
        </svg>
      );
    case 'skip':
      return (
        <svg {...common}>
          <circle cx="24" cy="24" r="15" fill="none" strokeWidth="6" />
          <path d="M13 35 35 13" fill="none" strokeWidth="6" strokeLinecap="round" />
        </svg>
      );
    case 'reverse':
      return (
        <svg {...common}>
          <path d="M10 19h22l-6-7M38 29H16l6 7" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'wild':
      return (
        <svg {...common}>
          {(['#e0413a', '#f2b51d', '#2f6fd6', '#2f9e5b'] as const).map((c, i) => (
            <path key={c} d="M24 24V7a17 17 0 0 1 17 17Z" transform={`rotate(${i * 90} 24 24)`} style={{ fill: c }} />
          ))}
        </svg>
      );
    case 'caught':
      return (
        <svg {...common}>
          <path d="M24 8v20" fill="none" strokeWidth="7" strokeLinecap="round" />
          <circle cx="24" cy="38" r="4.5" />
        </svg>
      );
    case 'turn':
      return (
        <svg {...common}>
          <rect x="6" y="12" width="17" height="26" rx="4" transform="rotate(-18 14 25)" />
          <rect x="15.5" y="9" width="17" height="26" rx="4" />
          <rect x="25" y="12" width="17" height="26" rx="4" transform="rotate(18 34 25)" />
        </svg>
      );
    case 'call':
      return (
        <svg {...common}>
          <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
        </svg>
      );
  }
}

/** a Gnadenlos number card with a swap rule */
const harshNum = (game: View, c: Card, n: number) => game.mode === 'gnadenlos' && c.kind === 'num' && c.n === n;

function badgeFor(e: GameEvent, game: View, name: (id: string) => string): Omit<Badge, 'key'> | null {
  if (e.type === 'played') {
    const c = e.card;
    const col = CARD_HEX[e.color];
    const value = farbblitz.DRAW_VALUE[c.kind];
    if (value !== undefined) {
      const n = Math.max(value, game.pending);
      const stacked = game.pending > value ? 'gestapelt!' : undefined;
      if (c.kind === 'draw2') return { icon: 'draw', text: `+${n}`, color: col, sub: stacked };
      if (c.kind === 'wild4r') return { icon: 'reverse', text: `+${n}`, color: col, sub: `Kehrt um · Farbe: ${COLOR_LABEL[e.color]}` };
      return { icon: 'draw4', text: `+${n}`, color: col, sub: stacked ?? `Farbe: ${COLOR_LABEL[e.color]}` };
    }
    if (c.kind === 'skipAll') return { icon: 'skip', text: 'Alle aussetzen', color: col, sub: `${name(e.player)} ist nochmal dran` };
    if (c.kind === 'discardAll') return { icon: 'draw', text: 'Alles ablegen', color: col, sub: `alle ${COLOR_LABEL[e.color]}en Karten` };
    if (c.kind === 'roulette') return { icon: 'wild', text: 'Roulette!', color: '#f2b51d', sub: 'Farbe nennen und ziehen' };
    if (harshNum(game, c, 7)) return { icon: 'reverse', text: 'Tausch!', color: col };
    if (harshNum(game, c, 0)) return { icon: 'reverse', text: 'Weitergeben!', color: col, sub: 'alle Hände wandern' };
    if (c.kind === 'skip') return { icon: 'skip', text: 'Aussetzen', color: col };
    if (c.kind === 'reverse') return { icon: 'reverse', text: 'Kehrt um', color: col, sub: 'Richtungswechsel' };
    if (c.kind === 'wild') return { icon: 'wild', text: `${COLOR_LABEL[e.color]}!`, color: col, sub: 'Farbwahl' };
    return null;
  }
  if (e.type === 'swapped') return { icon: 'reverse', text: 'Tausch!', color: '#f2b51d', sub: `${name(e.a)} ⇄ ${name(e.b)}` };
  if (e.type === 'rotated') return { icon: 'reverse', text: 'Weitergeben!', color: '#f2b51d', sub: 'alle Hände wandern' };
  if (e.type === 'roulette') return { icon: 'wild', text: `${COLOR_LABEL[e.color]}!`, color: CARD_HEX[e.color], sub: `${name(e.player)} zieht bis ${COLOR_LABEL[e.color]}` };
  if (e.type === 'out') return { icon: 'caught', text: 'Raus!', color: '#ff5a4e', sub: `${name(e.player)} · ${e.count} Karten` };
  if (e.type === 'caught') return { icon: 'caught', text: 'Erwischt!', color: '#ff5a4e', sub: `${name(e.player)} zieht 2` };
  // only the last card is announced (a call at two cards stays quiet until the player is really down to one)
  if (e.type === 'lastCard') return { icon: 'call', text: 'Farbblitz!', color: '#f2b51d', sub: name(e.player) };
  return null;
}

function Indicator({ badge }: { badge: Badge | null }) {
  if (!badge) return null;
  const turn = badge.icon === 'turn';
  return (
    <Html position={[0, 0.98, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }} portal={overlayHost}>
      <div className={turn ? String.raw`-translate-y-[17vh] [&_.fb-badge\_\_plate]:![font-size:clamp(24px,3.4vw,38px)] [&_.fb-badge\_\_burst]:!hidden [&_.fb-badge\_\_sub]:!text-[13px]` : undefined}>
      <div key={badge.key} className="fb-badge" style={{ ['--bc' as string]: badge.color, ['--bms' as string]: `${turn ? TURN_BADGE_MS : BADGE_MS}ms` }}>
        <div className="fb-badge__burst">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ ['--a' as string]: `${i * 30 + (i % 2) * 8}deg`, ['--l' as string]: i % 2 ? 0.7 : 1 }} />
          ))}
        </div>
        <div className="fb-badge__plate">
          <BadgeGlyph icon={badge.icon} />
          <span className="fb-badge__text">{badge.text}</span>
        </div>
        {badge.sub && <span className="fb-badge__sub">{badge.sub}</span>}
      </div>
      </div>
    </Html>
  );
}

/** how many cards are waiting for whoever cannot stack on top: it pops each time it grows */
function PendingTotal({ n }: { n: number }) {
  return (
    <Html position={[DISCARD_POS.x, FELT_Y + 0.12, DISCARD_POS.z]} center zIndexRange={[25, 0]} style={{ pointerEvents: 'none' }} portal={overlayHost}>
      <div
        key={n}
        className="animate-stack-pop motion-reduce:animate-none select-none whitespace-nowrap text-[clamp(44px,6vw,76px)] font-[900] [line-height:1] tabular-nums [color:#ffd23a] [-webkit-text-stroke:6px_#1b1d2e] [paint-order:stroke_fill] [filter:drop-shadow(0_6px_0_rgba(27,_29,_46,_0.55))] data-[harsh]:[color:#ff5a4e]"
        data-harsh={harshDeck || undefined}
        role="status"
        aria-label={`${n} Karten liegen an`}
      >
        +{n}
      </div>
    </Html>
  );
}

// ---------- scene ----------
/** seat colours in table order, starting with mine */
function seatColors({ game, myId }: FbSceneProps): string[] {
  const n = game.players.length;
  const me = Math.max(0, game.players.findIndex((p) => p.id === myId));
  return Array.from({ length: n }, (_, k) => game.players[(me + k) % n]!.color);
}

/**
 * A fixed layer over the canvas for the name plates and badges. Without it drei's Html picks its
 * container from the event system, which connects a moment after mount: the overlay is then rebuilt
 * empty and a plate that does not re-render stays invisible.
 */
const overlayHost: { current: HTMLDivElement } = { current: null as unknown as HTMLDivElement };

export function FbScene(props: FbSceneProps) {
  harshDeck = props.game.mode === 'gnadenlos';
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  if (host) overlayHost.current = host;
  return (
    <div className="fb-scene-wrap">
      <div ref={setHost} className="fb-overlay" />
      {host && <SceneCanvas {...props} />}
    </div>
  );
}

/** the living-room table, slowly circling: the landing and lobby backdrop */
export function FbBoardPreview({ onReady, active = true }: { onReady?: () => void; active?: boolean }) {
  const seats = ['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6'];
  harshDeck = false;
  return (
    <Canvas frameloop="never" shadows dpr={[1, 1.5]} camera={{ fov: 50, near: 0.05, far: 30, position: [0, 1.45, 1.25] }} gl={{ antialias: true }} style={{ width: '100%', height: '100%', pointerEvents: 'none' }}>
      <color attach="background" args={['#1c1411']} />
      <Exposure value={0.78} />
      <AdaptiveQuality />
      <OrbitControls target={[0, 0.72, 0]} enableZoom={false} enablePan={false} enableRotate={false} autoRotate autoRotateSpeed={0.35} />
      <Lights />
      <Suspense fallback={null}>
        <Table />
        <LivingRoom seats={seats} />
        <DrawPile count={60} canDraw={false} onDraw={() => {}} />
        <PreviewWarmup active={active} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}

function SceneCanvas(props: FbSceneProps) {
  return (
    <Canvas
      shadows
      dpr={SCENE_DPR}
      camera={{ fov: 55, near: 0.05, far: 30, position: [0, 1.3, 1.12] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
      onPointerMissed={() => (document.body.style.cursor = '')}
    >
      <color attach="background" args={['#1c1411']} />
      {LOW_POWER && <ShadowThrottle />}
      <CameraRig />
      <Lights />
      <Suspense fallback={null}>
        <Table />
        <LivingRoom seats={seatColors(props)} />
        <Content {...props} />
        <SceneReady onReady={props.onReady} />
      </Suspense>
    </Canvas>
  );
}

function Content({ game, events, eventsSeq, myId, playable, onPlay, onDraw, canDraw, wild, onPickColor }: FbSceneProps) {
  const { camera, clock } = useThree();
  const n = game.players.length;
  const meIdx = Math.max(0, game.players.findIndex((p) => p.id === myId));
  const rel = (i: number) => (i - meIdx + n) % n;
  const myTurn = game.phase === 'playing' && game.players[game.current]?.id === myId;
  const me = game.players[meIdx];
  const [flights, setFlights] = useState<Flight[]>([]);
  /** discards still flying to the pile */
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set());
  /** my drawn cards still flying in: id -> landing time */
  const [arriving, setArriving] = useState<ReadonlyMap<number, number>>(new Map());
  /** cards still flying to each player (their fans show them once they land) */
  const [lag, setLag] = useState<Readonly<Record<string, number>>>({});
  const [badge, setBadge] = useState<Badge | null>(null);
  /** knocked-out players whose cards have been laid down ("events:player"); until then they still sit there */
  const [laid, setLaid] = useState<ReadonlySet<string>>(new Set());
  /** a figure's current reaction (shocked by a +4, grinning on a win or its last card) */
  const [moods, setMoods] = useState<Record<string, Mood>>({});
  const moodTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  /** clock ms the last shuffle started */
  const [shuffleAt, setShuffleAt] = useState(-1e9);
  /** the new pile shows once the gathered discards have arrived */
  const [pileGone, setPileGone] = useState(false);
  const badgeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** animations play one after the other: the next starts when the last one ends */
  const queueEnd = useRef(0);
  /** was it my turn after the last events (the "your turn" badge shows on the change) */
  const wasMine = useRef(false);
  /** my hand before the latest events (cards new after a swap wait until it lands) */
  const nowMs = () => clock.elapsedTime * 1000;
  const latest = useRef({ game, myId });
  latest.current = { game, myId };

  /** where a player's cards are held (world) */
  const seatPose = (playerId: string): { pos: THREE.Vector3; quat: THREE.Quaternion } => {
    const g = latest.current.game;
    const i = g.players.findIndex((p) => p.id === playerId);
    if (playerId === latest.current.myId || i < 0) {
      const pos = MY_FAN.clone().applyMatrix4(camera.matrixWorld);
      return { pos, quat: camera.quaternion.clone() };
    }
    const { pos, rotY } = oppFrame(rel(i), g.players.length);
    // backs towards the table: the card's front faces the holder
    return { pos: pos.clone().add(new THREE.Vector3(0, 0.03, 0)), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, rotY + Math.PI, 0, 'YXZ')) };
  };
  const later = (at: number, fn: () => void) => setTimeout(fn, Math.max(0, at - nowMs()));
  /** where a card of `player` starts: my card's own spot, or their fan */
  const seatFrom = (player: string) => seatPose(player);
  /** the current pose of my card's slot (it may still be gliding) */
  const liveSlot = (id: number) => () => {
    const m = myCardWorld.get(id);
    if (!m) return null;
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    m.decompose(pos, quat, new THREE.Vector3());
    return { pos, quat };
  };

  // ---- a swap of hands: my old cards stay in my fan until each one sets off ----
  const [seen, setSeen] = useState({ seq: eventsSeq, hand: game.hand, before: game.hand });
  if (seen.seq !== eventsSeq || seen.hand !== game.hand) setSeen({ seq: eventsSeq, hand: game.hand, before: seen.seq !== eventsSeq ? seen.hand : seen.before });
  /** kept apart from the events: another message (a call, a catch) may well arrive mid-swap */
  const [trade, setTrade] = useState<{ seq: number; hand: Card[]; cards: Card[]; left: number }>({ seq: -1, hand: [], cards: [], left: 0 });
  /** `hand`: what I hold as the first card leaves; `cards`: those leaving, in order */
  const leaving = useMemo(() => {
    const trades = events.some((e) => (e.type === 'rotated' ? e.players.includes(myId ?? '') : e.type === 'swapped' && (e.a === myId || e.b === myId)));
    const all = events.find((e) => e.type === 'discardedAll' && e.player === myId);
    const extra = new Set(all && all.type === 'discardedAll' ? all.cards.map((c) => c.id) : []);
    const played = events.find((e) => e.type === 'played' && e.player === myId);
    const last = played && played.type === 'played' ? played.card.id : null;
    if (all) {
      // the others of that colour first, one by one, the card itself on top
      const cards = [...seen.before.filter((c) => extra.has(c.id)).sort(handOrder), ...seen.before.filter((c) => c.id === last)];
      return { hand: seen.before, cards };
    }
    // a swap: everything but what I put down in the same move
    const cards = trades ? seen.before.filter((c) => c.id !== last).sort(handOrder) : [];
    return { hand: cards, cards };
  }, [events, myId, seen.before]);
  const toGive = leaving.cards;
  if (toGive.length && trade.seq !== eventsSeq && seen.seq === eventsSeq && seen.hand === game.hand) setTrade({ seq: eventsSeq, ...leaving, left: 0 });
  const giving = trade.left < trade.cards.length;
  const gone = new Set(trade.cards.slice(0, trade.left).map((c) => c.id));
  const shownHand = giving ? trade.hand.filter((c) => !gone.has(c.id)) : game.hand;

  // replay what just happened, slowly and in order
  useEffect(() => {
    if (!events.length) return;
    const add: Flight[] = [];
    let t = Math.max(nowMs(), queueEnd.current);
    const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? '?';
    /** when the last badge queued here has been seen long enough */
    let badgeSeen = 0;
    const showBadge = (b: Omit<Badge, 'key'>, at: number, key: number) => {
      const ms = b.icon === 'turn' ? TURN_BADGE_MS : BADGE_MS;
      badgeSeen = at + Math.min(ms, 1300);
      return later(at, () => {
        setBadge({ ...b, key });
        clearTimeout(badgeTimer.current);
        badgeTimer.current = setTimeout(() => setBadge(null), ms);
      });
    };
    const react = (player: string, kind: Mood['kind'], at: number, key: number) =>
      later(at, () => {
        setMoods((m) => ({ ...m, [player]: { kind, key } }));
        clearTimeout(moodTimers.current[player]);
        moodTimers.current[player] = setTimeout(() => setMoods((m) => (m[player]?.key === key ? Object.fromEntries(Object.entries(m).filter(([id]) => id !== player)) : m)), 2300);
      });
    events.forEach((e, ei) => {
      // a draw card that leaves a total open shows it over the pile, not as a banner too
      const b = e.type === 'played' && farbblitz.DRAW_VALUE[e.card.kind] !== undefined && game.pending > 0 ? null : badgeFor(e, game, name);
      // the moment the card lands: a +4 shocks its victim, a +2 sulks, a block annoys, a catch shocks
      if (e.type === 'threat') react(e.player, e.amount >= 4 ? 'shock' : 'sad', t - 150, eventsSeq * 100 + ei);
      else if (e.type === 'skipped') react(e.player, 'angry', t - 150, eventsSeq * 100 + ei);
      else if (e.type === 'caught') react(e.player, 'shock', t, eventsSeq * 100 + ei);
      else if (e.type === 'won' || e.type === 'finished' || e.type === 'lastCard') react(e.player, 'grin', t, eventsSeq * 100 + ei);
      if (e.type === 'dealt') {
        const A = farbblitz.FB_ANIM;
        // a fresh table: nothing from the last game is still flying
        add.length = 0;
        t = nowMs();
        setFlights([]);
        setShuffleAt(t);
        // one riffle per shuffle pass, timed to the cards dropping back together
        for (let pass = 0; pass < 3; pass++) play('riffle', { delay: (pass * A.shuffle) / 3000 + 0.17 });
        t += A.shuffle;
        const total = e.players.length * e.count;
        const pile = pileTop(game.drawCount + total);
        const mineSorted = [...game.hand];
        setLag(Object.fromEntries(e.players.filter((id) => id !== myId).map((id) => [id, e.count])));
        const land = new Map<number, number>();
        let mineN = 0;
        for (let i = 0; i < total; i++) {
          const player = e.players[i % e.players.length]!;
          const start = t + i * A.dealGap;
          const card = player === myId ? (mineSorted[mineN++] ?? null) : null;
          const to = seatPose(player);
          add.push({
            card,
            from: pile.pos.clone(),
            fromQ: pile.quat.clone(),
            fromS: PILE_S,
            to: to.pos,
            toQ: to.quat,
            target: card ? liveSlot(card.id) : undefined,
            start,
            dur: A.dealFly,
          });
          play('deal', { delay: (start - nowMs()) / 1000, volume: card ? 1.1 : 0.8 });
          if (card) land.set(card.id, start + A.dealFly);
          else later(start + A.dealFly, () => setLag((l) => ({ ...l, [player]: Math.max(0, (l[player] ?? 0) - 1) })));
        }
        setArriving(land);
        t += (total - 1) * A.dealGap + A.dealFly;
        // then the first card is turned up onto the discard pile
        const first = game.top[game.top.length - 1];
        if (first) {
          const to = discardTarget(first.id, game.top.length - 1);
          const id = first.id;
          setHidden(new Set([id]));
          add.push({ card: first, from: pile.pos.clone(), fromQ: pile.quat.clone(), fromS: PILE_S, to: to.pos, toQ: to.quat, toS: PILE_S, start: t, dur: A.flip });
          later(t + A.flip, () => setHidden(new Set()));
        }
        t += A.flip;
      } else if (e.type === 'discardedAll') {
        // its cards already went down with the played one
        if (b) showBadge(b, t, eventsSeq * 100 + ei);
        t += farbblitz.FB_ANIM.play * 0.5;
      } else if (e.type === 'swapped' || e.type === 'rotated') {
        // every card changes seats, one after the other
        const pairs: [string, string][] =
          e.type === 'swapped' ? [[e.a, e.b], [e.b, e.a]] : e.players.map((id, k) => [id, e.players[(k + 1) % e.players.length]!] as [string, string]);
        const dur = farbblitz.FB_ANIM.swap * 0.8;
        /** cards this player holds afterwards */
        const held = (id: string) => game.players.find((p) => p.id === id)?.count ?? 0;
        const bump = (id: string, by: number) => setLag((l) => ({ ...l, [id]: (l[id] ?? 0) + by }));
        /** my new cards fly into their own slots and show only once they are there */
        const land = new Map<number, number>();
        let spread = 0;
        const gapFor = (n: number) => Math.min(70, farbblitz.FB_ANIM.swapSpread / Math.max(1, n - 1));
        /** my new cards set off once my old ones are on their way */
        const myTurnover = toGive.length ? (toGive.length - 1) * gapFor(toGive.length) + 60 : 0;
        for (const [a, bId] of pairs) {
          // what `a` hands over is what `bId` holds afterwards
          const n = held(bId);
          const gap = gapFor(n);
          const wait = bId === myId ? myTurnover : 0;
          spread = Math.max(spread, wait + (n - 1) * gap);
          const from = seatPose(a);
          const to = seatPose(bId);
          // until its cards leave, a hand still shows what it is about to give away
          if (a !== myId) bump(a, held(a) - n);
          for (let k = 0; k < n; k++) {
            const start = t + wait + k * gap;
            /** one of mine leaving its own slot, or one coming to me */
            const out = a === myId ? (toGive[k] ?? null) : null;
            const inc = bId === myId ? (game.hand[k] ?? null) : null;
            add.push({ card: out ?? inc, from: from.pos.clone(), fromQ: from.quat.clone(), source: out ? liveSlot(out.id) : undefined, to: to.pos.clone(), toQ: to.quat.clone(), target: inc ? liveSlot(inc.id) : undefined, start, dur });
            if (inc) land.set(inc.id, start + dur);
            if (out) later(start, () => setTrade((s) => (s.seq === eventsSeq ? { ...s, left: Math.max(s.left, k + 1) } : s)));
            if (a !== myId) later(start, () => bump(a, 1));
            if (bId !== myId) later(start + dur, () => bump(bId, -1));
            if (k % 3 === 0) play('deal', { delay: (start - nowMs()) / 1000, volume: 0.6 });
          }
        }
        if (land.size) setArriving((m) => new Map([...m, ...land]));
        if (b) showBadge(b, t, eventsSeq * 100 + ei);
        t += farbblitz.FB_ANIM.swap + spread;
      } else if (e.type === 'out') {
        // the hand slides under the draw pile
        const from = seatPose(e.player);
        const to = pileTop(0);
        const n = Math.min(8, e.count);
        for (let k = 0; k < n; k++) add.push({ card: null, from: from.pos.clone(), fromQ: from.quat.clone(), to: to.pos.clone(), toQ: to.quat.clone(), toS: PILE_S, start: t + 250 + k * 70, dur: 600 });
        const key = `${eventsSeq}:${e.player}`;
        later(t + 250, () => setLaid((l) => new Set(l).add(key)));
        if (b) showBadge(b, t, eventsSeq * 100 + ei);
        t += farbblitz.FB_ANIM.out;
      } else if (e.type === 'reshuffled') {
        // the old discards slide over face down, then the new pile is shuffled
        const A = farbblitz.FB_ANIM;
        const shown = Math.min(e.count, farbblitz.RESHUFFLE_SHOWN);
        const to = pileTop(e.count);
        setPileGone(true);
        for (let i = 0; i < shown; i++) {
          const start = t + i * A.gatherGap;
          const from = discardTarget(5000 + i, i);
          add.push({ card: null, from: from.pos, fromQ: from.quat, fromS: PILE_S, to: to.pos.clone(), toQ: to.quat.clone(), toS: PILE_S, start, dur: A.gather });
          play('deal', { delay: (start - nowMs()) / 1000, volume: 0.7 });
        }
        t += A.gather + (shown - 1) * A.gatherGap;
        later(t, () => setPileGone(false));
        setShuffleAt(t);
        for (let pass = 0; pass < 3; pass++) play('riffle', { delay: (t - nowMs() + (pass * A.shuffle) / 3) / 1000 + 0.17 });
        t += A.shuffle;
      } else if (e.type === 'played') {
        const next = events[ei + 1];
        const extra = next?.type === 'discardedAll' && next.player === e.player ? [...next.cards].sort(handOrder) : [];
        /** lowest layer of this move: every card lands on the one before it, the played one last */
        const base = Math.max(0, game.top.length - extra.length - 1);
        const layer = extra.length ? base + extra.length : Math.max(0, game.top.findIndex((c) => c.id === e.card.id));
        if (extra.length) {
          const gap = farbblitz.FB_ANIM.discardGap;
          const fly = farbblitz.FB_ANIM.play * 0.8;
          const fan = seatFrom(e.player);
          const mineToo = e.player === myId;
          // the other players' fans lose the cards one by one as well
          const player = e.player;
          if (!mineToo) setLag((l) => ({ ...l, [player]: (l[player] ?? 0) - extra.length - 1 }));
          /** the played card sets off after the last of the others */
          const last = t + extra.length * gap + 100;
          extra.forEach((card, k) => {
            const start = t + k * gap;
            const to = discardTarget(card.id, base + k);
            const inPile = game.top.some((c) => c.id === card.id);
            add.push({ card, from: fan.pos.clone(), fromQ: fan.quat.clone(), source: mineToo ? liveSlot(card.id) : undefined, to: to.pos, toQ: to.quat, toS: PILE_S, start, dur: fly, reveal: inPile ? card.id : undefined, until: inPile ? undefined : last + farbblitz.FB_ANIM.play });
            const id = card.id;
            setHidden((h) => new Set([...h, id]));
            later(start + fly, () => setHidden((h) => { const n = new Set(h); n.delete(id); return n; }));
            if (mineToo) later(start, () => setTrade((s) => (s.seq === eventsSeq ? { ...s, left: Math.max(s.left, k + 1) } : s)));
            else later(start, () => setLag((l) => ({ ...l, [player]: (l[player] ?? 0) + 1 })));
            play('deal', { delay: (start - nowMs()) / 1000, volume: 0.8 });
          });
          if (mineToo) later(last, () => setTrade((s) => (s.seq === eventsSeq ? { ...s, left: s.cards.length } : s)));
          else later(last, () => setLag((l) => ({ ...l, [player]: (l[player] ?? 0) + 1 })));
          t = last;
        }
        const to = discardTarget(e.card.id, layer);
        let from: { pos: THREE.Vector3; quat: THREE.Quaternion };
        /** my card leaves at the size it was hovered at */
        let mineS = 1;
        const mine = myCardWorld.get(e.card.id);
        const placed = wildPose && wildPose.id === e.card.id ? wildPose : null;
        wildPose = null;
        if (placed) from = { pos: placed.pos, quat: placed.quat };
        else if (e.player === myId && mine) {
          const pos = new THREE.Vector3();
          const quat = new THREE.Quaternion();
          const scale = new THREE.Vector3();
          mine.decompose(pos, quat, scale);
          mineS = scale.x;
          from = { pos, quat };
        } else from = seatPose(e.player);
        const dur = farbblitz.FB_ANIM.play;
        add.push({ card: e.card, from: from.pos, fromQ: from.quat, fromS: placed ? placed.s : mineS, source: extra.length && e.player === myId ? liveSlot(e.card.id) : undefined, to: to.pos, toQ: to.quat, toS: PILE_S, start: t, dur, reveal: e.card.id, bounce: true });
        const id = e.card.id;
        setHidden((h) => new Set([...h, id]));
        later(t + dur, () =>
          setHidden((h) => {
            const next = new Set(h);
            next.delete(id);
            return next;
          }),
        );
        if (b) showBadge(b, t + dur * 0.8, eventsSeq * 100 + ei);
        t += dur;
      } else if (e.type === 'drew' && farbblitz.doomed(events, ei)) {
        // no point dealing cards to somebody who is out with them
        if (b) showBadge(b, t, eventsSeq * 100 + ei);
        t += farbblitz.DOOMED_MS;
      } else if (e.type === 'drew') {
        if (b) showBadge(b, t, eventsSeq * 100 + ei);
        const gap = farbblitz.FB_ANIM.drawGap(e.count);
        const dur = farbblitz.FB_ANIM.draw;
        const mineDraw = e.player === myId;
        const player = e.player;
        if (!mineDraw) setLag((l) => ({ ...l, [player]: (l[player] ?? 0) + e.count }));
        const cards = mineDraw ? (e.cards ?? []) : [];
        for (let i = 0; i < e.count; i++) {
          const card = cards[i] ?? null;
          const start = t + i * gap;
          const to = seatPose(player);
          add.push({
            card,
            from: pileTop(game.drawCount).pos,
            fromQ: pileTop(game.drawCount).quat,
            fromS: PILE_S,
            to: to.pos,
            toQ: to.quat,
            // my cards fly straight into their own slot in my fan
            target: card ? liveSlot(card.id) : undefined,
            start,
            dur,
          });
          if (card) setArriving((a) => new Map(a).set(card.id, start + dur));
          else later(start + dur, () => setLag((l) => ({ ...l, [player]: Math.max(0, (l[player] ?? 0) - 1) })));
        }
        t += dur + (e.count - 1) * gap;
      } else if (b) {
        showBadge(b, t, eventsSeq * 100 + ei);
        if (e.type === 'caught') t += 500;
      }
    });
    // my turn starts: say so once the table has shown everything before it
    const mineNow = game.phase === 'playing' && game.players[game.current]?.id === myId;
    const meP = game.players.find((p) => p.id === myId);
    if (mineNow && !wasMine.current && meP)
      showBadge(
        { icon: 'turn', text: 'Du bist dran!', color: meP.color },
        Math.max(t + 120, badgeSeen),
        eventsSeq * 100 + 99,
      );
    wasMine.current = mineNow;
    queueEnd.current = t;
    if (add.length) setFlights((f) => [...f.filter((x) => nowMs() < x.start + x.dur), ...add]);
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsSeq]);

  /** the pending total as shown: it grows once the card that raised it has landed */
  const [stack, setStack] = useState(0);
  useEffect(() => {
    const wait = game.pending ? Math.max(0, queueEnd.current - nowMs()) : 0;
    const timer = setTimeout(() => setStack(game.pending), wait);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.pending, eventsSeq]);

  /** cards a player who just got knocked out still holds until they are laid down (0: none) */
  const stillHeld = (id: string) => {
    const out = events.find((e) => e.type === 'out' && e.player === id);
    if (!out || out.type !== 'out' || laid.has(`${eventsSeq}:${id}`)) return 0;
    return out.count - events.reduce((sum, e) => sum + (e.type === 'drew' && e.player === id ? e.count : 0), 0);
  };

  const cur = game.players[game.current];
  return (
    <>
      <DrawPile count={pileGone ? 0 : game.drawCount} canDraw={canDraw} onDraw={onDraw} />
      <Shuffle start={shuffleAt} now={nowMs} height={Math.max(0.001, game.drawCount * 0.00028)} />
      <DiscardPile top={game.top} hidden={hidden} />
      <TableIndicators
        feltY={FELT_Y}
        dir={game.dir}
        ringColor={CARD_HEX[game.activeColor]}
        n={n}
        current={cur && game.phase === 'playing' ? rel(game.current) : null}
        currentColor={cur?.color ?? '#ffffff'}
      />
      {game.players.map((p, i) =>
        i === meIdx && p.id === myId ? null : (
          <Opponent key={p.id} p={p} k={rel(i)} n={n} current={game.phase === 'playing' && i === game.current} shown={stillHeld(p.id) || p.count - (lag[p.id] ?? 0)} limit={game.mode === 'gnadenlos' ? farbblitz.MERCY_LIMIT : 0} mood={moods[p.id]} />
        ),
      )}
      {me && me.id === myId && <MyHand hand={shownHand} playable={giving ? NONE : playable} myTurn={myTurn} onPlay={onPlay} color={me.color} arriving={arriving} held={wild?.id ?? null} />}
      {wild && <WildPicker key={wild.id} card={wild} onPick={onPickColor} />}
      {flights.map((f, i) => (
        <FlyingCard key={`${f.start}-${i}`} f={f} now={nowMs} />
      ))}
      <Indicator badge={badge} />
      {stack > 0 && !wild && game.phase === 'playing' && <PendingTotal n={stack} />}
    </>
  );
}

useGLTF.preload(modelUrl);
useGLTF.preload(roomUrl);
if (FIGURES) {
  useGLTF.preload(charUrl);
  useGLTF.preload(handsUrl);
}
