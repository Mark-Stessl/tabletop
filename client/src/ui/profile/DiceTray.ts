// The tray to try a die in: real physics, and the skin's sparks as in the games. It shares the renderer and the canvas
// of the profile's table (DiceStage), so opening it loads and compiles almost nothing.
import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import { play } from '../../audio/sound';
import { DieCoat, roomOf } from '../../scene/dice/coat';
import { loadPhysics } from '../../scene/dice/physics';
import { topLocalAxis } from '../../scene/dice/steer';
import { DICE } from './dice';

/** inside of the tray: half its width and depth, and its cut corners */
const W = 4.5, D = 2.75, CUT = 1.15, RIM = 0.42, HIGH = 0.62;
const G = 62, STEP = 1 / 120, HAND = 2.1;
const outline = (more: number): [number, number][] => {
  const w = W + more, d = D + more, c = CUT + more * 0.586;
  return [[-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c], [w - c, d], [-w + c, d], [-w, d - c], [-w, -d + c]];
};
const path = <T extends THREE.Path>(p: T, more: number) => (outline(more).forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z))), p.closePath(), p);
const band = (inner: number, outer: number) => {
  const s = path(new THREE.Shape(), outer);
  s.holes.push(path(new THREE.Path(), inner));
  return s;
};
function painted(size: number, draw: (g: CanvasRenderingContext2D) => void, repeat: number, color = false) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(repeat);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** short fibres lying in every direction */
const felt = () =>
  painted(512, (g) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.28, l = 3 + Math.random() * 6;
      g.strokeStyle = Math.random() < 0.5 ? '#ffffff26' : '#00000026';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
  }, 0.3);
const wood = () =>
  painted(512, (g) => {
    g.fillStyle = '#5a3218';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const y = Math.random() * 512, b = 2 + Math.random() * 7;
      g.strokeStyle = ['#3a1d0c40', '#7d4a2540', '#2a140830', '#90582e30'][i % 4]!;
      g.lineWidth = 0.6 + Math.random() * 2.4;
      g.beginPath();
      for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin((x / 512) * Math.PI * 2) * b);
      g.stroke();
    }
  }, 0.35, true);

export interface Tray {
  start(skin: number): void;
  stop(): void;
  skin(id: number): void;
  roll(): void;
}

