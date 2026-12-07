// Orakel's table in the star tower. Pure view: the HUD (ui/orakel/OrGame) feeds it the cards on the
// table, the trick being swept, the turned-up trump card and the other players' hand sizes.
// The room is a simple stand-in until the Blender tower room is approved.

import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { orakel } from '@tabletop/shared';
import { SceneReady } from '../SceneReady';
import { bannerTexture, cardBack, cardFace, medallion, skyTexture } from './cardArt';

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
  round: number;
  onReady?: () => void;
}

const TABLE_Y = 0.75;
const TABLE_R = 0.8;
const CARD_W = 0.064;
const CARD_H = 0.09;
const TOP = TABLE_Y + 0.0021;

/** seat angle: me in front (towards the camera), the next player to my left */
const seatAngle = (i: number, meIdx: number, n: number) => ((i - meIdx + n) % n) / n * Math.PI * 2;
const seatPos = (a: number, r: number) => new THREE.Vector3(-Math.sin(a) * r, TOP, Math.cos(a) * r);

export function OrScene(props: OrSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 42, near: 0.03, far: 40, position: [0, 1.45, 1.35] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      <color attach="background" args={['#0b1024']} />
      <fog attach="fog" args={['#0b1024', 4, 11]} />
      <CameraRig />
      <OrbitControls makeDefault target={[0, TABLE_Y - 0.02, -0.05]} enablePan={false} minDistance={0.8} maxDistance={2.6} minPolarAngle={0.25} maxPolarAngle={1.2} enableDamping dampingFactor={0.08} rotateSpeed={0.5} zoomSpeed={0.7} />
      <Lights />
      <Suspense fallback={null}>
        <Room />
        <Table players={props.players} meIdx={props.meIdx} current={props.current} dealer={props.dealer} />
        <Deck players={props.players.length} round={props.round} trumpCard={props.trumpCard} dealKey={props.dealKey} />
        <Hands players={props.players} meIdx={props.meIdx} dealKey={props.dealKey} />
        <Trick players={props.players} meIdx={props.meIdx} trick={props.trick} />
        {props.sweep && <Sweep key={props.sweep.key} players={props.players} meIdx={props.meIdx} sweep={props.sweep} />}
        <SceneReady onReady={props.onReady} />
      </Suspense>
    </Canvas>
  );
}

