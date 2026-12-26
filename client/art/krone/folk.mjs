// The six houses as low-poly heroes, the grey guard of the free lands and the holy guards of shrine and throne. `bake.mjs` turns them into the game's file.
// Parts the game moves: hind, shin, foot, fore, elbow, hand, tail and tip (dragon), arm and armlow (shoulder and elbow of the weapon arm), off and offlow (the other arm), guard (shield), weapon (turns in the fist), limb0, limb1, cord0, cord1 and shaft (the elf's bow, string and arrow), leg0, leg1, wing0, wing1 (dragon, Himmelsgarde), fold0, fold1 (the dragon's wing from the elbow on), neck, head and jaw (dragon).
import * as T from 'three';
import { Poly, V, mix, lerp, turn, frame, oval, grow } from './poly.mjs';
const { sin, cos, PI, hypot, abs, max, min } = Math;
const GOLD = '#d9a13b', STEEL = '#8f9aa6', DARKSTEEL = '#5f6974', LEATHER = '#7a4a2a', DARK = '#4a2d1b';

/* ── people ── */
const BODY = {
  torso: [[0.88, 0.16, 0.115], [1.0, 0.158, 0.112], [1.1, 0.143, 0.102], [1.23, 0.175, 0.122], [1.36, 0.212, 0.138], [1.46, 0.205, 0.122, -0.006], [1.535, 0.125, 0.086, -0.012], [1.57, 0.064, 0.064, -0.012]],
  hip: 0.092, hipY: 0.94,
  knee: [[-0.145, 0.52, 0.035], [0.155, 0.52, 0.06]],
  ankle: [[-0.185, 0.1, -0.035], [0.2, 0.1, 0.02]],
  aim: [-0.38, 0.32],
  shoulder: [0.222, 1.465],
  elbow: [[-0.345, 1.215, -0.02], [0.345, 1.215, -0.02]],
  wrist: [[-0.405, 0.99, 0.105], [0.4, 0.99, 0.11]],
  grip: [[-0.35, -0.75, 0.55], [0.1, 0.1, 1]],
  head: [0, 1.745, 0.015], size: 0.142, tilt: [0.03, 0.1, 0],
  arm: 1, leg: 1, hand: 1, foot: 1,
};
// [y, front z, (x z) × 4, back z] in half-head units
const HEAD = [
  [-1.02, 0.56, [0.17, 0.53], [0.25, 0.3], [0.22, 0.12], [0.12, 0.04], 0.02],
  [-0.86, 0.75, [0.23, 0.7], [0.43, 0.38], [0.44, 0.05], [0.26, -0.18], -0.24],
  [-0.52, 0.8, [0.27, 0.73], [0.56, 0.4], [0.61, -0.05], [0.4, -0.45], -0.55],
  [-0.2, 0.8, [0.3, 0.73], [0.65, 0.42], [0.67, -0.05], [0.5, -0.55], -0.75],
  [0.06, 0.74, [0.33, 0.65], [0.66, 0.41], [0.7, -0.05], [0.56, -0.62], -0.86],
  [0.24, 0.87, [0.35, 0.8], [0.68, 0.43], [0.72, -0.06], [0.58, -0.66], -0.9],
  [0.56, 0.8, [0.34, 0.72], [0.64, 0.37], [0.7, -0.1], [0.56, -0.66], -0.9],
  [0.86, 0.46, [0.25, 0.41], [0.46, 0.2], [0.5, -0.13], [0.4, -0.52], -0.66],
  [0.98, 0.1, [0.1, 0.08], [0.18, 0.0], [0.2, -0.13], [0.15, -0.25], -0.3],
];
const headRing = ([y, f, a, b, c, d, k], { jaw = 1, wide = 1, brow = 0, long = 1 } = {}) => {
  const j = y < -0.4 ? jaw : y < 0 ? mix(jaw, 1, 0.5) : 1, z = abs(y - 0.24) < 0.01 ? brow : 0;
  const half = [a, b, c, d].map(([x, q], i) => [x * wide * j, y * long, q + (i < 1 ? z : 0)]);
  return [[0, y * long, f + z], ...half, [0, y * long, k], ...half.map(([x, yy, q]) => [-x, yy, q]).reverse()];
};
export const headRings = (o) => HEAD.map((r) => headRing(r, o));

function face(m, o) {
  const { skin, eye = '#4a90d9', brows = '#5c3d22', stern = 0.5, nose = 1, wideNose = 1, ears = 'round', white = '#f3efe6', mouth = '#8e4f3c', wide = 1, eyeSize = 1, shadow } = o;
  const R = headRings(o);
  m.loft(R, skin, { vary: 0.035 });
  const under = shadow || new T.Color(skin).multiplyScalar(0.82).getStyle();
  // nose: a clean wedge
  const w = 0.125 * wideNose, z = 0.8 + (o.brow || 0) * 0.5;
  const top = [[-0.055, 0.17, z + 0.02], [0.055, 0.17, z + 0.02], [0.05, 0.17, z - 0.12], [-0.05, 0.17, z - 0.12]], tip = [[-w * 0.62, -0.17, z + 0.29 * nose], [w * 0.62, -0.17, z + 0.29 * nose], [w * 1.25, -0.2, z - 0.06], [-w * 1.25, -0.2, z - 0.06]], base = [[-w * 0.4, -0.27, z + 0.17 * nose], [w * 0.4, -0.27, z + 0.17 * nose], [w * 1.1, -0.29, z - 0.06], [-w * 1.1, -0.29, z - 0.06]];
  m.loft([base, tip, top], (i) => (i ? skin : under), { vary: 0.03 });
  for (const k of [-1, 1]) {
    m.within(turn([k * 0.305 * wide, 0.055, 0.695], [0, k * 0.3, 0]), () => {
      const s = eyeSize, sl = stern * 0.045 * k;
      // almond, iris, lid and brow are flat pieces laid on the face
      const almond = [[-0.145, -0.01 + sl * 0], [-0.07, -0.062], [0.07, -0.062], [0.145, -0.005], [0.085, 0.062], [-0.085, 0.062]].map(([x, y]) => [x * s, y * s]);
      m.plate(almond, 0.02, white, { vary: 0 });
      const iris = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * PI * 2 + PI / 8; return [cos(a) * 0.066 * s - k * 0.012, max(-0.058, min(0.06, sin(a) * 0.075)) * s]; });
      m.plate(iris, 0.032, eye, { vary: 0 });
      m.plate(iris.map(([x, y]) => [(x + k * 0.012) * 0.5 - k * 0.012, y * 0.5]), 0.04, '#17110f', { vary: 0 });
      m.plate([[-0.16, 0.05], [0.16, 0.05], [0.13, 0.085], [-0.13, 0.085]].map(([x, y]) => [x * s, y * s]), 0.05, under, { vary: 0 });
    });
    const inY = 0.2 - stern * 0.05, outY = 0.25 + stern * 0.05;
    m.tube([[k * 0.09 * wide, inY, 0.88 + (o.brow || 0)], [k * 0.34 * wide, outY + 0.03, 0.82 + (o.brow || 0)], [k * 0.53 * wide, outY - 0.03, 0.6 + (o.brow || 0) * 0.5]], [[0.045, 0.05], [0.05, 0.05], [0.02, 0.02]], brows, { n: 4, ref: [0, 1, 0] });
    if (ears === 'round') m.plate([[-0.1, -0.16], [0.06, -0.2], [0.13, 0.08], [0.04, 0.17], [-0.1, 0.1]], 0.07, skin, { inset: 0.12 }), 0;
  }
  if (mouth) m.block([0, -0.5, 0.79], [0.17, 0.02, 0.025], mouth, { vary: 0 });
}
function ears(m, skin, kind, wide = 1) {
  for (const k of [-1, 1]) {
    if (kind === 'round') m.within(turn([k * 0.71 * wide, -0.02, -0.03], [0, k * (PI / 2 - 0.35), 0]), () => m.plate([[-0.09, -0.17], [0.05, -0.2], [0.12, 0.06], [0.05, 0.17], [-0.09, 0.12]].map(([x, y]) => [-k * x, y]), 0.07, skin, { inset: 0.15 }));
    if (kind === 'elf') m.tube([[k * 0.62, -0.05, 0.0], [k * 0.8, 0.1, -0.12], [k * 1.1, 0.42, -0.36]], [[0.12, 0.06], [0.1, 0.045], [0.012, 0.01]], skin, { n: 4, phase: 0 });
    if (kind === 'orc') m.tube([[k * 0.6, 0.0, 0.05], [k * 0.95, 0.08, -0.08], [k * 1.42, 0.3, -0.28]], [[0.2, 0.09], [0.16, 0.06], [0.012, 0.01]], skin, { n: 4, phase: 0 });
  }
}
function fist(m, at, skin, s = 1) {
  m.within(at.clone().scale(new T.Vector3(s, s, s)), () => {
    m.block([0, 0, -0.026], [0.03, 0.044, 0.03], skin, { bevel: 0.35 });
    for (let i = 0; i < 4; i++) m.block([0, (i - 1.5) * 0.0215, 0.018], [0.036 - abs(i - 1.5) * 0.002, 0.0102, 0.024], skin, { bevel: 0.3, vary: 0.04 });
    m.block([-0.03, 0.022, 0.006], [0.013, 0.014, 0.034], skin, { rot: [0.5, 0, 0], bevel: 0.35 });
  });
}
function foot(m, [x, , z], yaw, color, sole, s = 1, top = 0.13) {
  m.within(turn([x, 0, z], [0, yaw, 0], s), () => {
    const cut = (q, w, h, y0) => [[-w, y0, q], [w, y0, q], [w * 1.04, h * 0.45, q], [w * 0.62, h, q], [-w * 0.62, h, q], [-w * 1.04, h * 0.45, q]];
    m.loft([cut(-0.075, 0.036, 0.09, 0.02), cut(-0.05, 0.05, top, 0.016), cut(0.045, 0.054, top * 0.98, 0.016), cut(0.12, 0.06, 0.088, 0.016), cut(0.18, 0.054, 0.064, 0.016), cut(0.215, 0.034, 0.045, 0.02)], color);
    const S = (y, t) => [[0.034 + t, y, -0.082 - t], [0.056 + t, y, -0.04], [0.056 + t, y, 0.05], [0.066 + t, y, 0.12], [0.058 + t, y, 0.185], [0.034, y, 0.225 + t], [-0.034, y, 0.225 + t], [-0.058 - t, y, 0.185], [-0.066 - t, y, 0.12], [-0.056 - t, y, 0.05], [-0.056 - t, y, -0.04], [-0.034 - t, y, -0.082 - t]];
    m.loft([S(0, 0), S(0.022, 0.002)], sole);
  });
}

