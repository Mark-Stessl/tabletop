import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { hopPose } from './hops';
import { hopPath, piecePosition } from './layout';
import { heading, planMove, turnTo } from './sail';
import { cutter } from './seaChart';

const at = (progress: number) => new THREE.Vector3(...piecePosition('red', progress, 0, 4));
const path = (from: number, to: number) => [at(from), ...hopPath('red', 0, from, to, 4).map((p) => new THREE.Vector3(...p))];

describe('sailing', () => {
  it('glides over the water in one stretch and hops on the jetty', () => {
    const plan = planMove(path(36, 41), 3, []);
    expect(plan.arcs[0]).toMatchObject({ a: 0, b: 3 });
    expect(plan.arcs[0]!.sail).toBeDefined();
    expect(plan.arcs.slice(1).map((a) => [a.a, a.b, !!a.sail])).toEqual([[3, 4, false], [4, 5, false]]);
    const end = new THREE.Vector3();
    hopPose(plan.arcs, path(36, 41), plan.total, end);
    expect(end.distanceTo(at(41))).toBeLessThan(1e-6);
  });

  it('never leaves the water and passes a boat in the way at a distance', () => {
    const points = path(2, 8);
    const boat = at(5);
    const plan = planMove(points, 6, [{ key: 'blue-0', x: boat.x, z: boat.z }]);
    const p = new THREE.Vector3();
    for (let t = 0; t <= plan.total; t += 10) {
      hopPose(plan.arcs, points, t, p);
      expect(Math.abs(p.y - points[0]!.y)).toBeLessThan(0.03);
      expect(Math.hypot(p.x - boat.x, p.z - boat.z)).toBeGreaterThan(0.4);
    }
  });

  it('notes when the bow reaches the boat it rams', () => {
    const arc = planMove(path(2, 6), 4, [], { strike: true }).arcs[0]!;
    expect(arc.strike!.t1).toBeGreaterThan(arc.ms * 0.5);
    expect(arc.strike!.t1).toBeLessThan(arc.ms);
  });
});

describe('heading', () => {
  const along = (from: number, to: number) => Math.atan2(at(to).z - at(from).z, at(to).x - at(from).x);
  const off = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

  it('points the way of travel on the ring, on the jetty and in the harbour', () => {
    for (const p of [3, 17, 30]) expect(off(heading('red', p, 0, 4), along(p - 1, p + 1))).toBeLessThan(0.01);
    expect(off(heading('red', 41, 0, 4), along(40, 42))).toBeLessThan(0.01);
    expect(heading('red', -1, 0, 4)).toBe(heading('red', 0, 0, 4));
  });
});

describe('the hull', () => {
  it('has its bow where turnTo points it', () => {
    const vertices = cutter('red').getAttribute('position');
    for (const angle of [0, 1.3, -2.4]) {
      // the bow is the hull's farthest point from the middle
      const turn = turnTo(angle, new THREE.Quaternion());
      const bow = new THREE.Vector3();
      for (let i = 0; i < vertices.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(vertices, i);
        if (v.y < 0.25 && Math.hypot(v.x, v.z) > Math.hypot(bow.x, bow.z)) bow.copy(v);
      }
      bow.applyQuaternion(turn);
      expect(Math.atan2(Math.sin(Math.atan2(bow.z, bow.x) - angle), Math.cos(Math.atan2(bow.z, bow.x) - angle))).toBeCloseTo(0, 2);
    }
  });
});
