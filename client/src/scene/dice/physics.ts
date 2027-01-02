// Offscreen Rapier simulation of one throw. The world (table, board, walls, die) is created once,
// lazily, and reused: a throw resets the die to the release state, steps at 1/120 s until it rests
// (or THROW_MAX_SECONDS), and records the poses at THROW_FPS. Runs synchronously — a few ms.

import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import { POSE_SIZE, THROW_FPS, THROW_MAX_SECONDS } from '@tabletop/shared';
import { BASIN, harbourPlan, harbourScale, type P2 } from '../harbour/plan';
import { HEX_R } from '../hex';
import { AREA_X, AREA_Z, BOARD_HALF, BOARD_TOP, diceBoard, diceTown, DIE_EDGE_RADIUS, DIE_HALF, GRAVITY } from './constants';
import { topLocalAxis } from './steer';

type Rapier = typeof RAPIER_NS;

export const SIM_HZ = 120;
const STEPS_PER_FRAME = SIM_HZ / THROW_FPS;
export const MAX_FRAMES = THROW_FPS * THROW_MAX_SECONDS;
/** die counts as resting below these speeds for REST_STEPS steps */
const REST_LIN = 0.06;
const REST_ANG = 0.12;
const REST_STEPS = 22;
/** below this the die leans on something (board edge, wall, piece) and gets a nudge */
const FLAT_UP = 0.985;

export interface ReleaseState {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  v: THREE.Vector3;
  w: THREE.Vector3;
}

export interface SimResult {
  /** POSE_SIZE floats per frame, rounded to 4 decimals */
  frames: number[];
  restQuat: THREE.Quaternion;
}

interface PhysicsWorld {
  R: Rapier;
  world: RAPIER_NS.World;
  die: RAPIER_NS.RigidBody;
}

let ready: PhysicsWorld | null = null;
let loading: Promise<PhysicsWorld> | null = null;

/** Starts loading Rapier (once); resolves when throws can be simulated. */
export function loadPhysics(): Promise<PhysicsWorld> {
  if (ready) return Promise.resolve(ready);
  if (!loading) {
    loading = import('@dimforge/rapier3d-compat').then(async (mod) => {
      const R = mod.default;
      await R.init();
      ready = createWorld(R);
      return ready;
    });
    loading.catch((err) => {
      console.error('[dice] physics failed to load', err);
      loading = null;
    });
  }
  return loading;
}

export const physicsReady = () => !!ready;

function createWorld(R: Rapier): PhysicsWorld {
  const world = new R.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = 1 / SIM_HZ;

  const fixed = (desc: RAPIER_NS.ColliderDesc, x: number, y: number, z: number, friction: number, restitution: number) =>
    world.createCollider(desc.setTranslation(x, y, z).setFriction(friction).setRestitution(restitution));

  // table (top at y = 0); the board (top at BOARD_TOP) comes with each throw, as it can be either
  fixed(R.ColliderDesc.cuboid(40, 1, 40), 0, -1, 0, 0.55, 0.32);
  // invisible walls and a lid: the die never leaves the play area
  const T = 1;
  const HH = 6;
  fixed(R.ColliderDesc.cuboid(T, HH, AREA_Z + 2 * T), AREA_X + T, HH, 0, 0.2, 0.42);
  fixed(R.ColliderDesc.cuboid(T, HH, AREA_Z + 2 * T), -AREA_X - T, HH, 0, 0.2, 0.42);
  fixed(R.ColliderDesc.cuboid(AREA_X + 2 * T, HH, T), 0, HH, AREA_Z + T, 0.2, 0.42);
  fixed(R.ColliderDesc.cuboid(AREA_X + 2 * T, HH, T), 0, HH, -AREA_Z - T, 0.2, 0.42);
  fixed(R.ColliderDesc.cuboid(AREA_X + 2 * T, T, AREA_Z + 2 * T), 0, 2 * HH - 0.5 + T, 0, 0.2, 0.3);

  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(0, 3, 0)
      .setLinearDamping(0.08)
      .setAngularDamping(0.32)
      .setCcdEnabled(true)
      .setCanSleep(false),
  );
  const core = DIE_HALF - DIE_EDGE_RADIUS * 0.6;
  world.createCollider(
    R.ColliderDesc.roundCuboid(core, core, core, DIE_HALF - core).setDensity(1.2).setFriction(0.5).setRestitution(0.38),
    body,
  );
  return { R, world, die: body };
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;
const q = new THREE.Quaternion();
const v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Simulates a throw from `rel`. `obstacles` = piece positions (x, z on the board) the die bumps
 * into. Needs loadPhysics() to have resolved.
 */
