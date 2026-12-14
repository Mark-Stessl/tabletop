// 3D Hoppelstumpf table (metres, y up): the kids' table in the playroom (models/playroom.glb,
// assets/playroom.py), the tree stump with its spiral trail and the golden acorn on top
// (models/hoppel.glb, assets/hoppel.py; space positions in layout.json). Pure view of the game:
// rabbits wait on the meadow in front of their player, hop along the trail one space at a time,
// drop into the holes the bark lids uncover when the acorn turns. Drawn cards fly up, show their
// face and land on the discard pile.

import { PreviewWarmup, SceneReady } from '../SceneReady';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { LOW_POWER, SCENE_DPR } from '../quality';
import { AdaptiveQuality } from '../AdaptiveQuality';
import { Exposure } from '../Exposure';
import { plateOnScreen } from '../onScreen';
import { ShadowThrottle } from '../ShadowThrottle';
import { TopDownRig } from '../topDown';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, useGLTF } from '@react-three/drei';
import { hoppel } from '@tabletop/shared';
import modelUrl from './models/hoppel.glb?url';
import realUrl from './models/hoppel_real.glb?url';
import barkNorUrl from './textures/bark_brown_02_nor_gl_1k.jpg?url';
import barkRoughUrl from './textures/bark_brown_02_rough_1k.jpg?url';
import { getHpStyle, useHpStyle, type HpStyle } from './hpStyle';
import roomUrl from './models/playroom.glb?url';
import layout from './layout.json';
import bach from './bach.json';
import bachUrl from './models/bach.glb?url';
import { hpMap, setHpMap } from './hpMap';
import type { HpMap } from '@tabletop/shared';
import { play } from '../../audio/sound';
import { CARD_H, CARD_W, cardCanvas } from './cardArt';
import { RabbitIcon } from '../../ui/hoppel/HpIcons';
import { hpQueue } from './hpQueue';
// Poly Haven (CC0) surface detail for the sawn tops and the bark

type View = hoppel.View;
type GameEvent = hoppel.GameEvent;

export interface HpSceneProps {
  /** the scene has loaded and drawn its first frames */
  onReady?: () => void;
  game: View;
  events: GameEvent[];
  eventsSeq: number;
  myId: string | null;
  /** my rabbits that may move now -> where they would land (and whether that is an open hole) */
  choices: ReadonlyMap<number, { to: number; danger: boolean }>;
  onMove: (rabbit: number) => void;
  canDraw: boolean;
  onDraw: () => void;
  /** my turn card says the acorn turns: click it */
  canTurn: boolean;
  onTurn: () => void;
}

/** fur per seat (the seat colour shows as a ring round the base) */
export const HP_FUR = ['#f4f0ea', '#c98a4b', '#5d544d', '#ecc4d2'] as const;

// ---------- layout ----------
const V = (a: number[]) => new THREE.Vector3(a[0]!, a[1]!, a[2]!);
const TABLE_Y = layout.topZ;
/** everything a table needs to know about where things are (stump: layout.json, stream: bach.json) */
function tableOf(j: { spaces: number[][]; normals: number[][]; acorn: number[]; topSpot: number[]; legs: number[][][] }, meadowY: number, meadowR: number, wayR: number, pile: [number, number]) {
  return {
    spaces: j.spaces.map(V),
    normals: j.normals.map(V),
    /** the acorn, or the carrot */
    acorn: V(j.acorn),
    topSpot: V(j.topSpot),
    /** the trail from space k to k + 1 (0: from the table, 24: to the acorn) */
    legs: j.legs.map((l) => l.map(V)),
    /** where the waiting rabbits sit, and the lane they take to the first space */
    meadowY,
    meadowR,
    wayR,
    deck: new THREE.Vector3(-pile[0], TABLE_Y, pile[1]),
    discard: new THREE.Vector3(pile[0], TABLE_Y, pile[1]),
  };
}
const TABLES = {
  stump: tableOf(layout, TABLE_Y, 0.465, 0.395, [0.43, 0.4]),
  bach: tableOf(bach, bach.ground, 0.475, 0.452, [0.45, 0.45]),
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
  const { legs, wayR } = T();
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
    pts.push(end.clone());
  }
  return pts;
}
/** a leap between two spots: round the stump's axis (never through a tier), rising early if it goes up */
function leapPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
  const a0 = Math.atan2(from.z, from.x);
  const da = Math.atan2(Math.sin(Math.atan2(to.z, to.x) - a0), Math.cos(Math.atan2(to.z, to.x) - a0));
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
}
/** the rabbit model looks along +z: the yaw that turns it towards (dx, dz) */
const yawTo = (dx: number, dz: number) => Math.atan2(dx, dz);

