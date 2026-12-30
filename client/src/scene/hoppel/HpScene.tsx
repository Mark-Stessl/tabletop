// 3D Hoppelstumpf table (metres, y up): the kids' table in the playroom (models/playroom.glb,
// assets/playroom.py), the tree stump with its spiral trail and the recessed acorn on top
// (models/waldlicht.glb; space positions in waldlicht.json). Pure view of the game:
// rabbits wait on the meadow in front of their player, hop along the trail one space at a time,
// drop into the holes the bark lids uncover when the acorn turns. Drawn cards fly up, show their
// face and land on the discard pile.

import { PreviewWarmup, SceneReady } from '../SceneReady';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { LOW_POWER, SCENE_DPR } from '../quality';
import { AdaptiveQuality } from '../AdaptiveQuality';
import { Exposure } from '../Exposure';
import { plateOnScreen } from '../onScreen';
import { ShadowThrottle } from '../ShadowThrottle';
import { TopDownRig } from '../topDown';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, useGLTF, useTexture } from '@react-three/drei';
import { hoppel } from '@tabletop/shared';
import modelUrl from './models/waldlicht.glb?url';
import grainUrl from './models/waldlicht.webp?url';
import roomUrl from './models/playroom.glb?url';
import layout from './waldlicht.json';
import bach from './bach.json';
import bachUrl from './models/bach.glb?url';
import { cloverGeometry } from './clover';
import { ACORN as GORGE_ACORN, buildGorge, LADDER, layGorge, SPACE as GORGE, TABLE as GORGE_TABLE, TOP as GORGE_TOP, TRAPS, type Seat as GorgeSeat } from './gorge';
import { discard, Unveil, usePrepared } from '../bites';
import { hpMap, setHpMap } from './hpMap';
import type { HpMap } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { CARD_H, CARD_W, cardCanvas } from './cardArt';
import { RabbitIcon } from '../../ui/hoppel/HpIcons';
import { hpQueue } from './hpQueue';
import { HP_FUR } from './fur';
import { BodyGear, BUILD, EARS, HeadGear, TRAP } from './gear';

type View = hoppel.View;
type GameEvent = hoppel.GameEvent;

export interface HpSceneProps {
  /** the scene has loaded and drawn its first frames */
  onReady?: () => void;
  game: View;
  events: GameEvent[];
  eventsSeq: number;
  myId: string | null;
  /** the rabbits I may click now ("player:rabbit") -> where that one would land, if there is only one way */
  picks: ReadonlyMap<string, HpSpot | null>;
  onPick: (player: string, rabbit: number) => void;
  /** the rabbit I have picked, while it still needs a space */
  picked: string | null;
  /** spaces to choose from, shown on the board */
  spots: HpSpot[];
  onSpot: (i: number) => void;
  /** the choice under the mouse in the panel */
  aim: HpSpot | null;
  canDraw: boolean;
  onDraw: () => void;
  /** my turn card says the acorn turns: click it */
  canTurn: boolean;
  onTurn: () => void;
}

/** a space to choose: where on the board, what it says, and whether it is an open hole */
export interface HpSpot {
  space: number;
  /** the rabbit that would get there (none: a plank) */
  player?: string;
  rabbit?: number;
  label: string;
  danger: boolean;
}

export { HP_FUR };

// ---------- layout ----------
const V = (a: number[]) => new THREE.Vector3(a[0]!, a[1]!, a[2]!);
const TABLE_Y = layout.topZ;
/** everything a table needs to know about where things are (stump: layout.json, stream: bach.json, gorge: gorge.ts) */
function tableOf(j: { spaces: number[][]; normals: number[][]; acorn: number[]; topSpot: number[]; legs: number[][][] }, meadowY: number, meadowR: number, wayR: number, pile: [number, number], climb: THREE.Vector3[] = []) {
  return {
    spaces: j.spaces.map(V),
    normals: j.normals.map(V),
    /** the acorn, or the clover */
    acorn: V(j.acorn),
    topSpot: V(j.topSpot),
    /** the trail from space k to k + 1 (0: from the table, 24: to the acorn) */
    legs: j.legs.map((l) => l.map(V)),
    /** where the waiting rabbits sit, and the lane they take to the first space */
    meadowY,
    meadowR,
    wayR,
    /** from there up to the first space */
    climb,
    deck: new THREE.Vector3(-pile[0], TABLE_Y, pile[1]),
    discard: new THREE.Vector3(pile[0], TABLE_Y, pile[1]),
  };
}
const TABLES = {
  stump: tableOf(layout, TABLE_Y, 0.465, 0.395, [0.43, 0.4]),
  bach: tableOf(bach, bach.ground, 0.475, 0.415, [0.45, 0.45]),
  schlucht: tableOf(
    {
      spaces: GORGE.map((p) => p.toArray()),
      normals: GORGE.map(() => [0, 1, 0]),
      acorn: GORGE_ACORN.toArray(),
      topSpot: GORGE_TOP.toArray(),
      legs: [...GORGE, GORGE_TOP].map((p, k) => [GORGE[k - 1] ?? LADDER[1]!, p].map((v) => v.toArray())),
    },
    GORGE_TABLE + 0.0095,
    0.493,
    0.515,
    [0.45, 0.45],
    LADDER,
  ),
};
const T = () => TABLES[hpMap()];
/** on the stream map the lane bends inward round the mill house and its wheel (at about 155°) */
function laneRadius(a: number, r: number): number {
  if (hpMap() !== 'bach') return r;
  const deg = ((a * 180) / Math.PI + 360) % 360;
  const near = THREE.MathUtils.smoothstep(deg, 132, 144) * (1 - THREE.MathUtils.smoothstep(deg, 168, 182));
  return THREE.MathUtils.lerp(r, 0.375, near);
}
/** the way a rabbit hops from `from` to `to` along the trail, starting where it stands */
function trailPath(from: number, to: number, start: THREE.Vector3): THREE.Vector3[] {
  const pts = [start.clone()];
  const { legs, wayR, climb } = T();
  for (let k = from; k < to && k < legs.length; k++) {
    if (k > 0) {
      pts.push(...legs[k]!.slice(1));
      continue;
    }
    // from the meadow straight to the first space: round the stump's foot (not through it), then in
    const end = legs[0]![legs[0]!.length - 1]!;
    const a0 = Math.atan2(start.z, start.x);
    const a1 = Math.atan2(end.z, end.x);
    const da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    const n = Math.ceil((Math.abs(da) * wayR) / 0.03);
    for (let i = 0; i <= n; i++) {
      const a = a0 + (da * i) / n;
      const r = laneRadius(a, wayR);
      pts.push(new THREE.Vector3(Math.cos(a) * r, start.y, Math.sin(a) * r));
    }
    pts.push(...climb.map((p) => p.clone()), end.clone());
  }
  return pts;
}
/** a leap between two spots: round the stump's axis (never through a tier), rising early if it goes up.
 * `up`: along the trail, also when that is more than half way round */
function leapPath(from: THREE.Vector3, to: THREE.Vector3, up = false): THREE.Vector3[] {
  const a0 = Math.atan2(from.z, from.x);
  let da = Math.atan2(Math.sin(Math.atan2(to.z, to.x) - a0), Math.cos(Math.atan2(to.z, to.x) - a0));
  // the trail runs against the clock
  if (up && da > 1.6) da -= Math.PI * 2;
  const r0 = Math.hypot(from.x, from.z);
  const r1 = Math.hypot(to.x, to.z);
  return Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const a = a0 + da * t;
    const r = THREE.MathUtils.lerp(r0, r1, t);
    const y = THREE.MathUtils.lerp(from.y, to.y, to.y > from.y ? Math.min(1, t * 1.6) : t);
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
}
const SEAT_R = 0.98;
const PILE_S = 1.5;
/** where a drawn card is shown, above the stump on my side */
const SHOW_POS = new THREE.Vector3(0, 0.9, 0.3);

/** seat k places after me (k = 0: me, nearest the camera) */
function seatAngle(k: number, n: number) {
  return (k * Math.PI * 2) / n;
}
function seatXZ(k: number, n: number, r: number): [number, number] {
  const a = seatAngle(k, n);
  return [-Math.sin(a) * r, Math.cos(a) * r];
}

interface Pose {
  pos: THREE.Vector3;
  yaw: number;
  /** on this hanging bridge of the gorge (its place in TRAPS) */
  bridge?: number;
}
/** spaces with a plank on them: a rabbit stands that much higher */
const planked = new Set<number>();
const PLANK_H = 0.004;
/** the gorge's bridges: how far each gives, how fast, and whether a rabbit sits on it */
const bridges = TRAPS.map(() => ({ dip: 0, speed: 0, load: false }));
/** the rabbit model looks along +z: the yaw that turns it towards (dx, dz) */
const yawTo = (dx: number, dz: number) => Math.atan2(dx, dz);

/** where a rabbit rests at `pos` (0 meadow, 1..24 trail, TOP acorn) */
/** the four spots in a little arc in front of a player */
function meadowSpot(k: number, n: number, rabbit: number, r: number): [number, number] {
  const a = seatAngle(k, n) + (1.5 - rabbit) * 0.15;
  return [-Math.sin(a) * r, Math.cos(a) * r];
}
function restPose(pos: number, k: number, n: number, rabbit: number): Pose {
  const t = T();
  if (pos >= hoppel.TOP) return { pos: t.topSpot.clone(), yaw: yawTo(t.acorn.x - t.topSpot.x, t.acorn.z - t.topSpot.z) };
  if (pos >= 1) {
    const p = t.spaces[pos - 1]!;
    const next = pos < hoppel.PATH_LEN ? t.spaces[pos]! : t.acorn;
    // in its cup, or on the lid of a hole (layout.json has where it stands)
    const at = p.clone();
    if (planked.has(pos)) at.y += PLANK_H;
    return { pos: at, yaw: yawTo(next.x - p.x, next.z - p.z), bridge: hpMap() === 'schlucht' ? TRAPS.indexOf(pos) : -1 };
  }
  // the meadow, facing the stump
  const [x, z] = meadowSpot(k, n, rabbit, t.meadowR);
  return { pos: new THREE.Vector3(x, t.meadowY + 0.001, z), yaw: yawTo(-x, -z) };
}

// ---------- materials ----------
interface Model {
  nodes: Record<string, THREE.Mesh>;
}
const vcol = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...o });
const tableMat = vcol({ roughness: 0.55 });
// Waldlicht uses baked vertex shading. The atlas alpha cuts the eight holes in the top.
const useBoard = () => useGLTF(modelUrl) as unknown as Model;
const wood = (color = '#ffffff') => new THREE.MeshBasicMaterial({
  vertexColors: true, color, side: THREE.DoubleSide, toneMapped: false,
});
const barkMat = wood();
const coats = new Map<string, THREE.MeshBasicMaterial>();
function coat(color: string) {
  if (!coats.has(color)) coats.set(color, wood(color));
  return coats.get(color)!;
}
function useGrain() {
  const map = useTexture(grainUrl);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
const shellMat = vcol({ roughness: 0.8, side: THREE.DoubleSide });
const furnMat = vcol({ roughness: 0.75, side: THREE.DoubleSide });
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#d8ecff', transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
const outMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const tinted = new Map<string, THREE.MeshStandardMaterial>();
const tint = (color: string, rough = 0.85) => {
  const k = `${color}:${rough}`;
  let m = tinted.get(k);
  if (!m) tinted.set(k, (m = new THREE.MeshStandardMaterial({ vertexColors: true, color, roughness: rough })));
  return m;
};
const plain = new Map<string, THREE.MeshStandardMaterial>();
const flat = (color: string) => {
  let m = plain.get(color);
  if (!m) plain.set(color, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.5 })));
  return m;
};

