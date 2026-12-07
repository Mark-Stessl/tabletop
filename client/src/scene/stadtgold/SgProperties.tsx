// Ownership plaques and buildings on the board.
// - Owned space: a braided rope in the owner's colour lays itself round the space, and a wax seal with
//   the owner's portrait is stamped into its middle; a mortgaged space turns the seal over to its dark side.
// - Green houses (up to 4) and a red hotel stand on the street's colour bar. Models: models/board.glb
//   (assets/board.py house_d / hotel_d, see boardModel.ts).
// - Buying a street plants a Viennese enamel street sign in its front garden: the street's name on a
//   plate in the owner's colour with their portrait medallion; it drops in with confetti and a ring.
// Everything pops in / out with a short springy scale animation; building raises a puff of dust.

import { Suspense, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { SgToken } from '@tabletop/shared';
import { portraitTexture } from './portrait';
import { useGLTF } from '@react-three/drei';
import buildingsUrl from './models/buildings.glb?url';
import { play } from '../../audio/sound';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { stadtgold } from '@tabletop/shared';
import type { SgAnimator } from './animator';
import type { SgLang } from './contract';
import { COLOR_BAR, GARDEN_Z, LANDMARK_SOLIDS, MODEL_S, PRINT_Y, SPACE_W, houseRow, spaceRect } from './geometry';
import { BOARD_LIFT, boardMaterials, cloneMaterial, partMeshes, useBoardNodes, type Kind } from './boardModel';

// ---------- springy pop ----------

function outBack(u: number) {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2;
}
function inBack(u: number) {
  const c1 = 1.5;
  return (c1 + 1) * u * u * u - c1 * u * u;
}

/** Scale tween 0 <-> 1: overshooting pop-in, anticipating pop-out. */
export class Pop {
  private from = 0;
  private to = 0;
  private t0 = 0;
  value = 0;
  constructor(
    private readonly inMs = 380,
    private readonly outMs = 240,
  ) {}
  set(target: number, now: number, delay = 0) {
    if (target === this.to) return;
    this.from = this.value;
    this.to = target;
    this.t0 = now + delay;
  }
  /** true while animating */
  update(now: number, speed = 1): boolean {
    const up = this.to > this.from;
    const ms = (up ? this.inMs : this.outMs) * speed;
    const u = Math.min(1, Math.max(0, (now - this.t0) / ms));
    const e = up ? outBack(u) : inBack(u);
    this.value = this.from + (this.to - this.from) * e;
    if (u >= 1) this.value = this.to;
    return u < 1;
  }
  get target() {
    return this.to;
  }
}

// ---------- shared geometry ----------

// the owner's wax seal: a wobbly-edged wax disc, a raised ring and the portrait pressed into it
const SEAL_R = 0.2 * SPACE_W;
const SEAL_T = 0.01;   // flat: the figures walk over it (it was thick enough for them to walk through)
let geo: { seal: THREE.BufferGeometry; ring: THREE.BufferGeometry; face: THREE.BufferGeometry } | null = null;

function geometries() {
  if (!geo) {
    const sh = new THREE.Shape();
    const n = 96;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      // drips and bulges of pressed wax
      const rr = SEAL_R * (1 + 0.05 * Math.sin(a * 7) + 0.03 * Math.sin(a * 13 + 1.3) + 0.025 * Math.sin(a * 3 + 0.4));
      if (i === 0) sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    geo = {
      seal: new THREE.ExtrudeGeometry(sh, { depth: SEAL_T, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.01, bevelSegments: 3, curveSegments: 4 })
        .rotateX(-Math.PI / 2)
        .translate(0, -SEAL_T / 2, 0),
      ring: new THREE.TorusGeometry(SEAL_R * 0.74, 0.007, 8, 64).scale(1, 0.6, 1).rotateX(-Math.PI / 2),
      face: new THREE.CircleGeometry(SEAL_R * 0.66, 48).rotateX(-Math.PI / 2),
    };
  }
  return geo;
}

/** braided rope: diagonal light / dark strands, tinted by the material colour (the owner's) */
let ropeTex: THREE.CanvasTexture | null = null;
function ropeTexture() {
  if (ropeTex) return ropeTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#9a9a9a';
  x.fillRect(0, 0, 64, 64);
  for (let k = -2; k < 4; k++) {
    const g = x.createLinearGradient(k * 32, 0, k * 32 + 32, 64);
    g.addColorStop(0, '#6c6c6c');
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(1, '#6c6c6c');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(k * 32, 0);
    x.lineTo(k * 32 + 26, 0);
    x.lineTo(k * 32 + 58, 64);
    x.lineTo(k * 32 + 32, 64);
    x.closePath();
    x.fill();
  }
  ropeTex = new THREE.CanvasTexture(c);
  ropeTex.wrapS = ropeTex.wrapT = THREE.RepeatWrapping;
  ropeTex.colorSpace = THREE.SRGBColorSpace;
  return ropeTex;
}

/** the rope's path: a rounded rectangle just inside the space's edge */
function ropeGeometry(w: number, d: number) {
  const hw = w / 2 - 0.09;
  const hd = d / 2 - 0.09;
  const c = 0.16;
  const p = new THREE.CurvePath<THREE.Vector3>();
  const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  const pts: [number, number][] = [
    [-hw + c, -hd], [hw - c, -hd], [hw, -hd], [hw, -hd + c], [hw, hd - c], [hw, hd], [hw - c, hd], [-hw + c, hd], [-hw, hd], [-hw, hd - c], [-hw, -hd + c], [-hw, -hd],
  ];
  for (let i = 0; i < 4; i++) {
    const [a, b, k, e] = [pts[i * 3]!, pts[i * 3 + 1]!, pts[i * 3 + 2]!, pts[(i * 3 + 3) % 12]!];
    p.add(new THREE.LineCurve3(v(...a), v(...b)));
    p.add(new THREE.QuadraticBezierCurve3(v(...b), v(...k), v(...e)));
  }
  const len = p.getLength();
  // a flat braid (squashed tube): the figures step over it instead of through it
  const g = new THREE.TubeGeometry(p as unknown as THREE.Curve<THREE.Vector3>, 320, 0.028, 8, true).scale(1, 0.3, 1) as THREE.TubeGeometry;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // strands about every 7 cm along the rope
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (len / 0.07));
  return g;
}
const goldMat = new THREE.MeshStandardMaterial({ color: '#d9a93b', roughness: 0.28, metalness: 0.85 });

