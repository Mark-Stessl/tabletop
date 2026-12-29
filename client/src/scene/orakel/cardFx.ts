// What happens on the velvet when a card lands: its element (elements.ts), the sparks, leaves and drops that fly off it,
// a shock through the table, the light and the dark.

import * as THREE from 'three';
import { Fire, Magic, Plant, Sun, Water, type Element } from './elements';

export type FxKind = 'wald' | 'stern' | 'feuer' | 'sonne' | 'orakel' | 'narr';

export const KIND_COLOR: Record<FxKind, [string, string]> = {
  wald: ['#8fe06a', '#3f9a45'],
  stern: ['#cfe4ff', '#5d9dff'],
  feuer: ['#ffc04a', '#ff5a1f'],
  sonne: ['#fff0b0', '#ffc02e'],
  orakel: ['#e2c4ff', '#8b45ff'],
  narr: ['#ff9be0', '#48d9c8'],
};

const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const MAX = 1100;
const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- pictures ----------
const CELL = 128;
/** 0 leaf, 1 star, 2 glowing dot, 3 flame, 4 smoke, 5 diamond, 6 ray, 7 drop of water */
function atlas() {
  const c = document.createElement('canvas');
  c.width = CELL * 4;
  c.height = CELL * 2;
  const x = c.getContext('2d')!;
  const at = (i: number, draw: () => void) => {
    x.save();
    x.translate((i % 4) * CELL + CELL / 2, Math.floor(i / 4) * CELL + CELL / 2);
    draw();
    x.restore();
  };
  const glow = (r: number, stops: [number, string][]) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    stops.forEach(([o, s]) => g.addColorStop(o, s));
    x.fillStyle = g;
    x.fillRect(-r, -r, r * 2, r * 2);
  };
  at(0, () => {
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(0, -54);
    x.bezierCurveTo(40, -26, 34, 26, 0, 50);
    x.bezierCurveTo(-34, 26, -40, -26, 0, -54);
    x.fill();
    x.strokeStyle = 'rgba(0,0,0,.42)';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(0, -44);
    x.lineTo(0, 58);
    for (const y of [-20, 2, 22]) x.moveTo(0, y + 10), x.lineTo(18, y - 6), x.moveTo(0, y + 10), x.lineTo(-18, y - 6);
    x.stroke();
  });
  at(1, () => {
    glow(60, [[0, 'rgba(255,255,255,.55)'], [0.4, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]);
    x.fillStyle = '#fff';
    x.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 9 : 56;
      x.lineTo(Math.sin((i / 8) * TAU) * r, -Math.cos((i / 8) * TAU) * r);
    }
    x.fill();
  });
  at(2, () => glow(60, [[0, '#fff'], [0.22, 'rgba(255,255,255,.95)'], [0.45, 'rgba(255,255,255,.3)'], [1, 'rgba(255,255,255,0)']]));
  at(3, () => {
    const g = x.createRadialGradient(0, 24, 4, 0, 6, 60);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.5, 'rgba(255,255,255,.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(4, -58);
    x.bezierCurveTo(10, -26, 42, -8, 34, 24);
    x.bezierCurveTo(28, 52, -28, 54, -34, 22);
    x.bezierCurveTo(-38, 0, -14, -10, -12, -30);
    x.bezierCurveTo(-4, -22, 4, -36, 4, -58);
    x.fill();
  });
  at(4, () => {
    for (let i = 0; i < 9; i++) {
      x.save();
      x.translate(Math.sin(i * 2.4) * 22, Math.cos(i * 2.4) * 20);
      glow(38, [[0, 'rgba(255,255,255,.3)'], [1, 'rgba(255,255,255,0)']]);
      x.restore();
    }
  });
  at(5, () => {
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(0, -50);
    x.lineTo(30, 0);
    x.lineTo(0, 50);
    x.lineTo(-30, 0);
    x.fill();
    x.fillStyle = 'rgba(0,0,0,.2)';
    x.beginPath();
    x.moveTo(0, -50);
    x.lineTo(30, 0);
    x.lineTo(0, 50);
    x.fill();
  });
  at(6, () => {
    const g = x.createLinearGradient(0, -60, 0, 60);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.6, '#fff');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, -60);
    x.lineTo(7, 24);
    x.lineTo(0, 60);
    x.lineTo(-7, 24);
    x.fill();
  });
  at(7, () => {
    // dark glass with a bright rim and a highlight: reads as water, also when it is tiny
    const g = x.createRadialGradient(10, -14, 4, 0, 0, 50);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(150,205,255,.75)');
    g.addColorStop(0.75, 'rgba(60,130,225,.6)');
    g.addColorStop(1, 'rgba(215,240,255,1)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, -56);
    x.bezierCurveTo(14, -30, 40, -12, 40, 14);
    x.bezierCurveTo(40, 38, 22, 52, 0, 52);
    x.bezierCurveTo(-22, 52, -40, 38, -40, 14);
    x.bezierCurveTo(-40, -12, -14, -30, 0, -56);
    x.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/** the mark a card leaves on the cloth: white on nothing, coloured by the shader */
function markArt(kind: 'orakel' | 'ring' | 'star') {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  x.translate(S / 2, S / 2);
  x.scale(S / 2, S / 2);
  x.strokeStyle = x.fillStyle = '#fff';
  x.lineCap = 'round';
  x.lineJoin = 'round';
  const ring = (r: number, w: number, a = 1) => {
    x.globalAlpha = a;
    x.lineWidth = w;
    x.beginPath();
    x.arc(0, 0, r, 0, TAU);
    x.stroke();
    x.globalAlpha = 1;
  };
  const star = (px: number, py: number, r: number, n = 4, inner = 0.22) => {
    x.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const q = i % 2 ? r * inner : r;
      x.lineTo(px + Math.sin((i / n / 2) * TAU) * q, py - Math.cos((i / n / 2) * TAU) * q);
    }
    x.fill();
  };
  const turn = (n: number, draw: (i: number) => void) => {
    for (let i = 0; i < n; i++) {
      x.save();
      x.rotate((i / n) * TAU);
      draw(i);
      x.restore();
    }
  };
  if (kind === 'ring') {
    ring(0.86, 0.05);
    ring(0.78, 0.012, 0.7);
  } else if (kind === 'orakel') {
    ring(0.92, 0.012);
    ring(0.7, 0.012);
    turn(12, (i) => {
      star(0, -0.81, 0.07, i % 3 ? 4 : 8, 0.35);
      x.fillRect(-0.004, -0.9, 0.008, 0.02);
      x.rotate(TAU / 24);
      x.fillRect(-0.005, -0.92, 0.01, 0.22);
    });
    x.lineWidth = 0.008;
    for (const o of [0, TAU / 24, TAU / 12])
      for (let i = 0; i < 4; i++) {
        x.beginPath();
        for (let k = 0; k < 3; k++) x.lineTo(Math.sin(o + (i / 12) * TAU + (k / 3) * TAU) * 0.7, -Math.cos(o + (i / 12) * TAU + (k / 3) * TAU) * 0.7);
        x.closePath();
        x.globalAlpha = 0.28;
        x.stroke();
        x.globalAlpha = 1;
      }
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}
let sheet: THREE.Texture | null = null;
const marks = new Map<string, THREE.Texture>();
const mark = (k: 'orakel' | 'ring' | 'star') => {
  if (!marks.has(k)) marks.set(k, markArt(k));
  return marks.get(k)!;
};

interface Spark {
  p: THREE.Vector3;
  v: THREE.Vector3;
  size: number;
  grow: number;
  rot: number;
  spin: number;
  pic: number;
  col: THREE.Color;
  to: THREE.Color;
  age: number;
  life: number;
  fall: number;
  drag: number;
  swirl: number;
  mid: THREE.Vector3;
  /** 1: shines (adds light), 0: covers */
  shine: number;
  alpha: number;
  wet?: boolean;
}
interface Mark {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  age: number;
  life: number;
  grow: number;
  spin: number;
  wide: boolean;
  size: number;
}
interface Ghost {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  age: number;
}

const FLAT = `varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

export class CardFx {
  readonly group = new THREE.Group();
  /** 0..1: how dark the room is right now (an Orakel takes the light) */
  dark = 0;
  private darkFor = 0;
  /** the last blow on the table, for cards that hop and the camera that feels it */
  shock = { t: -9, at: new THREE.Vector3(), power: 0 };
  time = 0;
  private sparks: Spark[] = [];
  private marks: Mark[] = [];
  private ghosts: Ghost[] = [];
  private elements = new Map<number, { el: Element; kind: FxKind; at: THREE.Vector3 }>();
  /** went out, but still fading */
  private old: Element[] = [];
  /** one of each stays, unseen: its programs are ready before the first card is played */
  private first: Element[] = [];
  private seen = 0;
  private trailed = 0;
  /** the light the youngest element throws on the table */
  private light = new THREE.PointLight('#ff9a40', 0, 0.9, 1.6);
  private glow = { v: 0, to: 0 };
  private geo = new THREE.BufferGeometry();
  private buf = { p: new Float32Array(MAX * 3), c: new Float32Array(MAX * 4), d: new Float32Array(MAX * 4) };
  private pts: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private plane = new THREE.PlaneGeometry(1, 1);
  private still = calm();

  constructor(private top: number) {
    sheet ??= atlas();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.buf.p, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('tint', new THREE.BufferAttribute(this.buf.c, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('info', new THREE.BufferAttribute(this.buf.d, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: sheet }, high: { value: 800 } },
      vertexShader: `attribute vec4 tint; attribute vec4 info; varying vec4 c; varying vec4 f; uniform float high;
        void main(){ c = tint; f = info; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = info.x * high * projectionMatrix[1][1] * .5 / -m.z; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 c; varying vec4 f;
        void main(){ vec2 q = gl_PointCoord - .5; float s = sin(f.y), k = cos(f.y); q = mat2(k, s, -s, k) * q; if (max(abs(q.x), abs(q.y)) > .5) discard;
          float pic = floor(f.z + .5); vec2 cell = vec2(mod(pic, 4.), floor(pic / 4. + .01)); vec4 t = texture2D(map, vec2((cell.x + q.x + .5) / 4., 1. - (cell.y + q.y + .5) / 2.));
          float a = t.a * c.a; gl_FragColor = vec4(c.rgb * t.rgb * a, a * (1. - f.w * .72));
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      depthTest: false, // a puff of smoke must not be cut off where it touches the cloth
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.pts = new THREE.Points(this.geo, mat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 6;
    this.group.add(this.pts);
    mark('orakel');
    mark('ring');
    const down = new THREE.Vector3(0, top - 0.3, 0);
    this.first = [new Fire(down, 1), new Water(down, 1), new Plant(down, 1), new Sun(down, 1), new Magic(down, 1, mark('orakel'), [new THREE.Vector3(0.1, top - 0.3, 0)])];
    this.first.forEach((e) => this.group.add(e.group));
    this.light.position.set(0, top + 0.12, 0);
    this.group.add(this.light);
  }
  get textures() {
    return [sheet!, ...marks.values()];
  }

  // ---------- small parts ----------
  private spark(o: Omit<Partial<Spark>, 'col' | 'to'> & { p: THREE.Vector3; col: string; to?: string }) {
    if (this.still) return;
    if (this.sparks.length >= MAX) this.sparks.shift();
    this.sparks.push({ v: new THREE.Vector3(), size: 0.02, grow: 0, rot: rnd(0, TAU), spin: 0, pic: 2, age: 0, life: 0.8, fall: 0, drag: 1.5, swirl: 0, mid: o.p, shine: 1, alpha: 1, ...o, col: new THREE.Color(o.col), to: new THREE.Color(o.to ?? o.col) });
  }
  private mark(kind: 'orakel' | 'ring' | 'star', at: THREE.Vector3, size: number, life: number, col: string, col2: string, o: { wide?: boolean; spin?: number; grow?: number; shine?: number } = {}) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: mark(kind) }, a: { value: new THREE.Color(col) }, b: { value: new THREE.Color(col2) }, open: { value: 0 }, fade: { value: 1 }, shine: { value: o.shine ?? 0.45 } },
      vertexShader: FLAT,
      fragmentShader: `uniform sampler2D map; uniform vec3 a, b; uniform float open, fade, shine; varying vec2 u;
        void main(){ vec2 q = u - .5; float r = length(q) * 2., w = atan(q.x, q.y) / 6.2832 + .5; float seen = smoothstep(0., .12, open * 1.12 - w);
          float t = texture2D(map, u).a; float halo = smoothstep(1., .45, r) * .07; float v = (t + halo) * seen * fade; vec3 c = mix(a, b, smoothstep(.55, .95, r));
          gl_FragColor = vec4(c * v, v * (1. - shine));
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const m = new THREE.Mesh(this.plane, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rnd(0, TAU);
    m.position.set(at.x, this.top + 0.0003 + this.marks.length * 0.00003, at.z);
    m.renderOrder = 1;
    this.group.add(m);
    this.marks.push({ mesh: m, age: 0, life, grow: o.grow ?? 0, spin: o.spin ?? 0, wide: !!o.wide, size });
  }
  private burst(kind: FxKind, at: THREE.Vector3, k: number) {
    const [c, d] = KIND_COLOR[kind];
    // around the edge of the card, never from its middle
    const rim = () => {
      const s = Math.random() < 0.6;
      const x = s ? rnd(-0.05, 0.05) : (Math.random() < 0.5 ? -1 : 1) * 0.055;
      const z = s ? (Math.random() < 0.5 ? -1 : 1) * 0.078 : rnd(-0.075, 0.075);
      return new THREE.Vector3(at.x + x, this.top + 0.004, at.z + z);
    };
    const away = (p: THREE.Vector3, v: number, up: number) => new THREE.Vector3(p.x - at.x, 0, p.z - at.z).normalize().multiplyScalar(v).setY(up);
    const many = (n: number, f: (p: THREE.Vector3, i: number) => void) => {
      for (let i = 0; i < Math.round(n * k); i++) f(rim(), i);
    };
    if (kind === 'wald') {
      many(16, (p, i) => this.spark({ p, v: away(p, rnd(0.1, 0.3), rnd(0.25, 0.5)), pic: 0, size: rnd(0.013, 0.024), spin: rnd(-5, 5), life: rnd(1.1, 1.9), fall: 0.5, drag: 1.9, swirl: rnd(0.8, 1.8), mid: at, col: i % 3 ? c : '#d8e86a', to: d, shine: 0 }));
      many(14, (p) => this.spark({ p, v: away(p, rnd(0.03, 0.12), rnd(0.08, 0.24)), size: rnd(0.004, 0.009), life: rnd(1.2, 2.2), drag: 1.6, swirl: 0.6, mid: at, col: '#f4ffb0', to: '#b4d84a' }));
    } else if (kind === 'stern') {
      many(46, (p) => this.spark({ p, v: away(p, rnd(0.14, 0.46), rnd(0.4, 1)), pic: 7, size: rnd(0.006, 0.017), rot: rnd(-0.4, 0.4), life: rnd(0.6, 1.1), fall: 2.7, drag: 0.5, col: '#ffffff', to: '#bfe2ff', shine: 0.25, wet: true }));
      many(12, (p) => this.spark({ p, v: away(p, rnd(0.1, 0.24), rnd(0.03, 0.1)), pic: 4, size: 0.03, grow: 0.07, life: rnd(0.4, 0.7), drag: 3, col: '#9fc8ee', shine: 0.1, alpha: 0.14 }));
    } else if (kind === 'feuer') {
      many(30, (p) => this.spark({ p, v: away(p, rnd(0.05, 0.25), rnd(0.35, 0.9)), size: rnd(0.004, 0.011), life: rnd(0.7, 1.6), fall: -0.05, drag: 1.3, swirl: rnd(-2.5, 2.5), mid: at, col: '#ffd27a', to: '#ff3a08' }));
      many(8, (p) => this.spark({ p, v: away(p, 0.04, rnd(0.14, 0.26)), pic: 4, size: 0.05, grow: 0.1, life: 1.5, spin: 0.6, col: '#3a2c34', shine: 0, alpha: 0.4 }));
    } else if (kind === 'sonne') {
      many(30, (p) => this.spark({ p, v: away(p, rnd(0.02, 0.2), rnd(0.14, 0.42)), size: rnd(0.004, 0.013), life: rnd(1, 2.3), fall: -0.03, drag: 1.7, swirl: 0.8, mid: at, col: '#fff3c0', to: d }));
    } else if (kind === 'orakel') {
      for (let i = 0; i < 34 * k; i++) {
        const a = rnd(0, TAU);
        const r = rnd(0.08, 0.14);
        const v = rnd(0.25, 0.9);
        this.spark({ p: new THREE.Vector3(at.x + Math.sin(a) * r, this.top + 0.01, at.z + Math.cos(a) * r), v: new THREE.Vector3(Math.sin(a) * v, rnd(0.08, 0.7), Math.cos(a) * v), pic: i % 4 ? 2 : 1, size: i % 4 ? rnd(0.005, 0.014) : rnd(0.018, 0.034), life: rnd(0.6, 1.6), drag: 2.6, swirl: rnd(1, 3), mid: at, col: i % 5 ? c : '#fff', to: d });
      }
    } else {
      // hardly anything: a breath of dust on the side it slipped away from
      many(7, (p) => this.spark({ p, v: away(p, rnd(0.05, 0.12), 0.04), pic: 4, size: 0.03, grow: 0.07, life: 0.7, drag: 2, col: '#b9b4d8', shine: 0.1, alpha: 0.26 }));
    }
  }

  // ---------- what the table calls ----------
  /** a card in flight already carries its element */
  trail(kind: FxKind, p: THREE.Vector3) {
    // so many a second, however fast the pictures come
    if (kind === 'narr' || this.time - this.trailed < 1 / (kind === 'feuer' ? 34 : 42)) return;
    this.trailed = this.time;
    const [c, d] = KIND_COLOR[kind];
    const at = p.clone().add(new THREE.Vector3(rnd(-0.045, 0.045), rnd(-0.01, 0.01), rnd(-0.06, 0.06)));
    const pic = { wald: 0, stern: 7, feuer: 3, sonne: 2, orakel: 1 }[kind];
    const size = { wald: [0.01, 0.018], stern: [0.005, 0.01], feuer: [0.014, 0.026], sonne: [0.005, 0.012], orakel: [0.01, 0.02] }[kind] as [number, number];
    this.spark({ p: at, v: new THREE.Vector3(rnd(-0.03, 0.03), kind === 'feuer' ? rnd(0.05, 0.16) : rnd(-0.04, 0.04), rnd(-0.03, 0.03)), pic, size: rnd(...size), spin: kind === 'wald' ? rnd(-3, 3) : 0, rot: kind === 'feuer' || kind === 'stern' ? 0 : rnd(0, TAU), grow: kind === 'feuer' ? -0.03 : 0, life: rnd(0.3, 0.7), fall: { wald: 0.25, stern: 1.6, feuer: 0, sonne: 0, orakel: 0 }[kind], col: kind === 'stern' ? '#ffffff' : c, to: kind === 'feuer' ? '#d3200a' : d, shine: { wald: 0, stern: 0.25, feuer: 0.6, sonne: 1, orakel: 1 }[kind] });
  }
  /** the Orakel hangs above the table and draws everything towards it */
  gather(p: THREE.Vector3) {
    this.darkFor = 0.3;
    for (let i = 0; i < 3; i++) {
      const a = rnd(0, TAU);
      const r = rnd(0.16, 0.34);
      const life = rnd(0.25, 0.42);
      const at = new THREE.Vector3(p.x + Math.sin(a) * r, p.y + rnd(-0.14, 0.05), p.z + Math.cos(a) * r);
      this.spark({ p: at, v: p.clone().sub(at).divideScalar(life), drag: 0, pic: i ? 2 : 1, size: i ? rnd(0.004, 0.011) : rnd(0.014, 0.024), grow: -0.012, life, swirl: 3, mid: p, col: '#e2c4ff', to: '#ffffff' });
    }
  }
  /** a pale image stays behind where a card has just been */
  ghost(o: THREE.Object3D, geo: THREE.BufferGeometry, map: THREE.Texture) {
    if (this.still) return;
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.4, depthWrite: false }));
    m.position.copy(o.position);
    m.quaternion.copy(o.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
    m.scale.copy(o.scale);
    m.renderOrder = 5;
    this.group.add(m);
    this.ghosts.push({ mesh: m, age: 0 });
  }
  /** card `id` has landed; `trumps`: it is trump and beats what lies there; `others`: where the other cards lie */
  land(id: number, kind: FxKind, at: THREE.Vector3, o: { trumps?: boolean; others?: THREE.Vector3[] } = {}) {
    const [c, d] = KIND_COLOR[kind];
    const power = o.trumps ? 1.28 : 1;
    this.burst(kind, at, kind === 'orakel' ? 1.5 : power);
    if (kind === 'orakel') {
      this.darkFor = 1.3;
      this.mark('ring', at, 0.95, 0.6, '#fff6ff', c, { grow: 1, wide: true });
      this.mark('ring', at, 0.62, 0.85, c, d, { grow: 1, wide: true });
    } else if (o.trumps) this.mark('ring', at, 0.55, 0.55, '#fff6dc', c, { grow: 1, wide: true });
    this.shock = { t: this.time, at: at.clone(), power: kind === 'orakel' ? 1.5 : o.trumps ? 0.55 : 0 };
    if (kind === 'narr') return;
    const el = kind === 'feuer' ? new Fire(at, power) : kind === 'stern' ? new Water(at, power) : kind === 'wald' ? new Plant(at, power) : kind === 'sonne' ? new Sun(at, power) : new Magic(at, 1, mark('orakel'), o.others ?? []);
    this.group.add(el.group);
    this.elements.set(id, { el, kind, at });
    this.shine(kind, at, power);
  }
  private shine(kind: FxKind, at: THREE.Vector3, k: number) {
    this.light.color.set({ wald: '#a8f06a', stern: '#5aa8ff', feuer: '#ff7a22', sonne: '#ffc24a', orakel: '#9a4dff', narr: '#ffffff' }[kind]);
    this.light.position.set(at.x, this.top + 0.13, at.z);
    this.glow = { v: { wald: 0.1, stern: 0.22, feuer: 0.75, sonne: 0.34, orakel: 1.3, narr: 0 }[kind] * k, to: { wald: 0.02, stern: 0.05, feuer: 0.3, sonne: 0.12, orakel: 0.35, narr: 0 }[kind] };
  }
  /** the card that takes the trick */
  win(id: number, kind: FxKind, at: THREE.Vector3) {
    const [c, d] = KIND_COLOR[kind];
    // the winner's element rises once more, the others die down before it
    this.elements.forEach((e, k) => (k === id ? e.el.flare() : e.el.leave()));
    this.burst(kind, at, 0.6);
    this.shine(kind, at, 1);
    this.mark('ring', at, 0.34, 0.8, '#fff2c8', c, { grow: 1, wide: true });
    for (let i = 0; i < 30; i++) {
      const a = rnd(0, TAU);
      this.spark({ p: new THREE.Vector3(at.x + Math.sin(a) * 0.06, this.top + 0.02, at.z + Math.cos(a) * 0.085), v: new THREE.Vector3(Math.sin(a) * rnd(0.04, 0.2), rnd(0.15, 0.5), Math.cos(a) * rnd(0.04, 0.2)), pic: i % 3 ? 2 : 1, size: i % 3 ? rnd(0.005, 0.012) : rnd(0.018, 0.034), life: rnd(0.8, 1.5), drag: 1.8, col: '#ffeeb4', to: d });
    }
  }
  /** the highest card of the opening draw */
  begins(at: THREE.Vector3) {
    this.burst('sonne', at, 1.2);
    this.mark('ring', at, 0.42, 0.9, '#fff2c8', '#e0a93c', { grow: 1, wide: true });
    this.shine('sonne', at, 0.7);
    this.glow.to = 0;
  }
  /** the trick is taken up */
  over() {
    this.elements.forEach((e) => (e.el.leave(), this.old.push(e.el)));
    this.elements.clear();
    this.glow.to = 0;
  }
  /** the shooting star is here right now */
  falling(p: THREE.Vector3) {
    this.spark({ p: p.clone(), pic: 1, size: 0.075, life: 0.12, col: '#ffffff', to: '#ff9be0' });
    for (let i = 0; i < 5; i++) this.spark({ p: p.clone().add(new THREE.Vector3(rnd(-0.012, 0.012), rnd(-0.012, 0.012), rnd(-0.012, 0.012))), v: new THREE.Vector3(rnd(-0.03, 0.03), rnd(0, 0.06), rnd(-0.03, 0.03)), pic: i ? 2 : 1, size: rnd(0.008, 0.026), life: rnd(0.3, 0.9), col: '#fff0fb', to: '#ff7fd4' });
  }
  /** gold dust behind the trick on its way to its new owner */
  comet(p: THREE.Vector3) {
    for (let i = 0; i < 2; i++) this.spark({ p: p.clone().add(new THREE.Vector3(rnd(-0.04, 0.04), rnd(-0.005, 0.02), rnd(-0.05, 0.05))), v: new THREE.Vector3(0, rnd(0, 0.08), 0), pic: Math.random() < 0.25 ? 1 : 2, size: rnd(0.006, 0.018), life: rnd(0.4, 0.9), col: '#fff2c8', to: '#e0a93c' });
  }
  /** how far a card at `p` jumps because of the last blow */
  hop(p: THREE.Vector3): number {
    const { t, at, power } = this.shock;
    const far = Math.hypot(p.x - at.x, p.z - at.z);
    if (!power || far < 0.02) return 0;
    const u = (this.time - t - far * 0.16) / 0.26;
    return u > 0 && u < 1 ? Math.sin(u * Math.PI) * 0.026 * power * Math.max(0, 1 - far * 0.9) : 0;
  }
  /** a Narr ducks away from every blow: how far, and to where */
  duck(p: THREE.Vector3): [number, number] {
    const { t, at, power } = this.shock;
    const x = p.x - at.x;
    const z = p.z - at.z;
    const far = Math.hypot(x, z);
    const u = (this.time - t - far * 0.1) / 0.7;
    if (!power || far < 0.02 || u < 0 || u > 1) return [0, 0];
    const v = Math.sin(Math.PI * u ** 0.45) * 0.045 * Math.min(1.2, power);
    return [(x / far) * v, (z / far) * v];
  }
  /** -1..1: the camera feels the blow */
  shake(): [number, number] {
    const u = this.time - this.shock.t;
    if (this.still || u > 0.35 || !this.shock.power) return [0, 0];
    const f = Math.exp(-u * 13) * this.shock.power;
    return [Math.sin(u * 61) * f, Math.cos(u * 53) * f];
  }

  tick(dt: number, high: number) {
    this.time += dt;
    this.darkFor -= dt;
    this.dark += ((this.darkFor > 0 ? 1 : 0) - this.dark) * Math.min(1, dt * (this.darkFor > 0 ? 9 : 2.4));
    const { p, c, d } = this.buf;
    const col = new THREE.Color();
    let n = 0;
    this.live(dt);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.age += dt;
      if (s.age >= s.life) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.v.multiplyScalar(Math.exp(-s.drag * dt));
      s.v.y -= s.fall * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.swirl) {
        const a = s.swirl * dt;
        const x = s.p.x - s.mid.x;
        const z = s.p.z - s.mid.z;
        s.p.x = s.mid.x + x * Math.cos(a) - z * Math.sin(a);
        s.p.z = s.mid.z + x * Math.sin(a) + z * Math.cos(a);
      }
      if (s.p.y < this.top + 0.003) {
        // a drop is gone where it falls, and the puddle feels it
        if (s.wet) {
          const pool = [...this.elements.values()].find((e) => e.kind === 'stern' && Math.hypot(e.at.x - s.p.x, e.at.z - s.p.z) < 0.17);
          if (pool && Math.random() < 0.4) (pool.el as Water).ripple(s.p.x - pool.at.x, s.p.z - pool.at.z, Math.min(0.7, s.size * 40));
          this.sparks.splice(i, 1);
          continue;
        }
        s.p.y = this.top + 0.003;
        s.v.multiplyScalar(0.4);
        s.v.y = 0;
        s.spin *= 0.8;
      }
      s.rot += s.spin * dt;
      const u = s.age / s.life;
      col.copy(s.col).lerp(s.to, u);
      p.set([s.p.x, s.p.y, s.p.z], n * 3);
      c.set([col.r, col.g, col.b, s.alpha * Math.min(1, u * 9) * (1 - Math.max(0, (u - 0.55) / 0.45) ** 1.5)], n * 4);
      d.set([Math.max(0.001, s.size + s.grow * s.age), s.rot, s.pic, s.shine], n * 4);
      n++;
    }
    this.geo.setDrawRange(0, n);
    for (const k of ['position', 'tint', 'info']) this.geo.attributes[k]!.needsUpdate = true;
    this.pts.material.uniforms.high!.value = high;
    this.marks = this.marks.filter((m) => {
      m.age += dt;
      const u = m.age / m.life;
      const q = m.mesh.material.uniforms;
      if (u >= 1) {
        this.group.remove(m.mesh);
        m.mesh.material.dispose();
        return false;
      }
      q.open!.value = m.wide ? 1.2 : 1 - (1 - Math.min(1, m.age / 0.38)) ** 3;
      q.fade!.value = Math.min(1, m.age / 0.08) * (m.grow ? (1 - u) ** 1.4 : 1 - Math.max(0, (u - 0.5) / 0.5) ** 1.4);
      m.mesh.scale.setScalar(m.size * (m.grow ? 0.3 + 0.7 * (1 - (1 - u) ** 3) : m.wide ? 0.7 + 0.3 * (1 - (1 - Math.min(1, m.age / 0.5)) ** 3) : 1));
      m.mesh.rotation.z += m.spin * dt;
      return true;
    });
    this.ghosts = this.ghosts.filter((g) => {
      g.age += dt;
      g.mesh.material.opacity = 0.4 * (1 - g.age / 0.32);
      if (g.age < 0.32) return true;
      this.group.remove(g.mesh);
      g.mesh.material.dispose();
      return false;
    });
  }
  /** the elements that lie on the table, and what comes off them all the time */
  private live(dt: number) {
    if (this.first.length && this.seen++ < 12) this.first.forEach((e) => e.tick(0.03));
    else this.first.forEach((e) => (e.group.visible = false));
    this.glow.v += (this.glow.to - this.glow.v) * (1 - Math.exp(-dt * 3.2));
    this.light.intensity = this.glow.v * (1 + 0.12 * Math.sin(this.time * 19) + 0.09 * Math.sin(this.time * 31));
    this.elements.forEach((e) => {
      e.el.tick(dt);
      if (e.el.gone >= 0) return;
      const [c, d] = KIND_COLOR[e.kind];
      const some = (perSecond: number) => Math.random() < perSecond * dt;
      const rim = () => {
        const s = Math.random() < 0.6;
        return new THREE.Vector3(e.at.x + (s ? (Math.random() < 0.5 ? -1 : 1) * 0.057 : rnd(-0.05, 0.05)), this.top + 0.01, e.at.z + (s ? rnd(-0.08, 0.08) : (Math.random() < 0.5 ? -1 : 1) * 0.085));
      };
      if (e.kind === 'feuer') {
        if (some(13)) this.spark({ p: rim(), v: new THREE.Vector3(rnd(-0.03, 0.03), rnd(0.12, 0.34), rnd(-0.05, 0.01)), size: rnd(0.003, 0.007), life: rnd(0.6, 1.3), drag: 0.7, swirl: rnd(-1.5, 1.5), mid: e.at, col: '#ffc25a', to: '#ff3a08' });
        if (some(2.4)) this.spark({ p: rim(), v: new THREE.Vector3(0, 0.12, 0), pic: 4, size: 0.03, grow: 0.06, life: 1.6, spin: 0.5, drag: 0.4, col: '#34283a', shine: 0, alpha: 0.24 });
      } else if (e.kind === 'stern') {
        if (some(2.2)) (e.el as Water).ripple(rnd(-0.1, 0.1), rnd(-0.12, 0.12), rnd(0.15, 0.4));
      } else if (e.kind === 'wald') {
        if (some(3)) this.spark({ p: rim(), v: new THREE.Vector3(rnd(-0.03, 0.03), rnd(0.03, 0.08), rnd(-0.03, 0.03)), size: rnd(0.003, 0.006), life: 2, drag: 0.4, swirl: 0.3, mid: e.at, col: '#f4ffb0', to: '#9ccc3a' });
      } else if (e.kind === 'sonne') {
        if (some(9)) this.spark({ p: rim(), v: new THREE.Vector3(rnd(-0.02, 0.02), rnd(0.05, 0.13), rnd(-0.02, 0.02)), size: rnd(0.003, 0.008), life: rnd(1, 1.9), drag: 0.3, col: '#fff0b8', to: d });
      } else if (some(12)) this.spark({ p: rim(), v: new THREE.Vector3(0, rnd(0.12, 0.4), 0), pic: Math.random() < 0.3 ? 1 : 2, size: rnd(0.004, 0.014), life: rnd(0.6, 1.2), drag: 0.5, swirl: 4, mid: e.at, col: c, to: d });
    });
    this.old = this.old.filter((e) => {
      if (e.tick(dt)) return true;
      this.group.remove(e.group);
      e.dispose();
      return false;
    });
  }
  dispose() {
    this.geo.dispose();
    this.pts.material.dispose();
    this.plane.dispose();
    this.marks.forEach((m) => m.mesh.material.dispose());
    [...this.first, ...this.old, ...[...this.elements.values()].map((e) => e.el)].forEach((e) => e.dispose());
    this.ghosts.forEach((g) => g.mesh.material.dispose());
  }
}