// ---------- room ----------
function PlayRoom({ seats }: { seats: string[] }) {
  const { nodes: r } = useGLTF(roomUrl) as unknown as Model;
  const n = seats.length;
  return (
    <group>
      <mesh geometry={r.pr_shell!.geometry} material={shellMat} receiveShadow frustumCulled={false} />
      <mesh geometry={r.pr_furn!.geometry} material={furnMat} castShadow receiveShadow frustumCulled={false} />
      <mesh geometry={r.pr_out!.geometry} material={outMat} frustumCulled={false} />
      <mesh geometry={r.pr_glow!.geometry} material={glowMat} frustumCulled={false} />
      <mesh geometry={r.pr_glass!.geometry} material={glassMat} frustumCulled={false} renderOrder={1} />
      {/* a pouf at every seat, in the seat colour */}
      {seats.map((color, k) => {
        const [x, z] = seatXZ(k, n, SEAT_R);
        return <mesh key={k} geometry={r.pr_seat!.geometry} material={tint(color, 0.95)} position={[x, 0, z]} castShadow receiveShadow />;
      })}
      {hpMap() === 'bach' && <StartPads seats={seats} />}
    </group>
  );
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#ffeedd', '#4a3a2e', 0.36]} />
      {/* a little daylight through the gap in the curtains (far wall); its shadows cover the whole room */}
      <directionalLight
        position={[-0.3, 2.6, -3.4]}
        intensity={0.7}
        color="#fff3dc"
        castShadow
        shadow-mapSize={LOW_POWER ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.015}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-camera-near={0.5}
        shadow-camera-far={9}
      />
      {/* the paper lantern over the table: the room's main light, everything casts its shadow from here */}
      <pointLight
        position={[0, 1.55, 0]}
        intensity={3.4}
        distance={6}
        decay={1.6}
        color="#ffd6a0"
        castShadow={!LOW_POWER /* a point-light shadow renders the room six times: too much for a phone */}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.002}
        shadow-normalBias={0.02}
        shadow-camera-near={0.2}
        shadow-camera-far={6}
      />
    </>
  );
}

function CameraRig() {
  const { camera, size } = useThree();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const back = aspect < 1 ? (1 - aspect) * 1.1 : 0;
    cam.fov = aspect < 1 ? 62 : 55;
    cam.position.set(0, 1.18 + back * 0.6, 0.92 + back);
    cam.updateProjectionMatrix();
  }, [camera, size]);
  // the picture sits a little high, so the turn plate at the bottom leaves my waiting rabbits in view
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.setViewOffset(size.width, size.height, 0, size.height * 0.1, size.width, size.height);
    return () => cam.clearViewOffset();
  }, [camera, size]);
  return null;
}

// ---------- stump, lids, acorn ----------
function Table({ preview = false }: { preview?: boolean }) {
  const map = hpMap();
  return map === 'schlucht' ? <BareTable /> : map === 'bach' ? <StreamTable /> : <Waldlicht preview={preview} />;
}
function BareTable() {
  const { nodes } = useBoard();
  return <mesh geometry={nodes.hp_table!.geometry} material={tableMat} castShadow receiveShadow />;
}
function Waldlicht({ preview }: { preview: boolean }) {
  const { nodes } = useBoard();
  const map = useGrain();
  return (
    <group>
      <mesh geometry={nodes.hp_table!.geometry} material={tableMat} castShadow receiveShadow />
      <mesh geometry={nodes.hp_stump!.geometry} material={barkMat} castShadow />
      <mesh geometry={nodes.hp_tops!.geometry}>
        <meshBasicMaterial map={map} alphaTest={0.62} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {preview && <>
        <mesh geometry={nodes.hp_acorn!.geometry} material={barkMat} position={TABLES.stump.acorn} />
        {hoppel.TRAP_SPACES.map(space => <Lid key={space} space={space} open={false} />)}
      </>}
    </group>
  );
}

const UP = new THREE.Vector3(0, 1, 0);

// ---------- the stream map (models/bach.glb, assets/bach.py) ----------
const useStream = () => useGLTF(bachUrl) as unknown as { nodes: Record<string, THREE.Mesh> };
const cloverMat = vcol({ roughness: 0.5, side: THREE.DoubleSide, emissive: '#1f4a16', emissiveIntensity: 0.55 });
const landMat = vcol({ roughness: 0.72 });
const whirlMat = vcol({ roughness: 0.3 });
const flapMat = vcol({ roughness: 0.72, side: THREE.DoubleSide });

// ---------- the gorge (./gorge.ts): rocks in a river, a trapdoor in every hanging bridge ----------
type Gorge = ReturnType<typeof buildGorge>;
/** the places round the gorge, whichever table is set at the moment */
function gorgeSeats(colors: string[]): GorgeSeat[] {
  const { meadowR } = TABLES.schlucht;
  return colors.map((color, k) => ({ color, angle: seatAngle(k, colors.length), spots: [0, 1, 2, 3].map((r) => meadowSpot(k, colors.length, r, meadowR)) }));
}
function useGorge(seats: string[]): Gorge | null {
  const on = hpMap() === 'schlucht';
  const key = seats.join();
  const gorge = useMemo(() => (on ? buildGorge(gorgeSeats(key.split(','))) : null), [on, key]);
  useEffect(() => () => void (gorge && discard(gorge.group)), [gorge]);
  return gorge;
}
function GorgeTable({ gorge, open }: { gorge: Gorge; open: number[] }) {
  useEffect(() => gorge.open(open), [gorge, open]);
  useFrame(({ clock }, d) => {
    const dt = Math.min(0.05, d);
    bridges.forEach((b, i) => {
      // a bridge gives a little under a rabbit and swings out
      b.speed += ((b.load ? -0.004 : 0) - b.dip) * 260 * dt - b.speed * 7 * dt;
      b.dip += b.speed * dt;
      b.load = false;
      gorge.dip[i] = b.dip;
    });
    gorge.tick(clock.elapsedTime, dt);
  });
  return <primitive object={gorge.group} dispose={null} />;
}
const CLOSED: number[] = [];
/** the gorge for the lobby, laid out in the background before anybody picks it */
function GorgePreview({ seats, shown, up, early, onLaid, onUp }: { seats: string[]; shown: boolean; up: boolean; early: boolean; onLaid: () => void; onUp: () => void }) {
  const built = usePrepared(shown || early ? seats.join() : null, () => layGorge(gorgeSeats(seats)));
  useEffect(() => {
    if (built) onLaid();
  }, [built, onLaid]);
  if (!built || !shown) return null;
  return (
    <>
      <GorgeTable gorge={built.it} open={CLOSED} />
      {!up && <Unveil group={built.it.group} onDone={onUp} />}
    </>
  );
}

function StreamTable() {
  const { nodes } = useBoard();
  const stream = useStream();
  return (
    <group>
      <mesh geometry={nodes.hp_table!.geometry} material={tableMat} castShadow receiveShadow />
      <mesh geometry={stream.nodes.bm_land!.geometry} material={landMat} castShadow receiveShadow />
    </group>
  );
}

/** a lily pad on a trap space: the ring stays, its middle folds open over a turning whirl */
function Pad({ space, open }: { space: number; open: boolean }) {
  const stream = useStream();
  const flaps = useRef<(THREE.Group | null)[]>([]);
  const whirl = useRef<THREE.Mesh>(null);
  // seconds since the start of the move, towards open (1) or closed (0)
  const t = useRef(open ? 1 : 0);
  const p = TABLES.bach.spaces[space - 1]!;
  const water = bach.ground + 0.002;
  useFrame((_, dt) => {
    t.current = THREE.MathUtils.clamp(t.current + (open ? dt : -dt) / 0.6, 0, 1);
    // each flap a moment after its neighbour
    for (let k = 0; k < 6; k++) {
      const u = THREE.MathUtils.smootherstep(t.current, k * 0.07, 0.65 + k * 0.07);
      const f = flaps.current[k];
      if (f) f.rotation.z = u * 1.75;
    }
    const w = whirl.current;
    if (w) {
      const a = THREE.MathUtils.smootherstep(t.current, 0.1, 1);
      w.rotation.y += dt * 3.2;
      w.scale.setScalar(0.75 * (0.55 + 0.45 * a));
      w.visible = t.current > 0.02;
    }
  });
  return (
    <>
      <mesh ref={whirl} geometry={stream.nodes.bm_whirl!.geometry} material={whirlMat} position={[p.x, water, p.z]} />
      <group position={[p.x, water, p.z]} rotation={[0, space * 1.7, 0]}>
        <mesh geometry={stream.nodes.bm_pad!.geometry} material={landMat} castShadow receiveShadow />
        {Array.from({ length: 6 }, (_, k) => (
          <group key={k} rotation={[0, (k * Math.PI) / 3, 0]}>
            <group ref={(g) => void (flaps.current[k] = g)} position={[FLAP_R, bach.padTop - water - 0.0002, 0]}>
              <mesh geometry={stream.nodes.bm_flap!.geometry} material={flapMat} receiveShadow />
            </group>
          </group>
        ))}
      </group>
    </>
  );
}
/** the radius of the pad's opening (assets/bach.py) */
const FLAP_R = 0.026;

/** where each team waits: a strip in the seat colour under its four rabbits, with a little flag */
function StartPads({ seats }: { seats: string[] }) {
  const { meadowR: r, meadowY } = TABLES.bach;
  const geos = useMemo(() => {
    const flag = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0.07, 0, 0, 0.044, 0, 0.034, 0.057, 0], 3));
    flag.computeVertexNormals();
    return { flag, pole: new THREE.CylinderGeometry(0.0028, 0.0028, 0.07, 8).translate(0, 0.035, 0) };
  }, []);
  const strips = useMemo(
    () =>
      seats.map((_, k) =>
        [
          [0.27, 0.033],
          [0.262, 0.027],
        ].map(([half, width]) => {
          const mid = seatAngle(k, seats.length);
          const pts: THREE.Vector2[] = [];
          // shape y is -z; the band runs along the circle with a round end on both sides
          const put = (a: number, radius: number, along = 0) => pts.push(new THREE.Vector2(-Math.sin(a) * radius - Math.cos(a) * along, -Math.cos(a) * radius + Math.sin(a) * along));
          for (let i = 0; i <= 24; i++) put(mid - half! + (2 * half! * i) / 24, r + width!);
          for (let i = 1; i < 10; i++) put(mid + half!, r + width! * Math.cos((Math.PI * i) / 10), width! * Math.sin((Math.PI * i) / 10));
          for (let i = 24; i >= 0; i--) put(mid - half! + (2 * half! * i) / 24, r - width!);
          for (let i = 9; i > 0; i--) put(mid - half!, r + width! * Math.cos((Math.PI * i) / 10), -width! * Math.sin((Math.PI * i) / 10));
          return new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2);
        }),
      ),
    [seats.join(), r],
  );
  useEffect(() => () => strips.flat().forEach((g) => g.dispose()), [strips]);
  return (
    <>
      {seats.map((color, k) => {
        const a = seatAngle(k, seats.length) + 0.305;
        const [x, z] = [-Math.sin(a) * r, Math.cos(a) * r];
        return (
          <group key={k}>
            <mesh geometry={strips[k]![0]} material={flat('#fff6e4')} position={[0, meadowY + 0.0004, 0]} receiveShadow />
            <mesh geometry={strips[k]![1]} material={flat(color)} position={[0, meadowY + 0.0008, 0]} receiveShadow />
            <group position={[x, meadowY, z]} rotation={[0, Math.atan2(z, -x), 0]}>
              <mesh geometry={geos.pole} material={flat('#7a5230')} castShadow />
              <mesh geometry={geos.flag} material={flagMat(color)} castShadow />
            </group>
          </group>
        );
      })}
    </>
  );
}
const flags = new Map<string, THREE.MeshStandardMaterial>();
const flagMat = (color: string) => {
  let m = flags.get(color);
  if (!m) flags.set(color, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide })));
  return m;
};

