// Farbblitz table indicators (additive light, flat on the felt). Two jobs:
//  - which way play goes: a few arrows with a short trailing line glide slowly round the piles, in the colour in play
//  - whose turn it is: a thin rim light with a gem at the table edge in front of that seat
// The arrows live in a plane that mirrors when the direction changes, so a reverse flips them smoothly.

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const TAU = Math.PI * 2;
const add = () => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const o = new THREE.Object3D();
const c = new THREE.Color();
const wrap = (x: number) => ((x % TAU) + TAU) % TAU;

let softTex: THREE.CanvasTexture | null = null;
/** a soft round blob, for the glow behind the gem */
function soft(): THREE.CanvasTexture {
  if (softTex) return softTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const x = cv.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  softTex = new THREE.CanvasTexture(cv);
  softTex.colorSpace = THREE.SRGBColorSpace;
  return softTex;
}

/** a colour that eases to its target */
function useEased(hex: string) {
  const cur = useRef(new THREE.Color(hex));
  const want = useMemo(() => new THREE.Color(hex), [hex]);
  return { cur, want };
}

function chevron(w: number, h: number, tip: number, notch: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w, -h);
  s.lineTo(0, -h);
  s.lineTo(tip, 0);
  s.lineTo(0, h);
  s.lineTo(-w, h);
  s.lineTo(notch, 0);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

/** the plane the ring lives in: local +x/+y flat on the felt, angles run the way play goes (mirrors when the direction changes) */
function RingFrame({ dir, feltY, children }: { dir: 1 | -1; feltY: number; children: React.ReactNode }) {
  const flip = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const f = flip.current;
    if (!f) return;
    const want = dir === 1 ? -1 : 1;
    f.scale.z += (want - f.scale.z) * Math.min(1, dt * 5);
  });
  return (
    <group position={[0, feltY + 0.003, 0]}>
      <group ref={flip} scale={[1, 1, dir === 1 ? -1 : 1]}>
        <group rotation={[-Math.PI / 2, 0, 0]}>{children}</group>
      </group>
    </group>
  );
}

/** the plane of the active seat's edge: an arc centred on local +x that turns to face seat k */
function TurnFrame({ k, n, feltY, children }: { k: number; n: number; feltY: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const targetRef = useRef(0);
  targetRef.current = -(k * TAU) / n;
  useLayoutEffect(() => {
    if (g.current) g.current.rotation.y = targetRef.current;
  }, []);
  useFrame((_, dt) => {
    const grp = g.current;
    if (!grp) return;
    let d = targetRef.current - grp.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    grp.rotation.y += d * (1 - Math.exp(-dt * 6));
  });
  return (
    <group ref={g} position={[0, feltY + 0.002, 0]}>
      <group rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>{children}</group>
    </group>
  );
}

/** 0..1, jumps to 1 when `key` changes and falls off: a little swell when the turn moves on */
function useSwell(key: unknown) {
  const s = useRef(0);
  useEffect(() => void (s.current = 1), [key]);
  return s;
}

// ---------- direction: arrows with a short tail line ----------
const RING_R = 0.33;
const ARROWS = 6;
/** radians per second: slow and calm */
const SPEED = 0.22;
/** the line behind each arrow: a few thin pieces that fade out */
const TAIL = 6;
const TAIL_START = 0.05;
const TAIL_STEP = 0.02;
const arrowGeo = chevron(0.011, 0.015, 0.016, 0.004);
const tailGeo = new THREE.PlaneGeometry(0.0078, 0.0026);

function Arrows({ color }: { color: string }) {
  const heads = useRef<THREE.InstancedMesh>(null);
  const tails = useRef<THREE.InstancedMesh>(null);
  const headMat = useMemo(add, []);
  const tailMat = useMemo(add, []);
  useEffect(
    () => () => {
      headMat.dispose();
      tailMat.dispose();
    },
    [headMat, tailMat],
  );
  const { cur, want } = useEased(color);
  useFrame((state, dt) => {
    const hm = heads.current;
    const tm = tails.current;
    if (!hm || !tm) return;
    cur.current.lerp(want, Math.min(1, dt * 4));
    const t = state.clock.elapsedTime;
    for (let i = 0; i < ARROWS; i++) {
      const a = wrap(t * SPEED + (i * TAU) / ARROWS);
      o.position.set(Math.cos(a) * RING_R, Math.sin(a) * RING_R, 0.0006);
      o.rotation.set(0, 0, a + Math.PI / 2);
      o.scale.setScalar(1.35);
      o.updateMatrix();
      hm.setMatrixAt(i, o.matrix);
      hm.setColorAt(i, c.copy(cur.current).multiplyScalar(1.1));
      for (let s = 0; s < TAIL; s++) {
        const b = a - TAIL_START - s * TAIL_STEP;
        o.position.set(Math.cos(b) * RING_R, Math.sin(b) * RING_R, 0.0004);
        o.rotation.set(0, 0, b + Math.PI / 2);
        o.scale.setScalar(1);
        o.updateMatrix();
        tm.setMatrixAt(i * TAIL + s, o.matrix);
        tm.setColorAt(i * TAIL + s, c.copy(cur.current).multiplyScalar(0.8 * (1 - s / TAIL) ** 1.4));
      }
    }
    for (const m of [hm, tm]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  });
  return (
    <>
      <instancedMesh ref={tails} args={[tailGeo, tailMat, ARROWS * TAIL]} frustumCulled={false} />
      <instancedMesh ref={heads} args={[arrowGeo, headMat, ARROWS]} frustumCulled={false} />
    </>
  );
}

// ---------- turn: rim light + gem ----------
const RIM_R = 0.665;
const RIM_N = 34;
const RIM_HALF = 0.62;
const rimGeo = new THREE.PlaneGeometry(0.04, 0.009);
const gemGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0.02, 0);
  s.lineTo(0, 0.0105);
  s.lineTo(-0.02, 0);
  s.lineTo(0, -0.0105);
  s.closePath();
  return new THREE.ShapeGeometry(s);
})();
const haloGeo = new THREE.CircleGeometry(0.085, 32);

