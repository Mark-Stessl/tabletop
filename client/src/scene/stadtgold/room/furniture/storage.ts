// Storage along the side walls: the walnut game shelf (its top follows the roof slope) filled with
// board-game boxes and books, the snack & drink counter with its treats, and the retro mini fridge
// with a little radio on top. Every builder works in its own frame: facing +z, floor at y = 0.

import * as THREE from 'three';
import { Kit, box, cyl, lathe, rbox, rng, sphere, type V3 } from '../../../room/kit';
import { type GlowSpot, bookStack, books, jarCandle } from '../../../room/props';
import { contactBlob } from '../../../room/soft';
import { roundSlab, taperRod } from './helpers';
import { COLORS, FAB_UV, WOOD_UV, WOOD_UV_Y, WOOD_UV_Z } from './materials';
import { BOX_ATLAS, BOX_DESIGNS } from './textures';

// ---- board-game boxes ------------------------------------------------------------------------

/** Remap a BoxGeometry's uvs onto the box-art atlas: top = cover art, sides = title band. */
function gameBoxGeometry(w: number, h: number, d: number, design: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const { w: AW, h: AH, top, side } = BOX_ATLAS;
  const u0 = ((design % BOX_DESIGNS) * top + 2) / AW;
  const du = (top - 4) / AW;
  // canvas rows -> v (CanvasTexture flips y)
  const topV: [number, number] = [1 - (top - 2) / AH, 1 - 2 / AH];
  const sideV: [number, number] = [1 - (top + side - 3) / AH, 1 - (top + 3) / AH];
  // face order: +x, -x, +y, -y, +z, -z (4 vertices each)
  for (let f = 0; f < 6; f++) {
    const [v0, v1] = f === 2 ? topV : sideV;
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, u0 + uv.getX(i) * du, v0 + uv.getY(i) * (v1 - v0));
    }
  }
  return g;
}

/** A board-game box lying flat (cover up), base at y = 0. */
function gameBox(kit: Kit, w: number, h: number, d: number, design: number, p: V3, rotY = 0) {
  kit.within(p, rotY, () => {
    kit.add('boxArt', gameBoxGeometry(w, h - 0.04, d, design), { p: [0, h / 2, 0] });
    // the lid's lip: a hairline shadow a little below the top
    kit.add('boxArt', box(w + 0.03, 0.06, d + 0.03), { p: [0, h * 0.62, 0], color: '#5a4a3a', uv: 0 });
  });
}

/** A stack of flat boxes, returns the stack height. */
function boxStack(kit: Kit, seed: number, sizes: [number, number, number][], at: V3) {
  const r = rng(seed);
  let y = 0;
  for (const [w, h, d] of sizes) {
    gameBox(kit, w, h, d, Math.floor(r() * BOX_DESIGNS), [at[0] + (r() - 0.5) * 0.4, at[1] + y, at[2] + (r() - 0.5) * 0.3], (r() - 0.5) * 0.08);
    y += h;
  }
  return y;
}

/** Boxes standing on edge like books (side band facing +z), first box's left side at x = 0. */
function standingBoxes(kit: Kit, seed: number, count: number, h: number, d: number) {
  const r = rng(seed);
  let x = 0;
  for (let i = 0; i < count; i++) {
    const t = 1.2 + r() * 1;
    const hh = h * (0.85 + r() * 0.15);
    // a lying box turned up: its cover faces sideways, the title band faces the room
    kit.within([x + t / 2, 0, 0], 0, () => {
      kit.add('boxArt', gameBoxGeometry(hh, t, d, Math.floor(r() * BOX_DESIGNS)), { r: [0, 0, Math.PI / 2], p: [0, hh / 2, 0] });
    });
    x += t + 0.03;
  }
  return x;
}

// ---- game shelf ------------------------------------------------------------------------------

/**
 * Walnut game shelf: `hBack` tall at the wall, `hFront` at the front (its top follows the roof
 * slope), two columns, three fixed shelves and a wedge-shaped top compartment.
 */
