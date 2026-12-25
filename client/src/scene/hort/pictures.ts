// Little pictures for the rulebook, rendered from the very pieces and dragon that stand on the
// table. Drawn once, on first use, and kept as images.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { drachenhort } from '@tabletop/shared';
import { createSkins, dragonMesh, loadDragon, pieceMesh } from './look';

export type Pics = Record<'pull' | 'loot' | 'classic' | 'guard' | 'fall', string>;

let made: Promise<Pics> | null = null;
export function dhPictures(): Promise<Pics> {
  made ??= draw().catch((e) => {
    made = null;
    throw e;
  });
  return made;
}

async function draw(): Promise<Pics> {
  const template = await loadDragon();
  const skins = createSkins();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const mirror = new THREE.PMREMGenerator(renderer);
  const room = mirror.fromScene(new RoomEnvironment(), 0.04);
  mirror.dispose();

  function shot(things: THREE.Object3D[], w: number, h: number, from: THREE.Vector3, fill = 1) {
    const scene = new THREE.Scene();
    scene.environment = room.texture;
    scene.environmentIntensity = 0.5;
    scene.add(new THREE.HemisphereLight('#e8e2ff', '#6a4a2c', 1.2));
    const sun = new THREE.DirectionalLight('#ffe0b4', 2.6);
    sun.position.set(5, 9, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);
    const rim = new THREE.DirectionalLight('#9aa4ff', 1.4);
    rim.position.set(-6, 4, -6);
    scene.add(rim, ...things);
    scene.updateMatrixWorld(true);
    const camera = new THREE.PerspectiveCamera(28, w / h, 0.1, 100);
    const box = new THREE.Box3();
    for (const t of things) box.expandByObject(t);
    const ball = box.getBoundingSphere(new THREE.Sphere());
    const at = ball.center;
    const dist = (ball.radius / Math.sin(THREE.MathUtils.degToRad(14))) * fill;
    camera.position.copy(from).normalize().multiplyScalar(dist).add(at);
    camera.lookAt(at);
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }

  const ruin = (mode: drachenhort.Mode, layers: number) => {
    const pieces = drachenhort.layout(mode, 5).filter((p) => p.layer >= 0 && p.layer < layers);
    return pieces.map((p, i) => {
      const m = pieceMesh(skins, p, i);
      m.position.set(p.pos.x, p.pos.y, p.pos.z);
      return { p, m };
    });
  };
  const view = new THREE.Vector3(0.85, 0.62, 1);

  // one stone half way out
  const pull = ruin('schatz', 4);
  const out = pull.find((x) => x.p.layer === 2 && x.p.kind === 'gold')!;
  out.m.position.z += 2;

  const loot = (['balken', 'stein', 'gold'] as const).map((kind, i) => {
    const source = drachenhort.layout('schatz', 5).find((p) => p.kind === kind)!;
    const m = pieceMesh(skins, source, i);
    m.position.set((i - 1) * 1.7, 0, 0);
    m.rotation.y = -0.18;
    return m;
  });

  const classic = ruin('klassisch', 4);
  const inHand = pieceMesh(skins, classic[0]!.p, 1);
  const top = Math.max(...classic.map((x) => x.p.pos.y + x.p.size.y / 2));
  inHand.position.set(0.25, top + 1.1, 0);
  inHand.rotation.set(0.05, 0.1, -0.14);

  const fall = ruin('schatz', 5);
  fall.forEach(({ p, m }, i) => {
    if (p.layer < 2) return;
    const k = p.layer - 1;
    const wob = (n: number) => Math.sin(i * 12.9 + n * 78.2);
    m.position.x += k * 0.55 + wob(1) * 0.5;
    m.position.y += wob(2) * 0.35 - k * 0.12;
    m.position.z += wob(3) * 0.6;
    m.rotation.set(wob(4) * 0.35 * k, wob(5) * 0.5, -0.22 * k + wob(6) * 0.3);
  });

  const dragon = dragonMesh(template);
  dragon.update(1, 1, 1);

  const pics: Pics = {
    pull: shot(pull.map((x) => x.m), 400, 320, view, 0.76),
    loot: shot(loot, 480, 260, new THREE.Vector3(0.45, 0.75, 1), 0.58),
    classic: shot([...classic.map((x) => x.m), inHand], 400, 320, view, 0.8),
    guard: shot([dragon.group], 440, 360, new THREE.Vector3(0.45, 0.3, 1), 0.72),
    fall: shot(fall.map((x) => x.m), 440, 340, view, 0.72),
  };
  room.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return pics;
}
