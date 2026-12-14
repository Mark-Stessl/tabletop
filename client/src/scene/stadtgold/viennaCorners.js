import { BOARD_MARGIN, CORNER, spaceRect } from './geometry';

// Each local +x and +z faces an outer edge. The two negative axes carry
// the L-shaped walking route and must stay open in every corner.
export function buildCorners({ begin, finish, box, cyl, ball, hip, tree, lamp, bench, sign, borderBed, oriented }, lang) {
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
        oriented(-1.36, 1.34, Math.PI / 2, () => tent(0, 0, 0xe87529, .96));
        oriented(1.38, 1.4, -Math.PI / 2, () => tent(0, 0, 0x238a87, .87));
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

    function flag(x, z, h) {
        cyl(x, h / 2, z, .023, .039, h, ink, 10);
        ball(x, h, z, .061, .07, .061, brass, 1);
        for (let i = 0; i < 3; i++)
            box(x + .336, h - .11 - i * .135, z, .672, .136, .035, i === 1 ? cream : red, false);
    }

    function jail() {
        // The court occupies the full outer arm. The additional bay to the
        // left of the original prisoner slots contains the mess table.
        const left = -2.02, right = 2.035, front = .68, back = 2.025;
        const cy = (front + back) / 2;
        box(0, -0.006, cy, 4.07, .05, 1.36, 0xbbb5a2, false);
        box(.62, 0.021, cy, 2.72, .008, 1.25, 0x317a79, false);
        for (const s of [-1, 1]) {
            const x = .62 + s * 1.286;
            box(x, 0.027, cy, .022, .004, 1.119, cream, false);
            box(.62, 0.027, cy + s * .55, 2.58, .004, .023, cream, false);
            box(x - s * .26, 0.027, cy, .49, .004, .538, 0xcd693e, false);
            for (const j of [-1, 1]) box(x - s * .258, 0.032, cy + j * .28, .52, .005, .021, cream, false);
            box(x - s * .514, 0.032, cy, .021, .005, .574, cream, false);
        }
        box(.62, 0.031, cy, .022, .006, 1.10, cream, false);
        function ring(x, y, radius, color, width) {
            for (let k = 0; k < 24; k++) {
                const a = k * Math.PI / 12;
                box(x + radius * Math.sin(a), y, cy + radius * Math.cos(a),
                    radius * .27, width, width, color, false, a);
            }
        }
        ring(.62, .033, .237, cream, .012);
        // Keep the entire upright inside the fence, clear of the last player slot.
        const post = right - .097, boardX = post - .144, hoop = boardX - .164;
        box(post, .82, cy, .064, 1.57, .071, ink);
        box(post, .076, cy, .107, .083, .172, stone);
        box((post + boardX) / 2, 1.49, cy, .162, .068, .071, ink);
        box(boardX, 1.447, cy, .048, .395, .582, cream);
        for (const s of [-1, 1]) {
            box(boardX - .029, 1.437 + s * .077, cy, .016, .018, .203, red, false);
            box(boardX - .029, 1.437, cy + s * .095, .016, .17, .018, red, false);
        }
        ring(hoop, 1.34, .133, 0xef5527, .026);
        for (let j = 0; j < 8; j++) {
            const a = j * Math.PI / 4;
            cyl(hoop + Math.sin(a) * .12, 1.267, cy + Math.cos(a) * .12, .008, .006, .145, cream, 5);
        }
        ring(hoop, 1.194, .115, cream, .013);
        // Bolted steel table, attached seats and two meal trays.
        for (const s of [-1, 1]) {
            box(-1.403 + s * .31, .224, cy, .088, .4, .115, ink);
            box(-1.403, .205, cy + s * .358, .952, .084, .183, wood);
            box(-1.403 + s * .31, .122, cy, .086, .078, .831, ink);
        }
        box(-1.403, .43, cy, .988, .084, .434, 0xdfa667);
        for (const s of [-1, 1]) {
            const x = -1.403 + s * .224;
            box(x, .486, cy, .361, .025, .276, stone);
            cyl(x, .504, cy, .105, .086, .03, cream);
            ball(x, .536, cy, .071, .032, .058, 0xc47632, 1);
            cyl(x + s * .133, .557, cy - .052, .044, .038, .114, 0x507993);
        }
        // The yard wraps around the visitor route. No crossbar at the
        // junction between the court and exercise wing.
        const turn = .716, far = -2.01;
        function fence(points) {
            for (let i = 0; i < points.length; i++) {
                const [x, z] = points[i];
                const [u, v] = points[(i + 1) % points.length];
                const length = Math.abs(x - u) + Math.abs(z - v);
                const bays = Math.ceil(length / 1.12);
                const bars = Math.ceil(length / bays / .174);
                for (const [y, height, color] of [[.092, .137, stone], [.32, .03, ink], [.937, .055, ink]])
                    box((x + u) / 2, y, (z + v) / 2, Math.abs(x - u) || .057, height, Math.abs(z - v) || .057, color);
                for (let j = 0; j < bays * bars; j++) {
                    const t = j / (bays * bars);
                    const px = x + (u - x) * t, pz = z + (v - z) * t;
                    if (j % bars) box(px, .53, pz, .026, .79, .026, ink, false);
                    else {
                        box(px, .516, pz, .068, 1, .069, ink);
                        box(px, 1.036, pz, .104, .06, .097, brass);
                    }
                }
            }
        }
        fence([[left, front], [turn, front], [turn, far], [right, far], [right, back], [left, back]]);
        fence([[left, far], [-.72, far], [-.72, -.72], [left, -.72]]);
        // Rubber training floor with a pull-up frame and a barbell.
        const mid = (right + turn) / 2;
        box(mid, .006, (front + far) / 2, right - turn, .035, front - far, 0x516273, false);
        for (let i = 0; i < 4; i++)
            box(mid, .026, far + .34 + i * .665, 1.19, .009, .633, i % 2 ? 0x647888 : 0x718594, false);
        // Bar, collars and plates share one transverse axis above the head pad.
        const barY = .54, barZ = .058;
        function barPart(offset, radius, length, color) {
            cyl(mid + offset, barY, barZ, radius, radius, length, color, 16, 0, Math.PI / 2);
        }
        barPart(0, .027, 1.174, 0xdce5ea);
        for (const side of [-1, 1]) {
            const x = mid + side * .399;
            box(x, .683, -1.594, .056, 1.309, .056, ink);
            box(x, .064, -1.594, .113, .067, .628, stone);
            const post = mid + side * .319;
            box(post, .083, barZ, .103, .091, .467, ink);
            box(post, .284, barZ, .059, .412, .067, stone);
            box(post, barY - .05, barZ, .082, .046, .14, ink);
            for (const lip of [-1, 1])
                box(post, barY - .012, barZ + lip * .058, .082, .076, .024, ink);
            barPart(side * .39, .061, .044, brass);
            barPart(side * .446, .157, .068, ink);
            barPart(side * .509, .132, .058, 0x374756);
            barPart(side * .55, .058, .024, brass);
        }
        box(mid, 1.343, -1.594, .902, .052, .06, brass);
        box(mid, .165, -.304, .32, .102, .888, 0x9d4937);
        for (const z of [-.61, -.015]) box(mid, .088, z, .189, .119, .087, ink);
        const x = -1.368, z = -1.402;
        box(x, .743, z, .996, 1.449, 1.044, 0x8c939b);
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
    }

    function start() {
        const verdigris = 0x177467, trim = 0xffc654, wine = 0x9d1830;
        // A Stadtbahn-style gateway straddles the outgoing route.
        for (const z of [-1.025, 1.025]) {
            box(-1.377, .225, z, .533, .399, .449, cream);
            box(-1.377, 1.015, z, .318, 1.34, .303, verdigris);
            for (const s of [-1, 1]) box(-1.207, 1.03, z + s * .097, .025, 1.187, .024, trim, false);
            for (const y of [.441, 1.634, 1.82]) box(-1.377, y, z, .476, .092, .41, brass);
            box(-1.377, 1.732, z, .438, .146, .389, cream);
            hip(-1.377, 1.848, z, .525, .241, .48, verdigris);
            ball(-1.377, 2.167, z, .087, .116, .087, trim, 1);
        }
        box(-1.374, 1.775, 0, .313, .424, 1.858, verdigris);
        for (const y of [1.579, 1.981]) box(-1.374, y, 0, .371, .047, 1.864, trim);
        for (const s of [-1, 1]) {
            const label = sign('START', -1.374 + s * .162, 1.779, 0, 1.521, .327, '#13564d', '#fff1be');
            label.rotation.y = s * Math.PI / 2;
        }
        for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++)
            box(-1.461 + j * .16, .034, (i - 3.5) * .16, .16, .011, .16, (i + j) % 2 ? ink : cream, false);
        // Prize podium and coin stacks.
        for (let k = -1; k <= 1; k++) {
            const x = .215 + k * .721, h = [.26, .564, .18][k + 1];
            box(x, h / 2, 1.473, .695, h, .682, wine);
            box(x, h, 1.473, .711, .059, .709, trim);
            sign(['II', 'I', 'III'][k + 1], x, h * .49, 1.819, .39, h * .721, '#9d1830', '#ffe8af');
            for (let i = 0; i < (k ? 3 : 6); i++)
                cyl(x, h + .069 + i * .064, 1.473, .226, .226, .062, i % 2 ? brass : trim, 24);
        }
        flag(.955, 1.872, 1.984);
        // Two tiers facing the runner, with an aisle opposite the podium.
        const shirts = [wine, verdigris, blue, trim, cream];
        const skin = [0xffc48d, 0x995932, 0xe7a26e];
        for (let row = 0; row < 2; row++) {
            const x = 1.142 + row * .558, h = .217 + row * .349;
            box(x, h / 2, -.535, .556, h, 2.709, verdigris);
            box(x, h, -.535, .572, .048, 2.734, wood);
            box(x, h - .064, -.535, .568, .041, 2.728, trim, false);
            for (let k = 0; k < 6; k++) {
                const z = -1.648 + k * .446;
                box(x + .066, h + .054, z, .293, .066, .339, wine);
                box(x + .202, h + .156, z, .053, .237, .339, wine);
                if (k === (row ? 1 : 4)) continue;
                const shirt = shirts[(k * 2 + row) % shirts.length];
                const face = skin[(row + k) % skin.length];
                for (const side of [-1, 1]) {
                    box(x - .113, h + .123, z + side * .065, .222, .088, .093, ink);
                    const cheer = (k + row) % 3 === 0;
                    box(x - .035, h + (cheer ? .36 : .223), z + side * .134, .081, .193, .071, shirt);
                    ball(x - .062, h + (cheer ? .472 : .138), z + side * .134, .049, .053, .046, face, 1);
                }
                box(x, h + .233, z, .164, .218, .211, shirt);
                ball(x, h + .429, z, .118, .129, .121, face, 1);
                ball(x + .021, h + .495, z, .122, .089, .129, k % 2 ? wood : ink, 1);
            }
        }
        for (const z of [-1.86, .797]) {
            cyl(1.944, 1.071, z, .022, .027, 1.597, brass, 8);
            ball(1.944, 1.899, z, .053, .059, .053, trim, 1);
            for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++)
                box(1.881 - a * .114, 1.783 - b * .114, z, .115, .115, .027, (a + b) % 2 ? cream : ink, false);
        }
        lamp(-.995, 1.719);
    }


    function police() {
        // Viennese corner station with stone plinth, rendered facade and
        // dark blue fascia. Its public entrance faces the patrol car.
        const wall = 0xffdfa6, glass = 0x254967, slate = 0x354858;
        const x = 1.382, z = -.47;
        box(x, .987, z, 1.208, 1.939, 2.883, wall);
        for (const y of [.133, 1.182, 1.952])
            box(x, y, z, 1.277, .112, 2.985, y < .3 ? stone : cream);
        hip(x, 2.004, z, 1.335, .498, 3.017, slate, .52);
        for (const s of [-1, 1]) {
            for (const q of [-1, 1]) box(x + s * .59, .991, z + q * 1.399, .103, 1.918, .101, cream);
            for (const y of [.572, 1.589]) for (const dz of [-.949, -.318, .318, .949]) {
                box(x + s * .605, y, z + dz, .062, .558, .405, cream, false);
                box(x + s * .643, y, z + dz, .033, .473, .338, glass, false);
                box(x + s * .665, y + .064, z + dz, .023, .033, .338, cream, false);
                box(x + s * .665, y, z + dz, .024, .471, .024, cream, false);
                box(x + s * .67, y - .269, z + dz, .133, .043, .459, cream, false);
            }
            box(x + s * .64, .989, z, .118, .351, 2.867, blue);
            box(x + s * .71, .833, z, .019, .042, 2.877, red, false);
        }
        for (const side of [-1, 1])
            sign('POLIZEI', x + side * .71, .998, z, 1.879, .276, '#163968', '#ffffff').rotation.y = side * Math.PI / 2;
        box(x, .684, 1.383, 1.253, 1.276, .849, cream);
        box(x, .504, 1.815, .784, .891, .047, glass);
        for (const a of [-1, 0, 1]) box(x + a * .391, .52, 1.849, .038, .87, .04, brass, false);
        box(x, 1.135, 1.821, 1.338, .389, .144, blue);
        sign('POLIZEI', x, 1.145, 1.902, 1.285, .316, '#163968', '#ffffff');
        box(x, 1.357, 1.442, 1.386, .084, 1.018, slate);
        for (let i = 0; i < 3; i++)
            box(x, 1.504 + .109 * i, .999, .577, .111, .078, i === 1 ? cream : red, false);
        flag(.893, 1.529, 2.658);
        tree(-1.416, -1.392, 1.561);
        lamp(-.928, -.842);

        // Two officers on the paved apron, clear of the driving lane.
        function officer(face) {
            for (const s of [-1, 1]) {
                box(.059 * s, .188, 0, .084, .276, .104, ink, false);
                box(.059 * s, .069, .019, .096, .075, .152, 0x141d2a, false);
                ball(.138 * s, .423, 0, .054, .131, .064, blue, 1);
                ball(.144 * s, .304, .02, .041, .051, .042, face, 1);
                box(.161 * s, .467, .036, .045, .032, .046, red, false);
                ball(.043 * s, .648, .102, .013, .016, .012, ink, 1);
            }
            box(0, .422, 0, .245, .282, .168, blue, false);
            box(0, .334, 0, .259, .051, .184, ink, false);
            box(0, .334, .097, .046, .037, .017, brass, false);
            box(-.069, .479, .092, .053, .057, .013, brass, false);
            ball(0, .651, 0, .113, .125, .109, face, 1);
            cyl(0, .756, 0, .139, .114, .087, ink, 12);
            cyl(0, .73, 0, .126, .125, .022, red, 12);
            box(0, .722, .113, .181, .021, .112, ink, false);
            box(0, .765, .129, .038, .046, .012, brass, false);
        }
        oriented(-1.739, -.83, 1.36, () => officer(0xffc28a));
        oriented(-1.327, -.802, -1.08, () => officer(0xbd805b));

        // Austrian silver patrol car with a red stripe and blue light bar.
        const cx = -.937, cz = 1.378;
        box(cx, .22, cz, 1.552, .21, .693, ink);
        box(cx, .421, cz, 1.619, .335, .757, 0xd9e1e2);
        box(cx, .702, cz, .914, .359, .681, ink);
        box(cx, .89, cz, .958, .095, .71, 0xf4f8ff);
        box(cx, .967, cz, .157, .08, .657, ink);
        for (const s of [-1, 1]) {
            box(cx, 1.028, cz + s * .208, .137, .102, .224, 0x1686fe);
            box(cx, .444, cz + .382 * s, 1.603, .155, .024, blue, false);
            box(cx, .541, cz + .384 * s, 1.603, .037, .025, red, false);
            box(cx, .71, cz + .348 * s, .061, .343, .021, cream, false);
            for (const q of [-1, 1]) {
                cyl(cx + .509 * q, .217, cz + .363 * s, .189, .189, .109, ink, 14, Math.PI / 2);
                cyl(cx + .509 * q, .217, cz + .432 * s, .093, .093, .03, stone, 14, Math.PI / 2);
            }
        }
        sign('POLIZEI', cx, .443, cz + .398, .56, .139, '#163968', '#ffffff');
        for (const z of [.99, 1.614]) {
            box(.329, .078, z, .284, .067, .28, ink);
            cyl(.329, .258, z, .034, .13, .334, 0xf06021, 8);
            cyl(.329, .263, z, .082, .098, .061, cream, 8);
        }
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