// the clothed body every person shares; returns the joints that gear hangs on
export function person(m, spec) {
  const b = { ...BODY, ...spec }, c = { skin: '#d9a07c', tunic: LEATHER, under: '#3f6b3a', hose: '#4b3d33', boots: '#6d4226', sole: '#33210f', ...spec.colors };
  const rings = b.torso.map(([y, rx, rz, cz = 0]) => oval(y, rx, rz, { cz }));
  m.loft(rings, (i) => (i >= rings.length - 2 && c.collar !== undefined ? c.collar || c.skin : c.tunic));
  const [, neck] = [0, b.torso.at(-1)];
  m.tube([[0, neck[0] - 0.05, neck[3] || 0], [b.head[0] * 0.6, b.head[1] - b.size * 0.55, mix(neck[3] || 0, b.head[2], 0.55)]], [neck[1] * 0.98, neck[1] * 0.88], c.neck || c.skin, { n: 8 });
  // legs and boots
  [-1, 1].forEach((k, i) => m.as('leg' + i, () => {
    const kn = b.knee[i], an = b.ankle[i], L = b.leg;
    m.tube([[k * b.hip * 0.9, b.hipY + 0.03, 0], [mix(k * b.hip, kn[0], 0.35), mix(b.hipY, kn[1], 0.4), mix(0, kn[2], 0.4) + 0.012], kn, [mix(kn[0], an[0], 0.35), mix(kn[1], an[1], 0.35), mix(kn[2], an[2], 0.35) - 0.018], an], [[0.092 * L, 0.108 * L], [0.09 * L, 0.102 * L], [0.062 * L, 0.066 * L], [0.064 * L, 0.07 * L], [0.044 * L, 0.048 * L]], c.hose, { n: 7 });
    if (c.boots) {
      const top = b.bootTop ?? 0.4, t = (top - an[1]) / (kn[1] - an[1]), at = lerp(an, kn, t), mid = lerp(an, kn, t * 0.55);
      m.tube([[at[0], at[1], at[2] - 0.008], [mid[0], mid[1], mid[2] - 0.016], [an[0], an[1] - 0.01, an[2]]], [[0.078 * L, 0.084 * L], [0.073 * L, 0.08 * L], [0.055 * L, 0.06 * L]], c.boots, { n: 8 });
      foot(m, an, b.aim[i], c.boots, c.sole, b.foot);
    }
  }));
  // arms
  const swings = b.weapon ?? 0;
  const grips = [-1, 1].map((k, i) => {
    // both arms bend in the shoulder and in the elbow, unless they hold one hilt together
    const upper = b.both || i === swings ? 'arm' : 'off', lower = b.both ? 'arm' : upper + 'low';
    m.part = upper;
    if (!b.both) { m.grips[upper] = [k * b.shoulder[0], b.shoulder[1], 0]; m.grips[lower] = b.elbow[i]; }
    const [sx, sy] = b.shoulder, el = b.elbow[i], wr = b.wrist[i], A = b.arm;
    const up = [[k * sx * 0.62, sy + 0.012, -0.006], [k * sx, sy, -0.006], lerp([k * sx, sy, -0.006], el, 0.55), el];
    m.tube(up, [[0.07 * A, 0.082 * A], [0.082 * A, 0.09 * A], [0.064 * A, 0.07 * A], [0.05 * A, 0.054 * A]], (r) => (r < 2 ? c.sleeve || c.tunic : c.arm || c.sleeve || c.tunic), { n: 7 });
    m.part = lower;
    if (!b.both) m.orb(el, 0.052 * A, c.arm || c.sleeve || c.tunic, { n: 7, rows: 4 });
    m.tube([lerp(el, up[2], 0.12), lerp(el, wr, 0.3), lerp(el, wr, 0.72), wr], [[0.05 * A, 0.053 * A], [0.054 * A, 0.057 * A], [0.042 * A, 0.044 * A], [0.032 * A, 0.036 * A]], c.fore || c.skin, { n: 7 });
    const f = V(wr).sub(V(el)).normalize(), at = V(wr).addScaledVector(f, 0.062 * b.hand).toArray(), a = b.grip[i];
    const g = frame(at, a, f.toArray());
    if (k > 0) g.multiply(new T.Matrix4().makeScale(-1, 1, 1));
    if (c.glove !== null) fist(m, g, c.glove || c.skin, b.hand);
    return frame(at, a, f.toArray());
  });
  m.part = 'body';
  return { b, c, rings, grips, neck };
}
// a band of cloth or metal that follows the body between two heights
function band(m, torso, y0, y1, t, color, { t1 = t, rows = 1, ...o } = {}) {
  const at = (y) => { let i = 0; while (i < torso.length - 2 && torso[i + 1][0] < y) i++; const u = (y - torso[i][0]) / (torso[i + 1][0] - torso[i][0]); return [0, 1, 2, 3].map((j) => mix(torso[i][j] || 0, torso[i + 1][j] || 0, u)); };
  const ys = [y0, ...torso.map((r) => r[0]).filter((y) => y > y0 + 0.015 && y < y1 - 0.015), y1];
  const R = ys.map((y, i) => { const [, rx, rz, cz] = at(y), g = mix(t, t1, i / (ys.length - 1)); return oval(y, rx + g, rz + g, { cz }); });
  m.loft(R, color, o);
  return R;
}
// a skirt with flat panels; alternate corners stand out a little
function skirt(m, y0, r0, y1, r1, color, { n = 12, pleat = 0.02, hem, inside = '#2a1c14', zig = 0, ...o } = {}) {
  const ring = (y, [rx, rz], p, z = 0) => oval(y, rx, rz, { n }).map(([x, yy, q], k) => { const s = 1 + (k % 2 ? p : -p); return [x * s, yy - (k % 2 ? z : 0), q * s]; });
  const R = [ring(y0, r0, 0), ring(mix(y0, y1, 0.45), lerp(r0, r1, 0.5), pleat * 0.6), ring(y1, r1, pleat, zig)];
  m.loft(R, color, { capA: false, capB: inside, ...o });
  if (hem) m.loft([grow(ring(y1 + 0.03, lerp(r0, r1, 0.94), pleat, zig), 0.004), grow(ring(y1 - 0.004, r1, pleat, zig), 0.006)], hem, { capA: false, capB: inside });
  return R;
}
// a layered shoulder plate
function pauldron(m, k, at, r, color, trim, { lames = 2, mat = 'metal', tilt = 0.5 } = {}) {
  for (let q = lames; q >= 0; q--) m.within(turn([at[0] + k * q * 0.022, at[1] - q * 0.045, at[2]], [0, 0, -k * tilt], [k, 1, 1]), () => {
    const s = 1 - (lames - q) * 0.0 - q * 0.03, ring = (y, f) => oval(y, r[0] * f * s, r[2] * f * s, { n: 8, p: 0.95, a0: 0.5 });
    m.loft([ring(-0.012, 1.0), ring(0.02, 1.04), ring(r[1] * 0.62, 0.78), ring(r[1], 0.34)], color, { mat });
    if (trim) m.loft([ring(-0.02, 1.04), ring(0.006, 1.085)], trim, { mat: 'gold' });
  });
}
function bracer(m, el, wr, color, { a = 0.18, b = 0.94, r = 1, straps, mat = 'matte', cuff } = {}) {
  const P = [a, mix(a, b, 0.45), b].map((t) => lerp(el, wr, t));
  m.tube(P, [[0.063 * r, 0.066 * r], [0.058 * r, 0.061 * r], [0.045 * r, 0.048 * r]], color, { n: 7, mat });
  for (const t of straps || []) m.tube([lerp(el, wr, t - 0.045), lerp(el, wr, t + 0.045)], [mix(0.069, 0.051, t) * r], cuff || DARK, { n: 7 });
}
function buckle(m, y, z, s = 1, color = '#b9bdc2') {
  m.within(turn([0, y, z], [0, 0, 0], s), () => {
    const o = 0.036, i = 0.021;
    for (const [c, h] of [[[0, i + 0.007, 0], [o, 0.008, 0.009]], [[0, -i - 0.007, 0], [o, 0.008, 0.009]], [[i + 0.007, 0, 0], [0.008, o, 0.009]], [[-i - 0.007, 0, 0], [0.008, o, 0.009]]]) m.block(c, h, color, { mat: 'metal' });
    m.block([0.006, 0, 0.008], [0.026, 0.005, 0.005], color, { mat: 'metal' });
  });
}
const crownShape = (s) => [[-1, -0.6], [1, -0.6], [1.15, 0.6], [0.52, 0.02], [0, 0.95], [-0.52, 0.02], [-1.15, 0.6]].map(([x, y]) => [x * s, y * s]);
function blade(m, y0, y1, w, t, color = '#c9d0d6') {
  const cut = (y, k) => [[-w * k, y, 0], [0, y, t * k], [w * k, y, 0], [0, y, -t * k]];
  m.loft([cut(y0, 1), cut(mix(y0, y1, 0.82), 0.82), cut(y1, 0.03)], (i, k) => (k % 2 ? '#dfe5ea' : color), { mat: 'metal', vary: 0.03 });
}
const wedge = (m, pts, r, color, o) => m.tube(pts, r, color, { n: 4, phase: 0, ...o });

/* ── Menschen ── */
export function knight(pose = {}, { blue = '#2f5fae', deep = '#24467f', trim: GOLD = '#d9a13b', helm = false } = {}) {
  const m = new Poly(), hair = '#8a5a2c', skin = '#dba07a';
  const { b, grips } = person(m, { colors: { tunic: '#6c747d', sleeve: '#6c747d', arm: '#6c747d', fore: '#6c747d', hose: '#545b64', boots: '#7b8590', sole: '#2e2a28', glove: '#6a4329', skin, collar: '#59616a' }, bootTop: 0.42, grip: [[-0.5, -0.8, 0.32], [0.15, 1, 0.1]], wrist: [[-0.42, 0.995, 0.1], [0.36, 1.03, 0.17]], ...pose });
  const TT = b.torso;
  // breastplate with a crease down the middle
  const keel = (R, d) => R.map((r) => r.map((p, k) => (k === 0 ? [p[0], p[1], p[2] + d] : p)));
  const R = [1.12, 1.23, 1.36, 1.455, 1.505].map((y, i) => oval(y, [0.166, 0.198, 0.232, 0.214, 0.17][i], [0.124, 0.146, 0.164, 0.142, 0.112][i], { cz: [0, 0, 0, -0.004, -0.008][i] }));
  m.loft(keel(R, 0.014), STEEL, { mat: 'metal' });
  m.loft([oval(1.5, 0.175, 0.116, { cz: -0.008 }), oval(1.522, 0.16, 0.108, { cz: -0.008 })], GOLD, { mat: 'gold' });
  m.within(turn([0, 1.555, -0.01]), () => m.loft([oval(-0.05, 0.13, 0.115, { n: 8 }), oval(0.0, 0.098, 0.094, { n: 8 }), oval(0.05, 0.092, 0.092, { n: 8 }), oval(0.05, 0.08, 0.08, { n: 8 })], STEEL, { mat: 'metal', capB: '#30353b' }));
  // coat: blue skirt under two steel tassets, a crest hanging in front
  skirt(m, 1.12, [0.17, 0.128], 0.6, [0.235, 0.2], blue, { hem: GOLD, inside: deep });
  for (const k of [-1, 1]) m.within(turn([k * 0.135, 1.0, 0.108], [0.22, k * 0.62, k * -0.05]), () => m.plate([[-0.062, 0.09], [0.062, 0.09], [0.072, -0.06], [0, -0.125], [-0.072, -0.06]], 0.018, STEEL, { mat: 'metal', inset: 0.12, dome: 0.018, edge: DARKSTEEL }));
  m.within(turn([0, 0.825, 0.188], [-0.13, 0, 0]), () => {
    m.plate([[-0.072, 0.24], [0.072, 0.24], [0.092, -0.17], [0, -0.265], [-0.092, -0.17]], 0.014, GOLD);
    m.plate([[-0.06, 0.24], [0.06, 0.24], [0.078, -0.161], [0, -0.244], [-0.078, -0.161]], 0.022, '#e8e2d2');
    m.within(turn([0, 0.0, 0.012]), () => m.plate(crownShape(0.043), 0.012, GOLD, { mat: 'gold', vary: 0.02 }));
  });
  band(m, [[1.06, 0.168, 0.128], [1.13, 0.166, 0.126]], 1.065, 1.125, 0.012, DARK);
  buckle(m, 1.095, 0.147, 1.05, GOLD);
  m.block([-0.142, 1.03, 0.085], [0.036, 0.045, 0.024], LEATHER, { rot: [0, -0.75, 0] }).block([-0.145, 1.055, 0.09], [0.039, 0.02, 0.027], DARK, { rot: [0, -0.75, 0] });
  for (const k of [-1, 1]) pauldron(m, k, [k * 0.232, 1.488, -0.006], [0.115, 0.098, 0.12], STEEL, GOLD);
  b.elbow.forEach((e, i) => m.as(i ? 'offlow' : 'armlow', () => {
    bracer(m, e, b.wrist[i], STEEL, { mat: 'metal', r: 1.08, a: 0.22 });
    m.tube([lerp(e, b.wrist[i], 0.86), lerp(e, b.wrist[i], 0.99)], [0.06, 0.066], GOLD, { n: 7, mat: 'gold' });
    m.orb(e, [0.066, 0.062, 0.07], DARKSTEEL, { mat: 'metal', n: 6, rows: 3 });
  }));
  b.knee.forEach((k, i) => m.as('leg' + i, () => {
    m.within(turn([k[0], k[1], k[2] + 0.05], [0, b.aim[i] * 0.6, 0]), () => m.plate([[-0.058, 0.03], [0, 0.085], [0.058, 0.03], [0.046, -0.06], [0, -0.09], [-0.046, -0.06]], 0.03, STEEL, { mat: 'metal', inset: 0.2, dome: 0.03, edge: GOLD }));
  }));
  // cloak with a broad collar, held by two brooches
  m.cape([[1.585, 0.115, 0.108, 1.7, 0], [1.56, 0.2, 0.15, 1.75, 0, -0.005], [1.515, 0.33, 0.185, 1.72, 0.01, -0.01], [1.36, 0.345, 0.2, 1.38, 0.03, -0.01], [0.95, 0.32, 0.225, 1.25, 0.06, -0.01], [0.5, 0.36, 0.28, 1.2, 0.08, -0.01], [0.09, 0.42, 0.33, 1.18, 0.1, -0.01]], (i) => (i === 5 ? blue : blue), deep);
  for (const k of [-1, 1]) m.within(turn([k * 0.125, 1.515, 0.122], [-0.35, k * 0.45, 0]), () => m.plate(Array.from({ length: 6 }, (_, i) => [cos((i / 6) * PI * 2) * 0.034, sin((i / 6) * PI * 2) * 0.034]), 0.02, GOLD, { mat: 'gold', dome: 0.014 }));
  m.tube([[-0.12, 1.505, 0.14], [0, 1.468, 0.168], [0.12, 1.505, 0.14]], [0.009], GOLD, { n: 4, mat: 'gold' });
  // head: short hair, trimmed beard, plain gold crown
  m.within(turn(b.head, b.tilt, b.size), () => {
    face(m, { skin, eye: '#3f8fe0', brows: '#6b431f', stern: 0.55, ears: '' });
    ears(m, skin, 'round');
    beard(m, hair, { long: 0.32, width: 0.9 });
    shortHair(m, hair, 1, helm);
    if (helm) {
      const H = (y, r) => oval(y, 0.86 * r, 1.02 * r, { n: 10, cz: -0.04, p: 0.95 });
      m.loft([H(0.3, 1.02), H(0.6, 1), H(0.95, 0.8), H(1.22, 0.4), H(1.3, 0.08)], STEEL, { mat: 'metal', capA: '#2a2d31' });
      m.loft([H(0.26, 1.42), H(0.36, 1.08), H(0.3, 1.02)], DARKSTEEL, { mat: 'metal', capA: false, capB: false });
      return;
    }
    const ring = (y, t, up) => headRings()[5].map(([x, , z], k) => [x * (1.13 + t), y + (up && k % 2 === 0 ? 0.24 : 0), z * (1.12 + t) - 0.03]);
    m.loft([ring(0.42, 0), ring(0.56, 0.01), ring(0.66, 0.04, true), ring(0.6, -0.04), ring(0.42, -0.05)], GOLD, { mat: 'gold', capA: false, capB: false });
    m.within(turn([0, 0.53, 1.0]), () => m.plate([[0, 0.085], [0.062, 0], [0, -0.085], [-0.062, 0]], 0.06, '#3f8fe0', { dome: 0.03 }));
  });
  // longsword held low, shield on the other arm
  m.as('weapon', () => m.within(m.hold(grips[0]), () => {
    m.tube([[0, -0.075, 0], [0, 0.06, 0]], [0.0145], DARK, { n: 6 });
    m.orb([0, -0.1, 0], [0.027, 0.03, 0.02], GOLD, { mat: 'gold', n: 6, rows: 3 });
    m.block([0, 0.075, 0], [0.105, 0.015, 0.018], GOLD, { mat: 'gold', top: [0.92, 1] });
    for (const k of [-1, 1]) m.orb([k * 0.108, 0.082, 0], 0.018, GOLD, { mat: 'gold', n: 5, rows: 3 });
    blade(m, 0.085, 0.82, 0.035, 0.012);
  }));
  m.as('guard', () => m.hold(grips[1]) && m.within(frame([0.43, 0.965, 0.235], [0.02, 1, -0.06], [0.42, 0.05, 1]), () => {
    const S = (k) => [[-0.2, 0.25], [0, 0.285], [0.2, 0.25], [0.205, 0.02], [0.14, -0.2], [0, -0.36], [-0.14, -0.2], [-0.205, 0.02]].map(([x, y]) => [x * k, (y + 0.03) * k - 0.03]);
    m.plate(S(1), 0.036, GOLD, { edge: GOLD, mat: 'gold' });
    m.within(turn([0, 0, 0.018]), () => {
      const q = S(0.88), g = { vary: 0.03 };
      const c = [0, -0.02];
      m.plate([q[0], q[1], c, q[7]], 0.012, blue, g); m.plate([q[1], q[2], q[3], c], 0.012, '#e8e2d2', g);
      m.plate([q[7], c, q[5], q[6]], 0.012, '#e8e2d2', g); m.plate([c, q[3], q[4], q[5]], 0.012, blue, g);
      m.within(turn([0, 0.0, 0.012]), () => m.plate(crownShape(0.095), 0.03, GOLD, { mat: 'gold', dome: 0.016 }));
    });
    m.within(turn([0, 0, -0.022]), () => m.plate(S(0.9), 0.01, '#6b4226'));
  }));
  return m;
}
export const sentry = () => knight({}, { blue: '#6a665c', deep: '#3d3a34', trim: '#94774a', helm: true });
// a beard grown from the lower rings of the head
function beard(m, color, { long = 0.3, width = 1, wide = 1, jaw = 1, sideburn = 0.02 } = {}) {
  const R = headRings({ wide, jaw });
  const shell = (i, t, dy = 0) => R[i].map(([x, y, z], k) => [x * (1 + t), y + dy, z > 0 ? z * (1 + t) : z]);
  // front half only: indices 0..3 and 7..9, closed behind by the cheeks
  const front = (r) => [r[7], r[8], r[9], r[0], r[1], r[2], r[3]];
  const cheek = front(shell(3, 0.05, -0.04)).map(([x, y, z], k) => [x, k === 3 ? -0.62 : k === 2 || k === 4 ? -0.36 : k === 0 || k === 6 ? sideburn : -0.1, z + 0.02]);
  const jawl = front(shell(2, 0.13)).map(([x, y, z], k) => [x, k === 3 ? -0.66 : y - 0.06, z + 0.04]);
  const chin = front(shell(1, 0.22)).map(([x, y, z]) => [x * width, y - 0.05, z + 0.06]);
  const tip = front(shell(0, 0.0)).map(([x, y, z], k) => [x * width * 0.62, y - 0.02 - long * (1 - abs(k - 3) * 0.2), z + 0.1]);
  m.loft([tip, chin, jawl, cheek].map((r) => [...r, ...[...r].reverse().map(([x, y, z]) => [x * 0.86, y, z - 0.22])]), color, {});
  // moustache in two wedges
  for (const k of [-1, 1]) wedge(m, [[k * 0.02, -0.33, 0.93], [k * 0.2, -0.38, 0.88], [k * 0.36, -0.62, 0.72]], [[0.07, 0.07], [0.075, 0.06], [0.02, 0.02]], color, { ref: [0, 1, 0] });
}
function shortHair(m, color, wide = 1, helm = false) {
  const R = headRings({ wide });
  const g = (i, t, dy = 0) => R[i].map(([x, y, z], k) => [x * (1 + t), y + dy, z * (1 + t) - 0.02]);
  // under a helmet only the fringe at the neck and the temples shows
  if (helm) return m.loft([g(2, 0.03, 0.02), g(3, 0.05), g(4, 0.04)].map((r) => { const h = [2, 3, 4, 5, 6, 7, 8].map((k) => [r[k][0], min(r[k][1], 0.32), r[k][2]]); return [...h, ...[...h].reverse().map(([x, y, z]) => [x * 0.8, y, z * 0.8])]; }), color);
  // back and sides
  const back = (r) => [r[2], r[3], r[4], r[5], r[6], r[7], r[8]];
  m.loft([g(3, 0.06, 0.02), g(4, 0.1), g(5, 0.12), g(6, 0.13)].map((r, i) => { const h = back(r); if (i < 2) h[0] = [h[1][0] * 1.0, h[0][1], h[1][2] + 0.12], h[6] = [h[5][0], h[6][1], h[5][2] + 0.12]; return [...h, ...[...h].reverse().map(([x, y, z]) => [x * 0.8, y, z * 0.8])]; }), color);
  m.loft([g(6, 0.13, -0.08), g(7, 0.26, 0.04), g(8, 0.3, 0.14)], color);
  // swept locks over the brow
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.24; wedge(m, [[x * 0.6, 1.02, 0.12], [x * 0.95, 0.92, 0.62], [x * 1.15 + 0.05, 0.6, 0.86]], [[0.17, 0.1], [0.16, 0.09], [0.05, 0.03]], color, { ref: [0, 1, 0] }); }
}

