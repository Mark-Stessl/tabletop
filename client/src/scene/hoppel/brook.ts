// The brook for Hoppelstumpf: a green hill, a brook that winds down round it from a spring, stones and lily pads in
// the water, a mill, and the clover with the finish on top. All shapes are made here.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Steps } from '../bites';
import { TRAPS } from './gorge';
import { type Board, type Clock, type P2, type P3, NOISE, OUT, type Seat, Skin, TABLE, TAU, V, between, canvas, cascade, flat, garden, layer, mix, pawPrint, pick, place, ramp, reseed, river, rnd, solid, tube } from './parts';

const D = Math.PI / 180;
const trap = (space: number) => TRAPS.includes(space);

// ---------- the way: everything is measured in degrees `t` along the brook, from its mouth up to the spring ----------

const WAY: P2[] = [
  [-0.2235, 0.3121], [-0.133, 0.3526], [-0.034, 0.368], [0.0662, 0.356], [0.1586, 0.3171], [0.2358, 0.2545], [0.2927, 0.1709], [0.3222, 0.0754],
  [0.3217, -0.0247], [0.2905, -0.1196], [0.2313, -0.1995], [0.1489, -0.2564], [0.052, -0.2825], [-0.0469, -0.2737], [-0.1369, -0.2302], [-0.2046, -0.1563],
  [-0.2388, -0.0623], [-0.2328, 0.0368], [-0.1858, 0.1249], [-0.1054, 0.1834], [-0.0075, 0.1983], [0.0859, 0.1632], [0.1463, 0.0851], [0.152, -0.0137],
];
const T0 = 126;
/** the brook runs from here to here, the hilltop begins one turn before its end */
const [START, END] = [-40, 494];
const HILL = END - 360;
const WALL = START + 360;
/** the rim of the hill, and where (in degrees) the brook leaves over it */
const RIM = 0.436;
const OUTLET = 148;
const TS: number[] = [];
for (const [x, z] of WAY) {
  let t = T0 - Math.atan2(z, x) / D;
  while (t < (TS.at(-1) ?? 0) - 1) t += 360;
  TS.push(t);
}
const RS = WAY.map(([x, z]) => Math.hypot(x, z) * 0.955);
/** how far from the middle the brook runs */
const R = (t: number) => {
  if (t <= TS[0]!) return RS[0]!;
  const i = TS.findIndex((s) => t <= s);
  return i > 0 ? mix(RS[i - 1]!, RS[i]!, (t - TS[i - 1]!) / (TS[i]! - TS[i - 1]!)) : RS[23]! - (t - TS[23]!) * 0.0004;
};
const FALLS = [5, 10, 15, 20].map((k) => (TS[k - 1]! + TS[k]!) / 2);
const [LOW, STEP, PEAK] = [0.563, 0.021, 0.676];
/** the water, and the land beside it: at a fall the land slopes, only the water drops */
const H = (t: number) => FALLS.reduce((y, f) => y + STEP * ramp(t, f - 1.6, f + 1.6), LOW);
const HS = (t: number) => FALLS.reduce((y, f) => y + STEP * ramp(t, f - 5.5, f + 4.5), LOW);
const xz = (t: number, r: number): P2 => [r * Math.cos((T0 - t) * D), r * Math.sin((T0 - t) * D)];
const pt = (t: number, r: number, y: number): P3 => {
  const [x, z] = xz(t, r);
  return [x, y, z];
};
const SPOTS = TS.map((t, i) => pt(t, RS[i]!, H(t) + (trap(i + 1) ? 0.009 : 0.0135)));

/** the middle of the hilltop: the point farthest from its edge */
const MID: P2 = [-0.036, -0.045];
const GOAL = 0.076;
/** where a rabbit stands on each space, the clover, and the winner's place beside it */
export const SPACE = SPOTS.map((p) => V(...p));
export const CLOVER = V(MID[0], PEAK - 0.0058, MID[1]);
export const TOP = (() => {
  const way = V(SPOTS[23]![0] - MID[0], 0, SPOTS[23]![2] - MID[1]).setLength(0.06);
  return V(MID[0] + way.x, PEAK + 0.0034, MID[1] + way.z);
})();
/** the stairs up to the first space: halfway up and on top */
const [STEPS, TREAD] = [6, 0.0105];
const RISE = (LOW + 0.0015 - TABLE) / STEPS;
export const STAIRS = [V(...pt(TS[0]!, RIM + 0.004 + 3 * TREAD, TABLE + 3.4 * RISE)), V(...pt(TS[0]!, RIM - 0.012, LOW + 0.012))];

// ---------- the shape of the hill ----------

const wobble = (t: number, k: number) => 0.0035 * Math.sin(t * 0.13 + k) + 0.0025 * Math.sin(t * 0.31 + k * 2);
/** the torn lower edge of the turf, `m` metres along it */
const drip = (m: number) => 0.0066 + 0.0026 * Math.sin(m * 180 + 1.3 * Math.sin(m * 41)) + 0.0014 * Math.sin(m * 93 + 2);
/** 1 where the brook leaves over the rim */
const gapAt = (t: number) => (t < 0 ? 1 - ramp(Math.abs(T0 - t - OUTLET), 3.5, 10) : 0);
const topAt = (t: number) => mix(HS(t) + 0.012, H(t) - 0.007, gapAt(t));
const rimAt = (t: number) => RIM - 0.006 + wobble(t, 7) * 0.8 - (t < START ? 0.03 * ((START - t) / 18) : 0);
const bankAt = (t: number) => R(t) + 0.064 + wobble(t, 7) - (t > END ? (t - END) * 0.002 : 0);
const hillAt = (t: number) => R(t) - 0.066 + wobble(t, 4);

