// What the tables of Hoppelstumpf that are made here (gorge, brook) are built from: paint, plants, rock and water.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Steps } from '../bites';
import { fir, LEAVES, lump, shrub, type Tones } from '../grow';

export type P2 = [number, number];
export type P3 = [number, number, number];
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export const TABLE = 0.522;

let seed = 5;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const between = (a: number, b: number) => a + rnd() * (b - a);
export const pick = <X,>(list: X[]) => list[Math.floor(rnd() * list.length)]!;
export const mix = THREE.MathUtils.lerp;
export const ramp = THREE.MathUtils.smoothstep;

export const reseed = (n: number) => void (seed = n);

// ---------- kit: everything of one colour scheme becomes one mesh ----------

export function paint(g: THREE.BufferGeometry, color: string, jitter = 0, sway?: (x: number, z: number) => number) {
  const h = g.index ? g.toNonIndexed() : g;
  const p = h.getAttribute('position');
  const c = new Float32Array(p.count * 3);
  const t = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    t.set(color).multiplyScalar(1 + between(-jitter, jitter));
    for (let q = 0; q < 3; q++) c.set([t.r, t.g, t.b], (i + q) * 3);
  }
  h.setAttribute('color', new THREE.BufferAttribute(c, 3));
  h.deleteAttribute('uv');
  h.deleteAttribute('normal');
  h.deleteAttribute('local');
  if (sway) h.setAttribute('sway', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => sway(p.getX(i), p.getZ(i))), 1));
  return h;
}
export const place = (g: THREE.BufferGeometry, [x, y, z]: P3, ry = 0, rx = 0, rz = 0) =>
  g.setAttribute('local', g.getAttribute('position').clone()).applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)));
/** painted colours that keep a little light of their own: the lamp hangs right above and leaves the cliffs dark */
export function flat(more?: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, flatShading: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.36;');
    more?.(s);
  };
  m.customProgramCacheKey = () => `gorge${more ? ' bridge' : ''}`;
  return m;
}
export function solid(parts: THREE.BufferGeometry[], material: THREE.Material = flat()) {
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, material);
  o.castShadow = o.receiveShadow = true;
  return o;
}
export const tube = (points: THREE.Vector3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(6, points.length * 2), r, 5);

/** triangles with a colour each */
export class Skin {
  private pos: number[] = [];
  private col: number[] = [];
  private t = new THREE.Color();
  tri(a: P3, b: P3, c: P3, color: string, jitter = 0.06) {
    this.pos.push(...a, ...b, ...c);
    this.t.set(color).multiplyScalar(1 + between(-jitter, jitter));
    for (let q = 0; q < 3; q++) this.col.push(this.t.r, this.t.g, this.t.b);
  }
  quad(a: P3, b: P3, c: P3, d: P3, color: string, jitter?: number) {
    this.tri(a, b, c, color, jitter);
    this.tri(b, d, c, color, jitter);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
      return g;
  }
}

