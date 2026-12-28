// Orakel's table in the star tower. Pure view: the HUD (ui/orakel/OrGame) feeds it the cards on the
// table, the trick being swept, the turned-up trump card and the other players' hand sizes.
// The room, table and chairs come from models/tower.glb (assets/tower.py).

import { SCENE_DPR } from '../quality';
import { AdaptiveQuality } from '../AdaptiveQuality';
import { Exposure } from '../Exposure';
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { orakel } from '@tabletop/shared';
import { PreviewWarmup, SceneReady } from '../SceneReady';
import { cardBack, cardFace, medallion } from './cardArt';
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
  onReady?: () => void;
}

const TABLE_Y = 0.75;
const CARD_W = 0.064;
const CARD_H = 0.09;
const TOP = TABLE_Y + 0.0021;
/** every card on the table (deck, trick, the others' hands) at this size; trick cards all face me */
const TRICK_SCALE = 1.65;
const TRICK_R = 0.2;

/** seat angle: me in front (towards the camera), the next player to my left */
const seatAngle = (i: number, meIdx: number, n: number) => ((i - meIdx + n) % n) / n * Math.PI * 2;
const seatPos = (a: number, r: number) => new THREE.Vector3(-Math.sin(a) * r, TOP, Math.cos(a) * r);