/** a phone held upright sees the table from higher up and further back */
function CameraRig() {
  const { camera, size } = useThree();
  useEffect(() => {
    const portrait = size.width / size.height < 0.9;
    camera.position.set(0, portrait ? 2.35 : 1.45, portrait ? 1.6 : 1.35);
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
      <hemisphereLight args={['#6c7fd0', '#1a1430', 0.55]} />
      <spotLight position={[0, 3.2, 0.4]} angle={0.55} penumbra={0.7} intensity={26} color="#ffe7c2" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <pointLight ref={candle} position={[-2.2, 1.25, -2.4]} distance={4} decay={2} color="#ffb35c" intensity={1.1} />
      <pointLight ref={candle2} position={[2.2, 1.25, -2.4]} distance={4} decay={2} color="#ffb35c" intensity={1.1} />
      <pointLight position={[0, 2.3, -3.6]} distance={5} decay={2} color="#5a8dff" intensity={2.2} />
    </>
  );
}

/** stand-in tower room: stone floor and wall, arched window with the orb, candles, banners */
function Room() {
  const sky = useMemo(() => skyTexture(), []);
  const blue = useMemo(() => bannerTexture('#1d2f74', 'star'), []);
  const red = useMemo(() => bannerTexture('#7a1f2c', 'sun'), []);
  const orb = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (orb.current) {
      orb.current.rotation.y = clock.elapsedTime * 0.25;
      orb.current.position.y = 2.25 + Math.sin(clock.elapsedTime * 0.8) * 0.04;
    }
  });
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[6, 48]} />
        <meshStandardMaterial color="#1e2643" roughness={0.95} />
      </mesh>
      <mesh position={[0, 2, 0]}>
        <cylinderGeometry args={[4.2, 4.2, 4, 40, 1, true]} />
        <meshStandardMaterial color="#29345c" roughness={0.95} side={THREE.BackSide} />
      </mesh>
      {/* window: sky behind an arch */}
      <mesh position={[0, 2.0, -4.12]}>
        <planeGeometry args={[1.7, 2.6]} />
        <meshBasicMaterial map={sky} toneMapped={false} />
      </mesh>
      <mesh position={[0, 3.3, -4.1]}>
        <torusGeometry args={[0.92, 0.12, 12, 32, Math.PI]} />
        <meshStandardMaterial color="#3a4675" roughness={0.9} />
      </mesh>
      {[-0.92, 0.92].map((x) => (
        <mesh key={x} position={[x, 2.0, -4.1]}>
          <boxGeometry args={[0.24, 2.6, 0.24]} />
          <meshStandardMaterial color="#3a4675" roughness={0.9} />
        </mesh>
      ))}
      <group ref={orb} position={[0, 2.25, -3.9]}>
        <mesh>
          <sphereGeometry args={[0.22, 32, 24]} />
          <meshStandardMaterial color="#3f7fe8" emissive="#2d6bff" emissiveIntensity={1.4} roughness={0.3} />
        </mesh>
        <mesh rotation={[1.25, 0, 0.3]}>
          <torusGeometry args={[0.34, 0.012, 8, 64]} />
          <meshStandardMaterial color="#e9c77b" metalness={0.8} roughness={0.3} emissive="#7a5a1c" emissiveIntensity={0.4} />
        </mesh>
      </group>
      {/* banners */}
      {[
        [-1.9, blue],
        [1.9, red],
      ].map(([x, map]) => (
        <mesh key={x as number} position={[x as number, 2.4, -3.75]} rotation-y={(x as number) > 0 ? -0.45 : 0.45}>
          <planeGeometry args={[0.55, 1.4]} />
          <meshStandardMaterial map={map as THREE.Texture} transparent roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* candles */}
      {[-2.2, 2.2].map((x) => (
        <group key={x} position={[x, 0.95, -2.5]}>
          <mesh position={[0, -0.05, 0]}>
            <boxGeometry args={[0.6, 0.06, 0.3]} />
            <meshStandardMaterial color="#323c66" roughness={0.9} />
          </mesh>
          {[-0.12, 0.04, 0.16].map((cx, k) => (
            <group key={k} position={[cx, 0.06 + k * 0.02, 0]}>
              <mesh>
                <cylinderGeometry args={[0.035, 0.035, 0.16 + k * 0.05, 16]} />
                <meshStandardMaterial color="#f1e6c8" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.11 + k * 0.025, 0]}>
                <sphereGeometry args={[0.014, 8, 8]} />
                <meshBasicMaterial color="#ffcf7a" toneMapped={false} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

function Table({ players, meIdx, current, dealer }: { players: OrScenePlayer[]; meIdx: number; current: number; dealer: number }) {
  const n = players.length;
  return (
    <group>
      {/* slate top, wooden rim, pedestal */}
      <mesh position={[0, TABLE_Y - 0.02, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[TABLE_R, TABLE_R, 0.04, 72]} />
        <meshStandardMaterial color="#1f2d55" roughness={0.88} />
      </mesh>
      <mesh position={[0, TABLE_Y - 0.012, 0]} rotation-x={Math.PI / 2} castShadow>
        <torusGeometry args={[TABLE_R + 0.012, 0.03, 16, 96]} />
        <meshStandardMaterial color="#7a4421" roughness={0.55} />
      </mesh>
      <mesh position={[0, TABLE_Y / 2 - 0.03, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.22, TABLE_Y - 0.06, 24]} />
        <meshStandardMaterial color="#5e3418" roughness={0.6} />
      </mesh>
      {/* gold rings */}
      {[0.69, 0.66].map((r) => (
        <mesh key={r} position={[0, TABLE_Y + 0.0006, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[r, r + 0.004, 128]} />
          <meshStandardMaterial color="#d6b169" metalness={0.7} roughness={0.35} emissive="#4a3510" emissiveIntensity={0.3} />
        </mesh>
      ))}
      {players.map((p, i) => (
        <Seat key={p.id} sign={p.sign} angle={seatAngle(i, meIdx, n)} active={i === current} dealer={i === dealer} />
      ))}
    </group>
  );
}

function Seat({ sign, angle, active, dealer }: { sign: string; angle: number; active: boolean; dealer: boolean }) {
  const tex = useMemo(() => medallion(sign), [sign]);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const pos = seatPos(angle, 0.675);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.opacity = active ? 0.45 + Math.sin(clock.elapsedTime * 3.2) * 0.25 : THREE.MathUtils.lerp(glow.current.opacity, 0, 0.1);
  });
  const chair = seatPos(angle, 1.08);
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
      {/* a simple chair */}
      <group position={[chair.x, 0, chair.z]} rotation-y={-angle}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <boxGeometry args={[0.42, 0.05, 0.4]} />
          <meshStandardMaterial color="#5a321a" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.78, 0.18]} castShadow>
          <boxGeometry args={[0.42, 0.62, 0.05]} />
          <meshStandardMaterial color="#5a321a" roughness={0.7} />
        </mesh>
        {[
          [-0.18, -0.16],
          [0.18, -0.16],
          [-0.18, 0.16],
          [0.18, 0.16],
        ].map(([x, z], k) => (
          <mesh key={k} position={[x!, 0.22, z!]}>
            <boxGeometry args={[0.04, 0.44, 0.04]} />
            <meshStandardMaterial color="#4a2914" roughness={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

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
        const to = seatPos(a, 0.17).setY(TOP + 0.0006 * (k + 1));
        return (
          <Flying key={p.card.id} from={from} to={to} rotFrom={-a} rotTo={-a + tilt(p.card.id)} ms={420}>
            <CardMesh card={p.card} />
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
        const at = seatPos(a, 0.17).setY(TOP + 0.0006 * (k + 1));
        return (
          <group key={p.card.id} position={at} rotation-y={-a + tilt(p.card.id)}>
            <CardMesh card={p.card} />
          </group>
        );
      })}
    </group>
  );
}

const DECK_AT = new THREE.Vector3(0.3, TOP, -0.16);
const TRUMP_AT = new THREE.Vector3(0.2, TOP + 0.001, -0.18);

function Deck({ players, round, trumpCard, dealKey }: { players: number; round: number; trumpCard: Card | null; dealKey: number }) {
  const left = Math.max(0, orakel.DECK_SIZE - players * round);
  const h = Math.max(0.002, left * 0.0006);
  const back = useMemo(() => cardBack(), []);
  return (
    <group>
      {left > 0 && (
        <group position={[DECK_AT.x, TOP + h / 2, DECK_AT.z]} rotation-y={0.12}>
          <mesh castShadow>
            <boxGeometry args={[CARD_W, h, CARD_H]} />
            <meshStandardMaterial color="#d8c9a3" roughness={0.8} />
          </mesh>
          <mesh position={[0, h / 2 + 0.0002, 0]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[CARD_W, CARD_H]} />
            <meshStandardMaterial map={back} roughness={0.55} />
          </mesh>
        </group>
      )}
      {trumpCard && (
        <Flying key={`${dealKey}:${trumpCard.id}`} from={DECK_AT.clone().setY(TOP + h + 0.01)} to={TRUMP_AT} rotFrom={0.12} rotTo={-0.18} ms={520} delay={500}>
          <CardMesh card={trumpCard} />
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
              const off = (k - (shown - 1) / 2) * 0.016;
              const base = seatPos(a, 0.55);
              // fan sideways along the seat's tangent
              const to = new THREE.Vector3(base.x + Math.cos(a) * off, TOP + 0.0008 * (k + 1), base.z + Math.sin(a) * off);
              return (
                <Flying key={`${dealKey}:${k}`} from={DECK_AT} to={to} rotFrom={0} rotTo={-a + (k - (shown - 1) / 2) * 0.06} ms={380} delay={(k * n + i) * 45}>
                  <CardMesh card={null} faceUp={false} />
                </Flying>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}