const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72 });

type Nodes = Record<string, THREE.Mesh>;
const useBuildings = () => (useGLTF(buildingsUrl) as unknown as { nodes: Nodes }).nodes;
useGLTF.preload(buildingsUrl);

/** a built house or the hotel (model base on y = 0, front towards local +z) */
function BuiltModel({ part }: { part: 'house' | 'hotel' }) {
  const nodes = useBoardNodes();
  const parts = useMemo(() => partMeshes(nodes, part), [nodes, part]);
  const mats = boardMaterials();
  return (
    <>
      {parts.map(({ kind, geo }) => (
        <mesh key={kind} geometry={geo} material={mats[kind]} castShadow={kind !== 'glow' && kind !== 'text'} receiveShadow />
      ))}
    </>
  );
}

/** red and ivory barrier tape with HYPOTHEK / MORTGAGED printed along it (shared by every space) */
const tapeTex: Partial<Record<SgLang, THREE.CanvasTexture>> = {};
function tapeTexture(lang: SgLang): THREE.CanvasTexture {
  const hit = tapeTex[lang];
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#f4ecd8';
  x.fillRect(0, 0, 1024, 64);
  x.fillStyle = '#b3242b';
  for (let i = -2; i < 40; i++) {
    x.beginPath();
    x.moveTo(i * 32, 64);
    x.lineTo(i * 32 + 16, 64);
    x.lineTo(i * 32 + 48, 0);
    x.lineTo(i * 32 + 32, 0);
    x.fill();
  }
  const word = lang === 'de' ? 'HYPOTHEK' : 'MORTGAGED';
  x.font = '900 34px Georgia, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (const cx of [256, 768]) {
    const w = x.measureText(word).width + 28;
    x.fillStyle = '#1b1410';
    x.fillRect(cx - w / 2, 8, w, 48);
    x.fillStyle = '#f6d675';
    x.fillText(word, cx, 34);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  tapeTex[lang] = t;
  return t;
}

/** "Hypothek" board on two posts, planted in front of a mortgaged street */
function MortgageSign({ lang }: { lang: 'de' | 'en' }) {
  const n = useBuildings();
  return (
    <>
      <mesh geometry={n.mortgage_sign!.geometry} material={vcMat} castShadow receiveShadow />
      <mesh geometry={n[`mortgage_text_${lang}`]!.geometry} material={vcMat} castShadow />
    </>
  );
}

/** the house / hotel models' stone slab starts 0.02 (Blender units, x MODEL_S) above their origin */
const BUILT_Y = PRINT_Y - 0.02 * MODEL_S + 0.002;

// ---------- the owner's street sign ----------

const SIGN = { w: 1.12, h: 0.36, y: 0.86, post: 1.08 };
const postMat = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.45, metalness: 0.7 });
const plateGeo = new RoundedBoxGeometry(SIGN.w, SIGN.h, 0.035, 3, 0.03);
const faceGeo = new THREE.PlaneGeometry(SIGN.w - 0.03, SIGN.h - 0.03);
const ringGeo = new THREE.TorusGeometry(0.17, 0.022, 10, 40);

