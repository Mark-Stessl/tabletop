// 3D Farbblitz table (metres, y up). Pure view of the player's game view: the round table
// (models/farbblitz.glb, assets/farbblitz.py), your own fan of cards held in front of the camera,
// the other players' hands holding their card backs round the table with name plates, the draw
// pile and the discard pile in the middle, a ring of arrows that turns the way play goes, a glow
// at the edge in front of whoever's turn it is, and a big bold indicator over the piles when an
// action card is played. Cards fly between hands and piles.

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import type { farbblitz } from '@tabletop/shared';
import modelUrl from './models/farbblitz.glb?url';
import { backTexture, CARD_HEX, COLOR_LABEL, faceTexture } from './cardArt';

type Card = farbblitz.Card;
type View = farbblitz.View;
type GameEvent = farbblitz.GameEvent;

export interface FbSceneProps {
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
}

// ---------- dimensions ----------
export const CARD_W = 0.063;
export const CARD_H = 0.088;
const FELT_Y = 0.7445;
/** opponents' fans: distance from the centre and height */
const SEAT_R = 0.86;
const FAN_Y = 0.95;
const DRAW_POS = new THREE.Vector3(-0.11, FELT_Y, 0.02);
const DISCARD_POS = new THREE.Vector3(0.1, FELT_Y, 0.0);
/** my fan, in camera space */
const MY_FAN = new THREE.Vector3(0, -0.13, -0.45);
const MY_R = 0.2;

/** seat k places after me (k = 0: me), clockwise seen from above; the next player sits on my left */
function seatXZ(k: number, n: number, r = SEAT_R): [number, number] {
  const a = (k * Math.PI * 2) / n;
  return [-Math.sin(a) * r, Math.cos(a) * r];
}

// ---------- card mesh ----------
const cardGeo = (() => {
  const w = CARD_W / 2;
  const h = CARD_H / 2;
  const r = 0.005;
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
  const g = new THREE.ShapeGeometry(s, 4);
  const pos = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / CARD_W + 0.5, pos.getY(i) / CARD_H + 0.5);
  return g;
})();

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
const faceMat = (c: Card, dim = false) => cardMat(faceTexture(c), `f${c.color}${c.kind}${c.n}`, dim);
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
const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0.05 });
const feltMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
const skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7 });

function Table() {
  const { nodes } = useGLTF(modelUrl) as unknown as Model;
  return (
    <group>
      <mesh geometry={nodes.fb_table!.geometry} material={woodMat} castShadow receiveShadow />
      <mesh geometry={nodes.fb_felt!.geometry} material={feltMat} receiveShadow />
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[6, 48]} />
        <meshStandardMaterial color="#3a2a20" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#ffe9cf', '#2a1d16', 0.9]} />
      <directionalLight
        position={[0.6, 3, 0.9]}
        intensity={2.2}
        color="#fff2dd"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-left={-1.3}
        shadow-camera-right={1.3}
        shadow-camera-top={1.3}
        shadow-camera-bottom={-1.3}
        shadow-camera-near={0.5}
        shadow-camera-far={5}
      />
      {/* warm lamp over the table */}
      <pointLight position={[0, 1.9, 0]} intensity={1.6} distance={4} decay={2} color="#ffd9a0" />
    </>
  );
}

// ---------- camera ----------
function CameraRig() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    // keep the table's width in view: a horizontal half-angle of ~44°, more distance on tall screens
    const vfov = THREE.MathUtils.clamp((2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(44)) / aspect) * 180) / Math.PI, 52, 80);
    const back = aspect < 1 ? (1 - aspect) * 0.9 : 0;
    cam.fov = vfov;
    cam.position.set(0, 1.36 + back * 0.6, 1.34 + back);
    cam.lookAt(0, 0.7, -0.08);
    cam.updateProjectionMatrix();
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

/** world matrices of my cards, for flights that start in my hand */
const myCardWorld = new Map<number, THREE.Matrix4>();