/* ── Elfen ── */
export function elf() {
  const m = new Poly(), green = '#3c8a54', deep = '#24583a', pale = '#7fb765', hair = '#e2bd62', skin = '#e6b48f', br = '#7b4d2b';
  const { b, grips } = person(m, { torso: BODY.torso.map(([y, rx, rz, cz]) => [y + (y > 1.2 ? 0.02 : 0), rx * 0.9, rz * 0.92, cz]), shoulder: [0.2, 1.475], arm: 0.86, leg: 0.88, hand: 0.92, elbow: [[-0.315, 1.225, -0.03], [0.345, 1.26, 0.06]], wrist: [[-0.375, 1.02, 0.11], [0.46, 1.17, 0.27]], grip: [[0.35, -0.55, 0.75], [0.04, 1, 0.05]], head: [0, 1.765, 0.01], size: 0.136, tilt: [0, 0.2, 0], weapon: 1, bootTop: 0.56, colors: { tunic: deep, sleeve: '#e4dcc4', arm: '#e4dcc4', fore: '#e4dcc4', hose: '#57604a', boots: br, sole: '#38230f', skin, collar: deep } });
  // jerkin in three rows of pointed leaves
  band(m, b.torso, 1.1, 1.5, 0.012, green);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) {
    const y = 1.44 - r * 0.095, a = ((k + (r % 2) / 2) / 10) * PI * 2, w = [0.196, 0.186, 0.165, 0.15][r], d = [0.13, 0.13, 0.12, 0.112][r];
    m.within(frame([sin(a) * (w + 0.012), y, cos(a) * (d + 0.012)], [sin(a) * -0.16, 1, cos(a) * -0.16], [sin(a), 0, cos(a)]), () => m.plate([[0, 0.05], [0.05, 0.022], [0.052, -0.035], [0, -0.092], [-0.052, -0.035], [-0.05, 0.022]], 0.013, (k + r) % 3 ? green : pale, { dome: 0.012, edge: deep }));
  }
  // coat tails: broad leaves over a dark skirt
  skirt(m, 1.12, [0.152, 0.112], 0.74, [0.195, 0.17], deep, {});
  for (let l = 0; l < 2; l++) for (let k = 0; k < 8; k++) {
    const a = ((k + l / 2) / 8) * PI * 2, L = l ? 0.42 : 0.33;
    m.within(frame([sin(a) * 0.166, 1.1, cos(a) * 0.128], [sin(a) * -0.2, 1, cos(a) * -0.19], [sin(a), 0, cos(a)]), () => {
      m.plate([[-0.045, 0.02], [0.045, 0.02], [0.085, -L * 0.55], [0, -L], [-0.085, -L * 0.55]], 0.012, l ? green : pale, { dome: 0.014, edge: GOLD });
    });
  }
  band(m, [[1.07, 0.16, 0.12], [1.13, 0.158, 0.118]], 1.075, 1.13, 0.024, br);
  m.within(turn([0, 1.1, 0.15]), () => m.plate([[0, 0.045], [0.034, 0.005], [0, -0.045], [-0.034, 0.005]], 0.02, GOLD, { mat: 'gold', dome: 0.016 }));
  // strap of the quiver
  m.tube([[-0.16, 1.51, 0.07], [-0.07, 1.41, 0.185], [0.06, 1.27, 0.18], [0.185, 1.13, 0.085]], [[0.022, 0.014]], br, { n: 4, phase: 0.5 });
  // hood folded back on the shoulders
  const hoodR = (y, rx, rz, cz) => oval(y, rx, rz, { n: 10, cz });
  m.loft([hoodR(1.475, 0.2, 0.135, -0.01), hoodR(1.53, 0.185, 0.14, -0.02), hoodR(1.585, 0.12, 0.118, -0.025), hoodR(1.57, 0.085, 0.085, -0.015)], green, { capB: deep });
  m.loft([hoodR(1.4, 0.06, 0.03, -0.165), hoodR(1.48, 0.12, 0.06, -0.17), hoodR(1.56, 0.11, 0.065, -0.135), hoodR(1.6, 0.07, 0.03, -0.12)], green);
  m.within(turn([0, 1.5, 0.137], [-0.3, 0, 0]), () => m.plate([[0, 0.05], [0.032, 0.008], [0, -0.042], [-0.032, 0.008]], 0.02, GOLD, { mat: 'gold', dome: 0.014 }));
  // shoulder plates: a dome that stands clear of the arm, with three leaves laid over it
  for (const k of [-1, 1]) {
    pauldron(m, k, [k * 0.222, 1.494, -0.004], [0.112, 0.094, 0.118], deep, GOLD, { lames: 1, tilt: 0.5 });
    for (const a of [-0.95, 0.95, 0]) m.within(turn([k * 0.215, 1.5, -0.004], [0, k * (PI / 2) - k * a, 0]), () => m.within(turn([0, 0.05, 0.075], [-0.72, 0, 0]), () => m.plate([[0, 0.085], [0.044, 0.02], [0.036, -0.05], [0, -0.105], [-0.036, -0.05], [-0.044, 0.02]], 0.014, a ? green : pale, { dome: 0.014, edge: GOLD })));
  }
  m.cape([[1.535, 0.17, 0.142, 1.75, 0, -0.01], [1.47, 0.235, 0.165, 1.5, 0.01, -0.01], [1.2, 0.235, 0.18, 1.2, 0.05, -0.01], [0.7, 0.28, 0.24, 1.15, 0.08, -0.01], [0.2, 0.34, 0.3, 1.12, 0.1, -0.01]], green, deep, { hem: (k) => (k % 2 ? 0 : 0.07) });
  b.elbow.forEach((e, i) => m.as(i ? 'armlow' : 'offlow', () => bracer(m, e, b.wrist[i], br, { r: 0.9, a: 0.2, straps: [0.35, 0.75], cuff: DARK })));
  b.knee.forEach((k, i) => m.as('leg' + i, () => { for (const t of [0.24, 0.5]) m.tube([lerp(k, b.ankle[i], t), lerp(k, b.ankle[i], t + 0.08)], [[0.076, 0.083], [0.075, 0.082]], DARK, { n: 8 }); }));
  m.grips.head = [0, 1.62, -0.01];
  m.as('head', () => m.within(turn(b.head, b.tilt, b.size), () => {
    face(m, { skin, jaw: 0.86, eye: '#35a86b', brows: '#b98a3a', stern: 0.35, nose: 0.85, wideNose: 0.85, ears: '', mouth: '#a45f50' });
    ears(m, skin, 'elf');
    longHair(m, hair);
    m.tube([[-0.8, 0.44, -0.1], [-0.6, 0.47, 0.5], [0, 0.38, 0.95], [0.6, 0.47, 0.5], [0.8, 0.44, -0.1]], [[0.035, 0.04]], GOLD, { n: 4, mat: 'gold', ref: [0, 1, 0] });
    m.within(turn([0, 0.42, 0.98]), () => m.plate([[0, 0.17], [0.075, 0.02], [0, -0.1], [-0.075, 0.02]], 0.05, '#4fd08a', { dome: 0.04, edge: GOLD }));
  }));
  // quiver
  m.within(frame([-0.05, 1.3, -0.255], [-0.38, 1, 0.02], [0, 0, -1]), () => {
    m.tube([[0, -0.24, 0], [0, 0.2, 0]], [0.038, 0.054], br, { n: 7 });
    for (const y of [-0.2, 0.17]) m.tube([[0, y - 0.014, 0], [0, y + 0.014, 0]], [0.05 + (y + 0.2) * 0.028], GOLD, { n: 7, mat: 'gold' });
    for (let i = 0; i < 4; i++) { const x = cos(i * 1.57 + 0.4) * 0.026, z = sin(i * 1.57 + 0.4) * 0.026; m.tube([[x, 0.1, z], [x * 1.2, 0.33, z * 1.2]], [0.0055], '#caa56a', { n: 4 }); for (const r of [0, PI / 2]) m.within(turn([x * 1.2, 0.3, z * 1.2], [0, r, 0]), () => m.plate([[0, -0.05], [0.02, -0.03], [0.02, 0.03], [0, 0.05], [-0.02, 0.03], [-0.02, -0.03]], 0.004, i % 2 ? '#f0ead8' : pale)); }
  });
  // the bow stands upright and looks straight ahead. Its limbs bend and the two halves of the string follow the hand.
  const grip = turn(new T.Vector3().setFromMatrixPosition(grips[1]).toArray()), on = (at) => grip.clone().multiply(turn(at));
  m.as('weapon', () => m.within(m.hold(grip), () => {
    for (const k of [-1, 1]) { m.tube([[0, 0, 0], [0, k * 0.1, 0.027], [0, k * 0.15, 0.036]], [[0.013, 0.02], [0.014, 0.022], [0.014, 0.022]], '#8a5429', { n: 5 }); m.tube([[0, k * 0.1, 0.03], [0, k * 0.14, 0.036]], [0.021, 0.021], GOLD, { n: 5, mat: 'gold' }); }
    m.tube([[0, -0.05, 0.005], [0, 0.05, 0.005]], [0.018], DARK, { n: 6 });
  }));
  [-1, 1].forEach((k, i) => {
    m.as('limb' + i, () => { m.hold(on([0, k * 0.13, 0.035])); m.within(grip, () => m.tube([[0, k * 0.12, 0.033], [0, k * 0.34, 0.01], [0, k * 0.54, -0.085], [0, k * 0.66, -0.1], [0, k * 0.73, -0.06]], [[0.014, 0.022], [0.013, 0.018], [0.01, 0.013], [0.009, 0.011], [0.005, 0.005]], '#8a5429', { n: 5 })); });
    m.as('cord' + i, () => m.within(m.hold(on([0, k * 0.63, -0.108])), () => m.tube([[0, 0, 0], [0, k * -0.63, 0]], [[0.0034, 0.0034]], '#f3ecd6', { n: 3 })));
  });
  m.as('shaft', () => m.within(m.hold(grips[0]), () => { m.tube([[0, -0.2, 0], [0, 0.42, 0]], [0.0055], '#caa56a', { n: 4 }); m.spike([0, 0.41, 0], [0, 0.49, 0], 0.016, '#c9d0d6', { mat: 'metal' }); for (const r of [0, PI / 2]) m.within(turn([0, -0.17, 0], [0, r, 0]), () => m.plate([[0, -0.05], [0.02, -0.04], [0.02, 0.02], [0, 0.045], [-0.02, 0.02], [-0.02, -0.04]], 0.004, pale)); }));
  return m;
}
function longHair(m, color) {
  const R = headRings(), g = (i, t, dy = 0) => R[i].map(([x, y, z]) => [x * (1 + t), y + dy, z * (1 + t) - 0.02]);
  m.loft([g(6, 0.13, -0.04), g(7, 0.26, 0.05), g(8, 0.3, 0.14)], color);
  const rows = [[0.62, 0.84, 1.02], [0.1, 0.86, 1.04], [-0.6, 0.86, 1.02], [-1.3, 0.8, 0.98], [-1.95, 0.6, 0.86]];
  const arc = rows.map(([y, rx, rz], r) => Array.from({ length: 11 }, (_, k) => { const a = ((k / 10) * 2 - 1) * (1.75 - r * 0.08), d = k % 2 ? 1.04 : 0.95; return [sin(a) * rx * d, y - (r === 4 && k % 2 ? 0.25 : 0), -cos(a) * rz * d - 0.08]; }));
  m.loft(arc.map((r) => [...r, ...[...r].reverse().map(([x, y, z]) => [x * 0.82, y, z * 0.82])]), color);
  for (const k of [-1, 1]) {
    wedge(m, [[k * 0.02, 1.04, 0.3], [k * 0.34, 0.86, 0.72], [k * 0.7, 0.42, 0.5], [k * 0.82, -0.1, 0.16]], [[0.12, 0.09], [0.16, 0.09], [0.13, 0.08], [0.05, 0.04]], color, { ref: [0, 1, 0] });
    for (let i = 0; i < 7; i++) m.orb([k * 0.74, -0.06 - i * 0.2, 0.3], [0.1 - i * 0.004, 0.13, 0.09], color, { n: 5, rows: 2, a0: i % 2 ? 0.5 : 0 });
    m.spike([k * 0.74, -1.42, 0.3], [k * 0.74, -1.72, 0.3], 0.08, color); m.orb([k * 0.74, -1.4, 0.3], [0.09, 0.05, 0.09], GOLD, { n: 5, rows: 2, mat: 'gold' });
  }
}

