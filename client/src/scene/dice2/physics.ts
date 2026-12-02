// Offscreen Rapier simulation of one throw of several dice (Stadtgold: two). The world (table,
// board, walls, lid, the dice) is created once, lazily, and reused: a throw resets every die to its
// release state, steps at 1/120 s until all of them rest flat (or THROW_MAX_SECONDS), and records
// the poses at THROW_FPS. The dice collide with the table, the board, the walls, the tokens and with
// each other. Runs synchronously, a few ms.

import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import { POSE_SIZE, THROW_FPS, THROW_MAX_SECONDS } from '@tabletop/shared';
import {
  AREA,
  BOARD_HALF,
  BOARD_TOP,
  DICE_COUNT,
  DIE_EDGE_RADIUS,
  DIE_HALF,
  DIE_SIZE,
  GRAVITY,
  MIN_GAP,
  TOKEN_OBSTACLE_H,
  TOKEN_OBSTACLE_R,
  surfaceAt,
} from './constants';
import { CITY_COLLIDERS } from '../stadtgold/cityColliders';
import { LANDMARK_INFO } from '../stadtgold/landmarkInfo';
import { landmarkLot } from '../stadtgold/geometry';
import { topLocalAxis } from '../dice/steer';

type Rapier = typeof RAPIER_NS;

export const SIM_HZ = 120;
const STEPS_PER_FRAME = SIM_HZ / THROW_FPS;
export const MAX_FRAMES = THROW_FPS * THROW_MAX_SECONDS;
/** a die counts as resting below these speeds; all of them for REST_STEPS steps = the throw is over */
const REST_LIN = 0.05;
const REST_ANG = 0.1;
const REST_STEPS = 22;
/** below this a die leans on something (board edge, wall, token, the other die) and gets a nudge */
const FLAT_UP = 0.985;
const MAX_NUDGES = 5;

export interface ReleaseState {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  v: THREE.Vector3;
  w: THREE.Vector3;
}

export interface SimResult {
  /** per die: POSE_SIZE floats per frame, rounded to 4 decimals; all tracks have the same length */
  frames: number[][];
  restQuats: THREE.Quaternion[];
}

interface PhysicsWorld {
  R: Rapier;
  world: RAPIER_NS.World;
  dice: RAPIER_NS.RigidBody[];
}

let ready: PhysicsWorld | null = null;
let loading: Promise<PhysicsWorld> | null = null;

/** Starts loading Rapier (once); resolves when throws can be simulated. */
export function loadPhysics(): Promise<PhysicsWorld> {
  if (ready) return Promise.resolve(ready);
  if (!loading) {
    loading = import('@dimforge/rapier3d-compat').then(async (mod) => {
      const R = mod.default;
      await R.init(); // no-op when the Mensch die already initialised it
      ready = createWorld(R, DICE_COUNT);
      return ready;
    });
    loading.catch((err) => {
      console.error('[dice2] physics failed to load', err);
      loading = null;
    });
  }
  return loading;
}

export const physicsReady = () => !!ready;

