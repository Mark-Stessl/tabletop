// Orakel's table in the star tower. Pure view: the HUD (ui/orakel/OrGame) feeds it the cards on the
// table, the trick being swept, the turned-up trump card and the other players' hand sizes.
// The room, table and chairs come from models/tower.glb (assets/tower.py).

import { SCENE_DPR } from '../quality';
import { AdaptiveQuality } from '../AdaptiveQuality';
import { Exposure } from '../Exposure';
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { orakel } from '@tabletop/shared';
import { PreviewWarmup, SceneReady } from '../SceneReady';
import { orSound, prepareOrSounds } from '../../audio/orakelSound';
import { SUIT_COLOR } from '../../ui/orakel/OrIcons';
import { cardBack, cardFace, medallion } from './cardArt';
import { CardFx, type FxKind } from './cardFx';
import { Opening, type OpeningDraw } from './Opening';
import { BidStones, Candles, Orb, Piles } from './tableLife';
import { tableTop } from './tableTop';
import towerUrl from './models/tower.glb?url';

type Card = orakel.Card;
type Play = orakel.Play;

export interface OrScenePlayer {
  id: string;
  name: string;
  sign: string;
  /** cards in hand (0 for me: my hand is in the HUD) */
  count: number;
  bid?: number | null;
  /** tricks taken this round, as the table shows it */
  won?: number;
}

export interface OrSceneProps {
  players: OrScenePlayer[];
  meIdx: number;
  /** whose turn it is (-1 while the table is still playing events) */
  current: number;
  dealer: number;
  trick: Play[];
  sweep: { winner: string; plays: Play[]; key: number } | null;
  trumpCard: Card | null;
  trump: orakel.Suit | null;
  dealKey: number;
  /** filled with the deck's place on screen (px), so the hand can be dealt from there */
  deckAt?: { current: { x: number; y: number } | null };
  round: number;
  /** the sun stands low: the lowest card takes the trick */
  lowest?: boolean;
  /** before the first round: everyone draws a card, the highest one begins */
  opening?: OpeningDraw | null;
  onReady?: () => void;
}

const TABLE_Y = 0.75;
const CARD_W = 0.0625;
const CARD_H = 0.09375;
const TOP = TABLE_Y + 0.0021;
/** every card on the table (deck, trick, the others' hands) at this size; trick cards all face me */
const TRICK_SCALE = 1.78;
const TRICK_R = 0.232;
/** never fewer than 1.5 dots per screen dot: a card is only a hand wide on screen */
const DPR: [number, number] = [Math.max(1.5, SCENE_DPR[0]), 2];

/** seat angle: me in front (towards the camera), the next player to my left */
const seatAngle = (i: number, meIdx: number, n: number) => ((i - meIdx + n) % n) / n * Math.PI * 2;
const seatPos = (a: number, r: number) => new THREE.Vector3(-Math.sin(a) * r, TOP, Math.cos(a) * r);