/** a point on an edge of the land: height of the turf, foot of the rock, how wet, the way out, metres along */
interface Edge { x: number; z: number; top: number; base: number; gap: number; nx: number; nz: number; m: number }
type Raw = [x: number, z: number, top: number, base: number, gap: number];
/** an edge of the land as one line: evenly spaced, corners rounded */
function edge(raw: Raw[], closed: boolean): Edge[] {
  const P: Raw[] = [];
  const gapLen = 0.002;
  let rest = 0;
  for (let i = 1; i < raw.length; i++) {
    const [a, b] = [raw[i - 1]!, raw[i]!];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let u = rest;
    for (; u < d; u += gapLen) P.push(a.map((v, k) => mix(v, b[k]!, u / d)) as Raw);
    rest = u - d;
  }
  const n = P.length;
  const at = (Q: Raw[], i: number) => Q[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]!;
  const W = 8;
  let Q = P;
  for (let pass = 0; pass < 3; pass++)
    Q = Q.map((_, i) => {
      const sum: Raw = [0, 0, 0, 0, 0];
      for (let k = -W; k <= W; k++) at(Q, i + k).forEach((v, j) => (sum[j]! += v / (2 * W + 1)));
      return sum;
    });
  const ways = Q.map((_, i): P2 => {
    const [a, b] = [at(Q, i - 3), at(Q, i + 3)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
  const sign = ways[0]![0] * Q[0]![0] + ways[0]![1] * Q[0]![1] > 0 ? 1 : -1;
  return Q.map((q, i) => {
    let base = 9;
    for (let k = -14; k <= 14; k++) base = Math.min(base, at(P, i + k)[3]);
    return { x: q[0], z: q[1], top: q[2], base, gap: q[4], nx: ways[i]![0] * sign, nz: ways[i]![1] * sign, m: i * gapLen };
  });
}
type Along = (t: number) => number;
const line = (from: number, to: number, r: Along, top: Along, base: Along): Raw[] => {
  const n = Math.round((to - from) * 2);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = mix(from, to, i / n);
    return [...xz(t, r(t)), top(t), base(t), gapAt(t)];
  });
};
/** both edges, worked out when they are first needed */
let edges: { shore: Edge[]; hilltop: Edge[] } | null = null;
const land = () =>
  (edges ??= {
    // the outside of the hill: round the rim, in along the cliff over the wheel, and up with the brook
    shore: edge(
      [
        ...line(START - 18, WALL, rimAt, (t) => (t < START ? LOW + 0.0112 : topAt(t)), () => TABLE - 0.002),
        ...Array.from({ length: 12 }, (_, i): Raw => [...xz(WALL, mix(rimAt(WALL), bankAt(WALL), (i + 1) / 12)), topAt(WALL), LOW - 0.016, 0]),
        ...line(WALL, END + 10, bankAt, topAt, (t) => HS(t - 360) + 0.004),
      ],
      false,
    ),
    // the hilltop, one closed line
    hilltop: edge(
      [...line(HILL, END, hillAt, () => PEAK, (t) => HS(t) + 0.004), ...Array.from({ length: 24 }, (_, i): Raw => [...xz(END, mix(hillAt(END), hillAt(HILL), (i + 1) / 24)), PEAK, HS(HILL) - 0.002, 0])],
      true,
    ),
  });
const shoreAt = (t: number) => {
  const [ax, az] = xz(t, 1);
  let r = 9;
  for (const q of land().shore) {
    const l = Math.hypot(q.x, q.z);
    if (q.m > 0.25 && q.m < 2.95 && l > 0.3 && (q.x * ax + q.z * az) / l > 0.99997) r = Math.min(r, l);
  }
  return r;
};
/** the turf turns to sand towards the way out */
const wetten = (gap: number) => (c: string) => new THREE.Color(c).lerp(new THREE.Color('#b98d57'), Math.min(1, gap * 1.6)).getStyle();
/** one cut through the ground, as distance from the middle, height and colour: inner bank, brook, outer bank */
function profile(t: number): [number, number, string][] {
  const [r, h, g, gap, top] = [R(t), H(t), HS(t), gapAt(t), topAt(t)];
  const w = 0.0375 + wobble(t, 1) * 0.6;
  const bank = (y: number) => mix(y, h - 0.007, gap);
  const wet = wetten(gap);
  const from = t < HILL ? Math.min(r - 0.06, R(t + 360) + 0.046) : hillAt(t) - 0.012;
  const out = t < WALL - 24 ? rimAt(t) - 0.009 : t < WALL - 2.6 ? shoreAt(t) - 0.009 : t < WALL - 0.4 ? mix(shoreAt(WALL - 2.6) - 0.009, bankAt(WALL) - 0.009, (t - WALL + 2.6) / 2.2) : bankAt(t) - 0.009;
  return [
    [from, g + 0.0118, '#79b53c'],
    [r - w - 0.011, g + 0.012, '#7fbb40'],
    [r - w - 0.006, mix(g, h, 0.4) + 0.0113, '#8cc648'],
    [r - w - 0.0025, h + 0.0088, '#95cc50'],
    [r - w - 0.0006, h + 0.005, '#b9c566'],
    [r - w + 0.0012, h + 0.001, '#e2bd84'],
    [r - w + 0.0045, h - 0.005, '#c79a5e'],
    [r - w + 0.01, h - 0.012, '#c79a5e'],
    [r + w - 0.01, h - 0.012, '#c79a5e'],
    [r + w - 0.0045, h - 0.0052, '#c79a5e'],
    [r + w - 0.0012, bank(h + 0.001), wet('#e2bd84')],
    [r + w + 0.0006, bank(h + 0.005), wet('#b9c566')],
    [r + w + 0.0025, bank(h + 0.0088), wet('#95cc50')],
    [r + w + 0.006, bank(mix(g, h, 0.4) + 0.0113), wet('#8cc648')],
    [r + w + 0.011, top, wet('#7fbb40')],
    [Math.max(r + w + 0.012, out), top, wet('#7fbb40')],
  ];
}

// ---------- soft shapes: the gorge's painted look without its hard edges ----------

function dyed(pos: number[], col: number[], idx: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** a smooth sheet through rows of points, coloured point by point */
function sheet(rows: [P3, string][][]) {
  const [pos, col, idx]: number[][] = [[], [], []];
  const c = new THREE.Color();
  const m = rows[0]!.length;
  rows.forEach((row, i) =>
    row.forEach(([p, color], k) => {
      pos!.push(...p);
      c.set(color).multiplyScalar(1 + 0.025 * Math.sin(p[0] * 170 + 3 * Math.sin(p[2] * 120)));
      col!.push(c.r, c.g, c.b);
      const q = i * m + k;
      if (i && k) idx!.push(q - m - 1, q - m, q - 1, q - m, q, q - 1);
    }),
  );
  const g = dyed(pos!, col!, idx!);
  const ny = g.getAttribute('normal');
  let up = 0;
  for (let i = 0; i < ny.count; i++) up += ny.getY(i);
  if (up >= 0) return g;
  for (let i = 0; i < idx!.length; i += 3) [idx![i], idx![i + 1]] = [idx![i + 1]!, idx![i]!];
  return dyed(pos!, col!, idx!);
}
const GREY = ['#a89e8c', '#b8ae9b', '#c8beaa', '#d6ccb8', '#b0a999'];
let ball: THREE.BufferGeometry | null = null;
/** a stone rounded by the water: size along, up, across */
function pebble([x, y, z]: P3, [a, b, c]: P3, turn = 0, tone = pick(GREY)) {
  if (!ball) {
    const g = new THREE.IcosahedronGeometry(1, 3);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    ball = mergeVertices(g, 1e-4);
  }
  const p = ball.getAttribute('position');
  const [pos, col]: number[][] = [[], []];
  const k = [between(0, 6), between(0, 6), between(0, 6)] as const;
  const t = new THREE.Color(tone).multiplyScalar(between(0.94, 1.06));
  const [cs, sn] = [Math.cos(turn), Math.sin(turn)];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)] as const;
    const bump = 1 + 0.07 * Math.sin(v[0] * 2.3 + k[0]) + 0.06 * Math.sin(v[2] * 2.7 + k[1]) + 0.04 * Math.sin(v[1] * 3.1 + k[2]);
    const [px, py, pz] = v.map((q) => Math.sign(q) * Math.abs(q) ** 0.86 * bump) as P3;
    const shade = 0.86 + 0.18 * (v[1] * 0.5 + 0.5);
    pos!.push(x + px * a * cs + pz * c * sn, y + py * b, z - px * a * sn + pz * c * cs);
    col!.push(t.r * shade, t.g * shade, t.b * shade);
  }
  return dyed(pos!, col!, [...ball.getIndex()!.array]);
}
function smooth(parts: THREE.BufferGeometry[]) {
  const m = flat();
  m.flatShading = false;
  m.customProgramCacheKey = () => 'brook soft';
  const o = new THREE.Mesh(mergeGeometries(parts)!, m);
  o.castShadow = o.receiveShadow = true;
  return o;
}

