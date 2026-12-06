// Ownership plaques and buildings on the board.
// - Owned space: a small two-sided plaque along the outer edge in the owner's seat colour; a
//   mortgaged space flips it over to its dark side.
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
import { COLOR_BAR, GARDEN_Z, LANDMARK_SOLIDS, MODEL_S, PLAQUE_DEPTH, PLAQUE_INSET, PRINT_Y, SPACE_W, houseRow, spaceRect } from './geometry';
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

let geo: { plaque: THREE.BufferGeometry; rim: THREE.BufferGeometry } | null = null;

function geometries() {
  if (!geo)
    geo = {
      plaque: new RoundedBoxGeometry(SPACE_W - 0.22, 0.022, PLAQUE_DEPTH, 2, 0.009),
      rim: new RoundedBoxGeometry(SPACE_W - 0.16, 0.014, PLAQUE_DEPTH + 0.06, 2, 0.007),
    };
  return geo;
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
  const left = 210;
  let size = 92;
  do g.font = `700 ${size}px system-ui, "Segoe UI", sans-serif`;
  while (g.measureText(name).width > W - left - 40 && (size -= 4) > 34);
  g.shadowColor = 'rgba(0,0,0,0.35)';
  g.shadowBlur = 6;
  g.fillText(name, left + (W - left - 20) / 2, H / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** dark post with a gold finial, the enamel plate on a bracket, the portrait in a gold ring at its left */
function StreetSignModel({ face, portrait }: { face: THREE.Material; portrait: THREE.Material }) {
  const mx = -SIGN.w / 2 + 0.2;
  return (
    <>
      <mesh position={[SIGN.w / 2 - 0.08, SIGN.post / 2, -0.03]} material={postMat} castShadow>
        <cylinderGeometry args={[0.022, 0.03, SIGN.post, 12]} />
      </mesh>
      <mesh position={[SIGN.w / 2 - 0.08, SIGN.post + 0.03, -0.03]} material={goldMat}>
        <sphereGeometry args={[0.04, 14, 10]} />
      </mesh>
      <mesh position={[SIGN.w / 2 - 0.08, 0.02, -0.03]} material={postMat}>
        <cylinderGeometry args={[0.06, 0.07, 0.04, 14]} />
      </mesh>
      <mesh geometry={plateGeo} position={[0, SIGN.y, 0]} material={postMat} castShadow />
      <mesh geometry={faceGeo} position={[0, SIGN.y, 0.0185]} material={face} />
      <mesh geometry={faceGeo} position={[0, SIGN.y, -0.0185]} rotation={[0, Math.PI, 0]} material={face} />
      <mesh geometry={ringGeo} position={[mx, SIGN.y, 0.03]} material={goldMat} />
      <mesh position={[mx, SIGN.y, 0.028]} material={portrait}>
        <circleGeometry args={[0.16, 40]} />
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
  const tintMat = useRef<THREE.MeshBasicMaterial>(null);
  const frameMat = useRef<THREE.MeshBasicMaterial>(null);
  // owner marking on the whole space: soft colour wash + a bold frame (clear from straight above too)
  const frameGeo = useMemo(() => {
    const o = new THREE.Shape();
    const hw = r.w / 2 - 0.015;
    const hd = r.d / 2 - 0.015;
    const b = 0.075;
    o.moveTo(-hw, -hd).lineTo(hw, -hd).lineTo(hw, hd).lineTo(-hw, hd).closePath();
    const h = new THREE.Path();
    h.moveTo(-hw + b, -hd + b).lineTo(-hw + b, hd - b).lineTo(hw - b, hd - b).lineTo(hw - b, -hd + b).closePath();
    o.holes.push(h);
    return new THREE.ShapeGeometry(o).rotateX(-Math.PI / 2);
  }, [r.w, r.d]);
  const tintGeo = useMemo(() => new THREE.PlaneGeometry(r.w - 0.03, r.d - 0.03).rotateX(-Math.PI / 2), [r.w, r.d]);
  useEffect(() => () => {
    frameGeo.dispose();
    tintGeo.dispose();
  }, [frameGeo, tintGeo]);
  const houses = useRef<(THREE.Group | null)[]>([]);
  const hotel = useRef<THREE.Group>(null);
  const sign = useRef<THREE.Group>(null);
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
          topMat.current.color.set(w.color);
          backMat.current.color.copy(tmpColor.set(w.color).multiplyScalar(0.32));
          tintMat.current?.color.set(w.color);
          frameMat.current?.color.set(w.color);
        }
      } else s.plaque.set(0, now);
    }
    if (w.color === s.shownColor) s.plaque.set(w.color ? 1 : 0, now);
    busy = s.plaque.update(now, speed) || busy || w.color !== s.shownColor;
    const pv = Math.max(0, s.plaque.value);
    if (plaque.current) {
      plaque.current.visible = pv > 0.001;
      plaque.current.scale.setScalar(pv);
    }
    // mortgage flip (lifts a little while turning)
    const ft = w.mortgaged ? 1 : 0;
    s.flip += (ft - s.flip) * (1 - Math.exp(-dt * 7 / speed));
    if (Math.abs(ft - s.flip) < 0.002) s.flip = ft;
    else busy = true;
    if (tintMat.current && frameMat.current) {
      // mortgaged: the wash fades to a faint grey-ish hint, the frame dims
      tintMat.current.opacity = pv * (0.26 - 0.18 * s.flip);
      frameMat.current.opacity = Math.min(1, pv) * (0.95 - 0.55 * s.flip);
    }
    if (flipGroup.current) {
      flipGroup.current.rotation.x = s.flip * Math.PI;
      flipGroup.current.position.y = 0.012 + Math.sin(s.flip * Math.PI) * 0.16;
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
        h.position.y = PRINT_Y + (1 - Math.min(1, p.value)) * 0.25 * (p.target ? 1 : 0);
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
      hotel.current.position.y = PRINT_Y + (1 - Math.min(1, s.hotel.value)) * 0.3 * (s.hotel.target ? 1 : 0);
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

  const plaqueZ = r.d / 2 - PLAQUE_INSET - PLAQUE_DEPTH / 2;
  return (
    <group position={[r.cx, 0, r.cz]} rotation={[0, r.yaw, 0]}>
      <mesh geometry={tintGeo} position={[0, PRINT_Y + 0.003, 0]} renderOrder={1}>
        <meshBasicMaterial ref={tintMat} color="#888" transparent opacity={0} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh geometry={frameGeo} position={[0, PRINT_Y + 0.004, 0]} renderOrder={2}>
        <meshBasicMaterial ref={frameMat} color="#888" transparent opacity={0} depthWrite={false} polygonOffset polygonOffsetFactor={-3} />
      </mesh>
      <group ref={plaque} position={[0, PRINT_Y, plaqueZ]} visible={false}>
        <group ref={flipGroup}>
          <mesh geometry={g.rim} position={[0, 0.004, 0]} material={goldMat} />
          <mesh geometry={g.plaque} position={[0, 0.011, 0]} castShadow>
            <meshStandardMaterial ref={topMat} color="#888" roughness={0.35} metalness={0.05} />
          </mesh>
          <mesh geometry={g.plaque} position={[0, -0.011, 0]}>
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
