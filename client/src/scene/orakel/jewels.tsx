// The small precious things on Orakel's table: the stones for the tricks everyone has announced, cut like gems and set in
// brass, and the medals with the sky signs at the seats.

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { orSound } from '../../audio/orakelSound';
import { SIGN_COLOR } from '../../ui/orakel/OrIcons';
import { medallion } from './cardArt';

const TAU = Math.PI * 2;
const rooms = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/** something for brass to mirror; the rest of the tower keeps its own light */
export function mirrorRoom(gl: THREE.WebGLRenderer): THREE.Texture {
  let t = rooms.get(gl);
  if (!t) {
    const maker = new THREE.PMREMGenerator(gl);
    t = maker.fromScene(new RoomEnvironment(), 0.04).texture;
    maker.dispose();
    rooms.set(gl, t);
  }
  return t;
}
const lathe = (pts: number[][], n: number) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const plain = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map(plain))!;
/** `n` copies of a small thing in a circle */
const around = (n: number, r: number, y: number, make: (i: number) => THREE.BufferGeometry, from = 0) => Array.from({ length: n }, (_, i) => make(i).translate(r, y, 0).rotateY(from + (i / n) * TAU));

/** soft light on the cloth */
const HALO = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const FLAT = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

// ---------- the stones ----------
/** eight sides: a flat top, kites and triangles around it, a slim girdle */
const GEM = (() => {
  const p = (r: number, y: number, a: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  const tri: THREE.Vector3[] = [];
  const n = 8;
  const s = TAU / n;
  for (let i = 0; i < n; i++) {
    const a = i * s;
    const top = p(0.0082, 0.0132, a);
    const next = p(0.0082, 0.0132, a + s);
    const mid = p(0.0118, 0.0104, a + s / 2);
    const last = p(0.0118, 0.0104, a - s / 2);
    const g0 = p(0.0142, 0.0066, a);
    const g1 = p(0.0142, 0.0066, a + s);
    const gm = p(0.0142, 0.0066, a + s / 2);
    const b0 = p(0.0142, 0.0052, a);
    const bm = p(0.0142, 0.0052, a + s / 2);
    const b1 = p(0.0142, 0.0052, a + s);
    const low = p(0.0001, 0.001, a);
    tri.push(p(0, 0.0132, 0), next, top, top, next, mid, top, mid, g0, top, g0, last, mid, gm, g0, mid, g1, gm);
    tri.push(g0, gm, b0, gm, bm, b0, gm, g1, bm, g1, b1, bm, b0, bm, low, bm, b1, low);
  }
  return new THREE.BufferGeometry().setFromPoints(tri);
})();
const SETTING = (() => {
  const foot = lathe([[0.001, 0], [0.0186, 0], [0.0192, 0.0011], [0.0184, 0.0024], [0.0168, 0.003], [0.0163, 0.0046], [0.0152, 0.0056], [0.0142, 0.0052], [0.0136, 0.003], [0.001, 0.002]], 40);
  const pearls = around(20, 0.0181, 0.0026, () => new THREE.SphereGeometry(0.00105, 6, 5));
  const claws = around(4, 0.0143, 0.0064, () => new THREE.CapsuleGeometry(0.00115, 0.0032, 3, 7).rotateZ(0.5), TAU / 16);
  return merge([foot, ...pearls, ...claws]);
})();
const GEM_V = `varying vec3 v; varying vec3 o; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); v = m.xyz; o = position; gl_Position = projectionMatrix * m; }`;
// every facet shows another piece of the inside, and the inside changes with the angle I look from
const GEM_F = `varying vec3 v; varying vec3 o; uniform vec3 deep, col, fire; uniform float on, t, seed, flash;
  float h(vec3 p){ p = fract(p * vec3(12.98, 78.23, 37.72)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
  void main(){
    vec3 n = normalize(cross(dFdx(v), dFdy(v))); vec3 e = normalize(-v); if (dot(n, e) < 0.) n = -n; vec3 r = refract(-e, n, .62);
    vec3 q = o * 105. + r * 1.7; float a = abs(fract(q.x * .5 + q.y * .32 + seed) - .5) * 2., b = abs(fract(q.z * .5 - q.y * .27 + seed * 1.7) - .5) * 2.; float in_ = smoothstep(.25, .95, a) * .55 + smoothstep(.35, 1., b) * .45;
    float facet = h(floor(n * 7. + 3.)); vec3 c = mix(deep, col, in_ * .75 + facet * .25);
    float heart = exp(-dot(o.xz, o.xz) * 15000.); float breath = .88 + .12 * sin(t * 2.1 + seed * 9.);
    c = mix(c, mix(col * (.34 + facet * .5), mix(col, fire, .45), in_), on * .85) + fire * heart * in_ * on * .35 * breath;
    vec3 l = normalize(vec3(-.35, .8, .6)), k = normalize(vec3(.5, .7, .2)); float s = pow(max(dot(reflect(-l, n), e), 0.), 26.) + .5 * pow(max(dot(reflect(-k, n), e), 0.), 40.);
    float tw = pow(max(0., sin(t * 1.3 + facet * 40. + seed * 20.)), 24.) * .5;
    c += (vec3(1.) * s * .75 + mix(col, vec3(1.), .6) * (pow(1. - max(dot(n, e), 0.), 3.) * .4 + tw * (.25 + on * .5))) + fire * flash;
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }`;
const LOOK = [
  { deep: '#0b1040', col: '#4d63d8', fire: '#a9b8ff', on: 0 },
  { deep: '#5a1f02', col: '#f58a12', fire: '#ffe08a', on: 1 },
  { deep: '#3c0208', col: '#e0243a', fire: '#ff9a7a', on: 0.8 },
] as const;

/** 0 announced, 1 taken, 2 one too many */
function Stone({ at, turn, state, wait, loud }: { loud: number; at: [number, number, number]; turn: number; state: 0 | 1 | 2; wait: number }) {
  const { gl } = useThree();
  const g = useRef<THREE.Group>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const seed = useMemo(() => Math.abs(Math.sin(at[0] * 91.7 + at[2] * 47.3)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const gem = useMemo(() => new THREE.ShaderMaterial({ uniforms: { deep: { value: new THREE.Color(LOOK[state].deep) }, col: { value: new THREE.Color(LOOK[state].col) }, fire: { value: new THREE.Color(LOOK[state].fire) }, on: { value: 0 }, flash: { value: 0 }, t: { value: 0 }, seed: { value: seed } }, vertexShader: GEM_V, fragmentShader: GEM_F }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => gem.dispose(), [gem]);
  const born = useRef(-wait);
  const lies = useRef(false);
  const hop = useRef(9);
  const was = useRef(state);
  const want = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    const d = Math.min(dt, 0.05);
    born.current += d;
    hop.current += d;
    if (was.current !== state) {
      was.current = state;
      hop.current = 0;
    }
    // set down on the cloth one after another; a taken one leaps up once and turns
    const b = Math.min(1, Math.max(0, born.current / 0.42));
    const j = Math.min(1, hop.current / 0.62);
    o.visible = b > 0;
    if (b > 0.8 && !lies.current) {
      lies.current = true;
      orSound('stein', loud, at[0]);
    }
    o.position.set(at[0], at[1] + (1 - b) ** 2 * 0.07 + Math.sin(Math.PI * j) * 0.03, at[2]);
    o.rotation.y = turn + seed * 0.8 + (1 - (1 - j) ** 3) * Math.PI;
    o.scale.setScalar(0.6 + 0.4 * (1 - (1 - b) ** 3));
    const u = gem.uniforms;
    const f = 1 - Math.exp(-d * 7);
    const l = LOOK[state];
    u.t!.value += d;
    for (const k of ['deep', 'col', 'fire'] as const) u[k]!.value.lerp(want.set(l[k]), f);
    u.on!.value += (l.on - u.on!.value) * f;
    u.flash!.value = hop.current < 0.7 ? (1 - hop.current / 0.7) ** 2 * 0.7 : 0;
    if (halo.current) {
      halo.current.color.copy(u.col!.value);
      halo.current.opacity = u.on!.value * 0.34 + u.flash!.value * 0.5;
    }
  });
  const room = mirrorRoom(gl);
  return (
    <group>
      <group ref={g} visible={false}>
        <mesh geometry={SETTING} castShadow receiveShadow>
          <meshStandardMaterial color="#c9974a" metalness={1} roughness={0.32} envMap={room} envMapIntensity={0.75} />
        </mesh>
        <mesh geometry={GEM} material={gem} castShadow />
      </group>
      <mesh geometry={FLAT} position={[at[0], at[1] + 0.0006, at[2]]} scale={0.082}>
        <meshBasicMaterial ref={halo} map={HALO} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** one stone for each trick announced; it lights up when the trick is taken, one too many is red */
export function BidStones({ angle, mine, bid, won, top, clear }: { angle: number; mine: boolean; bid: number | null; won: number; top: number; /** where the pile of cards lies: no stone on top of it */ clear: THREE.Vector3 }) {
  const n = bid === null ? 0 : Math.max(bid, won);
  // mine lie in short rows between my neighbour's medal and my hand
  const r = mine ? 0.37 : 0.44;
  const wide = mine ? 4 : 7;
  const row = Math.min(n, wide);
  const spot = (x: number, q: number): [number, number, number] => [-Math.sin(angle) * q + Math.cos(angle) * x, top, Math.cos(angle) * q + Math.sin(angle) * x];
  // the row moves sideways as far as it takes to pass the pile
  const free = (d: number) => Array.from({ length: row }, (_, k) => spot((k - (row - 1) / 2) * 0.045 + d, r)).every(([x, , z]) => Math.hypot(x - clear.x, z - clear.z) > 0.125);
  let aside = 0;
  if (!mine) for (let d = 0; d <= 0.3; d += 0.02) {
    const to = [d, -d].find(free);
    if (to === undefined) continue;
    aside = to;
    break;
  }
  return (
    <group>
      {Array.from({ length: n }, (_, k) => {
        const line = Math.floor(k / wide);
        const x = ((k % wide) - (Math.min(row, n - line * wide) - 1) / 2) * 0.045 - (mine ? 0.355 : 0) + aside;
        const q = r + line * (mine ? 0.042 : -0.042);
        return <Stone key={k} at={spot(x, q)} turn={-angle} state={k < won ? (k >= bid! ? 2 : 1) : 0} wait={k * 0.08} loud={mine ? 0.9 : 0.35} />;
      })}
    </group>
  );
}

// ---------- the medals at the seats ----------
/** a coin's rim: a step, a rope of small pearls, four points for the sky's directions */
const RIM = (() => {
  const ring = lathe([[0.0508, 0], [0.0502, 0.0028], [0.0484, 0.0042], [0.0462, 0.0036], [0.0448, 0.0036], [0.0432, 0.0046], [0.0412, 0.0038], [0.0402, 0.0016]], 72);
  const pearls = around(48, 0.0455, 0.0038, () => new THREE.SphereGeometry(0.0011, 6, 5));
  const points = around(4, 0.0515, 0.0012, () => new THREE.OctahedronGeometry(0.0062, 0).scale(1.25, 0.32, 0.6));
  return merge([ring, ...pearls, ...points]);
})();
/** slightly domed enamel; the picture is laid over it from above */
const DOME = (() => {
  const g = lathe(Array.from({ length: 9 }, (_, i) => [0.0001 + (1 - i / 8) * 0.041, 0.0034 - (1 - i / 8) ** 2 * 0.0016]), 56);
  const p = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.082, 0.5 - p.getZ(i) / 0.082);
  return g;
})();
/** who deals: a small brass star beside the medal */
const DEALER = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? 0.0066 : i % 4 ? 0.0105 : 0.0165;
    const a = (i / 16) * TAU;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(r, 0);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.001, bevelSegments: 2 }).rotateX(-Math.PI / 2);
})();