export function OrScene(props: OrSceneProps) {
  const fx = useMemo(() => new CardFx(TOP), []);
  useEffect(() => prepareOrSounds(), []);
  const { players, meIdx, sweep } = props;
  const n = players.length;
  const trumpCol = props.trump ? SUIT_COLOR[props.trump] : '#b9c4ee';
  return (
    <Canvas
      shadows
      dpr={DPR}
      camera={{ fov: 42, near: 0.03, far: 40, position: [0, 1.45, 1.35] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      <color attach="background" args={['#0b1024']} />
      <Exposure value={0.85} />
      <AdaptiveQuality floor={1.25} />
      <CameraRig />
      <FxDriver fx={fx} />
      <OrbitControls makeDefault target={[0, TABLE_Y - 0.02, 0.055]} enablePan={false} minDistance={0.8} maxDistance={2.6} minPolarAngle={0.25} maxPolarAngle={1.2} enableDamping dampingFactor={0.08} rotateSpeed={0.5} zoomSpeed={0.7} />
      <Lights fx={fx} />
      <Suspense fallback={null}>
        <Room />
        <primitive object={fx.group} />
        <Candles seats={n} top={TOP} />
        <Orb top={TOP} color={trumpCol} fx={fx} />
        {players.map((p, i) => (
          <group key={p.id}>
            <Piles angle={seatAngle(i, meIdx, n)} mine={i === meIdx} n={(p.won ?? 0) - (sweep?.winner === p.id ? 1 : 0)} at={pilePose} back={cardBack()} />
            <BidStones angle={seatAngle(i, meIdx, n)} mine={i === meIdx} bid={p.bid ?? null} won={p.won ?? 0} top={TOP} />
          </group>
        ))}
        <Table players={props.players} meIdx={props.meIdx} current={props.current} dealer={props.dealer} />
        <Chairs n={props.players.length} meIdx={props.meIdx} />
        <Deck players={props.players.length} round={props.round} trumpCard={props.opening ? null : props.trumpCard} dealKey={props.dealKey} />
        {props.opening && <Opening draw={props.opening} fx={fx} poses={props.opening.cards.map((_, i) => ({ ...flat(seatPos(seatAngle(i, meIdx, n), 0.235), 0), p: seatPos(seatAngle(i, meIdx, n), 0.235).setY(TOP + 0.001) }))} />}
        {props.deckAt && <DeckProbe at={props.deckAt} />}
        {!props.opening && <Hands players={props.players} meIdx={props.meIdx} dealKey={props.dealKey} />}
        <Trick players={players} meIdx={meIdx} trick={props.trick} trump={props.trump} lowest={!!props.lowest} fx={fx} />
        {sweep && <Sweep key={sweep.key} players={players} meIdx={meIdx} sweep={sweep} trump={props.trump} fx={fx} />}
        <SceneReady onReady={props.onReady} />
      </Suspense>
    </Canvas>
  );
}

const PREVIEW_PLAYERS: OrScenePlayer[] = ['aries', 'leo', 'libra', 'pisces'].map((sign, i) => ({ id: `p${i}`, name: '', sign, count: 0 }));

/** the star tower, slowly circling the table: the landing backdrop */
export function OrBoardPreview({ onReady, active = true }: { onReady?: () => void; active?: boolean }) {
  return (
    <Canvas frameloop="never" shadows dpr={[1, 1.5]} camera={{ fov: 46, near: 0.03, far: 40, position: [0, 1.7, 1.7] }} gl={{ antialias: true }} style={{ width: '100%', height: '100%', pointerEvents: 'none' }}>
      <color attach="background" args={['#0b1024']} />
      <OrbitControls target={[0, TABLE_Y, 0]} enableZoom={false} enablePan={false} enableRotate={false} autoRotate autoRotateSpeed={0.35} />
      <Lights />
      <Suspense fallback={null}>
        <Room />
        <Table players={PREVIEW_PLAYERS} meIdx={0} current={-1} dealer={0} />
        <Chairs n={PREVIEW_PLAYERS.length} meIdx={0} />
        <Deck players={4} round={1} trumpCard={null} dealKey={0} />
        <PreviewWarmup active={active} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}

/** a phone held upright sees the table from higher up and further back */
function DeckProbe({ at }: { at: { current: { x: number; y: number } | null } }) {
  const { camera, gl } = useThree();
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    p.copy(DECK_AT).project(camera);
    const box = gl.domElement.getBoundingClientRect();
    at.current = { x: box.left + ((p.x + 1) / 2) * box.width, y: box.top + ((1 - p.y) / 2) * box.height };
  });
  return null;
}

function CameraRig() {
  const { camera, size } = useThree();
  useEffect(() => {
    const portrait = size.width / size.height < 0.9;
    // like Farbblitz: look down steeply onto the middle of the table, so the played cards read
    // (the hand is in the HUD; the other seats' name plates stay clamped on screen)
    camera.position.set(0, portrait ? 2.03 : 1.72, portrait ? 0.72 : 1.06);
    (camera as THREE.PerspectiveCamera).fov = portrait ? 50 : 42;
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

/** runs the effects and lets the camera feel a blow */
function FxDriver({ fx }: { fx: CardFx }) {
  const { gl, camera, size } = useThree();
  useEffect(() => {
    fx.textures.forEach((t) => gl.initTexture(t));
    return () => fx.dispose();
  }, [gl, fx]);
  const shook = useRef(false);
  useFrame((_, dt) => {
    fx.tick(Math.min(dt, 0.05), gl.domElement.height);
    const [x, y] = fx.shake();
    const c = camera as THREE.PerspectiveCamera;
    if (x || y) {
      c.setViewOffset(size.width, size.height, x * 7, y * 9, size.width, size.height);
      shook.current = true;
    } else if (shook.current) {
      c.clearViewOffset();
      shook.current = false;
    }
  });
  return null;
}

function Lights({ fx }: { fx?: CardFx }) {
  const lamp = useRef<THREE.SpotLight>(null);
  const candle = useRef<THREE.PointLight>(null);
  const candle2 = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (lamp.current) lamp.current.intensity = 26 * (1 - 0.8 * (fx?.dark ?? 0));
    if (candle.current) candle.current.intensity = 1.1 + Math.sin(t * 7.3) * 0.08 + Math.sin(t * 13.1) * 0.05;
    if (candle2.current) candle2.current.intensity = 1.1 + Math.sin(t * 6.1 + 1) * 0.08 + Math.sin(t * 11.7) * 0.05;
  });
  return (
    <>
      <hemisphereLight args={['#6c7fd0', '#1a1430', 0.42]} />
      <spotLight ref={lamp} position={[0, 3.2, 0.4]} angle={0.55} penumbra={0.7} intensity={26} color="#ffe7c2" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <pointLight ref={candle} position={[-2.45, 1.35, -2.2]} distance={4} decay={2} color="#ffb35c" intensity={1.1} />
      <pointLight ref={candle2} position={[2.45, 1.35, -2.2]} distance={4} decay={2} color="#ffb35c" intensity={1.1} />
      <pointLight position={[0, 2.2, -3.1]} distance={5} decay={2} color="#5a8dff" intensity={2.2} />
    </>
  );
}

// ---------- the tower (models/tower.glb, assets/tower.py) ----------
interface Model {
  nodes: Record<string, THREE.Mesh>;
}
const shellMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
const furnMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: THREE.DoubleSide });
const tableMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const chairMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
const unlitMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
/** where the orb floats outside the window (assets/tower.py ORB) */
const ORB: [number, number, number] = [0, 2.95, -5.2];

