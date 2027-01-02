// What breaks off a thrown die: real parts with real physics, flung from where the die hit, and what whirls off it in
// the air. It only watches how the die moves, so every game with a DieCoat has it. Lengths are edges of the die.
import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import { AIR, BLOW, bodyOf, pick, rnd, type Collide, type Kind, type Look } from './kit';
import { loadPhysics } from './physics';

const TAU = Math.PI * 2, STEP = 1 / 120, FALL = 62 * 0.62;
/** speeds in edges per second */
const FAST = 5, STILL = 0.25;
const MOTES = 160, PUFFS = 40, DUST = 3000, STREAKS = 60, PARTS = 46, PER_BATCH = 46;
/** how much of the amounts in kit.ts really comes off: a few pieces that can be told apart, not a heap */
const PIECES = 0.34, AIRY = 0.3, SMOKE = 0.4;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const UP = new THREE.Vector3(0, 1, 0);

/** where the die is thrown */
export interface Place {
  scene: THREE.Object3D;
  camera: THREE.Camera;
  /** a tray: a flat floor and walls that the parts bounce off; otherwise they fall on whatever stands in the scene */
  walls?: (world: RAPIER_NS.World, R: Collide) => void;
}

// ---- the ground under a throw: the scene seen from above
const CELLS = 224, REACH = 19, LAYER = 29;
const cell = (2 * REACH) / CELLS;
class Ground {
  private high = new Float32Array((CELLS + 1) * (CELLS + 1));
  private x = 0;
  private z = 0;
  private known = false;
  private rt = new THREE.WebGLRenderTarget(CELLS, CELLS, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  private bytes = new Uint8Array(CELLS * CELLS * 4);
  private busy = false;
  level = 0;

  at(x: number, z: number) {
    if (!this.known) return this.level;
    const i = Math.round((x - this.x + REACH) / cell), j = Math.round((z - this.z + REACH) / cell);
    return i < 0 || j < 0 || i > CELLS || j > CELLS ? this.level : this.high[i * (CELLS + 1) + j]!;
  }
  /** looks down on the scene; `done` once the heights are there */
  look(gl: THREE.WebGLRenderer, root: THREE.Object3D, from: THREE.Vector3, dice: THREE.Vector3[], done: () => void) {
    if (this.busy) return;
    let scene: THREE.Object3D = root;
    while (scene.parent) scene = scene.parent;
    if (!(scene as THREE.Scene).isScene) return;
    const s = scene as THREE.Scene, size = root.getWorldScale(new THREE.Vector3()).x, top = from.y + 3, deep = 16;
    this.busy = true;
    const eye = this.eye;
    eye.left = eye.bottom = -REACH * size;
    eye.right = eye.top = REACH * size;
    eye.far = deep * size;
    eye.updateProjectionMatrix();
    root.localToWorld(eye.position.set(from.x, top, from.z));
    eye.up.set(0, 0, -1);
    eye.lookAt(root.localToWorld(new THREE.Vector3(from.x, top - 1, from.z)));
    eye.layers.set(LAYER);
    // only what is solid: no glass, glow, sprites or unseen handles
    const solid: THREE.Object3D[] = [];
    const see = (o: THREE.Object3D) => {
      if (!o.visible || o === root || o.userData.debris) return;
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined, one = Array.isArray(m) ? m[0] : m;
      if ((o as THREE.Mesh).isMesh && one?.visible && one.colorWrite && (!one.transparent || (one.depthWrite && one.opacity > 0.5))) {
        o.layers.enable(LAYER);
        solid.push(o);
      }
      for (const c of o.children) see(c);
    };
    see(s);
    const was = { rt: gl.getRenderTarget(), shadow: gl.shadowMap.autoUpdate, back: s.background, over: s.overrideMaterial, fog: s.fog, alpha: gl.getClearAlpha(), color: gl.getClearColor(new THREE.Color()), need: gl.shadowMap.needsUpdate };
    gl.shadowMap.autoUpdate = gl.shadowMap.needsUpdate = false;
    s.background = s.fog = null;
    s.overrideMaterial = this.depth;
    gl.setRenderTarget(this.rt);
    gl.setClearColor('#ffffff', 1);
    gl.clear();
    gl.render(s, eye);
    gl.setRenderTarget(was.rt);
    gl.setClearColor(was.color, was.alpha);
    gl.shadowMap.autoUpdate = was.shadow;
    gl.shadowMap.needsUpdate = was.need;
    s.background = was.back;
    s.fog = was.fog;
    s.overrideMaterial = was.over;
    for (const o of solid) o.layers.disable(LAYER);
    const x = from.x, z = from.z;
    gl.readRenderTargetPixelsAsync(this.rt, 0, 0, CELLS, CELLS, this.bytes)
      .then(() => {
        const px = this.bytes, n = CELLS + 1;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            // the first row of the picture is the near side
            const k = ((CELLS - 1 - Math.min(CELLS - 1, j)) * CELLS + Math.min(CELLS - 1, i)) * 4;
            const d = px[k]! / 256 + px[k + 1]! / 65536 + px[k + 2]! / 16777216;
            this.high[i * n + j] = top - d * deep;
          }
        this.x = x;
        this.z = z;
        this.known = true;
        // the dice themselves are no ground
        for (const p of dice) {
          const a = Math.round((p.x - x + REACH) / cell), b = Math.round((p.z - z + REACH) / cell), r = Math.ceil(0.95 / cell);
          // what lies round it, but not the abyss next to a small tray
          const round: number[] = [];
          for (let t = 0; t < TAU; t += 0.3) round.push(this.at(p.x + Math.cos(t) * 1.15, p.z + Math.sin(t) * 1.15));
          const near = Math.max(...round.filter((y) => y < p.y)), low = Math.min(...round.filter((y) => y > near - 1.5));
          for (let i = Math.max(0, a - r); i <= Math.min(CELLS, a + r); i++) for (let j = Math.max(0, b - r); j <= Math.min(CELLS, b + r); j++) this.high[i * n + j] = Math.min(this.high[i * n + j]!, low);
        }
        done();
      })
      .catch(() => undefined)
      .finally(() => (this.busy = false));
  }
  /** as a body for the physics */
  solid(R: Collide) {
    return this.known
      ? R.ColliderDesc.heightfield(CELLS, CELLS, this.high, { x: 2 * REACH, y: 1, z: 2 * REACH }).setTranslation(this.x, 0, this.z)
      : R.ColliderDesc.cuboid(60, 1, 60).setTranslation(0, this.level - 1, 0);
  }
  dispose() {
    this.rt.dispose();
    this.depth.dispose();
  }
}

