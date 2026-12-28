// What makes Orakel's table a lived-in place: the crystal ball that takes on the colour of trump, candles between the
// seats, the tricks everyone has taken and the stones for what they said they would take.

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { CardFx } from './cardFx';

const VIEW = `varying vec3 n; varying vec3 e; varying vec3 w; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); w = normal; gl_Position = projectionMatrix * m; }`;
const BALL = `uniform vec3 col; uniform float t, lit; varying vec3 n; varying vec3 e; varying vec3 w;
  float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){
    float rim = pow(1. - max(dot(n, e), 0.), 2.4);
    vec3 p = w * 2.1 + vec3(0., -t * .22, 0.); float a = atan(w.x, w.z) + t * .25; p.xz = vec2(sin(a), cos(a)) * length(w.xz) * 2.1;
    float m = noise(p * 1.4 + noise(p * 2.2 + t * .15) * 1.6); m = smoothstep(.3, .85, m);
    vec3 c = mix(vec3(.02, .02, .09), col, m * (.75 + lit * .5)); c += col * pow(m, 4.) * (.9 + lit * 2.) + mix(col, vec3(1.), .6) * rim * (.75 + lit);
    vec3 l = normalize(vec3(-.35, .75, .55)); c += vec3(1., .95, .85) * pow(max(dot(reflect(-l, n), e), 0.), 60.) * 1.4;
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }`;

/** the crystal ball in the middle: mist in the colour of trump; every card that lands makes it flare up */
export function Orb({ top, color, fx }: { top: number; color: string; fx: CardFx }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color(color) }, t: { value: 0 }, lit: { value: 0 } }, vertexShader: VIEW, fragmentShader: BALL }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const light = useRef<THREE.PointLight>(null);
  const want = useMemo(() => new THREE.Color(color), [color]);
  const foot = useMemo(() => new THREE.LatheGeometry([[0.001, 0], [0.041, 0], [0.043, 0.004], [0.034, 0.009], [0.02, 0.014], [0.018, 0.02], [0.03, 0.027], [0.034, 0.034], [0.031, 0.036]].map(([x, y]) => new THREE.Vector2(x, y)), 48), []);
  useFrame((_, dt) => {
    const u = mat.uniforms;
    u.t!.value += dt * (1 + fx.dark * 5);
    u.col!.value.lerp(want, 1 - Math.exp(-dt * 2.6));
    const since = fx.time - fx.shock.t;
    const lit = Math.max(fx.dark * 1.3, since < 0.7 ? (1 - since / 0.7) * 0.9 : 0);
    u.lit!.value += (lit - u.lit!.value) * (1 - Math.exp(-dt * 10));
    if (light.current) {
      light.current.color.copy(u.col!.value);
      light.current.intensity = 0.16 + u.lit!.value * 0.7;
    }
  });
  return (
    <group position={[0, top - 0.001, 0]}>
      <mesh geometry={foot} castShadow>
        <meshStandardMaterial color="#c8923c" metalness={0.75} roughness={0.35} emissive="#4a2c08" emissiveIntensity={0.6} />
      </mesh>
      <mesh position-y={0.062} material={mat} castShadow>
        <sphereGeometry args={[0.039, 48, 32]} />
      </mesh>
      <pointLight ref={light} position-y={0.13} distance={0.9} decay={2} intensity={0.16} />
    </group>
  );
}

const flame = () =>
  new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec2 u; void main(){ u = uv; vec4 m = modelViewMatrix * vec4(0., 0., 0., 1.); vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz + vec3(0., .55, 0.)); vec3 side = normalize(cross(up, vec3(0., 0., 1.))); m.xyz += side * position.x + up * position.y; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform float t; varying vec2 u; void main(){ vec2 p = vec2((u.x - .5) * 2., u.y); p.x += sin(t * 7. + p.y * 5.) * .13 * p.y + sin(t * 11.3) * .05 * p.y; float w = .42 * sqrt(max(p.y, 0.)) * pow(max(1. - p.y, 0.), .8) * 1.7; float d = abs(p.x) / max(w, .001);
      float a = smoothstep(1., .45, d) * step(p.y, 1.); vec3 c = mix(vec3(1., .42, .08), vec3(1., .86, .45), smoothstep(.9, .2, d)); c = mix(c, vec3(1., .98, .85), smoothstep(.55, 0., d) * smoothstep(.8, .15, p.y)); float glow = exp(-dot(vec2(p.x, (p.y - .35) * 1.3), vec2(p.x, (p.y - .35) * 1.3)) * 5.) * .35 * smoothstep(1., .7, abs(p.x));
      gl_FragColor = vec4(c * a * 1.25 + vec3(1., .55, .2) * glow, a * .6);
      #include <colorspace_fragment>
    }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
let pool: THREE.CanvasTexture | null = null;
const warm = () => {
  if (pool) return pool;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,170,80,.75)');
  g.addColorStop(0.35, 'rgba(255,140,50,.28)');
  g.addColorStop(1, 'rgba(255,120,30,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return (pool = new THREE.CanvasTexture(c));
};

/** between the seats, but not in the two corners in front, where the hand and the trump seal are */
const places = (n: number) => (n === 3 ? [1.45, Math.PI, Math.PI * 2 - 1.45] : Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * Math.PI * 2).filter((a) => Math.cos(a) < 0.5));

