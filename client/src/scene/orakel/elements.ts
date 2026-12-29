// What a card brings along when it lands and that stays while it lies there: flames burning around it, a puddle with
// drops on the picture, vines with leaves and blossoms, sunlight breaking out from below, a circle of magic.
// Each is a real thing on the table (walls around the card, the cloth below it, a film on the picture).

import * as THREE from 'three';

const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const back = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
const clamp1 = (x: number) => Math.min(1, Math.max(0, x));
/** half a card on the table */
const W = 0.0556;
const H = 0.0834;

const NOISE = `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return vn(p) * .55 + vn(p * 2.07 + 7.) * .29 + vn(p * 4.3 + 3.) * .16; }
  /** noise that closes after n steps, for walls that run once around */
  float ring(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = mod(i.x, n), b = mod(i.x + 1., n); return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x), mix(hash(vec2(a, i.y + 1.)), hash(vec2(b, i.y + 1.)), f.x), f.y); }
  float inside(vec2 p){ vec2 q = abs(p) - vec2(${W - 0.009}, ${H - 0.009}); return .009 - length(max(q, 0.)) - min(max(q.x, q.y), 0.); }`;
const OUT = `
  #include <colorspace_fragment>`;

const shader = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, front = false) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: front ? THREE.FrontSide : THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
const FLAT = `varying vec2 p; uniform float size; void main(){ p = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * size, 0., 1.); }`;
const PLANE = new THREE.PlaneGeometry(1, 1);