/* ── Zwerge ── */
export function dwarf() {
  const m = new Poly(), iron = '#78818b', orange = '#c9601f', skin = '#d8946c', amber = '#c07a24';
  const torso = [[0.5, 0.235, 0.18], [0.62, 0.25, 0.2, 0.01], [0.74, 0.255, 0.215, 0.015], [0.88, 0.27, 0.2, 0.005], [1.0, 0.265, 0.172], [1.08, 0.18, 0.125, -0.01], [1.12, 0.09, 0.09, -0.005]];
  const { b, grips } = person(m, { torso, hip: 0.125, hipY: 0.52, knee: [[-0.18, 0.32, 0.04], [0.19, 0.32, 0.06]], ankle: [[-0.2, 0.1, -0.03], [0.215, 0.1, 0.0]], aim: [-0.35, 0.35], bootTop: 0.27, shoulder: [0.275, 1.0], elbow: [[-0.42, 0.79, 0.0], [0.42, 0.79, -0.01]], wrist: [[-0.44, 0.66, 0.2], [0.44, 0.62, 0.14]], grip: [[-0.1, 1, 0.12], [0.1, 0.1, 1]], arm: 1.3, leg: 1.22, hand: 1.25, foot: 1.2, head: [0, 1.255, 0.045], size: 0.168, tilt: [0.03, 0.08, 0], colors: { tunic: '#5b6068', sleeve: '#5b6068', arm: '#5b6068', hose: '#4b3b2e', boots: '#6a4126', skin, collar: '#4d525a', fore: '#5b6068', glove: '#6a4228' } });
  const R = [0.74, 0.88, 1.0, 1.06].map((y, i) => oval(y, [0.278, 0.294, 0.288, 0.215][i], [0.24, 0.226, 0.196, 0.15][i], { cz: 0.004 }));
  m.loft(R, iron, { mat: 'metal' });
  m.loft([oval(0.87, 0.3, 0.232, { cz: 0.006 }), oval(0.895, 0.302, 0.23, { cz: 0.006 })], GOLD, { mat: 'gold' });
  skirt(m, 0.7, [0.27, 0.225], 0.36, [0.3, 0.262], '#5b6068', { zig: 0.02, inside: '#241a14' });
  for (let k = 0; k < 7; k++) { const a = ((k - 3) / 7) * PI * 2; m.within(frame([sin(a) * 0.282, 0.7, 0.008 + cos(a) * 0.238], [sin(a) * -0.13, 1, cos(a) * -0.13], [sin(a), 0, cos(a)]), () => { m.plate([[-0.092, 0.02], [0.092, 0.02], [0.1, -0.22], [0, -0.262], [-0.1, -0.22]], 0.018, k % 2 ? '#8e5420' : amber, { dome: 0.012, edge: DARK }); for (const x of [-0.05, 0.05]) m.orb([x, -0.17, 0.014], 0.013, GOLD, { mat: 'gold', n: 5, rows: 2 }); }); }
  band(m, [[0.67, 0.285, 0.24, 0.012], [0.75, 0.285, 0.24, 0.012]], 0.675, 0.745, 0.014, DARK);
  buckle(m, 0.71, 0.275, 1.6, GOLD);
  for (const k of [-1, 1]) pauldron(m, k, [k * 0.295, 1.02, 0], [0.142, 0.118, 0.15], iron, GOLD, { tilt: 0.42 });
  b.elbow.forEach((e, i) => { m.part = i ? 'offlow' : 'armlow'; bracer(m, e, b.wrist[i], '#6a4228', { r: 1.32, a: 0.12 }); for (const t of [0.2, 0.86]) m.tube([lerp(e, b.wrist[i], t - 0.07), lerp(e, b.wrist[i], t + 0.07)], [mix(0.094, 0.073, t)], GOLD, { n: 7, mat: 'gold' }); m.part = 'body'; });
  b.ankle.forEach((a, i) => m.as('leg' + i, () => m.within(turn([a[0], 0, a[2]], [0, b.aim[i], 0], 1.2), () => { const cut = (q, w, h) => [[-w, 0.024, q], [w, 0.024, q], [w, h * 0.5, q], [w * 0.6, h, q], [-w * 0.6, h, q], [-w, h * 0.5, q]]; m.loft([cut(0.125, 0.067, 0.1), cut(0.18, 0.061, 0.076), cut(0.222, 0.04, 0.054)], iron, { mat: 'metal' }); })));
  b.knee.forEach((k, i) => m.as('leg' + i, () => m.within(turn([k[0], 0.285, k[2] - 0.012]), () => m.fur(0.02, 0.085, 0.092, 0.098, ['#cbb58c', '#b89f74'], { n: 9, flare: 0.02 }))));
  m.within(turn([0, 1.12, -0.03], [0.25, 0, 0]), () => m.fur(0.03, 0.15, 0.13, 0.12, ['#8b6844', '#a07c54', '#75553a'], { n: 13, flare: 0.075, from: 0.17, to: 0.83 }));
  m.cape([[1.11, 0.15, 0.13, 1.8, 0, -0.02], [1.08, 0.3, 0.2, 1.55, 0.01, -0.01], [0.95, 0.38, 0.235, 1.4, 0.02, -0.01], [0.6, 0.37, 0.28, 1.25, 0.06, -0.01], [0.14, 0.42, 0.34, 1.2, 0.09, -0.01]], '#9c4a16', '#5a2a0e');
  m.within(turn(b.head, b.tilt, b.size), () => {
    face(m, { skin, wide: 1.08, jaw: 1.15, eye: '#6b4a24', brows: orange, stern: 0.7, nose: 1.15, wideNose: 1.75, ears: '', mouth: null });
    // great beard: a broad wedge with a braid on either side
    const row = (y, w, z, d, p = 0) => [[-w, y + p, z - d], [-w * 0.62, y, z - d * 0.2], [-w * 0.25, y - p, z + 0.03], [0, y - p * 1.6, z + 0.08], [w * 0.25, y - p, z + 0.03], [w * 0.62, y, z - d * 0.2], [w, y + p, z - d], [w * 0.5, y, z - d - 0.12], [-w * 0.5, y, z - d - 0.12]];
    m.loft([row(-2.35, 0.1, 0.95, 0.1), row(-1.95, 0.4, 1.02, 0.2, 0.06), row(-1.3, 0.62, 1.05, 0.38, 0.05), row(-0.75, 0.78, 0.98, 0.62), row(-0.42, 0.78, 0.86, 0.74, 0.1), row(-0.05, 0.8, 0.55, 0.62, 0.18)].map((r, i) => (i === 5 ? r.map(([x, y, z], k) => [x, k === 3 ? -0.42 : k === 2 || k === 4 ? -0.4 : y, k > 1 && k < 5 ? 0.82 : z]) : r)), (i, k) => ['#c9601f', '#d97128', '#b9531a'][(i + k) % 3]);
    for (const k of [-1, 1]) {
      wedge(m, [[k * 0.03, -0.36, 1.06], [k * 0.3, -0.4, 1.04], [k * 0.56, -0.68, 0.94], [k * 0.62, -1.0, 0.98]], [[0.12, 0.12], [0.14, 0.12], [0.1, 0.1], [0.05, 0.05]], '#dd7a30', { ref: [0, 1, 0] });
      for (let i = 0; i < 4; i++) m.orb([k * 0.63, -1.08 - i * 0.22, 1.0], [0.12 - i * 0.008, 0.14, 0.11], '#dd7a30', { n: 5, rows: 2, a0: i % 2 ? 0.5 : 0 });
      m.orb([k * 0.63, -1.0, 1.0], [0.14, 0.06, 0.13], GOLD, { n: 6, rows: 2, mat: 'gold' }); m.orb([k * 0.63, -1.88, 1.0], [0.12, 0.06, 0.11], GOLD, { n: 6, rows: 2, mat: 'gold' }); m.spike([k * 0.63, -1.9, 1.0], [k * 0.62, -2.15, 1.0], 0.09, '#dd7a30');
      wedge(m, [[k * 0.8, 0.3, 0.15], [k * 0.92, -0.1, 0.1], [k * 0.88, -0.7, 0.05]], [[0.13, 0.16], [0.14, 0.17], [0.03, 0.03]], orange);
    }
    // round iron helm with a nose guard
    const H = (y, r, z = 1) => oval(y, 0.88 * r, 1.03 * r * z, { n: 10, cz: -0.04, p: 0.95 });
    m.loft([H(0.32, 1), H(0.62, 0.99), H(0.95, 0.82), H(1.2, 0.45), H(1.28, 0.1)], iron, { mat: 'metal', capA: '#2a2d31' });
    m.loft([grow(H(0.3, 1), 0.05), grow(H(0.5, 1), 0.06)], GOLD, { mat: 'gold' });
    m.loft([[[-0.09, -0.12, 1.12], [0.09, -0.12, 1.12], [0.07, -0.12, 1.02], [-0.07, -0.12, 1.02]], [[-0.11, 0.42, 1.1], [0.11, 0.42, 1.1], [0.09, 0.42, 0.98], [-0.09, 0.42, 0.98]]], GOLD, { mat: 'gold' });
    m.tube([[0, 0.45, 0.98], [0, 0.95, 0.82], [0, 1.27, 0.2], [0, 1.24, -0.4], [0, 0.8, -0.95], [0, 0.4, -1.05]], [[0.08, 0.07]], GOLD, { n: 4, mat: 'gold', ref: [1, 0, 0] });
    for (const k of [-1, 1]) { m.tube([[k * 0.84, 0.55, 0], [k * 1.02, 0.6, 0]], [0.2, 0.18], GOLD, { n: 6, mat: 'gold', ref: [0, 1, 0] }); m.tube([[k * 0.95, 0.58, 0], [k * 1.32, 0.68, 0.04], [k * 1.52, 1.02, 0.1], [k * 1.46, 1.42, 0.2]], [0.15, 0.13, 0.09, 0.01], '#e6dabd', { n: 6, ref: [0, 0, 1] }); }
  });
  m.as('weapon', () => m.within(m.hold(grips[0]), () => {
    m.tube([[0, -0.46, 0], [0, 0.62, 0]], [0.021], '#6b4226', { n: 6 });
    m.tube([[0, -0.07, 0], [0, 0.07, 0]], [0.025], DARK, { n: 6 }); m.orb([0, -0.47, 0], 0.036, GOLD, { n: 6, rows: 3, mat: 'gold' });
    m.within(turn([0, 0.62, 0], [0, 0.6, 0]), () => {
      m.block([0, 0, 0], [0.11, 0.075, 0.075], '#5b636c', { mat: 'metal' });
      for (const k of [-1, 1]) { m.block([k * 0.15, 0, 0], [0.055, 0.1, 0.1], iron, { mat: 'metal', bevel: 0.35 }); m.block([k * 0.1, 0, 0], [0.014, 0.088, 0.088], GOLD, { mat: 'gold' }); for (const z of [-1, 1]) m.within(turn([k * 0.035, 0, z * 0.077], [0, z < 0 ? PI : 0, 0]), () => m.plate([[0, 0.045], [0.018, 0], [0, -0.045], [-0.018, 0]], 0.008, '#ffb340', { mat: 'glow' })); }
      m.block([0, 0.085, 0], [0.032, 0.018, 0.032], GOLD, { mat: 'gold' });
    });
  }));
  return m;
}

