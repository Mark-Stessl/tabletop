// A skin over a game's own die: a rounded cube with all six faces in one picture (public/dice, painted by us).
// The next skin fades in over the last one, so the die never jumps when the turn passes on.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { diceFile } from '../../ui/profile/dice';

const FADE_S = 0.45;
const LOOK: Record<number, { glow: number; mat: THREE.MeshPhysicalMaterialParameters }> = {
  1: { glow: 0.9, mat: { clearcoat: 1, clearcoatRoughness: 0.03, bumpScale: 3 } },
  2: { glow: 0.55, mat: { clearcoat: 1, clearcoatRoughness: 0.08, bumpScale: 3 } },
  3: { glow: 0, mat: { iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 620], clearcoat: 1, clearcoatRoughness: 0.06, bumpScale: 4 } },
  4: { glow: 1.7, mat: { bumpScale: 6 } },
  5: { glow: 2.2, mat: { bumpScale: 5 } },
};

type Maps = { map: THREE.Texture; stoff: THREE.Texture; licht: THREE.Texture | null };
const loaded = new Map<number, Promise<Maps>>();
export function loadSkin(id: number): Promise<Maps> {
  let p = loaded.get(id);
  if (!p) {
    const get = async (layer: 'farbe' | 'licht' | 'stoff') => {
      const t = await new THREE.TextureLoader().loadAsync(diceFile(id, layer));
      t.anisotropy = 8;
      if (layer !== 'stoff') t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    p = Promise.all([get('farbe'), get('stoff'), LOOK[id]!.glow ? get('licht') : null]).then(([map, stoff, licht]) => ({ map, stoff, licht }));
    p.catch(() => loaded.delete(id));
    loaded.set(id, p);
  }
  return p;
}

/** a bright room to reflect, one per renderer */
const rooms = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/** the light of a room, once per picture */
export function roomOf(gl: THREE.WebGLRenderer) {
  let t = rooms.get(gl);
  if (!t) {
    const pm = new THREE.PMREMGenerator(gl);
    t = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    pm.dispose();
    rooms.set(gl, t);
  }
  return t;
}

/** the cube, its faces pointing at their sixth of the picture (3 x 2, in the order +x -x +y -y +z -z) */
export function skinGeometry(size: number, radius: number) {
  const geo = new RoundedBoxGeometry(size, size, size, 5, radius);
  const uv = geo.attributes.uv!;
  const each = uv.count / 6;
  for (let i = 0; i < uv.count; i++) {
    const f = Math.floor(i / each);
    uv.setXY(i, ((f % 3) + uv.getX(i)) / 3, ((f < 3 ? 1 : 0) + uv.getY(i)) / 2);
  }
  geo.clearGroups();
  return geo;
}

export class DieCoat {
  readonly group = new THREE.Group();
  /** how much of the game's own die is covered (1 = hide it) */
  cover = 0;
  private stack: { id: number; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>; op: number }[] = [];
  private want = 0;
  private geo: THREE.BufferGeometry;
  private dead = false;

  constructor(
    private gl: THREE.WebGLRenderer,
    size: number,
    radius: number,
    /** the scene it lies in: the material is made ready there before it shows */
    private place?: { scene: THREE.Scene; camera: THREE.Camera },
  ) {
    this.geo = skinGeometry(size * 1.006, radius);
  }

  /** `now`: there at once instead of fading in */
  set(id: number, now = false) {
    if (id === this.want || !(id === 0 || LOOK[id])) return;
    this.want = id;
    if (!id) return;
    void loadSkin(id)
      .then(async (maps) => {
        if (this.dead || this.want !== id || this.stack.at(-1)?.id === id) return;
        const { glow, mat } = LOOK[id]!;
        const m = new THREE.MeshPhysicalMaterial({
          map: maps.map, bumpMap: maps.stoff, roughnessMap: maps.stoff, metalnessMap: maps.stoff, roughness: 1, metalness: 1,
          ...(maps.licht && { emissive: '#ffffff', emissiveMap: maps.licht, emissiveIntensity: glow }),
          envMap: roomOf(this.gl), envMapIntensity: 0.62, transparent: true, opacity: 0, ...mat,
        });
        const mesh = new THREE.Mesh(this.geo, m);
        mesh.castShadow = mesh.receiveShadow = true;
        // without the wait the first frame with a new skin would stutter
        if (this.place) await this.gl.compileAsync(mesh, this.place.camera, this.place.scene).catch(() => undefined);
        if (this.dead || this.want !== id) return m.dispose();
        this.stack.push({ id, mesh, op: now ? 1 : 0 });
        this.group.add(mesh);
      })
      .catch(() => undefined); // offline: the game's own die stays
  }

  /** the wanted skin is still on its way */
  get waiting() {
    return this.want > 0 && this.stack.at(-1)?.id !== this.want;
  }

  tick(dt: number) {
    const step = Math.min(dt, 0.05) / FADE_S;
    const top = this.stack.at(-1);
    if (top && top.id === this.want) {
      top.op = Math.min(1, top.op + step);
      if (top.op === 1) while (this.stack.length > 1) this.drop(0);
    } else if (!this.want) for (let i = this.stack.length - 1; i >= 0; i--) if ((this.stack[i]!.op -= step) <= 0) this.drop(i);
    this.cover = 0;
    this.stack.forEach((s, i) => {
      s.mesh.renderOrder = i;
      s.mesh.material.opacity = s.op;
      this.cover = Math.max(this.cover, s.op);
      const glow = LOOK[s.id]!.glow;
      // embers breathe
      if (glow) s.mesh.material.emissiveIntensity = glow * (0.86 + 0.14 * Math.sin(performance.now() / 560));
    });
  }

  private drop(i: number) {
    const [s] = this.stack.splice(i, 1);
    this.group.remove(s!.mesh);
    s!.mesh.material.dispose();
  }
  dispose() {
    this.dead = true;
    while (this.stack.length) this.drop(0);
    this.geo.dispose();
  }
}
