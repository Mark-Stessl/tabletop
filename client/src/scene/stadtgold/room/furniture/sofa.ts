// Three-seat sofa against the left wall: upholstered frame on walnut feet, three seat cushions,
// three reclined back cushions resting on the deck and against the back, a mustard throw pillow
// in one corner and a knitted blanket over the other arm. Soft parts are slid against each other
// (rest.ts) and pressed flat where they touch, so nothing clips.

import * as THREE from 'three';
import { Kit, pillow, rbox } from '../../../room/kit';
import { contactBlob, occl, roundedRect, shade, softNoise, softSlab, squash, thickSheet } from '../../../room/soft';
import { taperRod } from './helpers';
import { COLORS, FAB_UV, WOOD_UV_Y } from './materials';
import { CM, SOFA } from './layout';
import { gapTo, pressOn, slideTo, support } from './rest';

const SOFA_GREEN = '#55704f';

/** Move g down/up so its lowest point rests at y (after squashing its underside flat). */
function settleOn(g: THREE.BufferGeometry, y: number) {
  g.computeBoundingBox();
  g.translate(0, y + 0.01 - g.boundingBox!.min.y, 0);
}

/** Sofa in its own frame: facing +z, width along x, feet on the floor at y = 0. */
export function buildSofa(kit: Kit) {
  const W = SOFA.z1 - SOFA.z0;
  const D = SOFA.depth;
  const legH = 10 * CM;
  const deckTop = 30 * CM;
  const armW = 18 * CM;
  const armTop = 62 * CM;
  const armR = 1.6;
  const backD = 14 * CM;
  const backTop = 78 * CM;
  const zf = -D / 2 + backD; // front face of the back frame
  const inner = W / 2 - armW; // inner faces of the arms at ±inner

  // ---- frame (static, ray-cast supports for the soft parts) ----
  const backG = rbox(W, backTop - legH, backD, 1.6, 4);
  backG.translate(0, (backTop + legH) / 2, -D / 2 + backD / 2);
  const armGs = [-1, 1].map((s) => {
    const g = rbox(armW, armTop - legH, D - backD + 0.3, armR, 4);
    g.translate(s * (W / 2 - armW / 2), (armTop + legH) / 2, (zf - 0.3 + D / 2) / 2);
    return g;
  });
  const baseG = rbox(2 * inner + 1, deckTop - legH, D - backD + 0.5, 0.9, 3);
  baseG.translate(0, (deckTop + legH) / 2, (zf - 0.5 + D / 2) / 2);
  const backS = support(backG.clone());
  const armS = armGs.map((g) => support(g.clone()));

  // frame shading: darker low down and where the cushions meet it
  const frameShade = (g: THREE.BufferGeometry) =>
    shade(g, (p) => occl(p.y - legH, 0.8, 0.3) * occl(Math.abs(p.y - deckTop), 0.8, 0.25));
  kit.add('fabric', frameShade(backG), { proj: FAB_UV, color: SOFA_GREEN, cast: true });
  for (const g of armGs) kit.add('fabric', frameShade(g), { proj: FAB_UV, color: SOFA_GREEN, cast: true });
  kit.add('fabric', frameShade(baseG), { proj: FAB_UV, color: SOFA_GREEN });

  // walnut feet
  for (const sx of [-1, 0, 1])
    for (const sz of [-1, 1]) {
      const x = sx * (W / 2 - 2.6);
      const z = sz * (D / 2 - 2.4);
      taperRod(kit, 'walnut', [x, 0, z], [x, legH + 0.3, z], 0.55, 0.8, { proj: WOOD_UV_Y }, 10);
      contactBlob(kit, [x, 0.03, z], 2.4, 2.4);
    }
  contactBlob(kit, [0.4, 0.025, 0], W + 1, D + 0.4);

  // ---- cushions ----
  const n = 3;
  const gap = 0.15;
  const cw = (2 * inner - (n + 1) * gap) / n;
  const cx = (i: number) => -inner + gap + cw / 2 + i * (cw + gap);
  const seatH = 15 * CM;

  // back cushions: reclined, resting on the deck and leaning on the back frame
  const Hb = 50 * CM;
  const tb = 15 * CM;
  const recline = 0.13;
  const backCushions: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const g = softSlab(roundedRect(cw, Hb, 2.2, 2.2, 72), tb, { round: 3.5, puff: 0.16, under: 0.12, wrinkle: 0.06, seed: 21 + i });
    g.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2 - recline));
    g.computeBoundingBox();
    g.translate(cx(i), deckTop + 0.05 - g.boundingBox!.min.y, zf + 6);
    squash(g, new THREE.Vector3(0, 1, 0), deckTop, 0.3);
    settleOn(g, deckTop);
    slideTo(g, backS, new THREE.Vector3(0, 0, -1), 0.03);
    pressOn(g, backS, new THREE.Vector3(0, 0, -1), 0.02, 0.3);
    backCushions.push(g);
  }
  // seat cushions start just in front of the back cushions' lower part
  let seatBack = -Infinity;
  for (const g of backCushions) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < deckTop + seatH + 1) seatBack = Math.max(seatBack, pos.getZ(i));
  }
  seatBack += 0.12;
  const seatFront = D / 2 - 0.1;
  const sd = seatFront - seatBack;
  const seats: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const g = softSlab(roundedRect(cw, sd, 1.6, 1.6, 72), seatH, { round: 4, puff: 0.1, under: 0.03, wrinkle: 0.06, seed: 31 + i });
    g.translate(cx(i), deckTop + seatH / 2 + 0.15, (seatBack + seatFront) / 2);
    squash(g, new THREE.Vector3(0, 1, 0), deckTop, 0.3);
    settleOn(g, deckTop);
    seats.push(g);
  }
  const seatS = seats.map((g) => support(g.clone()));

  // contact shading: seats darken towards the back cushions and the arms, backs towards the deck
  for (const g of seats) {
    shade(g, (p) => occl(p.z - seatBack, 1.2, 0.3) * occl(inner - Math.abs(p.x), 0.8, 0.3) * occl(p.y - deckTop, 0.6, 0.3));
    kit.add('fabric', g, { proj: FAB_UV, color: SOFA_GREEN, cast: true });
  }
  for (const g of backCushions) {
    shade(g, (p) => occl(p.y - deckTop - seatH, 1.2, 0.35) * occl(inner - Math.abs(p.x), 0.8, 0.25));
    kit.add('fabric', g, { proj: FAB_UV, color: SOFA_GREEN, cast: true });
  }
  const backCS = backCushions.map((g) => support(g.clone()));

  // ---- mustard throw pillow in the +x corner: rests on the seat, against the back and the arm ----
  const pil = pillow(14, 4.4, 14, 0.5, 10);
  pil.applyMatrix4(
    // stood up and leaning back, turned towards the middle seat, a little crooked
    new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2 - 0.42, -0.42, 0.1, 'YXZ')),
  );
  pil.translate(inner - 9, deckTop + seatH + 12, seatBack + 5);
  const down = new THREE.Vector3(0, -1, 0);
  const back = new THREE.Vector3(0, 0, -1);
  const side = new THREE.Vector3(1, 0, 0);
  for (let k = 0; k < 3; k++) {
    slideTo(pil, seatS[2], down, 0.05);
    slideTo(pil, backCS[2], back, 0.05);
    slideTo(pil, armS[1], side, 0.08);
  }
  pressOn(pil, seatS[2], down, 0.02, 0.35);
  pressOn(pil, backCS[2], back, 0.02, 0.35);
  pressOn(pil, armS[1], side, 0.02, 0.2);
  shade(pil, (p) => occl(gapTo(p, seatS[2], down), 0.6, 0.35) * occl(gapTo(p, backCS[2], back), 0.6, 0.3));
  kit.add('fabric', pil, { proj: FAB_UV, color: COLORS.mustard, cast: true });

  // ---- knitted blanket over the -x arm, hanging down the outside, its inner end on the seat ----
  buildArmBlanket(kit, { ax: -(W / 2 - armW / 2), aw: armW / 2, top: armTop, r: armR, seatTop: deckTop + seatH, seat: seatS[0] });
}