export function OrScene(props: OrSceneProps) {
  return (
    <Canvas
      shadows
      dpr={SCENE_DPR}
      camera={{ fov: 42, near: 0.03, far: 40, position: [0, 1.45, 1.35] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      <color attach="background" args={['#0b1024']} />
      <Exposure value={0.85} />
      <AdaptiveQuality />
      <CameraRig />
      <OrbitControls makeDefault target={[0, TABLE_Y - 0.02, -0.05]} enablePan={false} minDistance={0.8} maxDistance={2.6} minPolarAngle={0.25} maxPolarAngle={1.2} enableDamping dampingFactor={0.08} rotateSpeed={0.5} zoomSpeed={0.7} />
      <Lights />
      <Suspense fallback={null}>
        <Room />
        <Table players={props.players} meIdx={props.meIdx} current={props.current} dealer={props.dealer} />
        <Chairs n={props.players.length} meIdx={props.meIdx} />
        <Deck players={props.players.length} round={props.round} trumpCard={props.trumpCard} dealKey={props.dealKey} />
        {props.deckAt && <DeckProbe at={props.deckAt} />}
        <Hands players={props.players} meIdx={props.meIdx} dealKey={props.dealKey} />
        <Trick players={props.players} meIdx={props.meIdx} trick={props.trick} />
        {props.sweep && <Sweep key={props.sweep.key} players={props.players} meIdx={props.meIdx} sweep={props.sweep} />}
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
    camera.position.set(0, portrait ? 2.03 : 1.62, portrait ? 0.72 : 0.95);
    (camera as THREE.PerspectiveCamera).fov = portrait ? 50 : 42;
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

function Lights() {
  const candle = useRef<THREE.PointLight>(null);
  const candle2 = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (candle.current) candle.current.intensity = 1.1 + Math.sin(t * 7.3) * 0.08 + Math.sin(t * 13.1) * 0.05;
    if (candle2.current) candle2.current.intensity = 1.1 + Math.sin(t * 6.1 + 1) * 0.08 + Math.sin(t * 11.7) * 0.05;
  });
  return (
    <>
      <hemisphereLight args={['#6c7fd0', '#1a1430', 0.42]} />
      <spotLight position={[0, 3.2, 0.4]} angle={0.55} penumbra={0.7} intensity={26} color="#ffe7c2" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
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

/** one card lying on the table: face texture on top, back underneath */
function CardMesh({ card, faceUp = true }: { card: Card | null; faceUp?: boolean }) {
  const face = useMemo(() => (card ? cardFace(card) : cardBack()), [card]);
  const back = useMemo(() => cardBack(), []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} castShadow>
        <planeGeometry args={[CARD_W, CARD_H]} />
        <meshStandardMaterial map={faceUp ? face : back} roughness={0.55} side={THREE.FrontSide} />
      </mesh>
      <mesh rotation-x={Math.PI / 2}>
        <planeGeometry args={[CARD_W, CARD_H]} />
        <meshStandardMaterial map={faceUp ? back : face} roughness={0.55} side={THREE.FrontSide} />
      </mesh>
    </group>
  );
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/** a card that flies from `from` to `to` (with a little arc) over `ms`, starting `delay` ms after mount */
function Flying({ from, to, rotFrom, rotTo, ms, delay = 0, children, onDone }: { from: THREE.Vector3; to: THREE.Vector3; rotFrom: number; rotTo: number; ms: number; delay?: number; children: ReactNode; onDone?: () => void }) {
  const g = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  const done = useRef(false);
  useFrame(({ clock }) => {
    const now = clock.elapsedTime * 1000;
    if (t0.current === null) t0.current = now + delay;
    const k = ease((now - t0.current) / ms);
    const o = g.current;
    if (!o) return;
    o.visible = now >= t0.current;
    o.position.lerpVectors(from, to, k);
    o.position.y += Math.sin(k * Math.PI) * 0.12;
    o.rotation.y = rotFrom + (rotTo - rotFrom) * k;
    if (k >= 1 && !done.current) {
      done.current = true;
      onDone?.();
    }
  });
  return (
    <group ref={g} position={from} visible={false}>
      {children}
    </group>
  );
}

/** stable small tilt per card so the trick looks dropped, not aligned */
const tilt = (id: number) => (((id * 7919) % 100) / 100 - 0.5) * 0.5;

function Trick({ players, meIdx, trick }: { players: OrScenePlayer[]; meIdx: number; trick: Play[] }) {
  const n = players.length;
  return (
    <group>
      {trick.map((p, k) => {
        const i = players.findIndex((x) => x.id === p.player);
        const a = seatAngle(i, meIdx, n);
        const from = seatPos(a, 0.72).setY(TOP + 0.08);
        const to = seatPos(a, TRICK_R).setY(TOP + 0.0006 * (k + 1));
        return (
          <Flying key={p.card.id} from={from} to={to} rotFrom={-a} rotTo={tilt(p.card.id) * 0.5} ms={420}>
            <group scale={TRICK_SCALE}>
              <CardMesh card={p.card} />
            </group>
          </Flying>
        );
      })}
    </group>
  );
}

/** the finished trick slides to its winner and fades away */
function Sweep({ players, meIdx, sweep }: { players: OrScenePlayer[]; meIdx: number; sweep: NonNullable<OrSceneProps['sweep']> }) {
  const n = players.length;
  const wi = players.findIndex((x) => x.id === sweep.winner);
  const wa = seatAngle(wi, meIdx, n);
  const target = seatPos(wa, 0.58).setY(TOP + 0.002);
  const grp = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame(({ clock }) => {
    const now = clock.elapsedTime * 1000;
    if (t0.current === null) t0.current = now;
    const k = (now - t0.current) / 1000;
    if (grp.current) {
      // hold a moment so everyone sees who took it, then slide off and shrink
      const m = ease((k - 0.45) / 0.6);
      grp.current.position.lerpVectors(new THREE.Vector3(0, 0, 0), target.clone().setY(0), m);
      grp.current.scale.setScalar(1 - m * 0.6);
      grp.current.visible = k < 1.2;
    }
  });
  return (
    <group ref={grp}>
      {sweep.plays.map((p, k) => {
        const i = players.findIndex((x) => x.id === p.player);
        const a = seatAngle(i, meIdx, n);
        const at = seatPos(a, TRICK_R).setY(TOP + 0.0006 * (k + 1));
        return (
          <group key={p.card.id} position={at} rotation-y={tilt(p.card.id) * 0.5} scale={TRICK_SCALE}>
            <CardMesh card={p.card} />
          </group>
        );
      })}
    </group>
  );
}

const DECK_AT = new THREE.Vector3(0.22, TOP, -0.32);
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
        <Flying key={`${dealKey}:${trumpCard.id}`} from={DECK_AT.clone().setY(TOP + h + 0.01)} to={DECK_AT.clone().setY(TOP + h + 0.0015)} rotFrom={0.12} rotTo={0.12 - 0.32} ms={520} delay={500}>
          <group scale={TRICK_SCALE}>
            <CardMesh card={trumpCard} />
          </group>
        </Flying>
      )}
    </group>
  );
}

/** the other players' cards: small fans of backs at their seats, dealt from the deck */
function Hands({ players, meIdx, dealKey }: { players: OrScenePlayer[]; meIdx: number; dealKey: number }) {
  const n = players.length;
  return (
    <group>
      {players.map((p, i) => {
        if (i === meIdx || p.count === 0) return null;
        const a = seatAngle(i, meIdx, n);
        const shown = Math.min(p.count, 12);
        return (
          <group key={p.id}>
            {Array.from({ length: shown }, (_, k) => {
              const off = (k - (shown - 1) / 2) * 0.016 * TRICK_SCALE;
              const base = seatPos(a, 0.55);
              // fan sideways along the seat's tangent
              const to = new THREE.Vector3(base.x + Math.cos(a) * off, TOP + 0.0008 * (k + 1), base.z + Math.sin(a) * off);
              return (
                <Flying key={`${dealKey}:${k}`} from={DECK_AT} to={to} rotFrom={0} rotTo={-a + (k - (shown - 1) / 2) * 0.06} ms={380} delay={(k * n + i) * 45}>
                  <group scale={TRICK_SCALE}>
                    <CardMesh card={null} faceUp={false} />
                  </group>
                </Flying>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}