const HINGE = 0.0184;

/** a frame on the stump surface: z = normal, y = `dir` (made perpendicular to the normal) */
function surfaceBasis(pos: THREE.Vector3, n: THREE.Vector3, dir: THREE.Vector3, scale = 1): THREE.Matrix4 {
  const y = dir.clone().addScaledVector(n, -dir.dot(n)).normalize();
  const x = new THREE.Vector3().crossVectors(y, n);
  return new THREE.Matrix4().makeBasis(x, y, n).scale(new THREE.Vector3(scale, scale, scale)).setPosition(pos);
}

/** the stream map's fields: a paw scratched into a river pebble (the stump has wooden ones in its texture) */
const PEBBLE = 'M-56 -6C-55 -34 -30 -52 2 -51C34 -50 55 -32 56 -2C57 28 36 49 3 50C-30 51 -57 24 -56 -6Z';
const PEBBLE_R = 0.021;
const pawTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.translate(128, 128);
  g.scale(128 / 56, 128 / 56);
  const stone = new Path2D(PEBBLE);
  g.fillStyle = '#bdb6a8';
  g.fill(stone);
  g.save();
  g.translate(-3, -4);
  g.scale(0.82, 0.82);
  g.fillStyle = '#d3cdc0';
  g.fill(stone);
  g.restore();
  g.fillStyle = '#948d80';
  for (const [x, y, r] of [[-38, -18, 3], [30, -34, 2.5], [42, 10, 3.5], [-30, 28, 2.5], [12, 40, 2], [-6, -42, 2], [36, 28, 2], [-45, 4, 2]] as const) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const paw = new Path2D('M0 -2C14 -2 25 14 23 24C21 34 9 29 0 29S-21 34 -23 24C-25 14 -14 -2 0 -2Z');
  for (const [x, y, rx, ry, turn] of [[-32, -10, 9, 12, -28], [-12, -28, 9.5, 13, -8], [12, -28, 9.5, 13, 8], [32, -10, 9, 12, 28]] as const) {
    const toe = new Path2D();
    toe.ellipse(x, y, rx, ry, (turn * Math.PI) / 180, 0, Math.PI * 2);
    paw.addPath(toe);
  }
  // a light lower edge makes the dark print look cut into the stone
  for (const [color, dx, dy] of [['#f0ece2', 1.5, 3], ['#6a645b', 0, 1]] as const) {
    g.save();
    g.translate(dx, dy);
    g.fillStyle = color;
    g.fill(paw);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  // an extruded cap has its own coordinates as uv
  t.repeat.setScalar(1 / (2 * PEBBLE_R));
  t.offset.setScalar(0.5);
  return t;
})();
const pebbleGeo = (() => {
  const k = PEBBLE_R / 56;
  const shape = new THREE.Shape();
  shape.moveTo(-56 * k, 6 * k);
  shape.bezierCurveTo(-55 * k, 34 * k, -30 * k, 52 * k, 2 * k, 51 * k);
  shape.bezierCurveTo(34 * k, 50 * k, 55 * k, 32 * k, 56 * k, 2 * k);
  shape.bezierCurveTo(57 * k, -28 * k, 36 * k, -49 * k, 3 * k, -50 * k);
  shape.bezierCurveTo(-30 * k, -51 * k, -57 * k, -24 * k, -56 * k, 6 * k);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: false });
})();
const pebbleMats = [new THREE.MeshBasicMaterial({ map: pawTex, toneMapped: false }), new THREE.MeshStandardMaterial({ color: '#77716a', roughness: 0.9 })];

function SpacePaws() {
  return (
    <>
      {T().spaces.map((p, k) => {
        if ((hoppel.TRAP_SPACES as readonly number[]).includes(k + 1)) return null;
        const n = T().normals[k]!;
        // toes point up for someone looking up the trail from outside
        const out = new THREE.Vector3(p.x, 0, p.z).normalize().negate();
        const m = surfaceBasis(p.clone().addScaledVector(n, 0.0004), n, out);
        return (
          <group key={k} matrixAutoUpdate={false} matrix={m}>
            <mesh geometry={pebbleGeo} material={pebbleMats} raycast={() => null} />
          </group>
        );
      })}
    </>
  );
}

/** Pivot each cracked disc down into its own recess. */
function Lid({ space, open }: { space: number; open: boolean }) {
  const { nodes } = useBoard();
  const map = useGrain();
  const hinge = useRef<THREE.Group>(null);
  const amount = useRef(open ? 1 : 0);
  const face = useRef<THREE.MeshBasicMaterial>(null);
  const pos = TABLES.stump.spaces[space - 1]!;
  useFrame((_, dt) => {
    amount.current += (Number(open) - amount.current) * Math.min(1, dt * 10);
    if (hinge.current) hinge.current.rotation.x = amount.current * 1.54;
    if (face.current) face.current.color.setScalar(1 - amount.current * 0.975);
  });
  return (
    <group position={[pos.x, pos.y - 0.00055, pos.z - HINGE]} ref={hinge}>
      <mesh geometry={nodes.hp_lid!.geometry} position={[0, 0, HINGE]}>
        <meshBasicMaterial ref={face} map={map} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh geometry={nodes.hp_bark!.geometry} material={barkMat} position={[0, 0, HINGE]} />
    </group>
  );
}


interface AcornTurn {
  from: number;
  to: number;
  start: number;
  dur: number;
}
/** a short wind-up, a swing past the notch and a soft settle */
function turnEase(t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < 0.14) return -0.05 * Math.sin((Math.PI * t) / 0.14);
  const u = (t - 0.14) / 0.86;
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
}

function StreamClover() {
  const geometry = useMemo(cloverGeometry, []);
  // takes no shadows: its own leaves would darken it too much
  return <mesh geometry={geometry} material={cloverMat} castShadow />;
}

function Acorn({ gorge, turn, now, canTurn, onTurn }: { gorge: Gorge | null; turn: React.RefObject<AcornTurn>; now: () => number; canTurn: boolean; onTurn: () => void }) {
  const { nodes } = useBoard();
  const isStream = hpMap() === 'bach';
  const g = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const home = T().acorn;
  useFrame((state) => {
    const o = g.current;
    const a = turn.current;
    if (!o || !a) return;
    const t = (now() - a.start) / a.dur;
    const e = turnEase(t);
    o.rotation.y = a.from + (a.to - a.from) * e;
    const active = t > 0 && t < 1;
    // it sits in its hollow; while turning it rises just a little out of it
    const lift = active ? Math.sin(Math.PI * Math.min(1, t * 1.15)) : 0;
    o.position.set(home.x, home.y + Math.max(0, lift) * (isStream ? 0.012 : 0.005), home.z);
    const pulse = canTurn ? Math.pow(0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3.2), 2) : 0;
    // only a soft shine while it may be turned; no glow while or after it turns
    o.scale.setScalar(isStream ? 1 : 1 + pulse * 0.06);
    if (gorge) gorge.acorn.position.set(0, 0, 0);
    cloverMat.emissiveIntensity = 0.55 + pulse * 0.6;
    if (light.current) light.current.intensity = pulse * 0.06;
  });
  return (
    <>
      <group
        ref={g}
        position={home}
        onClick={(e) => {
          e.stopPropagation();
          if (canTurn) onTurn();
        }}
        onPointerOver={() => (document.body.style.cursor = canTurn ? 'pointer' : '')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        {gorge ? (
          <primitive object={gorge.acorn} dispose={null} />
        ) : isStream ? (
          <StreamClover />
        ) : (
          <mesh geometry={nodes.hp_acorn!.geometry} material={barkMat} castShadow />
        )}
      </group>
      <pointLight ref={light} position={[home.x, home.y + (isStream ? 0.2 : 0.12), home.z + 0.05]} distance={0.6} decay={2} color="#ffd37a" />
    </>
  );
}

// ---------- rabbits ----------
interface RabbitAnim {
  /** 'dig': down into the ground and up again somewhere else; 'held': slips into a hole and climbs back out;
   * 'rise': pulled up out of the ground on a rope; 'caught': a trap snaps shut round its feet */
  kind: 'hop' | 'fall' | 'dig' | 'held' | 'rise' | 'caught';
  from: Pose;
  to: Pose;
  start: number;
  dur: number;
  /** a hop follows these points along the trail (with their running lengths) */
  path?: THREE.Vector3[];
  cum?: number[];
  /** how many jumps along the path, and how high */
  arcs?: number;
  h?: number;
}

const markerGeo = new THREE.RingGeometry(0.018, 0.024, 32).rotateX(-Math.PI / 2);

const RIG = (layout as unknown as { rabbitRig: { head: V3; eyes: V3; earL: V3; earR: V3 } }).rabbitRig;
type V3 = [number, number, number];

