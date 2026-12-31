// The sparks of a thrown die in the scene. It only watches how the die moves: fast = a trail, a knock on the table =
// a burst, come to rest after a throw = the mark of its skin under it. So every game with a DieCoat has them.
import * as THREE from 'three';
import { clockAt, handOf, markOf, sheetOf, SPARKS } from './sparkArt';

const COUNT = 150;
const MARK_S = 1.9;
/** speeds in edges of the die per second */
const FAST = 5;
const STILL = 0.35;

const VERT = `attribute vec4 look; attribute vec2 turn; uniform float view; varying vec4 vLook; varying vec2 vTurn;
void main(){ vLook = look; vTurn = vec2(cos(turn.x), sin(turn.x)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
gl_PointSize = look.x * view * projectionMatrix[1][1] / gl_Position.w; }`;
const FRAG = `uniform sampler2D sheet; uniform vec4 solid; varying vec4 vLook; varying vec2 vTurn;
void main(){ vec2 p = gl_PointCoord - .5; p = vec2(p.x * vTurn.x - p.y * vTurn.y, p.x * vTurn.y + p.y * vTurn.x);
if (max(abs(p.x), abs(p.y)) > .49) discard;
float n = floor(vLook.z + .5); vec2 cell = vec2(mod(n, 2.), 1. - floor(n / 2.));
vec4 c = texture2D(sheet, (cell + p * vec2(1., -1.) + .5) * .5);
float s = n < .5 ? solid.x : n < 1.5 ? solid.y : n < 2.5 ? solid.z : solid.w;
gl_FragColor = vec4(c.rgb * c.a * vLook.y, c.a * s * vLook.y);
#include <colorspace_fragment>
}`;

const pictures = new Map<HTMLCanvasElement, THREE.Texture>();
function textureOf(c: HTMLCanvasElement) {
  let t = pictures.get(c);
  if (!t) {
    pictures.set(c, (t = new THREE.CanvasTexture(c)));
    t.anisotropy = 4;
    t.colorSpace = THREE.SRGBColorSpace;
  }
  return t;
}
/** paints a skin's pictures and brings them to the graphics card, for a die that changes skins all the time */
export function warmSparks(gl: THREE.WebGLRenderer, skin: number) {
  if (SPARKS[skin]) for (const c of [sheetOf(skin), markOf(skin), ...(SPARKS[skin]!.hands ? [handOf(skin, 0), handOf(skin, 1)] : [])]) gl.initTexture(textureOf(c));
}
const LIGHT = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
const size2 = new THREE.Vector4();