export function buildGameShelf(kit: Kit, glows: GlowSpot[], toWorld: (p: V3) => V3, W: number, D: number, hBack: number, hFront: number) {
  const t = 0.6;
  const b = 0.08;
  const plinth = 2;
  // side panels (trapezoids), shape u = -z so the back is at u = +D/2
  const sideShape = new THREE.Shape();
  sideShape.moveTo(D / 2 - b, b);
  sideShape.lineTo(-D / 2 + b, b);
  sideShape.lineTo(-D / 2 + b, hFront - b);
  sideShape.lineTo(D / 2 - b, hBack - b);
  sideShape.closePath();
  for (const s of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(sideShape, { depth: t - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2 });
    g.translate(0, 0, -(t - 2 * b) / 2);
    g.rotateY(Math.PI / 2);
    kit.add('walnut', g, { p: [s * (W / 2 - t / 2), 0, 0], proj: WOOD_UV_Y, cast: true });
    contactBlob(kit, [s * (W / 2 - t / 2), 0.03, 0], 2, D + 1.2);
  }
  const iw = W - 2 * t; // inner width
  // slanted top board between the sides, its top flush with the side panels' top edge
  const rise = hFront - hBack;
  const slant = Math.hypot(D, rise);
  const ang = Math.atan2(rise, D);
  const nrm = new THREE.Vector3(0, Math.cos(ang), -Math.sin(ang));
  const mid = new THREE.Vector3(0, (hBack + hFront) / 2, 0).addScaledVector(nrm, -t / 2);
  kit.add('walnut', rbox(iw + 0.02, t, slant, 0.1, 2), { p: [mid.x, mid.y, mid.z], r: [-ang, 0, 0], proj: WOOD_UV, cast: true });
  // back panel (up to the top board's underside at the back)
  const backH = hBack - t * 0.8; // tucks just under the slanted top
  kit.add('walnut', box(iw + 0.02, backH, 0.3), { p: [0, backH / 2, -D / 2 + 0.15], proj: WOOD_UV, color: '#c9b3a0' });
  // recessed plinth and bottom board
  kit.add('walnut', box(iw, plinth, 0.6), { p: [0, plinth / 2, D / 2 - 0.9], proj: WOOD_UV, color: '#8f7a68' });
  // fixed shelves (top surfaces at these heights) and a centre divider in each compartment
  const levels = [plinth + t, 10.2, 17.8, 25.4];
  for (const y of levels) kit.add('walnut', rbox(iw + 0.02, t, D - 0.32, 0.08, 1), { p: [0, y - t / 2, 0.16], proj: WOOD_UV });
  for (let k = 0; k < 3; k++) {
    const y0 = levels[k];
    const y1 = levels[k + 1] - t;
    kit.add('walnut', rbox(t, y1 - y0 + 0.02, D - 0.32, 0.08, 1), { p: [0, (y0 + y1) / 2, 0.16], proj: WOOD_UV_Y });
  }
  for (let x = -W / 2 + 2; x <= W / 2 - 2; x += 4) contactBlob(kit, [x, 0.03, D / 2 - 1.4], 5, 4);

  // ---- contents ----
  const cw = iw / 2 - t / 2; // compartment width
  const L = -iw / 2; // left inner face
  const R = t / 2; // right column starts here
  const zMid = 0.3;
  const ch = (k: number) => levels[k + 1] - t - levels[k]; // clear height
  // bottom left: three big game boxes stacked
  boxStack(kit, 3, [[cw - 1.4, 2.4, D - 2.2], [cw - 1.8, 2.1, D - 2.6], [cw - 2.6, 1.8, D - 3.2]], [L + cw / 2, levels[0], zMid]);
  // bottom right: knitted basket with a rolled blanket peeking out
  const bw = cw - 1.6;
  const bh = ch(0) * 0.68;
  kit.within([R + cw / 2, levels[0], zMid], 0, () => {
    kit.add('knit', rbox(bw, bh, D - 2.6, 0.7, 3), { p: [0, bh / 2, 0], proj: { density: 0.22 }, color: '#d9c7a6' });
    kit.add('knit', rbox(bw + 0.3, 0.7, D - 2.3, 0.33, 2), { p: [0, bh - 0.2, 0], proj: { density: 0.22 }, color: '#c9b48e' });
    kit.add('fabric', cyl(1.6, 1.6, bw - 2.4, 20), { p: [0, bh + 0.2, -0.8], r: [0, 0, Math.PI / 2], proj: FAB_UV, color: COLORS.sage });
  });
  // middle left: books
  kit.within([L + 0.2, levels[1], zMid], 0, () => books(kit, 11, 8, ch(1) - 0.6, D - 3));
  // middle right: boxes on edge + a small flat stack
  kit.within([R + 0.2, levels[1], zMid], 0, () => standingBoxes(kit, 13, 3, ch(1) - 0.5, D - 2.6));
  boxStack(kit, 17, [[5.2, 1.5, 5.2], [4.6, 1.3, 4.6]], [R + cw - 3.4, levels[1], zMid + 0.4]);
  // upper left: square boxes and a jar candle
  boxStack(kit, 19, [[7.8, 1.7, 7.8], [7.2, 1.6, 7.2], [6.2, 1.4, 6.2]], [L + 4.6, levels[2], zMid]);
  const cl: V3 = [L + cw - 2.2, levels[2], 2.4];
  kit.within([0, 0, 0], 0, () => jarCandle(kit, [], cl));
  glows.push({ p: toWorld([cl[0], cl[1] + 2, cl[2]]), size: 3.2, color: '#ffb35a' });
  // upper right: books and a lying stack
  kit.within([R + 0.2, levels[2], zMid], 0, () => books(kit, 23, 4, ch(2) - 0.8, D - 3));
  kit.within([R + cw - 2.6, levels[2], zMid], 0, () => bookStack(kit, 29, 3, 4.4, 6));
  // top wedge (low at the back): lying books and a small pot towards the front
  kit.within([-iw / 4, levels[3], 1.6], -0.08, () => bookStack(kit, 31, 3, 6.4, 5));
  kit.within([iw / 4 + 1, levels[3], 2.4], 0, () => smallPotPlant(kit, 37));
}

