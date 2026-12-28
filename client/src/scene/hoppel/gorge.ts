// The gorge for Hoppelstumpf: nine rocks in a river, joined by hanging bridges. All shapes are made here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hoppel } from '@tabletop/shared';
import { atOnce, type Steps } from '../bites';
import { fir, LEAVES, lump, shrub, type Tones } from '../grow';

type P2 = [number, number];
type P3 = [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
export const TABLE = 0.522;
const WATER = TABLE + 0.03;

let seed = 5;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a: number, b: number) => a + rnd() * (b - a);
const pick = <X,>(list: X[]) => list[Math.floor(rnd() * list.length)]!;
const mix = THREE.MathUtils.lerp;
const ramp = THREE.MathUtils.smoothstep;

// ---------- the way: a spiral of 24 spaces, a trap in the middle of every bridge ----------

export const TRAPS: readonly number[] = hoppel.TRAP_SPACES;
const ISLES = [[1, 2], [4, 5], [7, 8], [10], [12, 13], [15, 16], [18, 19], [21], [23, 24]];
const XZ: P2[] = (() => {
  const at = (u: number): P2 => {
    const a = 2.0 - u * 1.62 * TAU;
    const r = 0.352 - 0.232 * u;
    return [r * Math.cos(a), r * Math.sin(a)];
  };
  const n = 1200;
  const run = [0];
  for (let i = 1; i <= n; i++) {
    const [a, b] = at((i - 1) / n);
    const [c, d] = at(i / n);
    run.push(run[i - 1]! + Math.hypot(a - c, b - d));
  }
  return Array.from({ length: 24 }, (_, k) => at(run.findIndex((w) => w >= (k / 23) * run[n]! - 1e-9) / n));
})();
const TOPS = ISLES.map((_, i) => 0.625 + 0.02 * i + (i > 5 ? 0.008 * (i - 5) : 0));
const isleOf = (k: number) => ISLES.findIndex((s) => s.includes(k));
/** the ladder up to the first space: its foot on the table and its top */
export const LADDER = [0.108, 0.041].map((out, i) => {
  const [x, z] = XZ[0]!;
  const r = Math.hypot(x, z);
  return V(x * (1 + out / r), i ? TOPS[0]! + 0.006 : TABLE, z * (1 + out / r));
});
/** where a rabbit stands on each space */
export const SPACE = XZ.map(([x, z], i) => {
  const isle = isleOf(i + 1);
  return V(x, isle >= 0 ? TOPS[isle]! + 0.006 : (TOPS[isleOf(i)]! + TOPS[isleOf(i + 2)]!) / 2 - 0.006, z);
});
const PEAK = TOPS[8]!;
export const ACORN = V(0, PEAK - 0.006, 0);
/** the winner's place, between the last space and the nest */
export const TOP = V(XZ[23]![0] * 0.56, PEAK, XZ[23]![1] * 0.56);
/** the fall leaves the top rock here, the river leaves the valley there */
const FALL = 0.45;
const OUTLET = Math.PI / 4;

// ---------- kit: everything of one colour scheme becomes one mesh ----------

function paint(g: THREE.BufferGeometry, color: string, jitter = 0, sway?: (x: number, z: number) => number) {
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
const place = (g: THREE.BufferGeometry, [x, y, z]: P3, ry = 0, rx = 0, rz = 0) =>
  g.setAttribute('local', g.getAttribute('position').clone()).applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)));
/** painted colours that keep a little light of their own: the lamp hangs right above and leaves the cliffs dark */
function flat(more?: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, flatShading: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.36;');
    more?.(s);
  };
  m.customProgramCacheKey = () => `gorge${more ? ' bridge' : ''}`;
  return m;
}
function solid(parts: THREE.BufferGeometry[], material: THREE.Material = flat()) {
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, material);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const tube = (points: THREE.Vector3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(6, points.length * 2), r, 5);