function createWorld(R: Rapier, count: number): PhysicsWorld {
  const world = new R.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = 1 / SIM_HZ;

  const fixed = (desc: RAPIER_NS.ColliderDesc, x: number, y: number, z: number, friction: number, restitution: number) =>
    world.createCollider(desc.setTranslation(x, y, z).setFriction(friction).setRestitution(restitution));

  // table (top at y = 0, felt-ish wood) and board (top at BOARD_TOP)
  fixed(R.ColliderDesc.cuboid(60, 1, 60), 0, -1, 0, 0.55, 0.3);
  fixed(R.ColliderDesc.cuboid(BOARD_HALF, BOARD_TOP / 2, BOARD_HALF), 0, BOARD_TOP / 2, 0, 0.5, 0.34);
  // the city in the middle of the board: its buildings, trees and boats are solid
  for (const [x, z, hw, hd, h, yaw] of CITY_COLLIDERS) {
    const c = world.createCollider(
      R.ColliderDesc.cuboid(hw, h / 2, hd).setTranslation(x, BOARD_TOP + h / 2, z).setFriction(0.5).setRestitution(0.3),
    );
    if (yaw) c.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
  }
  // the street landmarks around the city (a box a little inside each lot)
  for (const [i, { w, d, h }] of Object.entries(LANDMARK_INFO)) {
    const { x, z, yaw } = landmarkLot(+i, d);
    const c = world.createCollider(
      R.ColliderDesc.cuboid(w * 0.42, h / 2, d * 0.42).setTranslation(x, BOARD_TOP + h / 2, z).setFriction(0.5).setRestitution(0.3),
    );
    c.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
  }
  // invisible walls and a lid: the dice never leave the play area
  const T = 1;
  const HH = 6;
  fixed(R.ColliderDesc.cuboid(T, HH, AREA + 2 * T), AREA + T, HH, 0, 0.2, 0.4);
  fixed(R.ColliderDesc.cuboid(T, HH, AREA + 2 * T), -AREA - T, HH, 0, 0.2, 0.4);
  fixed(R.ColliderDesc.cuboid(AREA + 2 * T, HH, T), 0, HH, AREA + T, 0.2, 0.4);
  fixed(R.ColliderDesc.cuboid(AREA + 2 * T, HH, T), 0, HH, -AREA - T, 0.2, 0.4);
  fixed(R.ColliderDesc.cuboid(AREA + 2 * T, T, AREA + 2 * T), 0, 2 * HH - 0.5 + T, 0, 0.2, 0.3);

  const core = DIE_HALF - DIE_EDGE_RADIUS * 0.6;
  const dice: RAPIER_NS.RigidBody[] = [];
  for (let i = 0; i < count; i++) {
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(i * 2, 3, 0)
        .setLinearDamping(0.08)
        .setAngularDamping(0.3)
        .setCcdEnabled(true)
        .setCanSleep(false),
    );
    world.createCollider(
      R.ColliderDesc.roundCuboid(core, core, core, DIE_HALF - core).setDensity(1.2).setFriction(0.45).setRestitution(0.4),
      body,
    );
    dice.push(body);
  }
  return { R, world, dice };
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;
const q = new THREE.Quaternion();
const v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Pushes release positions apart so no two dice start inside each other. */
function separate(ps: THREE.Vector3[]) {
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        v.subVectors(ps[j], ps[i]);
        const d = v.length();
        if (d >= MIN_GAP) continue;
        if (d < 1e-4) v.set(1, 0, 0);
        else v.divideScalar(d);
        const push = (MIN_GAP - d) / 2 + 0.002;
        ps[i].addScaledVector(v, -push);
        ps[j].addScaledVector(v, push);
      }
    }
  }
}

/**
 * Simulates a throw of all dice from `rels` (one per die). `obstacles` = token positions on the
 * board the dice bump into. Needs loadPhysics() to have resolved.
 */