/** the sky sign of a player in enamel and brass; a quiet light wakes around it while that player is up */
export function Medal({ sign, at, side, active, dealer }: { sign: string; at: THREE.Vector3; side: THREE.Vector3; active: boolean; dealer: boolean }) {
  const { gl } = useThree();
  const map = useMemo(() => medallion(sign), [sign]);
  const relief = useMemo(() => medallion(sign, true), [sign]);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const enamel = useRef<THREE.MeshPhysicalMaterial>(null);
  const v = useRef(0);
  useFrame(({ clock }, dt) => {
    v.current += ((active ? 1 : 0) - v.current) * (1 - Math.exp(-dt * 5));
    const b = v.current * (0.82 + 0.18 * Math.sin(clock.elapsedTime * 2.6));
    if (glow.current) glow.current.opacity = b * 0.62;
    if (enamel.current) enamel.current.emissiveIntensity = 0.22 + b * 0.5;
  });
  const room = mirrorRoom(gl);
  return (
    <group position={at}>
      <mesh geometry={FLAT} position-y={0.0004} scale={0.19}>
        <meshBasicMaterial ref={glow} map={HALO} color={SIGN_COLOR[sign] ?? '#ffe2a0'} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh geometry={RIM} castShadow receiveShadow>
        <meshStandardMaterial color="#b98a45" metalness={1} roughness={0.38} envMap={room} envMapIntensity={0.6} />
      </mesh>
      <mesh geometry={DOME} receiveShadow>
        <meshPhysicalMaterial ref={enamel} map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={0.22} bumpMap={relief} bumpScale={3} roughness={0.34} envMap={room} envMapIntensity={0.3} clearcoat={0.6} clearcoatRoughness={0.2} />
      </mesh>
      {dealer && (
        <mesh geometry={DEALER} position={[side.x * 0.078, 0.001, side.z * 0.078]} castShadow>
          <meshStandardMaterial color="#e0b060" metalness={1} roughness={0.28} envMap={room} envMapIntensity={0.8} />
        </mesh>
      )}
    </group>
  );
}