/** triangles with a colour each */
class Skin {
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

function canvas(size: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function pawPrint(c: CanvasRenderingContext2D, color: string, light: string) {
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
/** a warm sandstone slab with a carved paw */
const slabArt = () =>
  canvas(256, (c) => {
    const g = c.createRadialGradient(118, 108, 10, 128, 128, 128);
    g.addColorStop(0, '#ffdc98');
    g.addColorStop(1, '#eeb363');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(160,90,35,.13)' : 'rgba(255,240,200,.22)';
      c.fillRect(rnd() * 256, rnd() * 256, between(2, 7), between(2, 4));
    }
    c.lineWidth = 7;
    c.strokeStyle = '#b06a30';
    c.beginPath();
    c.arc(128, 128, 106, 0, TAU);
    c.stroke();
    pawPrint(c, '#8c4a22', '#ffe9b8');
  });
/** the trap: red painted boards, cracked right through */
const trapArt = () =>
  canvas(256, (c) => {
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ['#d9553a', '#e2624a', '#cf4b32', '#e06046', '#d5513a'][i]!;
      c.fillRect(0, i * 51.2, 256, 52);
      c.fillStyle = 'rgba(70,16,8,.55)';
      c.fillRect(0, i * 51.2, 256, 3);
      for (let k = 0; k < 9; k++) {
        c.fillStyle = k % 2 ? 'rgba(90,20,10,.16)' : 'rgba(255,200,160,.16)';
        c.fillRect(rnd() * 200, i * 51.2 + rnd() * 46 + 3, between(30, 90), 2);
      }
    }
    c.lineWidth = 9;
    c.strokeStyle = '#ffd98f';
    c.beginPath();
    c.arc(128, 128, 104, 0, TAU);
    c.stroke();
    c.lineCap = c.lineJoin = 'round';
    for (const [color, width] of [['#ffd98f', 22], ['#4a130b', 11]] as const) {
      c.strokeStyle = color;
      c.lineWidth = width;
      for (const line of [[128, 50, 116, 92, 140, 126, 118, 164, 130, 206], [140, 126, 184, 106], [118, 164, 74, 178], [116, 92, 78, 76]]) {
        c.beginPath();
        for (let i = 0; i < line.length; i += 2) c.lineTo(line[i]!, line[i + 1]!);
        c.stroke();
      }
    }
  });

// ---------- rocks ----------

/** distance from (x, z) to the line through the points */
function away(points: P2[], x: number, z: number) {
  let best = 9;
  points.forEach((a, i) => {
    const b = points[Math.min(points.length - 1, i + 1)]!;
    const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
    const u = l ? THREE.MathUtils.clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l, 0, 1) : 0;
    best = Math.min(best, Math.hypot(x - a[0] - u * (b[0] - a[0]), z - a[1] - u * (b[1] - a[1])));
  });
  return best;
}
interface Ring {
  cx: number;
  cz: number;
  edge: P2[];
}
function outline(points: P2[], r: number, n: number, ragged = 0.06): Ring {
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
const LAYERS = ['#8f5230', '#b06a3c', '#d49357', '#c17c45', '#e3aa6b', '#b87240', '#d99a5c', '#a7623a', '#cf8c50', '#e6b176'];
const layer = (y: number) => LAYERS[THREE.MathUtils.euclideanModulo(Math.floor((y - TABLE) / 0.0165), LAYERS.length)]!;
/** a rock pillar with ledges, buttresses and turf hanging over its edge */
function cliff(ring: Ring, top: number, foot: number) {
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
const SAND: Tones = ['#8a4f2c', '#a9663a', '#c98a52', '#dea669', '#efc286'];

// ---------- water ----------

const NOISE = `
float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 q){return noise(q)*.6+noise(q*2.1+7.)*.4;}`;
const OUT = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
interface Clock {
  time: { value: number };
}
/** the river: it runs from the pool under the fall to the gap in the bank, and foams along every rock */
function river(clock: Clock, rocks: THREE.Vector4[], pool: THREE.Vector2, gap: THREE.Vector2) {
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
function cascade(clock: Clock, path: THREE.Vector3[], width: (u: number) => number, across: THREE.Vector3, front: THREE.Vector3, length: number) {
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

// ---------- the board ----------

export interface Seat {
  color: string;
  /** place round the table, as the rabbits' own angle */
  angle: number;
  /** where the four rabbits stand */
  spots: P2[];
}
export interface Gorge {
  group: THREE.Group;
  /** turned with the acorn */
  acorn: THREE.Group;
  /** how far each bridge gives, by its place in TRAPS */
  dip: number[];
  /** opens these traps and closes the others */
  open(spaces: number[]): void;
  tick(time: number, dt: number): void;
}

export const buildGorge = (seats: Seat[] = []): Gorge => atOnce(layGorge(seats));

/** the same in small steps, to be spread over many frames */
export function* layGorge(seats: Seat[] = []): Steps<Gorge> {
  seed = 5;
  const group = new THREE.Group();
  const clock: Clock = { time: { value: 0 } };
  const land: THREE.BufferGeometry[] = [];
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

  // the bank all round, low where the river leaves
  {
    const s = new Skin();
    const n = 170;
    const gap = (a: number) => 1 - ramp(Math.abs(Math.atan2(Math.sin(a - OUTLET), Math.cos(a - OUTLET))), 0.045, 0.1);
    const profile: [number, number, string][] = [[0.374, WATER - 0.008, '#c79a5e'], [0.389, WATER + 0.003, '#ecc98b'], [0.397, WATER + 0.011, '#86c445'], [0.414, WATER + 0.013, '#8fcb4c'], [0.427, WATER + 0.004, '#6fae3a'], [0.433, WATER - 0.012, '#c17c45'], [0.441, WATER - 0.02, '#a7623a'], [0.447, TABLE - 0.001, '#8f5230']];
    const at = (l: number, i: number): P3 => {
      const a = ((i % n) / n) * TAU;
      const [r, y] = profile[l]!;
      const wild = l < 2 ? 0 : 0.006 * Math.sin(a * 7 + l) + 0.004 * Math.sin(a * 17 + l * 2);
      return [(r + wild) * Math.sin(a), Math.min(y, mix(9, Math.min(y, WATER - 0.004), gap(a))), (r + wild) * Math.cos(a)];
    };
    for (let l = 0; l + 1 < profile.length; l++) for (let i = 0; i < n; i++) s.quad(at(l, i), at(l, i + 1), at(l + 1, i), at(l + 1, i + 1), profile[l + 1]![2], 0.07);
    land.push(s.geometry());
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * TAU + between(-0.02, 0.02);
      if (gap(a) > 0) continue;
      const r = between(0.4, 0.418);
      const [x, z] = [r * Math.sin(a), r * Math.cos(a)];
      const y = WATER + 0.011;
      const back = Math.cos(a) < 0.1;
      const kind = back && i % 7 === 0 ? 'pine' : i % 9 === 4 ? 'bush' : i % 5 === 1 ? 'stone' : i % 5 === 3 ? 'flower' : i % 11 === 2 ? 'mushroom' : 'grass';
      const size = { pine: 0.02, bush: 0.0135, stone: 0, flower: 0.005, mushroom: 0.009, grass: 0.006 }[kind];
      const mouth = Math.hypot(x - 0.4 * Math.sin(OUTLET), z - 0.4 * Math.cos(OUTLET)) < 0.075;
      if (kind === 'stone' && mouth) continue;
      if (kind === 'stone') stone(0.3915 * Math.sin(a), WATER + 0.001, 0.3915 * Math.cos(a), between(0.005, 0.008));
      else if (!room(x, z, size)) continue;
      else if (kind === 'pine') pine(x, y - 0.002, z, between(0.8, 1.35));
      else if (kind === 'bush') bush(x, y, z, between(0.007, 0.0085));
      else if (kind === 'flower') flower(x, y, z);
      else if (kind === 'mushroom') mushroom(x, y, z, 0.8);
      else grass(x, y, z, between(0.7, 1.1));
    }
  }
  const dir = V(Math.sin(OUTLET), 0, Math.cos(OUTLET));
  const pond = dir.clone().multiplyScalar(0.478).setY(TABLE);
  for (let i = 0; i < 17; i++) {
    const a = OUTLET + Math.PI + ((i - 8) / 17) * TAU + Math.PI;
    stone(pond.x + 0.036 * Math.sin(a), TABLE + 0.002, pond.z + 0.036 * Math.cos(a), between(0.0068, 0.0078));
    if (i % 4 === 1) grass(pond.x + 0.045 * Math.sin(a), TABLE, pond.z + 0.045 * Math.cos(a), 0.8);
  }

  // the rocks
  const middles = ISLES.map((s, i): P2[] => (i === 8 ? [...s.map((k) => XZ[k - 1]!), [0, 0], [0.018 * Math.sin(FALL), 0.018 * Math.cos(FALL)]] : s.map((k) => XZ[k - 1]!)));
  const bridgeLine = TRAPS.map((k): P2[] => [XZ[k - 2]!, XZ[k - 1]!, XZ[k]!]);
  /** the outline of the turf on every rock */
  const rims: P2[][] = [];
  for (let i = 0; i < ISLES.length; i++) {
    yield;
    const top = TOPS[i]!;
    const ring = outline(middles[i]!, i === 8 ? 0.06 : 0.044, i === 8 ? 40 : 28);
    rims.push(ring.edge.map(([x, z]): P2 => [ring.cx + x * 1.05, ring.cz + z * 1.05]));
    const { geometry, wall } = cliff(ring, top, WATER - 0.01);
    land.push(geometry);
    ring.edge.forEach(([x, z], q) => {
      const l = Math.hypot(x, z);
      if (q % 5 === 0 && Math.hypot(ring.cx + x * 1.15 - 0.39 * Math.sin(OUTLET), ring.cz + z * 1.15 - 0.39 * Math.cos(OUTLET)) > 0.07) stone(ring.cx + x * 1.15, WATER - 0.001, ring.cz + z * 1.15, between(0.006, 0.0095));
      const wet = i === 8 && Math.abs(Math.atan2(ring.cx + x, ring.cz + z) - FALL) < 0.4;
      if (q % 4 === 1 && !wet) ivy(wall, q, ring.cx, ring.cz, (wall.length - 1) * between(0.35, 0.85));
      // now and then a shrub that grows out of the rock, its roots inside the wall
      if (q % 9 === 6 && !wet && wall.length > 5) {
        const [X, Y, Z] = wall[3]![q]!;
        bush(X - (x / l) * 0.0025, Y - 0.003, Z - (z / l) * 0.0025, 0.0058);
      }
    });
    for (let q = 0; q < 46; q++) {
      const [x, z] = pick(ring.edge);
      const k = between(0.55, 0.92);
      const [X, Z] = [ring.cx + x * k, ring.cz + z * k];
      const lane = Math.min(...bridgeLine.map((b) => away(b, X, Z)));
      const brook = i === 8 && Math.hypot(X - 0.06 * Math.sin(FALL), Z - 0.06 * Math.cos(FALL)) < 0.03;
      if (lane < 0.03 || brook || Math.hypot(X, Z) < 0.05 || SPACE.some((p) => Math.hypot(p.x - X, p.z - Z) < 0.031) || Math.hypot(X - TOP.x, Z - TOP.z) < 0.024) continue;
      const kind = q < 7 ? 'bush' : q % 9 === 4 ? 'mushroom' : q % 3 === 0 ? 'flower' : 'grass';
      const size = { bush: 0.0088, mushroom: 0.0085, flower: 0.0045, grass: 0.0055 }[kind];
      if ((q < 7 && q % 3) || SPACE.some((p) => Math.hypot(p.x - X, p.z - Z) < 0.0275 + size) || !room(X, Z, size)) continue;
      if (kind === 'bush') bush(X, top, Z, between(0.0046, 0.0055));
      else if (kind === 'mushroom') mushroom(X, top, Z, between(0.6, 0.95));
      else if (kind === 'flower') flower(X, top, Z);
      else grass(X, top, Z, between(0.6, 0.95));
    }
  }
  // lonely needles in the river, where no way and no water runs
  const pool: P2 = [0.13 * Math.sin(FALL), 0.13 * Math.cos(FALL)];
  const needles: P2[] = [];
  for (let tries = 0; tries < 900 && needles.length < 7; tries++) {
    const a = between(0, TAU);
    const r = between(0.1, 0.36);
    const [x, z] = [r * Math.sin(a), r * Math.cos(a)];
    if (Math.min(...middles.map((m) => away(m, x, z))) < 0.079 || Math.min(...bridgeLine.map((b) => away(b, x, z))) < 0.045 || needles.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.06) || Math.hypot(x - pool[0], z - pool[1]) < 0.06 || Math.hypot(x - 0.39 * dir.x, z - 0.39 * dir.z) < 0.07) continue;
    needles.push([x, z]);
    const top = WATER + between(0.022, 0.05);
    land.push(cliff(outline([[x, z]], 0.014, 10, 0.12), top, WATER - 0.01).geometry);
    if (needles.length % 2) pine(x, top - 0.002, z, 0.62);
    else grass(x, top, z, 0.9);
  }

  // where the rabbits start: a little meadow in each colour with a pad for each of the four, a fence and a pennant
  for (const { color, angle, spots } of seats) {
    yield;
    const deep = new THREE.Color(color).multiplyScalar(0.62).getStyle();
    const pale = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.62).getStyle();
    spots.forEach(([x, z], i) => {
      add(place(new THREE.CylinderGeometry(0.0385, 0.041, 0.004, 18), [x, TABLE + 0.002, z], i), '#7fbf43', 0.05);
      add(new THREE.CylinderGeometry(0.031, 0.0325, 0.0042, 30).translate(x, TABLE + 0.0052, z), deep, 0.02);
      add(new THREE.CylinderGeometry(0.0298, 0.031, 0.0022, 30).translate(x, TABLE + 0.0082, z), color, 0.02);
      add(new THREE.TorusGeometry(0.0262, 0.0011, 5, 34).rotateX(Math.PI / 2).translate(x, TABLE + 0.0094, z), pale, 0);
      for (let q = 0; q < 7; q++) {
        const a = -angle + Math.PI / 2 + between(-0.75, 0.75);
        const [gx, gz] = [x + 0.0365 * Math.cos(a), z + 0.0365 * Math.sin(a)];
        if (!room(gx, gz, 0.005)) continue;
        if (q % 3 === 0) flower(gx, TABLE + 0.003, gz);
        else grass(gx, TABLE + 0.003, gz, 0.7);
      }
    });
    const r = Math.hypot(...spots[0]!);
    const [ux, uz] = [-Math.sin(angle), Math.cos(angle)];
    const mid = [ux * (r - 0.022), uz * (r - 0.022)] as const;
    // two poles with pennants at the ends of the row
    for (const s of [-1, 1]) {
      const [x, z] = [mid[0] - uz * s * 0.153, mid[1] + ux * s * 0.153];
      add(new THREE.CylinderGeometry(0.0022, 0.0028, 0.135, 7).translate(x, TABLE + 0.067, z), '#8a5a30');
      add(new THREE.SphereGeometry(0.0052, 9, 7).translate(x, TABLE + 0.137, z), '#f0b93a', 0.02);
      const s2 = new Skin();
      const [dx, dz] = [uz * s, -ux * s];
      for (const o of [0.0004, -0.0004]) s2.tri([x + ux * o, TABLE + 0.13, z + uz * o], [x + ux * o, TABLE + 0.1, z + uz * o], [x + dx * 0.038 + ux * o, TABLE + 0.115, z + dz * 0.038 + uz * o], color, 0.02);
      land.push(s2.geometry());
      bush(x + ux * 0.006, TABLE, z + uz * 0.006, 0.0085);
    }
  }

  // the way up: a ladder from the table
  {
    const a = SPACE[0]!;
    const d = V(a.x, 0, a.z).normalize();
    const foot = V(a.x + d.x * 0.108, TABLE, a.z + d.z * 0.108);
    const top = V(a.x + d.x * 0.041, TOPS[0]! + 0.002, a.z + d.z * 0.041);
    const side = V(-d.z, 0, d.x);
    for (const s of [-0.024, 0.024]) add(tube([foot.clone().addScaledVector(side, s), top.clone().addScaledVector(side, s).add(V(0, 0.014, 0))], 0.0028), WOOD[2]!);
    for (let i = 0; i < 9; i++) {
      const p = foot.clone().lerp(top, (i + 0.6) / 9);
      add(place(new THREE.BoxGeometry(0.052, 0.0036, 0.011), [p.x, p.y, p.z], Math.atan2(d.x, d.z)), WOOD[i % 3]!);
    }
  }

  // ---------- bridges: ropes and boards, and a level round trapdoor to stand on ----------

  const PLATE = 0.027;
  const THICK = 0.0044;
  const plateMat = [new THREE.MeshStandardMaterial({ map: trapArt(), roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: '#8e3222', roughness: 0.8 })];
  /** half of the round door; its straight side looks to -x */
  const halfDoor = () => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, PLATE, -Math.PI / 2, Math.PI / 2, false);
    const g = new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false, curveSegments: 14 }).rotateX(-Math.PI / 2).translate(0.0004, -THICK, 0);
    const p = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / PLATE / 2, 0.5 - p.getZ(i) / PLATE / 2);
    return g;
  };
  const right = halfDoor();
  const left = halfDoor();
  {
    left.rotateY(Math.PI);
    const p = left.getAttribute('position');
    const uv = left.getAttribute('uv');
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / PLATE / 2, 0.5 - p.getZ(i) / PLATE / 2);
  }
  interface Bridge {
    plate: THREE.Group;
    doors: { o: THREE.Object3D; side: number }[];
    sag: { value: number };
    open: number;
    want: number;
  }
  const hang = (k: number): Bridge => {
    const c = SPACE[k - 1]!;
    /** where the deck lies on the turf: just behind the rock's edge, measured over its whole width */
    const bank = (from: THREE.Vector3, isle: number) => {
      const d = V(c.x - from.x, 0, c.z - from.z).normalize();
      const rim = rims[isle]!;
      const inside = (x: number, z: number) => rim.reduce((odd, [ax, az], i) => {
        const [bx, bz] = rim[(i + 1) % rim.length]!;
        return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !odd : odd;
      }, false);
      let reach = 0;
      for (const w of [-0.024, -0.012, 0, 0.012, 0.024]) for (let q = 0.02; q < 0.1; q += 0.0005) if (inside(from.x + d.x * q + d.z * w, from.z + d.z * q - d.x * w)) reach = Math.max(reach, q);
      return V(from.x + d.x * (reach - 0.005), TOPS[isle]! + 0.0036, from.z + d.z * (reach - 0.005));
    };
    const A = bank(SPACE[k - 2]!, isleOf(k - 1));
    const B = bank(SPACE[k]!, isleOf(k + 1));
    const deck = c.y - THICK - 0.0024;
    // seen from above a curve through the trap; seen from the side it hangs, level around the trap
    const plan = new THREE.QuadraticBezierCurve3(V(A.x, 0, A.z), V(2 * c.x - (A.x + B.x) / 2, 0, 2 * c.z - (A.z + B.z) / 2), V(B.x, 0, B.z));
    const far = (p: THREE.Vector3) => Math.hypot(p.x - c.x, p.z - c.z);
    const spot = (u: number) => {
      const p = plan.getPointAt(u);
      const end = u < 0.5 ? A : B;
      p.y = deck + (end.y - deck) * ramp(far(p), PLATE, far(end) - 0.005);
      return p;
    };
    const reach = Math.max(far(A), far(B));
    const sway = (x: number, z: number) => 1 - ramp(Math.hypot(x - c.x, z - c.z), PLATE, reach);
    const parts: THREE.BufferGeometry[] = [];
    const make = (g: THREE.BufferGeometry, color: string, jitter = 0.06) => parts.push(paint(g, color, jitter, sway));
    // boards at even distances along the slope, so the steep side has no holes
    const walk = [0];
    for (let i = 1; i <= 300; i++) walk.push(walk[i - 1]! + spot(i / 300).distanceTo(spot((i - 1) / 300)));
    const n = Math.round(walk[300]! / 0.0108);
    const hand: THREE.Vector3[][] = [[], []];
    const foot: THREE.Vector3[][] = [[], []];
    for (let i = 0; i <= n; i++) {
      const u = walk.findIndex((w) => w >= (i / n) * walk[300]! - 1e-9) / 300;
      const p = spot(u);
      const t = spot(Math.min(1, u + 0.01)).sub(spot(Math.max(0, u - 0.01))).normalize();
      const across = V(t.z, 0, -t.x).normalize();
      const yaw = Math.atan2(t.x, t.z);
      const wide = 0.028 + 0.0055 * sway(p.x, p.z);
      [1, -1].forEach((q, s) => {
        hand[s]!.push(p.clone().addScaledVector(across, q * wide).add(V(0, 0.036 - 0.012 * Math.sin(Math.PI * u), 0)));
        foot[s]!.push(p.clone().addScaledVector(across, q * (wide - 0.003)).add(V(0, -0.0032, 0)));
        if (i % 2 === 0) make(tube([hand[s]![i]!, foot[s]![i]!], 0.001), ROPE);
      });
      if (far(p) > 0.0215) {
        make(place(new THREE.BoxGeometry(0.052 + between(-0.004, 0.003), 0.0042, 0.0096), [p.x, p.y, p.z], yaw + between(-0.04, 0.04), -Math.asin(t.y)), WOOD[(i * 7) % 3]!);
        for (const q of [-0.019, 0.019]) make(place(new THREE.CylinderGeometry(0.0011, 0.0011, 0.0052, 5), [p.x + across.x * q, p.y, p.z + across.z * q], yaw, -Math.asin(t.y)), '#4a3326');
      }
    }
    for (const line of hand) {
      make(tube(line, 0.002), ROPE);
      for (const p of [line[0]!, line[n]!]) {
        make(place(new THREE.CylinderGeometry(0.0036, 0.0046, 0.056, 7), [p.x, p.y - 0.018, p.z]), WOOD[2]!);
        make(place(new THREE.TorusGeometry(0.0043, 0.0014, 5, 9).rotateX(Math.PI / 2), [p.x, p.y, p.z]), ROPE);
        make(place(new THREE.SphereGeometry(0.0052, 8, 6), [p.x, p.y + 0.0115, p.z]), '#f0b93a');
      }
    }
    for (const line of foot) make(tube(line, 0.0018), '#b98f55');
    const sag = { value: 0 };
    const bend = (s: THREE.WebGLProgramParametersWithUniforms) => {
      s.uniforms.sag = sag;
      s.vertexShader = 'attribute float sway; uniform float sag;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += sag * sway;');
    };
    group.add(solid(parts, flat(bend)));

    const plate = new THREE.Group();
    plate.position.copy(c);
    const t = spot(0.52).sub(spot(0.48));
    plate.rotation.y = Math.atan2(t.x, t.z);
    const doors = [1, -1].map((side) => {
      const o = new THREE.Group();
      o.position.x = side * PLATE;
      const m = new THREE.Mesh(side > 0 ? right : left, plateMat);
      m.position.x = -side * PLATE;
      m.castShadow = m.receiveShadow = true;
      o.add(m);
      plate.add(o);
      return { o, side };
    });
    group.add(plate);
    return { plate, doors, sag, open: 0, want: 0 };
  };
  const bridges: Bridge[] = [];
  for (const k of TRAPS) {
    yield;
    bridges.push(hang(k));
  }

  yield;
  // ---------- spaces on the rocks: sandstone slabs set in grass ----------

  const slabs = SPACE.flatMap((p, i) => (TRAPS.includes(i + 1) ? [] : [{ p, next: SPACE[i + 1] ?? ACORN }]));
  const slabFace = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0238, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slabArt(), roughness: 0.85 }), slabs.length);
  slabFace.receiveShadow = true;
  const o = new THREE.Object3D();
  slabs.forEach(({ p, next }, i) => {
    add(place(new THREE.CylinderGeometry(0.0246, 0.0268, 0.0072, 14), [p.x, p.y - 0.0038, p.z], i), '#d28c48', 0.05);
    for (let q = 0; q < 9; q++) {
      const a = (q / 9) * TAU + between(-0.2, 0.2);
      add(place(new THREE.ConeGeometry(0.0018, between(0.005, 0.009), 3), [p.x + 0.0275 * Math.cos(a), p.y - 0.003, p.z + 0.0275 * Math.sin(a)], a), pick(['#6db844', '#5fa336']), 0.1);
    }
    o.position.set(p.x, p.y + 0.0002, p.z);
    o.rotation.y = Math.atan2(next.x - p.x, next.z - p.z) + Math.PI;
    o.updateMatrix();
    slabFace.setMatrixAt(i, o.matrix);
  });
  group.add(slabFace);

  yield;
  // ---------- the nest, a woven bowl, and the acorn in it ----------

  for (let i = 0; i < 150; i++) {
    const v = i / 150;
    const tilt = mix(-1.1, 1.5, (i * 0.618) % 1); // round the bowl's wall, from its foot to its brim
    const r = 0.031 + 0.0058 * Math.cos(tilt);
    const a = v * TAU * 5;
    const y = PEAK + 0.0062 + 0.0066 * Math.sin(tilt);
    const wave = between(-0.0012, 0.0012);
    const twig = Array.from({ length: 4 }, (_, q) => V(r * Math.cos(a + q * 0.2), y + wave * (q % 2 ? 1 : -1), r * Math.sin(a + q * 0.2)));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(twig), 4, between(0.0011, 0.0017), 4), pick(['#a9733a', '#c08c4c', '#8a5a2c', '#d2a05c']), 0.08);
  }
  add(place(new THREE.CylinderGeometry(0.0335, 0.03, 0.006, 28), [0, PEAK + 0.002, 0]), '#6e4522', 0.05);

  const acorn = new THREE.Group();
  acorn.position.copy(ACORN);
  {
    const nut = new THREE.LatheGeometry([[0, 0], [0.004, 0.0006], [0.0125, 0.004], [0.0195, 0.0115], [0.0222, 0.021], [0.0215, 0.032]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
    const body = new THREE.Mesh(nut, new THREE.MeshPhysicalMaterial({ color: '#eda044', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.3, side: THREE.DoubleSide }));
    body.castShadow = body.receiveShadow = true;
    acorn.add(body);
    // the cap: a dome of overlapping scales and a bent stalk
    const cap: THREE.BufferGeometry[] = [paint(new THREE.LatheGeometry([[0.0205, 0.0285], [0.0252, 0.029], [0.0262, 0.0325], [0.0238, 0.0395], [0.0165, 0.0455], [0.007, 0.0485], [0, 0.049]].map(([x, y]) => new THREE.Vector2(x, y)), 28), '#7a4520', 0.03)];
    for (let l = 0; l < 6; l++) {
      const u = l / 6;
      const th = mix(0.1, 1.32, u);
      const r = 0.0262 * Math.cos(th);
      const y = 0.0318 + 0.0168 * Math.sin(th);
      const n = Math.max(6, Math.round(r / 0.00128));
      for (let i = 0; i < n; i++) {
        const a = ((i + (l % 2) / 2) / n) * TAU;
        cap.push(paint(place(new THREE.SphereGeometry(0.0042, 6, 4).scale(0.9, 1.05, 0.42), [r * Math.sin(a), y, r * Math.cos(a)], a, -th * 0.85), pick(['#9a5c2c', '#a96a35', '#8c5126']), 0.07));
      }
    }
    cap.push(paint(tube([V(0, 0.047, 0), V(0.0008, 0.054, 0), V(0.004, 0.0605, 0.001)], 0.0024), '#6b3f1f', 0.05));
    cap.push(paint(place(new THREE.SphereGeometry(0.0031, 7, 5), [0.0042, 0.0608, 0.001]), '#83502a', 0.05));
    acorn.add(solid(cap));
  }
  group.add(acorn);

  yield;
  // the flag, by the last space
  const side = V(-XZ[23]![1], 0, XZ[23]![0]).normalize();
  const pole = V(XZ[23]![0] * 0.7, PEAK, XZ[23]![1] * 0.7).addScaledVector(side, -0.041);
  add(place(new THREE.CylinderGeometry(0.002, 0.0026, 0.11, 7), [pole.x, pole.y + 0.055, pole.z]), '#7a4a26');
  add(place(new THREE.SphereGeometry(0.0052, 9, 7), [pole.x, pole.y + 0.112, pole.z]), '#f0b93a');
  const cloth = new THREE.PlaneGeometry(0.048, 0.03, 10, 1).translate(0.024, 0, 0);
  const flag = new THREE.Mesh(
    cloth,
    new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.9,
      map: canvas(96, (c) => {
        for (let i = 0; i < 24; i++) {
          c.fillStyle = (i + Math.floor(i / 6)) % 2 ? '#fffaf0' : '#2a2320';
          c.fillRect((i % 6) * 16, Math.floor(i / 6) * 24, 16, 24);
        }
      }),
    }),
  );
  flag.position.set(pole.x, pole.y + 0.09, pole.z);
  flag.rotation.y = Math.PI; // away from the way
  flag.castShadow = true;
  group.add(flag);

  yield;
  // ---------- spring, fall, river and the way out ----------

  const front = V(Math.sin(FALL), 0, Math.cos(FALL));
  const across = V(front.z, 0, -front.x);
  const out = (r: number, y: number) => front.clone().multiplyScalar(r).setY(y);
  // the lip of the top rock on this side
  let lip = 0.05;
  while (away(middles[8]!, front.x * lip, front.z * lip) < 0.06) lip += 0.0005;
  const land0 = lip + 0.047;
  const pools = middles.map((m, i) => new THREE.Vector4(m[0]![0], m[0]![1], i === 8 ? 0 : m[m.length - 1]![0], i === 8 ? 0 : m[m.length - 1]![1]));
  pools.push(new THREE.Vector4(front.x * lip, front.z * lip, front.x * (lip + 0.012), front.z * (lip + 0.012)));
  pools.push(...needles.map(([x, z]) => new THREE.Vector4(x, z, x, z)));
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.392, 96).rotateX(-Math.PI / 2), river(clock, pools, new THREE.Vector2(front.x * land0, front.z * land0), new THREE.Vector2(dir.x * 0.392, dir.z * 0.392)));
  water.position.y = WATER;
  group.add(water);
  const drop = PEAK - WATER;
  // the spring: a round basin with a kerb of even cobbles, open where the water leaves
  const basinAt = 0.056;
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + ((i - 5) / 11) * TAU * 0.86;
    const p = out(basinAt, PEAK + 0.0008).addScaledVector(front, 0.0132 * Math.cos(a)).addScaledVector(across, 0.0132 * Math.sin(a));
    stone(p.x, p.y, p.z, 0.0036);
  }
  // behind the water the cliff itself steps forward: a rib of the same layers, from the turf down into the pool
  {
    const s = new Skin();
    const rows = Math.round((PEAK - 0.012 - WATER + 0.01) / 0.0165);
    const ribs = 11;
    const at = (l: number, i: number): P3 => {
      const u = l / rows;
      const a = ((i / (ribs - 1)) * 2 - 1) * (Math.PI / 2);
      const wave = 0.0016 * Math.sin(i * 2.3 + l * 1.7) + (l % 3 === 1 ? 0.002 : 0);
      const reach = lip - 0.014 + (0.0145 + 0.036 * Math.sqrt(u) + wave) * Math.cos(a);
      const p = out(reach, mix(PEAK - 0.012, WATER - 0.01, u)).addScaledVector(across, (0.021 + 0.011 * u + wave) * Math.sin(a));
      return [p.x, p.y, p.z];
    };
    for (let l = 0; l < rows; l++) for (let i = 0; i + 1 < ribs; i++) s.quad(at(l, i), at(l, i + 1), at(l + 1, i), at(l + 1, i + 1), layer((at(l, i)[1] + at(l + 1, i)[1]) / 2), 0.09);
    land.push(s.geometry());
  }
  const course = [out(basinAt + 0.004, PEAK + 0.0016), out((basinAt + lip) / 2 + 0.003, PEAK + 0.0018), out(lip + 0.006, PEAK + 0.0016), ...[0.12, 0.3, 0.55, 0.8, 1].map((u) => out(lip + 0.0085 + 0.0385 * Math.sqrt(u), PEAK + 0.001 - drop * u))];
  group.add(cascade(clock, course, (u) => 0.019 + 0.013 * u, across, front, 1));
  const well = new THREE.Mesh(new THREE.CircleGeometry(0.0128, 28).rotateX(-Math.PI / 2), river(clock, [new THREE.Vector4(9, 9, 9, 9)], new THREE.Vector2(front.x * -0.004, front.z * -0.004), new THREE.Vector2(front.x * 0.02, front.z * 0.02)));
  well.position.copy(out(basinAt, PEAK + 0.0014));
  group.add(well);
  const run = dir.clone();
  const runAcross = V(dir.z, 0, -dir.x);
  const spill = (r: number, y: number) => run.clone().multiplyScalar(r).setY(y);
  group.add(cascade(clock, [spill(0.386, WATER + 0.0006), spill(0.416, WATER + 0.0004), spill(0.43, WATER - 0.0016), spill(0.439, WATER - 0.0085), spill(0.446, WATER - 0.0175), spill(0.451, TABLE + 0.004)], (u) => 0.04 - 0.002 * u, runAcross, run, 0.5));
  const basin = new THREE.Mesh(new THREE.CircleGeometry(0.036, 40).rotateX(-Math.PI / 2), river(clock, [new THREE.Vector4(9, 9, 9, 9)], new THREE.Vector2(run.x * -0.02, run.z * -0.02), new THREE.Vector2(run.x * 0.05, run.z * 0.05)));
  basin.position.set(pond.x, TABLE + 0.004, pond.z);
  group.add(basin);
  yield;
  group.add(solid(land));
  yield;

  // drops thrown up where the water lands, and mist over the pool
  const DROPS = 46;
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0017, 0), new THREE.MeshBasicMaterial({ color: '#f2fdff', toneMapped: false }), DROPS);
  drops.frustumCulled = false;
  const throwing = Array.from({ length: DROPS }, (_, i) => ({ small: i % 4 === 0, a: between(0, TAU), v: between(0.4, 1), at: rnd(), side: between(-1, 1) }));
  group.add(drops);
  const puff = canvas(64, (c) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(255,255,255,.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const mist = Array.from({ length: 13 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false, color: '#eefaff' }));
    group.add(s);
    return { s, pool: i < 6, a: between(0, TAU), r: between(0.1, 0.34), size: between(0.08, 0.15) };
  });
  const dip = TRAPS.map(() => 0);
  const ps = cloth.getAttribute('position') as THREE.BufferAttribute;

  return {
    group,
    acorn,
    dip,
    open: (spaces) => bridges.forEach((b, i) => (b.want = spaces.includes(TRAPS[i]!) ? 1 : 0)),
    tick(time, dt) {
      clock.time.value = time;
      bridges.forEach((b, i) => {
        b.open += THREE.MathUtils.clamp(b.want - b.open, -dt * 3.2, dt * 3);
        // falls open and bounces at the end; closes gently
        const u = b.open;
        const swing = b.want ? (u < 0.7 ? (u / 0.7) ** 2 : 1 - 0.1 * Math.sin(((u - 0.7) / 0.3) * Math.PI)) : u * u * (3 - 2 * u);
        for (const d of b.doors) d.o.rotation.z = d.side * swing * 1.62;
        b.sag.value = dip[i]!;
        b.plate.position.y = SPACE[TRAPS[i]! - 1]!.y + dip[i]!;
      });
      throwing.forEach((d, i) => {
        const u = (time * 1.5 * d.v + d.at) % 1;
        const [cx, cy, cz, k] = d.small ? [run.x * 0.459, TABLE + 0.005, run.z * 0.459, 0.5] : [front.x * land0, WATER, front.z * land0, 1];
        const r = (0.006 + 0.026 * u * d.v) * k;
        o.position.set(cx + r * Math.sin(d.a), cy + 0.08 * k * d.v * u * (1 - u), cz + r * Math.cos(d.a));
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(k * (1 - u * 0.6));
        o.updateMatrix();
        drops.setMatrixAt(i, o.matrix);
      });
      drops.instanceMatrix.needsUpdate = true;
      for (const m of mist) {
        if (m.pool) {
          const u = (time * 0.22 + m.a) % 1;
          m.s.position.set(front.x * land0 + 0.02 * Math.sin(m.a * 5), WATER + 0.006 + 0.03 * u, front.z * land0 + 0.02 * Math.cos(m.a * 5));
          m.s.scale.setScalar(0.03 + 0.05 * u);
          m.s.material.opacity = 0.32 * Math.sin(Math.PI * u);
        } else {
          const a = m.a + time * 0.03;
          m.s.position.set(m.r * Math.cos(a), WATER + 0.018 + 0.004 * Math.sin(time * 0.5 + m.a), m.r * Math.sin(a));
          m.s.scale.set(m.size, m.size * 0.45, 1);
          m.s.material.opacity = 0.09;
        }
      }
      for (let i = 0; i < ps.count; i++) ps.setZ(i, 0.005 * Math.sin(time * 5 - ps.getX(i) * 130) * (ps.getX(i) / 0.048));
      ps.needsUpdate = true;
    },
  };
}