export function canvas(size: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function pawPrint(c: CanvasRenderingContext2D, color: string, light: string) {
  for (const [ink, dy] of [[light, 3], [color, 0]] as const) {
    c.fillStyle = ink;
    c.beginPath();
    c.ellipse(128, 156 + dy, 42, 34, 0, 0, TAU);
    for (const [x, y] of [[70, 112], [106, 80], [150, 80], [186, 112]] as const) {
      c.moveTo(x + 17, y + dy);
      c.ellipse(x, y + dy, 17, 23, 0, 0, TAU);
    }
    c.fill();
  }
}
/** distance from (x, z) to the line through the points */
export function away(points: P2[], x: number, z: number) {
  let best = 9;
  points.forEach((a, i) => {
    const b = points[Math.min(points.length - 1, i + 1)]!;
    const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
    const u = l ? THREE.MathUtils.clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l, 0, 1) : 0;
    best = Math.min(best, Math.hypot(x - a[0] - u * (b[0] - a[0]), z - a[1] - u * (b[1] - a[1])));
  });
  return best;
}
export interface Ring {
  cx: number;
  cz: number;
  edge: P2[];
}
export function outline(points: P2[], r: number, n: number, ragged = 0.06): Ring {
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
  const cz = points.reduce((s, p) => s + p[1], 0) / points.length;
  const edge = Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * TAU;
    let q = 0.3;
    while (q > 0.004 && away(points, cx + q * Math.cos(a), cz + q * Math.sin(a)) > r) q -= 0.001;
    q *= 1 + between(-ragged, ragged);
    return [q * Math.cos(a), q * Math.sin(a)];
  });
  return { cx, cz, edge };
}
// the same layers run through every rock at the same height
export const LAYERS = ['#8f5230', '#b06a3c', '#d49357', '#c17c45', '#e3aa6b', '#b87240', '#d99a5c', '#a7623a', '#cf8c50', '#e6b176'];
export const layer = (y: number) => LAYERS[THREE.MathUtils.euclideanModulo(Math.floor((y - TABLE) / 0.0165), LAYERS.length)]!;
/** a rock pillar with ledges, buttresses and turf hanging over its edge */
export function cliff(ring: Ring, top: number, foot: number) {
  const s = new Skin();
  const n = ring.edge.length;
  const rows = Math.max(4, Math.round((top - 0.014 - foot) / 0.0165));
  const buttress = ring.edge.map((_, i) => 0.05 * Math.sin(i * 1.9 + ring.cx * 40) + between(-0.05, 0.05));
  const ledge = Array.from({ length: rows + 1 }, (_, l) => (l % 3 === 1 ? 0.07 : l % 3 === 2 ? -0.02 : 0));
  const wall = Array.from({ length: rows + 1 }, (_, l) => {
    const u = l / rows;
    return ring.edge.map(([x, z], i): P3 => {
      const k = 0.93 + 0.2 * u * u + ledge[l]! + buttress[i]! * (0.35 + u) + between(-0.02, 0.02);
      return [ring.cx + x * k, mix(top - 0.01, foot, u) + (l && l < rows ? between(-0.003, 0.003) : 0), ring.cz + z * k];
    });
  });
  for (let l = 0; l < rows; l++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      s.quad(wall[l]![i]!, wall[l]![j]!, wall[l + 1]![i]!, wall[l + 1]![j]!, layer((wall[l]![i]![1] + wall[l + 1]![i]![1]) / 2), 0.09);
    }
  // turf: a soft crown, a light rim, and a ragged fringe over the rock
  const loop = (k: number, y: (i: number) => number) => ring.edge.map(([x, z], i): P3 => [ring.cx + x * k, y(i), ring.cz + z * k]);
  const inner = loop(0.55, () => top);
  const rim = loop(0.95, () => top);
  const lip = loop(1.05, () => top - 0.0045);
  const fringe = loop(1.03, (i) => top - (i % 2 ? 0.011 : 0.021) - between(0, 0.005));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    s.tri([ring.cx, top, ring.cz], inner[j]!, inner[i]!, '#8fcb4c', 0.03);
    s.quad(inner[i]!, inner[j]!, rim[i]!, rim[j]!, '#86c445', 0.045);
    s.quad(rim[i]!, rim[j]!, lip[i]!, lip[j]!, '#a3d95c', 0.05);
    s.quad(lip[i]!, lip[j]!, fringe[i]!, fringe[j]!, '#5f9f31', 0.09);
  }
  return { geometry: s.geometry(), wall };
}
export const SAND: Tones = ['#8a4f2c', '#a9663a', '#c98a52', '#dea669', '#efc286'];

// ---------- water ----------

