// What happens on the velvet when a card lands: sparks of its suit, a mark drawn around it, light threads between the
// cards, a shock through the table. Three looks to choose from (`look.fx`).

import * as THREE from 'three';

export type FxKind = 'wald' | 'stern' | 'feuer' | 'sonne' | 'orakel' | 'narr';
export type FxStyle = 'elemente' | 'sternbild' | 'wucht';
export const look: { fx: FxStyle } = { fx: 'elemente' };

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
/** 0 leaf, 1 star, 2 glowing dot, 3 flame, 4 smoke, 5 diamond, 6 ray, 7 splinter */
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
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(-10, -44);
    x.lineTo(22, -10);
    x.lineTo(6, 46);
    x.lineTo(-20, 8);
    x.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/** the mark a card leaves on the cloth: white on nothing, coloured by the shader */
function markArt(kind: FxKind | 'ring' | 'star') {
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
  } else if (kind === 'star') {
    ring(0.62, 0.014, 0.7);
    turn(4, () => star(0, -0.62, 0.1));
    turn(24, () => x.fillRect(-0.004, -0.72, 0.008, 0.05));
  } else if (kind === 'wald') {
    // two vines wind around each other
    for (const s of [-1, 1]) {
      x.lineWidth = 0.02;
      x.beginPath();
      for (let i = 0; i <= 240; i++) {
        const a = (i / 240) * TAU;
        const r = 0.76 + s * 0.05 * Math.sin(a * 9);
        x.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
      }
      x.stroke();
    }
    turn(18, (i) => {
      x.translate(0, -0.76 + (i % 2 ? 0.1 : -0.1));
      x.rotate(i % 2 ? 2.4 : 0.7);
      x.beginPath();
      x.moveTo(0, 0.075);
      x.quadraticCurveTo(0.06, 0, 0, -0.085);
      x.quadraticCurveTo(-0.06, 0, 0, 0.075);
      x.fill();
    });
  } else if (kind === 'stern') {
    const p = Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * TAU;
      const r = 0.72 + 0.14 * Math.sin(i * 4.7);
      return [Math.sin(a) * r, -Math.cos(a) * r] as const;
    });
    x.lineWidth = 0.009;
    x.globalAlpha = 0.7;
    x.beginPath();
    p.forEach(([a, b]) => x.lineTo(a, b));
    x.closePath();
    x.stroke();
    x.globalAlpha = 1;
    p.forEach(([a, b], i) => star(a, b, i % 3 ? 0.06 : 0.11));
  } else if (kind === 'feuer') {
    // cracks of embers, thin towards the outside
    turn(17, (i) => {
      let a = 0;
      let r = 0.5;
      x.beginPath();
      x.moveTo(0, -r);
      const end = 0.74 + 0.2 * Math.abs(Math.sin(i * 3.1));
      const pts: [number, number][] = [[0, r]];
      while (r < end) {
        r += 0.05;
        a += Math.sin(i * 7.3 + r * 40) * 0.05;
        pts.push([a, r]);
      }
      pts.forEach(([q, s], k) => {
        if (!k) return;
        x.lineWidth = 0.034 * (1 - k / pts.length) + 0.004;
        x.beginPath();
        x.moveTo(Math.sin(pts[k - 1]![0]) * pts[k - 1]![1], -Math.cos(pts[k - 1]![0]) * pts[k - 1]![1]);
        x.lineTo(Math.sin(q) * s, -Math.cos(q) * s);
        x.stroke();
      });
    });
  } else if (kind === 'sonne') {
    ring(0.6, 0.02);
    turn(24, (i) => {
      const l = i % 2 ? 0.76 : 0.94;
      x.beginPath();
      x.moveTo(-0.034, -0.65);
      x.quadraticCurveTo(i % 2 ? 0 : 0.05, -(0.65 + l) / 2, 0, -l);
      x.quadraticCurveTo(i % 2 ? 0 : 0.09, -(0.65 + l) / 2, 0.034, -0.65);
      x.fill();
    });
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
  } else {
    turn(16, (i) => {
      x.beginPath();
      x.moveTo(0, -(i % 2 ? 0.92 : 0.82));
      x.lineTo(0.09, -0.72);
      x.lineTo(0, -0.58);
      x.lineTo(-0.09, -0.72);
      if (i % 2) x.fill();
      else {
        x.lineWidth = 0.012;
        x.closePath();
        x.stroke();
      }
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}
let sheet: THREE.Texture | null = null;
const marks = new Map<string, THREE.Texture>();
const mark = (k: FxKind | 'ring' | 'star') => {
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
interface Thread {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  a: THREE.Vector3;
  b: THREE.Vector3;
  age: number;
  /** when it was told to go out */
  out: number;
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
  private threads: Thread[] = [];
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
    (['wald', 'stern', 'feuer', 'sonne', 'orakel', 'narr', 'ring', 'star'] as const).forEach(mark);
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
  private mark(kind: FxKind | 'ring' | 'star', at: THREE.Vector3, size: number, life: number, col: string, col2: string, o: { wide?: boolean; spin?: number; grow?: number; shine?: number } = {}) {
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
      many(26, (p, i) => this.spark({ p, v: away(p, rnd(0.1, 0.34), rnd(0.25, 0.55)), pic: 0, size: rnd(0.016, 0.032), spin: rnd(-6, 6), life: rnd(1.1, 1.9), fall: 0.5, drag: 1.9, swirl: rnd(1.2, 2.6), mid: at, col: i % 3 ? c : '#d8e86a', to: d, shine: 0 }));
      many(10, (p) => this.spark({ p, v: away(p, 0.1, 0.2), size: 0.01, life: rnd(0.8, 1.4), col: '#e4ff9c' }));
    } else if (kind === 'stern') {
      many(24, (p) => this.spark({ p, v: away(p, rnd(0.05, 0.4), rnd(0.12, 0.5)), pic: 1, size: rnd(0.012, 0.04), spin: rnd(-1.5, 1.5), life: rnd(0.7, 1.5), drag: 2.6, col: c, to: d }));
      many(30, (p) => this.spark({ p, v: away(p, rnd(0.05, 0.3), rnd(0.05, 0.4)), size: rnd(0.004, 0.011), life: rnd(0.8, 1.8), drag: 2, col: '#fff', to: d }));
    } else if (kind === 'feuer') {
      many(34, (p) => this.spark({ p, v: away(p, rnd(0.0, 0.08), rnd(0.16, 0.42)), pic: 3, size: rnd(0.03, 0.062), grow: -0.03, rot: rnd(-0.25, 0.25), life: rnd(0.35, 0.8), drag: 0.6, col: '#ffa832', to: '#e02a08', shine: 0.5, alpha: 0.8 }));
      many(24, (p) => this.spark({ p, v: away(p, rnd(0.05, 0.25), rnd(0.3, 0.8)), size: rnd(0.005, 0.012), life: rnd(0.8, 1.7), fall: -0.05, drag: 1.4, swirl: rnd(-2, 2), mid: at, col: c, to: d }));
      many(6, (p) => this.spark({ p, v: away(p, 0.03, rnd(0.12, 0.22)), pic: 4, size: 0.05, grow: 0.09, life: 1.4, spin: 0.6, col: '#4a3a44', shine: 0, alpha: 0.35 }));
    } else if (kind === 'sonne') {
      many(16, (p) => {
        const v = away(p, rnd(0.25, 0.5), rnd(0.02, 0.1));
        this.spark({ p, v, pic: 6, size: rnd(0.06, 0.11), rot: Math.atan2(v.x, -v.z), life: rnd(0.4, 0.75), drag: 3, col: c, to: d });
      });
      many(28, (p) => this.spark({ p, v: away(p, rnd(0.02, 0.18), rnd(0.12, 0.4)), size: rnd(0.006, 0.016), life: rnd(1, 2.1), fall: -0.03, drag: 1.7, swirl: 0.8, mid: at, col: '#fff3c0', to: d }));
    } else if (kind === 'orakel') {
      for (let i = 0; i < 46 * k; i++) {
        const a = rnd(0, TAU);
        const r = rnd(0.1, 0.24);
        this.spark({ p: new THREE.Vector3(at.x + Math.sin(a) * r, this.top + rnd(0, 0.03), at.z + Math.cos(a) * r), v: new THREE.Vector3(0, rnd(0.12, 0.5), 0), pic: i % 4 ? 2 : 1, size: i % 4 ? rnd(0.006, 0.016) : rnd(0.02, 0.04), life: rnd(0.9, 2), drag: 0.8, swirl: rnd(3, 6), mid: at, col: i % 5 ? c : '#fff', to: d });
      }
    } else {
      many(34, (p, i) => this.spark({ p, v: away(p, rnd(0.12, 0.4), rnd(0.35, 0.8)), pic: 5, size: rnd(0.014, 0.027), spin: rnd(-9, 9), life: rnd(0.9, 1.6), fall: 1.1, drag: 1.4, col: [c, d, '#ffd76a', '#b58bff'][i % 4]!, shine: 0 }));
      many(9, (p) => this.spark({ p, v: away(p, 0.12, 0.1), pic: 4, size: 0.05, grow: 0.12, life: 0.8, col: '#e7c8ff', shine: 0.2, alpha: 0.5 }));
    }
  }

  // ---------- what the table calls ----------
  /** a card in flight leaves a little of its suit behind */
  trail(kind: FxKind, p: THREE.Vector3) {
    if (Math.random() > 0.7) return;
    const [c, d] = KIND_COLOR[kind];
    const at = p.clone().add(new THREE.Vector3(rnd(-0.04, 0.04), rnd(-0.01, 0.01), rnd(-0.05, 0.05)));
    const pic = look.fx === 'elemente' ? { wald: 0, stern: 1, feuer: 3, sonne: 2, orakel: 1, narr: 5 }[kind] : 2;
    this.spark({ p: at, v: new THREE.Vector3(rnd(-0.03, 0.03), rnd(-0.04, 0.04), rnd(-0.03, 0.03)), pic, size: pic === 2 ? rnd(0.006, 0.014) : rnd(0.012, 0.022), spin: pic === 3 ? 0 : rnd(-3, 3), rot: pic === 3 ? 0 : rnd(0, TAU), life: rnd(0.4, 0.8), fall: kind === 'wald' ? 0.2 : 0, col: c, to: d, shine: pic === 0 || pic === 5 ? 0 : 1 });
  }
  /** a card has landed; `trumps`: it is trump and beats what lies there; `before`: the card it joins */
  land(kind: FxKind, at: THREE.Vector3, o: { trumps?: boolean; before?: THREE.Vector3 | null } = {}) {
    const [c, d] = KIND_COLOR[kind];
    const big = kind === 'orakel' ? 1.6 : o.trumps ? 1.35 : 1;
    if (kind === 'orakel') {
      this.darkFor = 1.5;
      this.mark('orakel', at, 0.52, 2.8, c, d, { spin: 0.35, wide: true });
    }
    if (look.fx === 'elemente') {
      this.burst(kind, at, big);
      if (kind !== 'orakel') this.mark(kind, at, 0.27 * (o.trumps ? 1.25 : 1), 2.1, c, d, { spin: kind === 'sonne' ? 0.4 : 0.06, shine: 0.45 });
      this.shock = { t: this.time, at: at.clone(), power: kind === 'orakel' ? 0.7 : o.trumps ? 0.35 : 0 };
    } else if (look.fx === 'sternbild') {
      this.mark('star', at, 0.25, 1.8, '#fff2c8', d, { spin: 0.15 });
      for (let i = 0; i < 22 * big; i++) {
        const a = rnd(0, TAU);
        this.spark({ p: new THREE.Vector3(at.x + Math.sin(a) * 0.07, this.top + 0.004, at.z + Math.cos(a) * 0.08), v: new THREE.Vector3(Math.sin(a) * rnd(0.03, 0.16), rnd(0.06, 0.26), Math.cos(a) * rnd(0.03, 0.16)), pic: i % 4 ? 2 : 1, size: i % 4 ? rnd(0.004, 0.01) : rnd(0.018, 0.034), life: rnd(1, 2.2), drag: 2, col: i % 2 ? '#fff2c8' : c, to: d });
      }
      if (o.before) this.thread(o.before, at, c);
    } else {
      this.mark('ring', at, 0.62 * big, 0.55, '#fff6dc', c, { grow: 1, wide: true });
      this.mark('ring', at, 0.4 * big, 0.75, c, d, { grow: 1, wide: true });
      for (let i = 0; i < 26 * big; i++) {
        const a = rnd(0, TAU);
        const q = new THREE.Vector3(at.x + Math.sin(a) * 0.075, this.top + 0.006, at.z + Math.cos(a) * 0.09);
        this.spark({ p: q, v: new THREE.Vector3(Math.sin(a) * rnd(0.3, 0.7), rnd(0.02, 0.1), Math.cos(a) * rnd(0.3, 0.7)), pic: 4, size: rnd(0.025, 0.05), grow: 0.08, life: rnd(0.45, 0.9), drag: 4.2, spin: rnd(-1, 1), col: '#8f84c4', shine: 0, alpha: 0.32 });
        this.spark({ p: q.clone(), v: new THREE.Vector3(Math.sin(a) * rnd(0.2, 0.6), rnd(0.35, 1), Math.cos(a) * rnd(0.2, 0.6)), pic: 7, size: rnd(0.008, 0.02), spin: rnd(-12, 12), life: rnd(0.6, 1.1), fall: 2.4, drag: 0.8, col: c, to: d, shine: 0.6 });
      }
      this.shock = { t: this.time, at: at.clone(), power: kind === 'orakel' ? 1.5 : o.trumps ? 1.15 : 0.7 };
    }
  }
  /** a thread of light grows from card to card */
  private thread(a: THREE.Vector3, b: THREE.Vector3, col: string) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { col: { value: new THREE.Color(col) }, open: { value: 0 }, fade: { value: 1 }, t: { value: 0 } },
      vertexShader: FLAT,
      fragmentShader: `uniform vec3 col; uniform float open, fade, t; varying vec2 u;
        void main(){ float y = abs(u.y - .5) * 2.; float core = smoothstep(.2, .0, y), halo = pow(1. - y, 3.) * .4; float run = smoothstep(.16, 0., abs(fract(u.x - t * .7) - .5)); float v = (core * (.75 + run) + halo) * step(u.x, open) * fade; gl_FragColor = vec4(mix(col, vec3(1.), core * .7) * v, 0.);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    });
    const m = new THREE.Mesh(this.plane, mat);
    m.rotation.order = 'YXZ';
    m.rotation.set(-Math.PI / 2, Math.atan2(-(b.z - a.z), b.x - a.x), 0);
    m.position.set((a.x + b.x) / 2, this.top + 0.007, (a.z + b.z) / 2);
    m.scale.set(Math.hypot(b.x - a.x, b.z - a.z), 0.022, 1);
    m.renderOrder = 5;
    this.group.add(m);
    this.threads.push({ mesh: m, a, b, age: 0, out: -1 });
  }
  /** the card that takes the trick */
  win(kind: FxKind, at: THREE.Vector3) {
    const [c, d] = KIND_COLOR[kind];
    this.threads.forEach((t) => (t.out = t.age + 0.45));
    this.mark('ring', at, 0.34, 0.8, '#fff2c8', c, { grow: 1, wide: true });
    for (let i = 0; i < 30; i++) {
      const a = rnd(0, TAU);
      this.spark({ p: new THREE.Vector3(at.x + Math.sin(a) * 0.06, this.top + 0.02, at.z + Math.cos(a) * 0.085), v: new THREE.Vector3(Math.sin(a) * rnd(0.04, 0.2), rnd(0.15, 0.5), Math.cos(a) * rnd(0.04, 0.2)), pic: i % 3 ? 2 : 1, size: i % 3 ? rnd(0.005, 0.012) : rnd(0.018, 0.034), life: rnd(0.8, 1.5), drag: 1.8, col: '#ffeeb4', to: d });
    }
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
    this.threads = this.threads.filter((t) => {
      t.age += dt;
      const q = t.mesh.material.uniforms;
      const gone = t.out > 0 ? (t.age - t.out) / 0.35 : 0;
      if (gone >= 1 || t.age > 60) {
        this.group.remove(t.mesh);
        t.mesh.material.dispose();
        return false;
      }
      q.open!.value = 1 - (1 - Math.min(1, t.age / 0.4)) ** 3;
      q.fade!.value = 1 - Math.max(0, gone);
      q.t!.value = t.age;
      return true;
    });
  }
  /** the table was cleared without a winner (a new game) */
  clear() {
    this.threads.forEach((t) => (t.out = Math.max(0.001, t.age)));
  }
  dispose() {
    this.geo.dispose();
    this.pts.material.dispose();
    this.plane.dispose();
    this.marks.forEach((m) => m.mesh.material.dispose());
    this.threads.forEach((t) => t.mesh.material.dispose());
  }
}