/* ── Orks ── */
export function orc(pose = {}) {
  const m = new Poly(), skin = '#6f9445', bone = '#e4d8b8', fur = ['#6a4c33', '#7d5c3f', '#573c28'], red = '#b5401d', iron = '#626a73';
  const torso = [[0.9, 0.2, 0.145], [1.0, 0.2, 0.145], [1.1, 0.19, 0.14, 0.005], [1.24, 0.235, 0.158, 0.005], [1.38, 0.29, 0.178, 0.0], [1.49, 0.275, 0.16, -0.012], [1.575, 0.17, 0.12, -0.02], [1.61, 0.1, 0.095, 0.0]];
  const { b, grips } = person(m, { torso, hip: 0.125, knee: [[-0.21, 0.53, 0.06], [0.22, 0.53, 0.08]], ankle: [[-0.255, 0.1, -0.04], [0.27, 0.1, 0.0]], aim: [-0.45, 0.42], shoulder: [0.305, 1.485], elbow: [[-0.475, 1.2, -0.01], [0.48, 1.18, -0.02]], wrist: [[-0.53, 0.98, 0.17], [0.53, 0.9, 0.12]], grip: [[-0.12, 1, 0.12], [0.1, 0.1, 1]], arm: 1.42, leg: 1.24, hand: 1.42, foot: 1.3, bootTop: 0.36, head: [0, 1.695, 0.095], size: 0.152, tilt: [0.1, 0.08, 0], colors: { tunic: skin, sleeve: skin, hose: skin, boots: '#5f3c24', skin, sole: '#2c1b0f' }, ...pose });
  // chest and belly planes
  for (const k of [-1, 1]) m.within(frame([k * 0.105, 1.395, 0.168], [k * 0.02, 1, -0.12], [k * 0.28, 0, 1]), () => m.plate([[-0.1 * k, 0.07], [0.09 * k, 0.085], [0.125 * k, 0.0], [0.05 * k, -0.075], [-0.09 * k, -0.06]].map(([x, y]) => [x, y]), 0.03, skin, { inset: 0.25, dome: 0.018 }));
  for (let i = 0; i < 3; i++) for (const k of [-1, 1]) m.within(turn([k * 0.048, 1.265 - i * 0.068, 0.158 - i * 0.006], [0.05, k * 0.15, 0]), () => m.plate([[-0.04, 0.027], [0.04, 0.027], [0.042, -0.02], [0, -0.031], [-0.042, -0.02]], 0.024, skin, { inset: 0.25 }));
  // belts across the chest
  for (const k of [-1, 1]) m.tube([[k * 0.21, 1.545, 0.055], [k * 0.12, 1.42, 0.19], [0, 1.3, 0.186], [k * -0.13, 1.18, 0.155], [k * -0.2, 1.08, 0.08]], [[0.026, 0.014]], DARK, { n: 4 });
  for (const k of [-1, 1]) m.tube([[k * 0.2, 1.56, -0.06], [0, 1.32, -0.185], [k * -0.19, 1.1, -0.08]], [[0.026, 0.014]], DARK, { n: 4 });
  m.within(turn([0, 1.305, 0.2]), () => m.plate(Array.from({ length: 7 }, (_, i) => [cos((i / 7) * PI * 2) * 0.05, sin((i / 7) * PI * 2) * 0.05]), 0.02, iron, { mat: 'metal', dome: 0.016 }));
  // hide skirt, fur and war cloth
  skirt(m, 1.06, [0.2, 0.152], 0.66, [0.262, 0.215], '#5f3c24', { zig: 0.06, pleat: 0.04 });
  m.fur(1.06, 0.26, 0.205, 0.16, fur, { n: 13, flare: 0.035 });
  band(m, [[1.0, 0.21, 0.16], [1.1, 0.205, 0.155]], 1.015, 1.09, 0.02, '#4b2d1a');
  m.within(turn([0, 0.8, 0.232], [-0.14, 0, 0]), () => m.plate([[-0.075, 0.22], [0.075, 0.22], [0.095, -0.2], [0.05, -0.14], [0.015, -0.27], [-0.03, -0.16], [-0.085, -0.24]], 0.016, red, {}));
  m.within(turn([0, 1.05, 0.19], [0, 0, 0], 0.058), () => skullMask(m, bone));
  // fur on the left shoulder, spiked iron on the right
  for (let q = 0; q < 2; q++) m.within(turn([0.285 + q * 0.03, 1.56 - q * 0.05, -0.01], [0, 0, -0.55]), () => m.fur(0.03, 0.2, 0.07 + q * 0.045, 0.1 + q * 0.04, fur, { n: 11, flare: 0.075 }));
  m.within(turn([0.285, 1.545, -0.01], [0, 0, -0.55]), () => m.loft([oval(0.0, 0.11, 0.14, { n: 8 }), oval(0.05, 0.08, 0.1, { n: 8 }), oval(0.075, 0.03, 0.04, { n: 8 })], fur[0]));
  pauldron(m, -1, [-0.325, 1.505, -0.01], [0.155, 0.13, 0.165], iron, '#464d55', { tilt: 0.45 });
  for (const [x, y, z, l] of [[-0.35, 0.9, 0.1, 0.17], [-0.8, 0.55, 0.32, 0.15], [-0.8, 0.55, -0.36, 0.15]]) { const n = hypot(x, y, z), d = [x / n, y / n, z / n], c = [-0.335, 1.51, -0.01], at = (t) => c.map((v, i) => v + d[i] * t); m.tube([at(0.1), at(0.145)], [0.036, 0.034], '#464d55', { n: 6, mat: 'metal' }); m.spike(at(0.13), at(0.13 + l), 0.028, bone, { n: 5 }); }
  b.elbow.forEach((e, i) => m.as(i ? 'offlow' : 'armlow', () => bracer(m, e, b.wrist[i], '#5f3c24', { r: 1.5, a: 0.2, straps: [0.32, 0.84], cuff: '#3b2414' })));
  b.knee.forEach((k, i) => m.as('leg' + i, () => { m.within(turn([mix(k[0], b.ankle[i][0], 0.28), 0.4, mix(k[2], b.ankle[i][2], 0.28) - 0.012]), () => m.fur(0.03, 0.14, 0.098, 0.106, fur, { n: 10, flare: 0.03 })); for (const t of [0.6, 0.82]) m.tube([lerp(k, b.ankle[i], t), lerp(k, b.ankle[i], t + 0.09)], [[0.1, 0.108], [0.096, 0.104]], '#3b2414', { n: 8 }); }));
  m.within(turn(b.head, b.tilt, b.size), () => {
    face(m, { skin, wide: 1.12, jaw: 1.42, brow: 0.12, eye: '#f0a11e', white: '#f2e2b4', brows: '#4c6a2c', stern: 1.35, nose: 0.62, wideNose: 1.75, ears: '', mouth: '#3a4a1f', eyeSize: 0.92 });
    ears(m, skin, 'orc', 1.1);
    m.loft([[-0.98, 0.5, 0.62], [-0.72, 0.62, 0.72], [-0.52, 0.52, 0.66]].map(([y, w, z]) => [[-w * 0.55, y, z + 0.26], [w * 0.55, y, z + 0.26], [w, y, z - 0.16], [-w, y, z - 0.16]]), skin);
    for (const k of [-1, 1]) { m.tube([[k * 0.33, -0.6, 0.86], [k * 0.4, -0.36, 0.98], [k * 0.37, -0.06, 0.96]], [0.085, 0.07, 0.008], bone, { n: 5 }); m.within(turn([k * 0.47, -0.2, 0.72], [0, k * 0.55, k * 0.12]), () => { m.plate([[-0.03, 0.13], [0.03, 0.13], [0.02, -0.16], [-0.02, -0.12]], 0.05, red, { vary: 0.02 }); }); m.within(turn([k * 0.34, -0.2, 0.8], [0, k * 0.4, k * 0.12]), () => m.plate([[-0.03, 0.1], [0.03, 0.1], [0.02, -0.1], [-0.02, -0.08]], 0.05, red, { vary: 0.02 })); }
    for (const x of [-0.14, 0.14]) m.spike([x, -0.52, 0.92], [x, -0.38, 0.95], 0.045, bone);
    m.tube([[-1.02, -0.02, 0.02], [-1.1, -0.18, 0.02], [-1.02, -0.32, 0.02], [-0.94, -0.18, 0.02], [-1.02, -0.02, 0.02]], [0.026], GOLD, { n: 4, mat: 'gold' });
    // topknot
    m.loft([[0.62, 0.5, -0.12], [0.92, 0.34, -0.22], [1.14, 0.17, -0.3]].map(([y, r, z]) => oval(y, r, r * 1.1, { n: 8, cz: z })), '#2a201b');
    m.tube([[0, 1.1, -0.29], [0, 1.24, -0.34]], [0.2, 0.2], bone, { n: 7 });
    for (const x of [-0.16, 0, 0.16]) wedge(m, [[x * 0.5, 1.2, -0.33], [x, 1.55, -0.5], [x * 1.6, 1.25, -0.98], [x * 1.7, 0.55, -1.15]], [[0.13, 0.13], [0.17, 0.15], [0.13, 0.12], [0.02, 0.02]], x ? '#2a201b' : '#3a2d25');
  });
  m.as('weapon', () => m.within(m.hold(grips[0]), () => {
    m.tube([[0, -0.5, 0], [0, 0.2, 0], [0, 0.86, 0]], [0.023, 0.024, 0.021], '#6b4226', { n: 6 });
    for (const y of [-0.08, 0.0, 0.08, 0.5]) m.tube([[0, y - 0.018, 0], [0, y + 0.018, 0]], [0.029], '#3b2414', { n: 6 });
    m.within(turn([0, 0.7, 0], [0, pose.axe ?? PI * -0.56, 0]), () => {
      m.block([0, 0, 0], [0.045, 0.1, 0.036], '#464d55', { mat: 'metal' });
      const B = [[0.03, 0.07], [0.13, 0.1], [0.24, 0.23], [0.29, 0.09], [0.27, 0.03], [0.3, -0.03], [0.27, -0.15], [0.19, -0.27], [0.13, -0.11], [0.03, -0.07]];
      m.plate(B, 0.04, '#7c858e', { inset: 0.16, edge: '#d3d9de', back: '#7c858e', mat: 'metal' });
      m.within(turn([0, 0, 0], [0, PI, 0], [-1, 1, 1]), () => m.plate(B, 0.036, '#7c858e', { inset: 0.16, edge: '#d3d9de', mat: 'metal' }));
      m.tube([[-0.03, 0.01, 0], [-0.13, 0.02, 0], [-0.22, -0.05, 0]], [0.04, 0.03, 0.004], '#7c858e', { n: 4, mat: 'metal', phase: 0 });
      m.spike([0, 0.1, 0], [0, 0.29, 0], 0.03, '#7c858e', { mat: 'metal' });
    });
    for (let i = 0; i < 2; i++) m.within(turn([0.02 - i * 0.045, 0.42, 0.02], [0, 0.6, i * 0.35 - 0.2]), () => m.plate([[-0.025, 0.03], [0.025, 0.03], [0.02, -0.12], [0, -0.17], [-0.025, -0.1]], 0.01, red));
  }));
  return m;
}
function skullMask(m, bone) {
  m.loft([[-1.0, 0.36, 0.5], [-0.55, 0.5, 0.6], [-0.2, 0.85, 0.55], [0.35, 0.92, 0.6], [0.8, 0.62, 0.45], [1.0, 0.25, 0.2]].map(([y, w, z]) => oval(y, w, z, { n: 8, a0: 0.5 })), bone);
  for (const k of [-1, 1]) m.within(turn([k * 0.36, 0.05, 0.6], [0, k * 0.35, 0]), () => m.plate([[-0.2, 0.08], [0, 0.2], [0.2, 0.08], [0.15, -0.16], [-0.12, -0.18]], 0.12, '#24160f', { vary: 0 }));
  m.within(turn([0, -0.32, 0.62]), () => m.plate([[0, 0.14], [0.09, -0.08], [-0.09, -0.08]], 0.1, '#24160f', { vary: 0 }));
}