/** enamel plate face: the street's name in white on the owner's colour, a white frame, room for the medallion */
function signTexture(name: string, color: string): THREE.CanvasTexture {
  const W = 768;
  const H = 240;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, color);
  grad.addColorStop(1, new THREE.Color(color).multiplyScalar(0.72).getStyle());
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#f7f3e8';
  g.lineWidth = 9;
  g.beginPath();
  g.roundRect(14, 14, W - 28, H - 28, 18);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 92;
  do g.font = `700 ${size}px system-ui, "Segoe UI", sans-serif`;
  while (g.measureText(name).width > W - 80 && (size -= 4) > 34);
  g.shadowColor = 'rgba(0,0,0,0.35)';
  g.shadowBlur = 6;
  g.fillText(name, W / 2, H / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** dark post, the enamel plate on a bracket, the owner's portrait in a gold ring crowning the post */
function StreetSignModel({ face, portrait }: { face: THREE.Material; portrait: THREE.Material }) {
  const px = SIGN.w / 2 - 0.08;
  const my = SIGN.post + 0.2;
  return (
    <>
      <mesh position={[px, SIGN.post / 2, -0.03]} material={postMat} castShadow>
        <cylinderGeometry args={[0.022, 0.03, SIGN.post, 12]} />
      </mesh>
      <mesh position={[SIGN.w / 2 - 0.08, 0.02, -0.03]} material={postMat}>
        <cylinderGeometry args={[0.06, 0.07, 0.04, 14]} />
      </mesh>
      <mesh geometry={plateGeo} position={[0, SIGN.y, 0]} material={postMat} castShadow />
      <mesh geometry={faceGeo} position={[0, SIGN.y, 0.0185]} material={face} />
      <mesh geometry={faceGeo} position={[0, SIGN.y, -0.0185]} rotation={[0, Math.PI, 0]} material={face} />
      <mesh geometry={ringGeo} position={[px, my, -0.03]} material={goldMat} castShadow />
      <mesh position={[px, my, -0.028]} material={portrait}>
        <circleGeometry args={[0.16, 40]} />
      </mesh>
      <mesh position={[px, my, -0.032]} rotation={[0, Math.PI, 0]} material={portrait}>
        <circleGeometry args={[0.16, 40]} />
      </mesh>
      <mesh position={[px, my + 0.2, -0.03]} material={goldMat}>
        <sphereGeometry args={[0.035, 14, 10]} />
      </mesh>
    </>
  );
}

// ---------- purchase celebration ----------
const CONFETTI_N = 40;
const CONFETTI_MS = 1900;
const confettiGeo = new THREE.PlaneGeometry(0.06, 0.035);
const confettiMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
const CONFETTI_COLS = ['#ffd166', '#ffffff', '#f4a259', '#e0b84a'];
const shockGeo = new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2);
const tmpObj = new THREE.Object3D();
const tmpCol = new THREE.Color();
/** confetti colours: gold, white and orange (set once per mesh) */
function colorConfetti(m: THREE.InstancedMesh) {
  if (m.instanceColor) return;
  for (let i = 0; i < CONFETTI_N; i++) m.setColorAt(i, tmpCol.set(CONFETTI_COLS[i % CONFETTI_COLS.length]!));
  m.instanceColor!.needsUpdate = true;
}

// ---------- construction dust ----------

const DUST_N = 7;
const DUST_MS = 750;
const dustGeo = new THREE.IcosahedronGeometry(0.05, 1);

/** a ring of soft puffs that swell, drift out and up, and fade */
class Dust {
  t0 = -1e9;
  x = 0;
  spread = 0.2;
  start(now: number, x: number, spread: number) {
    this.t0 = now;
    this.x = x;
    this.spread = spread;
  }
}

// ---------- landmarks ----------

const FADED = 0.28;
const tmpV = new THREE.Vector3();

interface Landmark {
  i: number;
  /** the finished building, one mesh per material kind (each with its own clipped, fadable material) */
  parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[];
  /** the building site */
  site: { kind: Kind | 'text'; geo: THREE.BufferGeometry }[];
  x: number;
  z: number;
  yaw: number;
  hw: number;
  hd: number;
  top: number;
  fade: number;
}

/** true when the line from the figure to the camera passes through the landmark's box */
function hides(l: Landmark, from: THREE.Vector3, to: THREE.Vector3): boolean {
  const c = Math.cos(l.yaw);
  const s = Math.sin(l.yaw);
  for (let k = 1; k <= 14; k++) {
    tmpV.lerpVectors(from, to, k / 15);
    if (tmpV.y > l.top) return false; // above it from here on (the camera is higher)
    const dx = tmpV.x - l.x;
    const dz = tmpV.z - l.z;
    if (Math.abs(dx * c - dz * s) < l.hw && Math.abs(dx * s + dz * c) < l.hd) return true;
  }
  return false;
}