export function simulateThrow(rels: ReleaseState[], obstacles: THREE.Vector3[] = []): SimResult {
  if (!ready) throw new Error('physics not loaded');
  const { R, world, dice } = ready;
  const n = Math.min(rels.length, dice.length);

  const tokens = obstacles.map((o) =>
    world.createCollider(
      R.ColliderDesc.cylinder(TOKEN_OBSTACLE_H / 2, TOKEN_OBSTACLE_R)
        .setTranslation(o.x, Math.max(o.y, 0) + TOKEN_OBSTACLE_H / 2, o.z)
        .setFriction(0.4)
        .setRestitution(0.3),
    ),
  );

  const lim = AREA - DIE_HALF * 1.8;
  const starts = rels.slice(0, n).map((r) =>
    new THREE.Vector3(
      THREE.MathUtils.clamp(r.p.x, -lim, lim),
      THREE.MathUtils.clamp(r.p.y, surfaceAt(r.p.x, r.p.z) + DIE_HALF * 1.3, 10),
      THREE.MathUtils.clamp(r.p.z, -lim, lim),
    ),
  );
  separate(starts);
  for (let i = 0; i < dice.length; i++) {
    const die = dice[i];
    if (i >= n) {
      // an unused die waits far below the table
      die.setTranslation({ x: 50 + i * 3, y: -50, z: 0 }, true);
      die.setLinvel({ x: 0, y: 0, z: 0 }, true);
      die.setAngvel({ x: 0, y: 0, z: 0 }, true);
      die.setGravityScale(0, true);
      continue;
    }
    const rel = rels[i];
    die.setGravityScale(1, true);
    die.setTranslation({ x: starts[i].x, y: starts[i].y, z: starts[i].z }, true);
    q.copy(rel.q).normalize();
    die.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    die.setLinvel({ x: rel.v.x, y: rel.v.y, z: rel.v.z }, true);
    die.setAngvel({ x: rel.w.x, y: rel.w.y, z: rel.w.z }, true);
    die.resetForces(true);
    die.resetTorques(true);
  }

  const frames: number[][] = Array.from({ length: n }, () => []);
  const push = () => {
    for (let i = 0; i < n; i++) {
      const t = dice[i].translation();
      const r = dice[i].rotation();
      frames[i].push(r4(t.x), r4(t.y), r4(t.z), r4(r.x), r4(r.y), r4(r.z), r4(r.w));
    }
  };
  push();
  const count = () => frames[0].length / POSE_SIZE;

  let step = 0;
  let still = 0;
  const nudges = new Array<number>(n).fill(0);
  let lastPushed = 0;
  while (count() < MAX_FRAMES) {
    world.step();
    step++;
    if (step % STEPS_PER_FRAME === 0) {
      push();
      lastPushed = step;
    }
    let allStill = true;
    for (let i = 0; i < n; i++) {
      const lv = dice[i].linvel();
      const av = dice[i].angvel();
      if (Math.hypot(lv.x, lv.y, lv.z) >= REST_LIN || Math.hypot(av.x, av.y, av.z) >= REST_ANG) {
        allStill = false;
        break;
      }
    }
    still = allStill ? still + 1 : 0;
    if (still < REST_STEPS) continue;

    // all at rest: a die that leans (board edge, wall, token) or lies on the other die is tipped
    // over towards its nearest face, like a real die that settles
    let nudged = false;
    for (let i = 0; i < n; i++) {
      const die = dice[i];
      const r = die.rotation();
      const t = die.translation();
      q.set(r.x, r.y, r.z, r.w);
      const top = topLocalAxis(q);
      const lifted = t.y - surfaceAt(t.x, t.z) > DIE_HALF + DIE_SIZE * 0.45;
      if ((top.up >= FLAT_UP && !lifted) || nudges[i] >= MAX_NUDGES) continue;
      nudges[i]++;
      nudged = true;
      const k = nudges[i];
      if (top.up < FLAT_UP) v.copy(top.axis).applyQuaternion(q).cross(UP).normalize().multiplyScalar(2.8 + k);
      else v.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize().multiplyScalar(3 + k);
      die.setAngvel({ x: v.x, y: v.y, z: v.z }, true);
      // slide off the other die / away from the wall, towards the middle
      let ax = -Math.sign(t.x) * 0.4 * k;
      let az = -Math.sign(t.z) * 0.4 * k;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const o = dice[j].translation();
        const dx = t.x - o.x;
        const dz = t.z - o.z;
        const d = Math.hypot(dx, dz);
        if (d < DIE_SIZE * 1.4) {
          ax += (d > 1e-3 ? dx / d : 1) * 1.6;
          az += (d > 1e-3 ? dz / d : 0) * 1.6;
        }
      }
      die.setLinvel({ x: ax, y: 1.2, z: az }, true);
    }
    if (!nudged) break;
    still = 0;
  }
  if (lastPushed !== step) {
    if (count() >= MAX_FRAMES) for (const f of frames) f.length -= POSE_SIZE;
    push();
  }

  for (const c of tokens) world.removeCollider(c, false);

  const restQuats = frames.map((f) => {
    const k = f.length;
    return new THREE.Quaternion(f[k - 4], f[k - 3], f[k - 2], f[k - 1]).normalize();
  });
  return { frames, restQuats };
}