function useTower() {
  return (useGLTF(towerUrl) as unknown as Model).nodes;
}

/** the round stone room: wall, arched window onto the night sky, candles, banners */
function Room() {
  const t = useTower();
  const orb = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!orb.current) return;
    orb.current.rotation.y = clock.elapsedTime * 0.25;
    orb.current.position.y = ORB[1] + Math.sin(clock.elapsedTime * 0.8) * 0.05;
  });
  // the room surrounds the camera: never cull it as a whole
  return (
    <group>
      <mesh geometry={t.tw_shell!.geometry} material={shellMat} receiveShadow frustumCulled={false} />
      <mesh geometry={t.tw_furn!.geometry} material={furnMat} castShadow receiveShadow frustumCulled={false} />
      <mesh geometry={t.tw_out!.geometry} material={unlitMat} frustumCulled={false} />
      <mesh geometry={t.tw_glow!.geometry} material={unlitMat} frustumCulled={false} />
      <group ref={orb} position={ORB}>
        <mesh geometry={t.tw_orb!.geometry} material={unlitMat} />
      </group>
    </group>
  );
}

function Table({ players, meIdx, current, dealer }: { players: OrScenePlayer[]; meIdx: number; current: number; dealer: number }) {
  const t = useTower();
  const n = players.length;
  return (
    <group>
      <mesh geometry={t.tw_table!.geometry} material={tableMat} castShadow receiveShadow />
      <Velvet />
      {players.map((p, i) => (
        <Seat key={p.id} sign={p.sign} angle={seatAngle(i, meIdx, n)} active={i === current} dealer={i === dealer} />
      ))}
    </group>
  );
}

/** the velvet top with its wooden edge and brass rail, laid over the model's plain slate */
function Velvet() {
  const { gl } = useThree();
  const { map, bump, surface } = tableTop();
  // something for the brass to mirror; the rest of the tower keeps its own light
  const env = useMemo(() => {
    const maker = new THREE.PMREMGenerator(gl);
    const target = maker.fromScene(new RoomEnvironment(), 0.04);
    maker.dispose();
    return target;
  }, [gl]);
  useEffect(() => () => env.dispose(), [env]);
  return (
    <group>
      <mesh position={[0, TABLE_Y + 0.00095, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[0.806, 96]} />
        <meshPhysicalMaterial map={map} bumpMap={bump} bumpScale={1.6} roughnessMap={surface} metalnessMap={surface} roughness={1} metalness={1} envMap={env.texture} envMapIntensity={0.38} sheen={0.5} sheenColor="#3f52d8" sheenRoughness={0.45} />
      </mesh>
      <mesh position={[0, 0.73, 0]} rotation-x={Math.PI / 2} castShadow receiveShadow>
        <torusGeometry args={[0.826, 0.036, 12, 128]} />
        <meshStandardMaterial color="#3a1e14" roughness={0.42} envMap={env.texture} envMapIntensity={0.3} />
      </mesh>
      <mesh position={[0, 0.752, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.806, 0.0055, 8, 128]} />
        <meshStandardMaterial color="#d9a850" metalness={1} roughness={0.3} envMap={env.texture} envMapIntensity={0.7} />
      </mesh>
    </group>
  );
}

/** a chair at every seat, mine too (it stands behind the camera, seen when the table is turned) */
function Chairs({ n, meIdx }: { n: number; meIdx: number }) {
  const t = useTower();
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const a = seatAngle(i, meIdx, n);
        const p = seatPos(a, 1.12);
        return <mesh key={i} geometry={t.tw_chair!.geometry} material={chairMat} position={[p.x, 0, p.z]} rotation-y={-a} castShadow receiveShadow />;
      })}
    </group>
  );
}