function MyCard({
  card,
  angle,
  index,
  playable,
  myTurn,
  onPlay,
}: {
  card: Card;
  angle: number;
  index: number;
  playable: boolean;
  myTurn: boolean;
  onPlay: (c: Card) => void;
}) {
  const g = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  // new cards slide in from above
  const start = useRef(true);
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    const lift = (hover && playable ? 0.028 : 0) + (playable && myTurn ? 0.008 : 0);
    const r = MY_R + lift;
    const tx = -Math.sin(angle) * r;
    const ty = Math.cos(angle) * r - MY_R;
    const tz = index * 0.0016;
    if (start.current) {
      start.current = false;
      o.position.set(tx, ty + 0.25, tz);
      o.rotation.z = angle;
    }
    const k = 1 - Math.exp(-dt * 14);
    o.position.x += (tx - o.position.x) * k;
    o.position.y += (ty - o.position.y) * k;
    o.position.z = tz;
    o.rotation.z += (angle - o.rotation.z) * k;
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
        document.body.style.cursor = playable ? 'pointer' : 'not-allowed';
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = '';
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (playable) onPlay(card);
      }}
    >
      <CardMesh card={card} dim={myTurn && !playable} shadow={false} />
    </group>
  );
}

function MyHand({ hand, playable, myTurn, onPlay, color }: { hand: Card[]; playable: ReadonlySet<number>; myTurn: boolean; onPlay: (c: Card) => void; color: string }) {
  const { camera, size } = useThree();
  const root = useRef<THREE.Group>(null);
  const { nodes } = useGLTF(modelUrl) as unknown as Model;
  const sorted = useMemo(() => [...hand].sort(handOrder), [hand]);
  const aspect = size.width / Math.max(1, size.height);
  const cuff = useMemo(() => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8 }), [color]);
  // narrow screens: a tighter fan
  const spread = Math.min(1.5, aspect < 1 ? 0.9 + aspect * 0.4 : 1.5);
  const angles = fanAngles(sorted.length, 0.17, spread);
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
  const showHands = sorted.length > 0;
  return (
    <group ref={root}>
      {sorted.map((c, i) => (
        <MyCard key={c.id} card={c} angle={angles[i]!} index={i} playable={playable.has(c.id)} myTurn={myTurn} onPlay={onPlay} />
      ))}
      {showHands && (
        <>
          {/* turned to face the camera (the holder); the half turn mirrors the fan angle */}
          <group position={onCard(first, -CARD_W / 2 + 0.004, -CARD_H / 2 + 0.012)} rotation={[0, Math.PI, -first]}>
            <mesh geometry={nodes.fb_hand_l!.geometry} material={skinMat} />
            <mesh geometry={nodes.fb_cuff_l!.geometry} material={cuff} />
          </group>
          <group position={onCard(last, CARD_W / 2 - 0.004, -CARD_H / 2 + 0.012)} rotation={[0, Math.PI, -last]}>
            <mesh geometry={nodes.fb_hand_r!.geometry} material={skinMat} />
            <mesh geometry={nodes.fb_cuff_r!.geometry} material={cuff} />
          </group>
        </>
      )}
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

function Opponent({ p, k, n, current }: { p: farbblitz.ViewPlayer; k: number; n: number; current: boolean }) {
  const { nodes } = useGLTF(modelUrl) as unknown as Model;
  const { pos, rotY } = useMemo(() => oppFrame(k, n), [k, n]);
  const count = Math.min(p.count, 30);
  const angles = fanAngles(count, 0.16, 1.3);
  const cuff = useMemo(() => new THREE.MeshStandardMaterial({ color: p.color, flatShading: true, roughness: 0.8 }), [p.color]);
  const bob = useRef<THREE.Group>(null);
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
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <group ref={bob}>
        {/* leaned back towards the holder (local -z), backs towards the table */}
        <group rotation={[-0.3, 0, 0]}>
          {angles.map((a, i) => (
            <group key={i} position={[-Math.sin(a) * OPP_R, Math.cos(a) * OPP_R - OPP_R, -i * 0.0012]} rotation={[0, 0, a]}>
              <group rotation={[0, Math.PI, 0]}>
                <CardMesh card={null} />
              </group>
            </group>
          ))}
          {count > 0 && (
            <>
              <group position={onCard(first, -CARD_W / 2 + 0.004, -CARD_H / 2 + 0.012)} rotation={[0, 0, first]}>
                <mesh geometry={nodes.fb_hand_r!.geometry} material={skinMat} castShadow />
                <mesh geometry={nodes.fb_cuff_r!.geometry} material={cuff} castShadow />
              </group>
              <group position={onCard(last, CARD_W / 2 - 0.004, -CARD_H / 2 + 0.012)} rotation={[0, 0, last]}>
                <mesh geometry={nodes.fb_hand_l!.geometry} material={skinMat} castShadow />
                <mesh geometry={nodes.fb_cuff_l!.geometry} material={cuff} castShadow />
              </group>
            </>
          )}
        </group>
      </group>
      <Html position={[0, 0.2, 0]} center zIndexRange={[20, 0]}>
        <div className="fb-plate" data-current={current || undefined} style={{ ['--pc' as string]: p.color }}>
          <span className="fb-plate__dot" />
          <span className="fb-plate__name">{p.name}</span>
          <span className="fb-plate__count">{p.count}</span>
          {p.called && p.count <= 2 && <span className="fb-plate__tag">Farbblitz!</span>}
          {p.exposed && <span className="fb-plate__tag fb-plate__tag--warn">1 Karte!</span>}
        </div>
      </Html>
    </group>
  );
}