// ---- clouds and dust: points with their own size, colour and strength
const VERT = `attribute vec4 tint; attribute vec2 look; uniform float view; uniform float least; varying vec4 vTint; varying vec2 vTurn;
void main(){ vTint = tint; vTurn = vec2(cos(look.y), sin(look.y)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
float wide = look.x * length(modelMatrix[0].xyz) * view * projectionMatrix[1][1] / gl_Position.w;
// thinner than a pixel: weaker instead
gl_PointSize = max(least, wide); if (wide < least) vTint.a *= wide * wide / (least * least); if (look.x <= 0. || tint.a <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
const FRAG = `uniform sampler2D map; uniform float soft; uniform float fade; varying vec4 vTint; varying vec2 vTurn;
void main(){ vec2 p = gl_PointCoord - .5; p = vec2(p.x * vTurn.x - p.y * vTurn.y, p.x * vTurn.y + p.y * vTurn.x);
float a = vTint.a * fade * (soft > .5 ? texture2D(map, p + .5).a : 1.); if (a < .004) discard; gl_FragColor = vec4(vTint.rgb, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const view = new THREE.Vector4();
class Dots {
  readonly o: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly pos: THREE.BufferAttribute;
  readonly tint: THREE.BufferAttribute;
  readonly look: THREE.BufferAttribute;
  constructor(readonly n: number, map: THREE.Texture | null) {
    const g = new THREE.BufferGeometry(), make = (name: string, k: number) => {
      const a = new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.pos = make('position', 3);
    this.tint = make('tint', 4);
    this.look = make('look', 2);
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { map: { value: map }, soft: { value: map ? 1 : 0 }, fade: { value: 1 }, view: { value: 400 }, least: { value: map ? 0 : 1 } } });
    this.o = new THREE.Points(g, m);
    // the height of the picture it is drawn into
    this.o.onBeforeRender = (gl) => void (m.uniforms.view!.value = gl.getCurrentViewport(view).w / 2);
  }
  send() {
    this.pos.needsUpdate = this.tint.needsUpdate = this.look.needsUpdate = true;
  }
}
function picture(size: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!);
  return new THREE.CanvasTexture(c);
}
let cloud: THREE.Texture | undefined, ember: THREE.Texture | undefined;
const cloudPicture = () =>
  (cloud ??= picture(128, (g) => {
    for (let i = 0; i < 26; i++) {
      const a = rnd(0, TAU), d = rnd(0, 30), x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, rnd(14, 32));
      q.addColorStop(0, '#ffffff2e');
      q.addColorStop(1, '#fff0');
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 128);
    }
  }));
const emberPicture = () =>
  (ember ??= picture(64, (g) => {
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, c] of [[0, '#ffffffff'], [0.2, '#fffffff0'], [0.38, '#c0c0c070'], [0.7, '#a0a0a01c'], [1, '#a0a0a000']] as const) q.addColorStop(at, c);
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  }));