/** a sky-sign medallion on the table at each seat; it glows while that player is up */
function Seat({ sign, angle, active, dealer }: { sign: string; angle: number; active: boolean; dealer: boolean }) {
  const tex = useMemo(() => medallion(sign), [sign]);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const pos = seatPos(angle, 0.675);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.opacity = active ? 0.45 + Math.sin(clock.elapsedTime * 3.2) * 0.25 : THREE.MathUtils.lerp(glow.current.opacity, 0, 0.1);
  });
  return (
    <group>
      <mesh position={[pos.x, TABLE_Y + 0.001, pos.z]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.07, 40]} />
        <meshBasicMaterial ref={glow} color="#ffe2a0" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[pos.x, TABLE_Y + 0.0015, pos.z]} rotation-x={-Math.PI / 2} rotation-z={angle}>
        <circleGeometry args={[0.045, 40]} />
        <meshStandardMaterial map={tex} roughness={0.5} metalness={0.2} />
      </mesh>
      {dealer && (
        <mesh position={[pos.x * 0.86, TABLE_Y + 0.002, pos.z * 0.86]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.012, 0.018, 24]} />
          <meshBasicMaterial color="#e9c77b" toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

useGLTF.preload(towerUrl);

/** a card with real round corners; its pictures are read a touch sharper than usual, because it lies flat and small */
const CARD_GEO = (() => {
  const w = CARD_W / 2;
  const h = CARD_H / 2;
  const r = 0.0052;
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h).lineTo(w - r, -h).absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
  s.lineTo(w, h - r).absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w + r, h).absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w, -h + r).absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ShapeGeometry(s, 6);
  const p = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CARD_W + 0.5, p.getY(i) / CARD_H + 0.5);
  return g;
})();
const cardMats = new Map<string, THREE.MeshStandardMaterial>();
function cardMat(key: string, map: THREE.Texture) {
  let m = cardMats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map, roughness: 0.92, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.16 });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, -0.8);');
    };
    m.customProgramCacheKey = () => 'orakel-card';
    cardMats.set(key, m);
  }
  return m;
}
/** one card lying flat: the picture looks up, the back looks down */
export function CardMesh({ card, faceUp = true }: { card: Card | null; faceUp?: boolean }) {
  const back = cardMat('back', cardBack());
  const face = card ? cardMat(String(card.id), cardFace(card)) : back;
  return (
    <group>
      <mesh geometry={CARD_GEO} material={faceUp ? face : back} rotation-x={-Math.PI / 2} position-y={0.0002} castShadow receiveShadow />
      <mesh geometry={CARD_GEO} material={faceUp ? back : face} rotation-x={Math.PI / 2} />
    </group>
  );
}

export const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
export const clamp1 = (x: number) => Math.min(1, Math.max(0, x));
export const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const UP = new THREE.Vector3(0, 1, 0);

/** where a card is, how it is turned and how large */
export interface Pose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: number;
}
const flat = (p: THREE.Vector3, rot: number, s = TRICK_SCALE): Pose => ({ p, q: new THREE.Quaternion().setFromAxisAngle(UP, rot), s });
/** a card whose picture looks along `normal` and whose top points to `top` */
const facing = (normal: THREE.Vector3, top: THREE.Vector3) => {
  const x = new THREE.Vector3().crossVectors(top, normal).normalize();
  const t = new THREE.Vector3().crossVectors(normal, x).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, normal, t.negate()));
};