/** Little glazed pot with a few round leaves (pilea), base at y = 0. */
function smallPotPlant(kit: Kit, seed: number) {
  const r = rng(seed);
  kit.add('ceramic', lathe([[0, 0], [1.2, 0], [1.4, 2.2], [1.3, 2.2], [1.2, 0.2], [0, 0.2]], 18), { color: '#efe7da' });
  kit.add('matte', cyl(1.2, 1.2, 0.08, 14), { p: [0, 1.95, 0], color: '#3b2a1c' });
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2;
    const len = 1.6 + r() * 1.6;
    const tilt = 0.25 + r() * 0.5;
    const tip: V3 = [Math.cos(a) * Math.sin(tilt) * len, 2 + Math.cos(tilt) * len, Math.sin(a) * Math.sin(tilt) * len];
    taperRod(kit, 'leaf', [Math.cos(a) * 0.2, 1.95, Math.sin(a) * 0.2], tip, 0.06, 0.05, { color: '#5b7a3a' }, 4);
    kit.add('leaf', cyl(0.8 + r() * 0.3, 0.8 + r() * 0.3, 0.06, 14), {
      p: tip,
      r: [Math.sin(a) * tilt * 0.8, 0, -Math.cos(a) * tilt * 0.8],
      color: r() > 0.5 ? '#5b8a3a' : '#4a7a33',
    });
  }
}

// ---- snack & drink counter -------------------------------------------------------------------