// ---------- piles ----------
const pileSide = new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 0.8 });

function DrawPile({ count, canDraw, onDraw }: { count: number; canDraw: boolean; onDraw: () => void }) {
  const h = Math.max(0.001, count * 0.00028);
  const top = useMemo(() => new THREE.MeshStandardMaterial({ map: backTexture(), roughness: 0.5 }), []);
  const glow = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const m = glow.current?.material as THREE.MeshBasicMaterial | undefined;
    if (m) m.opacity = canDraw ? 0.35 + Math.sin(state.clock.elapsedTime * 4) * 0.2 : 0;
  });
  if (count === 0) return null;
  return (
    <group position={DRAW_POS} rotation={[0, 0.08, 0]}>
      <mesh
        position={[0, h / 2, 0]}
        material={[pileSide, pileSide, top, pileSide, pileSide, pileSide]}
        castShadow
        receiveShadow
        onPointerOver={() => (document.body.style.cursor = canDraw ? 'pointer' : '')}
        onPointerOut={() => (document.body.style.cursor = '')}
        onClick={(e) => {
          e.stopPropagation();
          if (canDraw) onDraw();
        }}
      >
        <boxGeometry args={[CARD_W, h, CARD_H]} />
      </mesh>
      <mesh ref={glow} position={[0, 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[CARD_W + 0.02, CARD_H + 0.02]} />
        <meshBasicMaterial color="#ffe28a" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** a card's resting yaw and offset on the discard pile (stable per card) */
function discardPose(id: number): { yaw: number; x: number; z: number } {
  const h = Math.sin(id * 12.9898) * 43758.5453;
  const f = h - Math.floor(h);
  const g = (Math.sin(id * 78.233) * 12345.678) % 1;
  return { yaw: (f - 0.5) * 0.9, x: (g - 0.5) * 0.012, z: (f - 0.5) * 0.012 };
}

function discardTarget(id: number, layer: number): { pos: THREE.Vector3; quat: THREE.Quaternion } {
  const p = discardPose(id);
  return {
    pos: new THREE.Vector3(DISCARD_POS.x + p.x, FELT_Y + 0.0006 + layer * 0.0005, DISCARD_POS.z + p.z),
    quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, p.yaw, 'YXZ')),
  };
}