/** the other players hold their cards upright, a little towards themselves; card `k` of `n` */
function fanPose(a: number, k: number, n: number): Pose {
  // who sits at the side turns the backs of the cards a little towards me, or only their edges would be seen
  const b = a + (Math.PI - a) * 0.4;
  const out = new THREE.Vector3(-Math.sin(b), 0, Math.cos(b));
  const side = new THREE.Vector3(Math.cos(b), 0, Math.sin(b));
  const j = k - (n - 1) / 2;
  const turn = j * Math.min(0.13, 0.95 / Math.max(1, n));
  const lean = 0.4;
  const normal = out.clone().multiplyScalar(Math.cos(lean)).addScaledVector(UP, Math.sin(lean));
  const up = UP.clone().multiplyScalar(Math.cos(lean)).addScaledVector(out, -Math.sin(lean));
  const top = up.clone().multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn));
  const r = 0.27;
  const p = new THREE.Vector3(-Math.sin(a) * 0.62, TOP + 0.09 - r * Math.cos(lean), Math.cos(a) * 0.62).addScaledVector(out, r * Math.sin(lean)).addScaledVector(up, r * Math.cos(turn)).addScaledVector(side, r * Math.sin(turn)).addScaledVector(normal, -j * 0.0012);
  return { p, q: facing(normal, top), s: TRICK_SCALE * 0.86 };
}
/** the card of a fan that gets played: any of them, but always the same one for the same card */
const pick = (id: number, n: number) => (id * 7 + 3) % Math.max(1, n);

/** my card, exactly where it is on screen right now: it leaves the hand and comes onto the table */
function handPose(camera: THREE.Camera, box: DOMRect, view: DOMRect, faceDown: boolean): Pose {
  const c = camera as THREE.PerspectiveCamera;
  const tan = Math.tan((c.fov * Math.PI) / 360);
  const d = (CARD_H * TRICK_SCALE * view.height) / (2 * tan * box.height);
  const x = ((box.left + box.width / 2 - view.left) / view.width) * 2 - 1;
  const y = 1 - ((box.top + box.height / 2 - view.top) / view.height) * 2;
  const p = new THREE.Vector3(x * tan * c.aspect * d, y * tan * d, -d).applyMatrix4(c.matrixWorld);
  const back = new THREE.Vector3(0, 0, faceDown ? -1 : 1).applyQuaternion(c.quaternion);
  return { p, q: facing(back, new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion)), s: TRICK_SCALE };
}

/** where won tricks are stacked: beside the player's medallion, one across the other */
function pilePose(a: number, mine: boolean, k: number): Pose {
  const side = mine ? 0.44 : 0.2;
  const r = mine ? 0.46 : 0.56;
  const p = new THREE.Vector3(-Math.sin(a) * r + Math.cos(a) * side, TOP + 0.0016 + k * 0.0026, Math.cos(a) * r + Math.sin(a) * side);
  const q = new THREE.Quaternion().setFromAxisAngle(UP, -a + (k % 2 ? 0.5 : 0) + Math.sin(k * 5.1) * 0.09);
  return { p, q: q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI)), s: TRICK_SCALE * 0.66 };
}

/** a card that flies from one pose to another; it is seen from the first frame on, at the place it comes from */
function Flying({ from, to, ms, delay = 0, arc = 0.12, way, children, onStart, onFly, onLand, rest }: { from: Pose | (() => Pose | null); to: Pose; ms: number; delay?: number; arc?: number; /** hangs over its place and then slams down; or shies away before it dares to lie down */ way?: 'slam' | 'duck'; children: ReactNode; onStart?: () => void; onFly?: (o: THREE.Group, u: number) => void; onLand?: () => void; rest?: (o: THREE.Group) => void }) {
  const g = useRef<THREE.Group>(null);
  const t = useRef(-delay / 1000);
  const start = useRef<Pose | null>(null);
  const done = useRef(false);
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    t.current += Math.min(dt, 0.05);
    if (t.current < 0) return;
    if (!start.current) {
      start.current = typeof from === 'function' ? from() : from;
      if (!start.current) return;
      t.current = 0;
      onStart?.();
    }
    const a = start.current;
    const u = clamp1((t.current * 1000) / ms);
    if (u >= 1 && done.current) {
      rest?.(o);
      return;
    }
    // the Orakel rises over its place, hangs there and then comes down fast
    const k = way === 'slam' ? inOut(clamp1(u / 0.46)) : way === 'duck' ? ease(clamp1(u / 0.6)) : inOut(u) * 0.55 + ease(u) * 0.45;
    const h = way === 'slam' ? (u < 0.88 ? ease(clamp1(u / 0.5)) * 0.24 + Math.max(0, u - 0.5) * 0.06 : (1 - ((u - 0.88) / 0.12) ** 2) * 0.263) : Math.sin(k * Math.PI) * arc;
    o.visible = true;
    o.position.lerpVectors(a.p, to.p, k);
    o.position.y += h;
    o.quaternion.slerpQuaternions(a.q, to.q, clamp1(k * 1.12));
    o.scale.setScalar(a.s + (to.s - a.s) * k);
    if (way === 'slam') {
      const up = u < 0.88 ? ease(clamp1(u / 0.5)) : 1 - (u - 0.88) / 0.12;
      o.scale.multiplyScalar(1 + 0.3 * up);
      // it leans towards me and trembles more and more
      o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42 * up, Math.sin(u * 90) * 0.05 * clamp1((u - 0.5) / 0.3) * up, 0)));
    } else if (way === 'duck') {
      // to one side, to the other, and only then down, a little too far out
      const s = Math.sin(clamp1(u / 0.92) * Math.PI * 2) * (1 - u) ** 0.6;
      o.position.x += s * 0.075;
      o.position.z -= Math.sin(u * Math.PI) * 0.05;
      o.position.y += Math.sin(u * Math.PI) * 0.03;
      o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -s * 0.5, -s * 0.9)));
    }
    if (u < 1) onFly?.(o, u);
    else {
      done.current = true;
      onLand?.();
    }
  });
  return (
    <group ref={g} visible={false}>
      {children}
    </group>
  );
}

