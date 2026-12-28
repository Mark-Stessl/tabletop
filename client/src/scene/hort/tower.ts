// Drachenhort, the physics: the stones of the ruin and the hand that pulls one. The ruin itself (which piece
// lies where) comes from the shared rules; nothing here draws.

import type RAPIER_NS from '@dimforge/rapier3d-compat';
import { CoefficientCombineRule } from '@dimforge/rapier3d-compat';
import { drachenhort } from '@tabletop/shared';
import { GROUND, PILLAR, PILLARS, STAGE } from './yard';

type Rapier = typeof RAPIER_NS;
type Vec = drachenhort.Vec;

export const DT = 1 / 240;
export const GRAVITY = 30;
/** what the hand can pull with at most; a quick jerk gets there, a calm pull stays far below */
export const PULL = { stiffness: 220, damping: 28, max: 620 };
/** how rough the pieces are; the held one is smoother, so it drags its neighbours less */
export const GRIP = 0.55;
export const HELD_GRIP = 0.1;
/** higher up the pieces are lighter, so the tall ruin does not press its lower storeys shut */
const density = (y: number) => Math.max(0.25, 1 - y * 0.07);

export function createWorld(R: Rapier) {
  const world = new R.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = DT;
  world.integrationParameters.numSolverIterations = 10;
  const solid = (shape: RAPIER_NS.ColliderDesc, x: number, y: number, z: number) => world.createCollider(shape.setTranslation(x, y, z).setFriction(0.8));
  // the ruin stands on a plain slab; round it the stage and its steps go down to the yard, and rubble tumbles down them
  solid(R.ColliderDesc.cuboid(4.9, 0.5, 4.9), 0, -0.5, 0);
  const thick = 1.5;
  for (let k = 0; k < STAGE.steps; k++) solid(R.ColliderDesc.cylinder(thick, STAGE.r + k * STAGE.run), 0, -k * STAGE.rise - thick - 0.005, 0);
  solid(R.ColliderDesc.cuboid(60, 0.5, 60), 0, GROUND - 0.5, 0);
  for (const p of PILLARS) solid(R.ColliderDesc.cylinder(1, PILLAR.half), p.x, PILLAR.top - 1, p.z);
  return world;
}

export function addPiece(R: Rapier, world: RAPIER_NS.World, p: drachenhort.Piece) {
  const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.pos.x, p.pos.y, p.pos.z).setCcdEnabled(true));
  const r = 0.02;
  const shape = R.ColliderDesc.roundCuboid(p.size.x / 2 - r, p.size.y / 2 - r, p.size.z / 2 - r, r)
    .setFriction(GRIP)
    .setRestitution(0)
    .setDensity(density(p.pos.y) * (p.kind === 'drache' ? 0.6 : 1));
  world.createCollider(shape, body);
  return body;
}

export function rotate(q: { x: number; y: number; z: number; w: number }, v: Vec): Vec {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return { x: v.x + q.w * tx + q.y * tz - q.z * ty, y: v.y + q.w * ty + q.z * tx - q.x * tz, z: v.z + q.w * tz + q.x * ty - q.y * tx };
}

/** how far a turned box reaches from its centre along the three world axes */
export function reach(q: { x: number; y: number; z: number; w: number }, size: Vec): Vec {
  const axes = [rotate(q, { x: size.x / 2, y: 0, z: 0 }), rotate(q, { x: 0, y: size.y / 2, z: 0 }), rotate(q, { x: 0, y: 0, z: size.z / 2 })];
  const sum = (k: 'x' | 'y' | 'z') => axes.reduce((n, a) => n + Math.abs(a[k]), 0);
  return { x: sum('x'), y: sum('y'), z: sum('z') };
}

/** one step of the hand: a spring from the held spot on the piece to where the mouse is */
export function pull(body: RAPIER_NS.RigidBody, local: Vec, target: Vec) {
  const m = body.mass();
  const t = body.translation();
  const r = rotate(body.rotation(), local);
  const at = { x: t.x + r.x, y: t.y + r.y, z: t.z + r.z };
  // the speed of the held spot: the body's own plus what its spin adds there
  const lv = body.linvel();
  const w = body.angvel();
  const com = body.worldCom();
  const d = { x: at.x - com.x, y: at.y - com.y, z: at.z - com.z };
  const v = { x: lv.x + w.y * d.z - w.z * d.y, y: lv.y + w.z * d.x - w.x * d.z, z: lv.z + w.x * d.y - w.y * d.x };
  const k = m * PULL.stiffness;
  const c = m * PULL.damping;
  const f = { x: (target.x - at.x) * k - v.x * c, y: (target.y - at.y) * k - v.y * c, z: (target.z - at.z) * k - v.z * c };
  const len = Math.hypot(f.x, f.z);
  const s = len > PULL.max ? PULL.max / len : 1;
  // up and down the hand only carries the piece: a stiff grip there would lever the tower up
  const lift = m * GRAVITY;
  const up = lift + Math.max(-lift, Math.min(lift, f.y));
  body.applyImpulseAtPoint({ x: f.x * s * DT, y: up * DT, z: f.z * s * DT }, at, true);
}

/** taking a piece into the hand, or letting go of it */
export function hold(body: RAPIER_NS.RigidBody, held: boolean) {
  const c = body.collider(0);
  c.setFriction(held ? HELD_GRIP : GRIP);
  c.setFrictionCombineRule(held ? CoefficientCombineRule.Min : CoefficientCombineRule.Average);
  body.setAngularDamping(held ? 5 : 0);
}

/** a piece that no longer touches the ruin's footprint has been pulled out */
export function isOut(body: RAPIER_NS.RigidBody, size: Vec) {
  const t = body.translation();
  const r = reach(body.rotation(), size);
  return Math.abs(t.x) - r.x > drachenhort.FOOT - 0.05 || Math.abs(t.z) - r.z > drachenhort.FOOT - 0.05;
}
