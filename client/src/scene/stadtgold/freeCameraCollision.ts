import { Vector3 } from 'three';

type Building = { x: number; z: number; hw: number; hd: number; top: number; yaw: number };
const radius = 0.145;
const axes = ['x', 'z', 'y'] as const;

// Work in short segments so a fast wheel push or double-click cannot tunnel
// through a facade. Cancelling just the blocked component lets the lens slide.
export function moveFreeCamera(from: Vector3, to: Vector3, velocity: Vector3, buildings: Building[]) {
  const step = to.clone().sub(from);
  const steps = Math.max(1, Math.ceil(step.length() / 0.08));
  step.divideScalar(steps);
  to.copy(from);
  function inside(p: Vector3, b: Building) {
    if (p.y > b.top + radius) return false;
    const dx = p.x - b.x, dz = p.z - b.z;
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    return Math.abs(dx * c - dz * s) < b.hw + radius && Math.abs(dx * s + dz * c) < b.hd + radius;
  }
  // Recover when switching views or when a house rises around the camera.
  let blocked = false;
  for (const b of buildings) {
    if (inside(to, b)) {
      to.y = b.top + radius + 0.001;
      blocked = true;
    }
  }
  for (let i = 0; i < steps; i++) {
    for (const axis of axes) {
      if (!step[axis]) continue;
      const last = to[axis];
      to[axis] += step[axis];
      for (const b of buildings) {
        if (!inside(to, b)) continue;
        to[axis] = last;
        velocity[axis] = step[axis] = 0;
        blocked = true;
        break;
      }
    }
  }
  return blocked;
}