function Rabbit({
  rest,
  skill,
  used,
  picked,
  fur,
  accent,
  anims,
  now,
  movable,
  danger,
  dest,
  onMove,
}: {
  /** where it sits by the current state; null: fallen */
  rest: Pose | null;
  /** its number, and whether its one-time skill is used up */
  skill: number;
  used: boolean;
  picked: boolean;
  fur: string;
  accent: string;
  anims: () => RabbitAnim[] | undefined;
  now: () => number;
  movable: boolean;
  danger: boolean;
  /** where it would land (for the hover marker) */
  dest: Pose | null;
  onMove: () => void;
}) {
  const burrow = useRef<THREE.Mesh>(null);
  const rope = useRef<THREE.Mesh>(null);
  const build = BUILD[skill]!;
  const g = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const earL = useRef<THREE.Group>(null);
  const earR = useRef<THREE.Group>(null);
  const marker = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const { nodes } = useBoard();
  const yaw = useRef(rest?.yaw ?? 0);
  const landed = useRef<(typeof bridges)[number]>(undefined);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame((state, dt) => {
    const o = g.current;
    const b = body.current;
    if (!o || !b) return;
    const t = now();
    const list = anims() ?? [];
    let pose: Pose | null = rest;
    let wantYaw = rest?.yaw ?? 0;
    let squash = 0;
    let visible = !!rest;
    let sink = 0;
    let shrink = 1;
    let dip = 0;
    let pitch = 0;
    let digging = false;
    let pulled = 0;
    // where the queued animations put it right now
    const cur = list.find((a) => t >= a.start && t < a.start + a.dur);
    const before = list.find((a) => t < a.start);
    const lastDone = [...list].reverse().find((a) => t >= a.start + a.dur);
    if (cur) {
      const u = (t - cur.start) / cur.dur;
      visible = true;
      if (cur.kind === 'dig') {
        digging = true;
        const out = u >= 0.5;
        const v = out ? (u - 0.5) * 2 : u * 2;
        const end = out ? cur.to : cur.from;
        pose = { pos: end.pos.clone(), yaw: 0 };
        wantYaw = end.yaw;
        if (!out) {
          // a little jump, then head first into the ground
          dip = v < 0.45 ? Math.sin(Math.PI * (v / 0.45)) * 0.022 : (-(v - 0.45) / 0.55) * 0.045;
          pitch = v < 0.45 ? 0 : ((v - 0.45) / 0.55) * 0.9;
          shrink = v < 0.65 ? 1 : 1 - (v - 0.65) / 0.35;
        } else {
          dip = v < 0.45 ? -0.045 * (1 - v / 0.45) : Math.sin(Math.PI * ((v - 0.45) / 0.55)) * 0.03;
          pitch = v < 0.45 ? -0.6 * (1 - v / 0.45) : 0;
          shrink = Math.min(1, v / 0.35);
        }
      } else if (cur.kind === 'held') {
        // slips in up to the belly, struggles, and pops back out
        pose = { ...cur.from };
        wantYaw = cur.from.yaw;
        const out = THREE.MathUtils.smoothstep(u, 0.68, 0.86);
        dip = -0.016 * THREE.MathUtils.smoothstep(u, 0, 0.18) * (1 - out) + Math.sin(Math.PI * THREE.MathUtils.clamp((u - 0.74) / 0.26, 0, 1)) * 0.014;
        sink = u > 0.18 && u < 0.74 ? u * 2 : 0;
        squash = u > 0.95 ? -0.1 : 0;
      } else if (cur.kind === 'caught') {
        // a startled jerk upwards, then it tugs to get free
        pose = { ...cur.from };
        wantYaw = cur.from.yaw;
        dip = u < 0.3 ? Math.sin(Math.PI * (u / 0.3)) * 0.012 : 0;
        squash = u < 0.3 ? Math.sin(Math.PI * (u / 0.3)) * 0.22 : Math.sin(u * 38) * 0.05;
        sink = u > 0.3 ? u * 1.6 : 0;
      } else if (cur.kind === 'rise') {
        pose = { ...cur.to };
        wantYaw = cur.to.yaw;
        digging = true;
        const e = THREE.MathUtils.smoothstep(u, 0.15, 0.7);
        dip = -0.06 * (1 - e) + Math.sin(Math.PI * THREE.MathUtils.clamp((u - 0.7) / 0.3, 0, 1)) * 0.016;
        shrink = 0.55 + 0.45 * e;
        pulled = u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28;
      } else if (cur.kind === 'hop' && cur.path && cur.cum) {
        // calm jumps along the trail: push off, a soft arc, land (one per space, a big one over a rabbit or an open hole)
        const cum = cur.cum;
        const total = cum[cum.length - 1]! || 1e-6;
        const arcs = cur.arcs ?? 1;
        const k = Math.min(arcs - 1, Math.floor(u * arcs));
        const w = u * arcs - k;
        // a short crouch, then the flight
        const fly = THREE.MathUtils.clamp((w - 0.12) / 0.8, 0, 1);
        const e = (k + fly * fly * (3 - 2 * fly)) / arcs;
        const at = e * total;
        let i = 1;
        while (i < cum.length - 1 && cum[i]! < at) i++;
        const a = cur.path[i - 1]!;
        const b2 = cur.path[i]!;
        const f = (at - cum[i - 1]!) / Math.max(1e-6, cum[i]! - cum[i - 1]!);
        const p = new THREE.Vector3().lerpVectors(a, b2, f);
        p.y += Math.sin(Math.PI * fly) * (cur.h ?? 0.024);
        pose = { pos: p, yaw: 0 };
        // a big leap: nose up going off, nose down coming in
        if ((cur.h ?? 0) > 0.04 && fly > 0 && fly < 1) pitch = -Math.cos(Math.PI * fly) * 0.32;
        if (b2.distanceToSquared(a) > 1e-8) wantYaw = yawTo(b2.x - a.x, b2.z - a.z);
        squash = w < 0.12 ? -(w / 0.12) * 0.14 : w > 0.92 ? -((w - 0.92) / 0.08) * 0.12 : Math.sin(Math.PI * fly) * 0.12;
      } else if (cur.kind === 'hop') {
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const p = new THREE.Vector3().lerpVectors(cur.from.pos, cur.to.pos, e);
        const d = cur.from.pos.distanceTo(cur.to.pos);
        p.y += Math.sin(Math.PI * u) * (0.028 + d * 0.35);
        pose = { pos: p, yaw: 0 };
        wantYaw = yawTo(cur.to.pos.x - cur.from.pos.x, cur.to.pos.z - cur.from.pos.z);
        // crouch before the jump, stretch in the air, squash on landing
        squash = u < 0.12 ? -(u / 0.12) * 0.18 : u > 0.85 ? -((u - 0.85) / 0.15) * 0.22 : Math.sin(Math.PI * u) * 0.14;
      } else {
        // the fall: a startled hop up, then down into the hole, spinning and getting small
        const up = u < 0.25 ? Math.sin((Math.PI / 2) * (u / 0.25)) * 0.03 : 0.03 - Math.pow((u - 0.25) / 0.75, 2) * (cur.from.bridge! >= 0 ? cur.from.pos.y - GORGE_TABLE + 0.03 : 0.09);
        pose = { pos: cur.from.pos.clone().add(new THREE.Vector3(0, up, 0)), yaw: 0 };
        wantYaw = cur.from.yaw + u * Math.PI * 3;
        shrink = u < 0.4 ? 1 : 1 - (u - 0.4) / 0.6;
        sink = u;
      }
    } else if (before) {
      // waiting for a queued move: where the last one ended, or where the next one starts
      pose = lastDone ? (lastDone.kind === 'fall' ? null : lastDone.to) : before.kind === 'rise' ? null : before.from;
      visible = !!pose;
      if (pose) wantYaw = pose.yaw;
    }
    o.visible = visible && !!pose;
    if (!pose) return;
    o.position.copy(pose.pos);
    const under = cur ? undefined : bridges[pose.bridge ?? -1];
    if (under) {
      if (!under.load && landed.current !== under) under.speed = -0.09;
      under.load = true;
      o.position.y += under.dip;
    }
    landed.current = under;
    // turn smoothly (the shorter way round)
    let d = wantYaw - yaw.current;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    yaw.current += cur?.kind === 'fall' ? d : d * Math.min(1, dt * 12);
    o.rotation.y = yaw.current;
    // idle breathing, a happy wiggle when it may move
    const el = state.clock.elapsedTime + seed;
    const idle = Math.sin(el * 2.2) * 0.012;
    const ready = movable && !cur ? Math.max(0, Math.sin(el * 6)) * (hover ? 0.1 : 0.05) : 0;
    b.scale.set((1 - squash * 0.5) * shrink, (1 + squash + idle + ready) * shrink, (1 - squash * 0.5) * shrink);
    b.position.y = movable && !cur && hover ? 0.008 : dip;
    b.rotation.x = pitch;
    if (burrow.current) burrow.current.visible = digging;
    if (rope.current) {
      rope.current.visible = pulled > 0;
      rope.current.position.y = 0.11 + (1 - pulled) * 0.12;
      rope.current.scale.set(pulled, 1, pulled);
    }
    b.rotation.z = sink ? Math.sin(sink * 20) * 0.3 : 0;
    // alive: the head looks about, the eyes blink, the ears twitch, flop back in a jump and perk up when it may go
    const h = head.current;
    const air = cur && cur.kind !== 'fall' ? Math.max(0, squash) / 0.14 : 0;
    const keen = movable && !cur ? 1 : 0;
    if (h) {
      const look = Math.sin(el * 0.55) * Math.sin(el * 0.21 + 1.3);
      h.rotation.y += ((cur ? 0 : look * 0.45) - h.rotation.y) * Math.min(1, dt * 4);
      h.rotation.x += ((keen ? -0.22 : cur ? 0.15 * air : Math.sin(el * 0.37) * 0.08) - h.rotation.x) * Math.min(1, dt * 5);
      h.rotation.z = Math.sin(el * 0.43 + 0.7) * 0.06 * (1 - air);
    }
    const blink = (el * 1000) % 3900 < 130 || (el * 1000) % 3900 > 3700 && (el * 1000) % 3900 < 3780;
    if (eyes.current) eyes.current.scale.y += ((blink || sink ? 0.12 : 1) - eyes.current.scale.y) * Math.min(1, dt * 30);
    const twitch = (k: number) => Math.pow(Math.max(0, Math.sin(el * 1.1 + k * 2.1)), 40);
    for (const [ear, k, sx] of [[earL.current, 0, -1], [earR.current, 1, 1]] as const) {
      if (!ear) continue;
      const back = -0.7 * air - (sink ? 0.9 : 0);
      const perk = keen ? 0.12 + Math.sin(el * 7 + k) * 0.08 : 0;
      ear.rotation.x += (back + perk - twitch(k + seed) * 0.5 - ear.rotation.x) * Math.min(1, dt * 14);
      ear.rotation.z += (sx * (keen ? -0.12 : 0.05 * Math.sin(el * 0.8 + k)) - ear.rotation.z) * Math.min(1, dt * 8);
    }
    const m = marker.current;
    if (m) {
      m.visible = movable && hover && !!dest && !picked;
      if (dest) m.position.copy(dest.pos).sub(o.position).applyAxisAngle(UP, -o.rotation.y);
      m.scale.setScalar(1 + Math.sin(el * 6) * 0.08);
    }
  });
  const markerMat = useMemo(() => new THREE.MeshBasicMaterial({ color: danger ? '#ff4d3d' : '#7dff9a', transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false, depthTest: false }), [danger]);
  useEffect(() => () => markerMat.dispose(), [markerMat]);
  return (
    <group ref={g} visible={false}>
      {/* the hole it dives into and climbs out of */}
      <mesh ref={burrow} position={[0, 0.0016, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false} raycast={() => null}>
        <circleGeometry args={[0.026, 24]} />
        <meshBasicMaterial color="#3a2314" />
      </mesh>
      <mesh ref={rope} geometry={ropeGeo} material={ropeMat} visible={false} raycast={() => null} />
      <group
        ref={body}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          if (movable) document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = '';
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (movable) onMove();
        }}
      >
        <group scale={build.all}>
        <mesh geometry={nodes.hp_rb_body!.geometry} material={coat(fur)} scale={build.body} castShadow receiveShadow />
        <BodyGear skill={skill} used={used} fur={fur} />
        <group ref={head} position={[RIG.head[0], RIG.head[1] + build.lift, RIG.head[2]]} scale={build.head}>
          <HeadGear skill={skill} used={used} eyes={RIG.eyes} />
          <mesh geometry={nodes.hp_rb_head!.geometry} material={coat(fur)} castShadow />
          <mesh geometry={nodes.hp_rb_face!.geometry} material={barkMat} />
          <group ref={eyes} position={RIG.eyes}>
            <mesh geometry={nodes.hp_rb_eyes!.geometry} material={barkMat} />
          </group>
          <group position={[RIG.earL[0], RIG.earL[1] + EARS[skill]![0][0], RIG.earL[2]]} rotation={[EARS[skill]![0][1], 0, EARS[skill]![0][2]]}>
          <group ref={earL}>
            <mesh geometry={nodes.hp_rb_ear_l!.geometry} material={coat(fur)} castShadow />
            <mesh geometry={nodes.hp_rb_pink_l!.geometry} material={barkMat} />
          </group>
          </group>
          <group position={[RIG.earR[0], RIG.earR[1] + EARS[skill]![1][0], RIG.earR[2]]} rotation={[EARS[skill]![1][1], 0, EARS[skill]![1][2]]}>
          <group ref={earR}>
            <mesh geometry={nodes.hp_rb_ear_r!.geometry} material={coat(fur)} castShadow />
            <mesh geometry={nodes.hp_rb_pink_r!.geometry} material={barkMat} />
          </group>
          </group>
        </group>
        <mesh geometry={nodes.hp_rb_bib!.geometry} material={barkMat} scale={build.bib} />
        <mesh geometry={nodes.hp_rb_scarf!.geometry} material={coat(accent)} scale={build.scarf} />
        </group>
        {/* a bigger, invisible target */}
        <mesh position={[0, 0.025, 0]} visible={false}>
          <cylinderGeometry args={[0.022, 0.022, 0.06, 8]} />
        </mesh>
      </group>
      <mesh ref={marker} geometry={markerGeo} material={markerMat} visible={false} renderOrder={10} raycast={() => null} />
      {movable && <MovableGlow accent={accent} />}
    </group>
  );
}

const ropeGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.24, 8);
const ropeMat = new THREE.MeshStandardMaterial({ color: '#d9b57a', emissive: '#d9b57a', emissiveIntensity: 0.25, roughness: 0.9 });

// ---------- choosing a space ----------
const spotGeo = new THREE.RingGeometry(0.0185, 0.0255, 40).rotateX(-Math.PI / 2);
const spotDisc = new THREE.CircleGeometry(0.0185, 32).rotateX(-Math.PI / 2);
const spotMat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, toneMapped: false, depthWrite: false, depthTest: false });
const SPOT = { ok: [spotMat('#7dff9a', 0.95), spotMat('#7dff9a', 0.28)], bad: [spotMat('#ff4d3d', 0.95), spotMat('#ff4d3d', 0.3)] } as const;
/** a space one can choose: a ring on the board with its number, both to click */
function SpotMark({ pose, spot, aimed, onClick }: { pose: Pose; spot: HpSpot; aimed: boolean; onClick?: () => void }) {
  const g = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const [ring, disc] = spot.danger ? SPOT.bad : SPOT.ok;
  useFrame(({ clock }, dt) => {
    const o = g.current;
    if (!o) return;
    const want = (hover || aimed ? 1.22 : 1) + Math.sin(clock.elapsedTime * 5) * 0.05;
    o.scale.setScalar(o.scale.x + (want - o.scale.x) * Math.min(1, dt * 14));
  });
  useEffect(() => () => void (document.body.style.cursor = ''), []);
  const over = (on: boolean) => {
    setHover(on);
    document.body.style.cursor = on && onClick ? 'pointer' : '';
  };
  return (
    <group position={[pose.pos.x, pose.pos.y + 0.002, pose.pos.z]}>
      <group ref={g} scale={0.6}>
        <mesh geometry={spotGeo} material={ring} renderOrder={11} raycast={() => null} />
        <mesh
          geometry={spotDisc}
          material={disc}
          renderOrder={10}
          onPointerOver={(e) => (e.stopPropagation(), over(true))}
          onPointerOut={() => over(false)}
          onClick={(e) => (e.stopPropagation(), onClick?.())}
        />
      </group>
      {onClick && (
        <Html position={[0, 0.03, 0]} center zIndexRange={[25, 21]} portal={overlayHost}>
          <button type="button" className="hp-spot" data-danger={spot.danger || undefined} data-aim={hover || aimed || undefined} onClick={onClick} onPointerEnter={() => over(true)} onPointerLeave={() => over(false)}>
            {spot.label}
          </button>
        </Html>
      )}
    </group>
  );
}

// ---------- planks ----------
const plankGeo = new THREE.BoxGeometry(0.063, PLANK_H, 0.0185);
const plankLine = new THREE.BoxGeometry(0.061, 0.0003, 0.0007);
const nailGeo = new THREE.CylinderGeometry(0.0013, 0.0013, 0.0012, 10);
const crackGeo = new THREE.BoxGeometry(0.0012, 0.0004, 0.0175);
const lit = (color: string) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.18, roughness: 0.75 });
const plankMat = { fresh: lit('#d9a566'), worn: lit('#a97a49'), line: lit('#9a6a37'), nail: lit('#c9ced2'), crack: lit('#3a2212') };
/** two boards over a loose space; it drops into place, wears out, and falls away when it breaks */
function PlankOn({ space, left, gone }: { space: number; left: number; gone: boolean }) {
  const g = useRef<THREE.Group>(null);
  const at = useRef(0);
  const pose = T().spaces[space - 1]!;
  const next = T().spaces[space] ?? T().acorn;
  const yaw = yawTo(next.x - pose.x, next.z - pose.z);
  useFrame((_, dt) => {
    at.current += Math.min(0.05, dt) / (gone ? -0.45 : 0.4);
    const u = THREE.MathUtils.clamp(at.current, 0, 1);
    at.current = u;
    const o = g.current;
    if (!o) return;
    const e = u * u * (3 - 2 * u);
    o.visible = u > 0.02;
    // on a hanging bridge it gives with the bridge
    const dip = hpMap() === 'schlucht' ? (bridges[TRAPS.indexOf(space)]?.dip ?? 0) : 0;
    o.position.y = pose.y + dip + 0.0012 + (gone ? -(1 - e) * 0.04 : (1 - e) * 0.13);
    o.rotation.z = gone ? (1 - e) * 1.1 : (1 - e) * 0.5;
    o.scale.setScalar(gone ? 0.4 + 0.6 * e : 1);
  });
  const worn = left <= 0;
  return (
    <group rotation={[0, yaw, 0]} position={[pose.x, 0, pose.z]}>
      <group ref={g} visible={false}>
        {[-1, 1].map((s) => (
          <group key={s} position={[0, 0, s * 0.0098]} rotation={[0, worn ? s * 0.05 : 0, 0]}>
            <mesh geometry={plankGeo} material={worn ? plankMat.worn : plankMat.fresh} castShadow receiveShadow />
            <mesh geometry={plankLine} material={plankMat.line} position={[0, PLANK_H / 2, 0.003]} />
            <mesh geometry={plankLine} material={plankMat.line} position={[0, PLANK_H / 2, -0.004]} />
            {[-1, 1].map((k) => (
              <mesh key={k} geometry={nailGeo} material={plankMat.nail} position={[k * 0.0275, PLANK_H / 2, 0]} />
            ))}
            {worn && <mesh geometry={crackGeo} material={plankMat.crack} position={[0.007 * s, PLANK_H / 2, 0]} rotation={[0, 0.5 * s, 0]} />}
          </group>
        ))}
      </group>
    </group>
  );
}

/** a soft ring under a rabbit that may move */
// ---------- the trapper's traps ----------
const SNAP_CLOSE = 130;

/** a snap trap lying on a space: its two jaws fold up when somebody steps in */
function TrapOn({ at, snap, now }: { at: Pose; snap?: number; now: () => number }) {
  const g = useRef<THREE.Group>(null);
  const jaws = useRef<(THREE.Group | null)[]>([]);
  const born = useRef<number>(null);
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    born.current ??= now();
    const u = snap === undefined ? THREE.MathUtils.clamp((now() - born.current) / 260, 0, 1) : 1;
    const shut = snap === undefined ? 0 : THREE.MathUtils.clamp((now() - snap) / SNAP_CLOSE, 0, 1);
    const away = snap === undefined ? 0 : THREE.MathUtils.smoothstep(now() - snap, hoppel.HP_ANIM.snap + 250, hoppel.HP_ANIM.snap + 550);
    o.scale.setScalar(Math.max(0.001, (0.6 + 0.4 * u) * (1 - away)));
    jaws.current.forEach((j, i) => j && (j.rotation.x = (i ? 1 : -1) * shut * shut * 0.62));
  });
  return (
    <group ref={g} position={[at.pos.x, at.pos.y + 0.0012, at.pos.z]} rotation={[0, at.yaw, 0]} scale={0.001}>
      <mesh geometry={TRAP.plate} material={TRAP.orange} position={[0, 0.0008, 0]} raycast={() => null} />
      <mesh geometry={TRAP.spring} material={TRAP.iron} position={[0, 0.0006, 0]} castShadow raycast={() => null} />
      {[0, 1].map((i) => (
        <group key={i} rotation={[0, 0, 0]} ref={(o) => void (jaws.current[i] = o)}>
          <group rotation={[0, i ? 0 : Math.PI, 0]}>
            <mesh geometry={TRAP.jaw} material={TRAP.iron} castShadow raycast={() => null} />
            <mesh geometry={TRAP.teeth} material={TRAP.steel} castShadow raycast={() => null} />
          </group>
        </group>
      ))}
    </group>
  );
}

const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.75, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const glowPlane = new THREE.PlaneGeometry(0.07, 0.07).rotateX(-Math.PI / 2);
function MovableGlow({ accent }: { accent: string }) {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ map: glowTex, color: accent, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [accent]);
  useEffect(() => () => m.dispose(), [m]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const s = 1 + Math.sin(state.clock.elapsedTime * 4) * 0.12;
    ref.current?.scale.setScalar(s);
    m.opacity = 0.65 + Math.sin(state.clock.elapsedTime * 4) * 0.25;
  });
  return <mesh ref={ref} geometry={glowPlane} material={m} position={[0, 0.002, 0]} raycast={() => null} />;
}

// ---------- cards ----------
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
function cardUv(g: THREE.BufferGeometry) {
  const pos = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / CARD_W + 0.5, pos.getY(i) / CARD_H + 0.5);
  return g;
}
const cardShape = roundedRect(CARD_W / 2, CARD_H / 2, 0.0055);
const cardGeo = cardUv(new THREE.ShapeGeometry(cardShape, 10));
const cardMats = new Map<string, THREE.MeshStandardMaterial>();
const cardMat = (c: hoppel.HpCard | 'back') => {
  let m = cardMats.get(c);
  if (!m) cardMats.set(c, (m = new THREE.MeshStandardMaterial({ map: cardTexture(c), roughness: 0.55 })));
  return m;
};
const pileSide = new THREE.MeshStandardMaterial({ color: '#f4ecdc', roughness: 0.85 });

function CardMesh({ card, front }: { card: hoppel.HpCard | null; front?: THREE.Material }) {
  return (
    <>
      <mesh geometry={cardGeo} material={front ?? cardMat(card ?? 'back')} position={[0, 0, 0.0002]} castShadow />
      <mesh geometry={cardGeo} material={cardMat('back')} rotation={[0, Math.PI, 0]} position={[0, 0, -0.0002]} castShadow />
    </>
  );
}

const FACE_DOWN = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0.1, 0, 'YXZ'));
const FACE_UP = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, -0.12, 0, 'YXZ'));
const deckH = (n: number) => Math.max(0.001, n * 0.00045);