export async function buildTray(gl: THREE.WebGLRenderer, cv: HTMLCanvasElement, fit: () => void, plain: () => THREE.Object3D): Promise<Tray> {
  const { R } = await loadPhysics();
  const scene = new THREE.Scene();
  scene.environment = roomOf(gl);
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(28, 1.6, 0.5, 60);
  const key = new THREE.DirectionalLight('#fff0d8', 2.7);
  key.position.set(-4, 10, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 6, bottom: -6, far: 30 });
  scene.add(key);

  const lay = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const nap = felt();
  lay(new THREE.ShapeGeometry(path(new THREE.Shape(), 0.1)), new THREE.MeshStandardMaterial({ color: '#1c443c', roughness: 0.96, bumpMap: nap, bumpScale: 2.4, envMapIntensity: 0.5 }), 0).castShadow = false;
  lay(
    new THREE.ExtrudeGeometry(band(0, RIM), { depth: HIGH + 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 }),
    new THREE.MeshPhysicalMaterial({ map: wood(), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.55 }),
    -0.3,
  );
  // a thin line of brass let into the wood
  lay(new THREE.ExtrudeGeometry(band(RIM * 0.42, RIM * 0.58), { depth: 0.012, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#e0b04a', metalness: 1, roughness: 0.28 }), HIGH + 0.045);

  // unseen, all round the tray: the glow under a die at the rim must not come out below it
  const cover = lay(new THREE.ShapeGeometry(band(RIM - 0.02, 12)), new THREE.MeshBasicMaterial({ colorWrite: false }), 0.1);
  cover.castShadow = cover.receiveShadow = false;
  cover.renderOrder = -1;

  /** floor, lid and the eight walls */
  const walls = (world: RAPIER_NS.World, grip: number, spring: number) => {
    const solid = (d: RAPIER_NS.ColliderDesc, friction: number, bounce: number) => world.createCollider(d.setFriction(friction).setRestitution(bounce));
    solid(R.ColliderDesc.cuboid(20, 1, 20).setTranslation(0, -1, 0), grip, spring);
    solid(R.ColliderDesc.cuboid(20, 1, 20).setTranslation(0, 8, 0), 0.2, 0.2);
    outline(0).forEach(([x, z], i, all) => {
      const [x2, z2] = all[(i + 1) % all.length]!;
      const a = Math.atan2(z2 - z, x2 - x), out = 0.5;
      solid(
        R.ColliderDesc.cuboid(Math.hypot(x2 - x, z2 - z) / 2 + 0.6, 5, out)
          .setTranslation((x + x2) / 2 + Math.sin(a) * out, 4, (z + z2) / 2 - Math.cos(a) * out)
          .setRotation({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(-a / 2) }),
        0.15, spring + 0.15,
      );
    });
  };
  const world = new R.World({ x: 0, y: -G, z: 0 });
  world.timestep = STEP;
  walls(world, 0.6, 0.3);
  const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, 0.5, 0).setLinearDamping(0.08).setAngularDamping(0.35).setCcdEnabled(true).setCanSleep(false));
  world.createCollider(R.ColliderDesc.roundCuboid(0.41, 0.41, 0.41, 0.09).setDensity(1.2).setFriction(0.5).setRestitution(0.36), body);

  const die = new THREE.Group(), own = plain();
  const coat = new DieCoat(gl, 1, 0.15, { scene, camera, walls: (w) => walls(w, 0.9, 0.22) }, true, 1);
  die.add(own, coat.group);
  own.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m) m.clippingPlanes = [coat.skirt];
  });
  scene.add(die);

  const p0 = new THREE.Vector3(0, 0.5, 0), p1 = p0.clone(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  const read = () => {
    const t = body.translation(), r = body.rotation();
    p1.set(t.x, t.y, t.z);
    q1.set(r.x, r.y, r.z, r.w);
  };
  const speed = new THREE.Vector3(), spin = new THREE.Vector3(), tmp = new THREE.Vector3(), tq = new THREE.Quaternion();
  let frame = 0, last = 0, rest = 0, still = 0, landed = true, knocked = 0, shaken = 0;

  /** lets it fly from where it is now, so that it never jumps */
  const fly = (v: THREE.Vector3, w: THREE.Vector3) => {
    body.setTranslation(die.position, true);
    body.setRotation(die.quaternion, true);
    body.setLinvel(v, true);
    body.setAngvel(w, true);
    read();
    p0.copy(p1);
    q0.copy(q1);
    rest = still = 0;
    landed = false;
  };
  const rnd = (n: number) => (Math.random() - 0.5) * 2 * n;
  const roll = () => {
    if (hold) return;
    // across the tray, away from the wall it lies at
    const a = Math.atan2(-die.position.z, -die.position.x) + rnd(die.position.length() > 1.6 ? 0.7 : Math.PI);
    const far = 8 + Math.random() * 4;
    fly(tmp.set(Math.cos(a) * far, 15 + Math.random() * 3, Math.sin(a) * far), spin.set(Math.sin(a) * 14 + rnd(6), rnd(7), -Math.cos(a) * 14 + rnd(6)));
  };

  // the hand
  let hold: { x: number; y: number; far: number; to: THREE.Vector3 } | null = null, on = false;
  const ray = new THREE.Raycaster(), at = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -HAND);
  const point = (e: PointerEvent, to: THREE.Vector3) => {
    const r = cv.getBoundingClientRect();
    ray.setFromCamera(at.set(((e.clientX - r.x) / r.width) * 2 - 1, 1 - ((e.clientY - r.y) / r.height) * 2), camera);
    if (ray.ray.intersectPlane(plane, tmp)) to.set(THREE.MathUtils.clamp(tmp.x, 0.8 - W, W - 0.8), HAND, THREE.MathUtils.clamp(tmp.z, 0.8 - D, D - 0.8));
  };
  cv.addEventListener('pointerdown', (e) => {
    if (!on || e.button) return;
    cv.setPointerCapture(e.pointerId);
    hold = { x: e.clientX, y: e.clientY, far: 0, to: new THREE.Vector3(0, HAND, 0) };
    point(e, hold.to);
    speed.set(0, 0, 0);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!on || !hold) return;
    hold.far += Math.hypot(e.clientX - hold.x, e.clientY - hold.y);
    hold.x = e.clientX;
    hold.y = e.clientY;
    point(e, hold.to);
  });
  const release = (e: PointerEvent) => {
    if (!on || !hold) return;
    const flung = hold.far > 12;
    hold = null;
    if (!flung) return e.type === 'pointerup' ? roll() : undefined;
    speed.clampLength(0, 24);
    fly(speed, spin.set(speed.z * 1.5 + rnd(6), rnd(6), -speed.x * 1.5 + rnd(6)));
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);

  const simulate = (dt: number) => {
    for (rest += dt; rest >= STEP; rest -= STEP) {
      p0.copy(p1);
      q0.copy(q1);
      const a = body.linvel();
      world.step();
      const b = body.linvel(), w = body.angvel();
      read();
      knocked += STEP;
      const hit = Math.hypot(b.x - a.x, b.y - a.y + G * STEP, b.z - a.z);
      if (!landed && hit > 2 && knocked > 0.045) {
        const strength = Math.min(1, hit / 20);
        play(strength > 0.22 ? 'diceHit' : 'diceRattle', { strength });
        knocked = 0;
      }
      if (landed) continue;
      still = Math.hypot(b.x, b.y, b.z) < 0.08 && Math.hypot(w.x, w.y, w.z) < 0.15 ? still + 1 : 0;
      if (still < 14) continue;
      still = 0;
      // leaning at the rim: a small push, or it would stand on its edge
      if (topLocalAxis(q1).up < 0.985) body.applyImpulse({ x: -Math.sign(p1.x) * 2, y: 4, z: -Math.sign(p1.z) * 2 }, true);
      else {
        landed = true;
        play('diceSettle', { strength: 0.25 });
      }
    }
    const u = rest / STEP;
    die.position.lerpVectors(p0, p1, u);
    die.quaternion.slerpQuaternions(q0, q1, u);
  };
  const carry = (dt: number, to: THREE.Vector3) => {
    tmp.copy(die.position);
    die.position.lerp(to, 1 - Math.exp(-dt * 20));
    tmp.subVectors(die.position, tmp);
    shaken += tmp.length();
    if (shaken > 2.6) {
      shaken = 0;
      play('diceHand', { strength: Math.min(1, speed.length() / 26) });
    }
    // it turns in the hand as the hand moves
    spin.set(tmp.z, 0.25 * tmp.x, -tmp.x);
    const turn = spin.length();
    if (turn > 1e-5) die.quaternion.premultiply(tq.setFromAxisAngle(spin.divideScalar(turn), turn * 1.5));
    speed.lerp(tmp.divideScalar(dt), 1 - Math.exp(-dt * 22));
  };
  const look = () => {
    camera.aspect = cv.clientWidth / Math.max(1, cv.clientHeight);
    // the whole tray, however wide the window is
    const back = Math.max(1, 1.62 / camera.aspect);
    camera.position.set(0, 11.9 * back, 8.9 * back);
    camera.lookAt(0, 0, 0.12);
    camera.updateProjectionMatrix();
  };
  const paint = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (hold) carry(dt, hold.to);
    else simulate(dt);
    coat.held = !!hold;
    coat.tick(dt);
    own.visible = coat.cover < 1;
    own.scale.setScalar(coat.under);
    look();
    gl.render(scene, camera);
  };
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    paint(now);
  };
  look();
  await gl.compileAsync(scene, camera);
  // the other dice, one after the other, while the first is being thrown
  void (async () => {
    for (let id = 1; id < DICE.length; id++) {
      await new Promise((r) => setTimeout(r, 60));
      await coat.prepare(id).catch(() => undefined);
    }
  })();
  return {
    start(skin) {
      cancelAnimationFrame(frame);
      on = true;
      hold = null;
      coat.set(skin, true);
      fit();
      last = performance.now();
      paint(last);
      frame = requestAnimationFrame(draw);
    },
    stop() {
      on = false;
      hold = null;
      cancelAnimationFrame(frame);
    },
    skin: (id) => coat.set(id),
    roll,
  };
}