/** A knitted throw folded over a sofa arm (arm centred at x = ax, half width aw, top y = top). */
function buildArmBlanket(
  kit: Kit,
  a: { ax: number; aw: number; top: number; r: number; seatTop: number; seat: THREE.Mesh },
) {
  const T = 0.45; // thickness
  const off0 = 0.06; // underside clearance from the arm
  const z0 = -2.2; // starts in front of the back cushions
  const z1 = 11.5;
  const inX = a.ax + a.aw; // inner face (towards the seat)
  const outX = a.ax - a.aw;
  const cy = a.top - a.r;
  const base = a.seatTop + 0.2; // the inner end lies on the seat (pressed onto it below)
  const lie = 3.2;
  const innerDrop = a.top - base;
  const outerDrop = a.top - 5.5; // outer side: down to 18 cm above the floor
  const ql = (Math.PI / 2) * a.r;
  const flat = 2 * a.aw - 2 * a.r;
  const segs = [lie, innerDrop - a.r, ql, flat, ql, outerDrop - a.r];
  const L = segs.reduce((s, v) => s + v, 0);
  const folds = softNoise(41, 0.5);

  /** point at arc length s along the fold, `off` outward from the arm surface */
  const at = (s: number, off: number, z: number) => {
    let t = s;
    const ro = a.r + off;
    // 1) lying on the seat, running towards the arm
    if (t < segs[0]) return new THREE.Vector3(inX + off + (segs[0] - t), base + off - off0, z);
    t -= segs[0];
    // 2) up the inner side
    if (t < segs[1]) return new THREE.Vector3(inX + off, base + t, z);
    t -= segs[1];
    // 3) over the inner top edge
    if (t < segs[2]) {
      const ang = (t / ql) * (Math.PI / 2);
      return new THREE.Vector3(inX - a.r + Math.cos(ang) * ro, cy + Math.sin(ang) * ro, z);
    }
    t -= segs[2];
    // 4) across the top
    if (t < segs[3]) return new THREE.Vector3(inX - a.r - t, a.top + off, z);
    t -= segs[3];
    // 5) over the outer edge
    if (t < segs[4]) {
      const ang = Math.PI / 2 + (t / ql) * (Math.PI / 2);
      return new THREE.Vector3(outX + a.r + Math.cos(ang) * ro, cy + Math.sin(ang) * ro, z);
    }
    t -= segs[4];
    // 6) hanging down the outside, folds growing towards the hem (outward only)
    const fold = 0.55 * (0.5 + 0.5 * folds(0, 0, z)) * Math.min(1, t / 6);
    return new THREE.Vector3(outX - off - fold - 0.02 * t, cy - t, z);
  };
  const nu = 48;
  const nv = 24;
  const g = thickSheet(nu, nv, (i, j, side) => at(L * i, off0 + side * T, z0 + (z1 - z0) * j));
  // the part on the seat follows the cushion top: press each column (both faces together)
  const pos = g.attributes.position as THREE.BufferAttribute;
  const per = (nu + 1) * (nv + 1);
  const down = new THREE.Vector3(0, -1, 0);
  const p = new THREE.Vector3();
  const soft = 0.3;
  for (let k = 0; k < per; k++) {
    p.fromBufferAttribute(pos, k);
    if (p.x < inX) continue;
    const t = gapTo(p, a.seat, down) - 0.03;
    if (!Number.isFinite(t) || t >= soft) continue;
    const lift = soft * Math.exp(t / soft - 1) - t;
    pos.setY(k, pos.getY(k) + lift);
    pos.setY(k + per, pos.getY(k + per) + lift);
  }
  g.computeVertexNormals();
  shade(g, (q) => occl(q.y - a.seatTop, 0.8, 0.2));
  kit.add('knit', g, { proj: { density: 0.22 }, color: '#e9dcc2', cast: true });
}
