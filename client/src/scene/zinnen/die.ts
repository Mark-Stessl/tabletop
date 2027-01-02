// The die on the table: it can be picked up and thrown anywhere, or tossed by a button. The room rolls the number; the
// flight is worked out when it leaves the hand, and the pips are laid so that this number ends on top. The whole table
// is its ground: it bounces off the castle, trees and knights, and stays where it falls, beside the ways of the knights.
import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import { play } from '../../audio/sound';
import { DieCoat, skinGeometry } from '../dice/coat';
import { loadPhysics } from '../dice/physics';
import { chooseFaceOffset, topLocalAxis } from '../dice/steer';
import { DIE_FACE_NORMALS, zinnenwacht } from '@tabletop/shared';

/** the table around the board: half its width and depth, up to an invisible rim */
const W = 16.7, D = 8.8, CELL = 0.2;
/** the die lies on the table here before the first throw, right of the board */
const HOME = new THREE.Vector3(13.9, 0.53, 2.2);
const G = 62, STEP = 1 / 120, HAND = 3.3, MAX_STEPS = 460;
/** the flight waits so long before its end for a number that has not come yet */
const WAIT_S = 0.4;
/** how often a throw is worked out anew when the die would end up leaning on something or in the way */
const TRIES = 18;
/** the die may stay here: not on a stone or path of the knights, nor on their courts, nor hidden behind the castle */
function clear(x: number, z: number) {
  if (Math.abs(x) > 11.8) return z > -6.5;
  if (z < -4.5 || z > 4.6) return false;
  const { nodes, edges } = zinnenwacht;
  return edges.every(([i, k]) => {
    const a = nodes[i]!, b = nodes[k]!, dx = b.x - a.x, dz = b.z - a.z;
    const u = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - a.x - u * dx, z - a.z - u * dz) > 1.05;
  });
}
/** how high everything standing on the table is, on a grid of CELL, seen from above */
function ground(scene: THREE.Object3D, floor: number) {
  const nx = Math.round((2 * W) / CELL), nz = Math.round((2 * D) / CELL), high = new Float32Array((nx + 1) * (nz + 1));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry.attributes.position) return;
    const at = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : at.count;
    for (let i = 0; i + 2 < n; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(at, idx ? idx.getX(i + k) : i + k).applyMatrix4(m.matrixWorld));
      const top = Math.max(a.y, b.y, c.y);
      // neither the floor of the room nor what hangs from its ceiling
      if (top < floor + 0.02 || Math.min(a.y, b.y, c.y) > 4.5) continue;
      const x0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) + W) / CELL)), x1 = Math.min(nx, Math.floor((Math.max(a.x, b.x, c.x) + W) / CELL));
      const z0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) + D) / CELL)), z1 = Math.min(nz, Math.floor((Math.max(a.z, b.z, c.z) + D) / CELL));
      const area = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (Math.abs(area) < 1e-9) continue;
      for (let ix = x0; ix <= x1; ix++)
        for (let iz = z0; iz <= z1; iz++) {
          const x = ix * CELL - W, z = iz * CELL - D;
          const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / area, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / area;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const y = u * a.y + v * b.y + (1 - u - v) * c.y - floor, k = ix * (nz + 1) + iz;
          if (y > high[k]! && y < 6) high[k] = y;
        }
    }
  });
  return { nx, nz, high };
}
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
export type TrayDie = ReturnType<typeof tableDie>;