type Batch = { o: THREE.InstancedMesh; n: number };
type Part = { body: RAPIER_NS.RigidBody; kind: Kind; batch: Batch; s: number; age: number; gone: number; home: number; mends: boolean };
type Mote = { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Euler; w: THREE.Vector3; age: number; life: number; s: number; c: THREE.Color; d: THREE.Color; k: number };
type Puff = { p: THREE.Vector3; v: THREE.Vector3; c: THREE.Color; age: number; life: number; s: number; op: number; rise: number; turn: number };
type Streak = { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number };
type Pool = { o: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>; age: number; s: number };
/** what one skin needs in this scene */
interface Outfit {
  group: THREE.Group;
  kinds: Look['kinds'];
  batches: Map<Kind, Batch[]>;
  flakes: THREE.InstancedMesh;
}

const q0 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), pose = new THREE.Object3D(), tint = new THREE.Color(), colour = new THREE.Color();
const bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3(), basis = new THREE.Matrix4();
/** all dice in play, to tell them from the ground */
const live = new Set<Debris>();

export class Debris {
  readonly group = new THREE.Group();
  /** how much a blow has lit the die up */
  heat = 0;
  /** somebody carries it: however fast the hand is, nothing comes off */
  held = false;
  private skin = 0;
  private looks = new Map<number, Outfit>();
  private ground = new Ground();
  private world: RAPIER_NS.World | null = null;
  private R: Collide | null = null;
  private floor: RAPIER_NS.Collider | null = null;
  private ghost: RAPIER_NS.RigidBody | null = null;
  private parts: Part[] = [];
  private motes: Mote[] = [];
  private embers: Mote[] = [];
  private puffs: Puff[] = [];
  private streaks: Streak[] = [];
  private pools: Pool[] = [];
  private clouds = new Dots(PUFFS, cloudPicture());
  private dust = new Dots(DUST, null);
  private dusty = 0;
  private dustAt = 0;
  /** the dust of the last skin goes at once */
  private sweep = false;
  private sparks: THREE.InstancedMesh;
  private glows: THREE.InstancedMesh;
  private flakeGeo = new THREE.CircleGeometry(1, 5).scale(1, 0.68, 1);
  private poolGeo: THREE.BufferGeometry;
  private poolMat = new THREE.MeshPhysicalMaterial({ color: '#123f4a', roughness: 0.03, transparent: true, opacity: 0, depthWrite: false, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -2 });
  // the die: where it is, was, and how it moves
  private p = new THREE.Vector3(NaN);
  private q = new THREE.Quaternion();
  private p1 = new THREE.Vector3();
  private q1 = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private w = new THREE.Vector3();
  private before = new THREE.Vector3();
  private blow: THREE.Vector3 | null = null;
  private thrown = false;
  private flying = false;
  private quiet = 1;
  private rest = 9;
  private left = 0;
  private due = [0, 0, 0];
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** `share`: how much of it all, for several dice at once */
  constructor(private gl: THREE.WebGLRenderer, private place: Place, edge: number, private share: number) {
    live.add(this);
    this.group.scale.setScalar(edge);
    this.group.userData.debris = true;
    const light = { transparent: true, depthWrite: false, toneMapped: false } as const;
    this.sparks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.011, 1, 5).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ ...light, blending: THREE.AdditiveBlending }), STREAKS);
    this.glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ ...light, map: emberPicture(), side: THREE.DoubleSide }), MOTES);
    this.poolGeo = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 48 }, (_, i) => {
      const t = (i / 48) * TAU, r = 1 + 0.13 * Math.sin(t * 2 + 1) + 0.08 * Math.sin(t * 3 + 2);
      return new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r);
    }))).rotateX(-Math.PI / 2);
    for (const o of [this.sparks, this.glows]) o.setColorAt(0, colour), (o.count = 0);
    this.clouds.o.renderOrder = 22;
    for (const o of [this.dust.o, this.sparks, this.glows, this.clouds.o]) this.still(o, this.group);
  }
  /** never in the way of the mouse, and drawn wherever it is */
  private still(o: THREE.Object3D, to: THREE.Object3D) {
    o.frustumCulled = o.visible = false;
    o.raycast = () => {};
    to.add(o);
  }

  /** everything of a skin, so that the first throw does not stutter */
  async ready(id: number, look: Look) {
    if (this.calm || !BLOW[id] || this.looks.has(id)) return;
    const group = new THREE.Group(), batches = new Map<Kind, Batch[]>();
    for (const kind of Object.values(look.kinds))
      batches.set(kind, kind.geos.flatMap((g) => kind.mats.map((m) => {
        const o = new THREE.InstancedMesh(g, m, PER_BATCH);
        if (kind.hot) o.setColorAt(0, colour);
        o.castShadow = o.receiveShadow = true;
        o.count = 0;
        this.still(o, group);
        return { o, n: 0 };
      })));
    const flakes = new THREE.InstancedMesh(this.flakeGeo, look.flake, MOTES);
    flakes.setColorAt(0, colour);
    flakes.count = 0;
    this.still(flakes, group);
    this.group.add(group);
    this.looks.set(id, { group, kinds: look.kinds, batches, flakes });
    if (this.world) return;
    await loadPhysics().then(({ R }) => {
      if (this.world || !live.has(this)) return;
      this.R = R;
      const w = (this.world = new R.World({ x: 0, y: -FALL, z: 0 }));
      w.timestep = STEP;
      this.place.walls?.(w, R);
      this.ghost = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
      w.createCollider(R.ColliderDesc.roundCuboid(0.41, 0.41, 0.41, 0.09).setFriction(0.6), this.ghost);
      this.lay();
    }, () => undefined);
  }
  private lay() {
    if (!this.world || !this.R || this.place.walls) return;
    if (this.floor) this.world.removeCollider(this.floor, false);
    this.floor = this.world.createCollider(this.ground.solid(this.R).setFriction(0.9).setRestitution(0.22));
  }
  wear(id: number) {
    const next = BLOW[id] ? id : 0;
    this.sweep = this.dusty > 0 && next !== this.skin;
    this.skin = next;
  }
  /** something still moves here */
  get busy() {
    return !!(this.parts.length || this.motes.length || this.embers.length || this.puffs.length || this.streaks.length || this.pools.length || this.dusty || this.heat > 0.02);
  }

  tick(dt: number, die: THREE.Object3D) {
    if (this.calm || dt <= 0) return;
    dt = Math.min(dt, 0.05);
    this.group.updateWorldMatrix(true, false);
    this.group.worldToLocal(die.getWorldPosition(this.p1));
    die.getWorldQuaternion(this.q1);
    // the first look at it, or put somewhere else
    const far = this.p1.distanceTo(this.p), known = far < 5;
    if (known) {
      this.v.subVectors(this.p1, this.p).divideScalar(dt);
      q0.copy(this.q).invert().premultiply(this.q1);
      if (q0.w < 0) q0.set(-q0.x, -q0.y, -q0.z, -q0.w);
      const turn = 2 * Math.acos(Math.min(1, q0.w));
      this.w.set(q0.x, q0.y, q0.z);
      if (turn > 1e-4) this.w.normalize().multiplyScalar(Math.min(40, turn / dt));
      if (this.held) this.carried();
      else if (this.skin) this.watch(dt);
      this.before.copy(this.v);
    } else this.before.set(0, 0, 0);
    if (this.busy) this.move(dt, known ? this.p : this.p1);
    this.p.copy(this.p1);
    this.q.copy(this.q1);
  }

  private get low() {
    const e = basis.makeRotationFromQuaternion(this.q1).elements;
    return this.p1.y - 0.44 * (Math.abs(e[1]!) + Math.abs(e[5]!) + Math.abs(e[9]!)) - 0.06 - this.ground.at(this.p1.x, this.p1.z);
  }
  /** in the hand: what still lies there from the last throw goes, and the next one starts afresh */
  private carried() {
    if (this.flying || this.rest) for (const p of this.parts) if (p.gone > 0) p.gone = Math.min(p.gone, p.age + rnd(0, 0.25));
    this.flying = this.thrown = false;
    this.blow = null;
    this.rest = 0;
    this.quiet = 1;
    this.due.fill(0);
  }
  private watch(dt: number) {
    const speed = this.v.length(), spin = this.w.length();
    this.quiet += dt;
    this.rest = speed + spin < STILL ? this.rest + dt : 0;
    if (this.rest > 0.3) this.flying = false;
    if (speed > FAST && !this.flying) {
      this.flying = this.thrown = true;
      for (const p of this.parts) p.gone = Math.min(p.gone, p.age + rnd(0.1, 0.7));
      if (!this.place.walls) this.ground.look(this.gl, this.group, this.p1, [...live].filter((d) => d.p.x === d.p.x).map((d) => (d === this ? this.p1 : this.group.worldToLocal(d.group.localToWorld(d.p.clone())))), () => this.lay());
    }
    if (this.blow) {
      // one frame later: now all of it has arrived
      const n = v0.subVectors(this.v, this.blow), from = this.blow;
      n.y = Math.max(0, n.y);
      const hard = n.length();
      this.blow = null;
      if (hard > 2.2) {
        n.divideScalar(hard);
        // the corner that touched
        const at = v1.copy(n).negate().applyQuaternion(q0.copy(this.q1).invert());
        at.set(...(at.toArray().map((x) => Math.sign(x) * Math.min(0.46, Math.abs(x) * 1.4)) as [number, number, number])).applyQuaternion(this.q1).add(this.p1);
        this.hit(at.clone(), n.clone(), from, clamp((hard - 1.5) / 17));
        this.quiet = 0;
      }
    } else if (this.flying && this.quiet > 0.045) {
      const n = v0.subVectors(this.v, this.before), fell = this.before.y < -1.5 && n.y > 2.2, side = !!this.place.walls && Math.hypot(n.x, n.z) > 3;
      if (side || (fell && (this.low < 0.45 || this.before.y < -6))) this.blow = this.before.clone();
      if (this.blow && !this.place.walls && this.ground.level !== this.p1.y) this.ground.level = this.p1.y - 0.5;
    }
    const high = this.low > 0.16;
    const blow = BLOW[this.skin]!;
    // what a hit has loosened comes off in the air, flung away by the spin
    if (this.flying && this.quiet < 0.5 && high && spin > 6 && blow.loose && Math.random() < dt * 9 * this.share) {
      const at = new THREE.Vector3(rnd(-0.5, 0.5), rnd(-0.5, 0.5), Math.random() < 0.5 ? -0.5 : 0.5).applyQuaternion(this.q1), out = at.clone().normalize();
      const v = this.w.clone().cross(at).add(this.v).multiplyScalar(2.2);
      at.add(this.p1);
      this.shed(blow.loose, at, out, v, 0.15);
      if (this.skin === 6 && Math.random() < 0.4) this.puff(at, out, this.v, 0.2, '#fff6ea', 1, 0.5);
    }
    if (this.flying && this.quiet > 0.03 && high && speed > 2) this.shedAir(dt);
  }

  private hit(at: THREE.Vector3, n: THREE.Vector3, v: THREE.Vector3, hard: number) {
    const b = BLOW[this.skin]!, flat = n.y > 0.7;
    for (const [kind, k] of Object.entries(b.parts)) for (let i = Math.floor(k * PIECES * hard * this.share + Math.random()); i > 0; i--) this.shed(kind, at, n, v, hard);
    if (b.cloud) this.puff(at, n, v, hard, b.cloud[0], Math.ceil((b.cloud[1] + b.cloud[2] * hard) * SMOKE * this.share), b.cloud[3], b.cloud[4]);
    if (b.dust && flat) this.dustDown(at, v, hard * b.dust[1], b.dust[0]);
    if (b.sparks) this.spray(at, n, v, hard, ((b.sparks[0] + b.sparks[1] * hard) * SMOKE * this.share) | 0);
    if (b.heat) this.heat = Math.min(1.9, this.heat + hard * b.heat);
  }
  /** one part breaks off at `at`; `n` points away from what was hit, `v` is how fast the die was there */
  private shed(name: string, at: THREE.Vector3, n: THREE.Vector3, v: THREE.Vector3, hard: number) {
    const fit = this.looks.get(this.skin), w = this.world, R = this.R;
    if (!fit || !w || !R) return;
    const [kind, batches] = [...fit.batches].find(([k]) => k === fit.kinds[name])!;
    const batch = pick(batches), s = rnd(...kind.size) * (name === 'rad' || name === 'scherbe' ? 0.75 + 0.35 * hard : 1);
    if (this.parts.length > PARTS * this.share) this.drop(this.parts[0]!);
    if (batch.n >= PER_BATCH) return;
    batch.n++;
    // mostly flat along what was hit, in the direction the die was going, a few steeply up
    const go = new THREE.Vector3().randomDirection();
    go.addScaledVector(n, -go.dot(n)).normalize().multiplyScalar(rnd(1.3, 5.4) * (0.35 + hard) * kind.push);
    go.addScaledVector(v, rnd(0.12, 0.42)).addScaledVector(n, (0.8 + Math.random() ** 2 * 7.5) * (0.3 + hard) * kind.push);
    const p = at.clone().addScaledVector(n, 0.03 + s);
    p.x += rnd(-0.24, 0.24);
    p.z += rnd(-0.24, 0.24);
    p.y = Math.max(this.ground.at(p.x, p.z) + s + 0.01, p.y);
    const body = w.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q0.random()).setLinvel(go.x, go.y, go.z).setAngvel({ x: rnd(-22, 22), y: rnd(-22, 22), z: rnd(-22, 22) })
        .setLinearDamping(kind.light ? 2.5 : 0.25).setAngularDamping(0.7).setCcdEnabled(true),
    );
    w.createCollider(bodyOf(R, kind, s), body);
    this.parts.push({ body, kind, batch, s, age: 0, gone: rnd(2.2, 3.4), home: rnd(0.35, 1.15), mends: name === 'scherbe' });
  }
  private drop(p: Part) {
    p.batch.n--;
    this.world!.removeRigidBody(p.body);
    this.parts.splice(this.parts.indexOf(p), 1);
  }
  private spray(at: THREE.Vector3, n: THREE.Vector3, v: THREE.Vector3, hard: number, count: number) {
    for (; count > 0 && this.streaks.length < STREAKS; count--) {
      const w = new THREE.Vector3().randomDirection();
      w.addScaledVector(n, -w.dot(n)).multiplyScalar(rnd(1, 7) * (0.35 + hard)).addScaledVector(n, rnd(1, 9) * (0.35 + hard)).addScaledVector(v, rnd(0.1, 0.35));
      this.streaks.push({ p: at.clone(), v: w, age: 0, life: rnd(0.25, 0.8) });
    }
  }
  /** soft, pushed out along the ground, slowed by the air */
  private puff(at: THREE.Vector3, n: THREE.Vector3, v: THREE.Vector3, hard: number, color: string, count: number, op: number, rise = 0) {
    for (; count > 0 && this.puffs.length < PUFFS; count--) {
      const w = new THREE.Vector3().randomDirection();
      w.addScaledVector(n, -w.dot(n)).normalize().multiplyScalar(rnd(0.6, 4.2) * (0.3 + hard)).addScaledVector(v, 0.14).addScaledVector(n, rnd(0.2, 1.7) * (0.3 + hard));
      this.puffs.push({ p: at.clone().addScaledVector(n, 0.06), v: w, c: new THREE.Color(color), age: 0, life: rnd(0.55, 1.35), s: rnd(0.28, 0.62) * (0.5 + hard), op: op * rnd(0.6, 1), rise, turn: rnd(0, TAU) });
    }
  }
  /** thick where it hit, thrown out further in the direction of the blow */
  private dustDown(at: THREE.Vector3, v: THREE.Vector3, hard: number, color: string) {
    const d = this.dust;
    colour.set(color);
    if (!this.dusty || this.sweep) (d.tint.array as Float32Array).fill(0);
    for (let i = (160 + 1400 * hard) * this.share; i > 0; i--) {
      const a = rnd(0, TAU), r = Math.abs(rnd(-1, 1) * rnd(-1, 1)) * (0.3 + hard * 0.75), f = Math.random() * 0.05, x = at.x + Math.cos(a) * r + v.x * f, z = at.z + Math.sin(a) * r + v.z * f, k = (this.dustAt = (this.dustAt + 1) % DUST);
      d.pos.setXYZ(k, x, this.ground.at(x, z) + 0.012, z);
      d.tint.setXYZW(k, colour.r, colour.g, colour.b, rnd(0.2, 0.8));
      d.look.setXY(k, (Math.random() < 0.04 ? 2.4 : rnd(0.7, 1.5)) / 200, 0);
    }
    d.send();
    this.sweep = false;
    this.dusty = 1;
  }

  /** what sits loose comes off the turning corners */
  private shedAir(dt: number) {
    const a = AIR[this.skin]!, way = (this.v.length() + this.w.length() * 0.3) * dt * this.share * AIRY, corner = new THREE.Vector3(), slip = new THREE.Vector3();
    const loose = () => {
      const k = (Math.random() * 3) | 0;
      corner.set(rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5));
      for (let i = 0; i < 3; i++) if (i !== k) corner.setComponent(i, Math.sign(corner.getComponent(i)) * 0.47);
      corner.applyQuaternion(this.q1);
      slip.copy(this.w).cross(corner).multiplyScalar(0.5).addScaledVector(this.v, rnd(0.25, 0.6));
      // somewhere on the way since the last frame
      corner.add(this.p1).addScaledVector(this.v, -dt * Math.random());
    };
    const count = (i: number, per: number) => {
      const all = (this.due[i]! += per * way), k = Math.floor(all);
      this.due[i] = all - k;
      return k;
    };
    const add = (to: Mote[], s: number, c: string, d: string, life: number, k: number) => {
      if (to.length >= MOTES) return;
      loose();
      to.push({ p: corner.clone(), v: slip.clone().addScaledVector(v0.randomDirection(), 0.7), q: new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)), w: new THREE.Vector3(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)), age: 0, life, s, c: new THREE.Color(c), d: new THREE.Color(d), k });
    };
    for (let i = count(0, a.flakes * 1.35); i > 0; i--) {
      const c = pick(a.col);
      add(this.motes, rnd(...a.size) * 1.9, c, c, rnd(1.3, 2.6), a.fall);
    }
    if (a.glows) for (let i = count(1, a.glows * 1.3); i > 0; i--) add(this.embers, rnd(0.009, 0.026), a.from!, a.to!, rnd(0.45, 1.3), -a.rise!);
    if (a.haze)
      for (let i = count(2, a.haze[1] * 1.4); i > 0 && this.puffs.length < PUFFS; i--) {
        loose();
        this.puffs.push({ p: corner.clone().lerp(this.p1, 0.4), v: slip.clone().multiplyScalar(0.35), c: new THREE.Color(a.haze[0]), age: 0, life: rnd(0.5, 1.1), s: rnd(0.26, 0.55), op: Math.min(0.85, a.haze[2] * 1.6) * rnd(0.6, 1), rise: a.haze[3], turn: rnd(0, TAU) });
      }
  }

  private move(dt: number, from: THREE.Vector3) {
    this.heat *= Math.exp(-dt * 1.5);
    this.physics(dt, from);
    this.drift(dt, this.motes, this.looks.get(this.skin)?.flakes, false);
    this.drift(dt, this.embers, this.glows, true);

    this.puffs = this.puffs.filter((p) => (p.age += dt) < p.life);
    const c = this.clouds;
    this.puffs.forEach((p, i) => {
      const u = p.age / p.life;
      p.v.multiplyScalar(Math.exp(-dt * 4.2));
      p.v.y += dt * (p.rise || -0.5);
      p.p.addScaledVector(p.v, dt);
      p.p.y = Math.max(this.ground.at(p.p.x, p.p.z) + p.s * 0.55, p.p.y);
      c.pos.setXYZ(i, p.p.x, p.p.y, p.p.z);
      c.look.setXY(i, p.s * (0.45 + 1.5 * Math.sqrt(u)), p.turn);
      c.tint.setXYZW(i, p.c.r, p.c.g, p.c.b, p.op * Math.min(1, u * 14) * (1 - u) ** 1.5);
    });
    c.o.visible = this.puffs.length > 0;
    c.o.geometry.setDrawRange(0, this.puffs.length);
    c.send();

    // dust slowly goes once the die has been lying for a while
    if (this.dusty) this.dusty = this.sweep || this.rest > 3 ? Math.max(0, this.dusty - dt * (this.sweep ? 3 : 0.9)) : Math.min(1, this.dusty + dt * 6);
    this.dust.o.visible = this.dusty > 0;
    this.dust.o.material.uniforms.fade!.value = this.dusty;

    this.streaks = this.streaks.filter((p) => (p.age += dt) < p.life);
    this.streaks.forEach((p, i) => {
      const u = p.age / p.life, low = this.ground.at(p.p.x, p.p.z) + 0.02;
      p.v.y -= 20 * dt;
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < low) (p.p.y = low), (p.v.y = Math.abs(p.v.y) * 0.4);
      pose.position.copy(p.p);
      pose.quaternion.setFromUnitVectors(UP, v0.copy(p.v).normalize());
      pose.scale.set(1 - 0.5 * u, Math.min(0.3, p.v.length() * 0.026), 1 - 0.5 * u);
      pose.updateMatrix();
      this.sparks.setMatrixAt(i, pose.matrix);
      this.sparks.setColorAt(i, tint.setHSL(0.11 - 0.09 * u, 1, 0.68 - 0.3 * u).multiplyScalar(1 - u * u));
    });
    this.draw(this.sparks, this.streaks.length);

    this.pools = this.pools.filter((p) => {
      if ((p.age += dt) > 4.5) return p.o.removeFromParent(), p.o.material.dispose(), false;
      p.o.scale.setScalar(p.s * (1 - Math.exp(-p.age * 2.4)) + 0.001);
      p.o.material.opacity = 0.5 * Math.min(1, p.age * 3) * clamp((4.5 - p.age) / 1.8);
      return true;
    });
  }
  private draw(o: THREE.InstancedMesh, n: number) {
    o.count = n;
    o.visible = n > 0;
    if (!n) return;
    o.instanceMatrix.needsUpdate = true;
    if (o.instanceColor) o.instanceColor.needsUpdate = true;
  }

  /** the parts live in a world of their own, where the die pushes them but they never push the die */
  private physics(dt: number, from: THREE.Vector3) {
    const w = this.world, g = this.ghost;
    if (w && g && this.parts.length) {
      const n = Math.min(8, Math.floor((this.left += dt) / STEP));
      this.left = Math.min(STEP, this.left - n * STEP);
      for (let i = 1; i <= n; i++) {
        g.setNextKinematicTranslation(v0.lerpVectors(from, this.p1, i / n));
        g.setNextKinematicRotation(q0.slerpQuaternions(this.q, this.q1, i / n));
        for (const p of this.parts) if (p.mends && this.thrown && this.rest > p.home) this.mend(p);
        w.step();
      }
    }
    for (const fit of this.looks.values()) for (const all of fit.batches.values()) for (const b of all) b.o.count = 0;
    for (const p of [...this.parts]) {
      p.age += dt;
      const end = p.gone < 0 ? 1 : clamp((p.age - p.gone) / 0.35), c = p.body.translation();
      if (end >= 1 || c.y < -30) {
        this.drop(p);
        continue;
      }
      let s = p.s * (1 - end);
      if (p.kind.melt && p.age > p.gone - 1.6) {
        if (p.home && p.s > 0.05 && this.pools.length < 16) this.pool(c.x, c.z, p.s * 1.9);
        p.home = 0;
        s = p.s * clamp((p.gone + 0.35 - p.age) / 1.95) ** 0.7;
      }
      const o = p.batch.o, i = o.count++;
      pose.position.copy(c as THREE.Vector3);
      pose.quaternion.copy(p.body.rotation() as THREE.Quaternion);
      pose.scale.setScalar(Math.max(0.0001, s));
      pose.updateMatrix();
      o.setMatrixAt(i, pose.matrix);
      if (p.kind.hot) {
        const k = Math.exp(-p.age * (0.55 + 0.04 / p.s));
        o.setColorAt(i, tint.setRGB(k, k * (0.35 + 0.65 * k), k * (0.2 + 0.8 * k), THREE.LinearSRGBColorSpace));
      }
    }
    for (const fit of this.looks.values()) for (const all of fit.batches.values()) for (const b of all) this.draw(b.o, b.o.count);
  }
  /** the shards of the porcelain find their way back into the die */
  private mend(p: Part) {
    const c = p.body.translation(), u = p.body.linvel(), k = this.rest - p.home;
    if (p.body.gravityScale()) {
      p.body.setGravityScale(0, true);
      p.body.collider(0).setSensor(true);
      p.body.setAngvel({ x: rnd(-5, 5), y: rnd(-5, 5), z: rnd(-5, 5) }, true);
    }
    const way = v1.copy(this.p1).sub(c as THREE.Vector3), d = way.length(), f = 0.045;
    way.multiplyScalar((7 + k * 26) / d);
    p.body.setLinvel({ x: u.x + (way.x - u.x) * f, y: u.y + (way.y + 7.2 * Math.max(0, 0.25 - k) - u.y) * f, z: u.z + (way.z - u.z) * f }, true);
    if (d < 0.5 && p.gone > 0) (p.gone = -1), (this.heat = Math.min(2.6, this.heat + 0.32));
  }
  /** melted ice: a flat drop that spreads and dries */
  private pool(x: number, z: number, s: number) {
    const o = new THREE.Mesh(this.poolGeo, this.poolMat.clone());
    o.position.set(x, this.ground.at(x, z) + 0.01 + Math.random() * 0.003, z);
    o.rotation.y = rnd(0, TAU);
    o.scale.setScalar(0.001);
    o.raycast = () => {};
    this.group.add(o);
    this.pools.push({ o, age: 0, s });
  }
  private drift(dt: number, all: Mote[], o: THREE.InstancedMesh | undefined, hot: boolean) {
    for (let i = all.length - 1; i >= 0; i--) if ((all[i]!.age += dt) >= all[i]!.life) all.splice(i, 1);
    if (!o) return void (all.length = 0);
    const eye = this.group.worldToLocal(this.place.camera.getWorldPosition(v1));
    all.forEach((m, i) => {
      const u = m.age / m.life, heavy = m.k > 5, floor = this.ground.at(m.p.x, m.p.z) + 0.01, low = m.p.y < floor + 0.002;
      m.v.multiplyScalar(Math.exp(-dt * (hot ? (heavy ? 0.8 : 3.2) : 1.2 + 9 / (m.k + 1))));
      m.v.y -= m.k * dt * (heavy ? 2.2 : 1);
      // small whirls in the air, stronger for what is light
      const e = (heavy ? 1.2 : 5) * dt;
      m.v.x += e * Math.sin(m.p.z * 3.1 + m.p.y * 4.3 + m.w.x);
      m.v.z += e * Math.cos(m.p.x * 3.4 - m.p.y * 3.7 + m.w.y);
      m.p.addScaledVector(m.v, dt);
      if (m.p.y < floor) (m.p.y = floor), m.v.set(m.v.x * 0.8, hot ? Math.abs(m.v.y) * 0.3 : 0, m.v.z * 0.8);
      if (hot) {
        const fast = m.v.length(), k = m.s * 2.3 * (1 - u) ** 0.6 * (0.85 + 0.15 * Math.sin(m.age * 40 + m.w.x));
        by.copy(m.v).divideScalar(fast || 1);
        bz.copy(eye).sub(m.p).normalize();
        bx.crossVectors(by, bz).normalize();
        bz.crossVectors(bx, by);
        pose.quaternion.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
        pose.scale.set(k, k * (1 + Math.min(4, fast * 0.42)), 1);
      } else {
        if (low) (m.q.x += (Math.PI / 2 - (m.q.x % Math.PI)) * 0.2), (m.q.y *= 0.8);
        else (m.q.x += m.w.x * dt), (m.q.y += m.w.y * dt), (m.q.z += m.w.z * dt);
        pose.rotation.copy(m.q);
        pose.scale.setScalar(m.s * Math.min(1, (1 - u) * 4));
      }
      pose.position.copy(m.p);
      pose.updateMatrix();
      o.setMatrixAt(i, pose.matrix);
      tint.copy(m.c).lerp(m.d, u);
      o.setColorAt(i, hot ? tint.multiplyScalar(1.7 - 0.7 * u) : tint);
    });
    this.draw(o, all.length);
  }

  dispose() {
    live.delete(this);
    this.group.removeFromParent();
    for (const { batches, flakes } of this.looks.values()) {
      for (const all of batches.values()) for (const b of all) b.o.dispose();
      flakes.dispose();
    }
    for (const o of [this.sparks, this.glows]) o.dispose(), o.geometry.dispose(), (o.material as THREE.Material).dispose();
    for (const d of [this.clouds, this.dust]) d.o.geometry.dispose(), d.o.material.dispose();
    for (const p of this.pools) p.o.material.dispose();
    this.flakeGeo.dispose();
    this.poolGeo.dispose();
    this.poolMat.dispose();
    this.ground.dispose();
    this.world?.free();
    this.world = null;
  }
}
