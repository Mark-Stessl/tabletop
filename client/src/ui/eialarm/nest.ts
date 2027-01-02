// The barn, built once and kept: in small steps while the menu is still open, so that neither the menu nor the opening
// window stops for it. Shaders are compiled beside the page, and every part has gone to the graphics card before it shows.
import * as T from 'three';
import { comet } from './comet';
import { modelSteps, type Model } from './model';
import { podium } from './podium';

export interface Nest {
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  renderer: T.WebGLRenderer;
  sky: ReturnType<typeof comet>;
  m: Model;
  /** the golden egg, once in a long while: another coat for the same egg, and a few sparks around it */
  coat: T.Material;
  sparks: T.Mesh[];
  sparkMat: T.MeshBasicMaterial;
  drop(): void;
}

function* build(): Generator<void, Nest> {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.05, 60);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.setClearColor('#100e22');
  const sun = new T.DirectionalLight('#ffd3ab', 1.83);
  sun.position.set(-4, 7, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, bottom: -6, top: 6, near: 0.1, far: 24 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.018;
  const rim = new T.DirectionalLight('#93baff', 3.5);
  rim.position.set(4, 5, -4);
  scene.add(sun, rim, new T.HemisphereLight('#a8bbfb', '#bd715b', 0.97));
  scene.fog = new T.FogExp2('#131335', 0.018);
  yield;
  const sky = comet(scene);
  const m = yield* modelSteps(scene);
  const coat = new T.MeshStandardMaterial({ color: '#ffc22e', metalness: 0.15, roughness: 0.2, emissive: '#e08a00', emissiveIntensity: 0.6 });
  const sparkGeo = new T.OctahedronGeometry(0.062), sparkMat = new T.MeshBasicMaterial({ color: '#ffe08a', transparent: true, depthWrite: false });
  const sparks = Array.from({ length: 12 }, () => {
    const o = new T.Mesh(sparkGeo, sparkMat);
    o.visible = false;
    m.smallEgg.parent!.add(o);
    return o;
  });
  yield;
  // never shown: it keeps the shaders of the winners' page ready
  const spare = podium(scene, m, ['', '']);
  spare.root.visible = false;
  return {
    scene, camera, renderer, sky, m, coat, sparks, sparkMat,
    drop() {
      spare.dispose();
      sky.dispose();
      m.dispose();
      coat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** draws everything once, a few parts at a time, on a tiny picture */
function* upload({ scene, camera, renderer, m }: Nest): Generator<void> {
  const seen = new Map<T.Object3D, [visible: boolean, culled: boolean]>(), parts: T.Object3D[] = [], maps = new Set<T.Texture>();
  scene.traverse((o) => {
    seen.set(o, [o.visible, o.frustumCulled]);
    const mat = (o as T.Mesh).material as T.Material | undefined;
    if (!mat) return;
    parts.push(o);
    for (const v of Object.values(mat)) if (v instanceof T.Texture) maps.add(v);
  });
  for (const t of maps) {
    renderer.initTexture(t);
    yield;
  }
  renderer.initTexture(m.rig.map);
  camera.position.set(0, 5.55, 11.2);
  camera.lookAt(0, 1.55, 0);
  for (let i = 0; i < parts.length; i += 8) {
    const now = new Set(parts.slice(i, i + 8));
    for (const o of seen.keys()) (o.visible = true), (o.frustumCulled = false);
    // layers hide a part without hiding what hangs on it
    for (const o of parts) o.layers.mask = now.has(o) ? 1 : 0;
    renderer.render(scene, camera);
    for (const o of parts) o.layers.mask = 1;
    for (const [o, [visible, culled]] of seen) (o.visible = visible), (o.frustumCulled = culled);
    yield;
  }
}

let nest: Promise<Nest> | undefined;
/** somebody is waiting for it: longer steps, no pauses */
let urgent = false;
const pause = () => new Promise<void>((go) => (urgent || !window.requestIdleCallback ? setTimeout(go) : requestIdleCallback(() => go(), { timeout: 120 })));
async function run<R>(steps: Generator<void, R>): Promise<R> {
  for (;;) {
    const end = performance.now() + (urgent ? 10 : 5);
    do {
      const s = steps.next();
      if (s.done) return s.value;
    } while (performance.now() < end);
    await pause();
  }
}

/** begins (or goes on) building the barn */
export function prepareNest(now = false) {
  urgent ||= now;
  return (nest ??= (async () => {
    const n = await run(build());
    n.renderer.setSize(16, 16, false);
    await n.renderer.compileAsync(n.scene, n.camera);
    // it waits for one shader of each material only; some have two
    const late = performance.now() + 2000;
    while (!urgent && performance.now() < late && n.renderer.info.programs?.some((p) => !(p as unknown as { isReady(): boolean }).isReady())) await pause();
    await run(upload(n));
    return n;
  })().catch((e) => {
    nest = undefined;
    throw e;
  }));
}
/** another game is played: its memory back to the graphics card */
export function dropNest() {
  const old = nest;
  nest = undefined;
  urgent = false;
  void old?.then((n) => n.drop(), () => undefined);
}