/** stable small tilt per card so the trick looks dropped, not aligned */
const tilt = (id: number) => (((id * 7919) % 100) / 100 - 0.5) * 0.5;
const kindOf = (c: Card): FxKind => (c.rank === orakel.ORAKEL ? 'orakel' : c.rank === orakel.NARR ? 'narr' : (c.suit as FxKind));
/** a Narr never lies quite where it should: further out and crooked */
const trickPose = (a: number, k: number, c: Card) => {
  const shy = c.rank === orakel.NARR;
  return flat(seatPos(a, TRICK_R + (shy ? 0.03 : 0)).setY(TOP + 0.0009 * (k + 1)), shy ? (c.id % 2 ? 0.3 : -0.3) : tilt(c.id) * 0.5);
};

function Trick({ players, meIdx, trick, trump, lowest, fx }: { players: OrScenePlayer[]; meIdx: number; trick: Play[]; trump: orakel.Suit | null; lowest: boolean; fx: CardFx }) {
  const n = players.length;
  const { camera, gl } = useThree();
  return (
    <group>
      {trick.map((p, k) => {
        const i = players.findIndex((x) => x.id === p.player);
        const a = seatAngle(i, meIdx, n);
        const to = trickPose(a, k, p.card);
        const mine = i === meIdx;
        const kind = kindOf(p.card);
        const way = kind === 'orakel' ? 'slam' : kind === 'narr' ? 'duck' : undefined;
        let puff = 0;
        const pan = to.p.x * 1.6;
        const from = () => {
          if (!mine) return fanPose(a, pick(p.card.id, (players[i]?.count ?? 0) + 1), (players[i]?.count ?? 0) + 1);
          // the card in the hand has just been pulled up: take over exactly there
          const el = document.querySelector<HTMLElement>(`[data-orcard="${p.card.id}"], [data-orcard="blind"][data-gone]`);
          if (!el) return { ...fanPose(a, 0, 1), s: TRICK_SCALE };
          const pose = handPose(camera, el.getBoundingClientRect(), gl.domElement.getBoundingClientRect(), el.dataset.orcard === 'blind');
          el.style.visibility = 'hidden';
          return pose;
        };
        return (
          <Flying
            key={p.card.id}
            from={from}
            to={to}
            ms={way === 'slam' ? 1000 : way === 'duck' ? 560 : 470}
            delay={mine ? 130 : 0}
            arc={mine ? 0.02 : 0.1}
            way={way}
            onStart={() => {
              orSound('ziehen', mine ? 1 : 0.7, pan);
              // the blow in the sound of the Orakel comes after 0.4 s, the Narr of the sound lies down after 0.38 s
              if (way) orSound(kind, 1, pan, way === 'slam' ? 0.6 : 0.16);
            }}
            onFly={(o, u) => {
              if (way === 'slam' && u > 0.4 && u < 0.88) fx.gather(o.position);
              else if (way === 'duck' && u > puff) {
                puff = u + 0.13;
                fx.ghost(o, CARD_GEO, cardFace(p.card));
              } else fx.trail(kind, o.position);
            }}
            onLand={() => {
              const before = trick.slice(0, k);
              const trumps = !!trump && p.card.suit === trump && k > 0 && orakel.trickWinner([...before, p], trump, lowest) === k;
              fx.land(p.card.id, kind, to.p, { trumps, others: before.map((b, j) => trickPose(seatAngle(players.findIndex((x) => x.id === b.player), meIdx, n), j, b.card).p) });
              if (way) return;
              orSound('legen', 0.8, pan);
              orSound(kind, trumps ? 1.2 : 0.9, pan);
            }}
            rest={(o) => {
              const [dx, dz] = kind === 'narr' ? fx.duck(to.p) : [0, 0];
              o.position.set(to.p.x + dx, to.p.y + fx.hop(to.p), to.p.z + dz);
            }}
          >
            <CardMesh card={p.card} />
          </Flying>
        );
      })}
    </group>
  );
}