export function simulateThrow(rel: ReleaseState, obstacles: THREE.Vector3[] = []): SimResult {
  // a die that stops leaning gets tipped over, which looks like it turns again on its own: throw it
  // with a slightly different spin until it lands flat by itself
  let sim = simulateOnce(rel, obstacles);
  for (let i = 1; i <= 8 && sim.nudges; i++) {
    const w = rel.w.clone().add(new THREE.Vector3(Math.sin(i * 2.1), Math.sin(i * 3.7), Math.sin(i * 5.3)).multiplyScalar(1.5));
    sim = simulateOnce({ ...rel, w }, obstacles);
  }
  return { frames: sim.frames, restQuat: sim.restQuat };
}

/** the harbour town as the die feels it; only the water holds it, everything else lets it slide down there */
const towns = new Map<number, RAPIER_NS.ColliderDesc[]>();
function townShapes(R: Rapier, board: 4 | 6) {
  const known = towns.get(board);
  if (known) return known;
  const plan = harbourPlan(board), k = harbourScale(board), out: RAPIER_NS.ColliderDesc[] = [];
  const hull = (points: number[]) => R.ColliderDesc.convexHull(new Float32Array(points))!;
  const slick = (points: number[]) => void out.push(hull(points).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0.22));
  const COUNT = 60;
  const loop = (l: number) => plan.loop(l, COUNT).map(([x, z]): P2 => [x * k, z * k]);
  /** a band between two outlines, cut into blocks */
  const band = (inner: P2[], outer: P2[], low: number, high: number) => {
    for (let i = 0; i < COUNT; i++) {
      const j = (i + 1) % COUNT;
      slick([[inner[i]!, low], [inner[j]!, low], [outer[i]!, high], [outer[j]!, high]].flatMap(([p, y]) => [(p as P2)[0], y as number, (p as P2)[1], (p as P2)[0], 0, (p as P2)[1]]));
    }
  };
  band(loop(plan.R - 0.52), loop(plan.R + 0.56), BASIN.quay[0], BASIN.quay[1]);
  band(loop(plan.R + 0.52), loop(plan.edge + 0.4), BASIN.front, BASIN.rim);
  // water: the die sinks in a little and hardly bounces. Crossed slabs again, not a hull (see below)
  const r = plan.R * k;
  for (const a of plan.axis.slice(0, plan.n / 2))
    out.push(R.ColliderDesc.cuboid(r, BASIN.water / 2, r * Math.tan(Math.PI / plan.n)).setTranslation(0, BASIN.water / 2, 0).setRotation({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(a / 2) }).setFriction(0.5).setRestitution(0.18));
  slick([...Array.from({ length: 20 }, (_, i) => [Math.cos((i / 10) * Math.PI) * BASIN.rock * k, 0.1, Math.sin((i / 10) * Math.PI) * BASIN.rock * k]).flat(), 0, BASIN.tower, 0]);
  for (const [g] of plan.goals) {
    const d = Math.hypot(...g!), [u, v] = [g![0] / d, g![1] / d], s = BASIN.plank;
    slick([0.8, d + 0.5].flatMap((r) => [[s, 0.1], [-s, 0.1], [0.03, BASIN.ridge], [-0.03, BASIN.ridge]].flatMap(([t, y]) => [(u * r - v * t!) * k, y!, (v * r + u * t!) * k])));
  }
  towns.set(board, out);
  return out;
}