/** where a rabbit rests at `pos` (0 meadow, 1..24 trail, TOP acorn) */
function restPose(pos: number, k: number, n: number, rabbit: number): Pose {
  const t = T();
  if (pos >= hoppel.TOP) return { pos: t.topSpot.clone(), yaw: yawTo(t.acorn.x - t.topSpot.x, t.acorn.z - t.topSpot.z) };
  if (pos >= 1) {
    const p = t.spaces[pos - 1]!;
    const next = pos < hoppel.PATH_LEN ? t.spaces[pos]! : t.acorn;
    // in its cup, or on the lid of a hole (layout.json has where it stands)
    return { pos: p.clone(), yaw: yawTo(next.x - p.x, next.z - p.z) };
  }
  // the meadow: four spots in a little arc in front of the player, facing the stump
  const a = seatAngle(k, n) + (1.5 - rabbit) * 0.15;
  const x = -Math.sin(a) * t.meadowR;
  const z = Math.cos(a) * t.meadowR;
  return { pos: new THREE.Vector3(x, t.meadowY + 0.001, z), yaw: yawTo(-x, -z) };
}

// ---------- materials ----------
interface Model {
  nodes: Record<string, THREE.Mesh>;
}
const vcol = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...o });
const tableMat = vcol({ roughness: 0.55 });
/** cartoon end grain over the whole stump (the tops' UVs are centred on its heart): a few big, softly wavy
 *  painted rings and the heart */