export class DieSparks {
  readonly group = new THREE.Group();
  private skin = 0;
  /** the skin it wears now; what still flies off the last one fades in its own look */
  private worn = 0;
  private pos = new Float32Array(COUNT * 3);
  /** size, strength, picture, unused */
  private look = new Float32Array(COUNT * 4);
  private turn = new Float32Array(COUNT * 2);
  private vel = new Float32Array(COUNT * 3);
  /** age and life in seconds, full size, own spin */
  private own = new Float32Array(COUNT * 4);
  private next = 0;
  private living = 0;
  private points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private mark: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** hour and minute hand of a mark that is a clock; they lie on it and turn with it */
  private hands: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private hour = 0;
  private markAt = -1;
  private last = new THREE.Vector3(NaN);
  private now = new THREE.Vector3();
  private v = new THREE.Vector3();
  private before = new THREE.Vector3();
  private thrown = false;
  private hardest = 0;
  private quiet = 0;
  private knocked = 0;
  private owed = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private edge: number) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('look', new THREE.BufferAttribute(this.look, 4));
    geo.setAttribute('turn', new THREE.BufferAttribute(this.turn, 2));
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { sheet: { value: null }, solid: { value: new THREE.Vector4() }, view: { value: 400 } }, ...LIGHT });
    this.points = new THREE.Points(geo, mat);
    // the height of the picture it is drawn into
    this.points.onBeforeRender = (gl) => void (mat.uniforms.view!.value = gl.getCurrentViewport(size2).w / 2);
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ ...LIGHT, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.mark.rotation.x = -Math.PI / 2;
    for (const o of [this.mark, this.points]) {
      o.frustumCulled = false;
      o.raycast = () => {};
      o.renderOrder = 20;
      this.group.add(o);
    }
    for (let i = 1; i < 3; i++) {
      const h = new THREE.Mesh(this.mark.geometry, new THREE.MeshBasicMaterial({ ...LIGHT, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -4 - i, polygonOffsetUnits: -4 - i }));
      h.frustumCulled = h.visible = false;
      h.raycast = () => {};
      h.renderOrder = 20 + i;
      this.hands.push(h);
      this.mark.add(h);
    }
    this.points.renderOrder = 23;
    this.group.visible = false;
  }

  wear(skin: number) {
    this.worn = SPARKS[skin] ? skin : 0;
  }

  private dress() {
    const skin = (this.skin = this.worn);
    this.living = 0;
    this.own.fill(0);
    this.look.fill(0);
    this.markAt = -1;
    this.thrown = false;
    this.group.visible = false;
    if (!skin) return;
    this.points.material.uniforms.sheet!.value = textureOf(sheetOf(skin));
    (this.points.material.uniforms.solid!.value as THREE.Vector4).fromArray(SPARKS[skin]!.solid);
    this.mark.material.map = textureOf(markOf(skin));
    this.mark.material.needsUpdate = true;
    this.hands.forEach((h, i) => {
      h.visible = !!SPARKS[skin]!.hands;
      if (!h.visible) return;
      h.material.map = textureOf(handOf(skin, i as 0 | 1));
      h.material.needsUpdate = true;
    });
  }

  /** its shaders and pictures, before the first throw */
  ready(gl: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene) {
    if (!this.worn) return;
    if (!this.skin) this.dress();
    const was = this.group.visible;
    this.group.visible = this.mark.visible = true;
    gl.compile(this.group, camera, scene);
    this.group.visible = was;
    warmSparks(gl, this.worn);
  }

  private spawn(at: THREE.Vector3, vx: number, vy: number, vz: number, big = 1) {
    const s = SPARKS[this.skin]!;
    const i = this.next;
    this.next = (i + 1) % COUNT;
    const e = this.edge;
    this.pos.set([at.x + (Math.random() - 0.5) * e * 0.7, at.y + (Math.random() - 0.5) * e * 0.7, at.z + (Math.random() - 0.5) * e * 0.7], i * 3);
    this.vel.set([vx * e, vy * e, vz * e], i * 3);
    this.own.set([0.001, s.life * (0.6 + Math.random() * 0.7), s.size * e * big * (0.45 + Math.random() * 0.8), (Math.random() - 0.5) * 2 * s.spin * Math.PI * 2], i * 4);
    this.look[i * 4 + 2] = Math.floor(Math.random() * 4);
    this.turn[i * 2] = s.spin ? Math.random() * 6.28 : (Math.random() - 0.5) * 0.5;
    this.living = Math.max(this.living, s.life * 1.3);
  }

  private burst(strength: number) {
    const n = Math.round(SPARKS[this.skin]!.knock * (0.35 + 0.65 * strength));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = (2 + Math.random() * 4) * (0.5 + strength);
      this.spawn(this.now, Math.cos(a) * r, 1.5 + Math.random() * 4.5 * (0.4 + strength), Math.sin(a) * r);
    }
  }

  tick(dt: number, die: THREE.Object3D) {
    if (this.worn !== this.skin && !this.group.visible) this.dress();
    if (!(this.skin || this.worn) || dt <= 0) return;
    dt = Math.min(dt, 0.05);
    die.getWorldPosition(this.now);
    const far = this.now.distanceTo(this.last) / this.edge;
    // the first look at it, or put somewhere else
    if (!(far < 4)) {
      this.last.copy(this.now);
      this.before.set(0, 0, 0);
      return;
    }
    this.v.subVectors(this.now, this.last).divideScalar(this.edge * dt);
    this.last.copy(this.now);
    const speed = this.v.length();
    if (this.worn !== this.skin) {
      if (speed <= FAST) return this.move(dt);
      this.dress();
      if (!this.skin) return;
    }
    if (!this.calm && speed > FAST) {
      this.owed += far * SPARKS[this.skin]!.trail;
      for (; this.owed > 1; this.owed--) this.spawn(this.now, this.v.x * 0.12 + (Math.random() - 0.5) * 1.6, this.v.y * 0.1 + Math.random(), this.v.z * 0.12 + (Math.random() - 0.5) * 1.6, 0.8);
    }
    if (speed > FAST) this.thrown = true;
    this.knocked += dt;
    if (this.thrown && this.before.y < -2.5 && this.v.y > this.before.y + 2.5 && this.knocked > 0.09) {
      const strength = Math.min(1, -this.before.y / 13);
      this.hardest = Math.max(this.hardest, strength);
      this.knocked = 0;
      if (!this.calm) this.burst(strength);
    }
    this.before.copy(this.v);
    this.quiet = speed < STILL ? this.quiet + dt : 0;
    if (this.thrown && this.quiet > 0.08) {
      if (this.hardest > 0.2) {
        this.markAt = 0;
        this.hour = 1 + Math.floor(Math.random() * 12);
        this.mark.position.set(this.now.x, this.now.y - this.edge * 0.47, this.now.z);
        this.mark.rotation.z = Math.random() * 6.28;
        if (!this.calm) for (let i = 0; i < 8; i++) this.spawn(this.now, Math.cos(i * 0.785) * 2.4, 1.4 + Math.random() * 1.6, Math.sin(i * 0.785) * 2.4);
      }
      this.thrown = false;
      this.hardest = 0;
    }
    this.move(dt);
  }

  private move(dt: number) {
    this.living = Math.max(0, this.living - dt);
    this.group.visible = this.living > 0 || this.markAt >= 0;
    if (!this.group.visible) return;
    const s = SPARKS[this.skin]!;
    const drag = Math.exp(-dt * 2.4);
    for (let i = 0; i < COUNT; i++) {
      const o = i * 4;
      const life = this.own[o + 1]!;
      if (!life) continue;
      const u = (this.own[o]! += dt) / life;
      if (u >= 1) {
        this.own[o + 1] = this.look[o] = this.look[o + 1] = 0;
        continue;
      }
      const p = i * 3;
      this.vel[p]! *= drag;
      this.vel[p + 2]! *= drag;
      this.vel[p + 1] = this.vel[p + 1]! * drag - s.fall * this.edge * dt;
      for (let k = 0; k < 3; k++) this.pos[p + k]! += this.vel[p + k]! * dt;
      this.turn[i * 2]! += this.own[o + 3]! * dt;
      this.look[o] = this.own[o + 2]! * Math.min(1, u * 7) * (1 - 0.45 * u);
      // stars twinkle, embers flicker
      this.look[o + 1] = Math.min(1, (1 - u) * 2.4) * (s.solid[0] < 1 ? 0.75 + 0.25 * Math.sin(this.own[o]! * 26 + i) : 1);
    }
    for (const a of ['position', 'look', 'turn']) this.points.geometry.attributes[a]!.needsUpdate = true;
    if (this.markAt >= 0) {
      const u = (this.markAt += dt / MARK_S);
      if (u >= 1) this.markAt = -1;
      const out = 1 - (1 - Math.min(1, u * 3.2)) ** 3;
      this.mark.scale.setScalar(this.edge * (0.9 + 1.05 * out + 0.12 * u));
      this.mark.rotation.z += dt * 0.25;
      this.mark.material.opacity = Math.min(1, u * 8) * Math.min(1, (1 - u) * 2);
      const at = clockAt(u, this.hour);
      this.hands.forEach((h, i) => {
        h.rotation.z = -at[i]!;
        h.material.opacity = this.mark.material.opacity;
      });
    }
    this.mark.visible = this.markAt >= 0;
  }

  dispose() {
    this.group.removeFromParent();
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.mark.geometry.dispose();
    this.mark.material.dispose();
    for (const h of this.hands) h.material.dispose();
  }
}