function Deck({ count, canDraw, onDraw }: { count: number; canDraw: boolean; onDraw: () => void }) {
  const h = deckH(count);
  const geo = useMemo(() => cardUv(new THREE.ExtrudeGeometry(cardShape, { depth: h, bevelEnabled: false, curveSegments: 10 })), [h]);
  useEffect(() => () => geo.dispose(), [geo]);
  const top = useMemo(() => new THREE.MeshStandardMaterial({ map: cardTexture('back'), emissiveMap: cardTexture('back'), emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.55 }), []);
  const lift = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    const pulse = canDraw ? Math.pow(0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3.2), 2) : 0;
    top.emissiveIntensity += ((canDraw ? 0.08 + pulse * 0.28 : 0) - top.emissiveIntensity) * Math.min(1, dt * 6);
    const o = lift.current;
    if (o) o.position.y += ((canDraw ? 0.006 + pulse * 0.004 : 0) - o.position.y) * Math.min(1, dt * 8);
  });
  if (count === 0) return null;
  const hit = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (canDraw) onDraw();
  };
  return (
    <group position={T().deck} rotation={[0, 0.1, 0]} scale={PILE_S}>
      <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} material={[cardMat('back'), pileSide]} castShadow receiveShadow />
      <group ref={lift}>
        <mesh geometry={cardGeo} position={[0, h + 0.0004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={top} castShadow />
      </group>
      <mesh
        position={[0, h / 2 + 0.004, 0]}
        visible={false}
        onPointerOver={() => (document.body.style.cursor = canDraw ? 'pointer' : '')}
        onPointerOut={() => (document.body.style.cursor = '')}
        onClick={hit}
      >
        <boxGeometry args={[CARD_W, h + 0.02, CARD_H]} />
      </mesh>
    </group>
  );
}

const TOTAL_CARDS = Object.values(hoppel.DECK_MIX).reduce((a, b) => a + b, 0);
const KINDS: hoppel.HpCard[] = ['hop1', 'turn', 'push', 'hop2', 'carrot', 'hop1', 'plank', 'hop3', 'turn', 'pair', 'rope', 'rewind'];
const jit = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};

/** the used cards: a real, slightly messy face-up pile, the last drawn card on top */
function DiscardPile({ count, top }: { count: number; top: hoppel.HpCard | null }) {
  const n = Math.min(count, TOTAL_CARDS);
  return (
    <group position={T().discard} scale={PILE_S}>
      {Array.from({ length: n }, (_, i) => {
        const last = i === n - 1;
        const card = last && top ? top : KINDS[i % KINDS.length]!;
        return (
          <group key={i} position={[jit(i, 1) * 0.004, 0.0003 + i * 0.00045, jit(i, 2) * 0.004]} rotation={[-Math.PI / 2, 0, -0.12 + jit(i, 3) * 0.32]}>
            <mesh geometry={cardGeo} material={cardMat(card)} castShadow={last} receiveShadow />
          </group>
        );
      })}
    </group>
  );
}

const SHUF_DUR = 420;
const SHUF_GAP = 55;
/** a used card going back onto the deck when the deck ran out */
function ShuffleCard({ start, i, now }: { start: number; i: number; now: () => number }) {
  const g = useRef<THREE.Group>(null);
  const from = useMemo(() => T().discard.clone().add(new THREE.Vector3(0, 0.01, 0)), []);
  const to = useMemo(() => T().deck.clone().add(new THREE.Vector3(0, 0.002 + i * 0.0006, 0)), [i]);
  const spin = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0.1 + jit(i, 4) * 0.5, 0, 'YXZ')), [i]);
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    const u = (now() - start) / SHUF_DUR;
    o.visible = u >= 0 && u < 1;
    if (!o.visible) return;
    const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    o.position.lerpVectors(from, to, e);
    o.position.y += Math.sin(Math.PI * u) * 0.09;
    o.quaternion.slerpQuaternions(FACE_UP, spin, e);
  });
  return (
    <group ref={g} visible={false} scale={PILE_S}>
      <CardMesh card={KINDS[i % KINDS.length]!} />
    </group>
  );
}

interface CardFlight {
  card: hoppel.HpCard;
  start: number;
  from: { pos: THREE.Vector3; quat: THREE.Quaternion };
  show: { pos: THREE.Vector3; quat: THREE.Quaternion };
}
const FLY_UP = 480;
const HOLD = 850;
const FLY_DOWN = 420;

/** a drawn card: up off the deck, flipping to face the players, a moment to read it, onto the discard pile */
function FlyingCard({ f, now }: { f: CardFlight; now: () => number }) {
  const g = useRef<THREE.Group>(null);
  const face = useMemo(() => new THREE.MeshStandardMaterial({ map: cardTexture(f.card), emissiveMap: cardTexture(f.card), emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.55 }), [f.card]);
  useEffect(() => () => face.dispose(), [face]);
  useFrame(() => {
    const o = g.current;
    if (!o) return;
    const t = now() - f.start;
    o.visible = t >= 0 && t < FLY_UP + HOLD + FLY_DOWN;
    if (!o.visible) return;
    // 1 while held up, fading back to the room's light on the way to the pile
    const lit = t < FLY_UP ? t / FLY_UP : t < FLY_UP + HOLD ? 1 : 1 - (t - FLY_UP - HOLD) / FLY_DOWN;
    face.emissiveIntensity = 0.85 * lit;
    face.color.setScalar(1 - 0.85 * lit);
    if (t < FLY_UP) {
      const u = t / FLY_UP;
      const e = 1 - Math.pow(1 - u, 3);
      o.position.lerpVectors(f.from.pos, f.show.pos, e);
      o.position.y += Math.sin(Math.PI * u) * 0.05;
      o.quaternion.slerpQuaternions(f.from.quat, f.show.quat, THREE.MathUtils.smoothstep(u, 0.1, 1));
      o.scale.setScalar(THREE.MathUtils.lerp(PILE_S, 2.2, e));
    } else if (t < FLY_UP + HOLD) {
      const u = (t - FLY_UP) / HOLD;
      o.position.copy(f.show.pos);
      o.position.y += Math.sin(u * Math.PI) * 0.006;
      o.quaternion.copy(f.show.quat);
      o.scale.setScalar(2.2 + Math.sin(u * Math.PI) * 0.06);
    } else {
      const u = (t - FLY_UP - HOLD) / FLY_DOWN;
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const to = T().discard.clone().add(new THREE.Vector3(0, 0.004, 0));
      o.position.lerpVectors(f.show.pos, to, e);
      o.position.y += Math.sin(Math.PI * u) * 0.04;
      o.quaternion.slerpQuaternions(f.show.quat, FACE_UP, e);
      o.scale.setScalar(THREE.MathUtils.lerp(2.2, PILE_S, e));
    }
  });
  return (
    <group ref={g} visible={false}>
      <CardMesh card={f.card} front={face} />
    </group>
  );
}

// ---------- name plates ----------
const overlayHost: { current: HTMLDivElement } = { current: null as unknown as HTMLDivElement };

function Plate({ p, k, n, current }: { p: hoppel.Player; k: number; n: number; current: boolean }) {
  const [x, z] = seatXZ(k, n, 0.62);
  const left = p.rabbits.filter((r) => r !== hoppel.FELL).length;
  const best = Math.max(0, ...p.rabbits);
  return (
    <Html position={[x, 0.86, z]} center zIndexRange={[20, 0]} portal={overlayHost} calculatePosition={plateOnScreen}>
      <div className="hp-plate" data-current={current || undefined} data-out={p.out || undefined} style={{ ['--pc' as string]: p.color }}>
        <span className="hp-plate__log" />
        <span className="hp-plate__body">
          <b className="hp-plate__name">{p.name}</b>
          <span className="hp-plate__count">
            {p.out ? 'raus' : Array.from({ length: left }, (_, k) => <RabbitIcon key={k} size={11} />)}
            {!p.out && best >= hoppel.TOP && ' · oben!'}
          </span>
        </span>
      </div>
    </Html>
  );
}

// ---------- scene ----------
export function HpScene(props: HpSceneProps) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  if (host) overlayHost.current = host;
  return (
    <div className="hp-scene-wrap">
      <div ref={setHost} className="hp-overlay" />
      {host && <SceneCanvas {...props} />}
    </div>
  );
}

/** the stump in the play room, slowly circling: the backdrop of the Hoppelstumpf lobby */
export function HpBoardPreview({ seats, map = 'stump', onReady, active = true }: { seats?: string[]; map?: HpMap; onReady?: () => void; active?: boolean }) {
  const colors = seats?.length ? seats : ['#4f86c6', '#e0574a', '#e8b43a', '#5fae6b'];
  // switching tables: fade out, swap, fade back in
  const [shown, setShown] = useState(map);
  const [visible, setVisible] = useState(true);
  const [early, setEarly] = useState(false);
  const [laid, setLaid] = useState(false);
  const [up, setUp] = useState(false);
  const onLaid = useCallback(() => setLaid(true), []);
  const onUp = useCallback(() => setUp(true), []);
  const waits = map === 'schlucht' && !laid;
  const hidden = shown === 'schlucht' && !up;
  useEffect(() => {
    const swap = map !== shown;
    if (swap) setVisible(false);
    if (swap ? waits : hidden) return;
    const t = setTimeout(() => (swap ? (setShown(map), setUp(false)) : setVisible(true)), swap ? 350 : 150);
    return () => clearTimeout(t);
  }, [map, shown, waits, hidden]);
  // the gorge is got ready once the first table has been up for a while
  useEffect(() => {
    if (map === 'schlucht') return setEarly(true);
    if (!active) return;
    const t = setTimeout(() => setEarly(true), 2500);
    return () => clearTimeout(t);
  }, [map, active]);
  setHpMap(shown);
  return (
    <div data-away={!visible || undefined} className={`size-full [transition:opacity_350ms_var(--ease-out)] ${visible ? 'opacity-100' : 'opacity-0'}`}>
    <Canvas frameloop="never" shadows dpr={[1, 1.5]} camera={{ fov: 46, near: 0.03, far: 30, position: [0, 1.25, 1.05] }} gl={{ antialias: true }} style={{ width: '100%', height: '100%' }}>
      <color attach="background" args={['#2a2018']} />
      <OrbitControls target={[0, 0.62, 0]} enableZoom={false} enablePan={false} enableRotate={false} autoRotate autoRotateSpeed={0.35} />
      <Lights />
      <Suspense fallback={null}>
        <Table key={shown} preview />
        <GorgePreview seats={colors} shown={shown === 'schlucht'} up={up} early={early} onLaid={onLaid} onUp={onUp} />
        <PlayRoom seats={colors} />
        <PreviewWarmup active={active} onReady={onReady} />
      </Suspense>
    </Canvas>
    </div>
  );
}

function seatColors({ game, myId }: HpSceneProps): string[] {
  const n = game.players.length;
  const me = Math.max(0, game.players.findIndex((p) => p.id === myId));
  return Array.from({ length: n }, (_, k) => game.players[(me + k) % n]!.color);
}

