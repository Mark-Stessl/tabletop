// node client/art/krone/bake.mjs   Writes client/public/krone/figures.bin: nine figures, each a list of parts.
// Per part: name, pivot, triangle count, then per triangle nine 16-bit coordinates and four bytes (r, g, b, shine).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
import { FOLK } from './folk.mjs';
import { Poly, oval } from './poly.mjs';

const RANGE = 3; // coordinates span -3 … 3
const SHINE = { matte: 0, metal: 200, gold: 255, glow: 128 };
// shoulder of the weapon arm and the hips, in the figure's own space (it looks along +z)
const HUMAN = { arm: [-0.222, 1.465, 0], leg0: [-0.09, 0.94, 0], leg1: [0.09, 0.94, 0] };
const PIVOT = [
  HUMAN,
  { ...HUMAN, arm: [0.2, 1.475, 0], off: [-0.2, 1.475, 0] },
  { arm: [-0.275, 1.0, 0], leg0: [-0.125, 0.52, 0], leg1: [0.125, 0.52, 0] },
  { arm: [-0.305, 1.485, 0], leg0: [-0.125, 0.94, 0], leg1: [0.125, 0.94, 0] },
  { arm: [-0.21, 1.46, 0] },
  { neck: [0, 1.06, 0.03], head: [0, 1.67, 0.09], wing0: [-0.07, 0.99, -0.06], wing1: [0.07, 0.99, -0.06] },
  HUMAN,
  HUMAN,
  { ...HUMAN, arm: [0, 1.465, 0], wing0: [-0.1, 1.42, -0.2], wing1: [0.1, 1.42, -0.2] },
];
const chunks = [];
const push = (b) => chunks.push(Buffer.from(b.buffer ?? b, b.byteOffset ?? 0, b.byteLength));
const head = [];
FOLK.forEach(({ make, name, color }, f) => {
  const m = make().shade();
  // a hexagonal stand in the colour of the house
  m.part = 'base';
  const r = (y, k) => oval(y, k, k, { n: 6, p: 1, a0: 0.5 });
  const c = new T.Color(color);
  m.loft([r(-0.1, 0.62), r(-0.02, 0.66)], '#3a2a20');
  m.loft([r(-0.02, 0.68), r(0.012, 0.64)], c.clone().multiplyScalar(0.75).getStyle(), { mat: 'metal' });
  m.loft([r(0.004, 0.585), r(0.018, 0.575)], '#6f7a48');
  const parts = {};
  for (const face of m.faces) (parts[face.part] ??= []).push(face);
  const figure = { name, parts: [] };
  for (const [part, faces] of Object.entries(parts)) {
    const at = m.grips[part] ?? PIVOT[f][part] ?? [0, 0, 0];
    const xyz = new Int16Array(faces.length * 9), look = new Uint8Array(faces.length * 4);
    faces.forEach((face, i) => {
      face.p.forEach((p, k) => [p.x - at[0], p.y - at[1], p.z - at[2]].forEach((v, a) => {
        if (Math.abs(v) >= RANGE) throw Error(name + ' ' + part + ' is too large');
        xyz[i * 9 + k * 3 + a] = Math.round((v / RANGE) * 32767);
      }));
      const srgb = face.col.clone().convertLinearToSRGB();
      look.set([srgb.r, srgb.g, srgb.b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)), i * 4);
      look[i * 4 + 3] = SHINE[face.mat];
    });
    push(xyz);
    push(look);
    figure.parts.push([part, at, faces.length]);
  }
  head.push(figure);
  console.log(name, m.faces.length, figure.parts.map(([p, , n]) => p + ' ' + n).join(', '));
});
let json = JSON.stringify({ range: RANGE, figures: head });
while ((4 + Buffer.byteLength(json)) % 4) json += ' ';
const size = Buffer.alloc(4);
size.writeUInt32LE(Buffer.byteLength(json));
const out = Buffer.concat([size, Buffer.from(json), ...chunks]);
writeFileSync(fileURLToPath(new URL('../../public/krone/figures.bin', import.meta.url)), out);
console.log((out.length / 1024).toFixed(0) + ' KB');