/** One building per street, station and utility on its lot behind the front garden (models/board.glb
 * lot_<i>_own). A building between the camera and the active figure fades out so the figure stays
 * visible. Until a space is bought its lot is a construction site (lot_<i>_site: a fenced pit with a
 * crane, a concrete frame going up, an excavator, pallets).
 * Buying it builds the landmark: the site clears away while the building rises floor by floor (a
 * clipping plane climbs up the model). Follows the animator's view, so it happens once the figure
 * has arrived and the purchase has played, on every client alike. */
const BUILD_S = 2.2;
const easeIO = (u: number) => u * u * (3 - 2 * u);

export function SgLandmarks({ animator, boardId = 'city-gold', focusPos }: { animator?: SgAnimator; boardId?: string; focusPos?: () => THREE.Vector3 | null }) {
  const nodes = useBoardNodes();
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);
  const view = useSyncExternalStore(animator?.subscribe ?? noSub, animator?.getProps ?? noProps);
  const items = useMemo(() => {
    let b: stadtgold.Board;
    try {
      b = stadtgold.getBoard(boardId);
    } catch {
      b = stadtgold.CITY_GOLD_BOARD;
    }
    const out: (Landmark & { plane: THREE.Plane; built: number; t0: number; owned: boolean | null })[] = [];
    const mats = boardMaterials();
    for (const sp of b.spaces.filter(stadtgold.isOwnable)) {
      const solid = LANDMARK_SOLIDS.find((l) => l.i === sp.index);
      const own = partMeshes(nodes, `lot_${sp.index}_own`);
      if (!solid || !own.length) continue;
      const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e3);
      const parts = own.map(({ kind, geo }) => {
        const mat = cloneMaterial(mats[kind]);
        mat.clippingPlanes = [plane];
        return { geo, mat };
      });
      out.push({ ...solid, parts, site: partMeshes(nodes, `lot_${sp.index}_site`), fade: 1, plane, built: 0, t0: -1, owned: null });
    }
    return out;
  }, [boardId, nodes]);
  useEffect(() => () => items.forEach((it) => it.parts.forEach((p) => p.mat.dispose())), [items]);
  const siteRefs = useRef<(THREE.Group | null)[]>([]);
  const lmRefs = useRef<(THREE.Group | null)[]>([]);
  const focus = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const f = focusPos?.();
    if (f) focus.set(f.x, f.y + 0.4, f.z);
    const k = 1 - Math.exp(-Math.min(0.1, dt) * 8);
    items.forEach((it, idx) => {
      // ---- construction ----
      const owned = !animator || !!view.owners[it.i];
      if (it.owned === null) {
        it.built = owned ? 1 : 0; // no show on first load / reconnect
      } else if (owned && !it.owned) {
        it.t0 = t;
        play('build', { note: 1 });
      } else if (!owned && it.owned) {
        it.t0 = -1;
        it.built = 0;
      }
      it.owned = owned;
      if (it.t0 >= 0) {
        it.built = Math.min(1, (t - it.t0) / BUILD_S);
        if (it.built >= 1) it.t0 = -1;
      }
      // the building rises from 15 % of the show on, the site clears between 25 % and 65 %
      const rise = easeIO(Math.min(1, Math.max(0, (it.built - 0.15) / 0.85)));
      it.plane.constant = rise >= 1 ? 1e3 : PRINT_Y + (it.top - PRINT_Y) * rise + 0.002;
      const lm = lmRefs.current[idx];
      if (lm) lm.visible = rise > 0;
      const site = siteRefs.current[idx];
      if (site) {
        const gone = easeIO(Math.min(1, Math.max(0, (it.built - 0.25) / 0.4)));
        site.visible = gone < 1;
        site.scale.y = Math.max(0.001, 1 - gone);
      }
      // ---- fade when it hides the active figure ----
      const target = f && rise > 0 && hides(it, focus, camera.position) ? FADED : 1;
      if (target === 1 && it.fade === 1) return;
      it.fade += (target - it.fade) * k;
      if (Math.abs(target - it.fade) < 0.01) it.fade = target;
      const see = it.fade < 1;
      for (const { mat } of it.parts) {
        if (mat.transparent !== see) {
          mat.transparent = see;
          mat.depthWrite = !see;
          mat.needsUpdate = true;
        }
        mat.opacity = it.fade;
      }
    });
  });
  return (
    <>
      {items.map((it, idx) => (
        <group key={it.i}>
          <group ref={(g) => void (lmRefs.current[idx] = g)} position={[0, BOARD_LIFT, 0]}>
            {it.parts.map((p, k) => (
              <mesh key={k} geometry={p.geo} material={p.mat} castShadow receiveShadow />
            ))}
          </group>
          {/* the site sinks into its lot: scaled about the print */}
          <group ref={(g) => void (siteRefs.current[idx] = g)} position={[0, PRINT_Y, 0]}>
            <group position={[0, BOARD_LIFT - PRINT_Y, 0]}>
              {it.site.map(({ kind, geo }) => (
                <mesh key={kind} geometry={geo} material={boardMaterials()[kind]} castShadow receiveShadow />
              ))}
            </group>
          </group>
        </group>
      ))}
    </>
  );
}