export const NOISE = `
float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 q){return noise(q)*.6+noise(q*2.1+7.)*.4;}`;
export const OUT = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export interface Clock {
  time: { value: number };
}
/** the river: it runs from the pool under the fall to the gap in the bank, and foams along every rock */
export function river(clock: Clock, rocks: THREE.Vector4[], pool: THREE.Vector2, gap: THREE.Vector2) {
  return new THREE.ShaderMaterial({
    uniforms: { time: clock.time, rocks: { value: rocks }, pool: { value: pool }, gap: { value: gap } },
    vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float time; uniform vec4 rocks[${rocks.length}]; uniform vec2 pool, gap; varying vec2 p;${NOISE}
float seg(vec2 q, vec4 s){ vec2 b=s.zw-s.xy; return length(q-s.xy-b*clamp(dot(q-s.xy,b)/max(dot(b,b),1e-6),0.,1.)); }
float pattern(vec2 q){ vec2 warp=vec2(noise(q*14.+3.),noise(q*14.+11.)); return fbm(q*30.+warp*2.6); }
void main(){
  float d=1.; for(int i=0;i<${rocks.length};i++) d=min(d, seg(p,rocks[i])-(i<8?.05:i==8?.068:.017));
  float r=length(p);
  vec2 spin=vec2(-p.y,p.x)/max(r,.02), away=normalize(p-pool+1e-4), home=normalize(gap-p+1e-4);
  float near=exp(-length(p-pool)*14.), pull=exp(-length(p-gap)*9.);
  vec2 flow=normalize(spin*.75+away*near*2.+home*(.25+2.5*pull));
  float speed=.03+.05*pull+.03*near, a=fract(time*.5), b=fract(time*.5+.5);
  float w=mix(pattern(p-flow*speed*a*2.), pattern(p+.31-flow*speed*b*2.), abs(a*2.-1.));
  vec3 c=mix(vec3(.02,.23,.36),vec3(.05,.47,.60),smoothstep(.25,.7,w));
  c=mix(c,vec3(.16,.68,.72),smoothstep(.035,.0,d)*.75+smoothstep(.355,.39,r)*.6);
  c=mix(c,vec3(.62,.92,.94),smoothstep(.63,.70,w)*.55);
  float edge=min(d,.392-r), ring=sin((edge+w*.012)*420.-time*1.6);
  float foam=smoothstep(.0065,.003,edge+(w-.5)*.008)+smoothstep(.55,.9,ring)*smoothstep(.028,.004,edge)*.5;
  float q=length(p-pool), splash=smoothstep(.03,.012,q+(w-.5)*.02)+smoothstep(.6,.95,sin(q*300.-time*9.))*smoothstep(.075,.02,q)*.6;
  c=mix(c,vec3(.93,.99,1.),clamp(foam+splash,0.,1.)*.92);
  gl_FragColor=vec4(c,1.);${OUT}`,
  });
}
/** a sheet of falling water along a path: streaks that race down, a foaming lip and a torn lower edge */
export function cascade(clock: Clock, path: THREE.Vector3[], width: (u: number) => number, across: THREE.Vector3, front: THREE.Vector3, length: number) {
  const curve = new THREE.CatmullRomCurve3(path);
  const g = new THREE.PlaneGeometry(1, 1, 8, 40);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const u = 1 - uv.getY(i);
    const s = uv.getX(i) * 2 - 1;
    const p = curve.getPointAt(u).addScaledVector(across, (s * width(u)) / 2).addScaledVector(front, 0.007 * (1 - s * s) * ramp(u, 0.15, 0.5));
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  return new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: { time: clock.time, size: { value: length } },
      vertexShader: 'varying vec2 u; void main(){ u=vec2(uv.x,1.-uv.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float time,size; varying vec2 u;${NOISE}
void main(){
  float run=sqrt(u.y+.03)*size*15.-time*2.2;
  float a=fbm(vec2(u.x*15.,run)), b=noise(vec2(u.x*34.+3.,run*1.3));
  vec3 c=mix(vec3(.10,.52,.68),vec3(.36,.80,.88),smoothstep(.25,.6,a));
  c=mix(c,vec3(.95,1.,1.),clamp(smoothstep(.52,.68,a)*.85+smoothstep(.72,.85,b)*.6+smoothstep(.72,1.,u.y)*.8+smoothstep(.09,.0,abs(u.y-.2))*.45,0.,1.));
  float side=min(u.x,1.-u.x)+(a-.5)*.12*smoothstep(.1,.5,u.y);
  float alpha=smoothstep(.0,.07,side)*smoothstep(.0,.02,u.y)*smoothstep(1.,.93,u.y+(b-.5)*.1);
  gl_FragColor=vec4(c,alpha*.97);${OUT}`,
    }),
  );
}