/** the winning card rises, the others slide under it, and the trick goes face down onto its new owner's pile */
function Sweep({ players, meIdx, sweep, trump, fx }: { players: OrScenePlayer[]; meIdx: number; sweep: NonNullable<OrSceneProps['sweep']>; trump: orakel.Suit | null; fx: CardFx }) {
  void trump;
  const n = players.length;
  const wa = seatAngle(players.findIndex((x) => x.id === sweep.winner), meIdx, n);
  const mine = players[meIdx]?.id === sweep.winner;
  const pile = useMemo(() => pilePose(wa, mine, Math.max(0, (players.find((x) => x.id === sweep.winner)?.won ?? 1) - 1)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const refs = useRef<(THREE.Group | null)[]>([]);
  const t = useRef(0);
  const said = useRef(0);
  const lifted = useRef(false);
  const at = sweep.plays.map((p, k) => trickPose(seatAngle(players.findIndex((x) => x.id === p.player), meIdx, n), k, p.card));
  const w = sweep.plays.findIndex((p) => p.player === sweep.winner);
  const top = at[w]!;
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const s = t.current;
    // the last card is still in the air for the first moments: Trick has handed it over where it lies
    if (s > 0.12 && said.current === 0) {
      said.current = 1;
      const card = sweep.plays[w]!.card;
      fx.win(card.id, kindOf(card), top.p);
      if (kindOf(card) !== 'orakel') orSound(kindOf(card), 0.5, top.p.x);
    }
    if (s > 0.5 && !lifted.current) {
      lifted.current = true;
      fx.over();
    }
    if (s > 0.62 && said.current === 1) {
      said.current = 2;
      orSound('stich', 1, top.p.x);
    }
    const lift = inOut(clamp1((s - 0.5) / 0.26)) * 0.05;
    const go = inOut(clamp1((s - 0.92) / 0.46));
    refs.current.forEach((o, k) => {
      if (!o) return;
      const a = at[k]!;
      const under = k === w ? 0 : inOut(clamp1((s - 0.58 - k * 0.04) / 0.28));
      const y = k === w ? lift : under * (0.046 - k * 0.0012);
      const p = a.p.clone().lerp(top.p, under);
      p.y = a.p.y + y;
      const q = a.q.clone().slerp(top.q, under);
      o.position.lerpVectors(p, pile.p, go);
      o.position.y += Math.sin(go * Math.PI) * 0.07;
      o.quaternion.slerpQuaternions(q, pile.q, go);
      o.scale.setScalar((a.s * (1 + (k === w ? lift * 1.6 : 0))) * (1 - go) + pile.s * go);
    });
    if (go > 0 && go < 1 && refs.current[w]) fx.comet(refs.current[w]!.position);
  });
  return (
    <group>
      {sweep.plays.map((p, k) => (
        <group key={p.card.id} ref={(o) => void (refs.current[k] = o)} position={at[k]!.p} quaternion={at[k]!.q} scale={TRICK_SCALE}>
          <CardMesh card={p.card} />
        </group>
      ))}
    </group>
  );
}

export const DECK_AT = new THREE.Vector3(0.35, TOP, 0.16);
const PER_SLAB = 3;
/** the card outline with round corners, lying flat once rotated (shape y -> -z, extruded up) */
const DECK_SHAPE = (() => {
  const w = CARD_W / 2;
  const h = CARD_H / 2;
  const r = 0.0055;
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
})();
/** ivory card edges, every other bundle a shade darker so single cards read */
const edgeLight = new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: 0.8 });
const edgeDark = new THREE.MeshStandardMaterial({ color: '#d3c4a0', roughness: 0.85 });
/** small fixed offsets per slab of the pile, so it looks hand-squared, not machine-cut */
const jitter = (i: number): [number, number, number] => [Math.sin(i * 12.9898) * 0.0016, Math.sin(i * 78.233) * 0.0014, Math.sin(i * 37.719) * 0.035];