/** a wall that runs once around the card; `uv.x` along it (0..1), `uv.y` up; `out` points away from the card */
const WALL = (() => {
  const n = 132;
  const r = 0.009;
  const s = new THREE.Shape();
  s.moveTo(-W + r, -H).lineTo(W - r, -H).absarc(W - r, -H + r, r, -Math.PI / 2, 0, false);
  s.lineTo(W, H - r).absarc(W - r, H - r, r, 0, Math.PI / 2, false);
  s.lineTo(-W + r, H).absarc(-W + r, H - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-W, -H + r).absarc(-W + r, -H + r, r, Math.PI, Math.PI * 1.5, false);
  const pts = s.getSpacedPoints(n);
  const pos: number[] = [];
  const uv: number[] = [];
  const away: number[] = [];
  const idx: number[] = [];
  const ROWS = 5;
  for (let i = 0; i <= n; i++) {
    const a = pts[(i - 1 + n) % n]!;
    const b = pts[(i + 1) % n]!;
    const t = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    const c = pts[i % n]!;
    for (let k = 0; k <= ROWS; k++) {
      pos.push(c.x, 0, -c.y);
      uv.push(i / n, k / ROWS);
      away.push(t.y, 0, t.x);
      if (i < n && k < ROWS) {
        const q = i * (ROWS + 1) + k;
        idx.push(q, q + ROWS + 1, q + 1, q + 1, q + ROWS + 1, q + ROWS + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('away', new THREE.Float32BufferAttribute(away, 3));
  g.setIndex(idx);
  return g;
})();

const c3 = (s: string) => ({ value: new THREE.Color(s) });
const f1 = (v = 0) => ({ value: v });

export abstract class Element {
  readonly group = new THREE.Group();
  age = 0;
  /** when it was told to go */
  gone = -1;
  /** the moment of the last push (landing, winning the trick) */
  protected push = 0;
  protected mats: THREE.ShaderMaterial[] = [];
  constructor(
    readonly at: THREE.Vector3,
    protected power: number,
    private fade: number,
  ) {
    this.group.position.copy(at);
  }
  protected add(m: THREE.ShaderMaterial, geo: THREE.BufferGeometry, y: number, order: number, flat = false) {
    const o = new THREE.Mesh(geo, m);
    if (flat) o.rotation.x = -Math.PI / 2;
    o.position.y = y;
    o.renderOrder = order;
    o.frustumCulled = false;
    this.mats.push(m);
    this.group.add(o);
    return o;
  }
  /** once more with full strength: this card takes the trick */
  flare() {
    this.push = this.age;
  }
  leave() {
    if (this.gone < 0) this.gone = this.age;
  }
  /** false: it is over */
  tick(dt: number): boolean {
    this.age += dt;
    const left = this.gone < 0 ? 1 : 1 - (this.age - this.gone) / this.fade;
    if (left <= 0) return false;
    this.draw(this.age, this.age - this.push, left);
    return true;
  }
  protected abstract draw(t: number, since: number, left: number): void;
  dispose() {
    this.mats.forEach((m) => m.dispose());
  }
}

// ---------- fire ----------
const FLAME_V = `attribute vec3 away; varying vec2 q; uniform float high, wide, t; ${NOISE}
  void main(){ q = uv; float w = ring(vec2(uv.x * 14., t * 1.1), 14.) - .5; vec3 o = position + away * (wide + uv.y * uv.y * (.01 + w * .02)); o.x += (ring(vec2(uv.x * 22. , t * 1.7 + uv.y), 22.) - .5) * .02 * uv.y; o.y += uv.y * high * (1. - .62 * smoothstep(.2, .8, away.z)); gl_Position = projectionMatrix * modelViewMatrix * vec4(o, 1.); }`;
const FLAME_F = `varying vec2 q; uniform float t, burn, seed; uniform vec3 a, b, c; ${NOISE}
  void main(){ float x = q.x + seed;
    float tongue = .34 + .66 * ring(vec2(x * 26., t * 1.9), 26.); tongue *= .7 + .3 * ring(vec2(x * 9., t * .9 + 5.), 9.);
    float n = ring(vec2(x * 44., q.y * 2.2 - t * 3.4), 44.) * .62 + ring(vec2(x * 88., q.y * 4.6 - t * 5.6), 88.) * .38;
    float d = q.y / tongue + (n - .5) * 1.05 * (.25 + q.y);
    float v = (1. - smoothstep(.72, .86, d)) * burn; if (v < .01) discard;
    vec3 col = mix(a, b, smoothstep(.16, .36, d)); col = mix(col, c, smoothstep(.44, .72, d));
    v *= mix(.6, .72, smoothstep(.1, .5, d)); gl_FragColor = vec4(col * v, v * .7); ${OUT} }`;
const CHAR_F = `varying vec2 p; uniform float t, burn; uniform vec3 a, b; ${NOISE}
  void main(){ float e = inside(p); if (e < 0.) discard; float n = fbm(p * 95.) + (fbm(p * 260.) - .5) * .5; float th = burn * (.0015 + n * .014);
    float black = smoothstep(th + .0006, th - .0012, e); float glow = smoothstep(.0021, 0., abs(e - th)) * burn; float live = .55 + .45 * vn(p * 170. + vec2(0., t * 2.6));
    float heat = smoothstep(.026, 0., e) * .22 * burn;
    vec3 col = vec3(.035, .014, .01) * black + mix(b, a, live * glow) * glow * (.7 + live) + b * heat * (1. - black);
    gl_FragColor = vec4(col, max(black * .93, glow * .5)); ${OUT} }`;
const SCORCH_F = `varying vec2 p; uniform float t, burn, open; uniform vec3 b; ${NOISE}
  void main(){ float o = -inside(p); float n = fbm(p * 42.); float reach = open * (.018 + n * .062); float soot = smoothstep(reach, reach * .2, o) * .86 * burn;
    float vein = pow(1. - abs(vn(p * 62.) * 2. - 1.), 9.) * smoothstep(reach * 1.1, 0., o); float live = .35 + .65 * vn(p * 40. + t * .9);
    float light = smoothstep(.13, 0., o) * (.24 + .06 * sin(t * 11.) + .05 * sin(t * 17.3)) * burn;
    gl_FragColor = vec4(vec3(.02, .008, .008) * soot + b * (vein * live * 1.1 * burn + light * (1. - soot * .6)), soot); ${OUT} }`;

export class Fire extends Element {
  private walls: THREE.ShaderMaterial[];
  private skin: THREE.ShaderMaterial;
  private ground: THREE.ShaderMaterial;
  constructor(at: THREE.Vector3, power: number, private magic = false) {
    super(at, power, 0.42);
    const [a, b, c] = magic ? ['#f4e2ff', '#a24bff', '#3a10a8'] : ['#ffe58a', '#ff8a1c', '#d3200a'];
    const wall = (wide: number, seed: number, order: number) => {
      const m = shader(FLAME_V, FLAME_F, { t: f1(), burn: f1(), seed: f1(seed), high: f1(), wide: f1(wide), a: c3(a!), b: c3(b!), c: c3(c!) });
      this.add(m, WALL, 0.0004, order);
      return m;
    };
    this.ground = shader(FLAT, SCORCH_F, { t: f1(), burn: f1(), open: f1(), b: c3(b!), size: f1(0.46) });
    this.add(this.ground, PLANE, -0.0004, 1, true);
    this.skin = shader(FLAT, CHAR_F, { t: f1(), burn: f1(), a: c3(a!), b: c3(b!), size: f1(0.18) });
    this.add(this.skin, PLANE, 0.0006, 3, true);
    this.walls = [wall(0.004, 0, 4), wall(-0.004, 0.37, 5)];
  }
  protected draw(t: number, since: number, left: number) {
    // it catches at once, stands high for a moment and then burns on low
    const rise = clamp1(since / 0.11);
    const high = 0.4 + 0.95 * rise * Math.exp(-Math.max(0, since - 0.12) / 0.34);
    const on = left * clamp1(t / 0.07);
    this.walls.forEach((m, i) => {
      const u = m.uniforms;
      u.t!.value = t * (this.magic ? 0.7 : 1) + i * 3.7;
      u.burn!.value = on;
      u.high!.value = (0.082 - i * 0.014) * high * this.power * (0.3 + 0.7 * left);
    });
    for (const m of [this.skin, this.ground]) {
      m.uniforms.t!.value = t;
      m.uniforms.burn!.value = left * clamp1(t / 0.5) * (this.magic ? 0.4 : 1);
    }
    this.ground.uniforms.open!.value = back(clamp1(t / 0.7)) * this.power;
  }
}

// ---------- water ----------
const RINGS = 5;
const POOL_F = `varying vec2 p; uniform float t, open, dry; uniform vec4 drops[${RINGS}]; ${NOISE}
  float high(vec2 q){ float h = (fbm(q * 34. + vec2(t * .25, -t * .2)) - .5) * .5; for (int i = 0; i < ${RINGS}; i++) { vec4 d = drops[i]; float a = t - d.z; if (a < 0. || a > 2.4) continue; float r = length(q - d.xy), f = a * .15; h += sin((r - f) * 210.) * exp(-pow((r - f) * 42., 2.)) * exp(-a * 1.9) * d.w * 1.6; } return h; }
  void main(){ float o = -inside(p); float shore = open * (.034 + (vn(p * 13. + 4.) * .7 + vn(p * 27.) * .3 - .45) * .06) * (.35 + .65 * dry); float in_ = smoothstep(shore, shore - .0035, o) * smoothstep(0., .1, open); if (in_ < .004) discard;
    float h = high(p); vec2 e = vec2(.0012, 0.); vec2 g = vec2(high(p + e.xy) - h, high(p + e.yx) - h); float rim = smoothstep(shore - .010, shore - .001, o);
    vec3 n = normalize(vec3(-g * 1.5 - normalize(p + 1e-5) * rim * -.9, 1.));
    float s1 = pow(max(0., dot(n, normalize(vec3(-.32, .52, 1.)))), 70.), s2 = pow(max(0., dot(n, normalize(vec3(.5, .2, 1.)))), 24.);
    float web = pow(1. - abs(vn(p * 30. + g * 2. + t * .35) * 2. - 1.), 7.);
    vec3 col = mix(vec3(.004, .035, .14), vec3(.02, .17, .42), clamp(.35 + h * .9 + rim * .35, 0., 1.)); float al = .58 * in_ * dry;
    col = col * al + (vec3(.75, .93, 1.) * (s1 * .95 + web * .12) + vec3(.25, .6, 1.) * s2 * .2 + vec3(.6, .88, 1.) * smoothstep(.0032, .0, abs(o - shore + .0024)) * .5) * in_ * dry;
    gl_FragColor = vec4(col, al); ${OUT} }`;
const CROWN_V = `attribute vec3 away; varying vec2 q; varying float f; uniform float high, wide, seed; ${NOISE}
  void main(){ q = uv; f = pow(ring(vec2(uv.x * 30. + seed, 3.), 30.), 1.3) * .75 + ring(vec2(uv.x * 11. + seed, 8.), 11.) * .4; vec3 o = position + away * (wide * (.8 + .4 * f) + uv.y * uv.y * wide * .55); o.y += uv.y * high * (.25 + f); gl_Position = projectionMatrix * modelViewMatrix * vec4(o, 1.); }`;
const CROWN_F = `varying vec2 q; varying float f; uniform float on, t; ${NOISE}
  void main(){ float hole = ring(vec2(q.x * 60., q.y * 2.6 - t * 3.), 60.); float v = smoothstep(q.y * 1.05 - .28, q.y * 1.05, hole + .22) * on; float edge = smoothstep(.72, 1., q.y) + smoothstep(.12, 0., abs(hole - q.y * 1.05 + .16)) * .8;
    float line = pow(ring(vec2(q.x * 90., q.y * 1.2 - t * 2.), 90.), 4.); vec3 col = mix(vec3(.10, .42, .85), vec3(.62, .88, 1.), q.y * .7) * .3 + vec3(.7, .9, 1.) * (edge * .3 + line * .22); v *= 1. - .35 * q.y; gl_FragColor = vec4(col * v, v * .42); ${OUT} }`;
const WET_F = `varying vec2 p; uniform float t, open, dry; ${NOISE}
  void main(){ float e = inside(p); if (e < 0.) discard; vec3 col = vec3(0.); float al = 0.;
    // beads stand on the picture: dark below, bright where the lamp is, and some of them run down
    for (int k = 0; k < 2; k++) { float s = k == 0 ? 74. : 128.; vec2 g = p * s + float(k) * 9.; float lane = hash(vec2(floor(g.x), 5. + float(k))); g.y += lane > .72 ? t * (.5 + lane) * 1.1 : 0.; vec2 i = floor(g), c = fract(g) - .5; vec2 r = vec2(hash(i + 1.3), hash(i + 7.7)); float big = (.13 + .27 * r.x) * step(.42, r.y) * smoothstep(r.x * .8, r.x * .8 + .2, open); vec2 d = c - (r - .5) * .4; d.y *= lane > .72 ? .72 : 1.; float l = length(d); float m = smoothstep(big, big - .07, l) * step(.02, big); vec2 u = d / max(big, .01);
      col = mix(col, vec3(.05, .16, .30) * .5 * smoothstep(.3, 1., length(u - vec2(-.25, .3)) ) , m); al = max(al, m * .34); col += m * (vec3(1.) * smoothstep(.34, .1, length(u - vec2(-.32, .42))) * .95 + vec3(.45, .75, 1.) * smoothstep(.55, 1., length(u)) * smoothstep(0., -1., u.y) * .5); }
    float run = p.x * .5 + p.y - .13 + t * .42; float sheen = smoothstep(.022, 0., abs(run)) * .4 * (1. - smoothstep(.3, .8, t)); col += vec3(.6, .85, 1.) * sheen; float damp = .16 * open;
    gl_FragColor = vec4((col + vec3(.03, .12, .26) * damp) * dry, max(al, damp) * dry); ${OUT} }`;

export class Water extends Element {
  private crowns: THREE.ShaderMaterial[];
  private pool: THREE.ShaderMaterial;
  private film: THREE.ShaderMaterial;
  private next = 0;
  constructor(at: THREE.Vector3, power: number) {
    super(at, power, 0.6);
    const drops = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0));
    this.pool = shader(FLAT, POOL_F, { t: f1(), open: f1(), dry: f1(1), drops: { value: drops }, size: f1(0.52) });
    this.add(this.pool, PLANE, -0.0004, 1, true);
    this.film = shader(FLAT, WET_F, { t: f1(), open: f1(), dry: f1(1), size: f1(0.18) });
    this.add(this.film, PLANE, 0.0006, 3, true);
    this.crowns = [0, 1].map((i) => {
      const m = shader(CROWN_V, CROWN_F, { t: f1(), on: f1(), high: f1(), wide: f1(), seed: f1(i * 5) });
      this.add(m, WALL, 0, 4 + i);
      return m;
    });
    this.ripple(0, 0, 1.2);
  }
  /** something fell into the puddle, seen from the middle of the card */
  ripple(x: number, z: number, v: number) {
    (this.pool.uniforms.drops!.value as THREE.Vector4[])[this.next++ % RINGS]!.set(x, -z, this.age, v);
  }
  override flare() {
    super.flare();
    this.ripple(0, 0, 1.2);
  }
  protected draw(t: number, since: number, left: number) {
    this.crowns.forEach((m, i) => {
      const s = (since - i * 0.07) / (i ? 0.42 : 0.56);
      const u = m.uniforms;
      u.t!.value = t + i;
      u.on!.value = s > 0 && s < 1 ? Math.min(1, s * 14) * (1 - s ** 3) * left : 0;
      u.high!.value = Math.max(0, 4 * s * (1 - s)) ** 0.8 * (i ? 0.036 : 0.07) * this.power;
      u.wide!.value = 0.004 + (1 - (1 - clamp1(s)) ** 2) * (i ? 0.07 : 0.045) * this.power;
    });
    for (const m of [this.pool, this.film]) {
      m.uniforms.t!.value = t;
      m.uniforms.open!.value = 1 - (1 - clamp1(t / 0.55)) ** 3;
      m.uniforms.dry!.value = left;
    }
  }
}

// ---------- plants ----------
const LEAF = (() => {
  // two halves bent along the middle, the left one a shade darker; it grows along +z
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const col: number[] = [];
  const row = [[0, 0], [0.3, 0.2], [0.44, 0.45], [0.3, 0.75], [0, 1.05]] as const;
  for (const s of [-1, 1])
    for (let i = 0; i < row.length - 1; i++) {
      const [a, y] = row[i]!;
      const [b, z] = row[i + 1]!;
      const bend = (v: number) => 0.16 * Math.sin(v * 2.6);
      const mid = (v: number): number[] => [0, bend(v), v];
      const rim = (w: number, v: number): number[] => [s * w, bend(v) + w * 0.3, v];
      for (const q of [mid(y), rim(a, y), mid(z), mid(z), rim(a, y), rim(b, z)]) {
        pos.push(...q);
        const l = (s < 0 ? 0.7 : 1) * (0.82 + q[2]! * 0.24);
        col.push(l, l, l);
      }
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
})();
const BLOSSOM = (() => {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const col: number[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const at = (r: number, d: number, y: number) => [Math.sin(a + d) * r, y, Math.cos(a + d) * r];
    const rows = [at(0.12, 0, 0.1), at(0.66, -0.42, 0.3), at(1, 0, 0.42), at(0.66, 0.42, 0.3)];
    for (const [i, j, m, dark] of [[0, 1, 2, 1], [0, 2, 3, 0.86]] as const) {
      pos.push(...rows[i]!, ...rows[j]!, ...rows[m]!);
      for (let q = 0; q < 3; q++) col.push(1 * dark, 0.96 * dark, 0.9 * dark);
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const b = ((k + 1) / 8) * TAU;
    pos.push(0, 0.4, 0, Math.sin(a) * 0.24, 0.28, Math.cos(a) * 0.24, Math.sin(b) * 0.24, 0.28, Math.cos(b) * 0.24);
    for (let q = 0; q < 3; q++) col.push(1, 0.66, 0.08);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
})();
let green: { stem: THREE.Material; leaf: THREE.Material } | null = null;
const greens = () =>
  (green ??= {
    stem: new THREE.MeshStandardMaterial({ color: '#6f9433', roughness: 0.75, emissive: '#1d3a0c', emissiveIntensity: 0.5 }),
    leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, emissive: '#24601a', emissiveIntensity: 0.55 }),
  });
const LEAF_COLORS = ['#58b03c', '#79c943', '#3f9440', '#a6d84a', '#2f7d3b'];
const STEPS = 30;
const SIDES = 5;
interface Bud {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: number;
  /** how far the vine must have grown */
  u: number;
}

export class Plant extends Element {
  private stem: THREE.Mesh;
  private leaves: THREE.InstancedMesh;
  private flowers: THREE.InstancedMesh;
  private buds: [Bud[], Bud[]] = [[], []];
  private per: number;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  constructor(at: THREE.Vector3, power: number) {
    super(at, power, 0.45);
    const n = power > 1 ? 11 : 8;
    const pos: number[] = [];
    const nor: number[] = [];
    const idx: number[][] = Array.from({ length: STEPS }, () => []);
    const up = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < n; k++) {
      // out from under the edge, then in a curl; every third one climbs back over the picture's rim
      const w = ((k + rnd(0.2, 0.8)) / n) * 2 * (W + H) * 2;
      const [x, z, a0] = edge(w);
      const climbs = k % 3 === 2;
      const turn = (Math.random() < 0.5 ? -1 : 1) * (climbs ? rnd(0.15, 0.19) : rnd(0.02, 0.06));
      let a = a0 + rnd(-0.5, 0.5);
      const pts: THREE.Vector3[] = [];
      const step = (climbs ? 0.0043 : rnd(0.0052, 0.0072)) * Math.min(1.25, power);
      let px = x - Math.sin(a0) * 0.006;
      let pz = z - Math.cos(a0) * 0.006;
      for (let i = 0; i <= STEPS; i++) {
        const u = i / STEPS;
        pts.push(new THREE.Vector3(px, 0.0022 + Math.sin(u * 7 + k) ** 2 * 0.006 + (climbs ? Math.sin(u * Math.PI) * 0.012 + 0.002 : 0), pz));
        a += turn * (climbs ? 1 : 1 + u * u * 9);
        px += Math.sin(a) * step;
        pz += Math.cos(a) * step;
      }
      const base = pos.length / 3;
      for (let i = 0; i <= STEPS; i++) {
        const t = pts[Math.min(STEPS, i + 1)]!.clone().sub(pts[Math.max(0, i - 1)]!).normalize();
        const s = new THREE.Vector3().crossVectors(t, up).normalize();
        const o = new THREE.Vector3().crossVectors(s, t);
        const r = 0.0021 * (1 - (i / STEPS) * 0.78) * Math.min(1.2, power);
        for (let j = 0; j < SIDES; j++) {
          const b = (j / SIDES) * TAU;
          const d = s.clone().multiplyScalar(Math.cos(b)).addScaledVector(o, Math.sin(b));
          pos.push(pts[i]!.x + d.x * r, pts[i]!.y + d.y * r, pts[i]!.z + d.z * r);
          nor.push(d.x, d.y, d.z);
          if (i < STEPS) {
            const p = base + i * SIDES + j;
            const q = base + i * SIDES + ((j + 1) % SIDES);
            idx[i]!.push(p, p + SIDES, q, q, p + SIDES, q + SIDES);
          }
        }
        if (i > 3 && i % 3 === k % 3) {
          const side = (i + k) % 2 ? 1 : -1;
          const dir = Math.atan2(t.x, t.z) + side * rnd(0.6, 1.2);
          this.buds[0].push({ p: pts[i]!, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-rnd(0.15, 0.6), dir, side * rnd(0, 0.35), 'YXZ')), s: rnd(0.018, 0.028) * (1 - (i / STEPS) * 0.35) * Math.min(1.25, power), u: i / STEPS });
        }
        if (i === STEPS && k % 2 === 0) this.buds[1].push({ p: pts[i]!.clone().setY(pts[i]!.y + 0.003), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-0.35, 0.35), rnd(0, TAU), rnd(-0.35, 0.35))), s: rnd(0.009, 0.013) * Math.min(1.25, power), u: 0.97 });
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    // all vines step by step, so that drawing more of the list is growing
    g.setIndex(idx.flat());
    this.per = n * SIDES * 6;
    const mat = greens();
    this.stem = new THREE.Mesh(g, mat.stem);
    this.leaves = new THREE.InstancedMesh(LEAF, mat.leaf, this.buds[0].length);
    this.flowers = new THREE.InstancedMesh(BLOSSOM, mat.leaf, Math.max(1, this.buds[1].length));
    const col = new THREE.Color();
    this.buds[0].forEach((_, i) => this.leaves.setColorAt(i, col.set(LEAF_COLORS[i % 5]!)));
    this.buds[1].forEach((_, i) => this.flowers.setColorAt(i, col.set(i % 3 ? '#fff6e4' : '#ffd0e4')));
    for (const o of [this.stem, this.leaves, this.flowers]) {
      o.frustumCulled = false;
      this.group.add(o);
    }
    this.draw(0, 0, 1);
  }
  protected draw(t: number, since: number, left: number) {
    const grow = Math.min(1 - (1 - clamp1(t / 0.62)) ** 2.2, left ** 0.7);
    this.stem.geometry.setDrawRange(0, Math.floor(grow * STEPS) * this.per);
    const pull = Math.max(0, 1 - since / 0.5) * Math.sin(since * 22) * 0.35;
    ([[this.leaves, this.buds[0], 0.22], [this.flowers, this.buds[1], 0.4]] as const).forEach(([mesh, buds, slow]) => {
      buds.forEach((b, i) => {
        const born = 0.62 * (1 - (1 - b.u) ** (1 / 2.2));
        const s = left < 1 ? clamp1((grow - b.u) * 6 + 0.4) * left : back(clamp1((t - born) / slow));
        this.q.setFromAxisAngle(this.v.set(1, 0, 0), Math.sin(t * 1.9 + i * 1.7) * 0.07 + pull * (i % 2 ? 1 : -1));
        this.m.compose(b.p, this.q.premultiply(b.q), this.v.setScalar(Math.max(0.0001, b.s * s)));
        mesh.setMatrixAt(i, this.m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
  override dispose() {
    super.dispose();
    this.stem.geometry.dispose();
    this.leaves.dispose();
    this.flowers.dispose();
  }
}
/** a point on the card's edge after `w` metres, and which way is out */
function edge(w: number): [number, number, number] {
  let q = w % (4 * (W + H));
  if (q < 2 * W) return [-W + q, H, 0];
  q -= 2 * W;
  if (q < 2 * H) return [W, H - q, Math.PI / 2];
  q -= 2 * H;
  if (q < 2 * W) return [W - q, -H, Math.PI];
  return [-W, -H + q - 2 * W, -Math.PI / 2];
}

// ---------- sun ----------
const RAYS_F = `varying vec2 p; uniform float t, open, on; ${NOISE}
  void main(){ float o = -inside(p); if (o < -.004) discard; float r = length(p), a = atan(p.x, p.y) / 6.28318 + .5;
    float n = 26.; float s = a * n + t * .10; float w = abs(fract(s) - .5) * 2.; float k = mod(floor(s), n); float long_ = (.05 + .11 * hash(vec2(k, 2.))) * open * (.9 + .1 * sin(t * 1.3 + k)); float u = clamp(o / max(.001, long_), 0., 1.);
    float ray = smoothstep(.62, .0, w) * pow(1. - u, 1.3); float s2 = a * 17. - t * .13; float w2 = abs(fract(s2) - .5) * 2.; ray += smoothstep(.8, 0., w2) * pow(1. - clamp(o / (.17 * open + .001), 0., 1.), 2.) * .45;
    float halo = smoothstep(.15 * open, 0., o); halo *= halo;
    vec3 col = mix(vec3(1., .74, .20), vec3(1., .47, .07), clamp(u, 0., 1.)); float v = min(1., ray) * on;
    gl_FragColor = vec4(col * v * .52 + vec3(1., .52, .10) * halo * .13 * on, v * .5); ${OUT} }`;
const SHAFT_V = `attribute vec3 away; varying vec2 q; uniform float high; void main(){ q = uv; vec3 o = position + away * (.002 + uv.y * uv.y * high * .55); o.y += uv.y * high; gl_Position = projectionMatrix * modelViewMatrix * vec4(o, 1.); }`;
const SHAFT_F = `varying vec2 q; uniform float t, on; ${NOISE}
  void main(){ float s = pow(ring(vec2(q.x * 34. + t * .5, 1.), 34.), 2.2) * .75 + pow(ring(vec2(q.x * 80. - t * .8, 4.), 80.), 3.) * .45; float v = s * pow(1. - q.y, 1.7) * on; gl_FragColor = vec4(mix(vec3(1., .62, .18), vec3(1., .93, .66), pow(1. - q.y, 3.)) * v * .3, 0.); ${OUT} }`;
const GILD_F = `varying vec2 p; uniform float t, on, since; ${NOISE}
  void main(){ float e = inside(p); if (e < 0.) discard; float band = p.x * .55 + p.y; float sweep = smoothstep(.026, 0., abs(band + .13 - since * .36)); float again = smoothstep(.018, 0., abs(band + .13 - fract(t * .27) * .62)) * .3;
    float grain = pow(vn(p * 900.), 6.) * 1.6; float rim = smoothstep(.0045, .001, e); float glint = pow(vn(vec2(p.x + p.y, p.y - p.x) * 40. + t * .8), 5.);
    vec3 col = vec3(1., .80, .36) * ((sweep * .42 + again * .6) * (.5 + grain) + rim * (.4 + glint)) * on; gl_FragColor = vec4(col, rim * .5 * on); ${OUT} }`;

export class Sun extends Element {
  private all: THREE.ShaderMaterial[];
  private shaft: THREE.ShaderMaterial;
  constructor(at: THREE.Vector3, power: number) {
    super(at, power, 0.5);
    const rays = shader(FLAT, RAYS_F, { t: f1(), open: f1(), on: f1(), size: f1(0.62) });
    const gild = shader(FLAT, GILD_F, { t: f1(), on: f1(), since: f1(), size: f1(0.18) });
    this.shaft = shader(SHAFT_V, SHAFT_F, { t: f1(), on: f1(), high: f1() });
    this.add(rays, PLANE, -0.0004, 1, true);
    this.add(gild, PLANE, 0.0006, 3, true);
    this.add(this.shaft, WALL, 0, 4);
    this.all = [rays, gild, this.shaft];
  }
  protected draw(t: number, since: number, left: number) {
    const kick = Math.exp(-since / 0.5);
    for (const m of this.all) {
      const u = m.uniforms;
      u.t!.value = t;
      u.on!.value = left * clamp1(t / 0.12);
      if (u.since) u.since.value = since;
      if (u.open) u.open.value = back(clamp1(t / 0.55)) * (0.92 + 0.35 * kick) * this.power * (0.4 + 0.6 * left);
    }
    this.shaft.uniforms.on!.value *= 0.42 + 0.75 * kick;
    this.shaft.uniforms.high!.value = (0.075 + 0.11 * kick) * this.power * (1 - (1 - clamp1(t / 0.3)) ** 3);
  }
}

// ---------- the Orakel ----------
const PILLAR_F = `varying vec2 q; uniform float t, on; ${NOISE}
  void main(){ float s = pow(ring(vec2(q.x * 26. + q.y * 5. - t * 1.6, q.y * 3. - t * 3.8), 26.), 2.6) + pow(ring(vec2(q.x * 60. + q.y * 9. - t * 3., q.y * 5. - t * 6.), 60.), 5.); float v = s * pow(1. - q.y, 1.4) * on; gl_FragColor = vec4(mix(vec3(.42, .12, 1.), vec3(.95, .82, 1.), clamp(s * .8, 0., 1.)) * v * .8, 0.); ${OUT} }`;
const DISC_F = `varying vec2 u; uniform sampler2D map; uniform float on; uniform vec3 a; void main(){ float v = texture2D(map, u).a * on * smoothstep(.15, .3, length(u - .5)); gl_FragColor = vec4(a * v, v * .3); ${OUT} }`;
const BOLT_F = `varying vec2 u; uniform float t, on, seed; ${NOISE}
  void main(){ float k = floor(t * 26.) + seed; float pin = sin(u.x * 3.14159); float y = .5 + ((vn(vec2(u.x * 7., k)) - .5) * .62 + (vn(vec2(u.x * 21., k + 3.)) - .5) * .3) * pin; float d = abs(u.y - y); float y2 = .5 + (vn(vec2(u.x * 9., k + 9.)) - .5) * .9 * pin; float d2 = abs(u.y - y2);
    float core = smoothstep(.034, .0, d), glow = pow(max(0., 1. - d * 3.4), 4.) * .5 + smoothstep(.018, 0., d2) * .45; float v = on * (.65 + .35 * hash(vec2(k, 1.))); gl_FragColor = vec4((vec3(1.) * core + vec3(.58, .25, 1.) * glow) * v, core * v * .3); ${OUT} }`;
const UV = `varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

export class Magic extends Element {
  private flames: Fire;
  private pillar: THREE.ShaderMaterial;
  private discs: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private bolts: THREE.ShaderMaterial[] = [];
  constructor(at: THREE.Vector3, power: number, circle: THREE.Texture, targets: THREE.Vector3[]) {
    super(at, power, 0.55);
    this.flames = new Fire(new THREE.Vector3(), 0.95, true);
    this.group.add(this.flames.group);
    this.pillar = shader(SHAFT_V, PILLAR_F, { t: f1(), on: f1(), high: f1() });
    this.add(this.pillar, WALL, 0, 5);
    // three circles, one above the other, each turning against the next
    for (let i = 0; i < 3; i++) {
      const m = shader(UV, DISC_F, { map: { value: circle }, on: f1(), a: c3(['#8b45ff', '#c79bff', '#ffd98a'][i]!) });
      this.discs.push(this.add(m, PLANE, 0.0008, 2 + i, true) as (typeof this.discs)[number]);
    }
    for (const [i, p] of targets.entries()) {
      const d = p.clone().sub(at);
      const m = shader(UV, BOLT_F, { t: f1(), on: f1(), seed: f1(i * 17.3) });
      const o = this.add(m, PLANE, 0.012, 7, true);
      o.rotation.order = 'YXZ';
      o.rotation.y = Math.atan2(-d.z, d.x);
      o.position.set(d.x / 2, 0.014, d.z / 2);
      o.scale.set(Math.hypot(d.x, d.z), 0.11, 1);
      this.bolts.push(m);
    }
  }
  override flare() {
    super.flare();
    this.flames.flare();
  }
  override leave() {
    super.leave();
    this.flames.leave();
  }
  protected draw(t: number, since: number, left: number) {
    this.flames.tick(t - this.flames.age);
    const kick = Math.exp(-since / 0.4);
    const open = back(clamp1(t / 0.5));
    this.pillar.uniforms.t!.value = t;
    this.pillar.uniforms.on!.value = left * (0.16 + 0.7 * kick);
    this.pillar.uniforms.high!.value = 0.1 + 0.3 * kick;
    this.discs.forEach((o, i) => {
      o.scale.setScalar([0.6, 0.42, 0.29][i]! * open * (1 + 0.15 * kick));
      o.position.y = 0.0008 + i * (0.026 + 0.03 * kick) * clamp1(t / 0.4);
      o.rotation.z = t * [0.35, -0.7, 1.2][i]!;
      o.material.uniforms.on!.value = left * clamp1(t / 0.15) * [0.75, 0.42, 0.34][i]! * (0.8 + 0.6 * kick);
    });
    this.bolts.forEach((m, i) => {
      m.uniforms.t!.value = t;
      m.uniforms.on!.value = left * (t < 0.55 + i * 0.05 ? 1 : 0) * clamp1(t / 0.03);
    });
  }
  override dispose() {
    super.dispose();
    this.flames.dispose();
  }
}
