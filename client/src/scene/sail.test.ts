import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { hopPose } from './hops';
import { hopPath, piecePosition } from './layout';
import { planMove } from './sail';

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