const endGrain = (() => {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  const px = 0.68 / S; // metres per pixel
  g.strokeStyle = '#e2b77a';
  g.lineCap = g.lineJoin = 'round';
  for (let k = 1; k * 0.014 < 0.34; k++) {
    g.lineWidth = 3.2;
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * Math.PI * 2;
      const r = (k * 0.014 + 0.0018 * Math.sin(t * 3 + k) + 0.001 * Math.sin(t * 7 + k * 2.1)) / px;
      const x = S / 2 + Math.cos(t) * r;
      const y = S / 2 + Math.sin(t) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = '#d9a05a';
  g.beginPath();
  g.arc(S / 2, S / 2, 6, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
})();
/** sawn, weathered end grain over the whole stump (the tops' UVs are centred on its heart): uneven growth rings
 *  whose soft early wood has worn back between the hard late-wood ridges, fibres, rays, the pith and lots of drying
 *  cracks (radial checks from the heart and in from the rims, a few ring shakes); a colour map and a height map */
const makeRealGrain = () => {
  const S = 2048;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return [c, c.getContext('2d')!] as const;
  };
  const [c, g] = mk();
  const [cb, gb] = mk();
  const img = g.createImageData(S, S);
  const imb = gb.createImageData(S, S);
  const d = img.data;
  const db = imb.data;
  const rnd = (i: number) => {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const vn = (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return rnd(i) * (1 - u) + rnd(i + 1) * u;
  };
  const px = 0.68 / S; // metres per pixel
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x - S / 2) * px;
      const dy = (y - S / 2) * px;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const wob = 0.003 * (vn(a * 3 + 10) - 0.5) + 0.0016 * (vn(a * 9 + r * 30) - 0.5) + 0.0005 * (vn(a * 40 + r * 200) - 0.5);
      // uneven ring widths: good and lean years
      const ring = (r + wob) / 0.0036 + 2.2 * vn(r * 70);
      const f = ring - Math.floor(ring);
      const late = Math.pow(Math.max(0, 1 - Math.abs(f - 0.9) / 0.12), 1.5);
      const fib = vn(a * (260 + 40 * rnd(Math.floor(ring))) + Math.floor(ring) * 13.1); // fibres along each ring
      const grit = vn(x * 0.9 + y * 0.37) * 0.5 + vn(y * 0.8 - x * 0.41) * 0.5;
      let v = 0.86 + 0.14 * f - 0.3 * late;
      v *= 0.94 + 0.06 * vn(a * 120 + Math.floor(ring) * 7.3); // rays
      v *= 0.9 + 0.1 * fib;
      v *= 0.93 + 0.07 * grit;
      // weathered darker towards each tier's rim and in patches
      v *= 0.9 + 0.1 * vn(a * 5 + r * 25);
      const k = (y * S + x) * 4;
      const o = Math.round(255 * Math.min(1, v));
      d[k] = o;
      d[k + 1] = Math.round(o * 0.95);
      d[k + 2] = Math.round(o * 0.88);
      d[k + 3] = 255;
      // height: the late-wood ridges stand, the early wood between them is worn back and torn into fibres
      const h = 0.35 + 0.45 * late + 0.12 * fib * (1 - late) + 0.08 * grit - 0.12 * Math.pow(Math.sin(Math.PI * f), 6);
      const hb = Math.round(255 * Math.max(0, Math.min(1, h)));
      db[k] = db[k + 1] = db[k + 2] = hb;
      db[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  gb.putImageData(imb, 0, 0);
  g.lineCap = gb.lineCap = 'round';
  g.lineJoin = gb.lineJoin = 'round';
  let seed = 7;
  const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const P = (r: number, ang: number) => [S / 2 + (Math.cos(ang) * r) / px, S / 2 + (Math.sin(ang) * r) / px] as const;
  // no cracks where the trail runs (its cups and the notches it climbs through): canvas x/y are the table's x/z
  const trail: [number, number][] = [];
  for (const l of TABLES.stump.legs)
    for (let i = 1; i < l.length; i++)
      for (let t = 0; t < 1; t += 0.1) trail.push([l[i - 1]!.x + (l[i]!.x - l[i - 1]!.x) * t, l[i - 1]!.z + (l[i]!.z - l[i - 1]!.z) * t]);
  const onTrail = (q: readonly [number, number]) => {
    const x = (q[0] - S / 2) * px;
    const z = (q[1] - S / 2) * px;
    return trail.some(([tx, tz]) => (tx - x) ** 2 + (tz - z) ** 2 < 0.036 ** 2);
  };
  /** a jagged crack, wide at its start, drawn dark into the colour and deep into the height */
  const crack = (r0: number, a0: number, len: number, w: number, depth = 1) => {
    let ang = a0;
    let pr = P(r0, ang);
    const n = Math.max(6, Math.round(Math.abs(len) / 0.002));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      ang += (rr() - 0.5) * 0.05;
      const q = P(r0 + len * t, ang);
      if (onTrail(q) || onTrail(pr)) return;
      const lw = w * (1 - t) + 0.5;
      for (const [cx, col, wm] of [
        [gb, 'rgba(0,0,0,0.9)', 1.6],
        [g, 'rgba(40,22,10,0.55)', 1.8],
        [g, 'rgba(25,12,5,0.85)', 0.9],
      ] as const) {
        cx.strokeStyle = col;
        cx.lineWidth = lw * wm * depth;
        cx.beginPath();
        cx.moveTo(pr[0], pr[1]);
        cx.lineTo(q[0], q[1]);
        cx.stroke();
      }
      // now and then a hair-fine branch
      if (rr() < 0.06 && lw > 1.2) {
        const save = seed;
        crack(r0 + len * t, ang, len * (0.15 + rr() * 0.2), lw * 0.5, 0.8);
        seed = save + 1;
      }
      pr = q;
    }
  };
  // radial checks out of the heart
  for (let i = 0; i < 9; i++) crack(0.002, rr() * Math.PI * 2, 0.02 + rr() * 0.05, 4.5);
  // checks running in from each tier's rim (and a few just inside them)
  for (const R of [0.105, 0.205, 0.31]) {
    const n = Math.round(R * 150);
    for (let i = 0; i < n; i++) crack(R - 0.002 - rr() * 0.004, rr() * Math.PI * 2, -(0.006 + rr() * 0.028), 1.5 + rr() * 3);
  }
  // hair-fine checks all over
  for (let i = 0; i < 140; i++) {
    const r0 = 0.01 + rr() * 0.3;
    crack(r0, rr() * Math.PI * 2, (rr() < 0.5 ? -1 : 1) * (0.003 + rr() * 0.01), 0.8 + rr());
  }
  // a few ring shakes: splits along a ring
  for (let i = 0; i < 7; i++) {
    const r0 = 0.03 + rr() * 0.25;
    const a0 = rr() * Math.PI * 2;
    const span = 0.2 + rr() * 0.5;
    let hit = false;
    for (let t = 0; t <= 1.0001; t += 0.05) hit ||= onTrail(P(r0, a0 + span * t));
    if (hit) continue;
    g.strokeStyle = 'rgba(35,18,8,0.7)';
    gb.strokeStyle = 'rgba(0,0,0,0.85)';
    for (const cx of [g, gb]) {
      cx.lineWidth = 1.6;
      cx.beginPath();
      for (let t = 0; t <= 1.0001; t += 0.05) {
        const q = P(r0 + (rr() - 0.5) * 0.0006, a0 + span * t);
        if (t === 0) cx.moveTo(q[0], q[1]);
        else cx.lineTo(q[0], q[1]);
      }
      cx.stroke();
    }
  }
  // the pith
  g.fillStyle = 'rgba(80,45,22,0.85)';
  g.beginPath();
  g.arc(S / 2, S / 2, 6, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const tb = new THREE.CanvasTexture(cb);
  tb.anisotropy = 8;
  return [t, tb] as const;
};
const loader = new THREE.TextureLoader();
const detail = (url: string) => {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};
/** the stump's wood and bark in each look (the realistic ones are only made once that look is picked) */
const toonMats = { tops: vcol({ roughness: 0.7, map: endGrain }), stump: vcol({ roughness: 0.75 }) };
let realMats: typeof toonMats | null = null;
const stumpMats = (style: HpStyle) => {
  if (style === 'toon') return toonMats;
  if (!realMats) {
    const [g, b] = makeRealGrain();
    realMats = {
      tops: vcol({ roughness: 0.86, map: g, bumpMap: b, bumpScale: 2.2 }),
      stump: vcol({ roughness: 1, roughnessMap: detail(barkRoughUrl), normalMap: detail(barkNorUrl), normalScale: new THREE.Vector2(1.2, 1.2) }),
    };
  }
  return realMats;
};
/** the board model in the look picked in the lobby */
const useBoard = () => useGLTF(useHpStyle() === 'real' ? realUrl : modelUrl) as unknown as Model;
const decoMat = vcol({ roughness: 0.75, side: THREE.DoubleSide });
const brassMat = new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.35, metalness: 0.8 });
const knuckleGeo = new THREE.CylinderGeometry(0.0018, 0.0018, 0.008, 12).rotateX(Math.PI / 2);
const lidMat = vcol({ roughness: 0.55 });
const acornMat = vcol({ roughness: 0.4, metalness: 0.35, emissive: '#5a3a00', emissiveIntensity: 0 });
const acornBase = { roughness: 0.4, metalness: 0.35 };
const cupMat = vcol({ roughness: 0.85 });
const leafMat = vcol({ roughness: 0.55, side: THREE.DoubleSide });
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
const ringGeo = new THREE.TorusGeometry(0.0168, 0.0026, 8, 32).rotateX(Math.PI / 2);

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
function Table() {
  const { nodes } = useBoard();
  const mats = stumpMats(useHpStyle());
  if (hpMap() === 'bach') return <StreamTable />;
  return (
    <group>
      <mesh geometry={nodes.hp_table!.geometry} material={tableMat} castShadow receiveShadow />
      <mesh geometry={nodes.hp_stump!.geometry} material={mats.stump} castShadow receiveShadow />
      <mesh geometry={nodes.hp_tops!.geometry} material={mats.tops} castShadow receiveShadow />
      <mesh geometry={nodes.hp_deco!.geometry} material={decoMat} castShadow receiveShadow />
    </group>
  );
}