/** plants and stones that go into `land` */
export function garden(land: THREE.BufferGeometry[] = []) {
  const add = (g: THREE.BufferGeometry, color: string, jitter = 0.06) => land.push(paint(g, color, jitter));
  const WOOD = ['#a8703c', '#b98046', '#96602f'];
  const ROPE = '#dcb878';

  const grass = (x: number, y: number, z: number, s = 1) => {
    for (let k = 0; k < 4; k++) add(place(new THREE.ConeGeometry(0.0022 * s, between(0.011, 0.02) * s, 3), [x + between(-0.006, 0.006), y + 0.006 * s, z + between(-0.006, 0.006)], between(0, 6), between(-0.35, 0.35)), pick(['#7fc046', '#5fa336', '#9ad457']), 0.1);
  };
  const mushroom = (x: number, y: number, z: number, s: number) => {
    add(place(new THREE.CylinderGeometry(0.0036 * s, 0.0048 * s, 0.013 * s, 7), [x, y + 0.006 * s, z]), '#f6e6c8');
    add(place(new THREE.SphereGeometry(0.0105 * s, 9, 5, 0, TAU, 0, Math.PI / 2), [x, y + 0.011 * s, z]), '#e2402c');
    for (let q = 0; q < 4; q++) add(place(new THREE.SphereGeometry(0.0017 * s, 5, 4), [x + 0.0064 * s * Math.cos(q * 1.7), y + 0.0187 * s, z + 0.0064 * s * Math.sin(q * 1.7)]), '#fff3dc');
  };
  const flower = (x: number, y: number, z: number) => {
    const h = between(0.008, 0.013);
    const color = pick(['#ffd84a', '#ff8fb0', '#ffffff', '#b28bff']);
    add(place(new THREE.CylinderGeometry(0.0006, 0.0008, h, 4), [x, y + h / 2, z]), '#5fa336');
    for (let q = 0; q < 5; q++) add(place(new THREE.SphereGeometry(0.0019, 5, 4), [x + 0.0024 * Math.cos(q * 1.257), y + h, z + 0.0024 * Math.sin(q * 1.257)]), color);
    add(place(new THREE.SphereGeometry(0.0016, 5, 4), [x, y + h + 0.0009, z]), color === '#ffd84a' ? '#f08a2c' : '#ffc93a');
  };
  const put = (g: THREE.BufferGeometry, at: P3, turn = 0) => {
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    place(g, at, turn).deleteAttribute('local');
    land.push(g);
  };
  const stone = (x: number, y: number, z: number, s: number, tones: Tones = SAND) => put(lump(rnd, s * 1.08, tones, { squash: 0.78, rough: 0.42, detail: s > 0.0075 ? 1 : 0, long: 1.18 }), [x, y, z], between(0, 6));
  const bush = (x: number, y: number, z: number, s: number) => put(shrub(rnd, s * 1.55, pick(LEAVES)), [x, y, z]);
  /** keeps plants out of each other */
  const plants: [number, number, number][] = [];
  const room = (x: number, z: number, size: number) => plants.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + size + 0.0015) && !!plants.push([x, z, size]);
  const pine = (x: number, y: number, z: number, s: number) => put(fir(rnd, 0.086 * s, pick([0, 0, 1])), [x, y - 0.001, z], between(0, 6));
  /** ivy: a stem that clings to the wall, with leaves lying over each other like tiles */
  const ivy = (wall: P3[][], i: number, cx: number, cz: number, down: number) => {
    const n = wall[0]!.length;
    const spot = (row: number, side: number) => {
      const l = Math.min(wall.length - 1.001, row);
      const f = Math.floor(l);
      const j = (i + (side < 0 ? n - 1 : 1)) % n;
      const k = Math.abs(side);
      const at = (w: P3[]) => V(...w[i]!).lerp(V(...w[j]!), k);
      const p = at(wall[f]!).lerp(at(wall[f + 1]!), l - f);
      const out = V(p.x - cx, 0, p.z - cz).normalize();
      return { p: p.addScaledVector(out, 0.0012), out };
    };
    const drift = between(-0.25, 0.25);
    const bend = (v: number) => drift * v + 0.12 * Math.sin(v * 5 + i);
    const stem = Array.from({ length: 9 }, (_, q) => spot(0.15 + (q / 8) * down, bend(q / 8)).p);
    add(tube(stem, 0.00075), '#5b4a24');
    const s = new Skin();
    const count = Math.round(down * 7);
    for (let q = 0; q < count; q++) {
      const v = q / count;
      const wide = (1 - v * 0.75) * 0.3;
      const { p, out } = spot(0.1 + v * down, THREE.MathUtils.clamp(bend(v) + between(-wide, wide), -0.95, 0.95));
      const size = mix(0.0062, 0.0034, v) * between(0.8, 1.15);
      const flat = V(out.z, 0, -out.x).applyAxisAngle(out, between(-0.6, 0.6));
      const fall = V(0, -1, 0).addScaledVector(out, 0.28).normalize();
      const lift = (f: number, a: number, o: number): P3 => {
        const w = p.clone().addScaledVector(fall, f * size).addScaledVector(flat, a * size).addScaledVector(out, o * size + 0.0006 * (q % 3));
        return [w.x, w.y, w.z];
      };
      const [stalk, tip, l, r] = [lift(-0.45, 0, 0.12), lift(0.75, 0, 0.18), lift(-0.05, -0.55, 0.05), lift(-0.05, 0.55, 0.05)];
      const tone = ['#3f8a35', '#58a53f', '#77bd4b', '#4b963a'][(q * 7 + i) % 4]!;
      s.tri(stalk, l, tip, tone, 0.07);
      s.tri(stalk, tip, r, new THREE.Color(tone).multiplyScalar(1.18).getStyle(), 0.07);
    }
    land.push(s.geometry());
  };
  return { land, add, grass, mushroom, flower, put, stone, bush, room, pine, ivy, WOOD, ROPE };
}

export interface Seat {
  color: string;
  /** place round the table, as the rabbits' own angle */
  angle: number;
  /** where the four rabbits stand */
  spots: P2[];
}
/** a table that is made here */
export interface Board {
  group: THREE.Group;
  /** turned with the acorn; the stream map has its clover from HpScene */
  acorn?: THREE.Group;
  /** how far each bridge gives, by its place in TRAPS */
  dip?: number[];
  /** opens these traps and closes the others */
  open(spaces: number[]): void;
  tick(time: number, dt: number): void;
}
export type Layout = (seats: Seat[]) => Steps<Board>;