/** Walnut cabinet (W x H x D) with a light oak top, two doors and a drawer row; treats on top. */
export function buildCounter(kit: Kit, glows: GlowSpot[], toWorld: (p: V3) => V3, W: number, D: number, H: number) {
  const topT = 1;
  const kick = 2.6;
  const cH = H - topT;
  // carcass, kick plinth, light top with a small overhang
  kit.add('walnut', rbox(W - 0.4, cH - kick, D - 0.6, 0.3, 2), { p: [0, kick + (cH - kick) / 2, -0.3], proj: WOOD_UV, cast: true });
  kit.add('walnut', box(W - 1.6, kick, D - 1.8), { p: [0, kick / 2, -0.6], proj: WOOD_UV, color: '#7d6a5a' });
  kit.add('oak', roundSlab(W, D, topT, 0.8, 0.25, 6), { p: [0, cH, 0], proj: WOOD_UV, color: '#f6e9d6', cast: true });
  // fronts: drawer row + two doors, slightly proud, with brass knobs
  const fz = D / 2 - 0.6 + 0.1;
  const drawerH = 4.6;
  const gap = 0.18;
  const fw = (W - 0.4 - 3 * gap) / 2;
  for (const s of [-1, 1]) {
    const x = s * (fw / 2 + gap / 2);
    kit.add('walnut', rbox(fw, drawerH - gap, 0.5, 0.12, 2), { p: [x, cH - gap - drawerH / 2, fz], proj: WOOD_UV });
    const dh = cH - drawerH - kick - 2 * gap;
    kit.add('walnut', rbox(fw, dh, 0.5, 0.12, 2), { p: [x, kick + gap + dh / 2, fz], proj: WOOD_UV_Y });
    // door panel groove
    kit.add('walnut', box(fw - 2.4, dh - 2.4, 0.06), { p: [x, kick + gap + dh / 2, fz + 0.27], proj: WOOD_UV_Y, color: '#6f5a48' });
    kit.add('brass', sphere(0.35, 10, 8), { p: [x, cH - gap - drawerH / 2, fz + 0.5], s: [1, 1, 0.8] });
    kit.add('brass', sphere(0.35, 10, 8), { p: [x - s * (fw / 2 - 1.2), kick + gap + dh - 2.2, fz + 0.5], s: [1, 1, 0.8] });
  }
  for (let x = -W / 2 + 2; x <= W / 2 - 2; x += 4) contactBlob(kit, [x, 0.03, D / 2 - 1.6], 5, 4);
  contactBlob(kit, [0, 0.025, -0.6], W, D);

  const y = H; // counter top
  // popcorn bowl
  kit.within([-W / 2 + 7, y, 1.5], 0, () => {
    kit.add('ceramic', lathe([[0, 0], [1.6, 0], [1.7, 0.2], [3.2, 1.6], [3.4, 2.2], [3.2, 2.2], [3.0, 1.7], [1.5, 0.45], [0, 0.45]], 28), {
      color: COLORS.terracotta,
      cast: true,
    });
    kit.add('ceramic', lathe([[0, 0.44], [1.5, 0.44], [3.0, 1.72], [3.2, 2.21], [3.18, 2.22]], 28), { color: '#f3eadb' });
    // a heap of popcorn: a mound filling the bowl, puffy kernels on it
    const mound = (rad: number) => 2.5 - 0.6 * (rad / 2.9) ** 2;
    kit.add('matte', lathe([[0, mound(0)], [1, mound(1)], [2, mound(2)], [2.9, mound(2.9)], [2.95, 1.6]], 24), { color: '#f1e4c2' });
    const r = rng(43);
    for (let i = 0; i < 80; i++) {
      const a = r() * Math.PI * 2;
      const rad = Math.sqrt(r()) * 2.6;
      const py = mound(rad) + 0.05 + r() * 0.25;
      kit.add('matte', sphere(0.34 + r() * 0.12, 6, 5), {
        p: [Math.cos(a) * rad, py, Math.sin(a) * rad],
        s: [1, 0.8 + r() * 0.3, 1.1],
        r: [r() * 3, r() * 3, 0],
        color: r() > 0.25 ? '#f6ecd2' : '#e8c56a',
      });
    }
  });
  // three tumblers, one with juice
  const glass = (x: number, z: number, fill: number) =>
    kit.within([x, y, z], 0, () => {
      kit.add('glass', lathe([[0, 0], [1.0, 0], [1.1, 3.4], [1.0, 3.4], [0.92, 0.3], [0, 0.3]], 20));
      if (fill > 0) kit.add('bottle', cyl(0.94, 0.9, fill, 20), { p: [0, 0.3 + fill / 2, 0], color: '#e8a23a' });
    });
  glass(-1.5, 3.4, 1.8);
  glass(1.2, 4.2, 0);
  glass(1.6, 1.6, 0);
  // cookie jar: glass with a walnut lid, cookies stacked inside
  kit.within([5.8, y, -2.8], 0, () => {
    kit.add('glass', lathe([[0, 0], [2.0, 0], [2.1, 0.3], [2.1, 5.0], [1.7, 5.4], [1.7, 5.7], [1.55, 5.7], [1.55, 5.4], [1.95, 5.0], [1.95, 0.3], [0, 0.3]], 24));
    kit.add('walnut', cyl(1.75, 1.75, 0.6, 24), { p: [0, 6.0, 0], proj: WOOD_UV });
    kit.add('walnut', sphere(0.5, 12, 8), { p: [0, 6.5, 0], proj: WOOD_UV });
    const r = rng(47);
    for (let i = 0; i < 9; i++) {
      kit.add('matte', cyl(1.05, 1.05, 0.38, 16), {
        p: [(r() - 0.5) * 1.2, 0.5 + i * 0.42, (r() - 0.5) * 1.2],
        r: [(r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5],
        color: i % 3 ? '#b07a3e' : '#8a5a2e',
      });
    }
  });
  // drinks bottle (neutral cream label) and a small stack of coasters
  kit.within([11, y, 1.8], 0, () => {
    kit.add(
      'bottle',
      lathe([[0, 0], [1.3, 0], [1.4, 0.2], [1.4, 5.6], [1.25, 6.4], [0.5, 7.4], [0.45, 8.8], [0.52, 9.0], [0.45, 9.2], [0, 9.2]], 24),
      { color: '#6f8a4a', cast: true },
    );
    kit.add('matte', cyl(1.43, 1.43, 2.6, 24, true), { p: [0, 3.2, 0], color: '#efe5d2' });
    kit.add('matte', cyl(1.44, 1.44, 0.5, 24, true), { p: [0, 3.2, 0], color: COLORS.mustard });
    kit.add('black', cyl(0.5, 0.5, 0.6, 12), { p: [0, 9.3, 0], color: '#6b4a33' });
  });
  kit.within([14.2, y, 3.6], 0.3, () => {
    for (let i = 0; i < 4; i++) kit.add('oak', cyl(1.1, 1.1, 0.2, 16), { p: [(i % 2) * 0.12, 0.1 + i * 0.2, 0], proj: WOOD_UV, color: '#e8d6bb' });
  });
  // jar candle towards the back corner
  const c: V3 = [-W / 2 + 3, y, -4];
  jarCandle(kit, [], c);
  glows.push({ p: toWorld([c[0], c[1] + 2, c[2]]), size: 3.2, color: '#ffb35a' });
}

// ---- retro mini fridge -----------------------------------------------------------------------

/** Cream retro mini fridge (W x H x D) on chrome feet, with a small radio on top. */
export function buildFridge(kit: Kit, W: number, D: number, H: number) {
  const feet = 1.1;
  const bodyH = H - feet;
  const cream = '#efe3c8';
  kit.add('enamel', rbox(W, bodyH, D - 0.6, 2.2, 5), { p: [0, feet + bodyH / 2, -0.3], color: cream, cast: true });
  // door: rounded slab on the front with a seam, chrome handle on the right
  kit.add('enamel', rbox(W - 0.6, bodyH - 1.4, 1.2, 1.9, 5), { p: [0, feet + bodyH / 2, D / 2 - 0.9], color: '#f3e9d2', cast: true });
  const hx = W / 2 - 1.6;
  kit.add('metal', rbox(0.7, 7, 0.5, 0.25, 2), { p: [hx, feet + bodyH * 0.62, D / 2 + 0.75] });
  for (const dy of [-3.2, 3.2]) kit.add('metal', box(0.5, 0.5, 1.0), { p: [hx, feet + bodyH * 0.62 + dy, D / 2 + 0.1] });
  // little chrome badge (no brand) and a vent grille at the bottom
  kit.add('metal', rbox(4, 0.8, 0.2, 0.3, 2), { p: [0, feet + bodyH - 3.2, D / 2 - 0.2] });
  for (let i = 0; i < 4; i++) kit.add('black', box(W - 6, 0.18, 0.1), { p: [0, feet + 0.9 + i * 0.45, D / 2 - 0.25], color: '#3a332c' });
  // chrome feet
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      kit.add('metal', cyl(0.7, 0.55, feet + 0.2, 12), { p: [sx * (W / 2 - 1.8), (feet + 0.2) / 2, sz * (D / 2 - 2.2)] });
      contactBlob(kit, [sx * (W / 2 - 1.8), 0.03, sz * (D / 2 - 2.2)], 2.4, 2.4);
    }
  contactBlob(kit, [0, 0.025, 0], W + 1, D + 1);

  // small cream radio on top, slightly turned
  kit.within([-1, H, 1.5], 0.2, () => {
    kit.add('enamel', rbox(9, 5, 3.6, 0.9, 3), { p: [0, 2.7, 0], color: '#d9c7a6', cast: true });
    kit.add('radioFace', new THREE.PlaneGeometry(6.8, 3.0), { p: [0, 2.7, 1.84] });
    kit.add('walnut', rbox(9.2, 0.4, 3.8, 0.15, 2), { p: [0, 0.2, 0], proj: WOOD_UV_Z });
    kit.add('brass', cyl(0.45, 0.45, 0.4, 14), { p: [2.6, 2.4, 1.95], r: [Math.PI / 2, 0, 0] });
    kit.add('metal', cyl(0.06, 0.06, 6, 6), { p: [3.6, 7.6, -1], r: [0, 0, -0.35] });
    contactBlob(kit, [0, 0.02, 0], 10, 4.6);
  });
}
