// The die on its tray beside the castle: it can be picked up and thrown, or tossed by a button. The room rolls the
// number; the flight is worked out when it leaves the hand, and the pips are laid so that this number ends on top.
import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import { play } from '../../audio/sound';
import { DieCoat, skinGeometry } from '../dice/coat';
import { loadPhysics } from '../dice/physics';
import { chooseFaceOffset, topLocalAxis } from '../dice/steer';
import { DIE_FACE_NORMALS } from '@tabletop/shared';

/** inside of the tray: half its width and depth, and its cut corners */
const W = 1.95, D = 2.75, CUT = 0.75, RIM = 0.3, HIGH = 0.5;
const G = 62, STEP = 1 / 120, HAND = 2, MAX_STEPS = 460;
/** the flight waits so long before its end for a number that has not come yet */
const WAIT_S = 0.4;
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
const SPOTS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
/** the castle's own die: old bone with dark red pips, all six faces in one picture as on the skins */
function bone() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 512;
  const g = c.getContext('2d')!;
  [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach((n, f) => {
    const value = [1, 2, 3, 4, 5, 6].find((v) => DIE_FACE_NORMALS[v]!.every((x, i) => Math.round(x) === n[i]))!;
    const x = (f % 3) * 256, y = f < 3 ? 0 : 256;
    const shade = g.createRadialGradient(x + 128, y + 128, 40, x + 128, y + 128, 190);
    shade.addColorStop(0, '#f3e4c0');
    shade.addColorStop(1, '#cfae76');
    g.fillStyle = shade;
    g.fillRect(x, y, 256, 256);
    for (const s of SPOTS[value]!) {
      const px = x + 128 + ((s % 3) - 1) * 66, py = y + 128 + (Math.floor(s / 3) - 1) * 66;
      g.fillStyle = '#6d1420';
      g.beginPath();
      g.arc(px, py, 25, 0, 7);
      g.fill();
      g.strokeStyle = '#3a0a10';
      g.lineWidth = 4;
      g.stroke();
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

type Pose = { p: THREE.Vector3; q: THREE.Quaternion };
interface Flight {
  poses: Pose[];
  hits: { at: number; strength: number }[];
  t: number;
  next: number;
  done: () => void;
}
export type TrayDie = ReturnType<typeof trayDie>;

/** `at`: the middle of the tray on the table */
export function trayDie(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, at: THREE.Vector3, onThrow: () => void) {
  const root = new THREE.Group();
  root.position.copy(at);
  scene.add(root);
  const lay = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const cloth = lay(new THREE.ShapeGeometry(path(new THREE.Shape(), 0.1)), new THREE.MeshStandardMaterial({ color: '#6e1f26', roughness: 0.96 }), 0.03);
  lay(new THREE.ExtrudeGeometry(band(0, RIM), { depth: HIGH, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }), new THREE.MeshStandardMaterial({ color: '#66371e', roughness: 0.62 }), 0);
  lay(new THREE.ExtrudeGeometry(band(RIM * 0.38, RIM * 0.62), { depth: 0.02, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#e6b55e', roughness: 0.4, metalness: 0.35 }), HIGH + 0.035);
  // glows softly on the cloth while the die waits for me
  const halo = lay(new THREE.RingGeometry(0.86, 1.02, 48), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0, depthWrite: false }), 0.05);
  halo.castShadow = halo.receiveShadow = false;

  const die = new THREE.Group(), pip = new THREE.Group();
  const own = new THREE.Mesh(skinGeometry(1, 0.15), new THREE.MeshStandardMaterial({ map: bone(), roughness: 0.5 }));
  own.castShadow = own.receiveShadow = true;
  const coat = new DieCoat(gl, 1, 0.15, { scene, camera }, false, true);
  pip.add(own, coat.group);
  die.add(pip);
  root.add(die);
  die.position.set(0.3, 0.53, 0.5);
  die.rotation.y = 0.4;
  pip.quaternion.copy(chooseFaceOffset(6, die.quaternion, pip.quaternion));

  let phys: { world: RAPIER_NS.World; body: RAPIER_NS.RigidBody } | null = null;
  const loading = loadPhysics().then(({ R }) => {
    const world = new R.World({ x: 0, y: -G, z: 0 });
    world.timestep = STEP;
    const solid = (d: RAPIER_NS.ColliderDesc, friction: number, bounce: number) => world.createCollider(d.setFriction(friction).setRestitution(bounce));
    solid(R.ColliderDesc.cuboid(20, 1, 20).setTranslation(0, -0.97, 0), 0.6, 0.3);
    solid(R.ColliderDesc.cuboid(20, 1, 20).setTranslation(0, 8, 0), 0.2, 0.2);
    outline(0).forEach(([x, z], i, all) => {
      const [x2, z2] = all[(i + 1) % all.length]!;
      const a = Math.atan2(z2 - z, x2 - x), out = 0.5;
      solid(
        R.ColliderDesc.cuboid(Math.hypot(x2 - x, z2 - z) / 2 + 0.6, 5, out)
          .setTranslation((x + x2) / 2 + Math.sin(a) * out, 4, (z + z2) / 2 - Math.cos(a) * out)
          .setRotation({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(-a / 2) }),
        0.15, 0.45,
      );
    });
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setLinearDamping(0.08).setAngularDamping(0.35).setCcdEnabled(true).setCanSleep(false));
    world.createCollider(R.ColliderDesc.roundCuboid(0.41, 0.41, 0.41, 0.09).setDensity(1.2).setFriction(0.5).setRestitution(0.36), body);
    phys = { world, body };
  });
  loading.catch(() => undefined);

  let flight: Flight | null = null;
  let value: number | null = null;
  let hold: { to: THREE.Vector3; far: number; x: number; y: number } | null = null;
  let mine = false, dead = false, glow = 0, clock = 0, shaken = 0, lively = 0;
  const speed = new THREE.Vector3(), spin = new THREE.Vector3(), tmp = new THREE.Vector3(), tq = new THREE.Quaternion();
  const rnd = (n: number) => (Math.random() - 0.5) * 2 * n;

  /** the whole flight from where the die is now until it lies flat */
  function fly(v: THREE.Vector3, w: THREE.Vector3): Promise<void> {
    const { world, body } = phys!;
    body.setTranslation(die.position, true);
    body.setRotation(die.quaternion, true);
    body.setLinvel(v, true);
    body.setAngvel(w, true);
    const poses: Pose[] = [{ p: die.position.clone(), q: die.quaternion.clone() }], hits: Flight['hits'] = [];
    for (let i = 1, still = 0, knocked = 9; i < MAX_STEPS; i++) {
      const a = body.linvel();
      world.step();
      const b = body.linvel(), s = body.angvel(), t = body.translation(), r = body.rotation();
      poses.push({ p: new THREE.Vector3(t.x, t.y, t.z), q: new THREE.Quaternion(r.x, r.y, r.z, r.w) });
      const hit = Math.hypot(b.x - a.x, b.y - a.y + G * STEP, b.z - a.z);
      if (hit > 2 && ++knocked > 5) (knocked = 0), hits.push({ at: i * STEP, strength: Math.min(1, hit / 20) });
      still = Math.hypot(b.x, b.y, b.z) < 0.08 && Math.hypot(s.x, s.y, s.z) < 0.15 ? still + 1 : 0;
      if (still < 8) continue;
      if (topLocalAxis(poses[i]!.q).up > 0.985) break;
      still = 0;
      body.applyImpulse({ x: -Math.sign(t.x) * 2, y: 4, z: -Math.sign(t.z) * 2 }, true);
    }
    return new Promise((done) => {
      flight?.done();
      flight = { poses, hits, t: 0, next: 0, done };
      if (value !== null) settleOn(value);
    });
  }
  /** lays the pips so that `n` is on top at the end of the flight (or where the die lies) */
  function settleOn(n: number) {
    pip.quaternion.copy(chooseFaceOffset(n, flight ? flight.poses.at(-1)!.q : die.quaternion, pip.quaternion));
  }
  function toss() {
    const a = Math.atan2(-die.position.z, -die.position.x) + rnd(die.position.length() > 1.2 ? 0.6 : Math.PI), far = 6 + Math.random() * 3;
    play('diceHand', { strength: 0.6 });
    return fly(tmp.set(Math.cos(a) * far, 15 + Math.random() * 3, Math.sin(a) * far).clone(), spin.set(Math.sin(a) * 14 + rnd(6), rnd(7), -Math.cos(a) * 14 + rnd(6)).clone());
  }
  let landed: Promise<void> = Promise.resolve();
  const start = (go: () => Promise<void>) => {
    value = null;
    landed = go();
    onThrow();
  };
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const point = (ray: THREE.Ray, to: THREE.Vector3) => {
    plane.constant = -(at.y + HAND);
    if (ray.intersectPlane(plane, tmp)) to.set(THREE.MathUtils.clamp(tmp.x - at.x, 0.75 - W, W - 0.75), HAND, THREE.MathUtils.clamp(tmp.z - at.z, 0.75 - D, D - 0.75));
  };
  const free = () => mine && !flight && !!phys;

  return {
    /** whether a press at this ray takes the die */
    over: (ray: THREE.Raycaster) => free() && ray.intersectObjects([cloth, own], false).length > 0,
    may(on: boolean) {
      mine = on;
      if (!on) hold = null;
    },
    get held() {
      return !!hold;
    },
    take(ray: THREE.Ray, x: number, y: number) {
      hold = { to: new THREE.Vector3(0, HAND, 0), far: 0, x, y };
      point(ray, hold.to);
      speed.set(0, 0, 0);
    },
    move(ray: THREE.Ray, x: number, y: number) {
      if (!hold) return;
      hold.far += Math.hypot(x - hold.x, y - hold.y);
      hold.x = x;
      hold.y = y;
      point(ray, hold.to);
    },
    /** lets go: a pull throws it, a mere click tosses it */
    drop(sure: boolean) {
      if (!hold) return;
      const flung = hold.far > 12;
      hold = null;
      if (!free()) return;
      if (!sure || !flung) return start(toss);
      speed.clampLength(0, 22);
      start(() => fly(speed.clone(), spin.set(speed.z * 1.5 + rnd(6), rnd(6), -speed.x * 1.5 + rnd(6)).clone()));
    },
    /** the button: the same as a click on the die */
    roll() {
      if (!mine || flight) return;
      if (phys) start(toss);
      else onThrow();
    },
    /** the room's number: ends my flight with it, or throws the die for whoever rolled; done when it lies there */
    async land(n: number, reduced: boolean) {
      if (!flight && !reduced) {
        await Promise.race([loading, new Promise((r) => setTimeout(r, 1500))]).catch(() => undefined);
        if (dead) return;
        if (phys) landed = toss();
      }
      value = n;
      settleOn(n);
      await landed;
    },
    show(n: number) {
      if (!flight && n) settleOn(n);
    },
    wear: (skin: number) => coat.set(skin),
    /** true while something moves here, so the picture has to be drawn again */
    tick(dt: number) {
      clock += dt;
      if (hold) {
        tmp.copy(die.position);
        die.position.lerp(hold.to, 1 - Math.exp(-dt * 20));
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
        speed.lerp(tmp.divideScalar(Math.max(dt, 0.004)), 1 - Math.exp(-dt * 22));
      } else if (flight) {
        const f = flight, end = (f.poses.length - 1) * STEP;
        f.t = Math.min(f.t + dt, value === null ? Math.max(f.t, end - WAIT_S) : end);
        const k = f.t / STEP, i = Math.min(f.poses.length - 2, Math.floor(k)), u = Math.min(1, k - i);
        die.position.lerpVectors(f.poses[i]!.p, f.poses[i + 1]!.p, u);
        die.quaternion.slerpQuaternions(f.poses[i]!.q, f.poses[i + 1]!.q, u);
        while (f.hits[f.next] && f.hits[f.next]!.at <= f.t) {
          const { strength } = f.hits[f.next++]!;
          play(strength > 0.22 ? 'diceHit' : 'diceRattle', { strength });
        }
        lively = 1.6;
        if (f.t >= end && value !== null) {
          flight = null;
          play('diceSettle', { strength: 0.25 });
          f.done();
        }
      }
      const want = free() && !hold ? 0.62 + 0.3 * Math.sin(clock * 3.4) : 0;
      glow += (want - glow) * (1 - Math.exp(-dt * 7));
      halo.material.opacity = glow;
      halo.visible = glow > 0.01;
      halo.position.set(die.position.x, 0.05, die.position.z);
      const covered = coat.cover;
      coat.tick(dt);
      own.visible = coat.cover < 1;
      lively = Math.max(0, lively - dt);
      return !!hold || !!flight || halo.visible || lively > 0 || covered !== coat.cover;
    },
    /** a refused roll: the die falls as it likes */
    giveUp() {
      if (flight && value === null) value = 1 + Math.floor(Math.random() * 6), settleOn(value);
    },
    dispose() {
      dead = true;
      flight?.done();
      flight = null;
      coat.dispose();
      phys?.world.free();
      phys = null;
    },
  };
}