function Deck({ players, round, trumpCard, dealKey }: { players: number; round: number; trumpCard: Card | null; dealKey: number }) {
  const left = Math.max(0, orakel.DECK_SIZE - players * round);
  const h = Math.max(0.002, left * 0.0006);
  const back = useMemo(() => cardBack(), []);
  // a real pile: slabs of four cards, each a little shifted and turned, with card edges on the sides
  const slabs = Math.ceil(left / PER_SLAB);
  const sh = h / Math.max(1, slabs);
  // bundles in the card's rounded outline, a touch thinner than their slot (a fine line between them);
  // the caps carry the card back, mapped over the outline, so offset edges show the gold border
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(DECK_SHAPE, { depth: sh * 0.86, bevelEnabled: false, curveSegments: 8 });
    const pos = g.attributes.position!;
    const uv = g.attributes.uv!;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / CARD_W + 0.5, pos.getY(i) / CARD_H + 0.5);
    return g;
  }, [sh]);
  useEffect(() => () => geo.dispose(), [geo]);
  const capMat = useMemo(() => new THREE.MeshStandardMaterial({ map: back, roughness: 0.6 }), [back]);
  const top = slabs > 0 ? jitter(slabs - 1) : [0, 0, 0];
  return (
    <group>
      {left > 0 && (
        <group position={[DECK_AT.x, TOP, DECK_AT.z]} rotation-y={0.12} scale={[TRICK_SCALE, 1, TRICK_SCALE]}>
          {Array.from({ length: slabs }, (_, i) => {
            const [dx, dz, r] = jitter(i);
            return (
              <group key={i} position={[dx, sh * i, dz]} rotation-y={r}>
                <mesh geometry={geo} rotation-x={-Math.PI / 2} material={[capMat, i % 2 ? edgeDark : edgeLight]} castShadow={i === 0} receiveShadow />
              </group>
            );
          })}
          <mesh position={[top[0], h + 0.0002, top[1]]} rotation={[-Math.PI / 2, 0, top[2]]}>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshStandardMaterial map={back} roughness={0.55} transparent alphaTest={0.5} />
          </mesh>
        </group>
      )}
      {trumpCard && (
        // the turned-up card lies face up on top of the stack (no cards are drawn during a round)
        <Flying key={`${dealKey}:${trumpCard.id}`} from={{ ...flat(DECK_AT.clone().setY(TOP + h + 0.002), 0.12), q: new THREE.Quaternion().setFromAxisAngle(UP, 0.12).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI)) }} to={flat(DECK_AT.clone().setY(TOP + h + 0.0015), -0.2)} ms={560} delay={500} arc={0.14} onStart={() => orSound('ziehen', 0.8, 0.3)} onLand={() => orSound('legen', 0.8, 0.3)}>
          <CardMesh card={trumpCard} />
        </Flying>
      )}
    </group>
  );
}

/** the other players' cards: upright fans of backs at their seats, dealt from the deck; when one is played the rest close up */
function Hands({ players, meIdx, dealKey }: { players: OrScenePlayer[]; meIdx: number; dealKey: number }) {
  const n = players.length;
  return (
    <group>
      {players.map((p, i) => (i === meIdx ? null : <Fan key={`${p.id}:${dealKey}`} angle={seatAngle(i, meIdx, n)} seat={i} seats={n} count={p.count} />))}
    </group>
  );
}
function Fan({ angle, seat, seats, count }: { angle: number; seat: number; seats: number; count: number }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  // how many were dealt: the hand of this round never grows again
  const [full] = useState(count);
  const t = useRef(0);
  const breath = useRef(seat * 1.7);
  const last = useRef(count);
  const slots = useRef(Array.from({ length: full }, (_, k) => k));
  if (count < last.current) {
    for (let g = last.current; g > count; g--) slots.current.splice(Math.floor(g / 2), 1);
    last.current = count;
  }
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    t.current += d;
    breath.current += d;
    refs.current.forEach((o, id) => {
      if (!o) return;
      const k = slots.current.indexOf(id);
      o.visible = k >= 0 && t.current > (id * seats + seat) * 0.03;
      if (!o.visible) return;
      const to = fanPose(angle, k, slots.current.length);
      const u = clamp1((t.current - (id * seats + seat) * 0.03) / 0.42);
      const f = 1 - Math.exp(-d * 11);
      if (u < 1) {
        const e = ease(u);
        o.position.lerpVectors(DECK_AT, to.p, e);
        o.position.y += Math.sin(e * Math.PI) * 0.09;
        o.quaternion.slerpQuaternions(FACE_DOWN, to.q, e);
        o.scale.setScalar(to.s);
      } else {
        to.p.y += Math.sin(breath.current * 1.3 + k * 0.25) * 0.0016;
        o.position.lerp(to.p, f);
        o.quaternion.slerp(to.q, f);
      }
    });
  });
  return (
    <group>
      {Array.from({ length: full }, (_, k) => (
        <group key={k} ref={(o) => void (refs.current[k] = o)} visible={false}>
          <CardMesh card={null} />
        </group>
      ))}
    </group>
  );
}
export const FACE_DOWN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
