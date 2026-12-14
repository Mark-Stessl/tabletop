import { BOARD_MARGIN, CORNER, spaceRect } from './geometry';

// Each local +x and +z faces an outer edge. The two negative axes carry
// the L-shaped walking route and must stay open in every corner.
export function buildCorners({ begin, finish, box, cyl, ball, hip, tree, lamp, bench, sign, borderBed }, lang) {
    const cream = 0xffedc9, brass = 0xdca349, ink = 0x203347, stone = 0x818893;
    const red = 0xc5352c, pine = 0x20664a, wood = 0x904923, blue = 0x204983;
    const edge = CORNER / 2 + BOARD_MARGIN - .23;
    const names = lang === 'en'
        ? ['START', 'JAIL', 'REST STOP', 'POLICE']
        : ['START', 'GEFÄNGNIS', 'RASTPLATZ', 'POLIZEI'];

    function conifer(x, z, h) {
        cyl(x, h * .21, z, .065, .088, h * .42, wood, 8);
        for (let k = 0; k < 3; k++) {
            cyl(x, h * (.43 + k * .182), z, .018, h * (.236 - .038 * k),
                h * .45, [0x155539, 0x267052, 0x418955][k], 9);
        }
    }

    function tent(x, z, color, size) {
        const h = .83 * size;
        box(x, .054, z, 1.24 * size, .065, 1.11 * size, 0xb69b69, false);
        hip(x, .084, z, 1.18 * size, h, 1.05 * size, color, .025);
        // Recessed flap, centre seam, ridge pole and four ground pegs.
        hip(x, .085, z + .531 * size, .71 * size, h * .81, .02, cream, .029);
        hip(x, .085, z + .546 * size, .54 * size, h * .67, .022, 0x402c29, .029);
        box(x, h + .09, z, .046, .044, 1.16 * size, wood, false);
        for (const a of [-1, 1]) for (const b of [-1, 1]) {
            cyl(x + a * .59 * size, .125, z + b * .515 * size, .021, .03, .17, ink, 6);
        }
    }

    function campsite() {
        tent(-1.36, 1.34, 0xe87529, .96);
        tent(1.38, 1.4, 0x238a87, .87);
        conifer(-1.55, -1.51, 1.65);
        conifer(-.99, -1.33, 1.09);
        conifer(1.95, .53, 1.34);
        conifer(1.97, -.18, .98);
        const x = 1.26, z = -1.14;
        cyl(x, .059, z, .495, .516, .064, 0xb8a079, 16);
        for (let j = 0; j < 11; j++) {
            const a = j * Math.PI * 2 / 11;
            ball(x + .383 * Math.cos(a), .133, z + .383 * Math.sin(a), .105, .086, .11, stone, 1);
        }
        for (const s of [-1, 1]) {
            box(x, .158, z, .57, .091, .096, wood, false, .78 * s);
            ball(x + .109 * s, .32, z, .122, .192, .105, 0xf45822, 1);
        }
        ball(x, .373, z + .06, .126, .291, .132, 0xffba24, 1);
        bench(1.26, -1.76);
        borderBed(.05, 1.8, 1.21, .316, 6);
        for (let j = 0; j < 8; j++) box(2.23, .228, -1.8 + j * .54, .08, .42, .084, wood, false);
        for (const y of [.182, .35]) box(2.23, y, .085, .06, .064, 3.9, wood, false);
    }

    function jail() {
        // Match arrangeOnSpace(10, ..., 'jail'): the long axis of the
        // courtyard is local X. Visitors use the path outside its bars.
        const left = -.82, right = 2.08, front = .714, back = 2.023;
        box(.63, .012, 1.369, 2.89, .054, 1.304, 0xbdb9ad, false);
        for (let k = 0; k < 6; k++) box(-.61 + k * .493, .04, 1.369, .012, .002, 1.24, stone, false);
        for (const z of [front, back]) {
            box(.63, .133, z, 2.96, .18, .076, stone);
            box(.63, 1.044, z, 2.96, .072, .075, ink);
            for (let j = 1; j < 16; j++) {
                box(left + (right - left) * j / 16, .607, z, .028, .877, .033, ink, false);
            }
            for (const x of [left, right, .08, .992]) {
                box(x, .59, z, .083, 1.118, .092, ink);
                box(x, 1.17, z, .122, .075, .122, brass);
            }
        }
        for (const x of [left, right]) {
            for (let j = 1; j < 8; j++) box(x, .56, front + j * .164, .034, 1, .034, ink, false);
            for (const y of [.14, 1.042]) box(x, y, 1.368, .072, .072, 1.361, ink);
        }
        // Stone watchtower with a glazed observation floor.
        const x = -1.457, z = 1.414;
        box(x, .756, z, .997, 1.477, 1.044, 0x8c939b);
        for (const y of [.18, .624, 1.035, 1.468]) box(x, y, z, 1.047, .084, 1.087, 0xc7c1af);
        for (const side of [-1, 1]) {
            box(x, .953, z + side * .529, .4, .425, .04, ink);
            for (let j = -1; j <= 1; j++) box(x + j * .106, .95, z + side * .56, .023, .421, .023, cream, false);
        }
        box(x, 1.84, z, 1.098, .658, 1.126, ink);
        for (const a of [-1, 1]) for (const b of [-1, 1])
            box(x + a * .53, 1.839, z + b * .541, .083, .665, .084, cream);
        box(x, 1.57, z, 1.211, .124, 1.229, brass);
        hip(x, 2.15, z, 1.227, .43, 1.253, 0x364459);
        ball(x, 2.64, z, .086, .111, .086, red, 1);
        bench(-1.33, -1.48);
        lamp(-1.835, -.956);
        borderBed(1.775, -1.014, .525, 1.72, 7);
    }

    function start() {
        // A finish line between two timing posts leaves the air over the lane open.
        for (const z of [-1.04, 1.04]) {
            cyl(-1.37, 1.064, z, .042, .063, 2.059, ink, 10);
            cyl(-1.37, .168, z, .143, .208, .312, brass, 10);
            for (let i = 0; i < 3; i++)
                box(-1.065, 2.006 - i * .13, z, .617, .132, .039, i === 1 ? cream : red, false);
            ball(-1.37, 2.146, z, .077, .081, .077, brass, 1);
        }
        for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++)
            box(-1.488 + j * .216, .034, (i - 3.5) * .216, .216, .011, .216, (i + j) % 2 ? ink : cream, false);
        borderBed(1.835, -.45, .452, 2.865, 11);
        for (const x of [-.395, .337, 1.068]) {
            for (let i = 0; i < (x < 0 ? 3 : x < 1 ? 6 : 4); i++)
                cyl(x, .098 + .077 * i, 1.462, .308, .308, .075, i % 2 ? 0xf2a622 : 0xffcd48, 24);
        }
        tree(1.47, 1.004, 1.3);
        lamp(-1.842, 1.686);
    }

    function police() {
        const x = 1.302, z = 1.36;
        box(x, .22, z, 1.552, .21, .693, ink);
        box(x, .421, z, 1.619, .335, .757, cream);
        box(x, .702, z, .914, .359, .681, ink);
        box(x, .89, z, .958, .095, .71, cream);
        box(x, .999, z, .381, .133, .314, 0x1e87ef);
        for (const s of [-1, 1]) {
            box(x, .444, z + .382 * s, 1.603, .105, .024, blue, false);
            box(x, .71, z + .348 * s, .061, .343, .021, cream, false);
            for (const q of [-1, 1]) {
                cyl(x + .509 * q, .217, z + .363 * s, .189, .189, .109, ink, 14, Math.PI / 2);
                cyl(x + .509 * q, .217, z + .432 * s, .093, .093, .03, stone, 14, Math.PI / 2);
            }
        }
        for (let i = 0; i < 3; i++) {
            const x = -1.704 + .59 * i;
            box(x, .078, 1.439, .284, .067, .28, ink);
            cyl(x, .258, 1.439, .034, .13, .334, 0xf06021, 8);
            cyl(x, .263, 1.439, .082, .098, .061, cream, 8);
        }
        lamp(1.803, -.51);
        borderBed(1.677, -1.436, .651, .992, 4);
        tree(-1.353, -1.35, 1.53);
    }

    [start, jail, campsite, police].forEach((draw, side) => {
        const r = spaceRect(side * 10);
        begin(names[side], r.cx, r.cz, r.yaw);
        draw();
        // Keep the outside lip inside the board's existing rounded wooden rim.
        box(0, .044, edge, CORNER + .21, .129, .37, ink);
        sign(names[side], 0, .114, edge, 2.466, .326, '#203347', '#ffedc9', true);
        for (const x of [-1.685, 1.685]) cyl(x, .114, edge, .062, .069, .019, brass);
        finish();
    });
}