/* ── Untote ── */
export function lich() {
  const m = new Poly(), bone = '#ddd2b4', violet = '#6b3fa8', deep = '#3b2466', robe = '#352a4c', iron = '#4b4459', glow = '#d6b0ff';
  const el = [[-0.34, 1.225, 0.0], [0.33, 1.2, 0.02]], wr = [[-0.42, 1.1, 0.2], [0.42, 1.13, 0.23]];
  // spine, ribs and arms of plain bone
  m.loft([oval(1.02, 0.13, 0.1), oval(1.16, 0.13, 0.095), oval(1.36, 0.17, 0.09, { cz: -0.03 }), oval(1.5, 0.17, 0.08, { cz: -0.03 }), oval(1.57, 0.07, 0.06, { cz: -0.02 })], '#1f182d');
  m.tube([[0, 1.18, 0.09], [0, 1.47, 0.085]], [[0.018, 0.016]], bone, { n: 5 });
  for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const y = 1.455 - i * 0.056, w = [0.135, 0.155, 0.16, 0.15, 0.125][i]; m.tube([[0, y - 0.01, 0.1], [k * w * 0.72, y - 0.022, 0.092], [k * w * 1.12, y + 0.008, 0.02]], [[0.0135, 0.014], [0.0135, 0.014], [0.011, 0.011]], bone, { n: 4, ref: [0, 1, 0] }); }
  for (let i = 0; i < 3; i++) m.orb([0, 1.52 + i * 0.045, -0.005], [0.034, 0.02, 0.034], bone, { n: 6, rows: 2 });
  const grips = [-1, 1].map((k, i) => {
    m.part = i ? 'off' : 'arm';
    m.grips[m.part] = [k * 0.21, 1.46, 0]; m.grips[m.part + 'low'] = el[i];
    m.tube([[k * 0.21, 1.46, -0.01], el[i]], [0.026, 0.021], bone, { n: 5 });
    m.part += 'low';
    m.orb(el[i], 0.034, bone, { n: 6, rows: 3 });
    for (const o of [-1, 1]) m.tube([[el[i][0] + o * 0.008, el[i][1] + o * 0.012, el[i][2]], [wr[i][0] + o * 0.012, wr[i][1], wr[i][2]]], [0.0125, 0.0115], bone, { n: 4 });
    const f = V(wr[i]).sub(V(el[i])).normalize(), at = V(wr[i]).addScaledVector(f, 0.062).toArray();
    const P0 = lerp(el[i], wr[i], 0.25), P1 = lerp(el[i], wr[i], 0.82); m.tube([P0, P1], [0.045, 0.052], iron, { n: 7, mat: 'metal' }); m.tube([lerp(P0, P1, 0.82), lerp(P0, P1, 1.02)], [0.053, 0.06], '#9a86c9', { n: 7, mat: 'metal' });
    if (!i) { const g = frame(at, [0, 1, 0], f.toArray()); m.within(g, () => { m.block([0, 0, -0.03], [0.022, 0.036, 0.024], bone, { bevel: 0.3 }); for (let q = 0; q < 4; q++) m.tube([[0.02, (q - 1.5) * 0.022, -0.02], [0.03, (q - 1.5) * 0.022, 0.012], [0.004, (q - 1.5) * 0.022, 0.034], [-0.022, (q - 1.5) * 0.022, 0.02]], [0.0095, 0.009, 0.0085, 0.006], bone, { n: 4 }); }); return g; }
    // open palm below the soul flame
    m.block([wr[i][0], wr[i][1] + 0.012, wr[i][2] + 0.04], [0.03, 0.012, 0.032], bone, { rot: [-0.3, 0, 0] });
    for (let q = 0; q < 4; q++) { const x = wr[i][0] + (q - 1.5) * 0.02; m.tube([[x, wr[i][1] + 0.02, wr[i][2] + 0.065], [x + (q - 1.5) * 0.012, wr[i][1] + 0.035, wr[i][2] + 0.11], [x + (q - 1.5) * 0.017, wr[i][1] + 0.085, wr[i][2] + 0.13]], [0.0105, 0.0095, 0.004], bone, { n: 4 }); }
    m.tube([[wr[i][0] - 0.03, wr[i][1] + 0.015, wr[i][2] + 0.03], [wr[i][0] - 0.065, wr[i][1] + 0.045, wr[i][2] + 0.05], [wr[i][0] - 0.068, wr[i][1] + 0.09, wr[i][2] + 0.06]], [0.0115, 0.01, 0.004], bone, { n: 4 });
    return null;
  });
  m.part = 'body';
  // robe in long folds, stole with diamonds
  const fold = (y, r, rz, p, z = 0) => oval(y, r, rz, { n: 16, p: 1 }).map(([x, yy, q], k) => { const s = 1 + (k % 2 ? p : -p); return [x * s, yy + (k % 4 === 1 ? z : k % 4 === 3 ? z * 0.4 : 0), q * s]; });
  m.loft([fold(1.14, 0.142, 0.115, 0), fold(0.9, 0.18, 0.15, 0.04), fold(0.5, 0.24, 0.205, 0.08), fold(0.03, 0.33, 0.29, 0.11, 0.07)], (i, k) => (i === 2 ? '#43346a' : robe), { capA: false, capB: '#150f20' });
  m.within(frame([0, 1.1, 0.137], [0, 1, -0.17], [0, 0, 1]), () => { m.plate([[-0.07, 0.02], [0.07, 0.02], [0.092, -0.66], [0, -0.78], [-0.092, -0.66]], 0.02, '#b99343'); m.plate([[-0.056, 0.02], [0.056, 0.02], [0.077, -0.65], [0, -0.755], [-0.077, -0.65]], 0.03, violet); for (let i = 0; i < 4; i++) m.within(turn([0, -0.12 - i * 0.16, 0.014]), () => m.plate([[0, 0.055], [0.032, 0], [0, -0.055], [-0.032, 0]], 0.012, '#e3d3f5', { vary: 0.02 })); });
  m.loft([oval(1.08, 0.158, 0.13), oval(1.145, 0.156, 0.128)], iron, { mat: 'metal' });
  m.within(turn([0, 1.115, 0.142], [0, 0, 0], 0.045), () => skullMask(m, bone));
  for (const k of [-1, 1]) { pauldron(m, k, [k * 0.222, 1.49, -0.01], [0.118, 0.09, 0.12], iron, '#9a86c9', { lames: 2 }); for (let q = 0; q < 2; q++) m.tube([[k * (0.26 + q * 0.035), 1.545 - q * 0.05, -0.01], [k * (0.34 + q * 0.03), 1.6 - q * 0.05, -0.015], [k * (0.36 + q * 0.03), 1.72 - q * 0.07, -0.02]], [0.032, 0.024, 0.002], iron, { n: 4, mat: 'metal' }); }
  m.cape([[1.56, 0.12, 0.11, 2.0, 0, -0.01], [1.53, 0.3, 0.17, 1.65, 0.01, -0.01], [1.34, 0.32, 0.19, 1.35, 0.03, -0.01], [0.9, 0.31, 0.23, 1.25, 0.07, -0.01], [0.45, 0.36, 0.3, 1.2, 0.09, -0.01], [0.12, 0.42, 0.36, 1.18, 0.11, -0.01]], violet, deep, { hem: (k) => (k % 2 ? -0.04 : 0.1) });
  m.within(turn([0, 1.755, 0.03], [0.06, 0.1, 0], 0.142), () => {
    m.loft([[-0.32, 0.38, 0.42, 0.18], [-0.12, 0.6, 0.62, 0.1], [0.24, 0.7, 0.82, -0.04], [0.6, 0.66, 0.8, -0.1], [0.9, 0.4, 0.5, -0.12], [1.0, 0.12, 0.14, -0.12]].map(([y, w, d, z]) => oval(y, w, d, { n: 10, cz: z })), bone);
    m.loft([[-0.98, 0.2, 0.2, 0.42], [-0.86, 0.32, 0.3, 0.38], [-0.62, 0.36, 0.34, 0.34], [-0.56, 0.36, 0.34, 0.34]].map(([y, w, d, z]) => oval(y, w, d, { n: 8, cz: z, a0: 0.5 })), bone);
    for (const k of [-1, 1]) {
      m.tube([[k * 0.44, -0.05, 0.5], [k * 0.58, -0.12, 0.34], [k * 0.6, 0.0, 0.0]], [[0.08, 0.08], [0.085, 0.08], [0.05, 0.05]], bone, { n: 4, ref: [0, 1, 0] });
      m.tube([[k * 0.52, -0.1, 0.02], [k * 0.46, -0.52, 0.1], [k * 0.3, -0.76, 0.36]], [0.08, 0.075, 0.07], bone, { n: 5 });
      m.tube([[k * 0.06, 0.26, 0.82], [k * 0.32, 0.32, 0.76], [k * 0.56, 0.2, 0.52]], [[0.075, 0.07], [0.08, 0.07], [0.03, 0.03]], bone, { n: 4, ref: [0, 1, 0] });
      m.within(turn([k * 0.27, 0.06, 0.7], [0, k * 0.35, 0]), () => { m.plate([[-0.16, 0.1], [0, 0.15], [0.16, 0.1], [0.14, -0.12], [0, -0.17], [-0.14, -0.12]], 0.07, '#150b20', { vary: 0 }); m.plate(Array.from({ length: 6 }, (_, i) => [cos((i / 6) * PI * 2) * 0.062, sin((i / 6) * PI * 2) * 0.062]), 0.1, glow, { mat: 'glow', vary: 0 }); });
    }
    m.within(turn([0, -0.12, 0.74]), () => m.plate([[0, 0.1], [0.07, -0.08], [-0.07, -0.08]], 0.05, '#150b20', { vary: 0 }));
    for (let i = -2; i <= 2; i++) { const a = i * 0.32; m.block([sin(a) * 0.36, -0.36, 0.3 + cos(a) * 0.4], [0.05, 0.075, 0.03], '#efe6cc', { rot: [0, a, 0], vary: 0.02 }); m.block([sin(a) * 0.32, -0.54, 0.31 + cos(a) * 0.36], [0.046, 0.05, 0.03], '#e4dabd', { rot: [0, a, 0], vary: 0.02 }); }
    // hood: outer shell with an open front
    const arc = [[-1.55, 1.25, 0.95, 0.72], [-0.8, 0.95, 0.98, 0.72], [0.0, 0.92, 1.12, 0.6], [0.6, 0.9, 1.12, 0.6], [1.02, 0.66, 0.95, 0.25], [1.24, 0.2, 0.35, 0.05]].map(([y, rx, rz, gap]) => Array.from({ length: 11 }, (_, k) => { const a = ((k / 10) * 2 - 1) * (PI - gap); return [sin(a) * rx, y, -cos(a) * rz - 0.02]; }));
    m.loft(arc.map((r) => [...r, ...[...r].reverse().map(([x, y, z]) => [x * 0.87, y - 0.03, z * 0.87])]), violet);
    const C = (y, r, up) => oval(y, 0.9 * r, 1.08 * r, { n: 14, cz: -0.02, p: 1 }).map(([x, yy, z], k) => { const s = up && k % 2 === 0 ? 1.08 : 1; return [x * s, yy + (up && k % 2 === 0 ? 0.42 - abs(((k + 7) % 14) - 7) * 0.03 : 0), z * s]; });
    m.loft([C(0.52, 1.03), C(0.68, 1.05), C(0.72, 1.05, true), C(0.68, 0.98), C(0.52, 0.97)], '#8f7ac0', { mat: 'metal', capA: false, capB: false });
    m.within(turn([0, 0.62, 1.12]), () => m.plate([[0, 0.13], [0.08, 0], [0, -0.13], [-0.08, 0]], 0.05, glow, { mat: 'glow', vary: 0 }));
  });
  m.as('weapon', () => m.within(m.hold(grips[0]), () => {
    m.tube([[0.02, -1.13, 0], [0, -0.3, 0], [0.012, 0.3, 0], [0, 0.82, 0]], [0.018, 0.02, 0.019, 0.022], '#4a3528', { n: 6 });
    for (const y of [-0.8, -0.12, 0.14, 0.6]) m.tube([[0.008, y - 0.016, 0], [0.008, y + 0.016, 0]], [0.027], '#9a86c9', { n: 6, mat: 'metal' });
    m.within(turn([0, 0.8, 0], [0, -2.5, 0]), () => { m.block([0, 0, 0], [0.042, 0.05, 0.034], iron, { mat: 'metal' }); m.plate([[-0.03, 0.05], [0.2, 0.1], [0.4, 0.04], [0.55, -0.1], [0.62, -0.27], [0.47, -0.12], [0.33, -0.05], [0.17, -0.02], [-0.03, -0.04]], 0.022, '#77708c', { inset: 0.0, edge: '#d9d3ec', mat: 'metal' }); });
  }));
  const o = [0.42, 1.27, 0.31];
  m.as('offlow', () => m.loft([[0, 0.016], [0.03, 0.05], [0.075, 0.046], [0.13, 0.026], [0.2, 0.003]].map(([y, r], i) => oval(o[1] - 0.04 + y, r, r, { n: 6, cx: o[0] + (i % 2 ? 0.006 : -0.004), cz: o[2], p: 1, a0: i * 0.3 })), (i, k) => ['#f0dcff', '#cf9dff', '#a45cf0'][(i + k) % 3], { mat: 'glow', vary: 0 }));
  return m;
}