// ---------- water ----------

function stream(clock: Clock) {
  const [pos, uv, steep, open, idx]: number[][] = [[], [], [], [], []];
  const [n, m] = [700, 8];
  let run = 0;
  let last: THREE.Vector3 | null = null;
  for (let i = 0; i <= n; i++) {
    const t = mix(START - 2, END + 1.5, i / n);
    const [r, h] = [R(t), H(t)];
    const p = V(...pt(t, r, h));
    if (last) run += Math.hypot(p.x - last.x, p.z - last.z);
    last = p;
    const near = Math.min(...FALLS.map((f) => (t - f > 1.8 ? 9 : t - f > -1.8 ? 0 : (f - 1.8 - t) / 4)));
    const gap = t < 0 ? 1 - ramp(Math.abs(T0 - t - OUTLET), 3, 9.5) : 0;
    for (let k = 0; k <= m; k++) {
      const s = (k / m) * 2 - 1;
      const off = s * (s > 0 ? mix(0.043, RIM - 0.008 - r, gap) : 0.043);
      pos!.push(...pt(t, r + off, h + 0.0005));
      uv!.push(run, off);
      open!.push(s > 0 ? gap : 0);
      steep!.push(Math.max(0, 1 - near));
      const b = i * (m + 1) + k;
      const a = b - m - 1;
      if (i && k < m) idx!.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(idx!);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos!, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv!, 2));
  g.setAttribute('open', new THREE.Float32BufferAttribute(open!, 1));
  g.setAttribute('steep', new THREE.Float32BufferAttribute(steep!, 1));
  const stones = SPOTS.map((p, i) => new THREE.Vector4(p[0], p[2], p[1], trap(i + 1) ? 0.026 : 0.0255));
  return new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time: clock.time, stones: { value: stones } },
      vertexShader: 'attribute float steep, open; varying vec2 u; varying vec3 p; varying float st, op; void main(){ u=uv; op=open; st=steep; p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float time; uniform vec4 stones[24]; varying vec2 u; varying vec3 p; varying float st, op;${NOISE}