function SceneCanvas(props: HpSceneProps) {
  return (
    <Canvas
      shadows
      dpr={SCENE_DPR}
      camera={{ fov: 48, near: 0.03, far: 30, position: [0, 1.18, 0.92] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
      onPointerMissed={() => (document.body.style.cursor = '')}
    >
      <color attach="background" args={['#d9ecf2']} />
      <Exposure value={0.78} />
      <AdaptiveQuality />
      <CameraRig />
      {/* a steep view from above, kept off the straight-down line (the pendant lamp hangs there) */}
      <TopDownRig polar={0.55} height={1.3} />
      {LOW_POWER && <ShadowThrottle />}
      <OrbitControls makeDefault target={[0, 0.6, 0]} enablePan={false} minDistance={0.55} maxDistance={1.9} maxPolarAngle={1.32} minPolarAngle={0.25} enableDamping dampingFactor={0.08} rotateSpeed={0.6} zoomSpeed={0.7} />
      <Lights />
      <Suspense fallback={null}>
        <Table />
        <PlayRoom seats={seatColors(props)} />
        <Content {...props} />
        <SceneReady onReady={props.onReady} />
      </Suspense>
    </Canvas>
  );
}

const STEP = Math.PI / 4;

function Content({ game, events, eventsSeq, myId, picks, onPick, picked, spots, onSpot, aim, canDraw, onDraw, canTurn, onTurn }: HpSceneProps) {
  const { camera, clock } = useThree();
  const nowMs = () => clock.elapsedTime * 1000;
  const n = game.players.length;
  const meIdx = Math.max(0, game.players.findIndex((p) => p.id === myId));
  const rel = (i: number) => (i - meIdx + n) % n;
  const [open, setOpen] = useState<number[]>(() => hoppel.openHoles(game.notch));
  const [planks, setPlanks] = useState<(hoppel.Plank & { gone?: boolean })[]>(game.planks);
  planked.clear();
  for (const p of planks) if (!p.gone) planked.add(p.space);
  /** the used-up skills, once the table has shown it */
  const [used, setUsed] = useState(() => game.players.map((p) => p.used));
  /** my own traps, and whoever's has just snapped shut */
  const [traps, setTraps] = useState<number[]>(() => game.traps.map((x) => x.space));
  const [snaps, setSnaps] = useState<{ space: number; start: number }[]>([]);
  const gorge = useGorge(Array.from({ length: n }, (_, k) => game.players[(meIdx + k) % n]!.color));
  const [flights, setFlights] = useState<CardFlight[]>([]);
  /** the discard pile shows its top once the drawn card has landed */
  const [discardShown, setDiscardShown] = useState<hoppel.HpCard | null>(game.discardTop);
  const [discardN, setDiscardN] = useState(game.discardTop ? TOTAL_CARDS - game.deckCount : 0);
  /** the deck while the used cards are shuffled back in */
  const [deckOverride, setDeckOverride] = useState<number | null>(null);
  const [shuffles, setShuffles] = useState<{ start: number; i: number }[]>([]);
  const anims = useRef(new Map<string, RabbitAnim[]>());
  const turn = useRef<AcornTurn>({ from: -game.notch * STEP, to: -game.notch * STEP, start: 0, dur: 1 });
  const notch = useRef(game.notch);
  const queueEnd = useRef(0);
  const latest = useRef(game);
  latest.current = game;

  const later = (at: number, fn: () => void) => setTimeout(fn, Math.max(0, at - nowMs()));
  const keyOf = (player: string, r: number) => `${player}:${r}`;
  const poseOf = (player: string, r: number, pos: number) => {
    const g = latest.current;
    const i = g.players.findIndex((p) => p.id === player);
    return restPose(pos, rel(Math.max(0, i)), g.players.length, r);
  };
  const spotPose = (s: HpSpot) => (s.player === undefined ? restPose(s.space, 0, n, 0) : poseOf(s.player, s.rabbit ?? 0, s.space));
  const pushAnim = (key: string, a: RabbitAnim) => {
    const list = (anims.current.get(key) ?? []).filter((x) => x.start + x.dur > nowMs() - 50);
    list.push(a);
    anims.current.set(key, list);
  };
  /** a rabbit drops through the hole at `space` */
  const fall = (player: string, r: number, space: number, at: number) => {
    const from = poseOf(player, r, space);
    pushAnim(keyOf(player, r), { kind: 'fall', from, to: from, start: at, dur: hoppel.HP_ANIM.fall });
    play('whoosh', { delay: Math.max(0, (at - nowMs()) / 1000) + 0.15 });
    play('capture', { delay: Math.max(0, (at - nowMs()) / 1000) + 0.05 });
  };

  /** what an open hole does to a rabbit; returns how long it takes */
  const dropAt = (d: hoppel.Drop | undefined, at: number): number => {
    if (!d) return 0;
    const A = hoppel.HP_ANIM;
    if (d.how === 'fell') {
      fall(d.player, d.rabbit, d.space, at);
      return A.fall;
    }
    const from = poseOf(d.player, d.rabbit, d.space);
    const held = d.how === 'held';
    const dur = held ? A.save : A.dig;
    pushAnim(keyOf(d.player, d.rabbit), { kind: held ? 'held' : 'dig', from, to: held ? from : poseOf(d.player, d.rabbit, d.to), start: at, dur });
    play('hop', { delay: Math.max(0, (at - nowMs()) / 1000) + 0.05 });
    play('hopLand', { delay: Math.max(0, (at + dur * 0.95 - nowMs()) / 1000) });
    return dur;
  };
  /** a trap shuts round a rabbit's feet, then it leaps back */
  const snapAt = (s: hoppel.Snap | undefined, player: string, r: number, at: number): number => {
    if (!s) return 0;
    const A = hoppel.HP_ANIM;
    const [from, to] = [poseOf(player, r, s.space), poseOf(player, r, s.to)];
    const key = keyOf(player, r);
    later(at, () => {
      if (s.owner === myId) setTraps((l) => l.filter((x) => x !== s.space));
      setSnaps((l) => [...l, { space: s.space, start: at }]);
    });
    later(at + A.snap + 600, () => setSnaps((l) => l.filter((x) => x.start !== at)));
    play('hpSnap', { delay: Math.max(0, (at + SNAP_CLOSE * 0.6 - nowMs()) / 1000) });
    pushAnim(key, { kind: 'caught', from, to: from, start: at, dur: A.snap });
    const go = at + A.snap;
    const home = s.to === 0;
    const dur = (home ? 2 : 1) * A.hop;
    const path = leapPath(from.pos, to.pos);
    const cum = [0];
    for (let j = 1; j < path.length; j++) cum.push(cum[j - 1]! + path[j]!.distanceTo(path[j - 1]!));
    pushAnim(key, home ? { kind: 'dig', from, to, start: go, dur } : { kind: 'hop', from, to, start: go, dur, path, cum, arcs: 1, h: (gorge ? 0.08 : 0.06) + cum[cum.length - 1]! * 0.18 });
    play('whoosh', { delay: Math.max(0, (go - nowMs()) / 1000), volume: 0.5 });
    play('hopLand', { delay: Math.max(0, (go + dur * 0.9 - nowMs()) / 1000) });
    return A.snap + dur + dropAt(s.drop, go + dur);
  };
  /** a rabbit moved one space by somebody else */
  const shoveAt = (e: hoppel.Shove, at: number): number => {
    const [from, to] = [poseOf(e.player, e.rabbit, e.from), poseOf(e.player, e.rabbit, e.to)];
    const dig = e.to === 0;
    const path = leapPath(from.pos, to.pos);
    const cum = [0];
    for (let j = 1; j < path.length; j++) cum.push(cum[j - 1]! + path[j]!.distanceTo(path[j - 1]!));
    const dur = (dig ? 2 : 1) * hoppel.HP_ANIM.hop;
    // over whoever sits in between
    const h = Math.abs(e.to - e.from) > 1 ? (gorge ? 0.08 : 0.06) + cum[cum.length - 1]! * 0.18 : 0.03;
    pushAnim(keyOf(e.player, e.rabbit), dig ? { kind: 'dig', from, to, start: at, dur } : { kind: 'hop', from, to, start: at, dur, path, cum, arcs: 1, h });
    play('whoosh', { delay: Math.max(0, (at - nowMs()) / 1000), volume: 0.5 });
    play('hopLand', { delay: Math.max(0, (at + dur * 0.9 - nowMs()) / 1000) });
    return dur + dropAt(e.drop, at + dur) + snapAt(e.snap, e.player, e.rabbit, at + dur);
  };

  useEffect(() => {
    if (!events.length) return;
    let t = Math.max(nowMs(), queueEnd.current);
    const A = hoppel.HP_ANIM;
    const add: CardFlight[] = [];
    for (const e of events) {
      if (e.type === 'started') {
        anims.current.clear();
        t = nowMs();
        setFlights([]);
        setDiscardShown(null);
        setDiscardN(0);
        setDeckOverride(null);
        setShuffles([]);
        setOpen(hoppel.openHoles(game.notch));
        setPlanks(game.planks);
        setTraps([]);
        setSnaps([]);
        const steps = (8 - (notch.current % 8)) % 8;
        if (steps) {
          const from = turn.current.to;
          turn.current = { from, to: from - steps * STEP, start: t, dur: A.turn };
        }
        notch.current = 0;
      } else if (e.type === 'drew') {
        // the card is led to whoever drew it: mine to the middle, theirs up in front of their seat
        const seat = rel(Math.max(0, game.players.findIndex((p) => p.id === e.player)));
        const [sx, sz] = seatXZ(seat, n, 0.36);
        const show = seat === 0 ? SHOW_POS.clone() : new THREE.Vector3(sx, SHOW_POS.y - 0.06, sz);
        const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(camera.position, show, UP));
        add.push({
          card: e.card,
          start: t,
          from: { pos: T().deck.clone().add(new THREE.Vector3(0, deckH(game.deckCount + 1) * PILE_S + 0.002, 0)), quat: FACE_DOWN.clone() },
          show: { pos: show, quat },
        });
        play('card', { delay: Math.max(0, (t - nowMs()) / 1000) });
        const card = e.card;
        const pile = TOTAL_CARDS - game.deckCount;
        later(t, () => setDeckOverride(null));
        later(t + FLY_UP + HOLD + FLY_DOWN, () => {
          setDiscardShown(card);
          setDiscardN(pile);
        });
        // the next move waits until the card has been seen
        t += FLY_UP + HOLD * 0.7;
      } else if (e.type === 'reshuffled') {
        // the used cards fly back onto the deck one after another, then it is a full deck again
        const k = Math.min(14, e.count);
        const per = Math.ceil(e.count / Math.max(1, k));
        const start = t;
        later(start, () => {
          setDiscardShown(null);
          setDeckOverride(0);
        });
        const add2: { start: number; i: number }[] = [];
        for (let i = 0; i < k; i++) {
          const at = start + i * SHUF_GAP;
          add2.push({ start: at, i });
          later(at, () => setDiscardN((d) => Math.max(0, d - per)));
          later(at + SHUF_DUR, () => setDeckOverride(i === k - 1 ? null : Math.min(e.count, (i + 1) * per)));
          play('card', { delay: Math.max(0, (at - nowMs()) / 1000), volume: 0.5 });
        }
        setShuffles(add2);
        t += k * SHUF_GAP + SHUF_DUR + 150;
      } else if (e.type === 'turned') {
        const steps = e.back ? -1 : ((e.notch - notch.current) % 8 + 8) % 8 || 1;
        notch.current = e.notch;
        const from = turn.current.to;
        turn.current = { from, to: from - steps * STEP, start: t, dur: A.turn };
        play('whoosh', { delay: Math.max(0, (t - nowMs()) / 1000) + 0.15 });
        const holes = e.open;
        later(t + A.turn * 0.5, () => setOpen(holes));
        // a worn-out plank breaks, the others wear down
        const { planks: left } = game;
        later(t + A.turn * 0.45, () => setPlanks((ps) => ps.flatMap((p) => (e.broke.includes(p.space) ? [{ ...p, gone: true }] : [left.find((x) => x.space === p.space) ?? p]))));
        later(t + A.turn * 0.45 + 600, () => setPlanks((ps) => ps.filter((p) => !p.gone)));
        for (const f of e.fell) fall(f.player, f.rabbit, f.space, t + A.turn * 0.6);
        const saved = e.saved.map((d) => dropAt(d, t + A.turn * 0.6));
        t += A.turn + Math.max(e.fell.length ? A.fall * 0.7 : 0, ...saved.map((d) => d * 0.8));
      } else if (e.type === 'planked') {
        const space = e.space;
        later(t, () => setPlanks((ps) => [...ps.filter((p) => p.space !== space), { space, left: hoppel.PLANK_TURNS }]));
        play('hopLand', { delay: Math.max(0, (t - nowMs()) / 1000) + 0.36 });
        t += A.save;
      } else if (e.type === 'trapSet') {
        // he digs it in; only its owner is told where
        const here = game.players.find((p) => p.id === e.player)!.rabbits[e.rabbit]!;
        const at = poseOf(e.player, e.rabbit, here);
        pushAnim(keyOf(e.player, e.rabbit), { kind: 'dig', from: at, to: at, start: t, dur: A.dig });
        const { space } = e;
        if (space !== undefined) later(t + A.dig * 0.55, () => setTraps((l) => [...l, space]));
        play('hop', { delay: Math.max(0, (t - nowMs()) / 1000) + 0.05 });
        play('place', { delay: Math.max(0, (t + A.dig * 0.55 - nowMs()) / 1000) });
        play('hopLand', { delay: Math.max(0, (t + A.dig * 0.95 - nowMs()) / 1000) });
        t += A.dig;
      } else if (e.type === 'roped') {
        const at = poseOf(e.player, e.rabbit, 0);
        pushAnim(keyOf(e.player, e.rabbit), { kind: 'rise', from: at, to: at, start: t, dur: A.rope });
        play('whoosh', { delay: Math.max(0, (t - nowMs()) / 1000), volume: 0.5 });
        play('hopLand', { delay: Math.max(0, (t + A.rope * 0.95 - nowMs()) / 1000) });
        t += A.rope;
      } else if (e.type === 'pushed') {
        t += shoveAt(e, t);
      } else if (e.type === 'moved') {
        const key = keyOf(e.player, e.rabbit);
        let prev = poseOf(e.player, e.rabbit, e.from);
        let prevPos = e.from;
        let prevIdx = -1;
        // it only touches down on free, safe spaces: an open hole on the way is jumped over, like a rabbit in between
        const holes = latest.current.open;
        const sitting = game.players.flatMap((p) => p.rabbits.filter((_, r) => p.id !== e.player || r !== e.rabbit));
        // every jump takes the same time: one per space on the trail, the way in from the meadow in as many as it needs
        let at = t;
        e.path.forEach((space, i) => {
          const last = i === e.path.length - 1;
          if (!last && (holes.includes(space) || sitting.includes(space))) return;
          const steps = i - prevIdx;
          const to = poseOf(e.player, e.rabbit, space);
          const hopAlong = (way: THREE.Vector3[], dest: Pose, over: boolean, n: number) => {
            // over a rabbit or a hole: one crisp leap round the stump, not a long float along the trail
            const path = over ? leapPath(prev.pos, dest.pos, true) : way;
            const cum = [0];
            for (let j = 1; j < path.length; j++) cum.push(cum[j - 1]! + path[j]!.distanceTo(path[j - 1]!));
            const arcs = over ? 1 : Math.max(1, n);
            const far = cum[cum.length - 1]!;
            const dur = (over ? 1.2 + far : arcs) * A.hop;
            pushAnim(key, { kind: 'hop', from: prev, to: dest, start: at, dur, path, cum, arcs, h: over ? (gorge ? 0.08 : 0.06) + far * 0.18 : 0.024 });
            play(last || !over ? 'hopLand' : 'hop', { delay: Math.max(0, (at + dur * 0.9 - nowMs()) / 1000) });
            at += dur;
            prev = dest;
          };
          if (prevPos === 0) {
            // in from the meadow round the stump's foot; if the first spaces are taken it walks up to them and jumps over the rabbits there
            const first = T().spaces[0]!;
            const walk = trailPath(0, 1, prev.pos);
            const total = walk.reduce((d, q, j) => d + (j ? q.distanceTo(walk[j - 1]!) : 0), 0);
            const { climb } = T();
            // with somebody on the first space it stops a little before
            let stop = walk.length - 2 - climb.length;
            if (space > 1) while (stop > 1 && Math.hypot(walk[stop]!.x - first.x, walk[stop]!.z - first.z) < 0.08) stop--;
            const mid = walk[stop]!;
            const midPose = { pos: mid.clone(), yaw: yawTo(first.x - mid.x, first.z - mid.z) };
            const turnBy = Math.atan2(mid.z, mid.x) - Math.atan2(prev.pos.z, prev.pos.x);
            // from the far side of the stump the walk would take ages: take the burrow instead
            const swing = Math.atan2(Math.sin(turnBy), Math.cos(turnBy));
            // in the gorge there is no room to walk past those still waiting
            const inTheWay = !!gorge && game.players.some((p) => p.rabbits.some((x, r) => {
              if (x !== 0 || (p.id === e.player && r === e.rabbit)) return false;
              const q = poseOf(p.id, r, 0).pos;
              const a = Math.atan2(q.z, q.x) - Math.atan2(prev.pos.z, prev.pos.x);
              const b = Math.atan2(Math.sin(a), Math.cos(a));
              return b * swing > 0 && Math.abs(b) < Math.abs(swing) + 0.08;
            }));
            const far = Math.abs(swing) > 1.2 || inTheWay;
            if (!far && space === 1) hopAlong(walk, to, false, Math.max(2, Math.round(total / 0.12)));
            else {
              if (far) {
                pushAnim(key, { kind: 'dig', from: prev, to: midPose, start: at, dur: 2 * A.hop });
                play('hop', { delay: Math.max(0, (at - nowMs()) / 1000) });
                at += 2 * A.hop;
                prev = midPose;
              } else {
                const part = walk.slice(0, stop + 1);
                const pd = part.reduce((d, q, j) => d + (j ? q.distanceTo(part[j - 1]!) : 0), 0);
                hopAlong(part, midPose, false, Math.max(1, Math.round(pd / 0.12)));
              }
              if (space === 1) hopAlong([mid.clone(), ...climb, first.clone()], to, false, 1 + climb.length);
              // everybody in between sits on the trail: over all of them
              else hopAlong([], to, true, 1);
            }
          } else hopAlong(trailPath(prevPos, space, prev.pos), to, steps > 1 || space - prevPos > 1, steps);
          prevPos = space;
          prevIdx = i;
        });
        t = at;
        // the rascal's landing sends the other one off as it comes down
        if (e.shoved) t += shoveAt(e.shoved, t - A.hop * 0.45);
        t += dropAt(e.drop, t);
        t += snapAt(e.snap, e.player, e.rabbit, t);
      }
    }
    const spent = game.players.map((p) => p.used);
    later(t - 250, () => setUsed(spent));
    queueEnd.current = t;
    hpQueue.until = performance.now() + Math.max(0, t - nowMs());
    if (add.length) setFlights((f) => [...f.filter((x) => nowMs() < x.start + FLY_UP + HOLD + FLY_DOWN), ...add]);
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsSeq]);

  return (
    <>
      {gorge && <GorgeTable gorge={gorge} open={open} />}
      {planks.map((p) => (
        <PlankOn key={p.space} space={p.space} left={p.left} gone={!!p.gone} />
      ))}
      {traps.map((s) => (
        <TrapOn key={`trap-${s}`} at={restPose(s, 0, n, 0)} now={nowMs} />
      ))}
      {snaps.map((s) => (
        <TrapOn key={`snap-${s.start}`} at={restPose(s.space, 0, n, 0)} snap={s.start} now={nowMs} />
      ))}
      {!gorge && hoppel.TRAP_SPACES.map((s) => (hpMap() === 'bach' ? <Pad key={s} space={s} open={open.includes(s)} /> : <Lid key={s} space={s} open={open.includes(s)} />))}
      <Acorn gorge={gorge} turn={turn} now={nowMs} canTurn={canTurn} onTurn={onTurn} />
      {hpMap() === 'bach' && <SpacePaws />}
      {game.players.map((p, i) =>
        p.rabbits.map((pos, r) => {
          const k = rel(i);
          const key = keyOf(p.id, r);
          const choice = picks.get(key);
          return (
            <Rabbit
              key={key}
              rest={pos === hoppel.FELL ? null : restPose(pos, k, n, r)}
              skill={p.team[r]!}
              used={!!used[i]?.[r]}
              picked={picked === key}
              fur={HP_FUR[i % HP_FUR.length]!}
              accent={p.color}
              anims={() => anims.current.get(key)}
              now={nowMs}
              movable={choice !== undefined}
              danger={!!choice?.danger}
              dest={choice ? restPose(choice.space, k, n, r) : null}
              onMove={() => onPick(p.id, r)}
            />
          );
        }),
      )}
      {spots.map((s, i) => (
        <SpotMark key={`${s.player}:${s.rabbit}:${s.space}:${i}`} pose={spotPose(s)} spot={s} aimed={aim?.space === s.space} onClick={() => onSpot(i)} />
      ))}
      {aim && !spots.some((s) => s.space === aim.space) && <SpotMark key="aim" pose={spotPose(aim)} spot={aim} aimed />}
      <Deck count={deckOverride ?? game.deckCount} canDraw={canDraw && deckOverride === null} onDraw={onDraw} />
      <DiscardPile count={discardN} top={discardShown} />
      {shuffles.map((f) => (
        <ShuffleCard key={`${f.start}-${f.i}`} start={f.start} i={f.i} now={nowMs} />
      ))}
      {flights.map((f, i) => (
        <FlyingCard key={`${f.start}-${i}`} f={f} now={nowMs} />
      ))}
      {game.players.map((p, i) => (i === meIdx && p.id === myId ? null : <Plate key={p.id} p={p} k={rel(i)} n={n} current={game.phase !== 'gameOver' && game.phase !== 'team' && i === game.current} />))}
    </>
  );
}

// the table and room are Draco-compressed (much smaller downloads); the decoder ships with the site
useGLTF.setDecoderPath(import.meta.env.BASE_URL + 'draco/');
useGLTF.preload(modelUrl);
useGLTF.preload(roomUrl);

const texs = new Map<string, THREE.CanvasTexture>();
function cardTexture(card: hoppel.HpCard | 'back'): THREE.CanvasTexture {
  const key = `${card}:${hpMap()}`;
  let t = texs.get(key);
  if (!t) {
    t = new THREE.CanvasTexture(cardCanvas(card));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    texs.set(key, t);
  }
  return t;
}