/* ── Drachen ── */
// Neck, head and jaw are separate joints, each reaching well into the one before, so the dragon can rear up and spit fire in one piece.
// So are the four links of the tail, each wing, which turns in the shoulder and the elbow and folds along its last finger, and the three pieces of each leg.
const SNOUT = turn([0, 1.725, 0.17], [0.12, 0.1, 0], 0.18);
export function dragon() {
  const m = new Poly(), red = '#b23a34', bright = '#c74a3b', dark = '#7d2527', belly = '#dda75c', pale = '#eec07c', horn = '#e6dabd', web = '#d9743f', bone = '#d8bd92';
  const skin = (i, k) => (k === 3 || k === 4 ? dark : red);
  // overlapping plates down the front of a tube, each lifting off a little at its lower edge
  const plates = (rings, line, from, to, n) => {
    const at = (t, k, out) => { const i = min(line.length - 2, Math.floor(t)), c = lerp(line[i], line[i + 1], t - i), p = lerp(rings[i][k], rings[i + 1][k], t - i); return p.map((v, a) => c[a] + (v - c[a]) * out); };
    for (let q = 0; q < n; q++) {
      const a = mix(from, to, q / n), b = max(0, mix(from, to, (q + 1.12) / n)), T0 = [1, 0, 7].map((k) => at(a, k, 1.05)), B = [1, 0, 7].map((k) => at(b, k, 1.13)), I = [1, 0, 7].map((k) => at(b, k, 0.98)), c = q % 2 ? belly : pale;
      m.emit([0, 1].flatMap((j) => [[T0[j], B[j], B[j + 1], c], [T0[j], B[j + 1], T0[j + 1], c], [B[j], I[j], I[j + 1], '#a8743d'], [B[j], I[j + 1], B[j + 1], '#a8743d']]), { vary: 0.03 });
    }
  };
  // a row of horn plates down the back
  const crest = (line, girth, from, to, n, high) => {
    for (let i = 0; i < n; i++) {
      const t = mix(from, to, n > 1 ? i / (n - 1) : 0), a = min(line.length - 2, Math.floor(t)), p = lerp(line[a], line[a + 1], t - a), g = lerp(girth[a], girth[a + 1], t - a)[1], d = V(line[a + 1]).sub(V(line[a])).normalize();
      const out = [0, d.z, -d.y], h = high(i / max(1, n - 1));
      m.within(frame([p[0], p[1] + out[1] * g * 0.86, p[2] + out[2] * g * 0.86], out, [1, 0, 0]), () => m.plate([[-0.045, 0], [0.045, 0], [0.02, h * 0.55], [-0.03, h], [-0.042, h * 0.5]], 0.03, bone, { inset: 0.25, back: bone }));
    }
  };
  // rows of scales on a muscle
  const scales = (c, r, rot, list, color) => m.within(turn(c, rot), () => {
    m.orb([0, 0, 0], r, red, { n: 8, rows: 5 });
    for (const [a, e, s] of list) {
      const n = [sin(a) * cos(e), sin(e), cos(a) * cos(e)], p = n.map((v, i) => v * r[i] * 0.985), up = n.map((v, i) => v / r[i]);
      m.within(frame(p, [0, 1, 0], up), () => m.plate([[-0.04, 0.03], [0.04, 0.03], [0.044, -0.015], [0, -0.062], [-0.044, -0.015]].map(([x, y]) => [x * s, y * s]), 0.024, color, { inset: 0.2, back: color }));
    }
  });
  const spine = [[0, 0.26, -0.4], [0, 0.42, -0.31], [0, 0.64, -0.16], [0, 0.86, -0.04], [0, 1.02, 0.02], [0, 1.14, 0.035]], girth = [[0.14, 0.13], [0.21, 0.2], [0.225, 0.225], [0.215, 0.23], [0.175, 0.185], [0.11, 0.12]];
  plates(m.tube(spine, girth, skin, { n: 8, phase: 0, ref: [0, 0.15, 1] }), spine, 4.0, 1.0, 6);
  crest(spine, girth, 0.5, 4.2, 6, (u) => 0.09 + 0.05 * sin(u * PI));
  const tail = [[0, 0.32, -0.32], [0.07, 0.2, -0.49], [0.24, 0.125, -0.56], [0.42, 0.1, -0.46], [0.53, 0.082, -0.23], [0.55, 0.072, 0.03], [0.52, 0.08, 0.21], [0.465, 0.12, 0.35], [0.41, 0.2, 0.43]], thick = [0.165, 0.145, 0.118, 0.097, 0.079, 0.063, 0.05, 0.039, 0.028];
  const link = (t, fn) => { const q = min(3, Math.floor(t / 2)); m.as('tail' + q, () => { m.grips['tail' + q] = tail[q * 2]; fn(q); }); };
  for (let q = 0; q < 4; q++) link(q * 2, () => {
    m.tube(tail.slice(q * 2, q * 2 + 3), thick.slice(q * 2, q * 2 + 3), (i, k) => (k === 0 || k === 7 ? dark : k === 3 || k === 4 ? belly : red), { n: 8, ref: [0, 1, 0] });
    // a rounded joint fills the gap when the tail bends the other way
    if (q) m.orb(tail[q * 2], thick[q * 2] * 0.97, red, { n: 7, rows: 4 });
  });
  for (let i = 2; i < 14; i++) link(i / 2, () => { const t = i / 2, a = Math.floor(t), p = lerp(tail[a], tail[a + 1], t - a), r = mix(thick[a], thick[a + 1], t - a), d = V(tail[a + 1]).sub(V(tail[a])).normalize(), h = 0.085 - i * 0.004; m.spike([p[0], p[1] + r * 0.8, p[2]], [p[0] - d.x * h * 0.6, p[1] + r + h, p[2] - d.z * h * 0.6], 0.026 - i * 0.001, bone); });
  // the blade grows out of the last bend of the tail
  link(7, () => m.within(frame(tail.at(-1), V(tail.at(-1)).sub(V(tail.at(-2))).toArray(), [0.9, 0.5, 0.5]), () => m.plate([[0.024, -0.05], [0.034, 0.02], [0.125, 0.02], [0.08, 0.12], [0, 0.28], [-0.08, 0.12], [-0.125, 0.02], [-0.034, 0.02], [-0.024, -0.05]], 0.044, dark, { inset: 0.12, edge: bright, back: dark })));
  // a paw: broad back of the hand, three toes with claws, a spur behind. The leg ends inside it.
  const paw = (x, z, yaw, s = 1) => m.within(turn([x, 0.017, z], [0, yaw, 0], s), () => {
    const cut = (q, w, h) => [[-w, 0, q], [w, 0, q], [w * 1.04, h * 0.5, q], [w * 0.62, h, q], [-w * 0.62, h, q], [-w * 1.04, h * 0.5, q]];
    m.loft([cut(-0.085, 0.036, 0.06), cut(-0.05, 0.06, 0.115), cut(0.02, 0.07, 0.108), cut(0.08, 0.072, 0.066), cut(0.1, 0.06, 0.045)], red);
    for (const q of [-1, 0, 1]) m.within(turn([q * 0.046, 0, 0.075], [0, q * 0.27, 0]), () => {
      m.loft([cut(-0.02, 0.026, 0.06), cut(0.035, 0.03, 0.06), cut(0.08, 0.026, 0.05), cut(0.1, 0.017, 0.036)], bright);
      m.tube([[0, 0.03, 0.08], [0, 0.036, 0.125], [0, 0.005, 0.17]], [0.019, 0.015, 0.002], horn, { n: 5 });
    });
    m.spike([0, 0.05, -0.07], [0, 0.03, -0.14], 0.02, horn);
  });
  for (const k of [-1, 1]) {
    // a piece of a leg turns in its own joint, and a ball of muscle there closes the gap
    const piece = (name, at, ball) => { m.part = name + (k < 0 ? 0 : 1); m.grips[m.part] = at; if (ball) m.orb(at, ball, red, { n: 7, rows: 4 }); };
    // hind leg: haunch, shin back to the heel, foot forward
    piece('hind', [k * 0.2, 0.4, -0.15]);
    scales([k * 0.2, 0.37, -0.17], [0.125, 0.2, 0.21], [0.5, 0, 0], [], bright);
    m.tube([[k * 0.2, 0.42, -0.14], [k * 0.27, 0.41, -0.02], [k * 0.3, 0.33, 0.055]], [[0.1, 0.13], [0.09, 0.11], [0.07, 0.075]], red, { n: 7 });
    piece('shin', [k * 0.299, 0.33, 0.035], 0.074);
    m.tube([[k * 0.297, 0.36, 0.04], [k * 0.31, 0.24, -0.06], [k * 0.32, 0.11, -0.19]], [[0.078, 0.082], [0.066, 0.07], [0.05, 0.05]], red, { n: 7 });
    piece('foot', [k * 0.32, 0.125, -0.185], 0.05);
    m.tube([[k * 0.32, 0.13, -0.2], [k * 0.323, 0.09, -0.13], [k * 0.326, 0.065, -0.04]], [0.05, 0.055, 0.052], red, { n: 7 });
    m.spike([k * 0.32, 0.13, -0.21], [k * 0.325, 0.17, -0.31], 0.026, horn);
    paw(k * 0.33, -0.02, k * 0.2, 1.02);
    // foreleg from the shoulder down into the paw
    m.part = 'body';
    scales([k * 0.155, 0.9, 0.045], [0.1, 0.16, 0.14], [0, 0, k * 0.2], [[k * 1.0, 0.5, 0.95], [k * 1.75, 0.4, 0.95], [k * 0.75, -0.05, 1], [k * 1.4, -0.05, 1], [k * 1.1, -0.55, 0.95], [k * 1.8, -0.5, 0.95]], bright);
    piece('fore', [k * 0.155, 0.9, 0.045]);
    m.tube([[k * 0.15, 0.94, 0.04], [k * 0.2, 0.79, 0.045], [k * 0.228, 0.6, 0.03]], [[0.085, 0.11], [0.09, 0.115], [0.068, 0.076]], red, { n: 7 });
    m.spike([k * 0.232, 0.62, -0.02], [k * 0.25, 0.68, -0.15], 0.03, horn);
    piece('elbow', [k * 0.228, 0.6, 0.035], 0.071);
    m.tube([[k * 0.228, 0.61, 0.03], [k * 0.215, 0.44, 0.1], [k * 0.185, 0.21, 0.205]], [[0.066, 0.074], [0.064, 0.068], [0.05, 0.054]], red, { n: 7 });
    piece('hand', [k * 0.185, 0.21, 0.205], 0.052);
    m.tube([[k * 0.185, 0.22, 0.2], [k * 0.175, 0.07, 0.25]], [[0.05, 0.054], [0.054, 0.058]], red, { n: 7 });
    paw(k * 0.175, 0.27, k * 0.12, 1.06);
    // wing: it grows out of a muscle on the side of the back; three fingers and folded webs
    const upper = k < 0 ? 'wing0' : 'wing1', wing = 'fold' + upper.at(-1), tip = 'tip' + upper.at(-1);
    const sh = [k * 0.15, 1.0, -0.075], elb = [k * 0.38, 1.28, -0.38], wr = [k * 0.58, 1.86, -0.28], tips = [[k * 1.1, 1.66, -0.4], [k * 1.06, 1.12, -0.48], [k * 0.8, 0.7, -0.48]], root = [k * 0.1, 0.62, -0.3];
    m.part = upper;
    m.grips[upper] = sh; m.grips[wing] = elb; m.grips[tip] = wr;
    m.orb(sh, [0.098, 0.112, 0.105], red, { n: 7, rows: 5 });
    m.tube([sh, lerp(sh, elb, 0.45), elb], [0.092, 0.076, 0.054], red, { n: 7 });
    m.part = wing;
    m.orb(elb, 0.058, red, { n: 6, rows: 4 }); m.tube([elb, lerp(elb, wr, 0.4), wr], [0.052, 0.05, 0.034], red, { n: 7 }); m.orb(wr, 0.046, red, { n: 6, rows: 3 });
    m.tube([wr, [wr[0] - k * 0.01, wr[1] + 0.09, wr[2] + 0.06], [wr[0] - k * 0.04, wr[1] + 0.19, wr[2] + 0.06]], [0.03, 0.022, 0.003], horn, { n: 5 });
    m.spike(elb, [elb[0] + k * 0.02, elb[1] - 0.05, elb[2] - 0.12], 0.03, horn);
    const knee = tips.map((t, i) => { const h = lerp(wr, t, 0.5); return [h[0] + k * (0.06 - i * 0.02), h[1] + 0.07 - i * 0.02, h[2] - 0.05]; });
    tips.forEach((t, i) => { m.part = i < 2 ? tip : wing; m.tube([wr, knee[i], t], [0.028, 0.02, 0.007], dark, { n: 5 }); m.spike(t, lerp(knee[i], t, 1.1), 0.011, horn); });
    const F = [...tips.map((t, i) => [wr, knee[i], t]), [elb, lerp(elb, root, 0.5), root]];
    for (let q = 0; q < 3; q++) {
      m.part = q < 2 ? tip : wing;
      const [a0, a1, a2] = F[q], [b0, b1, b2] = F[q + 1], c1 = lerp(a1, b1, 0.5), c2 = lerp(lerp(a2, b2, 0.5), wr, 0.26), c0 = lerp(a0, b0, 0.5);
      c1[2] -= 0.05; c2[2] -= 0.04;
      const cc = [web, '#c9603a'];
      m.emit([[a0, a1, c0, cc[0]], [a1, c1, c0, cc[1]], [c0, c1, b0, cc[0]], [c1, b1, b0, cc[1]], [a1, a2, c2, cc[0]], [a1, c2, c1, cc[1]], [c1, c2, b1, cc[0]], [c2, b2, b1, cc[1]]], { two: true, turnOut: false });
    }
    m.part = 'body';
  }
  m.as('neck', () => {
    const line = [[0, 0.98, 0.02], [0, 1.14, 0.045], [0, 1.3, 0.025], [0, 1.46, 0.005], [0, 1.61, 0.04], [0, 1.72, 0.13]], g = [[0.15, 0.16], [0.145, 0.158], [0.12, 0.132], [0.102, 0.113], [0.092, 0.102], [0.08, 0.09]];
    plates(m.tube(line, g, skin, { n: 8, phase: 0, ref: [0, 0.15, 1] }), line, 4.5, 0.05, 8);
    crest(line, g, 0.75, 4.5, 6, (u) => 0.12 - 0.035 * u);
  });
  m.as('head', () => m.within(SNOUT, () => {
    const cut = (z, w, y0, y1, t = 0.62) => [[-w, y0, z], [w, y0, z], [w * 1.05, mix(y0, y1, 0.5), z], [w * t, y1, z], [-w * t, y1, z], [-w * 1.05, mix(y0, y1, 0.5), z]];
    m.loft([cut(-0.72, 0.34, -0.38, 0.36), cut(-0.35, 0.6, -0.42, 0.6), cut(0.15, 0.62, -0.32, 0.62), cut(0.5, 0.44, -0.22, 0.38), cut(1.0, 0.35, -0.2, 0.27), cut(1.32, 0.31, -0.18, 0.28), cut(1.48, 0.19, -0.12, 0.15)], (i, k) => (k === 0 ? '#5a1720' : k === 3 ? bright : red));
    for (const k of [-1, 1]) {
      m.tube([[k * 0.17, 0.42, 0.74], [k * 0.45, 0.6, 0.4], [k * 0.62, 0.57, -0.05]], [[0.06, 0.06], [0.13, 0.11], [0.06, 0.06]], dark, { n: 5, ref: [0, 1, 0] });
      m.within(turn([k * 0.54, 0.26, 0.36], [-0.2, k * 1.15, 0]), () => { m.plate([[-0.17, 0.0], [-0.06, 0.1], [0.12, 0.09], [0.17, -0.02], [0.03, -0.1]], 0.07, '#ffcc44', { vary: 0 }); m.plate([[-0.022, 0.08], [0.022, 0.08], [0.026, -0.07], [-0.02, -0.075]], 0.1, '#1a0b0a', { vary: 0 }); });
      m.block([k * 0.15, 0.28, 1.3], [0.08, 0.065, 0.1], dark, { rot: [0, k * 0.2, 0] });
      m.tube([[k * 0.34, 0.48, -0.28], [k * 0.5, 0.86, -0.72], [k * 0.53, 1.1, -1.2], [k * 0.42, 1.46, -1.58]], [0.17, 0.14, 0.09, 0.008], horn, { n: 6 });
      m.tube([[k * 0.52, 0.15, -0.32], [k * 0.86, 0.26, -0.68], [k * 0.96, 0.5, -1.0]], [0.11, 0.08, 0.006], horn, { n: 5 });
      for (let i = 0; i < 3; i++) m.spike([k * 0.5, -0.03 - i * 0.12, -0.25 + i * 0.08], [k * (0.95 - i * 0.1), 0 - i * 0.22, -0.78 + i * 0.16], 0.09, dark);
      for (let i = 0; i < 5; i++) { const z = 1.33 - i * 0.19, x = k * (0.24 + (i ? 0.07 : 0) + i * 0.014); m.spike([x, -0.15, z], [x, -0.4 + (i ? 0.08 : 0), z + 0.01], 0.05, '#fff4dc'); }
    }
    m.spike([0, 0.27, 1.12], [0, 0.58, 1.02], 0.08, horn);
    m.as('jaw', () => {
      m.hold(m.stack.at(-1).clone().multiply(turn([0, -0.2, -0.2])));
      m.within(turn([0, -0.28, 0.05], [0.24, 0, 0]), () => {
        m.loft([cut(-0.3, 0.44, -0.24, 0.02), cut(0.5, 0.37, -0.22, 0.0), cut(1.05, 0.27, -0.17, 0.02), cut(1.27, 0.15, -0.1, 0.02)], (i, k) => (k === 0 ? belly : k === 3 ? '#8c2b38' : red));
        m.tube([[0, 0.03, 0.1], [0, 0.08, 0.6], [0, 0.05, 1.02]], [[0.14, 0.04], [0.13, 0.035], [0.05, 0.02]], '#e0677a', { n: 5, ref: [0, 1, 0] });
        for (const k of [-1, 1]) for (let i = 0; i < 4; i++) m.spike([k * (0.2 + i * 0.03), -0.02, 1.15 - i * 0.19], [k * (0.21 + i * 0.03), 0.17, 1.14 - i * 0.19], 0.045, '#fff4dc');
        m.spike([0, -0.14, 1.12], [0, -0.38, 1.0], 0.07, horn);
      });
    });
  }));
  return m;
}