const noSub = () => () => {};
const NO_PROPS = { owners: [], buildings: [], mortgaged: [] };
const noProps = () => NO_PROPS;

// ---------- components ----------

export interface SgPropertiesProps {
  animator: SgAnimator;
  boardId?: string;
  /** player id -> seat colour */
  colors: Record<string, string>;
  /** player id -> token (the sold sign shows its portrait) */
  tokens?: Record<string, SgToken | null>;
  lang?: 'de' | 'en';
}

/** All ownership markers and buildings, following the animator's (possibly lagging) view. */
export function SgProperties({ animator, boardId = 'city-gold', colors, tokens = {}, lang = 'de' }: SgPropertiesProps) {
  const view = useSyncExternalStore(animator.subscribe, animator.getProps);
  const spaces = useMemo(() => {
    let b: stadtgold.Board;
    try {
      b = stadtgold.getBoard(boardId);
    } catch {
      b = stadtgold.CITY_GOLD_BOARD;
    }
    return b.spaces.filter(stadtgold.isOwnable);
  }, [boardId]);
  return (
    <>
      {spaces.map((s) => {
        const owner = view.owners[s.index] ?? null;
        return (
          <SpaceDecor
            key={s.index}
            index={s.index}
            animator={animator}
            color={owner ? (colors[owner] ?? '#888888') : null}
            token={owner ? (tokens[owner] ?? null) : null}
            mortgaged={!!view.mortgaged[s.index]}
            level={s.kind === 'property' ? (view.buildings[s.index] ?? 0) : 0}
            name={s.name[lang]}
            lang={lang}
          />
        );
      })}
    </>
  );
}

interface SpaceDecorProps {
  index: number;
  animator: SgAnimator;
  color: string | null;
  token: SgToken | null;
  mortgaged: boolean;
  level: number;
  name: string;
  lang: 'de' | 'en';
}