/** three candles of different height on a small dish, between every two seats */
export function Candles({ seats, top }: { seats: number; top: number }) {
  const mats = useMemo(() => [flame(), flame(), flame()], []);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((_, dt) => {
    mats.forEach((m, i) => (m.uniforms.t!.value += dt * (0.9 + i * 0.13)));
    const t = mats[0]!.uniforms.t!.value;
    if (halo.current) halo.current.opacity = 0.6 + Math.sin(t * 7.1) * 0.05 + Math.sin(t * 12.7) * 0.04;
  });
  return (
    <group>
      {places(seats).map((a, i) => {
        return (
          <group key={i} position={[-Math.sin(a) * 0.7, top, Math.cos(a) * 0.7]} rotation-y={-a}>
            <mesh rotation-x={-Math.PI / 2} position-y={0.0004}>
              <planeGeometry args={[0.5, 0.5]} />
              <meshBasicMaterial ref={i ? undefined : halo} map={warm()} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.6} />
            </mesh>
            <mesh position-y={0.003} castShadow receiveShadow>
              <cylinderGeometry args={[0.052, 0.044, 0.006, 40]} />
              <meshStandardMaterial color="#b9822f" metalness={0.7} roughness={0.4} emissive="#3a2006" emissiveIntensity={0.6} />
            </mesh>
            {[[-0.016, 0.01, 0.062, 0.014], [0.019, 0.006, 0.043, 0.0155], [0.002, -0.019, 0.03, 0.013]].map(([x, z, h, r], k) => (
              <group key={k} position={[x!, 0.006, z!]}>
                <mesh position-y={h! / 2} castShadow>
                  <cylinderGeometry args={[r! * 0.96, r!, h!, 24]} />
                  <meshStandardMaterial color="#f3e2bd" roughness={0.6} emissive="#d9772a" emissiveIntensity={0.28} />
                </mesh>
                <mesh position={[0, h! + 0.017, 0]} material={mats[k]} renderOrder={7}>
                  <planeGeometry args={[0.03, 0.044]} />
                </mesh>
              </group>
            ))}
          </group>
        );
      })}
    </group>
  );
}

const EDGE = new THREE.MeshStandardMaterial({ color: '#e9dfc6', roughness: 0.8 });
/** the tricks somebody has taken, stacked crosswise */
export function Piles({ angle, mine, n, at, back }: { angle: number; mine: boolean; n: number; at: (a: number, mine: boolean, k: number) => { p: THREE.Vector3; q: THREE.Quaternion; s: number }; back: THREE.Texture }) {
  const face = useMemo(() => new THREE.MeshStandardMaterial({ map: back, roughness: 0.55 }), [back]);
  return (
    <group>
      {Array.from({ length: Math.max(0, n) }, (_, k) => {
        const o = at(angle, mine, k);
        return (
          <group key={k} position={o.p} quaternion={o.q} scale={o.s}>
            {/* the pose lies face down: its picture looks at the cloth */}
            <mesh material={EDGE} castShadow receiveShadow>
              <boxGeometry args={[0.061, 0.0022, 0.092]} />
            </mesh>
            <mesh material={face} rotation-x={Math.PI / 2} position-y={-0.0012} receiveShadow>
              <planeGeometry args={[0.0625, 0.09375]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

const STONE = new THREE.CylinderGeometry(0.0155, 0.0185, 0.009, 6);
const dull = new THREE.MeshStandardMaterial({ color: '#8d97dc', roughness: 0.4, emissive: '#3a45a0', emissiveIntensity: 0.5 });
const lit = new THREE.MeshStandardMaterial({ color: '#ffcf5c', roughness: 0.25, metalness: 0.3, emissive: '#ff9a1f', emissiveIntensity: 0.75 });
const over = new THREE.MeshStandardMaterial({ color: '#ff5a4a', roughness: 0.3, emissive: '#d11a10', emissiveIntensity: 0.8 });
/** one stone for each trick announced; it lights up when the trick is taken, one too many is red */
export function BidStones({ angle, mine, bid, won, top }: { angle: number; mine: boolean; bid: number | null; won: number; top: number }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const n = bid === null ? 0 : Math.max(bid, won);
  useFrame((_, dt) => {
    refs.current.forEach((o) => o && o.scale.setScalar(o.scale.x + (1 - o.scale.x) * (1 - Math.exp(-dt * 9))));
  });
  const r = mine ? 0.3 : 0.45;
  const row = Math.min(n, 7);
  return (
    <group>
      {Array.from({ length: n }, (_, k) => {
        const line = Math.floor(k / 7);
        const x = ((k % 7) - (Math.min(row, n - line * 7) - 1) / 2) * 0.043 - (mine ? 0.4 : 0);
        const q = r + line * 0.038;
        return <mesh key={`${k}:${k < won ? (k >= bid! ? 'o' : 'w') : ''}`} ref={(o) => void (refs.current[k] = o)} geometry={STONE} material={k < won ? (k >= bid! ? over : lit) : dull} scale={k < won ? 2 : 0.4} position={[-Math.sin(angle) * q + Math.cos(angle) * x, top + 0.0035, Math.cos(angle) * q + Math.sin(angle) * x]} rotation-y={-angle} castShadow />;
      })}
    </group>
  );
}