void main(){
  float d=1.; for(int i=0;i<24;i++) if(abs(stones[i].z-p.y)<.03) d=min(d,length(p.xz-stones[i].xy)-stones[i].w);
  float across=u.y, run=u.x+time*mix(.03,.055,st);
  vec2 warp=vec2(noise(vec2(run*16.,across*30.)),noise(vec2(run*16.+9.,across*30.)));
  float w=fbm(vec2(run*26.,across*44.)+warp*2.2);
  float side=mix(.0365-abs(across),.05,smoothstep(.0,.55,op)), edge=min(d,side);
  vec3 c=mix(vec3(.03,.33,.50),vec3(.06,.55,.68),smoothstep(.25,.7,w));
  c=mix(c,vec3(.20,.74,.76),smoothstep(.016,.0,edge)*.7);
  c=mix(c,vec3(.66,.94,.95),smoothstep(.63,.70,w)*.6);
  float ring=sin((edge+w*.01)*480.-time*1.8);
  float foam=smoothstep(.0045,.0015,edge+(w-.5)*.006)+smoothstep(.55,.9,ring)*smoothstep(.016,.003,edge)*.45;
  float streak=smoothstep(.42,.62,fbm(vec2(u.x*22.+time*1.6,across*190.)));
  foam+=st*(.35+.65*streak);
  c=mix(c,vec3(.94,.99,1.),clamp(foam,0.,1.)*.92);
  gl_FragColor=vec4(c,1.);${OUT}`,
    }),
  );
}
/** the brook going over the rim: starts as the brook's own water, turns white as it falls */
function spill(clock: Clock, path: THREE.Vector3[], width: (u: number) => number, across: THREE.Vector3, front: THREE.Vector3, len: number, from: number) {
  const curve = new THREE.CatmullRomCurve3(path);
  const g = new THREE.PlaneGeometry(1, 1, 12, 60);
  const [pos, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  for (let i = 0; i < pos.count; i++) {
    const [u, q] = [1 - uv.getY(i), uv.getX(i) * 2 - 1];
    const p = curve.getPointAt(u).addScaledVector(across, (q * width(u)) / 2).addScaledVector(front, 0.007 * (1 - q * q) * ramp(u, from, from + 0.3));
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  return new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { time: clock.time, len: { value: len }, from: { value: from } },
      vertexShader: 'varying vec2 u; void main(){ u=vec2(uv.x,1.-uv.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float time,len,from; varying vec2 u;${NOISE}
void main(){
  float fall=smoothstep(from-.12,from+.3,u.y), run=u.y*len*16.-time*mix(.8,2.1,fall);
  float w=fbm(vec2(u.x*3.2,run*.55)), a=fbm(vec2(u.x*13.,run)), b=noise(vec2(u.x*30.+3.,run*1.3));
  vec3 calm=mix(vec3(.03,.33,.50),vec3(.06,.55,.68),smoothstep(.25,.7,w)); calm=mix(calm,vec3(.66,.94,.95),smoothstep(.63,.70,w)*.5);
  vec3 c=mix(calm,mix(vec3(.10,.55,.70),vec3(.40,.83,.90),smoothstep(.25,.6,a)),fall);
  c=mix(c,vec3(.95,1.,1.),clamp(fall*(smoothstep(.5,.68,a)*.85+smoothstep(.72,.85,b)*.5)+smoothstep(.76,1.,u.y)*.8,0.,1.));
  float side=min(u.x,1.-u.x)+(a-.5)*.1*fall;
  float alpha=smoothstep(.0,mix(.3,.07,fall),side)*smoothstep(.0,from*.95,u.y+(w-.5)*.12)*smoothstep(1.,.93,u.y+(b-.5)*.1);
  gl_FragColor=vec4(c,alpha);${OUT}`,
    }),
  );
}
/** the whirl under an open lily pad */
const whirl = (clock: Clock) =>
  new THREE.Mesh(
    new THREE.CircleGeometry(0.0258, 36).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { time: clock.time },
      vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float time; varying vec2 u;${NOISE}
void main(){
  float r=length(u), a=atan(u.y,u.x);
  float arm=sin(a*3.+r*9.+time*5.)*.5+.5, w=noise(vec2(a*2.+time*2.,r*7.));
  vec3 c=mix(vec3(.01,.07,.14),vec3(.05,.46,.60),smoothstep(.1,.95,r));
  c=mix(c,vec3(.80,.97,1.),smoothstep(.62,.95,arm+(w-.5)*.35)*smoothstep(.2,.7,r)*.85);
  c=mix(c,vec3(.94,.99,1.),smoothstep(.86,1.,r));
  gl_FragColor=vec4(c,1.);${OUT}`,
    }),
  );

// ---------- pictures ----------

const stoneArt = () =>
  canvas(256, (c) => {
    const g = c.createRadialGradient(118, 108, 10, 128, 128, 128);
    g.addColorStop(0, '#f1ead9');
    g.addColorStop(1, '#cfc4ad');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(110,100,85,.14)' : 'rgba(255,255,250,.3)';
      c.fillRect(rnd() * 256, rnd() * 256, between(2, 7), between(2, 5));
    }
    c.lineWidth = 7;
    c.strokeStyle = '#9c8f78';
    c.beginPath();
    c.arc(128, 128, 106, 0, TAU);
    c.stroke();
    pawPrint(c, '#6d6252', '#fffdf2');
  });
const lilyArt = () =>
  canvas(256, (c) => {
    const g = c.createRadialGradient(128, 128, 10, 128, 128, 128);
    g.addColorStop(0, '#8ddb4e');
    g.addColorStop(1, '#3f9a3a');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#c4f07f';
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = 5;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.3;
      c.beginPath();
      c.moveTo(128, 128);
      c.lineTo(128 + 104 * Math.cos(a), 128 + 104 * Math.sin(a));
      c.stroke();
    }
    c.lineWidth = 8;
    c.strokeStyle = '#d8f7a0';
    c.beginPath();
    c.arc(128, 128, 112, 0, TAU);
    c.stroke();
    // the crack that warns of the trap
    for (const [color, w] of [['#d8f7a0', 20], ['#1f5a2a', 10]] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      for (const l of [[128, 40, 112, 92, 142, 128, 116, 168, 130, 214], [142, 128, 190, 108], [116, 168, 70, 180]]) {
        c.beginPath();
        for (let i = 0; i < l.length; i += 2) c.lineTo(l[i]!, l[i + 1]!);
        c.stroke();
      }
    }
  });
/** cream with a chequered edge and its name in green */
const goalArt = () =>
  canvas(1024, (c) => {
    const g = c.createRadialGradient(512, 512, 60, 512, 512, 500);
    g.addColorStop(0, '#e6d3a4');
    g.addColorStop(1, '#f3e6c4');
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 1024);
    c.translate(512, 512);
    const n = 44;
    [[508, 468], [468, 428]].forEach(([a, b], o) => {
      for (let i = 0; i < n; i++) {
        c.fillStyle = (i + o) % 2 ? '#fff6e0' : '#2f2623';
        c.beginPath();
        c.arc(0, 0, a!, (i / n) * TAU, ((i + 1) / n) * TAU);
        c.arc(0, 0, b!, ((i + 1) / n) * TAU, (i / n) * TAU, true);
        c.fill();
      }
    });
    c.strokeStyle = '#c99a3a';
    c.lineWidth = 12;
    c.beginPath();
    c.arc(0, 0, 420, 0, TAU);
    c.stroke();
    c.font = '900 176px "Trebuchet MS", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.strokeStyle = '#fffaf0';
    c.fillStyle = '#2f7d3c';
    c.lineWidth = 26;
    [...'ZIEL'].forEach((ch, i) => {
      c.save();
      c.rotate([0.52, 0.2, -0.13, -0.5][i]!);
      c.strokeText(ch, 0, 322);
      c.fillText(ch, 0, 322);
      c.restore();
    });
  });

// ---------- the board ----------

/** in small steps, to be spread over many frames */
export function* layBrook(seats: Seat[] = []): Steps<Board> {
  reseed(11);
  const group = new THREE.Group();
  const clock: Clock = { time: { value: 0 } };
  const hard: THREE.BufferGeometry[] = [];
  const soft: THREE.BufferGeometry[] = [];
  const { add, grass, flower, mushroom, bush, pine, room } = garden(hard);
  const { shore, hilltop } = land();
  yield;

  // the ground: one sheet along the brook, and the lawn on the hilltop a little inside its edge
  {
    const n = Math.round((END + 24 - START) / 0.35);
    const rows: [P3, string][][] = [];
    for (let i = 0; i <= n; i++) {
      const t = mix(START - 16, END + 8, i / n);
      rows.push(profile(t).map(([r, y, c]) => [pt(t, r, y), c]));
      if (i % 120 === 0) yield;
    }
    soft.push(sheet(rows));
    const shape = new THREE.Shape(hilltop.filter((_, i) => i % 3 === 0).map((q) => new THREE.Vector2(q.x - q.nx * 0.008, -(q.z - q.nz * 0.008))));
    const lawn = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, PEAK, 0);
    const c = new THREE.Color('#7fbb40');
    const at = lawn.getAttribute('position').array;
    soft.push(dyed([...at], Array.from(at, (_, i) => [c.r, c.g, c.b][i % 3]!), [...lawn.getIndex()!.array]));
  }
  yield;
  // cliffs: a soft turf edge with rock under it, one unbroken band each
  const s = new Skin();
  for (const [list, closed, spread] of [[shore, false, 0.018], [hilltop, true, 0.011]] as const) {
    const ring = closed ? [...list, list[0]!] : list;
    const spot = (q: Edge, o: number, y: number): P3 => [q.x + q.nx * o, y, q.z + q.nz * o];
    soft.push(
      sheet(
        ring.map((q) => {
          const wet = wetten(q.gap);
          const y = q.top;
          const d = y - 0.0045 - drip(q.m) * (1 - q.gap);
          const cut: [number, number, string][] = [[-0.017, y - 0.0001, '#7fbb40'], [-0.007, y + 0.0002, '#7fbb40'], [-0.001, y - 0.0003, '#86c246'], [0.0028, y - 0.0018, '#95cc50'], [0.005, y - 0.005, '#8fc84a'], [0.0054, d, '#5f9f31'], [0.0008, d + 0.001, '#4f8a2a']];
          return cut.map(([o, h, c]) => [spot(q, o, h), wet(c)]);
        }),
      ),
    );
    yield;
    const rock = ring.filter((_, i) => i % 5 === 0);
    if (closed) rock.push(ring[0]!);
    const f = (q: Edge, l: number) => {
      const [u, a] = [l / 6, q.m * 60];
      const rough = l && l < 6 ? 0.0018 * Math.sin(a + l * 1.7) + 0.0014 * Math.sin(a * 2.3 + l) : 0;
      return spot(q, mix(0.0012, spread, u) + (l === 2 || l === 4 ? 0.003 : 0) + rough, mix(q.top - 0.006, q.base, u));
    };
    for (let i = 1; i < rock.length; i++)
      for (let l = 0; l < 6; l++) {
        const [a, b] = [rock[i - 1]!, rock[i]!];
        s.quad(f(b, l), f(a, l), f(b, l + 1), f(a, l + 1), layer(f(a, l)[1] - 0.003), 0.08);
      }
    yield;
  }
  hard.push(s.geometry());
  const toEdge = (x: number, z: number) => {
    let d = 9;
    for (const list of [shore, hilltop]) for (let i = 0; i < list.length; i += 2) d = Math.min(d, Math.hypot(list[i]!.x - x, list[i]!.z - z));
    return d;
  };
  /** the height of the ground */
  const top = (t: number, r: number) => {
    if (t > HILL && r < hillAt(t)) return PEAK;
    const p = profile(t);
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1]!, p[i]!];
      if (r <= b[0] && r >= a[0]) return mix(a[1], b[1], (r - a[0]) / Math.max(1e-6, b[0] - a[0]));
    }
    return topAt(t);
  };

  // stones at the water: a big one with small ones leaning on it
  const family = (t: number, q: number, k: number) => {
    const y = H(t);
    for (const [dt, off, size] of [[0, 0, 0.0098], [2.1, -0.0012, 0.0066], [-1.7, -0.0008, 0.0058], [3.4, 0.0006, 0.0042]] as const) {
      const g = t + dt * (0.36 / R(t)) * k * 0.62;
      const [x, z] = xz(g, R(g) + q * (0.0395 + off));
      soft.push(pebble([x, y + size * k * 0.22 + 0.001, z], [size * k * 1.15, size * k * 0.72, size * k * 0.92], -(T0 - t) * D + Math.PI / 2 + between(-0.3, 0.3)));
    }
  };
  for (const f of FALLS) for (const q of [-1, 1]) family(f - 0.6, q, 1.12);
  for (const [t, q] of [[-9, -1], [38, 1], [70, -1], [101, 1], [133, -1], [178, 1], [222, -1], [262, 1], [300, -1], [330, 1], [372, -1], [404, 1], [440, -1], [470, 1]] as const)
    if (FALLS.every((f) => Math.abs(f - t) > 9)) family(t, q, between(0.72, 0.9));
  /** a kerb of stones set close to each other */
  const kerb = (cx: number, y: number, cz: number, rad: number, count: number, high: number, deep: number, skip: (a: number) => boolean = () => false) => {
    const len = (Math.PI * rad) / count;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      if (!skip(a)) soft.push(pebble([cx + rad * Math.cos(a), y, cz + rad * Math.sin(a)], [len * between(0.98, 1.08), high * between(0.92, 1.08), deep], -a + Math.PI / 2, GREY[(i * 3 + (i % 4)) % 5]));
    }
  };
  yield;

  // the mill, its wheel in the brook in front of the wall
  const mill = new THREE.Group();
  const wheel = new THREE.Group();
  {
    const [BEAM, PLASTER] = ['#8a5a30', '#f6e3bd'];
    const M = garden();
    const box = (w: number, h: number, d: number, at: P3, c: string, ry = 0, rz = 0) => M.add(place(new THREE.BoxGeometry(w, h, d), at, ry, 0, rz), c, 0.05);
    box(0.074, 0.018, 0.064, [0, 0.007, 0], '#9b8f7d');
    const base: THREE.BufferGeometry[] = [];
    for (const z of [-0.032, 0.032]) for (let i = 0; i < 7; i++) base.push(pebble([mix(-0.035, 0.035, i / 6), 0.006, z], [0.0066, 0.0085, 0.005]));
    for (const x of [-0.037, 0.037]) for (let i = 0; i < 5; i++) base.push(pebble([x, 0.006, mix(-0.025, 0.025, i / 4)], [0.005, 0.0085, 0.0068]));
    mill.add(smooth(base));
    box(0.068, 0.046, 0.058, [0, 0.038, 0], PLASTER);
    for (const x of [-0.034, 0, 0.034]) for (const z of [-0.0295, 0.0295]) box(0.0052, 0.048, 0.0042, [x, 0.038, z], BEAM);
    for (const z of [-0.0295, 0.0295]) {
      for (const y of [0.017, 0.039, 0.06]) box(0.073, 0.0048, 0.0044, [0, y, z], BEAM);
      box(0.004, 0.028, 0.0038, [-0.017, 0.028, z], BEAM, 0, 0.75);
      box(0.004, 0.028, 0.0038, [0.017, 0.05, z], BEAM, 0, -0.75);
    }
    for (const x of [-0.0345, 0.0345]) for (const y of [0.017, 0.039, 0.06]) box(0.0044, 0.0048, 0.062, [x, y, 0], BEAM);
    // gables and a shingled roof
    const gable = new THREE.Shape([[-0.031, 0], [0.031, 0], [0, 0.036]].map(([x, y]) => new THREE.Vector2(x, y)));
    M.add(place(new THREE.ExtrudeGeometry(gable, { depth: 0.066, bevelEnabled: false }).translate(0, 0, -0.033), [0, 0.061, 0], Math.PI / 2), PLASTER);
    for (const x of [-0.0335, 0.0335]) {
      box(0.0044, 0.032, 0.005, [x, 0.077, 0], BEAM);
      box(0.0044, 0.0045, 0.03, [x, 0.077, 0], BEAM);
    }
    for (const q of [-1, 1])
      for (let l = 0; l < 6; l++)
        for (let i = 0; i < 9; i++) {
          const u = l / 5.4;
          M.add(place(new THREE.BoxGeometry(0.0098, 0.0036, 0.013), [mix(-0.0385, 0.0385, (i + (l % 2) * 0.35) / 8.4), mix(0.055, 0.0985, u) + 0.001, q * mix(0.0405, 0.002, u)], 0, q * 0.86, 0), pick(['#d9492f', '#c93f2a', '#e25a3a', '#bb3826']), 0.06);
        }
    box(0.085, 0.005, 0.006, [0, 0.102, 0], '#8f2c1c');
    box(0.012, 0.028, 0.012, [-0.018, 0.099, -0.014], '#a3988a');
    box(0.015, 0.004, 0.015, [-0.018, 0.114, -0.014], '#7d7366');
    // door, window and its flower box
    box(0.013, 0.023, 0.003, [-0.0175, 0.028, 0.031], '#6b3f1f');
    box(0.012, 0.012, 0.003, [0.0175, 0.036, 0.031], '#ffdf7e');
    box(0.0014, 0.012, 0.0042, [0.0175, 0.036, 0.0312], '#6b3f1f');
    box(0.012, 0.0014, 0.0042, [0.0175, 0.036, 0.0312], '#6b3f1f');
    box(0.017, 0.003, 0.005, [0.0175, 0.0285, 0.032], '#d9793a');
    mill.add(solid(M.land));
    mill.position.set(...pt(304, 0.345, H(312) + 0.008));
    mill.scale.setScalar(0.92);
    mill.rotation.y = -(T0 - 304) * D + Math.PI / 2 + 0.25;
    const W = garden();
    for (const z of [-0.0085, 0.0085]) {
      W.add(place(new THREE.TorusGeometry(0.036, 0.0022, 5, 20), [0, 0, z]), BEAM);
      for (let i = 0; i < 4; i++) W.add(place(new THREE.BoxGeometry(0.072, 0.0034, 0.0028), [0, 0, z], 0, 0, (i * Math.PI) / 4), '#a8703c');
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      W.add(place(new THREE.BoxGeometry(0.0125, 0.0022, 0.02), [0.036 * Math.cos(a), 0.036 * Math.sin(a), 0], 0, 0, a), '#b98046');
    }
    W.add(place(new THREE.CylinderGeometry(0.0038, 0.0038, 0.05, 10), [0, 0, -0.012], 0, Math.PI / 2), '#6b3f1f');
    wheel.add(solid(W.land));
    wheel.position.set(...pt(START + 5.2, R(-35) + 0.002, LOW + 0.03));
    wheel.rotation.order = 'YXZ';
    wheel.rotation.y = -(T0 - START - 5.2) * D;
    group.add(mill, wheel);
  }
  yield;

  // plants
  const offGoal = (x: number, z: number) => Math.hypot(x - MID[0], z - MID[1]) - GOAL;
  const blocked = (x: number, z: number, k: number) => SPOTS.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.03 + k) || Math.hypot(x - mill.position.x, z - mill.position.z) < 0.055 + k || offGoal(x, z) < 0.014 + k;
  const tree = (x: number, y: number, z: number, k: number) => {
    add(place(new THREE.CylinderGeometry(0.0042 * k, 0.0066 * k, 0.034 * k, 7), [x, y + 0.016 * k, z]), '#8a5a30');
    for (const [dx, dy, dz, r] of [[0, 0.05, 0, 0.021], [0.014, 0.042, 0.004, 0.0145], [-0.013, 0.044, 0.006, 0.015], [0.002, 0.041, -0.014, 0.0145], [0.003, 0.064, 0.001, 0.0145]] as const)
      add(place(new THREE.IcosahedronGeometry(r * k, 1), [x + dx * k, y + dy * k, z + dz * k], between(0, 6), between(0, 3)), pick(['#5fae3a', '#78c247', '#4c9a35', '#8fd052']), 0.1);
  };
  const stand = (list: readonly (readonly [number, number, number])[], wide: (k: number) => number, plant: typeof tree) => {
    for (const [t, r, k] of list) {
      const [x, z] = xz(t, r);
      if (toEdge(x, z) > 0.014 && offGoal(x, z) > 0.03 && room(x, z, wide(k))) plant(x, top(t, r) - 0.001, z, k);
    }
  };
  stand([[232, 0.4, 1.25], [252, 0.395, 1.05], [205, 0.402, 1.1], [270, 0.375, 1.3], [285, 0.4, 0.95], [173, 0.408, 0.9], [160, 0.17, 1], [186, 0.15, 1.15], [214, 0.11, 0.95]], (k) => 0.02 * k, tree);
  stand([[220, 0.4, 1.3], [243, 0.41, 1.1], [262, 0.4, 1.4], [150, 0.2, 1.2], [171, 0.155, 1.4], [200, 0.13, 1.2], [280, 0.355, 1], [192, 0.41, 1]], () => 0.015, pine);
  yield;
  for (let i = 0; i < 620; i++) {
    if (i % 60 === 59) yield;
    const t = between(START + 3, END - 4);
    const r = between(t > HILL ? 0.065 : R(t) - 0.054, t < 320 ? RIM - 0.008 : R(t) + 0.062);
    const [x, z] = xz(t, r);
    // not in the water, on the way out, on the cliff of the hilltop or in front of the stairs
    if (Math.abs(r - R(t)) < 0.0475 || (t < 0 && Math.abs(T0 - t - OUTLET) < 10) || (t > HILL && r < R(t) && r > R(t) - 0.071) || (Math.abs(t - TS[0]!) < 5 && r > R(t))) continue;
    if (toEdge(x, z) < 0.017) continue;
    const kind = i % 13 === 0 ? 'bush' : i % 11 === 3 ? 'mushroom' : i % 3 === 1 ? 'flower' : 'grass';
    const size = { bush: 0.0088, mushroom: 0.0085, flower: 0.0045, grass: 0.005 }[kind];
    if (blocked(x, z, size) || !room(x, z, size)) continue;
    const y = top(t, r);
    if (kind === 'bush') bush(x, y, z, between(0.0048, 0.0062));
    else if (kind === 'mushroom') mushroom(x, y, z, between(0.6, 0.95));
    else if (kind === 'flower') flower(x, y, z);
    else grass(x, y, z, between(0.6, 1));
  }
  // reeds at the water
  for (const [t, q] of [[-14, -1], [31, 1], [58, -1], [88, 1], [118, -1], [152, 1], [196, 1], [232, -1], [283, 1], [338, -1], [352, 1], [412, -1], [455, 1]] as const)
    for (let i = 0; i < 4; i++) {
      const [x, z] = xz(t + i * 0.9, R(t) + q * between(0.0345, 0.0385));
      const h = between(0.026, 0.042);
      const y = H(t);
      add(place(new THREE.CylinderGeometry(0.0007, 0.0009, h, 4), [x, y + h / 2, z], 0, between(-0.1, 0.1), between(-0.1, 0.1)), '#5fa336');
      if (i < 3) add(place(new THREE.CapsuleGeometry(0.0021, 0.0075, 3, 7), [x, y + h, z]), '#8a4f26');
      add(place(new THREE.ConeGeometry(0.0018, h * 0.8, 3), [x + 0.003, y + h * 0.4, z], 0, 0, -0.25), '#7fc046');
    }
  yield;

  // the spaces: round stones with a paw
  const o = new THREE.Object3D();
  const slabs = SPOTS.map((p, i) => ({ p, i })).filter(({ i }) => !trap(i + 1));
  const face = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0232, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: stoneArt(), roughness: 0.85, emissive: '#ffffff', emissiveIntensity: 0.12 }), slabs.length);
  const cut = [[0.0302, -0.02], [0.0296, -0.012], [0.0284, -0.006], [0.0268, -0.0022], [0.0248, -0.0004], [0.0225, 0.0001], [0, 0.0001]].map(([x, y]) => new THREE.Vector2(x, y));
  slabs.forEach(({ p, i }, k) => {
    const g = new THREE.LatheGeometry(cut, 40);
    const q = g.getAttribute('position');
    const col: number[] = [];
    const c = new THREE.Color();
    for (let j = 0; j < q.count; j++) {
      const [x, y, z] = [q.getX(j), q.getY(j), q.getZ(j)];
      const b = Math.atan2(z, x);
      const w = 1 + Math.min(1, -y / 0.004) * (0.035 * Math.sin(b * 3 + i) + 0.022 * Math.sin(b * 5 + i * 2));
      q.setXYZ(j, x * w + p[0], y + p[1], z * w + p[2]);
      c.set('#a59a85').lerp(new THREE.Color('#e0d6c1'), Math.min(1, Math.max(0, (y + 0.013) / 0.011)));
      col.push(c.r, c.g, c.b);
    }
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    soft.push(g);
    const [nx, , nz] = SPOTS[i + 1] ?? [MID[0], 0, MID[1]];
    o.position.set(p[0], p[1] + 0.0003, p[2]);
    o.rotation.y = Math.atan2(nx - p[0], nz - p[2]) + Math.PI;
    o.updateMatrix();
    face.setMatrixAt(k, o.matrix);
  });
  face.receiveShadow = true;
  group.add(face);
  yield;

  // the lily pads: six flaps each, that fold open round their rim over a whirl; and a water lily beside each
  const FLAPS = 6;
  const [PAD_R, NOTCH] = [0.0252, 0.22];
  const wedge = (TAU - 2 * NOTCH) / FLAPS;
  // with some light of their own, or they are black when they stand up under the lamp
  const art = lilyArt();
  const leaf = new THREE.MeshStandardMaterial({ map: art, roughness: 0.6, emissive: '#ffffff', emissiveMap: art, emissiveIntensity: 0.4 });
  const under = new THREE.MeshStandardMaterial({ color: '#5cb544', roughness: 0.7, emissive: '#5cb544', emissiveIntensity: 0.4 });
  const pads = SPOTS.flatMap((p, i) => (trap(i + 1) ? [{ p, i, want: 0, open: 0, whirl: whirl(clock) }] : []));
  const flaps = Array.from({ length: FLAPS }, (_, k) => {
    const from = NOTCH + k * wedge;
    const mid = from + wedge / 2;
    const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(PAD_R, PAD_R * 0.96, 0.003, 7, 1, false, from, wedge).translate(0, -0.0013, 0), [under, leaf, under], pads.length);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
    return { m, rim: V(Math.sin(mid) * PAD_R, 0, Math.cos(mid) * PAD_R), axis: V(Math.cos(mid), 0, -Math.sin(mid)) };
  });
  const [turned, hinge, back] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  const pose = () => {
    flaps.forEach(({ m, rim, axis }, k) => {
      pads.forEach((pad, n) => {
        // each flap a moment after its neighbour
        const a = 1.75 * THREE.MathUtils.smootherstep(pad.open, k * 0.07, 0.65 + k * 0.07);
        turned.makeRotationY(pad.i).setPosition(...pad.p);
        m.setMatrixAt(n, turned.multiply(hinge.makeRotationAxis(axis, a).setPosition(rim)).multiply(back.makeTranslation(-rim.x, 0, -rim.z)));
      });
      m.instanceMatrix.needsUpdate = true;
    });
    for (const { whirl: w, open } of pads) w.visible = open > 0.02;
  };
  for (const { p, i, whirl: w } of pads) {
    w.position.set(p[0], p[1] - 0.0045, p[2]);
    group.add(w);
    const a = i + 2.4;
    const [x, z] = [p[0] + 0.0305 * Math.cos(a), p[2] + 0.0305 * Math.sin(a)];
    for (let l = 0; l < 2; l++)
      for (let q = 0; q < 6; q++) {
        const b = q * 1.047 + l;
        const r = 0.0034 * (1 - l * 0.4);
        add(place(new THREE.SphereGeometry(0.0034 - l * 0.0008, 6, 4).scale(0.6, 0.5, 1.2), [x + r * Math.sin(b), p[1] + 0.0022 + l * 0.0016, z + r * Math.cos(b)], b, -0.5), l ? '#ffd3e2' : '#ff9fc0');
      }
    add(place(new THREE.SphereGeometry(0.0015, 6, 5), [x, p[1] + 0.0044, z]), '#ffc93a');
  }
  pose();
  yield;

  // stairs from the table to the first space, a stepping stone behind them
  {
    const [ux, uz] = xz(TS[0]!, 1);
    const ry = Math.atan2(ux, uz);
    const back2 = RIM - 0.012;
    const half = 0.023;
    const put = (g: THREE.BufferGeometry, color: string, x: number, y: number, d: number) => add(place(g, [ux * d + uz * x, TABLE + y, uz * d - ux * x], ry), color, 0.05);
    /** how far out step i begins */
    const front = (i: number) => RIM + 0.004 + (STEPS - i) * TREAD;
    const side = new THREE.Shape();
    side.moveTo(-front(0), 0);
    for (let i = 0; i < STEPS; i++) {
      side.lineTo(-front(i), (i + 1) * RISE - 0.003);
      side.lineTo(i < STEPS - 1 ? -front(i + 1) : -back2, (i + 1) * RISE - 0.003);
    }
    side.lineTo(-back2, 0);
    side.closePath();
    for (const q of [-1, 1]) add(place(new THREE.ExtrudeGeometry(side, { depth: 0.0032, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-0.0016, 0, 0), [uz * q * 0.0195, TABLE, -ux * q * 0.0195], ry), '#b87d48', 0.03);
    for (let i = 0; i < STEPS; i++) {
      const deep = (i < STEPS - 1 ? TREAD : front(i) - back2) + 0.0032;
      put(new THREE.BoxGeometry(0.036, RISE, 0.0018), '#a8713f', 0, (i + 0.5) * RISE - 0.002, front(i) - 0.002);
      put(new THREE.BoxGeometry(half * 2, 0.0034, deep), ['#e2ae72', '#d9a062', '#e8b87e'][i % 3]!, 0, (i + 1) * RISE - 0.0012, front(i) + 0.0022 - deep / 2);
    }
    for (const q of [-1, 1]) {
      const x = q * (half - 0.0012);
      const posts = [0, 2.5, 5].map((i): P2 => [front(i) - 0.005, (Math.floor(i) + 1) * RISE]);
      for (const [d, y] of posts) {
        put(new THREE.CylinderGeometry(0.0019, 0.0022, 0.025, 8), '#96602f', x, y + 0.0125, d);
        put(new THREE.SphereGeometry(0.0028, 9, 7), '#e0a860', x, y + 0.026, d);
      }
      add(tube(posts.map(([d, y]) => V(ux * d + uz * x, TABLE + y + 0.0205, uz * d - ux * x)), 0.0014), '#c08c4c');
    }
    const d = mix(RIM - 0.02, R(TS[0]!) + 0.045, 0.5);
    soft.push(pebble([ux * d, top(TS[0]!, d) + 0.0002, uz * d], [0.0125, 0.0026, 0.0088], ry));
  }
  // the goal: a big round finish with its name to every side, and a chequered flag
  {
    add(new THREE.CylinderGeometry(GOAL + 0.001, GOAL + 0.004, 0.0044, 64).translate(MID[0], PEAK + 0.0008, MID[1]), '#c7bda9', 0.02);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(GOAL, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: goalArt(), roughness: 0.8 }));
    disc.position.set(MID[0], PEAK + 0.0032, MID[1]);
    group.add(disc);
    kerb(MID[0], PEAK + 0.0014, MID[1], GOAL + 0.0055, 28, 0.0046, 0.0052);
    const [x, z] = [MID[0] + (GOAL + 0.0055) * Math.cos(-142 * D), MID[1] + (GOAL + 0.0055) * Math.sin(-142 * D)];
    add(new THREE.CylinderGeometry(0.0021, 0.0027, 0.118, 9).translate(x, PEAK + 0.059, z), '#fff6e0', 0.02);
    add(new THREE.SphereGeometry(0.0044, 10, 8).translate(x, PEAK + 0.12, z), '#ffc93a', 0.02);
    const f = new Skin();
    const at = (c: number, l: number, w: number): P3 => {
      const u = c / 7;
      return [x - 0.002 - c * 0.0084, PEAK + 0.115 - l * 0.0084 - 0.004 * u * u, z + 0.0042 * u * Math.sin(u * 6.5) + w];
    };
    for (let c = 0; c < 7; c++)
      for (let l = 0; l < 4; l++) {
        const color = (c + l) % 2 ? '#fff6e0' : '#2f2623';
        f.quad(at(c, l, 0.0004), at(c, l + 1, 0.0004), at(c + 1, l, 0.0004), at(c + 1, l + 1, 0.0004), color, 0.01);
        f.quad(at(c, l, -0.0004), at(c + 1, l, -0.0004), at(c, l + 1, -0.0004), at(c + 1, l + 1, -0.0004), color, 0.01);
      }
    hard.push(f.geometry());
  }
  // stones on both sides of the way out
  for (const q of [-1, 1])
    for (const [da, r, k] of [[8.2, RIM - 0.031, 0.0105], [7.6, RIM - 0.016, 0.0088], [9.6, RIM - 0.022, 0.0075], [8.8, RIM - 0.044, 0.0072]] as const) {
      const b = (OUTLET + q * da) * D;
      soft.push(pebble([r * Math.cos(b), LOW + 0.0035, r * Math.sin(b)], [k * 1.15, k * 0.72, k], b * 3 + r * 90));
    }
  yield;

  const ducks = ([[0, -0.2], [11, 1], [21, 1]] as const).map(([i, side], k) => {
    const t = i ? (TS[i - 1]! + TS[i]!) / 2 : -14;
    const K = garden();
    const b = k === 1 ? '#ffd23f' : '#fdf8ea';
    K.add(place(new THREE.IcosahedronGeometry(0.0085, 1).scale(0.8, 0.62, 1.15), [0, 0.003, 0]), b, 0.04);
    K.add(place(new THREE.ConeGeometry(0.004, 0.008, 5), [0, 0.006, -0.0095], 0, -1), b);
    K.add(place(new THREE.IcosahedronGeometry(0.0048, 1), [0, 0.0115, 0.0062]), k === 0 ? '#2f8a5a' : b, 0.03);
    K.add(place(new THREE.ConeGeometry(0.0018, 0.005, 5), [0, 0.0108, 0.012], 0, Math.PI / 2), '#ff9a2c');
    for (const e of [-1, 1]) K.add(place(new THREE.SphereGeometry(0.0008, 5, 4), [e * 0.0032, 0.013, 0.0093]), '#201a18');
    const d = solid(K.land);
    d.position.set(...pt(t, R(t) + side * 0.021, H(t) + 0.0015));
    d.rotation.y = -(T0 - t) * D + (k ? 0.3 : 3);
    group.add(d);
    return d;
  });

  // start places, as in the gorge
  for (const { color, angle, spots } of seats) {
    const deep = new THREE.Color(color).multiplyScalar(0.62).getStyle();
    const pale = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.62).getStyle();
    spots.forEach(([x, z], i) => {
      add(place(new THREE.CylinderGeometry(0.0385, 0.041, 0.004, 18), [x, TABLE + 0.002, z], i), '#7fbf43', 0.05);
      add(new THREE.CylinderGeometry(0.031, 0.0325, 0.0042, 30).translate(x, TABLE + 0.0052, z), deep, 0.02);
      add(new THREE.CylinderGeometry(0.0298, 0.031, 0.0022, 30).translate(x, TABLE + 0.0082, z), color, 0.02);
      add(new THREE.TorusGeometry(0.0262, 0.0011, 5, 34).rotateX(Math.PI / 2).translate(x, TABLE + 0.0094, z), pale, 0);
      for (let q = 0; q < 6; q++) {
        const a = between(0, TAU);
        const at: P3 = [x + 0.0365 * Math.cos(a), TABLE + 0.003, z + 0.0365 * Math.sin(a)];
        if (q % 3) grass(...at, 0.7);
        else flower(...at);
      }
    });
    const r = Math.hypot(...spots[0]!) - 0.022;
    const [ux, uz] = [-Math.sin(angle), Math.cos(angle)];
    for (const q of [-1, 1]) {
      const [x, z] = [ux * r - uz * q * 0.153, uz * r + ux * q * 0.153];
      add(new THREE.CylinderGeometry(0.0022, 0.0028, 0.135, 7).translate(x, TABLE + 0.067, z), '#8a5a30');
      add(new THREE.SphereGeometry(0.0052, 9, 7).translate(x, TABLE + 0.137, z), '#f0b93a', 0.02);
      const f = new Skin();
      for (const w of [0.0004, -0.0004]) {
        const [a, b] = [x + ux * w, z + uz * w];
        f.tri([a, TABLE + 0.13, b], [a, TABLE + 0.1, b], [a + uz * q * 0.038, TABLE + 0.115, b - ux * q * 0.038], color, 0.02);
      }
      hard.push(f.geometry());
      bush(x + ux * 0.006, TABLE, z + uz * 0.006, 0.0085);
    }
  }
  yield;

  // water: the brook, its way out into a pond on the table, and the spring
  group.add(stream(clock));
  const a = OUTLET * D;
  const dir = V(Math.cos(a), 0, Math.sin(a));
  const at = (r: number, y: number) => dir.clone().multiplyScalar(r).setY(y);
  group.add(
    spill(clock, [at(R(-20) + 0.004, LOW + 0.0013), at(R(-20) + 0.03, LOW + 0.0013), at(RIM - 0.006, LOW + 0.001), at(RIM + 0.0045, LOW - 0.0035), at(RIM + 0.0115, LOW - 0.014), at(RIM + 0.0165, LOW - 0.028), at(RIM + 0.021, TABLE + 0.004)], (u) => mix(0.074, 0.046, ramp(u, 0, 0.5)), V(-dir.z, 0, dir.x), dir, 0.5, 0.5),
  );
  const pond = at(RIM + 0.036, TABLE);
  const basin = new THREE.Mesh(new THREE.CircleGeometry(0.036, 40).rotateX(-Math.PI / 2), river(clock, [new THREE.Vector4(9, 9, 9, 9)], new THREE.Vector2(dir.x * -0.018, dir.z * -0.018), new THREE.Vector2(dir.x * 0.05, dir.z * 0.05)));
  basin.position.set(pond.x, TABLE + 0.004, pond.z);
  group.add(basin);
  kerb(pond.x, TABLE + 0.002, pond.z, 0.037, 15, 0.0066, 0.0064, (b) => Math.cos(b - a - Math.PI) > 0.72);
  for (let i = 0; i < 5; i++) grass(pond.x + 0.047 * Math.cos(i * 1.3 + 0.4), TABLE, pond.z + 0.047 * Math.sin(i * 1.3 + 0.4), 0.8);
  {
    const f = V(...pt(END - 8, 1, 0)).sub(V(...pt(END, 1, 0))).normalize();
    const c = V(...pt(END - 1, R(END), 0));
    const across = V(...pt(END, 1, 0));
    const y = H(END);
    const path = ([[-0.004, PEAK - 0.006], [0.004, PEAK - 0.0065], [0.009, PEAK - 0.011], [0.0125, PEAK - 0.02], [0.015, y + 0.001]] as const).map(([d, h]) => c.clone().addScaledVector(f, d).setY(h));
    group.add(cascade(clock, path, () => 0.034, across, f, 0.5));
    for (const q of [-1, 1])
      for (const [off, d, h, k] of [[0.0275, 0.009, 0.011, 0.0118], [0.0385, 0.012, 0.004, 0.0078], [0.025, 0.02, 0.002, 0.006]] as const) {
        const p = c.clone().addScaledVector(across, q * off).addScaledVector(f, d);
        soft.push(pebble([p.x, y + h, p.z], [k, k * (off === 0.0275 ? 1.65 : 0.8), k * 0.95], q));
      }
  }
  yield;
  group.add(solid(hard));
  yield;
  group.add(smooth(soft));

  return {
    group,
    open: (spaces) => pads.forEach((p) => (p.want = spaces.includes(p.i + 1) ? 1 : 0)),
    tick(time, dt) {
      clock.time.value = time;
      wheel.rotation.z = -time * 0.9;
      ducks.forEach((d, i) => (d.rotation.z = 0.06 * Math.sin(time * 2 + i * 2)));
      if (pads.every((p) => p.open === p.want)) return;
      for (const p of pads) p.open = THREE.MathUtils.clamp(p.open + (p.want ? dt : -dt) / 0.6, 0, 1);
      pose();
    },
  };
}
