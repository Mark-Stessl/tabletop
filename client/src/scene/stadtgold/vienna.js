const END_BUILD_SCALE = .685;

import { atOnce } from '../bites';
import { cityLife } from './viennaLife';
import { buildCorners } from './viennaCorners';
import { LOT_DEPTH, CITY_SCALE, CORE_EDGE, END_WIDTH, INSET, CORNER_PAD, SHOULDER, END_STRIP, END_CENTER, END_HOUSE, isEndLot as isEnd } from './cityView';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CORNER, SPACE_W, INNER_HALF, PRINT_Y, DECK_Y, spaceRect } from './geometry';
// Generate the scenery once per mounted board. The playable outer ring stays
// in the game's own coordinates for clicks, player slots and ownership pieces.
export const makeVienna = (spaces, lang) => atOnce(viennaSteps(spaces, lang));
/** the same in small steps, for building it between the frames */
export function* viennaSteps(spaces, lang = 'de') {
    const board = new T.Group(), pi = Math.PI;
    const cream = 0xffefcd, ink = 0x203148, roof = 0x435575, red = 0xda4130, gold = 0xffb620, teal = 0x079880, stone = 0xb2bdc7, white = 0xfffaf0, glass = 0x214569;
    let seed = 93;
    function rand() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
    const pick = a => a[Math.floor(rand() * a.length)], walls = [0xffbf57, 0xffdd94, 0xff9a73, 0xffe6bc, 0xc0e2e0, 0xf6b3a5], roofs = [red, 0xdf6331, teal, roof, 0xb63d31];
    let g, parts = [], edges = [], labels = [];
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .89, flatShading: true }), line = new T.LineBasicMaterial({ color: 0x172034, transparent: true, opacity: .8 });
    function begin(name, x = 0, z = 0, a = 0) { g = new T.Group; g.name = name; g.position.set(x, 0, z); g.rotation.y = a; board.add(g); }
    function finish() { let m = new T.Mesh(mergeGeometries(parts), mat); m.castShadow = m.receiveShadow = true; g.add(m); if (edges.length)
        g.add(new T.LineSegments(mergeGeometries(edges), line)); parts = []; edges = []; }
    function add(b, x, y, z, c, outline = true, a = 0, bx = 0, bz = 0) {
        if (b.index)
            b = b.toNonIndexed();
        b.rotateX(bx);
        b.rotateZ(bz);
        b.rotateY(a);
        b.translate(x, y, z);
        if (outline)
            edges.push(new T.EdgesGeometry(b, 33));
        let co = new T.Color(c), ar = new Float32Array(b.attributes.position.count * 3);
        for (let i = 0; i < ar.length; i += 3)
            co.toArray(ar, i);
        b.setAttribute('color', new T.BufferAttribute(ar, 3));
        b.deleteAttribute('uv');
        parts.push(b);
    }
    function box(x, y, z, w, h, d, c, o = true, a = 0, b = 0) { add(new T.BoxGeometry(w, h, d), x, y, z, c, o, a, 0, b); }
    function cyl(x, y, z, t, u, h, c, n = 12, bx = 0, bz = 0) { add(new T.CylinderGeometry(t, u, h, n), x, y, z, c, true, 0, bx, bz); }
    function ball(x, y, z, w, h, d, c, n = 0) { add(new T.IcosahedronGeometry(1, n).scale(w, h, d), x, y, z, c, false); }
    function sign(s, x, y, z, w, h, col = '#153148', fg = '#fff8dc', flat = false) {
        const can = document.createElement('canvas');
        can.width = 512;
        can.height = Math.round(512 * h / w);
        let ctx = can.getContext('2d'), H = can.height;
        ctx.fillStyle = col;
        ctx.fillRect(0, 0, 512, H);
        if (s.length > 1) {
            ctx.strokeStyle = fg;
            ctx.globalAlpha = .68;
            ctx.lineWidth = H * .024;
            ctx.strokeRect(H * .055, H * .059, 512 - H * .11, H * .882);
            ctx.globalAlpha = 1;
        }
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        let size = H * (s.length === 1 ? .71 : .75);
        ctx.font = 'bold ' + size + 'px Arial';
        size *= Math.min(1, 478 / ctx.measureText(s).width);
        ctx.font = 'bold ' + size + 'px Arial';
        let m = ctx.measureText(s);
        ctx.fillText(s, 256, (H + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) * .5);
        let tex = new T.CanvasTexture(can);
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = 8;
        let mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }));
        mesh.position.set(x, y, z);
        if (flat)
            mesh.rotation.x = -pi / 2;
        g.add(mesh);
        return mesh;
    }
    const footprints = [], avenueTrees = [];
    function tree(x, z, h, y = 0) {
        if (g === district)
            avenueTrees.push({ x, z, r: h * .32 });
        cyl(x, y + h * .32, z, h * .045, h * .065, h * .65, 0x684431, 6);
        ball(x, y + h * .7, z, h * .31, h * .42, h * .32, pick([0x38b86c, 0x88bf27, 0x058c60, 0x98cf42]));
    }
    function hip(x, y, z, w, h, d, c, k = .69) {
        let b = new T.BoxGeometry(w, h, d), p = b.attributes.position;
        for (let i = 0; i < p.count; i++)
            if (p.getY(i) > 0) {
                p.setX(i, p.getX(i) * k);
                p.setZ(i, p.getZ(i) * (k < .12 ? 1 : .27));
            }
        b.computeVertexNormals();
        add(b, x, y + h / 2, z, c);
        if (k > .3)
            box(x, y + h, z, w * k + .012, .044, .069, c, false);
    }
    const blue = 0x148db4, grass = 0x83c744, road = 0x536178, pavement = 0xf5dfb5;
    function block(x, z, w, d, h, c, t, id, shop = '') {
        footprints.push({ x, z, height: h + .93, halfW: w / 2 + .18, halfD: d / 2 + .26 });
        const e = id % 3, rows = Math.round(h / 1.18), n = w > 2.65 ? 4 : 3, step = h / rows;
        box(x, h / 2, z, w, h, d, c);
        box(x, .12, z, w + .055, .24, d + .055, 0xd1b699, false);
        box(x, h, z, w + .16, .135, d + .14, cream);
        hip(x, h + .08, z, w + .16, .65, d + .15, t, e === 1 ? .93 : .67);
        box(x + .27 * w, h + .56, z - .115, .21, .56, .25, 0xbb5c46);
        box(x + .27 * w, h + .87, z - .115, .28, .09, .3, cream, false);
        for (let s of [-1, 1]) {
            for (let l of [-1, 1])
                box(x + s * (w / 2 - .063), h * .5, z + l * d * .5, .135, h, .135, cream, false);
            for (let j = 0; j < rows; j++) {
                let Y = step * (j + .48), H = step * .55;
                for (let k = 0; k < n; k++) {
                    let X = x + w * ((k + .5) / n - .5), Z = z + s * d / 2;
                    if (!j && s === 1 && shop)
                        continue;
                    box(X, Y, Z + s * .02, .39, H + .102, .075, white, false);
                    box(X, Y, Z + s * .068, .285, H, .035, pick([glass, glass, 0x356886, 0x35485c]), false);
                    box(X, Y + H * .17, Z + s * .094, .3, .028, .026, cream, false);
                    if (j > 0) {
                        box(X, Y - H * .55, Z + s * .1, .44, .066, .16, cream, false);
                        if ((j + id) % 3 === 1) {
                            box(X, Y - H * .43, Z + s * .14, .37, .075, .09, 0x218151, false);
                            box(X, Y - H * .33, Z + s * .15, .23, .06, .085, 0xff4847, false);
                        }
                    }
                }
                for (let k of [-.21, .21]) {
                    box(x + s * (w * .5 + .027), Y, z + d * k, .053, H + .09, .368, cream, false);
                    box(x + s * (w * .5 + .062), Y, z + d * k, .034, H, .271, glass, false);
                    box(x + s * (w * .5 + .084), Y + H * .154, z + d * k, .024, .038, .286, cream, false);
                    box(x + s * (w * .5 + .084), Y - H * .534, z + d * k, .133, .046, .362, cream, false);
                }
            }
            const X = x + s * w * .232;
            box(X, h + .3, z + d * .33, .34, .43, .33, cream);
            box(X, h + .31, z + d * .33 + .18, .205, .28, .025, ink, false);
            hip(X, h + .51, z + d * .33, .47, .18, .44, t, .08);
        }
        for (let f = 2; f < rows; f += 2)
            box(x, step * f, z, w + .095, .082, d + .082, cream, false);
        box(x, step, z, w + .12, .091, d + .11, cream, false);
        if (e === 0) {
            box(x, h + .13, z + d * .5, .75, .35, .23, cream);
            hip(x, h + .3, z + d * .5, .9, .35, .36, cream, .03);
        }
        if (e === 1 && !shop) {
            for (let k = -1; k <= 1; k++)
                box(x + k * .32, step * 1.43, z + d * .5 + .18, .027, .29, .03, ink, false);
            box(x, step * 1.59, z + d * .5 + .18, .74, .035, .04, ink, false);
            box(x, step * 1.25, z + d * .5 + .09, .81, .07, .29, cream, false);
        }
        if (shop) {
            box(x, .57, z + d / 2 + .033, w * .82, 1.12, .1, glass);
            for (let i of [-1, 1])
                box(x + i * .34, .56, z + d / 2 + .09, .055, 1.12, .06, 0xf3b84e, false);
            for (let i = -5; i <= 5; i++)
                box(x + i * .182, 1.21, z + d / 2 + .17, .181, .14, .42, i % 2 ? white : [red, teal, 0x354e93][e], false);
            sign(shop, x, 1.42, z + d / 2 + .223, 1.54, .26, '#1c3447', '#ffdf85');
        }
    }
    function bench(x, z) { for (let s of [-1, 1])
        box(x + .36 * s, .2, z, .085, .38, .35, ink, false); box(x, .36, z, 1.08, .085, .36, 0xc86a2a); box(x, .56, z - .16, 1.08, .24, .085, 0xe68b3c); }
    function lamp(x, z) { cyl(x, .615, z, .033, .066, 1.23, ink, 6); cyl(x, 1.32, z, .134, .09, .26, 0xffdc67, 6); cyl(x, 1.52, z, 0, .18, .16, ink, 6); }
    function garden(x, z, w, d) {
        box(x, .03, z, w, .085, d, grass, false);
        for (let i = 0; i < 18; i++) {
            let X = x + (rand() - .5) * (w - .2), Z = z + (rand() - .5) * (d - .2);
            let col = pick([0xffcb14, 0xff4b4d, white, 0x339046]);
            if (Math.abs(X) > .76 || Z < 5)
                ball(X, .122, Z, .092, .073, .092, col);
        }
    }
    function fountain(x, z, s) {
        cyl(x, .16, z, s, s + .088, .32, cream, 16);
        cyl(x, .33, z, s - .09, s - .09, .06, 0x22dbeb, 16);
        cyl(x, .68, z, .108, .27, .68, white);
        cyl(x, .98, z, .48, .21, .19, cream);
        for (let i = 0; i < 8; i++) {
            let a = pi * i / 4;
            for (let j = 0; j < 5; j++)
                ball(x + Math.cos(a) * (.34 + j * .083), 1.08 - j * j * .041, z + Math.sin(a) * (.34 + j * .083), .05, .11, .05, 0x55e6ef);
        }
        ball(x, 1.3, z, .12, .32, .12, 0x6bfaff, 1);
    }
    const depth = LOT_DEPTH, fit = CITY_SCALE;
    begin("Ring und Kai");
    const district = g;
    box(0, -.061, 0, 24.78, .11, 24.78, pavement);
    for (let s of [-1, 1]) {
        box(0, .009, s * 4.4, 24.7, .025, 1.44, road, false);
        box(s * 4.4, .009, 0, 1.42, .025, 24.7, road, false);
        box(s * 8.83, .009, 0, .91, .025, 24.7, road, false);
        box(0, .009, -8.97, 24.7, .025, 1.05, road, false);
        for (let j = -12; j <= 12; j++) {
            if (Math.abs(j) > 4) {
                box(j, .028, s * 4.4, .48, .012, .055, cream, false);
                box(s * 4.4, .028, j, .055, .012, .44, cream, false);
            }
        }
        for (let a of [-1, 1])
            for (let i = -2; i <= 2; i++) {
                box(4.4 * s + i * .245, .035, a * 3.43, .125, .02, .36, white, false);
                box(s * 5.36, .035, 4.4 * a + i * .245, .36, .02, .125, white, false);
            }
    }
    box(0, .042, 7.88, 24.74, .07, 2.08, 0x10bacc, false);
    for (let s of [-1, 1])
        box(0, .14, 7.88 + s * 1.07, 24.7, .26, .15, cream, false);
    for (let i = 0; i < 97; i++)
        box(rand() * 24 - 12, .096, 7.12 + rand() * 1.5, .18 + rand() * .55, .018, .046, pick([0x74e9ee, 0x119ec4, white]), false);
    for (let x of [-8.83, -4.4, 0, 4.4, 8.83]) {
        box(x, .18, 7.88, 1.43, .22, 2.65, 0xeeae75);
        for (let s of [-1, 1]) {
            box(x + s * .69, .62, 7.88, .085, .078, 2.63, teal);
            for (let k = -3; k <= 3; k++)
                box(x + s * .69, .45, 7.88 + k * .416, .062, .36, .062, teal, false);
        }
    }
    for (let s of [-1, 1]) {
        for (let z of [-10.87, -7.07, -1.7, 1.55, 5.94, 10.64]) {
            let d = z === 5.94 ? 1.13 : z === -7.07 ? 2.16 : 2.55;
            if (s > 0 && z === -1.7) {
                garden(10.71, -1.7, 2.7, 2.58); yield;
                bench(10.65, -.86);
                continue;
            }
            block(10.73 * s, z, 2.49, d, 4.64 + rand() * 2.13, pick(walls), pick(roofs), Math.floor(rand() * 27)); yield;
        }
        for (let z of [-10.84, 10.67])
            for (let x of [1.73, 6.78])
                if (z > 0 && x === 1.73 || z < 0 && x === 6.78) {
                    garden(s * x, z, 3.18, 2.52); yield;
                    for (let dx of [-1.17, 1.17])
                        for (let dz of [-.78, .78])
                            tree(s * x + dx, z + dz, 1.18 + rand() * .65);
                    bench(s * x, z + .43);
                    if (z < 0 && s < 0)
                        fountain(s * x, z - .45, .47);
                    else {
                        lamp(s * x + .62, z + .55);
                        for (let k = -2; k <= 2; k++)
                            ball(s * x + k * .24, .22, z - .32, .17, .19, .16, 0xcd3357);
                    }
                }
                else
                    block(x * s, z, 2.81, 2.26, 4.65 + rand() * 1.21, pick(walls), pick(roofs), Math.floor(rand() * 10));
        for (let i = 0; i < 5; i++) {
            tree(s * (.58 + i * .615), 11.976, .77 + rand() * .16);
            tree(s * (5.56 + i * .593), -11.98, .82);
        }
        for (let z of [-9.9, -6, -2.61, 2.9, 6.22, 10.08])
            lamp(8.13 * s, z);
    }
    for (let side of [-1, 1]) {
        for (let x of [10.14, 11.36])
            tree(x, side * .56 - 1.91, .88);
        for (let x of [5.89, 6.77, 7.72])
            tree(side * x, -9.984, .83);
    }
    garden(6.76, -1.69, 3.04, 2.59); yield;
    for (let x of [5.67, 7.89])
        tree(x, -.71, 1.64);
    for (let x of [-3.51, 3.51])
        for (let z of [-5.26, -8.36])
            tree(x, z, .67);
    garden(6.76, 1.58, 3.15, 3.32); yield;
    for (let xx of [5.66, 7.92]) {
        tree(xx, 2.52, 1.73);
        tree(xx, .58, 1.46);
    }
    bench(6.77, 1.56);
    lamp(7.46, 1.63);
    for (let x of [-6.83, -1.69, 1.69])
        block(x, -6.8, 2.78, 2.47, 6.25 + rand() * 1.52, pick(walls), pick(roofs), 2);
    garden(-6.78, 5.97, 3.16, 1.55); yield;
    garden(6.78, 5.97, 3.16, 1.55); yield;
    for (let s of [-1, 1]) {
        garden(s * 1.78, 5.96, 3.28, 1.58); yield;
        bench(s * 1.42, 5.89);
        for (let x of [2.77, 3.34, 5.63, 7.85])
            tree(x * s, 6.15, 1.48 + rand() * .38, .08);
    }
    fountain(-6.77, 5.91, .73); yield;
    bench(6.64, 5.84);
    garden(6.748, -6.78, 3.23, 3.28); yield;
    fountain(6.81, -6.67, .88); yield;
    for (let x of [5.51, 6.53, 7.84])
        tree(x, -8.08, 1.44);
    for (let x of [5.56, 7.92])
        tree(x, -5.78, 1.11);
    for (let x of [5.66, 7.86])
        tree(x, -3.22, 1.37);
    // Raised lawns and stone promenade around the porcelain bank
    box(0, .026, 0, 7.38, .084, 7.36, 0x83bf49, false);
    cyl(0, .078, 0, 3.38, 3.44, .072, cream, 64);
    cyl(0, .114, 0, 3.31, 3.31, .026, 0xe5b680, 64);
    for (let i = 0; i < 48; i++) {
        let a = i * pi / 24;
        box(3.05 * Math.sin(a), .13, 3.05 * Math.cos(a), .014, .009, .52, 0xbd875c, false, a);
    }
    for (let s of [-1, 1]) {
        box(0, .079, 3.5 * s, 1.18, .081, .36, cream, false);
        box(3.54 * s, .08, 0, .32, .08, 1.17, cream, false);
        for (let t of [-1, 1]) {
            tree(3.04 * s, 3.04 * t, 1.52, .064);
            lamp(s * 2.38, t * 2.58);
            for (let k = 0; k < 11; k++) {
                let a = .298 + k * .097, R = 3.588 + .016 * Math.sin(k * 8), x = s * Math.sin(a) * R, z = t * Math.cos(a) * R;
                ball(x, .181, z, .226, .166, .231, k % 2 ? 0x328354 : 0x469846, 1);
                for (let j = -1; j <= 1; j++)
                    ball(x + j * .084, .31 + .025 * Math.cos(k + j), z + j * .048, .058, .06, .062, [0xff5366, white, 0xffbf22][(k + j + 1) % 3]);
            }
            for (let x of [1.84, 2.13, 2.42])
                ball(s * x, .203, t * 3.4, .175, .208, .182, 0x48914a, 1);
        }
    }
    // Quays and bridge approaches
    for (let s of [-1, 1]) {
        box(1.845 * s, .018, 5.94, 3.69, .085, 1.64, grass, false);
        box(6.7475 * s, .018, 5.94, 3.255, .085, 1.64, grass, false);
        box(1.845 * s, .017, 10.725, 3.69, .085, 3.15, grass, false);
        box(6.7475 * s, .018, -10.9, 3.255, .085, 2.81, grass, false);
    }
    for (let z of [5.965, 9.87])
        box(0, .076, z, 1.33, .062, 1.72, pavement, false);
    for (let s of [-1, 1])
        box(s * 1.04, .075, 6.12, .85, .047, .43, pavement, false);
    box(6.7475, .018, 0, 3.255, .085, 7.36, grass, false);
    box(6.7475, .018, -6.7825, 3.255, .085, 3.325, grass, false);
    box(10.815, .018, -1.7, 3.06, .085, 3.2, grass, false);
    for (let [x, z, c] of [[7.42, -4.4, 0xf6c02f], [-6.3, -8.97, blue], [5.95, 4.4, white]]) {
        box(x, .24, z, 1.12, .34, .56, c);
        box(x, .46, z, .66, .28, .51, glass);
        box(x, .62, z, .71, .065, .54, c);
        for (let s of [-1, 1])
            cyl(x + s * .358, .17, z, .14, .14, .64, ink, 10, pi / 2);
    }
    function borderBed(x, z, w, d, n) {
        box(x, .049, z, w, .071, d, 0x7bb547, false);
        const along = w > d;
        for (let k = 0; k < n; k++) {
            let t = (k + .5) / n - .5, X = x + (along ? t * w : 0), Z = z + (along ? 0 : t * d);
            let R = Math.min(.18, w * .46, d * .46, Math.max(w, d) / n * .58);
            ball(X, .103 + R * .35, Z, R, R * .76, R, [0x398257, 0x5e9d39, 0x287650][k % 3], 1);
            if (k % 3 !== 1)
                ball(X, .114 + R, Z, .06, .065, .06, [0xff5360, white, gold][k % 3]);
        }
    }
    function station(p) {
        const i = p.index;
        const [wall, frame, roof, enamel] = {
            5: [0xd48c62, 0x753928, 0x405370, '#703324'],
            15: [0xffda92, 0x17574e, 0x248875, '#135345'],
            25: [0xc76c49, 0x273b53, 0x394e6d, '#203954'],
            35: [0xffda99, 0x762338, 0x207264, '#852037']
        }[i];
        const brass = 0xffc15d, pane = 0x72acc3, light = new T.Color(0xffda8c).multiplyScalar(3);
        const ivory = new T.Color(cream).multiplyScalar(1.9);
        const detail = (x, y, z, w, h, d, c) => box(x, y, z, w, h, d, c, false);
        const disk = (x, y, z, r, c) => cyl(x, y, z, r, r, .045, c, 32, pi / 2);
        box(0, 2.19, -1.05, 2.47, 4.38, 1.55, wall);
        for (const y of [.165, 1.93, 3.04, 4.34]) {
            detail(0, y, -1.05, 2.573, .126, 1.666, cream);
            detail(0, y-.078, -1.05, 2.552, .036, 1.649, frame);
        }
        // Window bays wrap around the hall, with stone sills on all four sides.
        for (const s of [-1, 1]) {
            for (const x of [-1.17, 1.17])
                detail(x, 2.24, -1.05+s*.777, .109, 4.129, .094, cream);
            for (const y of [2.478, 3.664]) {
                if (s > 0 && (i === 25 || i === 35)) continue;
                for (let k=-2;k<=2;k++) {
                    const x=k*.447;
                    detail(x, y, -1.05+s*.785, .362, .818, .062, frame);
                    detail(x, y, -1.05+s*.821, .281, .733, .033, (k + i + (y < 3 ? 1 : 0)) % 4 === 0 ? light : pane);
                    detail(x, y+.155, -1.05+s*.846, .292, .038, .03, cream);
                    detail(x, y, -1.05+s*.847, .029, .747, .031, cream);
                    detail(x, y-.418, -1.05+s*.834, .411, .061, .14, cream);
                    if (i === 5 || i === 15)
                        detail(x, y+.459, -1.05+s*.809, .093, .091, .092, brass);
                }
            }
            for (const z of [-1.527, -1.05, -.573]) {
                for (const y of [1.052, 2.478, 3.664]) {
                    const h=y<2 ? 1.157 : .737;
                    detail(s*1.249, y, z, .046, h+.085, .371, frame);
                    detail(s*1.279, y, z, .025, h, .3, pane);
                    detail(s*1.298, y, z, .024, h, .032, cream);
                    detail(s*1.298, y+.15, z, .024, .044, .309, cream);
                    detail(s*1.276, y-h/2-.044, z, .128, .071, .413, cream);
                }
            }
            detail(s*.816, 1.055, -1.846, .646, 1.398, .065, frame);
            for (let j=0;j<7;j++) detail(s*.816, .547+j*.162, -1.89, .536, .06, .044, stone);
            detail(s*.216, .936, -1.857, .4, 1.562, .075, pane);
        }
        // Recessed entrance, timetable, ticket machine and illuminated platform.
        detail(0, .962, -.251, 2.171, 1.738, .089, frame);
        for (const s of [-1, 1]) {
            detail(s*.275, .942, -.193, .486, 1.468, .066, pane);
            detail(s*.275, 1.552, -.151, .48, .193, .038, light);
            detail(s*.275, .44, -.15, .473, .389, .038, frame);
            detail(s*.275, 1.425, -.151, .48, .05, .046, brass);
            detail(s*.093, .843, -.127, .038, .312, .046, brass);
            detail(s*.825, 1.108, -.18, .437, 1.092, .075, ink);
            for (let j=0;j<7;j++) {
                detail(s*.825, 1.48-j*.122, -.132, .341, .036, .027, j % 3 ? ivory : light);
            }
            detail(s*.91, 1.098, .521, .092, 2.108, .099, frame);
            for (const y of [.178, 1.953]) detail(s*.91, y, .521, .172, .199, .166, brass);
            detail(s*.91, 2.024, .157, .124, .092, .872, frame);
            add(new T.BoxGeometry(.066, .074, .619), s*.91, 1.781, .319, frame, false, 0, .81);
            detail(s*.622, 1.978, .093, .084, .063, .527, light);
        }
        for (const x of [.617, .804]) detail(x, .258, .163, .052, .223, .261, frame);
        for (const z of [.054, .16, .266]) detail(.71, .385, z, .346, .052, .09, 0xd78a44);
        detail(.71, .513, .049, .346, .166, .046, 0xd78a44);
        detail(0, .094, .206, 1.731, .113, .938, stone);
        detail(0, .064, .754, 1.694, .061, .143, cream);
        detail(-.697, .546, .011, .296, .796, .284, 0xcc3830);
        detail(-.697, .736, .161, .218, .221, .038, ink);
        detail(-.697, .751, .185, .16, .118, .015, new T.Color(0x83cee0).multiplyScalar(4));
        detail(-.697, .464, .161, .168, .044, .036, cream);
        detail(0, 2.112, .177, 2.562, .066, .991, pane);
        for (let k=-4;k<=4;k++) detail(k*.303, 2.158, .177, .045, .066, .989, frame);
        box(0, 2.26, .623, 2.598, .395, .125, frame);
        sign(p.name.de.toUpperCase(), 0, 2.26, .696, 2.535, .355, enamel, '#fffadd');
        detail(0, 2.472, .623, 2.613, .049, .156, brass);
        // A central clock bay joins the entrance to the roof on both larger stations.
        const x = 0;
        if (i === 25 || i === 35) {
            const central = i === 35;
            const trim = central ? ivory : cream;
            const arch = (cx, y, z, radius, color) => {
                add(new T.TorusGeometry(radius, .041, 6, 24, pi), cx, y, z, color, false);
            };
            // Three double-height arched windows replace the stacked front windows.
            detail(0, 3.358, -.226, 2.396, 1.864, .162, wall);
            for (const k of [-1, 0, 1]) {
                const cx = k * .764, r = central ? .29 : .272;
                const y = k === 0 ? 3.91 : 3.787;
                const tint = k === 0 ? light : pane;
                add(new T.CircleGeometry(r, 24, 0, pi), cx, y, -.0975, tint, false);
                detail(cx, (y + 2.519) / 2, -.12, r * 2, y - 2.519, .045, tint);
                arch(cx, y, -.077, r, trim);
                detail(cx, 2.507, -.089, .718, .083, .166, trim);
                for (const side of [-1, 1]) {
                    detail(cx + side * r, (y + 2.519) / 2, -.075, .082, y - 2.519, .08, trim);
                    detail(cx + side * r, y, -.074, .131, .094, .117, trim);
                    detail(cx + side * .107, (y + 2.519) / 2, -.079, .032, y - 2.519, .049, frame);
                    box(cx + side * .093, y + .09, -.074, .028, .254, .039, frame, false, 0, -side * pi / 4);
                }
                for (const level of [y, 3.043])
                    detail(cx, level, -.079, 2 * r, .054, .041, frame);
                detail(cx, y + r, -.05, .096, .126, .105, brass);
            }
            detail(0, 4.322, -.157, 2.568, .122, .202, trim);
            detail(0, 4.402, -.157, 2.581, .041, .213, brass);
            hip(0, 4.413, -1.05, 2.621, central ? .557 : .702, 1.769, roof, .75);
            for (const s of [-1, 1]) {
                const side = s * .89;
                detail(s * 1.168, 3.339, -.097, .127, 1.843, .141, trim);
                for (const level of [2.523, 4.192])
                    detail(s * 1.168, level, -.092, .197, .117, .196, trim);
                box(side, 4.582, -.563, .432, .331, .608, wall);
                detail(side, 4.594, -.247, .317, .24, .042, frame);
                detail(side, 4.594, -.217, .227, .171, .03, light);
                detail(side, 4.594, -.191, .032, .171, .024, trim);
                hip(side, 4.748, -.563, .523, .207, .708, roof, .058);
            }
            box(0, 4.782, -.463, 1.035, .929, .74, wall);
            for (const s of [-1, 1])
                detail(s * .488, 4.765, -.092, .092, .841, .116, trim);
            detail(0, 5.184, -.461, 1.157, .112, .896, trim);
            if (central) {
                // A patinated copper cupola on a short octagonal drum.
                cyl(0, 5.31, -.508, .492, .492, .161, roof, 16);
                cyl(0, 5.395, -.508, .511, .511, .057, brass, 32);
                add(new T.SphereGeometry(.493, 32, 12, 0, pi * 2, 0, pi / 2), 0, 5.411, -.508, roof, false);
                cyl(0, 5.932, -.508, .045, .093, .146, brass);
                ball(0, 6.028, -.508, .069, .075, .069, brass, 1);
            } else {
                // Brick clock gable with a limestone pediment and two rear chimneys.
                hip(0, 5.239, -.461, 1.226, .37, .966, roof, .035);
                for (const s of [-1, 1]) {
                    box(s * .297, 5.426, .029, .719, .066, .075, trim, false, 0, -s * .554);
                    box(s * .919, 4.908, -1.454, .244, .669, .287, wall);
                    detail(s * .919, 5.229, -1.454, .31, .092, .352, trim);
                    detail(s * .919, 5.281, -1.454, .192, .029, .221, ink);
                }
            }
        } else {
            hip(0, 4.38, -1.05, 2.621, .784, 1.769, roof, .727);
            for (const s of [-1, 1]) {
                box(s*.892, 4.536, -.61, .426, .362, .633, wall);
                detail(s*.892, 4.535, -.287, .281, .258, .044, pane);
                hip(s*.892, 4.717, -.61, .507, .233, .714, roof, .04);
            }
            box(x, 4.691, -.419, .922, .836, .654, wall);
            detail(x, 5.121, -.419, 1.018, .085, .754, cream);
            hip(x, 5.163, -.419, 1.039, i === 15 ? .536 : .254, .783, roof, i === 15 ? .131 : .73);
            if (i === 15) ball(x, 5.733, -.419, .076, .094, .076, brass, 1);
        }
        disk(x, 4.711, -.069, .412, frame);
        disk(x, 4.711, -.035, .371, brass);
        disk(x, 4.711, -.006, .341, ivory);
        for (let j=0;j<12;j++) {
            const a=j*pi/6;
            box(x+.286*Math.sin(a), 4.711+.286*Math.cos(a), .024, .026, .067, .022, ink, false, 0, -a);
        }
        for (const [a, l] of [[-pi/3, .188], [pi/3, .252]])
            box(x+l/2*Math.sin(a), 4.711+l/2*Math.cos(a), .041, .039, l, .027, ink, false, 0, -a);
        disk(x, 4.711, .066, .038, frame);
    }
    function lotGarden(i, kind, z) {
        for (let s of [-1, 1]) {
            const entry = (i === 7 && s < 0) || (i === 33 && s > 0);
            if (entry) borderBed(1.105 * s, z + .032, .225, 1.578, 6);
            else borderBed(1.105 * s, z - .399, .225, 2.44, 9);
        }
        if (kind === 'property')
            return;
        let event = kind === 'community' || kind === 'chance';
        box(0, .01, z, 2.416, .029, 3.49, event ? 0x87be52 : 0xbac1b2, false);
        if (event) {
            cyl(0, .052, z, .946, .991, .062, cream, 24);
            for (let s of [-1, 1]) {
                if ((i !== 7 || s > 0) && (i !== 33 || s < 0))
                    tree(.659 * s, z - 1.189, 1.026 + .24 * s, .035);
                borderBed(.745 * s, z + 1.246, .796, .596, 3);
            }
            box(0, .063, z + 1.228, .591, .049, .991, 0xe9cc9d, false);
        }
        else {
            if (kind === 'tax' || kind === 'utility' && i !== 12)
                borderBed(0, z - 1.347, 1.964, .547, 7);
            if (kind === 'station')
                borderBed(0, z - 1.568, 1.907, .274, 7);
            for (let s of [-1, 1])
                borderBed(s * 1.082, z + 1.283, .284, .814, 3);
            for (let k = -2; k <= 2; k++)
                box(.364 * k, .031, z + 1.493, .35, .017, .452, k % 2 ? 0xe8cda4 : 0xf6e2bf, false);
        }
    }
    function innerGarden() {
        for (let s of [-1, 1]) {
            for (let [x, z, w, d] of [[10.813, -10.93, 3.056, 2.866], [10.813, -6.782, 3.056, 3.325], [10.813, 0, 3.056, 7.36], [10.813, 5.94, 3.056, 1.64], [10.813, 10.75, 3.056, 3.28], [1.845, -10.93, 3.69, 2.866], [1.845, -6.782, 3.69, 3.325], [6.748, 10.75, 3.255, 3.28]]) {
                box(s * x, .003, z, w, .053, d, 0x89b958, false);
            }
            for (let z of [-8.211, -5.375, 3.423, 12.129])
                borderBed(s * 10.808, z, 2.936, .368, 9);
            for (let x of [1.71, 6.748])
                borderBed(s * x, -12.164, 3.11, .314, 10);
            borderBed(s * 6.748, 12.131, 3.11, .354, 10);
            borderBed(s * 1.711, -5.331, 3.22, .326, 10);
            borderBed(s * 10.811, 6.608, 3.01, .26, 11);
            for (let x of [9.476, 12.17])
                borderBed(s * x, 10.683, .277, 2.75, 8);
        }
        box(-6.748, .009, 0, 3.255, .056, 7.36, grass, false);
        box(-6.748, .009, -6.782, 3.255, .056, 3.325, grass, false);
        for (let z of [-3.393, 3.393, -8.245, -5.326])
            borderBed(-6.748, z, 3.158, .346, 11);
        for (let x of [-10.78, 10.78])
            box(x, .039, -.049, 3.031, .016, .336, cream, false);
    }
    innerGarden(); yield;
    for (const tree of avenueTrees)
        for (const house of footprints) {
            const dx = Math.max(0, Math.abs(tree.x - house.x) - house.halfW);
            const dz = Math.max(0, Math.abs(tree.z - house.z) - house.halfD);
            if (Math.hypot(dx, dz) < tree.r + .035)
                throw Error('Tree intersects facade ' + JSON.stringify([tree, house]));
        }
    finish(); yield;
    const curveR = 1.06, straight = 4.4 - curveR, leg = straight * 2 + curveR * pi / 2;
    function route(distance) {
        let side = Math.floor(distance / leg), u = distance - side * leg, arc = Math.min(pi / 2, Math.max(0, (u - straight) / curveR)), a = side * pi / 2;
        let x = Math.min(straight, u) + curveR * Math.sin(arc), z = straight + curveR * Math.cos(arc) - Math.max(0, u - straight - curveR * pi / 2);
        return [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a), a + arc];
    }
    begin('Ringbahn');
    for (let k = 0; k < 4; k++) {
        let a = k * pi / 2;
        for (let offset of [-.155, .155]) {
            let rad = curveR + offset;
            box((4.4 + offset) * Math.sin(a), .054, (4.4 + offset) * Math.cos(a), straight * 2 + .01, .033, .042, 0xd4e1df, false, a);
            for (let j = 0; j < 20; j++) {
                let [x, z, b] = route(k * leg + straight + curveR * pi * (j + .5) / 40);
                box(x + offset * Math.sin(b), .054, z + offset * Math.cos(b), rad * pi / 40 + .006, .033, .042, 0xd4e1df, false, b);
            }
        }
        let m = parts.length, e = edges.length;
        box(0, .068, 4.994, 2.52, .092, .252, 0xd6c6af, false);
        box(0, .119, 4.89, 2.5, .015, .033, gold, false);
        cyl(1.105, .634, 5.02, .024, .038, 1.08, ink, 10);
        cyl(1.105, 1.198, 5.02, .171, .171, .051, red, 20, pi / 2);
        cyl(1.105, 1.198, 5.02, .131, .131, .057, cream, 20, pi / 2);
        for (let d of [-1, 1])
            box(1.105 + d * .051, 1.2, 5.02, .03, .146, .069, ink, false);
        box(1.105, 1.2, 5.02, .11, .029, .069, ink, false);
        for (let f of [-1, 1])
            box(-.43 + f * .466, .488, 5.063, .037, .747, .041, teal, false);
        box(-.43, .88, 5.013, 1.119, .061, .266, teal);
        box(-.43, .271, 5.013, .938, .086, .131, 0xb5733c, false);
        for (let b of [...parts.slice(m), ...edges.slice(e)]) {
            // The west stop opens toward the track from the plaza side.
            if (k === 3)
                b.rotateY(pi).translate(0, 0, 8.8);
            b.rotateY(a);
        }
        if (k === 3)
            box(-3.677, .093, 0, .177, .054, 1.161, cream, false);
    }
    finish(); yield;
    const coachMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .48 });
    function coach(x, y, z, w, h, d, radius, color) { add(new RoundedBoxGeometry(w, h, d, 4, radius), x, y, z, color, false); }
    const trams = [];
    for (let k = 0; k < 2; k++) {
        begin('Bim' + (k + 1));
        box(0, .215, 0, 1.527, .125, .437, ink, false);
        for (let x of [-.499, .499])
            for (let s of [-1, 1])
                cyl(x, .173, s * .155, .103, .103, .061, ink, 16, pi / 2);
        coach(0, .388, 0, 1.674, .317, .548, .084, red);
        coach(0, .283, 0, 1.683, .068, .554, .032, 0xb02b22);
        coach(0, .641, 0, 1.67, .356, .542, .079, cream);
        coach(0, .823, 0, 1.711, .121, .569, .059, white);
        for (let s of [-1, 1]) {
            box(.836 * s, .639, 0, .029, .219, .398, glass, false);
            box(.851 * s, .639, 0, .011, .223, .022, cream, false);
            for (let j of [-1, 1])
                ball(.842 * s, .366, .15 * j, .027, .039, .037, s > 0 ? 0xffef99 : 0x9f151a, 1);
            for (let j = -1; j <= 1; j++)
                box(j * .29, .636, s * .276, .248, .214, .024, glass, false);
            for (let j of [-1, 1]) {
                box(j * .602, .521, .275 * s, .228, .483, .014, 0x821f20, false);
                for (let q of [-1, 1])
                    box(j * .602 + q * .053, .586, s * .284, .084, .331, .016, glass, false);
            }
            for (let q of [-1, 1])
                box(.097 * s, 1.014 + q * .077, 0, .024, .253, .029, ink, false, 0, s * q * .883);
        }
        box(0, 1.17, 0, .061, .034, .338, ink, false);
        finish(); yield;
        g.children[0].material = coachMat;
        g.traverse(m => m.castShadow = false);
        trams.push(g);
    }
    function tramPose(n, t) {
        let stop = Math.floor(t / 8), u = Math.max(0, (t % 8 - 1.6) / 6.4);
        // Zero velocity and acceleration at stops. Ease off in the bend.
        let progress = u - (.6 * Math.sin(2 * pi * u) + .2 * Math.sin(4 * pi * u)) / (2 * pi);
        let d = (n * 2 + stop + progress) * leg;
        // Both axle centers follow the track, keeping a rigid wheelbase.
        let h = .499, F, B;
        for (let k = 0; k < 6; k++) {
            F = route(d + h);
            B = route(d - h);
            h += (.998 - Math.hypot(F[0] - B[0], F[1] - B[1])) * .5;
        }
        let a = Math.atan2(B[1] - F[1], F[0] - B[0]);
        a += 2 * pi * Math.round((route(d)[2] - a) / (2 * pi));
        return [(F[0] + B[0]) * .5, (F[1] + B[1]) * .5, a];
    }
    function runTrams(t) {
        trams.forEach((v, n) => { let [x, z, a] = tramPose(n, t); v.position.set(x, 0, z); v.rotation.y = a; });
    }
    runTrams(0);
    let railTime = 0;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    begin('Sparschwein', 0, 0, -.5);
    cyl(0, .15, 0, 2.406, 2.47, .3, cream, 64);
    cyl(0, .36, 0, 2.294, 2.35, .18, gold, 64);
    finish(); yield;
    function porcelain() {
        const N = 98, S = N * N, h = .074, M = N - 1;
        const val = new Float32Array(S * N), ids = new Int32Array(S * N).fill(-1);
        function smooth(a, b, k) { let u = Math.max(k - Math.abs(a - b), 0); return Math.min(a, b) - u * u / (4 * k); }
        function shape(X, y, z) {
            let x = Math.abs(X), d = (Math.hypot(x / 2.38, (y - 2.53) / 2.085, z / 2.61) - 1) * 2.1;
            if (y < 2.1) {
                let foot = Math.hypot(x - 1.153, Math.abs(z) - 1.21) - (.386 + .126 * (y - .45));
                d = smooth(d, Math.max(foot, .43 - y, y - 1.67), .39);
            }
            if (y > 3.1 && z > -.12) {
                const q = y - 3.78, dx = x - 1.23 - .278 * q;
                let ear = Math.hypot(dx, (z - 1.02 + .098 * q) * 1.6) - (.626 - .35 * q);
                ear = -smooth(-ear, .803 - Math.abs(q - .44), .243);
                d = smooth(d, ear, .235);
            }
            if (z > 1.8) {
                let snout = Math.hypot(x, (y - 2.236) * 1.17) - .811;
                snout = -smooth(-snout, .471 - Math.abs(z - 2.56), .277);
                d = smooth(d, snout, .2);
                if (z > 2.65)
                    d = -smooth(-d, Math.hypot((x - .312) * 1.48, y - 2.238, z - 3.011) - .204, .05);
            }
            if (y > 4.12)
                d = Math.max(d, Math.min(y - 4.24, .147 - Math.hypot(Math.max(0, x - .769), z)));
            return d;
        }
        for (let k = 0; k < N; k++)
            for (let j = 0; j < N; j++)
                for (let i = 0; i < N; i++) {
                    const y = j * h - .31;
                    let d = shape((i - 48) * h, y, (k - 50) * h);
                    val[k * S + j * N + i] = d;
                }
        let last;
        for (let l = 0; l <= 90; l++) {
            let t = l / 90, a = -pi * .41 + t * pi * 2.39, rr = .51 - .347 * t;
            let x = rr * Math.cos(a) - .085, y = 3.12 + rr * Math.sin(a), z = -2.435 - .82 * t;
            for (let k = Math.floor(z / h + 50) - 4; k <= Math.ceil(z / h + 50) + 4; k++)
                for (let j = Math.floor((y + .31) / h) - 4; j <= Math.ceil((y + .31) / h) + 4; j++)
                    for (let i = Math.floor(x / h + 48) - 4; i <= Math.ceil(x / h + 48) + 4; i++) {
                        let u = k * S + j * N + i, tail = Math.hypot((i - 48) * h - x, j * h - .31 - y, (k - 50) * h - z) - (.139 - .049 * t);
                        val[u] = l === 0 ? smooth(val[u], tail, .151) : Math.min(val[u], tail);
                    }
        }
        const verts = [], colors = [], faces = [], off = [0, 1, N, N + 1, S, S + 1, N + S, N + S + 1], axis = [1, N, S];
        for (let k = 0; k < M; k++)
            for (let j = 0; j < M; j++)
                for (let i = 0; i < M; i++) {
                    let p = k * S + j * N + i, mask = 0;
                    for (let v = 0; v < 8; v++)
                        if (val[p + off[v]] < 0)
                            mask |= 1 << v;
                    if (!mask || mask === 255)
                        continue;
                    let a = 0, b = 0, c = 0, count = 0;
                    for (let v = 0; v < 8; v++)
                        for (let dir = 0; dir < 3; dir++) {
                            let bit = 1 << dir;
                            if (v & bit)
                                continue;
                            let u = p + off[v], f = val[u], g = val[u + axis[dir]];
                            if ((f < 0) === (g < 0))
                                continue;
                            let t = f / (f - g);
                            a += (v & 1) + (dir === 0 ? t : 0);
                            b += ((v >> 1) & 1) + (dir === 1 ? t : 0);
                            c += ((v >> 2) & 1) + (dir === 2 ? t : 0);
                            count++;
                        }
                    let x = (i + a / count - 48) * h, y = (j + b / count) * h - .31, z = (k + c / count - 50) * h;
                    ids[p] = verts.length / 3;
                    verts.push(x, y, z);
                    let color = new T.Color(0xff7988);
                    if (z > 2.62)
                        color.lerp(new T.Color(0xffa4a1), Math.min(1, (z - 2.62) * 3));
                    if (z > 2.76 && Math.hypot((Math.abs(x) - .312) * 1.48, y - 2.238) < .201 && z < 3.003)
                        color.setHex(0x802945);
                    if (y > 4.22 && Math.abs(z) < .15 && Math.abs(x) < .924)
                        color.setHex(0x542139);
                    if (y > 4.125 && z > 1.08 && Math.abs(Math.abs(x) - 1.43) < (4.95 - y) * .34)
                        color.setHex(0xe64d68);
                    colors.push(color.r, color.g, color.b);
                    for (let dir = 0; dir < 3; dir++) {
                        if ((val[p] < 0) === (val[p + axis[dir]] < 0))
                            continue;
                        let f = axis[(dir + 1) % 3], g = axis[(dir + 2) % 3], a = ids[p], b = ids[p - f], c = ids[p - f - g], d = ids[p - g];
                        if (Math.min(a, b, c, d) < 0)
                            throw Error('Open pig surface');
                        if (val[p] < 0)
                            faces.push(a, b, c, a, c, d);
                        else
                            faces.push(a, c, b, a, d, c);
                    }
                }
        let geo = new T.BufferGeometry();
        geo.setIndex(faces);
        geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
        geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        let animal = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .31 }));
        animal.name = 'Porzellan · Sparschwein';
        animal.castShadow = animal.receiveShadow = true;
        g.add(animal);
    }
    porcelain(); yield;
    for (let s of [-1, 1]) {
        ball(s * 1.014, 2.978, 2.271, .192, .234, .17, 0x21172c, 2);
        ball(s * 1.014 - .047, 3.051, 2.42, .054, .06, .044, white, 1);
        ball(s * 1.351, 2.466, 2.119, .228, .106, .088, 0xf4536e, 2);
    }
    box(0, 4.263, 0, 1.66, .044, .231, ink, false);
    cyl(0, 5.007, 0, .919, .919, .203, gold, 48, pi / 2);
    for (let s of [-1, 1]) {
        cyl(0, 5.007, s * .111, .772, .772, .026, 0xffdb51, 48, pi / 2);
        box(0, 4.981, .136 * s, .172, .907, .042, 0xe68c11);
        box(0, 5.377, .136 * s, .778, .182, .042, 0xe68c11);
    }
    finish(); yield;
    g.scale.setScalar(1.12);
    begin('Stephansdom', -6.74, 0, -.052);
    const limestone = 0xe4c79e, slate = 0x304966;
    box(0, 2.035, 0, 2.69, 4.07, 5.63, cream);
    for (let y of [.24, 1.14, 3.83, 4.09])
        box(0, y, 0, 2.93, .155, 5.8, limestone);
    // A continuous roof with flush, contrasting glazed tiles
    hip(0, 4.16, 0, 3.06, 2.38, 5.75, slate, .012);
    for (let side of [-1, 1]) {
        let tiles = [], colors = [];
        for (let i = 0; i < 38; i++)
            for (let j = 0; j < 16; j++) {
                let a = (j + Math.abs(i % 12 - 6)) % 8, c = new T.Color([gold, slate, 0x126052, teal, 0x219b89, teal, 0x126052, slate][a]);
                for (let [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
                    let t = (j + v) / 16;
                    tiles.push(side * (1.546 - 1.511 * t), 4.16 + 2.38 * t, side * (2.875 - (i + u) * 5.75 / 38));
                    colors.push(c.r, c.g, c.b);
                }
            }
        let b = new T.BufferGeometry();
        b.setAttribute('position', new T.Float32BufferAttribute(tiles, 3));
        b.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        b.computeVertexNormals();
        parts.push(b);
        box(side * 1.521, 4.145, 0, .088, .128, 5.78, teal);
    }
    box(0, 6.51, 0, .12, .16, 5.82, gold);
    for (let s of [-1, 1]) {
        for (let i = -3; i <= 3; i++) {
            let z = i * .746;
            box(1.37 * s, 2.42, z, .07, 2.09, .45, slate);
            for (let b of [-1, 1])
                box(s * 1.41, 2.44, z + b * .083, .056, 2.11, .032, limestone, false);
            box(s * 1.46, 1.89, z + .363, .29, 3.78, .175, limestone);
            box(s * 1.46, 3.776, z + .363, .339, .157, .246, cream, false);
        }
        for (let z of [-2.49, 2.49]) {
            let x = s * .989;
            box(x, 2.8, z, .85, 5.6, .91, limestone);
            box(x, 4.55, z + Math.sign(z) * .462, .42, 1.53, .042, slate);
            for (let y of [2.4, 3.53, 5.63])
                box(x, y, z, 1.01, .12, 1.01, cream);
            cyl(x, 6.015, z, .404, .46, .704, cream, 32);
            cyl(x, 6.36, z, .455, .45, .084, gold, 32);
            cyl(x, 6.443, z, .477, .502, .102, slate, 32);
            cyl(x, 7.22, z, .047, .478, 1.468, slate, 32);
            ball(x, 7.997, z, .075, .09, .075, gold, 2);
        }
        cyl(0, 3.78, 2.84 * s, .69, .69, .135, slate, 40, pi / 2);
        cyl(0, 3.78, 2.845 * s, .5, .5, .16, 0x128dad, 32, pi / 2);
        for (let j = 0; j < 6; j++)
            box(0, 3.78, 2.943 * s, .046, 1.14, .055, cream, false, 0, j * pi / 6);
        box(0, 1.06, 2.839 * s, 1.15, 2.12, .096, 0x633929);
        cyl(0, 2.05, 2.85 * s, .58, .58, .117, 0x633929, 32, pi / 2);
    }
    let tx = -.81, tz = -.59;
    for (let [y, h, w] of [[3.5, 7, 1.49], [7.82, 1.67, 1.14], [9.21, 1.14, .824]]) {
        box(tx, y, tz, w, h, w, cream);
        for (let s of [-1, 1])
            for (let q of [-1, 1]) {
                box(tx + q * w * .18, y, tz + s * w * .51, .17 * w, h * .79, .055, slate);
                box(tx + s * w * .51, y, tz + q * w * .18, .055, h * .79, .17 * w, slate);
                cyl(tx + q * w * .448, y + h / 2 + .189, tz + s * w * .448, .071, .121, .367, limestone, 12);
            }
        box(tx, y + h / 2, tz, w + .18, .155, w + .18, limestone);
    }
    cyl(tx, 11.67, tz, .018, .633, 3.97, slate, 32);
    for (let j = 0; j < 7; j++)
        cyl(tx, 9.95 + j * .46, tz, .619 - j * .073, .635 - j * .073, .064, limestone, 32);
    ball(tx, 13.71, tz, .137, .157, .137, gold);
    box(tx, 14.01, tz, .058, .61, .058, gold);
    box(tx, 14.08, tz, .36, .067, .067, gold);
    finish(); yield;
    begin('Wiener Riesenrad', 6.82, -2.14, -.066);
    const R = 4.78, Y = 5.75;
    for (let s of [-1, 1]) {
        for (let k of [-1, 1]) {
            box(s * .87, Y / 2, k * .61, .23, 6.05, .212, 0x9e3430, true, 0, .31 * s);
            box(s * 1.76, .161, k * .61, .78, .32, .75, cream);
        }
        box(0, 1.58, s * .61, 2.49, .124, .173, red);
    }
    const wheel = g;
    cyl(0, Y, 0, .515, .515, 1.669, red, 16, pi / 2);
    cyl(0, Y, 0, .343, .343, 1.73, gold, 16, pi / 2);
    finish(); yield;
    begin('Radkranz');
    const rim = g;
    wheel.add(rim);
    rim.position.y = Y;
    for (const side of [-1, 1])
        for (const radius of [R, R - .37])
            add(new T.TorusGeometry(radius, .073, 6, 60), 0, 0, side * .393, red, false);
    for (let i = 0; i < 30; i++) {
        const a = pi * i / 15, x = Math.cos(a) * R, y = Math.sin(a) * R;
        box(x / 2, y / 2, 0, R, .047, .048, 0x583743, false, 0, a);
        box(x, y, 0, .085, .085, .927, gold, false);
        for (const side of [-1, 1])
            box(x * .959, y * .959, side * .39, .599, .045, .045, 0xff7844, false, 0, a + (i % 2 ? .87 : -.87));
    }
    finish(); yield;
    // Translation-only instances follow the rotating pins without tilting.
    box(0, -.168, 0, .11, .44, .121, ink, false);
    box(0, -.497, 0, 1.01, .672, .893, red, false);
    box(0, -.433, 0, 1.019, .31, .905, glass, false);
    for (const k of [-1, 1]) for (const v of [-1, 1])
        box(k * .235, -.428, v * .46, .048, .329, .037, cream, false);
    box(0, -.103, 0, 1.097, .108, .988, white, false);
    const cabins = new T.InstancedMesh(mergeGeometries(parts), mat, 15);
    parts = [];
    cabins.name = 'Gondeln';
    cabins.castShadow = cabins.receiveShadow = true;
    cabins.instanceMatrix.setUsage(T.DynamicDrawUsage);
    cabins.boundingSphere = new T.Sphere(new T.Vector3(0, Y, 0), R + 1.2);
    wheel.add(cabins);
    const pin = new T.Matrix4();
    function turnWheel(dt) {
        rim.rotation.z = (rim.rotation.z + dt * 2 * pi / 64) % (2 * pi);
        for (let i = 0; i < cabins.count; i++) {
            const a = rim.rotation.z + pi * (2 * i + 1) / cabins.count;
            cabins.setMatrixAt(i, pin.makeTranslation(R * Math.cos(a), Y + R * Math.sin(a), 0));
        }
        cabins.instanceMatrix.needsUpdate = true;
    }
    turnWheel(0);
    const designs = {
        3: ['BLUMEN', 'Rosenhaus', 0xffd69a, 0x286b5a, 5, 2, 'flora', 0xb72d50],
        6: ['BRAUHAUS', 'Malzturm', 0xf3be65, 0xaf4226, 4, 3, 'brew', 0x6a362d],
        8: ['BACKSTUBE', 'Giebelhaus', 0xffb49b, 0x1e6688, 5, 3, 'step', 0xad4533],
        13: ['KONDITOREI', 'Zuckerpalais', 0xffefc8, 0xcc5255, 5, 3, 'icing', 0x823842],
        14: ['APOTHEKE', 'Zum grünen Kreuz', 0x8dd3b6, 0x2b4946, 5, 2, 'cross', 0x076855],
        16: ['GEIGENBAU', 'Geigenhof', 0xe8a16b, 0x734533, 5, 3, 'violin', 0x7d3224],
        18: ['VARIETÉ', 'Lichtspielhaus', 0x8b2937, 0x212944, 4, 3, 'cinema', 0xad1723],
        23: ['MAJOLIKA', 'Blütenfassade', 0xffebdc, 0x29836f, 6, 4, 'rose', 0xad3f67],
        24: ['WARENHAUS', 'Goldene Stiege', 0xf4cb79, 0x264967, 6, 3, 'deco', 0x233451],
        26: ['BÖRSE', 'Börsenpalais', 0xc37250, 0x407261, 5, 3, 'columns', 0x662e26],
        27: ['MUSEUM', 'Kunstkammer', 0xffdb9c, 0x338475, 5, 3, 'dome', 0x283f52],
        32: ['PALAIS', 'Adlerpalais', 0xb1cfe0, 0x264d6d, 6, 3, 'palace', 0x203959],
        34: ['JUWELIER', 'Diamanthaus', 0x215d61, 0x183342, 5, 2, 'gem', 0x152d37],
        37: ['UHREN', 'Zum Zeitmesser', 0xffedc1, 0x327379, 6, 3, 'clock', 0x1e544a],
    };
    const kiosks = {
        1: ['RÖSTEREI', 'Ziegelhof', 0xb85a43, 0x354651, 0x234550],
        9: ['BÜCHER', 'Lesegalerie', 0x9bc4b1, 0x344472, 0x234245],
        11: ['EISSALON', 'Rosa Eck', 0xf1a8af, 0x199b99, 0xb44071],
        19: ['ATELIER', 'Glashaus', 0xeaddbc, 0x2f8099, 0x315373],
        21: ['SCHNEIDEREI', 'Bandhaus', 0xd76648, 0x3c4656, 0x233d66],
        29: ['OPERNCAFÉ', 'Logenhaus', 0xede0c0, 0x374658, 0x963747],
        31: ['MARKT', 'Freyungshof', 0xfacc64, 0xd35836, 0x157665],
        39: ['GRAND HOTEL', 'Hotel Stadtgold', 0xf2bc73, 0x293146, 0x952834],
    };
    // One-storey Viennese shops fill the shallow strip up to the card table.
    function cornerShop(i) {
        const [shop, title, wall, roof, accent] = kiosks[i];
        g.userData.architecture = title;
        const brass = 0xe9b35e, pane = 0x315369, trim = 0xffebc4;
        const front = (x, y, w, h, color, z = .876, d = .04) => box(x, y, z, w, h, d, color, false);
        box(0, .7, .337, 1.94, 1.4, 1.01, wall);
        box(0, .083, .375, 2.034, .16, 1.146, stone, false);
        box(0, 1.365, .34, 2.056, .098, 1.142, trim);
        box(0, 1.427, .34, 2.074, .043, 1.17, accent, false);
        // Framed transoms and masonry piers wrap around both visible sides.
        for (const s of [-1, 1]) {
            for (const z of [-.095, .768])
                box(s * .962, .743, z, .094, 1.159, .122, trim, false);
            box(s * .978, .727, .334, .049, .794, .63, accent, false);
            box(s * 1.005, .727, .334, .022, .684, .544, pane, false);
            box(s * 1.02, .727, .334, .023, .69, .033, trim, false);
            box(s * 1.02, .874, .334, .023, .039, .56, trim, false);
            box(s * .99, .32, .334, .092, .074, .69, trim, false);
            box(s * .512, .73, -.177, .673, .72, .04, accent, false);
            box(s * .512, .73, -.201, .578, .624, .021, pane, false);
            box(s * .512, .73, -.218, .04, .63, .026, trim, false);
            box(s * .512, .39, -.205, .71, .071, .095, trim, false);
        }
        front(0, .634, 1.799, 1.054, accent);
        const door = i === 9 || i === 19 ? -.607 : i === 1 || i === 21 ? .607 : 0;
        for (const x of [-.607, 0, .607]) {
            if (x === door) {
                front(x, .575, .518, 1.06, 0x553229, .909);
                front(x, .73, .424, .626, pane, .935);
                front(x, .266, .405, .199, accent, .935);
                front(x + .153, .52, .035, .165, brass, .969);
                front(x, .066, .609, .119, trim, .991, .221);
                continue;
            }
            front(x, .665, .527, .849, pane, .91);
            front(x, .923, .526, .04, brass, .935);
            front(x, .256, .559, .078, trim, .96, .13);
            for (let k = -1; k <= 1; k++) {
                const px = x + k * .156;
                if (i === 9 || i === 19 || i === 21) {
                    const h = .231 + .079 * ((k + i + (x ? 1 : 0)) % 3);
                    front(px, .295 + h / 2, .125, h, [0xcb5342, brass, 0x519785][k + 1], .954, .067);
                    front(px, .355, .118, .026, trim, .995);
                } else if (i === 11 || i === 31) {
                    cyl(px, .37, .963, .067, .034, .15, brass);
                    ball(px, .466, .963, .077, .081, .077, [0xf38693, trim, 0x9aca69][k + 1], 1);
                } else {
                    cyl(px, .385, .96, .069, .056, .18, k ? trim : brass);
                    cyl(px, .483, .96, .07, .07, .028, accent);
                }
            }
        }
        front(0, 1.244, 1.865, .271, accent, .922, .113);
        sign(shop, 0, 1.244, .984, 1.802, .249, '#' + accent.toString(16).padStart(6, '0'));
        for (let j = -5; j <= 5; j++) {
            const fabric = j % 2 && ![19, 39].includes(i) ? trim : accent;
            add(new T.BoxGeometry(.172, .043, .235), j * .171, 1.064, .992, fabric, false, 0, .387);
            front(j * .171, 1.011, .171, .078, fabric, 1.096);
        }
        if (i === 19) {
            // North-light atelier with a glazed clerestory.
            box(0, 1.553, .34, 1.836, .213, 1.011, pane);
            for (let j = -4; j <= 4; j++)
                front(j * .208, 1.553, .032, .21, trim, .854);
            hip(0, 1.653, .34, 1.954, .224, 1.093, roof, .83);
        } else if (i === 11 || i === 29) {
            hip(0, 1.444, .34, 2.052, .291, 1.14, roof, .72);
            const radius = i === 11 ? .252 : .206;
            for (const x of i === 11 ? [0] : [-.632, .632]) {
                cyl(x, 1.498, .837, radius, radius, .073, trim, 24, pi / 2);
                cyl(x, 1.498, .883, radius * .78, radius * .78, .033, accent, 24, pi / 2);
                ball(x, 1.498, .913, .073, .073, .032, brass, 1);
            }
        } else {
            hip(0, 1.444, .34, 2.065, i === 39 ? .591 : .45, 1.162, roof, i === 31 ? .93 : .67);
            if (i === 1 || i === 9) {
                const x = door;
                box(x, 1.691, .128, .226, .434, .234, wall);
                box(x, 1.919, .128, .304, .084, .315, trim);
                box(x, 1.967, .128, .202, .022, .21, ink, false);
            }
            for (const x of i === 39 ? [-.563, 0, .563] : i === 21 ? [-.445, .445] : [i === 31 ? 0 : -door * .66]) {
                box(x, 1.579, .663, .412, .263, .375, trim);
                front(x, 1.588, .29, .181, pane, .861);
                front(x, 1.588, .032, .181, trim, .883);
                hip(x, 1.71, .66, .493, .158, .453, roof, .05);
            }
        }
    }
    function townhouse(i) {
        const [shop, title, c, t, baseFloors, cols, style, accent] = designs[i], n = Math.min(baseFloors, 5), H = 1.6 + (n - 1) * 1.038, F = .691, B = 0xffefcf;
        g.userData.architecture = title;
        const panel = (x, y, w, h, col, z = .72, d = .065) => box(x, y, z, w, h, d, col, false);
        const disk = (x, y, r, col, z = .84) => cyl(x, y, z, r, r, .074, col, 16, pi / 2);
        function crown(x, w, y, roofColor = t) { hip(x, y, .04, w, .803, 1.56, roofColor, .018); panel(x, y + .24, w * .33, .3, B, .83); panel(x, y + .24, w * .205, .23, glass, .872); }
        function turret(x, y, R, h, col = t) {
            cyl(x, y + h / 2, .27, R, R, h, B, 8);
            cyl(x, y + h, .27, R + .05, R + .05, .115, gold, 8);
            cyl(x, y + h + .46, .27, .012, R + .065, .87, col, 8);
            ball(x, y + h + .946, .27, .067, .092, .067, gold);
            panel(x, y + h * .54, R * .78, h * .61, glass, .28 + R);
        }
        function rail(x, y, w) {
            panel(x, y, w, .08, B, .842, .31);
            panel(x, y + .261, w, .041, ink, .98);
            for (let j = 0; j <= 6; j++)
                panel(x + w * (j / 6 - .5), y + .14, .023, .24, ink, .98);
        }
        box(0, H / 2, 0, 1.91, H, 1.38, c);
        for (let s of [-1, 1]) {
            panel(.9 * s, H * .5, .1, H, B);
            for (let j = 0; j < n; j++)
                for (let q of [-1, 1])
                    box(s * .96, .82 + j * 1.04, q * .291, .022, .59, .292, glass, false);
        }
        for (let j = 1; j < n; j++) {
            let y = 1.6 + (j - .5) * 1.038;
            for (let k = 0; k < cols; k++) {
                let x = 1.68 * ((k + .5) / cols - .5), w = 1.12 / cols;
                panel(x, y, w + .076, .717, B, .704);
                panel(x, y, w, .612, glass, .747);
                panel(x, y + .12, w, .036, B, .788);
                panel(x, y - .05, .024, .52, B, .788);
                panel(x, y - .348, w + .099, .06, B, .788, .135);
                panel(x, y, w, .61, glass, -.702);
                if (['flora', 'icing', 'rose', 'twin'].includes(style)) {
                    panel(x, y - .305, w + .08, .105, 0x166a42, .867);
                    for (let l = -1; l <= 1; l++)
                        ball(x + l * .098, y - .234, .895, .064, .073, .059, (l + j) % 2 ? 0xd31c52 : 0xffae33);
                }
            }
            if (['opera', 'curl'].includes(style) || style === 'flora' && j % 2 || style === 'palace' && j === 1)
                rail(0, y - .369, 1.73);
            if (['ribbon', 'deco', 'icing'].includes(style))
                panel(0, y + .466, 1.96, .102, style === 'deco' ? gold : B, .756, .161);
        }
        panel(0, .676, 1.73, 1.27, glass);
        for (let k of [-1, 1]) {
            panel(k * .295, .644, .058, 1.288, gold, .78);
            panel(k * .613, .72, .44, .74, 0x497b90, .782);
        }
        panel(0, 1.538, 1.96, .36, accent, .784, .18);
        sign(shop, 0, 1.54, .88, 1.87, .295, '#' + accent.toString(16).padStart(6, '0'));
        for (let j = -5; j <= 5; j++)
            panel(j * .171, 1.272, .17, .113, j % 2 || ['deco', 'gem', 'grand', 'cinema'].includes(style) ? accent : B, .893, .38);
        box(0, H, 0, 2.01, .165, 1.53, B);
        if (!['twin', 'saw', 'step', 'loft', 'deco', 'cinema', 'dome', 'grand', 'violin', 'columns'].includes(style))
            hip(0, H + .071, 0, 2.03, .68, 1.52, t, .75);
        trimHouse(i, H, n, cols, accent, style);
        courtyard(i, H, n, cols, accent);
        switch (style) {
            case 'flora':
                box(0, H + .207, .753, .938, .314, .161, B);
                hip(0, H + .34, .738, 1.144, .447, .241, t, .033);
                disk(0, H + .336, .184, gold, .868);
                for (let x of [-.851, .851]) {
                    panel(x, 3.54, .061, 3.34, teal, .848);
                    for (let k = 0; k < 11; k++)
                        ball(x, 2 + k * .316, .91, .095, .105, .086, k % 3 ? teal : 0xe24176);
                }
                break;
            case 'brew':
                turret(.53, H - .51, .422, 1.37);
                disk(-.44, H + .042, .352, 0x855627);
                for (let y of [-.15, .15])
                    panel(-.44, H + .04 + y, .573, .045, gold, .9);
                break;
            case 'step':
                hip(0, H + .065, 0, 2, .741, 1.51, t, .678);
                for (let k = 0; k < 4; k++) {
                    let y = H + .157 + k * .201, w = 1.86 - k * .414;
                    box(0, y, .722, w, .217, .149, c);
                    box(0, y + .112, .722, w + .034, .047, .186, B, false);
                }
                disk(0, H + .324, .244, gold, .861);
                disk(0, H + .324, .189, B, .907);
                break;
            case 'icing':
                for (let k = -2; k <= 2; k++) {
                    panel(.38 * k, H + .122, .322, .338, B, .738);
                    ball(k * .38, H + .36, .743, .122, .125, .125, gold);
                }
                disk(0, H + .21, .34, accent);
                disk(0, H + .21, .24, B, .898);
                break;
            case 'cross':
                box(0, H + .43, .53, .9, .91, .39, B);
                panel(0, H + .44, .243, .742, teal, .759);
                panel(0, H + .44, .751, .24, teal, .764);
                for (let x of [-.82, .82])
                    panel(x, H / 2 + .8, .09, H - 1.6, teal, .81);
                break;
            case 'violin':
                crown(0, 1.93, H);
                panel(0, 3.68, .481, 3.84, accent, .828);
                sign('♫', 0, 4.07, .883, .46, .705, '#7d3224');
                for (let j = 0; j < 4; j++)
                    panel(0, 2.32 + j * .123, .48, .032, gold, .89);
                break;
            case 'cinema':
                hip(0, H + .071, 0, 2, .663, 1.511, accent, .748);
                for (let q = -2; q <= 2; q++) {
                    let h = .355 + .344 * (2 - Math.abs(q));
                    box(.354 * q, H + h * .5, .689, .354, h, .227, accent);
                    box(.354 * q, H + h, .689, .354, .047, .237, gold, false);
                }
                panel(0, H - .123, .761, 2.4, ink, .89, .17);
                for (let j = 0; j < 4; j++)
                    sign('KINO'[j], 0, H + .65 - j * .512, .986, .535, .512, '#18273c', '#ffd75a');
                for (let x of [-.89, .89])
                    for (let j = 0; j < 12; j++)
                        ball(x, 1.93 + j * .254, .842, .056, .056, .056, gold);
                break;
            case 'rose':
                for (let x of [-.84, -.416, 0, .416, .84])
                    for (let j = 0; j < 8; j++) {
                        let y = H - .18 - j * .198;
                        ball(x + .024 * Math.sin(j), y, .825, .055, .107, .041, j % 3 ? 0x4f9859 : 0xe32a65);
                    }
                for (let x of [-.76, .76])
                    ball(x, H + .41, 0, .258, .321, .258, gold, 1);
                break;
            case 'deco':
                hip(0, H + .067, 0, 1.987, .776, 1.52, t, .69);
                box(0, H + .344, .708, .751, .738, .163, t);
                box(0, H + .739, .708, .805, .067, .198, gold);
                for (let q = -1; q <= 1; q++)
                    panel(q * .181, H * .5 + 1.126, .082, H - 1.01, gold, .831, .127);
                break;
            case 'columns':
                for (let x of [-.849, -.277, .277, .849]) {
                    cyl(x, 3.62, .835, .068, .096, 3.754, B, 10);
                    panel(x, H - .28, .232, .183, B, .876, .219);
                }
                crown(0, 2, H + .018);
                break;
            case 'dome':
                box(0, H + .153, 0, 1.94, .148, 1.456, t);
                cyl(0, H + .474, 0, .669, .699, .54, B, 16);
                for (let j = 0; j < 12; j++) {
                    let a = j * pi / 6;
                    box(.689 * Math.sin(a), H + .471, .689 * Math.cos(a), .177, .317, .05, glass, false, a);
                }
                cyl(0, H + .734, 0, .751, .751, .108, gold, 32);
                add(new T.SphereGeometry(.741, 24, 12, 0, 2 * pi, 0, pi / 2), 0, H + .78, 0, t, false);
                cyl(0, H + 1.664, 0, .091, .119, .331, gold);
                for (let x of [-.823, .823])
                    panel(x, H * .5, .126, H, gold, .8);
                break;
            case 'palace':
                for (let x of [-.653, .653])
                    turret(x, H - .63, .347, 1.19);
                disk(0, H - .019, .332, gold);
                sign('W', 0, H, .912, .388, .387, '#194469');
                break;
            case 'gem':
                for (let x of [-.807, 0, .807])
                    panel(x, H * .5 + .82, .067, H - 1.522, gold, .809);
                box(0, H + .216, .761, .805, .301, .148, ink);
                add(new T.OctahedronGeometry(.389), 0, H + .589, .772, 0x4ef4ee);
                for (let j = 0; j < 3; j++)
                    rail(0, 1.759 + j * 1.038, 1.761);
                break;
            case 'clock':
                box(0, H + .471, 0, 1.073, 1.079, 1.595, B);
                hip(0, H + 1.039, 0, 1.264, .858, 1.4, t, .055);
                disk(0, H + .473, .513, ink);
                disk(0, H + .473, .419, B, .911);
                panel(0, H + .599, .051, .305, ink, .967);
                panel(.111, H + .473, .274, .053, ink, .973);
                break;
        }
    }
    const core = new T.Group();
    core.name = "Innere Stadt";
    for (let obj of board.children.slice())
        core.add(obj);
    core.scale.set(.917, .944, .917);
    const animateCity = cityLife(core);
    board.add(core);
    core.scale.multiplyScalar(fit);
    const lots = {};
    function trimHouse(i, H, n, cols, accent, style) {
        const sand = 0xffe6bc;
        for (let s of [-1, 1]) {
            for (let j = 0; j < Math.floor(H / .35); j++)
                box(s * .899, .185 + j * .35, .774, .135, .281, .066, sand, false);
            for (let j = 1; j < n; j++) {
                let y = 1.6 + (j - .5) * 1.038;
                for (let z of [-.29, .29]) {
                    box(s * .994, y - .239, z, .086, .055, .345, sand, false);
                    box(s * .982, y + .131, z, .035, .038, .291, sand, false);
                }
            }
            cyl(s * .978, H / 2, -.54, .035, .035, H, 0x59665f, 6);
            box(s * .307, .61, .834, .053, 1.22, .066, sand, false);
            box(s * .12, .634, .836, .203, .97, .053, 0x443425, false);
            box(s * .12, .812, .867, .154, .468, .033, 0x468093, false);
            box(s * .052, .528, .899, .027, .175, .038, gold, false);
            for (let k = 0; k < 4; k++) {
                let x = s * (.405 + k * .124), h = .14 + .083 * ((i + k) % 3);
                if ([3, 14, 23, 31].includes(i)) {
                    ball(x, .553, .837, .074, .143, .073, 0x2a8861);
                    ball(x, .708, .844, .062, .071, .067, k % 2 ? 0xffb225 : 0xf75b76);
                }
                else if ([1, 6, 8, 11, 13, 29].includes(i)) {
                    cyl(x, .539, .843, .059, .046, .135, k % 2 ? cream : 0xc16c29, 7);
                    ball(x, .62, .844, .068, .071, .063, k % 2 ? 0xffb641 : 0xffe6bf);
                }
                else
                    box(x, .48 + h / 2, .84, .095, h, .068, [gold, 0x51bdb9, 0xc65843, cream][(i + k) % 4], false);
            }
            box(s * .601, .458, .838, .507, .044, .114, 0xe39c4e, false);
            box(s * .603, 1.063, .834, .44, .038, .051, gold, false);
        }
        box(0, .061, .874, 1.66, .102, .259, stone, false);
        for (let k = -4; k <= 4; k++)
            box(k * .193, H - .141, .781, .086, .153, .127, sand, false);
        for (let j = 1; j < n; j++) {
            let y = 1.6 + (j - .5) * 1.038;
            for (let k = 0; k < cols; k++) {
                let x = 1.68 * ((k + .5) / cols - .5), w = 1.12 / cols;
                if (!['bay', 'violin', 'cinema', 'deco', 'grand'].includes(style) || Math.abs(x) > .41) {
                    box(x, y + .371, .797, w + .127, .053, .092, sand, false);
                    if ((j + i) % 3 === 0)
                        box(x, y + .408, .811, w - .03, .042, .083, 0xe4b36b, false);
                    if (!['flora', 'rose', 'icing', 'twin'].includes(style) && (k + i + 2 * j) % 5 === 0) {
                        box(x, y - .273, .851, w + .063, .096, .112, 0xa85536, false);
                        for (let t = -1; t <= 1; t++) {
                            ball(x + t * .088, y - .194, .875, .066, .081, .072, 0x218258);
                            ball(x + t * .088, y - .138, .898, .037, .039, .037, t ? 0xff414d : gold);
                        }
                    }
                }
            }
        }
        if (!['dome', 'saw', 'clock', 'loft', 'twin', 'deco', 'step', 'cinema'].includes(style)) {
            box(-.49, H + .498, -.29, .185, .891, .217, 0xb25837);
            box(-.49, H + .953, -.29, .269, .092, .271, sand);
        }
    }
    function courtyard(i, H, n, cols, accent) {
        const b = (x, y, z, w, h, d, c) => box(x, y, z, w, h, d, c, false);
        const trim = 0xffe6be, brick = 0xad5741, bronze = 0x465357;
        for (const s of [-1, 1]) {
            b(.883 * s, H / 2, -.719, .129, H, .086, trim);
            b(.961 * s, H / 2, .559, .086, H, .123, trim);
            for (let r = 1; r < n; r++) {
                let y = 1.6 + (r - .5) * 1.038;
                for (let k of [-.29, .29]) {
                    b(s * .969, y, k, .057, .707, .358, trim);
                    b(s * 1.004, y, k, .031, .612, .263, (r + i + s) % 4 === 0 ? 0xf9c875 : glass);
                    b(s * 1.024, y, k, .022, .629, .023, trim);
                    b(s * 1.024, y + .117, k, .023, .032, .285, trim);
                    b(s * 1.047, y - .348, k, .188, .064, .416, trim);
                    if ((i + r + s + (k > 0 ? 1 : 0)) % 3 === 0) {
                        b(s * 1.088, y - .267, k, .105, .102, .322, brick);
                        b(s * 1.088, y - .195, k, .13, .084, .307, 0x227e46);
                        for (let t = -1; t <= 1; t++)
                            ball(s * 1.107, y - .144, k + t * .081, .039, .037, .039, t ? 0xf85359 : gold);
                    }
                }
            }
            for (let y of [.178, .542, .906, 1.27])
                b(s * .972, y, 0, .056, .31, 1.308, 0xd1b793);
            b(s * 1.018, .807, .012, .057, .736, .593, trim);
            b(s * 1.054, .807, .012, .025, .621, .505, glass);
            for (let t = -1; t <= 1; t++)
                b(s * 1.072, .807, .012 + t * .13, .019, .61, .025, ink);
            b(s * 1.077, .827, .012, .032, .035, .525, ink);
            for (let y of [1.525, H - .114])
                b(s * .989, y, 0, .148, .096, 1.446, trim);
            for (let j = 0; j < 7; j++)
                b(s * 1.021, H - .209, -.57 + j * .19, .093, .113, .067, trim);
            cyl(.785 * s, H / 2, -.782, .029, .029, H, bronze, 6);
        }
        for (let y of [.178, .542, .906, 1.27])
            b(0, y, -.719, 1.57, .319, .071, 0xddc4a0);
        b(0, 1.524, -.756, 1.983, .103, .155, trim);
        b(0, H - .114, -.764, 2.008, .123, .149, trim);
        b(0, .655, -.776, .638, 1.301, .083, trim);
        b(0, .651, -.828, .506, 1.22, .043, accent);
        b(0, .988, -.859, .387, .354, .028, glass);
        b(0, .404, -.86, .357, .434, .032, 0x543728);
        b(.164, .697, -.892, .039, .17, .036, gold);
        for (let k = 0; k < 2; k++)
            b(0, .052 + .101 * k, -.922, .893 - .134 * k, .092, .408 - .146 * k, stone);
        for (let x of [-.542, .542]) {
            b(x, .941, -.796, .312, .571, .112, trim);
            b(x, .941, -.863, .247, .485, .033, glass);
            b(x, .941, -.886, .259, .041, .018, cream);
        }
        b(0, 1.352, -.884, .948, .085, .365, bronze);
        for (let j = 1; j < n; j++) {
            let y = 1.6 + (j - .5) * 1.038;
            for (let k = 0; k < cols; k++) {
                let x = 1.68 * ((k + .5) / cols - .5), w = 1.12 / cols;
                b(x, y, -.723, w + .067, .713, .049, trim);
                b(x, y, -.761, w, .611, .036, (i + j + k) % 5 === 0 ? 0xf6c27b : glass);
                b(x, y, -.786, .024, .619, .022, trim);
                b(x, y + .107, -.787, w, .027, .02, trim);
                b(x, y - .344, -.798, w + .104, .061, .159, trim);
                if ((i + j + k) % 4 === 0) {
                    b(x, y - .263, -.841, w, .094, .1, brick);
                    b(x, y - .188, -.849, w, .075, .113, 0x448542);
                }
            }
            if ((j + i) % 2 === 0) {
                let a = i % 3 === 0 ? 0 : i % 3 === 1 ? -.243 : .243;
                b(a, y - .368, -.936, 1.068, .085, .439, trim);
                for (let k = -4; k <= 4; k++)
                    b(a + k * .122, y - .174, -1.123, .022, .352, .024, ink);
                b(a, y + .005, -1.123, 1.055, .043, .041, bronze);
                for (let s of [-1, 1])
                    b(a + s * .505, y + .004, -.923, .034, .039, .424, bronze);
                b(a - .269, y + .007, -1.13, .37, .135, .118, brick);
                for (let t = -1; t <= 1; t++)
                    ball(a - .27 + t * .112, y + .09, -1.129, .081, .083, .074, t ? 0x2a954d : red);
            }
        }
        b(0, H - .019, -.787, 2.013, .064, .081, bronze);
        if (i % 2 === 0) {
            b(.362, .29, -.944, .095, .559, .092, woodTone);
            ball(.4, .692, -.974, .169, .207, .158, 0x448b46);
        }
    }
    const woodTone = 0x804c2e;
    function forecourt(i) {
        const M = parts.length, E = edges.length;
        promenade(i);
        for (const b of [...parts.slice(M), ...edges.slice(E)])
            b.translate(0, 0, -1.859);
        for (let r = 0; r < 3; r++)
            for (let k = 0; k < 6; k++)
                box((k - 2.5) * .406, .021, -3.158 - r * .185, .398, .034, .176, [0xc8b69b, 0xe6d4b8, 0xd7c3a4][(k + r + i) % 3], false);
        box(0, .041, -2.16, 2.425, .063, .149, 0xbeb9ad, false);
        for (let k = -4; k <= 4; k++)
            box(k * .256, .071, -2.151, .016, .006, .13, 0x69625b, false);
        for (let side of [-1, 1]) {
            box(.384 * side, .052, -2.801, .036, .014, 1.117, 0x936947, false);
            cyl(.399 * side, .21, -3.144, .103, .069, .317, 0xb55733, 8);
            ball(.399 * side, .463, -3.144, .121, .194, .117, 0x247449, 1);
        }
    }
    function promenade(i) {
        const wood = 0xb15b30;
        for (let k = 0; k < 6; k++)
            for (let row = 0; row < 2; row++)
                box((k - 2.5) * .406, .035, -1.021 + row * .358, .397, .018, .349, [0xdbc2a1, 0xeed7b8, 0xe1caaa][(k + i + row) % 3], false);
        box(0, .045, -.446, 2.438, .037, .072, 0xbfa689, false);
        for (let s of [-1, 1]) {
            let x = s * 1.042, z = -.819;
            if (s === -1 && i % 3 !== 0) {
                lamp(x, z);
                box(x, 1.023, z, .297, .033, .049, ink, false);
                for (let q of [-1, 1])
                    box(x + q * .087, 1.32, z, .018, .225, .026, ink, false);
            }
            else if (s === 1 && i % 3 === 0) {
                cyl(x, .176, z, .181, .144, .293, 0xb3633c, 8);
                cyl(x, .675, z, .039, .058, .77, wood, 7);
                ball(x, 1.038, z, .211, .427, .212, 0x137554, 1);
                ball(x, 1.286, z, .154, .305, .169, 0x65b746);
            }
            else {
                box(x, .146, z, .318, .202, .592, wood);
                for (let v = -1; v <= 1; v++) {
                    ball(x, .303, z + v * .159, .146, .119, .149, 0x288355);
                    ball(x, .408, z + v * .164, .076, .073, .085, v === 0 ? 0xffcc34 : 0xff4c4a);
                }
            }
        }
        if ([1, 8, 11, 13, 29, 31, 39].includes(i)) {
            let x = .48, z = -.831;
            cyl(x, .428, z, .221, .218, .048, cream);
            cyl(x, .252, z, .026, .043, .337, ink, 8);
            cyl(x, .085, z, .111, .149, .061, ink);
            cyl(x, .504, z, .056, .046, .095, white, 8);
            for (let q of [-1, 1]) {
                box(x + q * .291, .259, z, .192, .053, .232, wood);
                box(x + q * .39, .372, z, .038, .242, .232, wood);
                for (let k of [-1, 1])
                    box(x + q * .29, .152, z + k * .084, .024, .218, .027, ink, false);
            }
        }
        else if (i % 2) {
            box(.563, .357, -.813, .392, .588, .123, wood);
            box(.563, .376, -.743, .342, .462, .02, ink);
            for (let k = 0; k < 4; k++)
                box(.563, .488 - k * .075, -.727, k === 0 ? .241 : .179, .014, .017, k ? cream : gold, false);
        }
        else {
            for (let q of [-1, 1])
                box(.414 + q * .251, .17, -.87, .052, .23, .264, ink);
            for (let n = 0; n < 3; n++)
                box(.414, .312, -.972 + n * .108, .699, .05, .097, wood, false);
            box(.414, .512, -1, .694, .186, .055, wood);
        }
    }
    function site(i) {
        const yel = 0xffb217, metal = 0x516374, wood = 0xb77a44, brick = 0xc04f2c;
        const z = -4.198;
        box(0, .062, z, 2.36, .129, 2.056, 0xc79962);
        box(-.173, .183, z - .15, 1.806, .143, 1.391, stone);
        const rows = 3 + i % 5;
        for (let j = 0; j < rows; j++) {
            for (let k = 0; k < 5; k++)
                if (j < 2 || k !== 2)
                    box(-.866 + .339 * k + (j % 2) * .057, .359 + j * .175, z - .679, .328, .16, .173, (j + k) % 3 ? brick : 0xde7849, false);
            if (j < rows - 1)
                for (let k = 0; k < 3; k++)
                    box(-.942, .359 + j * .175, z - .422 + k * .323, .154, .164, .312, brick, false);
        }
        for (let s of [-1, 1]) {
            for (let q of [-1, 1])
                cyl(-.18 + s * .901, 1.237, z - .69 + q * .248, .026, .026, 2.246, metal, 6);
            for (let y of [1.035, 1.962])
                box(-.185, y, z - .69 + s * .189, 1.945, .08, .352, wood, false);
            box(-.183, 1.484, z - .399, 2.025, .046, .043, stone, false, 0, s * .479);
            for (let y of [.975, 1.959, 2.294])
                box(-.18, y, z - .69 + s * .255, 1.84, .041, .045, metal, false);
        }
        for (let j = 0; j < 3; j++)
            for (let k = 0; k < 2; k++)
                box(.334, .218 + j * .121, z + .082 + k * .154, .711, .113, .139, wood);
        for (let k = 0; k < 3; k++)
            ball(-.405 + k * .163, .22, z + .181, .263, .252, .24, 0x9e835e);
        if ([1, 13, 23, 32].includes(i)) {
            const x = .869;
            for (let q of [-1, 1])
                box(x + .103 * q, 1.788, z - .302, .052, 3.376, .138, yel);
            for (let j = 0; j < 10; j++)
                box(x, .356 + j * .314, z - .214, .347, .044, .046, yel, false, 0, j % 2 ? .91 : -.91);
            box(.028, 3.518, z - .3, 2.284, .13, .188, yel);
            box(.884, 3.241, z - .3, .395, .427, .417, yel);
            box(.884, 3.278, z - .08, .309, .226, .03, glass);
            box(-.664, 2.949, z - .282, .026, 1.043, .03, ink);
            ball(-.664, 2.421, z - .282, .074, .107, .079, ink);
        }
        for (let x of [-.981, .981]) {
            box(x, .425, z + .824, .092, .799, .105, metal);
            box(x, .172, z + .824, .351, .156, .293, ink);
            ball(x, .863, z + .824, .071, .098, .076, yel);
        }
        for (let j = 0; j < 13; j++)
            box((j - 6) * .169, .538, z + .824, .168, .212, .088, j % 2 ? white : red, false);
        sign('BAUSTELLE', 0, .548, z + .881, 1.101, .246, '#ffb51c', '#202535');
        if (isEnd(i)) return;
        for (let x of [-.88, .907]) {
            box(x, .078, -2.633, .311, .081, .314, ink);
            cyl(x, .316, -2.633, .033, .133, .411, 0xff5824, 8);
            cyl(x, .323, -2.633, .073, .093, .092, white, 8);
        }
    }
    function checkDecor(group, i) {
        group.updateMatrixWorld(true);
        const bounds = new T.Box3().setFromObject(group, true);
        if (bounds.min.z < -CORNER / 2 - depth || bounds.max.z > -CORNER / 2 || bounds.min.x < -SPACE_W / 2 || bounds.max.x > SPACE_W / 2)
            throw Error('Lot ' + i + JSON.stringify(bounds));
        group.userData.bounds = [bounds.min.toArray(), bounds.max.toArray()];
    }
    function stages(i, mp, me, mn) {
        const parent = g, oldParts = parts, oldEdges = edges;
        parts = oldParts.splice(mp);
        edges = oldEdges.splice(me);
        begin('Haus · ' + (isEnd(i) ? kiosks : designs)[i][1]);
        const built = g;
        for (let child of parent.children.slice(mn))
            built.add(child);
        if (!isEnd(i)) forecourt(i);
        finish();
        checkDecor(built, i);
        parent.add(built);
        begin('Baustelle · ' + names[i]);
        const digging = g;
        site(i);
        if (isEnd(i)) {
            // Fit the crane independently, keeping the site centred during construction.
            const ratio = (END_STRIP - .055) / (2.11 * END_BUILD_SCALE);
            const fit = new T.Matrix4().makeScale(ratio, ratio, ratio).setPosition(0, 0, -4.217 * (1 - ratio));
            for (const part of [...parts, ...edges, ...digging.children]) part.applyMatrix4(fit);
        }
        finish();
        checkDecor(digging, i);
        parent.add(digging);
        g = parent;
        parts = oldParts;
        edges = oldEdges;
        lots[i] = { built, digging, owned: null, rise: 1 };
    }
    function simmering() {
        const copper = 0xc45834, steel = 0x31475a;
        box(0, .097, -1, 2.784, .172, 3.55, 0xadada5);
        for (let x of [-.79, .79]) {
            cyl(x, 2.54, -2.199, .178, .339, 4.76, copper, 16);
            for (let j = 0; j < 5; j++) {
                let v = .257 - j * .016;
                cyl(x, 3.044 + j * .419, -2.199, v, v + .009, .205, j % 2 ? white : red, 16);
            }
            cyl(x, 4.987, -2.199, .214, .22, .141, steel, 16);
            cyl(x, 5.067, -2.199, .135, .135, .024, ink, 16);
            for (let j of [2.41, 3.05]) {
                cyl(x, j, -2.199, .39, .39, .056, steel, 16);
                add(new T.TorusGeometry(.366, .021, 5, 16), x, j + .201, -2.199, gold, false, 0, pi / 2);
            }
        }
        box(-.414, 1.052, -.708, 1.772, 1.836, 1.834, 0xab4c32);
        // One pitched hall roof with folded zinc seams and glazed skylights.
        hip(-.414, 1.965, -.708, 1.864, .462, 1.978, steel, .018);
        box(-.414, 2.423, -.708, .096, .075, 2.01, 0x8299a1, false);
        const slope = Math.atan2(.462, .932 * .982);
        for (const side of [-1, 1]) {
            for (const dz of [-.949, -.468, 0, .468, .949])
                box(-.414 + side * .474, 2.206, -.708 + dz, 1.027, .032, .036, 0x72838e, false, 0, -side * slope);
            for (const dz of [-.7, -.235, .235, .7]) {
                box(-.414 + side * .474, 2.214, -.708 + dz, .548, .051, .351, 0x96a9b0, false, 0, -side * slope);
                box(-.414 + side * .49, 2.242, -.708 + dz, .482, .019, .29, 0x45768b, false, 0, -side * slope);
            }
        }
        for (let k = 0; k < 3; k++) {
            let x = -1.003 + k * .579;
            box(x, 1.205, .239, .412, .95, .097, cream, false);
            box(x, 1.2, .302, .328, .849, .049, glass, false);
            for (let l of [-.194, .118])
                box(x, 1.204 + l, .333, .33, .041, .032, 0xfdb951, false);
        }
        for (let z of [-1.392, -.925, -.458, .009])
            box(-1.309, 1.12, z, .051, 1.045, .266, glass, false);
        for (let j of [.381, 1.831])
            box(-.414, j, -.714, 1.867, .113, 1.947, cream, false);
        cyl(.909, 1.205, -.77, .429, .435, 2.032, 0x8ca5b6, 16);
        for (let j of [.289, .828, 1.53, 2.192])
            cyl(.909, j, -.77, .466, .466, .082, steel, 16);
        ball(.909, 2.21, -.77, .415, .207, .418, teal, 1);
        for (let k = 0; k < 3; k++) {
            let x = .621 + k * .245;
            cyl(x, .685, .088, .061, .061, .994, k === 1 ? red : gold, 8);
            cyl(x, 1.168, -.118, .062, .062, .484, k === 1 ? red : gold, 8, pi / 2);
        }
        box(-.415, 1.854, .329, 1.693, .353, .068, ink);
        sign('SIMMERING', -.415, 1.854, .371, 1.636, .315, '#243849', '#ffda7c');
        for (let x of [-1.115, 1.114]) {
            box(x, .237, .498, .473, .187, .312, cream, false);
            ball(x, .421, .498, .226, .221, .143, teal);
        }
    }
    function eventSymbol(heart) {
        const shape = new T.Shape();
        if (heart) {
            shape.moveTo(0, -.8);
            shape.bezierCurveTo(-.21, -.54, -.991, -.08, -.964, .419);
            shape.bezierCurveTo(-.953, .995, -.258, 1.064, 0, .543);
            shape.bezierCurveTo(.258, 1.064, .953, .995, .964, .419);
            shape.bezierCurveTo(.991, -.08, .21, -.54, 0, -.8);
        }
        else {
            shape.moveTo(-.697, .433);
            shape.bezierCurveTo(-.686, 1.41, .822, 1.36, .736, .409);
            shape.bezierCurveTo(.697, -.017, .19, .021, .19, -.38);
            shape.lineTo(-.19, -.38);
            shape.bezierCurveTo(-.19, .25, .334, .171, .334, .53);
            shape.bezierCurveTo(.334, .884, -.301, .929, -.31, .433);
            shape.closePath();
            cyl(0, .672, -1, .19, .19, .292, 0x12609a, 16, pi / 2);
        }
        const col = heart ? 0xd52348 : 0x12609a;
        add(new T.ExtrudeGeometry(shape, { depth: .208, bevelSegments: 2, steps: 1, bevelSize: .038, bevelThickness: .047, curveSegments: 9 }), 0, 1.375, -1.104, col, true);
        cyl(0, .168, -1, .821, .881, .28, ink);
        cyl(0, .334, -1, .824, .82, .057, gold);
        cyl(0, .539, -1, .057, .06, .36, gold, 8);
    }
    const names = [];
    function flag(x, z) { cyl(x, 1.78, z, .027, .039, 3.55, ink, 7); for (let n = 0; n < 3; n++)
        box(x + .39, 3.4 - n * .154, z, .76, .158, .039, n === 1 ? white : red, false); }
    const swings = [];
    // Gate offsets in the play area's local coordinates. Each approach is
    // one continuous surface from the street edge to the rubber mat.
    const gateOffset = slide => slide ? -.43 : -.85;
    function playgroundPath(slide) {
        const scale = END_WIDTH / depth;
        const gate = CORNER_PAD + gateOffset(slide) * scale;
        const matEdge = CORNER_PAD + (slide ? -1.34 : -.779) * scale;
        const street = (slide ? 8.83 : 8.97) * .917 * fit;
        const start = 12.35 * .917 * fit;
        const turn = SHOULDER - .17, half = .126;
        const outline = [
            [start, street - half], [turn + half, street - half],
            [turn + half, gate - half], [matEdge, gate - half],
            [matEdge, gate + half], [turn - half, gate + half],
            [turn - half, street + half], [start, street + half],
        ];
        const shape = new T.Shape(outline.map(([x, z]) =>
            slide ? new T.Vector2(x, -z) : new T.Vector2(z, -x)));
        const paving = new T.ExtrudeGeometry(shape, { depth: .146 * scale, bevelEnabled: false });
        add(paving, 0, 0, 0, 0xe9ce99, false, 0, -pi / 2);
    }
    function playground(c, slide) {
        const timber = 0xb46a32, sand = 0xffda88, blue = 0x2784b4;
        oriented(c, c, 0, () => {
            box(0, .074, 0, 3.45, .076, 3.45, grass, false);
            box(.12, .122, .391, 2.92, .048, 2.34, slide ? 0x56b9b2 : 0xe98859, false);
            for (const axis of [-1, 1]) {
                function rail(edge, a, b) {
                    const x = t => axis > 0 ? t : edge;
                    const z = t => axis > 0 ? edge : t;
                    const n = Math.ceil((b - a) / .315);
                    for (let k = 0; k <= n; k++) {
                        const t = a + (b - a) * k / n;
                        box(x(t), .326, z(t), .081, .454, .081, timber, false);
                        ball(x(t), .554, z(t), .058, .042, .058, cream);
                    }
                    for (const y of [.218, .46])
                        box(x((a + b) / 2), y, z((a + b) / 2), axis > 0 ? b - a : .06,
                            .063, axis > 0 ? .06 : b - a, 0xf2b65c, false);
                }
                rail(1.655, -1.59, 1.59);
                if (axis === (slide ? -1 : 1)) {
                    rail(-1.655, -1.59, gateOffset(slide) - .39);
                    rail(-1.655, gateOffset(slide) + .39, 1.59);
                } else {
                    rail(-1.655, -1.59, 1.59);
                }
            }
            if (slide) {
                // A covered climbing tower, ladder and curved slide with a flat runout.
                for (const x of [.465, 1.188]) for (const z of [.054, .82])
                    box(x, .974, z, .093, 1.69, .093, timber);
                box(.826, 1.004, .437, .891, .11, .911, gold);
                hip(.826, 1.779, .437, 1.099, .448, 1.124, red, .06);
                for (const z of [.054, .82]) {
                    box(.826, 1.42, z, .761, .081, .078, teal);
                    for (const x of [.65, .826, 1.002])
                        box(x, 1.214, z, .046, .32, .046, cream, false);
                }
                for (let k = 0; k < 4; k++)
                    box(1.214, .304 + k * .192, .437, .132, .066, .737, blue, false);
                const points = [[-1.11, .259], [-.81, .259], [-.61, .325], [.201, .982], [.467, 1.031]];
                for (let k = 1; k < points.length; k++) {
                    const [x, y] = points[k - 1], [u, v] = points[k];
                    const angle = Math.atan2(v - y, u - x), length = Math.hypot(u - x, v - y) + .032;
                    box((x + u) / 2, (y + v) / 2, .437, length, .071, .572, blue, false, 0, angle);
                    for (const side of [-1, 1])
                        box((x + u) / 2, (y + v) / 2 + .08, .437 + side * .285, length, .161, .057, gold, false, 0, angle);
                }
                // Timber sandpit with a pail and a tiny sandcastle.
                box(.636, .144, -1.057, 1.52, .072, .862, sand, false);
                for (const s of [-1, 1]) {
                    box(.636 + .742 * s, .195, -1.057, .081, .165, .886, timber);
                    box(.636, .195, -1.057 + s * .421, 1.51, .165, .082, timber);
                    cyl(.818 + s * .158, .307, -1.054, .107, .135, .25, 0xeab04a, 8);
                }
                cyl(.236, .292, -1.074, .146, .102, .219, red);
                cyl(.236, .405, -1.074, .119, .119, .015, 0x802a24);
            } else {
                // Clear the full sweep of the swings on both sides of the beam.
                for (const x of [-.983, 1.15]) {
                    for (const s of [-1, 1])
                        box(x, .955, .355 + s * .34, 1.801, .109, .112, timber, true, Math.PI / 2, Math.atan2(1.62, .68 * s));
                    box(x, .641, .355, .085, .083, 1.016, teal);
                }
                box(.084, 1.783, .355, 2.446, .149, .151, teal);
                for (const x of [-.41, .574]) {
                    const first = parts.length;
                    for (const side of [-1, 1])
                        cyl(side * .237, -.61, 0, .022, .022, 1.22, ink, 7);
                    box(0, -1.233, 0, .568, .084, .3, x < 0 ? gold : red, false);
                    const seat = new T.Mesh(mergeGeometries(parts.splice(first)), mat);
                    seat.position.set(c + x, 1.783, c + .355);
                    seat.castShadow = true;
                    g.add(seat);
                    swings.push(seat);
                }
                // Low balance posts.
                for (let k = 0; k < 5; k++) {
                    const x = -.114 + k * .351, z = -1.116 + .097 * Math.cos(k * Math.PI);
                    const h = .188 + (k % 3) * .083;
                    cyl(x, .11 + h / 2, z, .128, .148, h, timber, 10);
                    cyl(x, .128 + h, z, .132, .132, .047, [blue, gold, red][k % 3], 10);
                }
            }
        });
    }
    for (let p of spaces) {
        let i = p.index, j = i % 10, a = -Math.floor(i / 10) * pi / 2, u = j ? (5 - j) * SPACE_W : INNER_HALF + depth + CORNER / 2, v = INNER_HALF + depth + CORNER / 2;
        let name = ({ 0: 'START', 10: 'GEFÄNGNIS', 20: 'RASTPLATZ', 30: 'POLIZEI' })[i] || p.name.de;
        names.push(name);
        begin(name, u * Math.cos(a) + v * Math.sin(a), v * Math.cos(a) - u * Math.sin(a), a);
        const property = p.kind === 'property', w = spaceRect(i).w - .034;
        if (j) {
            const z = -(CORNER + depth) / 2;
            box(0, -.023, z, w, .041, depth - .025, 0x849779, false);
            if (!isEnd(i)) lotGarden(i, p.kind, z);
        }
        else {
            const offset = -(CORNER + depth) / 2;
            box(offset, .021, offset, depth, .065, depth, 0x93bd57, false);
            if (i % 20 === 0) for (let sign of [-1, 1])
                borderBed(offset + sign * 1.52, offset, .32, 3.37, 8);
        }
        let mp = parts.length, me = edges.length, mn = g.children.length;
        function moveBehind() {
            const dx = 0;
            const scale = property ? (isEnd(i) ? 1 : .925) : p.kind === 'station' ? .853 : p.kind === 'tax' ? .834 : .813;
            const dz = property ? (isEnd(i) ? -4.217 - .425 : -4.215) : -(CORNER + depth) / 2 + (p.kind === 'tax' ? -.125 : scale);
            const transform = new T.Matrix4().makeScale(scale, scale, scale).setPosition(dx, 0, dz);
            let bounds = new T.Box3();
            for (let b of [...parts.slice(mp), ...edges.slice(me)]) {
                b.applyMatrix4(transform);
                b.computeBoundingBox();
                bounds.union(b.boundingBox);
            }
            for (let m of g.children.slice(mn)) {
                m.applyMatrix4(transform);
                bounds.expandByObject(m);
            }
            g.userData.lot = [dx, dz, scale, scale];
            g.userData.footprint = [bounds.min.x, bounds.max.x, bounds.min.z, bounds.max.z];
            if (bounds.min.x < -SPACE_W / 2 + .065 || bounds.max.x > SPACE_W / 2 - .065 || bounds.min.z < -CORNER / 2 - depth || bounds.max.z > -CORNER / 2)
                throw Error(name + ' outside its field ' + g.userData.footprint);
        }
        if (j) {
            if (property && isEnd(i)) cornerShop(i);
            else if (property) townhouse(i);
            else if (p.kind === 'station') station(p);
            else if (p.kind === 'tax') {
                const trim = i === 4 ? 0xb16843 : 0x51677b, slate = i === 4 ? 0x236658 : 0x313e59;
                g.userData.office = 'Finanzamt';
                box(0, 1.94, 0, 2.38, 3.88, 1.46, 0xffe6bb);
                for (let y of [.14, 1.96, 3.84])
                    box(0, y, 0, 2.55, .14, 1.61, cream);
                for (let x of [-.89, -.296, .296, .89])
                    for (let y of [2.41, 3.29]) {
                        box(x, y, 0, .446, .72, 1.51, trim, false);
                        box(x, y, 0, .325, .598, 1.557, glass, false);
                        box(x, y + .124, 0, .33, .041, 1.583, cream, false);
                        box(x, y - .354, 0, .484, .061, 1.66, white, false);
                    }
                for (let x of [-.85, .85])
                    box(x, .955, .746, .34, .886, .063, glass);
                box(0, .875, .747, .733, 1.391, .08, 0x563526);
                box(0, .871, .803, .038, 1.366, .05, gold);
                for (let x of [-1.063, -.482, .482, 1.063]) {
                    cyl(x, 1, .913, .081, .114, 1.67, cream, 10);
                    for (let y of [.226, 1.793])
                        box(x, y, .913, .266, .144, .29, white);
                }
                for (let k = 0; k < 2; k++)
                    box(0, .063 + k * .119, .868, 2.529 - k * .115, .117, .688 - k * .174, stone);
                box(0, 1.975, .864, 2.59, .396, .418, ink);
                sign('FINANZAMT', 0, 1.981, 1.079, 2.42, .372, '#132f46', '#ffe09b');
                hip(0, 3.91, 0, 2.62, .76, 1.676, slate, .75);
                hip(0, 3.89, .681, 2.39, .707, .51, cream, .01);
                cyl(0, 4.111, .96, .207, .207, .065, gold, 12, pi / 2);
                if (i === 38) {
                    for (let x of [-.888, .888]) {
                        box(x, 4.54, -.27, .266, 1.244, .287, trim);
                        box(x, 5.135, -.27, .342, .148, .352, cream);
                    }
                }
                else {
                    cyl(0, 5.016, 0, .021, .028, 1.08, ink, 8);
                    for (let k = 0; k < 3; k++)
                        box(.386, 5.439 - k * .157, 0, .747, .155, .05, k === 1 ? white : red, false);
                }
            }
            else if (p.kind === 'utility') {
                if (i === 12)
                    simmering();
                else {
                    cyl(0, .19, -1, .91, .96, .38, stone, 16);
                    cyl(0, 1.35, -1, .585, .769, 2.14, 0xb05a3b, 16);
                    for (let k = 0; k < 12; k++) {
                        let a = pi * k / 6;
                        box(Math.sin(a) * .688, 1.33, -1 + Math.cos(a) * .688, .16, .71, .071, glass, false, a);
                    }
                    cyl(0, 2.46, -1, .931, .588, .366, cream, 16);
                    cyl(0, 3.073, -1, .919, .919, .918, 0xc96a43, 16);
                    for (let k = 0; k < 16; k++) {
                        let a = pi * k / 8;
                        box(Math.sin(a) * .913, 3.08, -1 + Math.cos(a) * .913, .21, .526, .06, glass, false, a);
                    }
                    for (let y of [2.713, 3.498])
                        cyl(0, y, -1, .978, .978, .121, cream, 16);
                    cyl(0, 4.158, -1, .14, 1.032, 1.244, teal, 16);
                    cyl(0, 4.913, -1, .025, .113, .36, gold, 8);
                    box(0, .536, -.262, .41, 1.07, .064, 0x56372a);
                    box(0, 1.918, -.31, 1.58, .351, .23, ink);
                    sign('WASSERWERK', 0, 1.918, -.187, 1.534, .325);
                    for (let x of [-.86, .86])
                        tree(x, -1.38, 1.05);
                }
            }
            else {
                eventSymbol(p.kind === 'community');
                for (let x of [-.94, .94])
                    ball(x, .28, -1, .208, .36, .208, 0x299452);
            }
            moveBehind();
            if (property)
                stages(i, mp, me, mn);
        }
        else {
            const offset = -(CORNER + depth) / 2;
            if (i === 0 || i === 20) {
                // Card stacks sit at the two opposite corners of the inset city.
                const height = (DECK_Y - PRINT_Y - .023) / (END_WIDTH / depth);
                box(offset, height / 2, offset, 2.73, height, 3.38, cream);
                box(offset, height - .054, offset, 2.78, .102, 3.4, teal);
                if (i === 0)
                    flag(offset - 1.57, offset - 1.48);
                else
                    borderBed(offset, offset + 1.58, 2.2, .22, 7);
            }
            else {
                playground(offset, i === 10); yield;
            }
        }
        finish(); yield;
        // Use the print's centreline on all four sides. The seven full
        // lots share a uniform model scale; grass fills their side margins.
        const band = INSET - CORE_EDGE;
        // The second lots meet at right angles. Give them a square inner
        // boundary and reserve the intervening strip for the end houses.
        const shoulder = SHOULDER;
        const short = END_STRIP;
        const nearEnd = j === 2 || j === 8;
        const offset = (CORNER + depth) / 2;
        const tile = spaceRect(i);
        const along = tile.cx * Math.cos(a) - tile.cz * Math.sin(a);
        const end = isEnd(i);
        const scale = !j ? END_WIDTH / depth : end ? END_BUILD_SCALE
            : nearEnd ? (INSET - shoulder) / depth : band / depth;
        const x = !j ? CORNER_PAD + offset * scale : end ? Math.sign(along) * END_HOUSE : along;
        const center = end ? END_CENTER : nearEnd ? (shoulder + INSET) / 2 : CORE_EDGE + band / 2;
        const z = !j ? x : end ? center + 4.217 * scale : center + offset * scale;
        g.userData.spaceIndex = i;
        if (end) {
            // The compact houses sit beyond the corner pad. Only the flat
            // grass base changes aspect ratio, never a house or a crane.
            const base = g.children.find(o => o.isMesh);
            base.scale.x = 1.47 / (SPACE_W * scale);
            base.scale.z = short / (depth * scale);
            base.position.z = offset * base.scale.z - 4.217;
        }
        g.scale.setScalar(scale);
        g.position.set(x * Math.cos(a) + z * Math.sin(a), 0, z * Math.cos(a) - x * Math.sin(a));
        if (!j) {
            // Keep the square corner lawn and its two verges separate.
            begin('Eckgarten', 0, 0, a);
            const c = END_CENTER;
            const lawn = INSET - shoulder;
            box(shoulder + lawn / 2, -.032, shoulder + lawn / 2, lawn, .047, lawn, grass, false);
            const verge = shoulder - CORE_EDGE;
            const margin = CORE_EDGE + verge / 2;
            box(margin, -.032, margin, verge, .047, verge, grass, false);
            for (const axis of [-1, 1])
                box(axis > 0 ? margin : c - END_WIDTH / 2, -.032, axis > 0 ? c - END_WIDTH / 2 : margin,
                    axis > 0 ? verge : lawn, .047, axis > 0 ? lawn : verge, grass, false);
            for (const axis of [-1, 1]) {
                const mid = (CORE_EDGE + shoulder) / 2, pos = (CORE_EDGE + 2.5 * SPACE_W) / 2;
                box(axis > 0 ? mid : pos, -.031, axis > 0 ? pos : mid, axis > 0 ? shoulder - CORE_EDGE : CORE_EDGE - 2.5 * SPACE_W,
                    .046, axis > 0 ? CORE_EDGE - 2.5 * SPACE_W : shoulder - CORE_EDGE, grass, false);
            }
            // The paired street signs share a tiled island. Planting stays
            // below their lettering even before either property is sold.
            for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++)
                box(c + u * .32, .002, c + v * .32, .314, .037, .314,
                    (u + v) % 2 ? 0xbda991 : 0xe7d3b0, false);
            box(c - .157, .067, c - .157, .598, .105, .598, stone, false);
            box(c - .157, .128, c - .157, .619, .036, .619, 0xd8ae60, false);
            for (const u of [-.143, .143]) for (const v of [-.143, .143]) {
                const px = c - .157 + u, pz = c - .157 + v;
                ball(px, .219, pz, .156, .124, .156, 0x288052, 1);
                ball(px, .322, pz, .064, .052, .064, u === v ? white : red, 1);
            }
            for (const axis of [-1, 1]) {
                const d = shoulder + .046;
                box(axis > 0 ? d : c, .012, axis > 0 ? c : d, axis > 0 ? .076 : .84, .032, axis > 0 ? .84 : .076, stone, false);
                if (i === 10 || i === 30) {
                    if (axis === 1) playgroundPath(i === 10);
                    continue;
                }
                const m = (CORE_EDGE + shoulder) / 2;
                borderBed(axis > 0 ? m : CORNER_PAD, axis > 0 ? CORNER_PAD : m,
                    axis > 0 ? .52 : END_WIDTH - .14, axis > 0 ? END_WIDTH - .14 : .52, 5);
            }
            finish(); yield;
        } else if (!end) {
            begin('Grünstreifen', along * Math.cos(a) + center * Math.sin(a), center * Math.cos(a) - along * Math.sin(a), a);
            g.userData.vergeIndex = i;
            box(0, -.033, 0, SPACE_W, .048, nearEnd ? INSET - shoulder : band, grass, false);
            if (nearEnd) {
                for (const side of [-1, 1]) {
                    const gate = [12, 28].includes(i) && side === Math.sign(along);
                    borderBed(side * 1.078, gate ? .351 : 0, .263, INSET - shoulder - (gate ? .845 : .143), gate ? 6 : 8);
                }
            }
            finish(); yield;
        }
    }
    function oriented(x, z, yaw, draw) {
        const first = parts.length, edge = edges.length;
        draw();
        for (const mesh of [...parts.slice(first), ...edges.slice(edge)])
            mesh.rotateY(yaw).translate(x, 0, z);
    }
    buildCorners({ begin, finish, box, cyl, ball, hip, tree, lamp, bench, sign, borderBed, oriented }, lang); yield;
    board.position.y = PRINT_Y + .023;
    board.updateMatrixWorld(true);
    const solids = board.userData.solids = [];
    function obstacle(group, x, z, w, d, h) {
        const pos = group.localToWorld(new T.Vector3(x, h, z));
        const scale = group.getWorldScale(new T.Vector3());
        const yaw = new T.Euler().setFromQuaternion(group.getWorldQuaternion(new T.Quaternion()), 'YXZ').y;
        const solid = { x: pos.x, z: pos.z, hw: w * scale.x / 2, hd: d * scale.z / 2, yaw, top: pos.y };
        solids.push(solid);
        return solid;
    }
    for (const b of footprints) obstacle(core, b.x, b.z, b.halfW * 2, b.halfD * 2, b.height);
    const cathedral = core.getObjectByName('Stephansdom');
    obstacle(cathedral, 0, 0, 3.2, 6.05, 6.62);
    obstacle(cathedral, tx, tz, 1.57, 1.57, 14.33);
    for (const x of [-.989, .989]) for (const z of [-2.49, 2.49])
        obstacle(cathedral, x, z, 1.02, 1.02, 8.1);
    obstacle(wheel, 0, 0, 9.84, 1.55, Y + R + .1);
    obstacle(core.getObjectByName('Sparschwein'), 0, 0, 4.26, 5.86, 4.84);
    const corners = board.children.slice(-4);
    obstacle(corners[1], -1.368, -1.402, 1.23, 1.26, 2.7);
    obstacle(corners[3], 1.382, -.04, 1.41, 3.84, 2.51);
    for (const group of board.children) {
        const i = group.userData.spaceIndex;
        if (i == null) continue;
        if (i % 10 === 0) {
            const c = -(CORNER + depth) / 2;
            if (i % 20 === 0) obstacle(group, c, c, 2.84, 3.39, 1.4);
            continue;
        }
        const [left, right, back, front] = group.userData.footprint;
        const lot = lots[i];
        const maxY = lot ? lot.built.userData.bounds[1][1] :
            new T.Box3().setFromObject(group, true).max.y / group.scale.y - board.position.y / group.scale.y;
        const wall = obstacle(group, (left + right) / 2, (back + front) / 2, right - left, front - back, maxY);
        if (lot) {
            lot.wall = wall;
            lot.roof = wall.top;
            lot.crane = board.position.y + lot.digging.userData.bounds[1][1] * group.scale.y;
        }
    }
    const pig = core.getObjectByName('Sparschwein');
    const material = pig.children.find(o => o.name.includes('Porzellan')).material;
    material.emissive.set(0xffcc66);
    material.emissiveIntensity = 0;
    // Clip only the purchased model, including its signs and outlines.
    // The thin brass frame follows the build height like a moving scaffold.
    function construction(lot) {
        const plane = new T.Plane(new T.Vector3(0, -1, 0), board.position.y);
        const originals = [];
        lot.built.traverse(o => {
            if (!o.material) return;
            originals.push([o, o.material]);
            o.material = o.material.clone();
            o.material.clippingPlanes = [plane];
            o.material.clipShadows = true;
        });
        const [l, r, back, front] = lot.built.parent.userData.footprint;
        const frame = new T.Group();
        const glow = new T.MeshBasicMaterial({ color: 0xffca53 });
        for (const side of [-1, 1]) {
            const bar = new T.Mesh(new T.BoxGeometry(r - l + .07, .047, .035), glow);
            bar.position.set((l + r) / 2, 0, side > 0 ? front + .028 : back - .028);
            frame.add(bar);
            const end = new T.Mesh(new T.BoxGeometry(.035, .047, front - back + .08), glow);
            end.position.set(side > 0 ? r + .028 : l - .028, 0, (front + back) / 2);
            frame.add(end);
        }
        lot.built.add(frame);
        return {
            reveal(progress) {
                const phase = T.MathUtils.clamp((progress - .1) / .86, 0, 1);
                const steps = phase * 5;
                const fraction = steps % 1;
                const height = (Math.floor(steps) + T.MathUtils.smoothstep(fraction, 0, 1)) / 5;
                plane.constant = board.position.y + (lot.roof - board.position.y) * height + .003;
                frame.position.y = height * lot.built.userData.bounds[1][1];
                frame.scale.y = 1 - T.MathUtils.smoothstep(phase, .92, 1);
                lot.built.visible = phase > 0;
                lot.digging.visible = progress < .13;
                lot.digging.scale.y = Math.max(.001, 1 - T.MathUtils.smoothstep(progress, 0, .13));
                lot.wall.top = Math.max(plane.constant, board.position.y + (lot.crane - board.position.y) * lot.digging.scale.y);
            },
            close() {
                frame.removeFromParent();
                for (const child of frame.children) child.geometry.dispose();
                glow.dispose();
                for (const [o, material] of originals) {
                    o.material.dispose();
                    o.material = material;
                }
                lot.digging.scale.y = 1;
            }
        };
    }
    function frame(owners, dt, hit, hop, paused) {
        if (!paused && !still.matches) {
            railTime = (railTime + Math.min(dt, .09)) % 32;
            runTrams(railTime);
            animateCity(Math.min(dt, .09));
            turnWheel(Math.min(dt, .09));
            swings.forEach((seat, i) => {
                seat.rotation.x = .197 * Math.sin(railTime * pi * (i ? .75 : .8125) + i * 1.7);
            });
        }
        pig.position.y = hop * .32;
        material.emissiveIntensity = hit * .64;
        for (const i in lots) {
            const lot = lots[i], on = !!owners[i];
            if (lot.owned !== on) {
                const purchased = on && lot.owned === false && !still.matches;
                lot.build?.close();
                lot.build = purchased ? construction(lot) : null;
                lot.rise = purchased ? 0 : 1;
                lot.owned = on;
                lot.built.visible = on;
                lot.digging.visible = !on;
                lot.wall.top = on ? lot.roof : lot.crane;
            } else if (lot.build && !paused) {
                lot.rise = still.matches ? 1 : Math.min(1, lot.rise + dt / 2.5);
            }
            if (lot.build) {
                lot.build.reveal(lot.rise);
                if (lot.rise >= 1) {
                    lot.build.close();
                    lot.build = null;
                    lot.wall.top = lot.roof;
                }
            }
        }
    }
    function dispose() {
        for (const lot of Object.values(lots)) lot.build?.close();
        const resources = new Set();
        board.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry)
            resources.add(o.geometry); if (o.material) {
            resources.add(o.material);
            if (o.material.map)
                resources.add(o.material.map);
        } });
        resources.forEach(item => item.dispose());
    }
    return { board, frame, dispose };
}