/** `floor`: the height of the table top; `land`: all that stands there for good; `pieces`: what stands on the board just now */
export function tableDie(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, floor: number, land: THREE.Object3D, pieces: () => THREE.Object3D[], onThrow: () => void) {
  const at = new THREE.Vector3(0, floor, 0);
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
  // glows softly under it while the die waits for me
  const halo = lay(new THREE.RingGeometry(0.86, 1.02, 48), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0, depthWrite: false }), 0.05);
  halo.castShadow = halo.receiveShadow = false;

  const die = new THREE.Group(), pip = new THREE.Group();
  const own = new THREE.Mesh(skinGeometry(1, 0.15), new THREE.MeshStandardMaterial({ map: bone(), roughness: 0.5 }));
  own.castShadow = own.receiveShadow = true;
  const coat = new DieCoat(gl, 1, 0.15, { scene, camera }, false, 1);
  pip.add(own, coat.group);
  die.add(pip);
  // easier to take hold of than the die itself
  const grip = new THREE.Mesh(new THREE.SphereGeometry(0.95), new THREE.MeshBasicMaterial());
  grip.visible = false;
  die.add(grip);
  root.add(die);
  die.position.copy(HOME);
  die.rotation.y = 0.4;
  pip.quaternion.copy(chooseFaceOffset(6, die.quaternion, pip.quaternion));

  let phys: { world: RAPIER_NS.World; body: RAPIER_NS.RigidBody; stand: RAPIER_NS.Collider[] } | null = null;
  const loading = loadPhysics().then(({ R }) => {
    const world = new R.World({ x: 0, y: -G, z: 0 });
    world.timestep = STEP;
    const solid = (d: RAPIER_NS.ColliderDesc, friction: number, bounce: number) => world.createCollider(d.setFriction(friction).setRestitution(bounce));
    solid(R.ColliderDesc.cuboid(20, 1, 12).setTranslation(0, -0.97, 0), 0.6, 0.3);
    solid(R.ColliderDesc.cuboid(20, 1, 12).setTranslation(0, 14, 0), 0.2, 0.2);
    for (const k of [-1, 1]) {
      solid(R.ColliderDesc.cuboid(1, 8, 12).setTranslation(k * (W + 1), 7, 0), 0.15, 0.45);
      solid(R.ColliderDesc.cuboid(20, 8, 1).setTranslation(0, 7, k * (D + 1)), 0.15, 0.45);
    }
    const { nx, nz, high } = ground(land, floor);
    solid(R.ColliderDesc.heightfield(nz, nx, high, { x: 2 * W, y: 1, z: 2 * D }).setTranslation(0, 0.02, 0), 0.6, 0.3);
    // knights and barriers, put in place before every throw
    const stand = pieces().map(() => solid(R.ColliderDesc.cylinder(0.6, 0.36).setTranslation(0, -9, 0), 0.3, 0.35));
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setLinearDamping(0.08).setAngularDamping(0.35).setCcdEnabled(true).setCanSleep(false));
    world.createCollider(R.ColliderDesc.roundCuboid(0.41, 0.41, 0.41, 0.09).setDensity(1.2).setFriction(0.5).setRestitution(0.36), body);
    phys = { world, body, stand };
  });
  loading.catch(() => undefined);

  let flight: Flight | null = null;
  let value: number | null = null;
  let hold: { to: THREE.Vector3; far: number; x: number; y: number } | null = null;
  let mine = false, dead = false, glow = 0, clock = 0, shaken = 0, lively = 0;
  const speed = new THREE.Vector3(), spin = new THREE.Vector3(), tmp = new THREE.Vector3(), tq = new THREE.Quaternion();
  const rnd = (n: number) => (Math.random() - 0.5) * 2 * n;

  /** the whole flight from where the die is now until it lies flat; `null` when it ends up leaning on something */
  function tryOut(v: THREE.Vector3, w: THREE.Vector3): Pick<Flight, 'poses' | 'hits'> | null {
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
      // flat, and not up on a roof
      if (still >= 8) return topLocalAxis(poses[i]!.q).up > 0.985 && t.y < 1.75 ? { poses, hits } : null;
    }
    return null;
  }
  /** `vary`: how freely another try may differ in direction */
  function fly(v: THREE.Vector3, w: THREE.Vector3, vary: number): Promise<void> {
    pieces().forEach((o, i) => phys!.stand[i]?.setTranslation(o.visible ? { x: o.position.x, y: o.position.y - floor + 0.6, z: o.position.z } : { x: 0, y: -9, z: 0 }));
    let way: ReturnType<typeof tryOut> = null, spare: ReturnType<typeof tryOut> = null;
    for (let i = 0; i < TRIES && !way; i++) {
      const k = Math.min(1, i / 4) * vary, turn = rnd(k), c = Math.cos(turn), s = Math.sin(turn), more = 1 + rnd(0.6 * k);
      const to = new THREE.Vector3((v.x * c - v.z * s) * more, v.y, (v.x * s + v.z * c) * more);
      // still in the way: out over the nearer side of the board
      if (i > 7) (to.x = (Math.sign(die.position.x || 1) * 13.6 - die.position.x) * 1.1 + rnd(3)), (to.y = Math.max(v.y, 13)), (to.z = (rnd(4) + 1 - die.position.z) * 1.1);
      way = tryOut(to, w.clone().addScalar(rnd(i ? 3 : 0)));
      const end = way?.poses.at(-1)!.p;
      if (end && !clear(end.x, end.z)) (spare ??= way), (way = null);
    }
    // nowhere to lie: beside the board
    way ??= spare ?? { poses: Array.from({ length: 80 }, (_, i) => home(die.position.clone(), die.quaternion.clone(), i / 79)), hits: [{ at: 79 * STEP, strength: 0.4 }] };
    return new Promise((done) => {
      flight?.done();
      flight = { ...way!, t: 0, next: 0, done };
      if (value !== null) settleOn(value);
    });
  }
  /** the way to its first place beside the board, in an arc over whatever stands between; it keeps the side that is up */
  function home(p: THREE.Vector3, q: THREE.Quaternion, u: number): Pose {
    const e = u * u * (3 - 2 * u), up = topLocalAxis(q).axis.applyQuaternion(q);
    const flat = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(0, 1, 0)).multiply(q);
    return { p: p.clone().lerp(HOME, e).setY(p.y + (HOME.y - p.y) * e + 2.1 * Math.sin(Math.PI * e)), q: q.clone().slerp(flat, e) };
  }
  /** lays the pips so that `n` is on top at the end of the flight (or where the die lies) */
  function settleOn(n: number) {
    pip.quaternion.copy(chooseFaceOffset(n, flight ? flight.poses.at(-1)!.q : die.quaternion, pip.quaternion));
  }
  function toss() {
    // from the edge of the table over the board, a little different every time
    const a = Math.atan2(rnd(4) - die.position.z, rnd(5) - die.position.x), far = 9 + Math.random() * 7;
    play('diceHand', { strength: 0.6 });
    return fly(new THREE.Vector3(Math.cos(a) * far, 17 + Math.random() * 4, Math.sin(a) * far), new THREE.Vector3(Math.sin(a) * 14 + rnd(6), rnd(7), -Math.cos(a) * 14 + rnd(6)), 1.1);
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
    if (ray.intersectPlane(plane, tmp)) to.set(THREE.MathUtils.clamp(tmp.x, 0.75 - W, W - 0.75), HAND, THREE.MathUtils.clamp(tmp.z, -4.6, D - 0.75));
  };
  const free = () => mine && !flight && !!phys;

  return {
    /** whether a press at this ray takes the die */
    over: (ray: THREE.Raycaster) => free() && ray.intersectObject(grip, false).length > 0,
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
      speed.clampLength(0, 26);
      start(() => fly(speed.clone(), spin.set(speed.z * 1.5 + rnd(6), rnd(6), -speed.x * 1.5 + rnd(6)).clone(), 0.5));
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
      halo.position.set(die.position.x, die.position.y - 0.48, die.position.z);
      const covered = coat.cover;
      coat.held = !!hold;
      coat.tick(dt);
      own.visible = coat.cover < 1;
      own.scale.setScalar(coat.under);
      lively = Math.max(0, lively - dt);
      return !!hold || !!flight || halo.visible || lively > 0 || coat.busy || covered !== coat.cover;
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
