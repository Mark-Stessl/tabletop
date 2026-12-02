// Layout self-check (run: npx vite-node client/src/scene/stadtgold/layout.check.ts): street landmarks,
// house strips and the city's buildings must not overlap each other.
import { CITY_SOLIDS, HOUSE_STRIP, LANDMARK_SOLIDS, PIGGY_SOLID, hasHouseStrip, houseRow, spaceLocalToWorld, spaceRect, type Solid } from './geometry';

type Box = Solid & { name: string };
function corners(b: Box): [number, number][] {
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
    const lx = u! * b.hw;
    const lz = v! * b.hd;
    return [b.x + lx * c + lz * s, b.z - lx * s + lz * c] as [number, number];
  });
}
function overlap(a: Box, b: Box, eps = 0.01): boolean {
  const ca = corners(a);
  const cb = corners(b);
  for (const poly of [ca, cb]) {
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = poly[i]!;
      const [x2, z2] = poly[(i + 1) % 4]!;
      const nx = z2 - z1;
      const nz = x1 - x2;
      const pa = ca.map(([x, z]) => x * nx + z * nz);
      const pb = cb.map(([x, z]) => x * nx + z * nz);
      const len = Math.hypot(nx, nz);
      if (Math.max(...pa) < Math.min(...pb) + eps * len || Math.max(...pb) < Math.min(...pa) + eps * len) return false;
    }
  }
  return true;
}

const boxes: Box[] = [
  ...LANDMARK_SOLIDS.map((l) => ({ ...l, name: `lm_${l.i}` })),
  ...CITY_SOLIDS.map((c, k) => ({ ...c, name: `city_${k}` })),
  { ...PIGGY_SOLID, name: 'piggy' },
];
for (const l of LANDMARK_SOLIDS) {
  if (!hasHouseStrip(l.i)) continue;
  const r = spaceRect(l.i);
  const [x, z] = spaceLocalToWorld(l.i, 0, houseRow(l.i).z);
  boxes.push({ x, z, hw: r.w / 2 - 0.02, hd: HOUSE_STRIP / 2, top: 1, yaw: r.yaw, name: `strip_${l.i}` });
}
const bad: string[] = [];
for (let i = 0; i < boxes.length; i++)
  for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i]!;
    const b = boxes[j]!;
    // the city's own buildings may touch (and the piggy stands on the fountain)
    if (a.name.startsWith('city') && (b.name.startsWith('city') || b.name === 'piggy')) continue;
    if (overlap(a, b)) bad.push(`${a.name} x ${b.name}`);
  }
console.log(bad.length ? `OVERLAPS:\n${bad.join('\n')}` : 'layout ok');
if (bad.length) throw new Error('layout overlaps');
