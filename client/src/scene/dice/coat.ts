// A skin over a game's own die (kit.ts builds it, debris.ts lets it crumble). The next skin fades in over the last one,
// so the die never jumps when the turn passes on.
import * as THREE from 'three';
import { compiled } from '../bites';
import { Debris, type Place } from './debris';
import { isSkin, lookOf, type Body } from './kit';
import { DieSparks } from './sparks';

export { roomOf, skinGeometry } from './kit';

const FADE_S = 0.45;
/** in the menus the next skin is drawn over the last one like a sleeve, from the table up: seconds, and how far above and below the middle */
const WIPE_S = 0.5, REACH = 0.95;
const ease = (x: number) => x * x * (3 - 2 * x);
/** each skin shows between two heights; where it grows there is a thin line of light */
function sleeved(m: THREE.Material, planes: THREE.Plane[]) {
  const was = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey();
  m.clippingPlanes = planes;
  m.onBeforeCompile = (s, gl) => {
    was(s, gl);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#if NUM_CLIPPING_PLANES > 0
      float rim = 1. - smoothstep(0., .07, clippingPlanes[0].w - dot(vClipPosition, clippingPlanes[0].xyz));
      outgoingLight += vec3(1., .8, .42) * rim * rim * 2.6;
      #endif
      #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => key + 'sleeve';
}

export class DieCoat {
  readonly group = new THREE.Group();
  /** how much of the game's own die is covered (1 = hide it) */
  cover = 0;
  /** size of the game's own die while a skin fades over it: the skins are rounder, its corners must not stick out */
  get under() {
    return this.keep ? 1 : 1 - 0.1 * this.cover;
  }
  private stack: { id: number; body: Body; op: number }[] = [];
  /** the heights a skin shows between: its own edge and that of the next one over it */
  private edges = new Map<Body, [THREE.Plane, THREE.Plane]>();
  /** in the menus: what the game's own die shows above */
  readonly skirt = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e3);
  private mid = new THREE.Vector3();
  private made = new Map<number, Promise<Body>>();
  private done = new Map<number, Body>();
  private want = 0;
  private dead = false;
  /** what flies off when it is thrown; not for a die that only lies on show. The star glass has stars, all others break. */
  private sparks: DieSparks | null = null;
  private debris: Debris | null = null;

  constructor(
    private gl: THREE.WebGLRenderer,
    private size: number,
    private radius: number,
    /** the scene it lies in: the material is made ready there before it shows */
    private place?: Place,
    /** skins once made are kept, for a die that changes between them all the time */
    private keep = false,
    /** the games throw it: less than 1 when several dice share the table, more where the throws are soft */
    sparks = 0,
  ) {
    if (keep) gl.localClippingEnabled = true;
    if (!sparks || !place) return;
    place.scene.add((this.sparks = new DieSparks(size)).group);
    place.scene.add((this.debris = new Debris(gl, place, size, sparks)).group);
  }

  /** loads a skin and gets it ready to be drawn; with `keep` only once */
  prepare(id: number): Promise<Body> {
    const old = this.made.get(id);
    if (old) return old;
    const p = this.make(id);
    if (this.keep) {
      this.made.set(id, p);
      p.then((body) => this.done.set(id, body), () => this.made.delete(id));
    }
    return p;
  }
  private async make(id: number): Promise<Body> {
    const look = await lookOf(this.gl, id), body = look.build(this.size, this.radius);
    if (this.keep) {
      const e: [THREE.Plane, THREE.Plane] = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e3), new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e3)];
      this.edges.set(body, e);
      for (const m of body.mats) sleeved(m, e);
    }
    if (this.dead) return body;
    await this.debris?.ready(id, look);
    // without the wait the first frame with a new skin would stutter
    if (this.place) {
      const scene = this.place.scene as THREE.Scene;
      this.sparks?.ready(this.gl, this.place.camera, scene);
      if (this.debris) await compiled(this.gl, this.debris.group, this.place.camera, scene);
      await compiled(this.gl, body.object, this.place.camera, scene);
    }
    // one picture per frame goes to the graphics card
    if (this.keep) for (const t of look.maps) if (!this.dead) {
      this.gl.initTexture(t);
      await new Promise((r) => setTimeout(r, 20));
    }
    return body;
  }

  /** `now`: there at once instead of fading in */
  set(id: number, now = false) {
    if (id === this.want || !(id === 0 || isSkin(id))) return;
    this.want = id;
    this.sparks?.wear(id === 1 ? id : 0);
    this.debris?.wear(id);
    if (!id) return;
    const show = (body: Body) => {
      if (this.dead || this.want !== id) return void (this.keep || this.free(body));
      const at = this.stack.findIndex((s) => s.body === body);
      // still there from last time: it goes on from there, on top
      if (at >= 0) return void this.stack.push(...this.stack.splice(at, 1));
      if (this.stack.at(-1)?.id === id) return this.free(body);
      this.stack.push({ id, body, op: now ? 1 : 0 });
      this.group.add(body.object);
    };
    const ready = this.done.get(id);
    if (ready) show(ready);
    else void this.prepare(id).then(show).catch(() => undefined); // offline: the game's own die stays
  }

  /** the wanted skin is still on its way */
  get waiting() {
    return this.want > 0 && this.stack.at(-1)?.id !== this.want;
  }
  /** something that came off it still moves: the picture has to be drawn again */
  get busy() {
    return !!this.debris?.busy || this.want === 10;
  }
  /** it is in a hand, not in the air */
  set held(on: boolean) {
    if (this.debris) this.debris.held = on;
    if (this.sparks) this.sparks.held = on;
  }

  tick(dt: number) {
    this.sparks?.tick(dt, this.group);
    this.debris?.tick(dt, this.group);
    const step = Math.min(dt, 0.05) / (this.keep ? WIPE_S : FADE_S);
    const top = this.stack.at(-1);
    if (top && top.id === this.want) {
      top.op = Math.min(1, top.op + step);
      if (top.op === 1) while (this.stack.length > 1) this.drop(0);
    } else if (!this.want) for (let i = this.stack.length - 1; i >= 0; i--) if ((this.stack[i]!.op -= step) <= 0) this.drop(i);
    this.cover = 0;
    if (this.keep) this.slide();
    const heat = this.debris?.heat ?? 0, now = performance.now() / 1000;
    this.stack.forEach(({ id, body, op }, i) => {
      for (const o of body.object.children.length ? body.object.children : [body.object]) o.renderOrder = i;
      for (const m of body.mats) m.opacity = this.keep ? 1 : op;
      this.cover = Math.max(this.cover, op);
      // embers and stars breathe, a blow lights it up
      const breath = id === 1 ? 0.86 + 0.14 * Math.sin(now / 0.56) : id === 5 ? 0.88 + 0.12 * Math.sin(now * 2.3) + 0.05 * Math.sin(now * 7.1) : 1;
      body.skin.emissiveIntensity = id === 9 ? heat * 1.5 : body.glow * (1 + heat * 0.9) * breath;
      body.run?.(dt);
    });
  }

  /** puts all edges where they are now */
  private slide() {
    const y = this.group.getWorldPosition(this.mid).y, high = (op: number) => (op >= 1 ? 1e3 : y - REACH * this.size + 2 * REACH * this.size * ease(Math.max(0, op)));
    this.stack.forEach(({ body, op }, i) => {
      const [own, next] = this.edges.get(body)!, over = this.stack[i + 1];
      own.constant = high(op);
      next.constant = over ? -high(over.op) : 1e3;
    });
    this.skirt.constant = this.stack[0] ? -high(this.stack[0].op) : 1e3;
  }
  private free(body: Body) {
    for (const m of body.mats) m.dispose();
    for (const o of body.object.children) (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose();
  }
  private drop(i: number) {
    const [s] = this.stack.splice(i, 1);
    this.group.remove(s!.body.object);
    if (!this.keep) this.free(s!.body);
  }
  dispose() {
    this.dead = true;
    this.sparks?.dispose();
    this.debris?.dispose();
    while (this.stack.length) this.drop(0);
    this.done.forEach((body) => this.free(body));
  }
}