function SpaceDecor({ index, animator, color, token, mortgaged, level, name, lang }: SpaceDecorProps) {
  const r = spaceRect(index);
  const { z: barZ, x: lotX, first, step } = houseRow(index);
  const houseX = (i: number) => lotX + first + i * step;
  const g = geometries();

  const plaque = useRef<THREE.Group>(null);
  const flipGroup = useRef<THREE.Group>(null);
  const topMat = useRef<THREE.MeshStandardMaterial>(null);
  const backMat = useRef<THREE.MeshStandardMaterial>(null);
  const frameMat = useRef<THREE.MeshBasicMaterial>(null);
  // owner marking: a braided rope in the owner's colour round the space with a fine gilded line inside
  const frameGeo = useMemo(() => {
    const o = new THREE.Shape();
    const hw = r.w / 2 - 0.15;
    const hd = r.d / 2 - 0.15;
    const b = 0.018;
    o.moveTo(-hw, -hd).lineTo(hw, -hd).lineTo(hw, hd).lineTo(-hw, hd).closePath();
    const h = new THREE.Path();
    h.moveTo(-hw + b, -hd + b).lineTo(-hw + b, hd - b).lineTo(hw - b, hd - b).lineTo(hw - b, -hd + b).closePath();
    o.holes.push(h);
    return new THREE.ShapeGeometry(o).rotateX(-Math.PI / 2);
  }, [r.w, r.d]);
  const rope = useRef<THREE.Mesh>(null);
  const ropeGeo = useMemo(() => ropeGeometry(r.w, r.d), [r.w, r.d]);
  const ropeMat = useMemo(() => new THREE.MeshStandardMaterial({ map: ropeTexture(), roughness: 0.75, transparent: true, opacity: 0 }), []);
  useEffect(() => () => {
    frameGeo.dispose();
    ropeGeo.dispose();
    ropeMat.dispose();
  }, [frameGeo, ropeGeo, ropeMat]);
  const houses = useRef<(THREE.Group | null)[]>([]);
  const hotel = useRef<THREE.Group>(null);
  const sign = useRef<THREE.Group>(null);
  const tapes = useRef<THREE.Group>(null);
  const tapeMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tapeTexture(lang), roughness: 0.55, side: THREE.DoubleSide }), [lang]);
  useEffect(() => () => tapeMat.dispose(), [tapeMat]);
  // the tapes run corner to corner and end inside the space (a strip along a diagonal is cut short
  // by its own width)
  const TAPE_W = 0.22 * MODEL_S;
  const tw = r.w - 0.4;
  const td = r.d - 0.4;
  const tapeLen = Math.hypot(tw, td) - TAPE_W * Math.max(td / tw, tw / td);
  const tapeAng = Math.atan2(td, tw);
  const ownerSign = useRef<THREE.Group>(null);
  const confetti = useRef<THREE.InstancedMesh>(null);
  const shock = useRef<THREE.Mesh>(null);
  const shockMat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const portraitMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f6efe0', toneMapped: false }), []);
  const faceMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.1 }), []);
  useEffect(() => () => {
    shockMat.dispose();
    portraitMat.dispose();
    faceMat.dispose();
  }, [shockMat, portraitMat, faceMat]);
  useEffect(() => {
    if (!color) return;
    const tex = signTexture(name, color);
    faceMat.map = tex;
    faceMat.needsUpdate = true;
    return () => tex.dispose();
  }, [name, color, faceMat]);
  useEffect(() => {
    if (!color) return;
    const tex = token ? portraitTexture(token, color) : null;
    portraitMat.map = tex;
    portraitMat.color.set(tex ? '#ffffff' : color);
    portraitMat.needsUpdate = true;
    return () => tex?.dispose();
  }, [token, color, portraitMat]);
  // the street sign stands in the front garden behind the colour bar, facing the players
  const signAt = { x: r.w / 2 - SIGN.w / 2 - 0.1, z: GARDEN_Z, k: 1 };
  const dust = useRef<THREE.Group>(null);
  const dustMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e6dccb', roughness: 1, transparent: true, opacity: 0, depthWrite: false }), []);
  useEffect(() => () => dustMat.dispose(), [dustMat]);
  // construction highlight: a warm glow over the colour bar that flares and fades
  const glow = useRef<THREE.Mesh>(null);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffd37a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  useEffect(() => () => glowMat.dispose(), [glowMat]);

  const st = useRef({
    plaque: new Pop(),
    shownColor: null as string | null,
    flip: mortgaged ? 1 : 0,
    houses: [new Pop(), new Pop(), new Pop(), new Pop()],
    hotel: new Pop(420, 260),
    sign: new Pop(420, 240),
    sold: new Pop(560, 260),
    soldColor: null as string | null,
    burst: -1e9,
    born: -1,
    dust: new Dust(),
    settled: false,
  });
  const wanted = useRef({ color, mortgaged, level });
  wanted.current = { color, mortgaged, level };

  // targets change -> wake the frame loop for this space
  useEffect(() => {
    st.current.settled = false;
  }, [color, mortgaged, level]);

  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, dt) => {
    const s = st.current;
    if (s.settled) return;
    const now = state.clock.elapsedTime * 1000;
    const speed = animator.speed;
    const w = wanted.current;
    let busy = false;

    // plaque: when the owner changes, shrink away first, recolour, pop back
    if (w.color !== s.shownColor) {
      if (s.shownColor == null || s.plaque.value < 0.02) {
        s.shownColor = w.color;
        if (w.color && topMat.current && backMat.current) {
          // sealing wax: the owner's colour, deeper
          topMat.current.color.copy(tmpColor.set(w.color).multiplyScalar(0.78));
          backMat.current.color.copy(tmpColor.set(w.color).multiplyScalar(0.28));
          ropeMat.color.set(w.color);
        }
      } else s.plaque.set(0, now);
    }
    if (w.color === s.shownColor) s.plaque.set(w.color ? 1 : 0, now);
    busy = s.plaque.update(now, speed) || busy || w.color !== s.shownColor;
    const pv = Math.max(0, s.plaque.value);
    if (plaque.current) {
      // the seal is stamped down: it comes in from above, a bit large
      plaque.current.visible = pv > 0.001;
      plaque.current.scale.setScalar(pv);
      plaque.current.position.y = PRINT_Y + (1 - Math.min(1, pv)) * 0.5 * s.plaque.target;
    }
    // the rope lays itself round the space
    if (rope.current) {
      rope.current.visible = pv > 0.001;
      ropeGeo.setDrawRange(0, Math.ceil((ropeGeo.index?.count ?? 0) * Math.min(1, pv)));
    }
    // mortgage flip (lifts a little while turning)
    const ft = w.mortgaged ? 1 : 0;
    s.flip += (ft - s.flip) * (1 - Math.exp(-dt * 7 / speed));
    if (Math.abs(ft - s.flip) < 0.002) s.flip = ft;
    else busy = true;
    // mortgaged: rope and gilded line fade (the seal turns over to its dark side)
    ropeMat.opacity = Math.min(1, pv) * (1 - 0.6 * s.flip);
    if (frameMat.current) frameMat.current.opacity = Math.min(1, pv) * (0.9 - 0.6 * s.flip);
    if (flipGroup.current) {
      flipGroup.current.rotation.x = s.flip * Math.PI;
      flipGroup.current.position.y = SEAL_T / 2 + 0.008 + Math.sin(s.flip * Math.PI) * 0.3;
    }

    // buildings
    const hasHotel = w.level >= 5;
    const nHouses = hasHotel ? 0 : w.level;
    s.houses.forEach((p, i) => {
      const target = i < nHouses ? 1 : 0;
      // houses pop in left to right, leave right to left
      if (p.target !== target) {
        p.set(target, now, (target ? i * 70 : (3 - i) * 40) * speed);
        if (target) s.dust.start(now + i * 70 * speed, houseX(i), 0.16 * MODEL_S);
      }
      busy = p.update(now, speed) || busy;
      const h = houses.current[i];
      if (h) {
        h.visible = p.value > 0.001;
        h.scale.setScalar(Math.max(0, p.value));
        h.position.y = BUILT_Y + (1 - Math.min(1, p.value)) * 0.25 * (p.target ? 1 : 0);
      }
    });
    // the hotel waits for the houses to leave
    if (s.hotel.target !== (hasHotel ? 1 : 0)) {
      s.hotel.set(hasHotel ? 1 : 0, now, hasHotel ? 200 * speed : 0);
      if (hasHotel) s.dust.start(now + 120 * speed, lotX, 0.34 * MODEL_S);
    }
    busy = s.hotel.update(now, speed) || busy;
    if (hotel.current) {
      hotel.current.visible = s.hotel.value > 0.001;
      hotel.current.scale.setScalar(Math.max(0, s.hotel.value));
      hotel.current.position.y = BUILT_Y + (1 - Math.min(1, s.hotel.value)) * 0.3 * (s.hotel.target ? 1 : 0);
    }
    // sold sign: drops in when the street is bought (or changes hands), with confetti and a ring
    if (s.born < 0) s.born = now;
    const want = s.shownColor ? 1 : 0;
    if (s.sold.target !== want) s.sold.set(want, now, want ? 300 * speed : 0);
    if (s.shownColor && s.shownColor !== s.soldColor) {
      // not for streets that were already owned when the scene loaded
      if (now - s.born > 1500) s.burst = now + 300 * speed;
      s.soldColor = s.shownColor;
    }
    busy = s.sold.update(now, speed) || busy;
    if (ownerSign.current) {
      const v = Math.max(0, s.sold.value);
      ownerSign.current.visible = v > 0.001;
      ownerSign.current.scale.setScalar(Math.max(0.001, v) * signAt.k);
      ownerSign.current.position.y = PRINT_Y + (1 - Math.min(1, v)) * 1.4 * s.sold.target;
    }
    const bu = (now - s.burst) / (CONFETTI_MS * speed);
    const cm = confetti.current;
    if (cm) {
      cm.visible = bu >= 0 && bu < 1;
      if (cm.visible) {
        const tSec = (now - s.burst) / 1000 / speed;
        for (let i = 0; i < CONFETTI_N; i++) {
          const a = i * 2.39996;
          const out = 0.7 + (i % 7) * 0.16;
          const up = 2.6 + (i % 5) * 0.35;
          tmpObj.position.set(
            signAt.x + Math.cos(a) * out * tSec,
            Math.max(PRINT_Y + 0.01, PRINT_Y + 0.75 * signAt.k + up * tSec - 3.2 * tSec * tSec),
            signAt.z + Math.sin(a) * out * tSec,
          );
          tmpObj.rotation.set(tSec * (5 + (i % 4)), a, tSec * (3 + (i % 3)));
          tmpObj.scale.setScalar(Math.min(1, (1 - bu) * 4));
          tmpObj.updateMatrix();
          cm.setMatrixAt(i, tmpObj.matrix);
        }
        cm.instanceMatrix.needsUpdate = true;
        busy = true;
      }
      if (bu < 0 && bu > -1) busy = true;
    }
    if (shock.current) {
      const su = (now - s.burst) / (750 * speed);
      shock.current.visible = su >= 0 && su < 1;
      if (shock.current.visible) {
        shock.current.scale.setScalar(0.15 + su * r.w * 0.75);
        shockMat.opacity = 0.9 * (1 - su);
        if (s.shownColor) shockMat.color.set(s.shownColor);
      }
    }
    // mortgage sign: knocked in after the plaque has flipped, pulled out when paid back
    if (s.sign.target !== (w.mortgaged ? 1 : 0)) s.sign.set(w.mortgaged ? 1 : 0, now, w.mortgaged ? 260 * speed : 0);
    busy = s.sign.update(now, speed) || busy;
    if (sign.current) {
      const v = Math.max(0, s.sign.value);
      sign.current.visible = v > 0.001;
      sign.current.scale.setScalar(v * 1.3);
      sign.current.position.y = PRINT_Y + (1 - Math.min(1, v)) * 0.35 * (s.sign.target ? 1 : 0);
    }
    // crossed barrier tapes: unroll over the space while it is mortgaged
    if (tapes.current) {
      const v = Math.min(1, Math.max(0, s.sign.value));
      tapes.current.visible = v > 0.001;
      tapes.current.children.forEach((c, k) => (c.scale.x = Math.max(0.001, Math.min(1, v * 1.25 - k * 0.25))));
    }
    // dust puffs
    const du = s.dust;
    const dg = dust.current;
    if (dg) {
      const u = (now - du.t0) / (DUST_MS * speed);
      const on = u >= 0 && u < 1;
      dg.visible = on;
      if (glow.current) {
        const gu = (now - du.t0) / (DUST_MS * 1.6 * speed);
        glow.current.visible = gu >= 0 && gu < 1;
        glowMat.opacity = 0.85 * Math.sin(Math.min(1, Math.max(0, gu)) * Math.PI) ** 0.6;
        glow.current.scale.setScalar(1 + Math.max(0, gu) * 0.12);
        if (gu < 1 && gu > -2) busy = true;
      }
      if (u < 1 && u > -2) busy = true;
      if (on) {
        dg.position.x = du.x;
        dg.children.forEach((c, k) => {
          const a = (k / DUST_N) * Math.PI * 2 + k;
          const rr = du.spread * (0.5 + u * 0.9);
          c.position.set(Math.cos(a) * rr, 0.03 + u * 0.14 * (1 + (k % 3) * 0.3), Math.sin(a) * rr * 0.7);
          c.scale.setScalar(0.6 + u * 1.3);
        });
        dustMat.opacity = 0.5 * (1 - u) * Math.min(1, u * 6);
      }
    }
    if (!busy) s.settled = true;
  });

  const sealZ = r.d * 0.06;
  return (
    <group position={[r.cx, 0, r.cz]} rotation={[0, r.yaw, 0]}>
      <mesh geometry={frameGeo} position={[0, PRINT_Y + 0.004, 0]} renderOrder={2}>
        <meshBasicMaterial ref={frameMat} color="#e3b54e" transparent opacity={0} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-3} />
      </mesh>
      <mesh ref={rope} geometry={ropeGeo} material={ropeMat} position={[0, PRINT_Y + 0.006, 0]} visible={false} castShadow receiveShadow />
      <group ref={plaque} position={[0, PRINT_Y, sealZ]} visible={false}>
        <group ref={flipGroup}>
          <mesh geometry={g.seal} castShadow receiveShadow>
            <meshStandardMaterial ref={topMat} color="#888" roughness={0.32} metalness={0.05} />
          </mesh>
          <mesh geometry={g.ring} position={[0, SEAL_T / 2 + 0.003, 0]} material={goldMat} castShadow />
          <mesh geometry={g.face} position={[0, SEAL_T / 2 + 0.0035, 0]} material={portraitMat} />
          <mesh geometry={g.face} position={[0, -SEAL_T / 2 - 0.0035, 0]} rotation={[Math.PI, 0, 0]} scale={1.4}>
            <meshStandardMaterial ref={backMat} color="#333" roughness={0.6} />
          </mesh>
        </group>
      </group>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} ref={(el) => void (houses.current[i] = el)} position={[houseX(i), PRINT_Y, barZ]} visible={false}>
          <Suspense fallback={null}>
            <BuiltModel part="house" />
          </Suspense>
        </group>
      ))}
      <group ref={hotel} position={[lotX, PRINT_Y, barZ]} visible={false}>
        <Suspense fallback={null}>
          <BuiltModel part="hotel" />
        </Suspense>
      </group>
      <mesh ref={glow} position={[lotX, PRINT_Y + 0.025, barZ]} rotation={[-Math.PI / 2, 0, 0]} material={glowMat} visible={false} renderOrder={3}>
        <planeGeometry args={[r.w - 0.06, COLOR_BAR]} />
      </mesh>
      <group ref={tapes} position={[0, PRINT_Y + 0.07, 0]} visible={false}>
        {[1, -1].map((sd, k) => (
          <mesh key={sd} material={tapeMat} rotation={[-Math.PI / 2, 0, sd * tapeAng]} position={[0, k * 0.012, 0]} castShadow>
            <planeGeometry args={[tapeLen, TAPE_W]} />
          </mesh>
        ))}
      </group>
      <group ref={sign} position={[-r.w / 2 + 0.45, PRINT_Y + 0.02, GARDEN_Z]} rotation={[0, -0.12, 0.05]} visible={false}>
        <Suspense fallback={null}>
          <MortgageSign lang={lang} />
        </Suspense>
      </group>
      <group ref={ownerSign} position={[signAt.x, PRINT_Y, signAt.z]} rotation={[0, -0.12, 0]} visible={false}>
        <StreetSignModel face={faceMat} portrait={portraitMat} />
      </group>
      <instancedMesh ref={confetti} args={[confettiGeo, confettiMat, CONFETTI_N]} visible={false} frustumCulled={false} onUpdate={colorConfetti} />
      <mesh ref={shock} geometry={shockGeo} material={shockMat} position={[signAt.x, PRINT_Y + 0.01, signAt.z]} visible={false} renderOrder={3} />
      <group ref={dust} position={[0, PRINT_Y + 0.02, barZ]} visible={false}>
        {Array.from({ length: DUST_N }, (_, k) => (
          <mesh key={k} geometry={dustGeo} material={dustMat} />
        ))}
      </group>
    </group>
  );
}