function RimLight({ k, color }: { k: number; color: string }) {
  const rim = useRef<THREE.InstancedMesh>(null);
  const gem = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const rimMat = useMemo(add, []);
  const gemMat = useMemo(add, []);
  const haloMat = useMemo(() => {
    const m = add();
    m.map = soft();
    return m;
  }, []);
  useEffect(
    () => () => {
      [rimMat, gemMat, haloMat].forEach((m) => m.dispose());
    },
    [rimMat, gemMat, haloMat],
  );
  const { cur, want } = useEased(color);
  const swell = useSwell(k);
  useFrame((state, dt) => {
    const rm = rim.current;
    if (!rm) return;
    cur.current.lerp(want, Math.min(1, dt * 5));
    swell.current = Math.max(0, swell.current - dt * 1.5);
    const t = state.clock.elapsedTime;
    const breathe = 0.78 + 0.22 * Math.sin(t * 2.4);
    for (let i = 0; i < RIM_N; i++) {
      const u = (i / (RIM_N - 1)) * 2 - 1;
      const a = u * RIM_HALF;
      const fall = Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.4), 1.2);
      const flow = 0.65 + 0.35 * Math.sin(Math.abs(u) * 9 - t * 4.5);
      o.position.set(Math.cos(a) * RIM_R, Math.sin(a) * RIM_R, 0);
      o.rotation.set(0, 0, a + Math.PI / 2);
      o.scale.set(1, 0.4 + 0.6 * fall, 1);
      o.updateMatrix();
      rm.setMatrixAt(i, o.matrix);
      rm.setColorAt(i, c.copy(cur.current).multiplyScalar(fall * flow * breathe * 1.25 + fall * swell.current * 0.9));
    }
    rm.instanceMatrix.needsUpdate = true;
    if (rm.instanceColor) rm.instanceColor.needsUpdate = true;
    if (gem.current) {
      gem.current.scale.setScalar(1 + 0.12 * Math.sin(t * 3.2) + swell.current * 0.5);
      gemMat.color.copy(cur.current).lerp(c.set('#ffffff'), 0.5).multiplyScalar(1.5);
    }
    if (halo.current) {
      halo.current.scale.setScalar(0.9 + 0.2 * Math.sin(t * 2.4) + swell.current * 0.6);
      haloMat.color.copy(cur.current).multiplyScalar(0.5 * breathe + swell.current * 0.6);
    }
  });
  return (
    <>
      <mesh ref={halo} geometry={haloGeo} material={haloMat} position={[RIM_R - 0.05, 0, 0]} />
      <instancedMesh ref={rim} args={[rimGeo, rimMat, RIM_N]} frustumCulled={false} />
      <mesh ref={gem} geometry={gemGeo} material={gemMat} position={[RIM_R - 0.05, 0, 0.0006]} />
    </>
  );
}

// ---------- both together ----------
export interface TableIndicatorsProps {
  feltY: number;
  dir: 1 | -1;
  /** the colour in play */
  ringColor: string;
  /** players at the table */
  n: number;
  /** seat (relative to me, 0 = me) whose turn it is, null when nobody's */
  current: number | null;
  currentColor: string;
}

export function TableIndicators(p: TableIndicatorsProps) {
  return (
    <>
      <RingFrame dir={p.dir} feltY={p.feltY}>
        <Arrows color={p.ringColor} />
      </RingFrame>
      {p.current !== null && (
        <TurnFrame k={p.current} n={p.n} feltY={p.feltY}>
          <RimLight k={p.current} color={p.currentColor} />
        </TurnFrame>
      )}
    </>
  );
}