const UP = new THREE.Vector3(0, 1, 0);

// ---------- the stream map (models/bach.glb, assets/bach.py) ----------
const useStream = () => useGLTF(bachUrl) as unknown as { nodes: Record<string, THREE.Mesh> };
const carrotMat = vcol({ roughness: 0.6, side: THREE.DoubleSide, emissive: '#5a2a00', emissiveIntensity: 0 });
const landMat = vcol({ roughness: 0.72 });
const whirlMat = vcol({ roughness: 0.3 });
const flapMat = vcol({ roughness: 0.72, side: THREE.DoubleSide });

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

/** the hinge sits on the hole's rim; the lid is about 6 mm thick */
const HINGE = 0.0205;
const LID_H = 0.0062;

/** a frame on the stump surface: z = normal, y = `dir` (made perpendicular to the normal) */
function surfaceBasis(pos: THREE.Vector3, n: THREE.Vector3, dir: THREE.Vector3, scale = 1): THREE.Matrix4 {
  const y = dir.clone().addScaledVector(n, -dir.dot(n)).normalize();
  const x = new THREE.Vector3().crossVectors(y, n);
  return new THREE.Matrix4().makeBasis(x, y, n).scale(new THREE.Vector3(scale, scale, scale)).setPosition(pos);
}

/** the space numbers, painted on the stepping stones (not on the holes' lids) */
const numberTex = (() => {
  const c = document.createElement('canvas');
  const S = 96;
  c.width = S * 6;
  c.height = S * 4;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${S * 0.56}px system-ui, sans-serif`;
  for (let i = 1; i <= hoppel.PATH_LEN; i++) {
    const x = ((i - 1) % 6) * S + S / 2;
    const y = Math.floor((i - 1) / 6) * S + S / 2;
    g.lineWidth = S * 0.1;
    g.strokeStyle = 'rgba(255,248,232,0.9)';
    g.strokeText(String(i), x, y + 2);
    g.fillStyle = '#5a3a22';
    g.fillText(String(i), x, y + 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
})();
const numberMat = new THREE.MeshBasicMaterial({ map: numberTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
function SpaceNumbers() {
  const geos = useMemo(
    () =>
      Array.from({ length: hoppel.PATH_LEN }, (_, k) => {
        const i = k + 1;
        const g = new THREE.PlaneGeometry(0.02, 0.02);
        const u0 = ((i - 1) % 6) / 6;
        const v0 = 1 - (Math.floor((i - 1) / 6) + 1) / 4;
        const uv = g.attributes.uv!;
        for (let j = 0; j < uv.count; j++) uv.setXY(j, u0 + uv.getX(j) / 6, v0 + uv.getY(j) / 4);
        return g;
      }),
    [],
  );
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  return (
    <>
      {T().spaces.map((p, k) => {
        if ((hoppel.TRAP_SPACES as readonly number[]).includes(k + 1)) return null;
        const n = T().normals[k]!;
        // the number reads upright for someone looking up the trail from outside
        const out = new THREE.Vector3(p.x, 0, p.z).normalize().negate();
        const m = surfaceBasis(p.clone().addScaledVector(n, 0.0028), n, out);
        return <mesh key={k} geometry={geos[k]} material={numberMat} matrixAutoUpdate={false} matrix={m} raycast={() => null} />;
      })}
    </>
  );
}

/** a bark lid on a trap space: hinges open on its outer edge when the hole is open */
function Lid({ space, open }: { space: number; open: boolean }) {
  const { nodes } = useBoard();
  const hinge = useRef<THREE.Group>(null);
  const amt = useRef(open ? 1 : 0);
  const { pos, quat } = useMemo(() => {
    const n = TABLES.stump.normals[space - 1]!;
    const c = TABLES.stump.spaces[space - 1]!.clone().addScaledVector(n, -0.0065);
    const out = new THREE.Vector3(c.x, 0, c.z).normalize();
    // turn about the normal first so local -x points outwards (the hinge), then tip onto the slope
    const yaw = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(out.z, -out.x));
    const q = new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(yaw);
    return { pos: c, quat: q };
  }, [space]);
  useFrame((_, dt) => {
    // a springy swing: quick to open, a little bounce when it shuts
    const want = open ? 1 : 0;
    amt.current += (want - amt.current) * Math.min(1, dt * (open ? 7 : 9));
    const h = hinge.current;
    // flips right over and lies upside down on the wood beside the hole
    if (h) h.rotation.z = amt.current * (Math.PI - 0.12);
  });
  return (
    <group position={pos} quaternion={quat}>
      <group position={[-HINGE, LID_H / 2, 0]}>
        <group ref={hinge}>
          <mesh geometry={nodes.hp_lid!.geometry} material={lidMat} position={[HINGE, -LID_H / 2, 0]} castShadow receiveShadow />
          <mesh geometry={knuckleGeo} material={brassMat} position={[0, 0, 0]} />
        </group>
        {/* two brass hinge knuckles fixed in the wood, the lid's one between them */}
        <mesh geometry={knuckleGeo} material={brassMat} position={[0, 0, -0.009]} castShadow />
        <mesh geometry={knuckleGeo} material={brassMat} position={[0, 0, 0.009]} castShadow />
      </group>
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

function Acorn({ turn, now, canTurn, onTurn }: { turn: React.RefObject<AcornTurn>; now: () => number; canTurn: boolean; onTurn: () => void }) {
  const { nodes } = useBoard();
  const stream = useStream();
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
    acornMat.emissiveIntensity = pulse * 0.06;
    acornMat.roughness = acornBase.roughness - (canTurn ? 0.22 : 0);
    acornMat.metalness = acornBase.metalness + (canTurn ? 0.25 : 0);
    carrotMat.emissiveIntensity = pulse * 0.16;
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
        {isStream ? (
          <mesh geometry={stream.nodes.bm_carrot!.geometry} material={carrotMat} castShadow receiveShadow />
        ) : (
          <>
            <mesh geometry={nodes.hp_acorn!.geometry} material={acornMat} castShadow />
            <mesh geometry={nodes.hp_acorn_cup!.geometry} material={cupMat} castShadow receiveShadow />
            {/* an oak leaf on the stalk, so the acorn's turn can be seen */}
            <mesh geometry={nodes.hp_acorn_leaf!.geometry} material={leafMat} castShadow />
          </>
        )}
      </group>
      <pointLight ref={light} position={[home.x, home.y + (isStream ? 0.2 : 0.12), home.z + 0.05]} distance={0.6} decay={2} color="#ffd37a" />
    </>
  );
}

// ---------- rabbits ----------
interface RabbitAnim {
  /** 'dig': down into the meadow and up again near the first space */
  kind: 'hop' | 'fall' | 'dig';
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
        const up = u < 0.25 ? Math.sin((Math.PI / 2) * (u / 0.25)) * 0.03 : 0.03 - Math.pow((u - 0.25) / 0.75, 2) * 0.09;
        pose = { pos: cur.from.pos.clone().add(new THREE.Vector3(0, up, 0)), yaw: 0 };
        wantYaw = cur.from.yaw + u * Math.PI * 3;
        shrink = u < 0.4 ? 1 : 1 - (u - 0.4) / 0.6;
        sink = u;
      }
    } else if (before) {
      // waiting for a queued move: where the last one ended, or where the next one starts
      pose = lastDone ? (lastDone.kind === 'fall' ? null : lastDone.to) : before.from;
      visible = !!pose;
      if (pose) wantYaw = pose.yaw;
    }
    o.visible = visible && !!pose;
    if (!pose) return;
    o.position.copy(pose.pos);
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
      m.visible = movable && hover && !!dest;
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
        <mesh geometry={nodes.hp_rb_body!.geometry} material={tint(fur, 0.9)} castShadow receiveShadow />
        <group ref={head} position={RIG.head}>
          <mesh geometry={nodes.hp_rb_head!.geometry} material={tint(fur, 0.9)} castShadow />
          <mesh geometry={nodes.hp_rb_face!.geometry} material={tint('#ffffff', 0.5)} />
          <group ref={eyes} position={RIG.eyes}>
            <mesh geometry={nodes.hp_rb_eyes!.geometry} material={tint('#ffffff', 0.15)} />
          </group>
          <group ref={earL} position={RIG.earL}>
            <mesh geometry={nodes.hp_rb_ear_l!.geometry} material={tint(fur, 0.9)} castShadow />
          </group>
          <group ref={earR} position={RIG.earR}>
            <mesh geometry={nodes.hp_rb_ear_r!.geometry} material={tint(fur, 0.9)} castShadow />
          </group>
        </group>
        <mesh geometry={ringGeo} material={flat(accent)} position={[0, 0.0026, 0]} />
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

/** a soft ring under a rabbit that may move */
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
const KINDS: hoppel.HpCard[] = ['hop1', 'turn', 'hop2', 'hop1', 'hop3', 'hop1', 'turn', 'hop2'];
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
  useEffect(() => {
    const swap = map !== shown;
    if (swap) setVisible(false);
    const t = setTimeout(() => (swap ? setShown(map) : setVisible(true)), swap ? 350 : 150);
    return () => clearTimeout(t);
  }, [map, shown]);
  setHpMap(shown);
  return (
    <div className={`size-full [transition:opacity_350ms_var(--ease-out),scale_450ms_var(--ease-out)] ${visible ? 'opacity-100' : 'opacity-0 scale-[0.96]'}`}>
    <Canvas frameloop="never" shadows dpr={[1, 1.5]} camera={{ fov: 46, near: 0.03, far: 30, position: [0, 1.25, 1.05] }} gl={{ antialias: true }} style={{ width: '100%', height: '100%' }}>
      <color attach="background" args={['#2a2018']} />
      <OrbitControls target={[0, 0.62, 0]} enableZoom={false} enablePan={false} enableRotate={false} autoRotate autoRotateSpeed={0.35} />
      <Lights />
      <Suspense fallback={null}>
        <Table key={shown} />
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

function Content({ game, events, eventsSeq, myId, choices, onMove, canDraw, onDraw, canTurn, onTurn }: HpSceneProps) {
  const { camera, clock } = useThree();
  const nowMs = () => clock.elapsedTime * 1000;
  const n = game.players.length;
  const meIdx = Math.max(0, game.players.findIndex((p) => p.id === myId));
  const rel = (i: number) => (i - meIdx + n) % n;
  const [open, setOpen] = useState<number[]>(game.open);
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
        setOpen(game.open);
        const steps = (8 - (notch.current % 8)) % 8;
        if (steps) {
          const from = turn.current.to;
          turn.current = { from, to: from - steps * STEP, start: t, dur: A.turn };
        }
        notch.current = 0;
      } else if (e.type === 'drew') {
        const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(camera.position, SHOW_POS, UP));
        add.push({
          card: e.card,
          start: t,
          from: { pos: T().deck.clone().add(new THREE.Vector3(0, deckH(game.deckCount + 1) * PILE_S + 0.002, 0)), quat: FACE_DOWN.clone() },
          show: { pos: SHOW_POS.clone(), quat },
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
        const steps = ((e.notch - notch.current) % 8 + 8) % 8 || 1;
        notch.current = e.notch;
        const from = turn.current.to;
        turn.current = { from, to: from - steps * STEP, start: t, dur: A.turn };
        play('whoosh', { delay: Math.max(0, (t - nowMs()) / 1000) + 0.15 });
        const holes = e.open;
        later(t + A.turn * 0.5, () => setOpen(holes));
        for (const f of e.fell) fall(f.player, f.rabbit, f.space, t + A.turn * 0.6);
        t += A.turn + (e.fell.length ? A.fall * 0.7 : 0);
      } else if (e.type === 'moved') {
        const key = keyOf(e.player, e.rabbit);
        let prev = poseOf(e.player, e.rabbit, e.from);
        let prevPos = e.from;
        let prevIdx = -1;
        // it only touches down on safe spaces: an open hole on the way is jumped over, like a rabbit in between
        const holes = latest.current.open;
        // every jump takes the same time: one per space on the trail, the way in from the meadow in as many as it needs
        let at = t;
        e.path.forEach((space, i) => {
          const last = i === e.path.length - 1;
          if (!last && holes.includes(space)) return;
          const steps = i - prevIdx;
          const to = poseOf(e.player, e.rabbit, space);
          const hopAlong = (way: THREE.Vector3[], dest: Pose, over: boolean, n: number) => {
            // over a rabbit or a hole: one crisp leap round the stump, not a long float along the trail
            const path = over ? leapPath(prev.pos, dest.pos) : way;
            const cum = [0];
            for (let j = 1; j < path.length; j++) cum.push(cum[j - 1]! + path[j]!.distanceTo(path[j - 1]!));
            const arcs = over ? 1 : Math.max(1, n);
            const dur = (over ? 1.35 : arcs) * A.hop;
            pushAnim(key, { kind: 'hop', from: prev, to: dest, start: at, dur, path, cum, arcs, h: over ? 0.045 + prev.pos.distanceTo(dest.pos) * 0.18 : 0.024 });
            play(last || !over ? 'hopLand' : 'hop', { delay: Math.max(0, (at + dur * 0.9 - nowMs()) / 1000) });
            at += dur;
            prev = dest;
          };
          if (prevPos === 0) {
            // in from the meadow round the stump's foot; if the first spaces are taken it walks up to them and jumps over the rabbits there
            const first = T().spaces[0]!;
            const walk = trailPath(0, 1, prev.pos);
            const total = walk.reduce((d, q, j) => d + (j ? q.distanceTo(walk[j - 1]!) : 0), 0);
            const mid = walk[walk.length - 2]!;
            const midPose = { pos: mid.clone(), yaw: yawTo(first.x - mid.x, first.z - mid.z) };
            const turnBy = Math.atan2(mid.z, mid.x) - Math.atan2(prev.pos.z, prev.pos.x);
            // from the far side of the stump the walk would take ages: take the burrow instead
            const far = Math.abs(Math.atan2(Math.sin(turnBy), Math.cos(turnBy))) > 1.2;
            if (!far && space === 1) hopAlong(walk, to, false, Math.max(2, Math.round(total / 0.12)));
            else {
              if (far) {
                pushAnim(key, { kind: 'dig', from: prev, to: midPose, start: at, dur: 2 * A.hop });
                play('hop', { delay: Math.max(0, (at - nowMs()) / 1000) });
                at += 2 * A.hop;
                prev = midPose;
              } else {
                const part = walk.slice(0, -1);
                const pd = part.reduce((d, q, j) => d + (j ? q.distanceTo(part[j - 1]!) : 0), 0);
                hopAlong(part, midPose, false, Math.max(1, Math.round(pd / 0.12)));
              }
              if (space === 1) hopAlong([mid.clone(), first.clone()], to, false, 1);
              else if (space <= 4) hopAlong([], to, true, 1);
              else hopAlong([mid.clone(), ...trailPath(1, space, first)], to, false, space);
            }
          } else hopAlong(trailPath(prevPos, space, prev.pos), to, steps > 1 || space - prevPos > 1, steps);
          prevPos = space;
          prevIdx = i;
        });
        t = at;
        if (e.fell) {
          fall(e.player, e.rabbit, e.to === hoppel.FELL ? e.path[e.path.length - 1]! : e.to, t);
          t += A.fall;
        }
        if (e.path[e.path.length - 1] === hoppel.TOP) play('finish', { delay: Math.max(0, (t - nowMs()) / 1000) });
      }
    }
    queueEnd.current = t;
    hpQueue.until = performance.now() + Math.max(0, t - nowMs());
    if (add.length) setFlights((f) => [...f.filter((x) => nowMs() < x.start + FLY_UP + HOLD + FLY_DOWN), ...add]);
    // only when new events arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsSeq]);

  return (
    <>
      {hoppel.TRAP_SPACES.map((s) => (hpMap() === 'bach' ? <Pad key={s} space={s} open={open.includes(s)} /> : <Lid key={s} space={s} open={open.includes(s)} />))}
      <Acorn turn={turn} now={nowMs} canTurn={canTurn} onTurn={onTurn} />
      <SpaceNumbers />
      {game.players.map((p, i) =>
        p.rabbits.map((pos, r) => {
          const k = rel(i);
          const mine = p.id === myId;
          const choice = mine ? choices.get(r) : undefined;
          const key = keyOf(p.id, r);
          return (
            <Rabbit
              key={key}
              rest={pos === hoppel.FELL ? null : restPose(pos, k, n, r)}
              fur={HP_FUR[i % HP_FUR.length]!}
              accent={p.color}
              anims={() => anims.current.get(key)}
              now={nowMs}
              movable={!!choice}
              danger={!!choice?.danger}
              dest={choice ? restPose(choice.to, k, n, r) : null}
              onMove={() => onMove(r)}
            />
          );
        }),
      )}
      <Deck count={deckOverride ?? game.deckCount} canDraw={canDraw && deckOverride === null} onDraw={onDraw} />
      <DiscardPile count={discardN} top={discardShown} />
      {shuffles.map((f) => (
        <ShuffleCard key={`${f.start}-${f.i}`} start={f.start} i={f.i} now={nowMs} />
      ))}
      {flights.map((f, i) => (
        <FlyingCard key={`${f.start}-${i}`} f={f} now={nowMs} />
      ))}
      {game.players.map((p, i) => (i === meIdx && p.id === myId ? null : <Plate key={p.id} p={p} k={rel(i)} n={n} current={game.phase !== 'gameOver' && i === game.current} />))}
    </>
  );
}

// the table and room are Draco-compressed (much smaller downloads); the decoder ships with the site
useGLTF.setDecoderPath(import.meta.env.BASE_URL + 'draco/');
useGLTF.preload(bachUrl);
useGLTF.preload(getHpStyle() === 'real' ? realUrl : modelUrl);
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
