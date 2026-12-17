// One-off: lifts each layer of the wall prints in livingroom.glb by its own 1.8 mm so no two layers share a plane
// (the layers were exactly coplanar and flickered). Mirrors print_() in assets/livingroom.py. Safe to run again only on a fresh export.
import { readFileSync, writeFileSync } from 'node:fs';
const FILE = 'client/src/scene/farbblitz/models/livingroom.glb';
const buf = readFileSync(FILE);
const jlen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jlen).toString());
const binStart = 20 + jlen + 8;
const prim = json.meshes[json.nodes.find((n) => n.name === 'lr_furn').mesh].primitives[0];
const acc = json.accessors[prim.attributes.POSITION];
const bv = json.bufferViews[acc.bufferView];
const base = binStart + (bv.byteOffset ?? 0);
const HW = 3.0, STEP = 0.0018;
// [wall side (-1 left, +1 right), y, z, w, h, art items [ax, ay, aw, ah]]
const PRINTS = [
  [1, 1.55, -0.4, 0.9, 0.62, [[0, 0.15, 0.8, 0.55], [0, -0.25, 0.8, 0.25], [0.2, 0.22, 0.14, 0.18], [-0.15, -0.05, 0.22, 0.3]]],
  [-1, 1.6, -0.1, 0.55, 0.4, [[0, 0, 0.6, 0.6], [0, 0, 0.3, 0.3]]],
  [-1, 1.6, 0.6, 0.35, 0.4, [[-0.2, 0, 0.3, 0.6], [0.2, 0, 0.3, 0.6]]],
];
let moved = 0;
for (const [side, py, pz, w, h, art] of PRINTS) {
  // wall at x = side*HW; art layers sit 14.5..17.5 mm off the print's plane, which is 20 mm off the wall
  const xa = side * (HW - 0.02 - 0.0145), xb = side * (HW - 0.02 - 0.0175);
  const lo = Math.min(xa, xb) - 0.0004, hi = Math.max(xa, xb) + 0.0004;
  art.forEach(([ax, ay, aw, ah], i) => {
    if (i === 0) return;
    const zc = pz + side * ax * w, yc = py + ay * h, hz = (aw * w) / 2, hy = (ah * h) / 2;
    for (let v = 0; v < acc.count; v++) {
      const o = base + v * 12;
      const x = buf.readFloatLE(o), y = buf.readFloatLE(o + 4), z = buf.readFloatLE(o + 8);
      if (x < lo || x > hi) continue;
      if (Math.abs(Math.abs(y - yc) - hy) > 0.0015 || Math.abs(Math.abs(z - zc) - hz) > 0.0015) continue;
      buf.writeFloatLE(x - side * i * STEP, o); // towards the room
      moved++;
    }
  });
}
console.log('vertices moved', moved);
writeFileSync(FILE, buf);