/* ── the holy guards: Tempelritter before the shrines, Himmelsgarde around the throne ── */
const wheel = (n, r, f = () => 1) => Array.from({ length: n }, (_, i) => [cos((i / n) * PI * 2 + PI / 2) * r * f(i), sin((i / n) * PI * 2 + PI / 2) * r * f(i)]);
const sun = (m, r) => m.plate(wheel(16, r, (i) => (i % 2 ? 0.55 : 1)), 0.02, GOLD, { mat: 'gold' });
const cross = (s) => [[-0.16, 1], [0.16, 1], [0.16, 0.42], [0.66, 0.42], [0.66, 0.12], [0.16, 0.12], [0.16, -1], [-0.16, -1], [-0.16, 0.12], [-0.66, 0.12], [-0.66, 0.42], [-0.16, 0.42]].map(([x, y]) => [x * s, y * s]);
// white plate over a long gilded coat, and a closed great helm; what they carry comes on top
function paladin(pose, { plate, dark, cloth, lining, panel, crest, wide = 1 }) {
  const m = new Poly(), both = pose.both;
  const { b, grips } = person(m, { colors: { tunic: dark, sleeve: dark, arm: dark, fore: dark, hose: dark, boots: plate, sole: '#2e2a28', glove: plate, skin: '#dba07a', collar: dark }, bootTop: 0.42, ...pose });
  const R = [1.12, 1.23, 1.36, 1.455, 1.505].map((y, i) => oval(y, [0.17, 0.202, 0.236, 0.218, 0.17][i], [0.126, 0.15, 0.17, 0.146, 0.112][i], { cz: [0, 0, 0, -0.004, -0.008][i] }));
  m.loft(R.map((r) => r.map((p, k) => (k ? p : [p[0], p[1], p[2] + 0.016]))), plate, { mat: 'metal' });
  m.loft([oval(1.5, 0.18, 0.12, { cz: -0.008 }), oval(1.525, 0.16, 0.108, { cz: -0.008 })], GOLD, { mat: 'gold' });
  m.within(turn([0, 1.37, 0.19], [-0.12, 0, 0]), () => sun(m, 0.075));
  skirt(m, 1.12, [0.172, 0.13], 0.36, [0.27, 0.23], cloth, { hem: GOLD, inside: lining });
  for (const k of [-1, 1]) m.within(turn([k * 0.14, 1.0, 0.108], [0.22, k * 0.62, k * -0.05]), () => m.plate([[-0.066, 0.09], [0.066, 0.09], [0.078, -0.07], [0, -0.145], [-0.078, -0.07]], 0.02, plate, { mat: 'metal', inset: 0.14, dome: 0.02, edge: GOLD }));
  m.within(turn([0, 0.78, 0.2], [-0.13, 0, 0]), () => {
    m.plate([[-0.08, 0.28], [0.08, 0.28], [0.105, -0.27], [0, -0.38], [-0.105, -0.27]], 0.014, GOLD);
    m.plate([[-0.066, 0.28], [0.066, 0.28], [0.09, -0.26], [0, -0.355], [-0.09, -0.26]], 0.024, panel);
    m.within(turn([0, -0.02, 0.014]), () => crest(m));
  });
  band(m, [[1.06, 0.17, 0.13], [1.13, 0.168, 0.128]], 1.06, 1.125, 0.014, GOLD, { mat: 'gold' });
  for (const k of [-1, 1]) pauldron(m, k, [k * 0.238, 1.492, -0.006], [0.125 * wide, 0.108 * wide, 0.13 * wide], plate, GOLD, { lames: 3 });
  b.elbow.forEach((e, i) => m.as(both ? 'arm' : i ? 'offlow' : 'armlow', () => {
    bracer(m, e, b.wrist[i], plate, { mat: 'metal', r: 1.12, a: 0.22 });
    m.tube([lerp(e, b.wrist[i], 0.84), lerp(e, b.wrist[i], 0.99)], [0.063, 0.07], GOLD, { n: 7, mat: 'gold' });
    m.orb(e, [0.07, 0.066, 0.074], GOLD, { mat: 'gold', n: 6, rows: 3 });
  }));
  m.within(turn(b.head, [0.02, both ? 0 : 0.1, 0], b.size), () => {
    const H = (y, r) => oval(y, 0.86 * r, 1.04 * r, { n: 12, cz: -0.02, p: 0.9 }), black = '#17130f';
    m.loft([H(-1.08, 0.86), H(-0.5, 0.98), H(0.2, 1.06), H(0.62, 1.06), H(1.02, 0.94), H(1.14, 0.6)], plate, { mat: 'metal' });
    m.loft([H(0.02, 1.075), H(0.28, 1.085)], black, { vary: 0 });
    m.loft([H(-0.1, 1.09), H(0.03, 1.1)], GOLD, { mat: 'gold' });
    m.loft([H(0.27, 1.1), H(0.38, 1.09)], GOLD, { mat: 'gold' });
    m.block([0, 0.1, 1.09], [0.065, 0.98, 0.05], GOLD, { mat: 'gold' });
    for (const k of [-1, 1]) for (let j = 0; j < 3; j++) m.block([k * 0.3, -0.35 - j * 0.2, 1.0 - j * 0.02], [0.1, 0.03, 0.04], black, { rot: [0, k * 0.32, 0], vary: 0 });
  });
  return { m, b, grips };
}
export function templar() {
  const red = '#b3262d', white = '#f1ebdc';
  const { m, grips } = paladin({ elbow: [[-0.4, 1.23, 0.02], [0.345, 1.215, -0.02]], wrist: [[-0.47, 1.2, 0.27], [0.36, 1.03, 0.17]], grip: [[0.02, 1, 0], [0.15, 1, 0.1]] }, { plate: '#dfe3e6', dark: '#a9b0b8', cloth: white, lining: '#c9bfa8', panel: red, crest: (q) => q.plate(cross(0.085), 0.014, GOLD, { mat: 'gold' }) });
  m.cape([[1.585, 0.115, 0.108, 1.7, 0], [1.56, 0.2, 0.15, 1.75, 0, -0.005], [1.515, 0.33, 0.185, 1.72, 0.01, -0.01], [1.36, 0.345, 0.2, 1.38, 0.03, -0.01], [0.95, 0.34, 0.225, 1.25, 0.06, -0.01], [0.5, 0.38, 0.28, 1.2, 0.08, -0.01], [0.05, 0.45, 0.35, 1.18, 0.1, -0.01]], '#efe7d3', '#c9bfa8');
  // a spear with a small pennant, and a long shield
  m.as('weapon', () => m.within(m.hold(grips[0]), () => {
    m.tube([[0, -1.13, 0], [0, 0.95, 0]], [0.019], '#7a5230', { n: 6 });
    for (const y of [-0.2, 0.25, 0.9]) m.tube([[0, y - 0.025, 0], [0, y + 0.025, 0]], [0.027], GOLD, { n: 6, mat: 'gold' });
    m.within(turn([0, 0.94, 0]), () => {
      m.loft([[-0.02, 0.4], [0.12, 1], [0.24, 0.72], [0.46, 0.03]].map(([y, k]) => [[-0.062 * k, y, 0], [0, y, 0.018], [0.062 * k, y, 0], [0, y, -0.018]]), (i, k) => (k % 2 ? '#f2f5f7' : '#c9d0d6'), { mat: 'metal' });
      for (const k of [-1, 1]) m.spike([0, 0.02, 0], [k * 0.13, 0.1, 0], 0.02, GOLD, { mat: 'gold' });
    });
    m.within(turn([-0.02, 0.62, 0]), () => m.plate([[0, 0.2], [-0.42, 0.14], [-0.3, 0.02], [-0.42, -0.12], [0, -0.14]], 0.014, red));
  }));
  m.as('guard', () => m.hold(grips[1]) && m.within(frame([0.43, 0.88, 0.245], [0.02, 1, -0.06], [0.42, 0.05, 1]), () => {
    const S = (k) => [[-0.22, 0.36], [0, 0.42], [0.22, 0.36], [0.24, 0.02], [0.17, -0.32], [0, -0.6], [-0.17, -0.32], [-0.24, 0.02]].map(([x, y]) => [x * k, (y + 0.05) * k - 0.05]);
    m.plate(S(1), 0.04, GOLD, { mat: 'gold' });
    m.within(turn([0, 0, 0.022]), () => {
      m.plate(S(0.88), 0.014, white);
      m.within(turn([0, 0, 0.014]), () => { m.plate(cross(0.27).map(([x, y]) => [x, y - 0.06]), 0.02, red); m.plate(cross(0.17).map(([x, y]) => [x * 0.55, y - 0.04]), 0.034, GOLD, { mat: 'gold' }); });
    });
  }));
  return m;
}
export function seraph() {
  const feather = ['#f6f1e4', '#e6dcc6', '#fffaf0'], light = ['#fff3b8', '#ffd45a'];
  const { m, b } = paladin({ both: true, elbow: [[-0.37, 1.2, 0.06], [0.37, 1.2, 0.06]], wrist: [[-0.13, 1.13, 0.285], [0.13, 1.07, 0.285]], grip: [[0, 1, 0], [0, 1, 0]] }, { plate: '#f3efe6', dark: '#c0b69f', cloth: '#f4efe2', lining: '#cfc4a8', panel: GOLD, crest: (q) => sun(q, 0.062), wide: 1.1 });
  for (const k of [-1, 1]) m.as(k < 0 ? 'wing0' : 'wing1', () => {
    const s = 0.92, root = [k * 0.1, 1.42, -0.2], bend = [k * 0.36 * s, 1.42 + 0.5 * s, -0.34], end = [k * 0.72 * s, 1.42 + 0.72 * s, -0.36], w = 0.075 * s;
    m.tube([root, bend, end], [0.05, 0.055, 0.03], GOLD, { n: 6, mat: 'gold' });
    for (let row = 0; row < 2; row++) for (let i = 0; i < 11; i++) {
      const u = i / 10, p = u < 0.5 ? lerp(root, bend, u * 2) : lerp(bend, end, u * 2 - 1), l = (row ? 0.36 : 0.62 + 0.36 * u) * s;
      m.within(turn([p[0], p[1], p[2] - 0.03 + row * 0.03 - i * 0.002], [0.05, 0, -k * (PI - 0.12 - 0.72 * u ** 1.4)]), () => m.plate([[-w * 0.5, -0.02], [w * 0.5, -0.02], [w * 0.75, l * 0.5], [w * 0.2, l], [-w * 0.6, l * 0.7]], 0.014, feather[(i + row) % 3], { inset: 0.1 }));
    }
  });
  // halo with rays
  m.within(turn(b.head, [0.02, 0, 0], b.size), () => m.within(turn([0, 0.25, -1.25]), () => {
    const n = 22, at = (r, i) => [cos((i / n) * PI * 2) * r, sin((i / n) * PI * 2) * r];
    for (let i = 0; i < n; i++) {
      m.plate([at(1.75, i), at(1.75, i + 1), at(1.98, i + 1), at(1.98, i)], 0.06, light[i % 2], { mat: 'glow' });
      if (i % 2 === 0) m.plate([at(2.06, i + 0.25), at(2.06, i + 0.75), at(2.61, i + 0.5)], 0.05, light[1], { mat: 'glow' });
    }
  }));
  // a burning two-hander, point down
  m.as('weapon', () => {
    const y = 1.1, z = 0.36, B = 0.07;
    m.grips.weapon = [0, y, z];
    m.tube([[0, y - 0.13, z], [0, y + 0.13, z]], [0.02], DARK, { n: 6 });
    m.orb([0, y + 0.17, z], [0.042, 0.046, 0.035], GOLD, { mat: 'gold', n: 6, rows: 3 });
    for (const k of [-1, 1]) m.tube([[0, y - 0.15, z], [k * 0.13, y - 0.145, z], [k * 0.21, y - 0.09, z]], [0.026, 0.022, 0.012], GOLD, { n: 5, mat: 'gold' });
    m.within(turn([0, y - 0.16, z], [PI, 0, 0]), () => {
      const side = (k, w) => Array.from({ length: 9 }, (_, i) => [k * w * (i % 2 ? 1.5 : 0.95) * (1 - i * 0.045), 0.02 + i * 0.095]), wave = (w, tip) => [...side(1, w), [0, tip], ...side(-1, w).reverse()];
      m.plate(wave(B * 1.15, 0.92), 0.014, '#ff8a1f', { mat: 'glow', vary: 0.02 });
      m.plate(wave(B * 0.72, 0.88), 0.026, '#ffd65a', { mat: 'glow', vary: 0.02 });
      m.plate([[-0.016, 0], [0.016, 0], [0.01, 0.7], [0, 0.8], [-0.01, 0.7]], 0.036, '#fff7d6', { mat: 'glow', vary: 0 });
    });
  });
  return m;
}

export const FOLK = [
  { name: 'Menschen', make: knight, color: '#3484ea' },
  { name: 'Elfen', make: elf, color: '#19be89' },
  { name: 'Zwerge', make: dwarf, color: '#ffb229' },
  { name: 'Orks', make: orc, color: '#f35721' },
  { name: 'Untote', make: lich, color: '#b181fa' },
  { name: 'Drachen', make: dragon, color: '#ec3266' },
  { name: 'Wache', make: sentry, color: '#8d8672' },
  { name: 'Tempelritter', make: templar, color: '#d9d2c2' },
  { name: 'Himmelsgarde', make: seraph, color: '#d9a13b' },
];