function DiscardPile({ top, hidden, active }: { top: Card[]; hidden: ReadonlySet<number>; active: farbblitz.FbColor }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const r = ring.current;
    if (!r) return;
    const s = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.04;
    r.scale.set(s, s, 1);
  });
  return (
    <group>
      {top.map((c, i) =>
        hidden.has(c.id) ? null : (
          <group key={c.id} {...(() => {
            const t = discardTarget(c.id, i);
            return { position: t.pos, quaternion: t.quat };
          })()}>
            <CardMesh card={c} />
          </group>
        ),
      )}
      {/* the colour that has to be matched */}
      <mesh ref={ring} position={[DISCARD_POS.x, FELT_Y + 0.0008, DISCARD_POS.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.068, 0.078, 64]} />
        <meshBasicMaterial color={CARD_HEX[active]} transparent opacity={0.95} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ---------- direction arrows + turn glow ----------
const ARROW_R = 0.3;

function DirectionRing({ dir, color }: { dir: 1 | -1; color: string }) {
  const spin = useRef<THREE.Group>(null);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.4, transparent: true, opacity: 0.85 }), [color]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((_, dt) => {
    // clockwise seen from above (dir 1) is a negative turn about y
    if (spin.current) spin.current.rotation.y -= dir * dt * 0.5;
  });
  const arc = 1.55;
  return (
    <group position={[0, FELT_Y + 0.003, 0]}>
      <group ref={spin}>
        {/* built counter-clockwise; mirrored for clockwise play */}
        <group scale={[1, 1, dir === 1 ? -1 : 1]}>
          {[0, 1, 2].map((i) => (
            <group key={i} rotation={[0, (i * Math.PI * 2) / 3, 0]}>
              <group rotation={[-Math.PI / 2, 0, 0]}>
                <mesh material={mat} scale={[1, 1, 0.35]}>
                  <torusGeometry args={[ARROW_R, 0.009, 8, 48, arc]} />
                </mesh>
                <mesh material={mat} position={[Math.cos(arc) * ARROW_R, Math.sin(arc) * ARROW_R, 0]} rotation={[0, 0, arc]} scale={[1, 1, 0.35]}>
                  <coneGeometry args={[0.026, 0.05, 3]} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

function TurnGlow({ k, n, color }: { k: number; n: number; color: string }) {
  const g = useRef<THREE.Group>(null);
  // seat k sits at (-sin a, cos a): turning +z there is a turn of -a about y
  const target = -(k * Math.PI * 2) / n;
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, toneMapped: false }), [color]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((state, dt) => {
    const o = g.current;
    if (!o) return;
    // turn the short way round to the new seat
    let d = target - o.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    o.rotation.y += d * (1 - Math.exp(-dt * 8));
    mat.opacity = 0.6 + Math.sin(state.clock.elapsedTime * 4) * 0.25;
  });
  const arc = 0.9;
  return (
    <group ref={g} position={[0, FELT_Y + 0.002, 0]}>
      {/* centred on seat 0's direction (+z) */}
      <mesh material={mat} rotation={[-Math.PI / 2, 0, -Math.PI / 2 - arc / 2]} scale={[1, 1, 0.3]}>
        <torusGeometry args={[0.64, 0.012, 8, 40, arc]} />
      </mesh>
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
  start: number;
  dur: number;
  /** card id to un-hide on the discard pile when it lands */
  reveal?: number;
}

function FlyingCard({ f, now }: { f: Flight; now: () => number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    const t = THREE.MathUtils.clamp((now() - f.start) / f.dur, 0, 1);
    o.visible = now() >= f.start;
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    o.position.lerpVectors(f.from, f.to, e);
    o.position.y += Math.sin(Math.PI * e) * 0.12;
    o.quaternion.slerpQuaternions(f.fromQ, f.toQ, e);
  });
  return (
    <group ref={g} visible={false}>
      <CardMesh card={f.card} />
    </group>
  );
}

// ---------- indicator ----------
interface Badge {
  key: number;
  text: string;
  sub?: string;
  color: string;
}

function badgeFor(e: GameEvent, game: View, name: (id: string) => string): Omit<Badge, 'key'> | null {
  if (e.type === 'played') {
    const c = e.card;
    const col = CARD_HEX[e.color];
    if (c.kind === 'draw2') return { text: `+${Math.max(2, game.pending)}`, color: col, sub: game.pending > 2 ? 'gestapelt!' : undefined };
    if (c.kind === 'wild4') return { text: `+${Math.max(4, game.pending)}`, color: col, sub: `Farbe: ${COLOR_LABEL[e.color]}` };
    if (c.kind === 'skip') return { text: '⊘', color: col, sub: 'Aussetzen!' };
    if (c.kind === 'reverse') return { text: '⇄', color: col, sub: 'Richtungswechsel!' };
    if (c.kind === 'wild') return { text: `${COLOR_LABEL[e.color]}!`, color: col, sub: 'Farbwahl' };
    return null;
  }
  if (e.type === 'caught') return { text: 'Erwischt!', color: '#ff5a4e', sub: `${name(e.player)} zieht 2` };
  if (e.type === 'called') return { text: 'Farbblitz!', color: '#ffd23a', sub: name(e.player) };
  return null;
}

function Indicator({ badge }: { badge: Badge | null }) {
  if (!badge) return null;
  return (
    <Html position={[0, 0.98, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
      <div key={badge.key} className="fb-badge" style={{ ['--bc' as string]: badge.color }}>
        <span className="fb-badge__text">{badge.text}</span>
        {badge.sub && <span className="fb-badge__sub">{badge.sub}</span>}
      </div>
    </Html>
  );
}

// ---------- scene ----------
export function FbScene(props: FbSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 55, near: 0.05, far: 30, position: [0, 1.36, 1.34] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
      onPointerMissed={() => (document.body.style.cursor = '')}
    >
      <color attach="background" args={['#1c1411']} />
      <fog attach="fog" args={['#1c1411', 3, 8]} />
      <CameraRig />
      <Lights />
      <Suspense fallback={null}>
        <Table />
        <Content {...props} />
      </Suspense>
    </Canvas>
  );
}

function Content({ game, events, eventsSeq, myId, playable, onPlay, onDraw, canDraw }: FbSceneProps) {
  const { camera, clock } = useThree();
  const n = game.players.length;
  const meIdx = Math.max(0, game.players.findIndex((p) => p.id === myId));
  const rel = (i: number) => (i - meIdx + n) % n;
  const myTurn = game.phase === 'playing' && game.players[game.current]?.id === myId;
  const me = game.players[meIdx];
  const [flights, setFlights] = useState<Flight[]>([]);
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set());
  const [badge, setBadge] = useState<Badge | null>(null);
  const badgeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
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

  // replay what just happened
  useEffect(() => {
    if (!events.length) return;
    const add: Flight[] = [];
    const hide = new Set<number>();
    let t = nowMs();
    const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? '?';
    let newBadge: Omit<Badge, 'key'> | null = null;
    for (const e of events) {
      if (e.type === 'played') {
        const layer = Math.max(0, game.top.findIndex((c) => c.id === e.card.id));
        const to = discardTarget(e.card.id, layer);
        let from: { pos: THREE.Vector3; quat: THREE.Quaternion };
        const mine = myCardWorld.get(e.card.id);
        if (e.player === myId && mine) {
          const pos = new THREE.Vector3();
          const quat = new THREE.Quaternion();
          mine.decompose(pos, quat, new THREE.Vector3());
          from = { pos, quat };
        } else from = seatPose(e.player);
        add.push({ card: e.card, from: from.pos, fromQ: from.quat, to: to.pos, toQ: to.quat, start: t, dur: 480, reveal: e.card.id });
        hide.add(e.card.id);
        t += 120;
      } else if (e.type === 'drew') {
        const to = seatPose(e.player);
        const shown = Math.min(e.count, 6);
        for (let i = 0; i < shown; i++) {
          add.push({
            card: null,
            from: DRAW_POS.clone().add(new THREE.Vector3(0, 0.03, 0)),
            fromQ: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
            to: to.pos,
            toQ: to.quat,
            start: t,
            dur: 420,
          });
          t += 110;
        }
      }
      newBadge = badgeFor(e, game, name) ?? newBadge;
    }
    if (add.length) {
      setFlights((f) => [...f.filter((x) => nowMs() < x.start + x.dur), ...add]);
      if (hide.size) setHidden((h) => new Set([...h, ...hide]));
      const end = Math.max(...add.map((f) => f.start + f.dur)) - nowMs();
      setTimeout(() => {
        setHidden((h) => {
          const next = new Set(h);
          for (const id of hide) next.delete(id);
          return next;
        });
      }, end + 30);
    }
    if (newBadge) {
      setBadge({ ...newBadge, key: eventsSeq });
      clearTimeout(badgeTimer.current);
      badgeTimer.current = setTimeout(() => setBadge(null), 1700);
    }
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsSeq]);

  const cur = game.players[game.current];
  return (
    <>
      <DrawPile count={game.drawCount} canDraw={canDraw} onDraw={onDraw} />
      <DiscardPile top={game.top} hidden={hidden} active={game.activeColor} />
      <DirectionRing dir={game.dir} color={CARD_HEX[game.activeColor]} />
      {cur && game.phase === 'playing' && <TurnGlow k={rel(game.current)} n={n} color={cur.color} />}
      {game.players.map((p, i) =>
        i === meIdx && p.id === myId ? null : (
          <Opponent key={p.id} p={p} k={rel(i)} n={n} current={game.phase === 'playing' && i === game.current} />
        ),
      )}
      {me && me.id === myId && <MyHand hand={game.hand} playable={playable} myTurn={myTurn} onPlay={onPlay} color={me.color} />}
      {flights.map((f, i) => (
        <FlyingCard key={`${f.start}-${i}`} f={f} now={nowMs} />
      ))}
      <Indicator badge={badge} />
    </>
  );
}

useGLTF.preload(modelUrl);