function simulateOnce(rel: ReleaseState, obstacles: THREE.Vector3[]): SimResult & { nudges: number } {
  if (!ready) throw new Error('physics not loaded');
  const { R, world, die } = ready;

  const pieces = obstacles.map((o) =>
    world.createCollider(
      R.ColliderDesc.cylinder(0.36, 0.25).setTranslation(o.x, Math.max(o.y, 0) + 0.36, o.z).setFriction(0.4).setRestitution(0.3),
    ),
  );

  if (diceTown) pieces.push(...townShapes(R, diceBoard).map((c) => world.createCollider(c)));
  // the hexagon is three crossed slabs, not one hull: on a hull the die got a single contact point
  // and kept spinning on the spot after landing
  const boards = diceTown
    ? []
    : diceBoard === 6
      ? [0, 1, 2].map((i) =>
          R.ColliderDesc.cuboid(HEX_R / 2, BOARD_TOP / 2, (HEX_R * Math.sqrt(3)) / 2)
            .setTranslation(0, BOARD_TOP / 2, 0)
            .setRotation({ x: 0, y: Math.sin((i * Math.PI) / 6), z: 0, w: Math.cos((i * Math.PI) / 6) }),
        )
      : [R.ColliderDesc.cuboid(BOARD_HALF, BOARD_TOP / 2, BOARD_HALF).setTranslation(0, BOARD_TOP / 2, 0)];
  for (const b of boards) pieces.push(world.createCollider(b.setFriction(0.5).setRestitution(0.36)));

  const lx = AREA_X - DIE_HALF * 1.8;
  const lz = AREA_Z - DIE_HALF * 1.8;
  die.setTranslation({ x: THREE.MathUtils.clamp(rel.p.x, -lx, lx), y: Math.min(Math.max(rel.p.y, 0.5), 10), z: THREE.MathUtils.clamp(rel.p.z, -lz, lz) }, true);
  q.copy(rel.q).normalize();
  die.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
  die.setLinvel({ x: rel.v.x, y: rel.v.y, z: rel.v.z }, true);
  die.setAngvel({ x: rel.w.x, y: rel.w.y, z: rel.w.z }, true);
  die.resetForces(true);
  die.resetTorques(true);

  const frames: number[] = [];
  const push = () => {
    const t = die.translation();
    const r = die.rotation();
    frames.push(r4(t.x), r4(t.y), r4(t.z), r4(r.x), r4(r.y), r4(r.z), r4(r.w));
  };
  push();

  let step = 0;
  let still = 0;
  let nudges = 0;
  let lastPushed = 0;
  while (frames.length / POSE_SIZE < MAX_FRAMES) {
    world.step();
    step++;
    if (step % STEPS_PER_FRAME === 0) {
      push();
      lastPushed = step;
    }
    const lv = die.linvel();
    const av = die.angvel();
    if (Math.hypot(lv.x, lv.y, lv.z) < REST_LIN && Math.hypot(av.x, av.y, av.z) < REST_ANG) still++;
    else still = 0;
    if (still < REST_STEPS) continue;
    const r = die.rotation();
    q.set(r.x, r.y, r.z, r.w);
    const top = topLocalAxis(q);
    if (top.up < FLAT_UP && nudges < 4) {
      // leaning (board edge, wall, piece): tip it over towards its nearest face like a real die would
      nudges++;
      still = 0;
      v.copy(top.axis).applyQuaternion(q).cross(UP).normalize().multiplyScalar(3.2 + nudges);
      die.setAngvel({ x: v.x, y: v.y, z: v.z }, true);
      const t = die.translation();
      die.setLinvel({ x: -Math.sign(t.x) * 0.4 * nudges, y: 1.2, z: -Math.sign(t.z) * 0.4 * nudges }, true);
      continue;
    }
    break;
  }
  if (lastPushed !== step) {
    if (frames.length / POSE_SIZE >= MAX_FRAMES) frames.length -= POSE_SIZE;
    push();
  }

  for (const c of pieces) world.removeCollider(c, false);

  const n = frames.length;
  const restQuat = new THREE.Quaternion(frames[n - 4], frames[n - 3], frames[n - 2], frames[n - 1]).normalize();
  return { frames, restQuat, nudges };
}
