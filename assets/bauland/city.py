# Bauland city: everything around the board ring that is NOT a purchasable lot.
# Layout (three coords, metres, centre of the board = origin, must match client/src/scene/bauland/layout.ts):
#   |x|,|z| < 45   inner plaza (piggy bank, dice tray, decks, money)   45..59 field tiles (drawn in the client)
#   61..81         lots                                                 82..86 railway loop (track centre 84)
#   88..96         ring road (two lanes)                                96..98 sidewalk
#   98..172        districts: S residential · W beach + promenade + sea · NW amusement park · N stadium
#                  NE shopping · E downtown towers · SE mixed city · SW villas
import math, random
from kit import Mesh, empty, set_loc
import arch as A

RAIL = 84.0
RAIL_R = 14.0          # corner radius of the rail loop
ROAD0, ROAD1 = 88.0, 96.0
ROAD_R = 18.0
CITY0, EDGE = 98.0, 172.0


def loop_points(half, r, step):
    """points along a rounded square loop (clockwise seen from above: +x,+z corner first)"""
    pts = []
    straight = half - r
    # start at (half, -straight) going +z on the east side
    segs = []
    for (cx, cz, a0) in ((straight, straight, 0.0), (-straight, straight, math.pi / 2), (-straight, -straight, math.pi), (straight, -straight, 1.5 * math.pi)):
        segs.append((cx, cz, a0))
    for i, (cx, cz, a0) in enumerate(segs):
        # straight leading into this corner
        px, pz = (cx + r * math.cos(a0 - math.pi / 2) * 0 , 0)
        n = max(2, int(r * math.pi / 2 / step))
        for k in range(n + 1):
            a = a0 + (math.pi / 2) * k / n
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
        nx, nz = segs[(i + 1) % 4][0], segs[(i + 1) % 4][1]
        ax, az = cx + r * math.cos(a0 + math.pi / 2), cz + r * math.sin(a0 + math.pi / 2)
        bx, bz = nx + r * math.cos(a0 + math.pi / 2), nz + r * math.sin(a0 + math.pi / 2)
        L = math.hypot(bx - ax, bz - az)
        m = max(1, int(L / step))
        for k in range(1, m):
            pts.append((ax + (bx - ax) * k / m, az + (bz - az) * k / m))
    return pts


def ribbon(m, pts, w, y, mat, closed=True):
    n = len(pts)
    for i in range(n if closed else n - 1):
        (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % n]
        (xp, zp) = pts[i - 1] if (closed or i > 0) else pts[i]
        (xn, zn) = pts[(i + 2) % n] if (closed or i + 2 < n) else pts[(i + 1) % n]
        def nrm(ax, az, bx, bz):
            dx, dz = bx - ax, bz - az
            L = math.hypot(dx, dz) or 1
            return -dz / L, dx / L
        n0 = nrm(xp, zp, x1, z1)
        n1 = nrm(x0, z0, xn, zn)
        a = (x0 + n0[0] * w / 2, y, z0 + n0[1] * w / 2)
        b = (x0 - n0[0] * w / 2, y, z0 - n0[1] * w / 2)
        c = (x1 - n1[0] * w / 2, y, z1 - n1[1] * w / 2)
        d = (x1 + n1[0] * w / 2, y, z1 + n1[1] * w / 2)
        m.poly([a, d, c, b], mat)


def railway(col):
    m = Mesh('rail_loop')
    pts = loop_points(RAIL, RAIL_R, 1.0)
    ribbon(m, pts, 4.6, 0.12, 'ballast')
    for i in range(0, len(pts), 1):
        (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % len(pts)]
        yaw = math.atan2(x1 - x0, z1 - z0)
        with m.at(x0, 0, z0, yaw):
            m.box(0, 0.12, 0, 2.6, 0.14, 0.26, 'sleeper')
    for off in (-0.72, 0.72):
        rp = []
        for i, (x, z) in enumerate(pts):
            (xn, zn) = pts[(i + 1) % len(pts)]
            dx, dz = xn - x, zn - z
            L = math.hypot(dx, dz) or 1
            rp.append((x - dz / L * off, z + dx / L * off))
        ribbon(m, rp, 0.12, 0.36, 'rail')
    # catenary masts every 24 m on the outer side
    for i in range(0, len(pts), 24):
        x, z = pts[i]
        out = 1 + 3.2 / math.hypot(x, z)
        m.cyl(x * out, 0, z * out, 0.15, 6.5, 'metal_dark', 6)
    m.build(col)


def ring_road(col, rng):
    m = Mesh('ring_road')
    pts = loop_points((ROAD0 + ROAD1) / 2, ROAD_R, 2.0)
    ribbon(m, pts, ROAD1 - ROAD0, 0.06, 'asphalt')
    # dashed centre line
    for i in range(0, len(pts), 3):
        (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % len(pts)]
        ribbon(m, [(x0, z0), (x1, z1)], 0.18, 0.08, 'marking', closed=False)
    sw = loop_points(97.0, ROAD_R - 1, 2.0)
    ribbon(m, sw, 2.0, 0.18, 'sidewalk')
    inner = loop_points(87.0, ROAD_R + 1, 2.0)
    ribbon(m, inner, 2.0, 0.18, 'sidewalk')
    for i in range(0, len(sw), 7):
        x, z = sw[i]
        A.tree(m, x, z, rng.uniform(6, 8.5), rng)
    for i in range(3, len(inner), 9):
        x, z = inner[i]
        A.lamp(m, x, z, 6.5, math.atan2(-x, -z) + math.pi)
    m.build(col)


# ---------- corners of the ring ----------

def corners(col, rng):
    m = Mesh('corners')
    # Los (+x, +z): plaza with a gate arch and a fountain
    with m.at(70, 0, 70):
        m.quadh(-11, -11, 11, 11, 0.05, 'sidewalk')
        for sx in (-1, 1):
            m.box(sx * 7, 0, -2, 2.2, 14, 2.2, 'stone')
        m.box(0, 14, -2, 16.4, 2.4, 2.4, 'stone')
        m.box(0, 14.4, -0.75, 10, 1.6, 0.1, 'gold')
        m.cyl(0, 0, 5, 4.5, 0.7, 'stone', 20)
        m.cyl(0, 0.7, 5, 4.1, 0.05, 'water', 20)
        m.cyl(0, 0.7, 5, 0.6, 3.2, 'stone', 10, r2=0.3)
        for x, z in ((-8, 8), (8, 8), (-8, -8), (8, -8)):
            A.tree(m, x, z, 7, rng)
    # Gefängnis (-x, +z): stone prison with wall and a watchtower
    with m.at(-70, 0, 70):
        m.quadh(-11, -11, 11, 11, 0.05, 'concrete')
        m.box(0, 0, -2, 14, 10, 12, 'stone')
        A.windows(m, 0, -2, 14, 12, 1, 3, 3.2, rng, spacing=2.2, ww=0.7, wh=1.2, frame='metal_dark', lit=0.1)
        for k in range(10):
            m.box(-6.3 + 1.4 * k, 0, 4.1, 0.08, 9, 0.08, 'metal_dark')
        for (x0, z0, x1, z1) in ((-10.5, -10.5, 10.5, -10.5), (-10.5, -10.5, -10.5, 10.5), (10.5, -10.5, 10.5, 10.5)):
            m.box((x0 + x1) / 2, 0, (z0 + z1) / 2, abs(x1 - x0) + 0.6, 5, abs(z1 - z0) + 0.6, 'stone')
        m.box(-8, 0, -8, 3, 14, 3, 'stone')
        m.box(-8, 14, -8, 4, 3, 4, 'window')
        m.hip(-8, 17, -8, 4, 4, 2, 'roof_slate')
    # Stadtpark (-x, -z): lawns, pond, gazebo, trees
    with m.at(-70, 0, -70):
        m.quadh(-11, -11, 11, 11, 0.05, 'grass')
        m.cyl(2, 0.02, 2, 5.5, 0.05, 'water', 24)
        m.cyl(-5, 0, -5, 2.8, 0.4, 'stone', 12)
        for k in range(6):
            a = math.pi * 2 * k / 6
            m.box(-5 + math.cos(a) * 2.4, 0.4, -5 + math.sin(a) * 2.4, 0.2, 3, 0.2, 'paint_white')
        m.cyl(-5, 3.4, -5, 3.2, 1.6, 'roof_slate', 6, r2=0.2)
        for k in range(10):
            A.tree(m, rng.uniform(-10, 10), rng.uniform(-10, 10), rng.uniform(5, 9), rng)
        for x in (-8, 8):
            A.bench(m, x, 7, 0)
    # Ab ins Gefängnis (+x, -z): police station
    with m.at(70, 0, -70):
        m.quadh(-11, -11, 11, 11, 0.05, 'concrete')
        m.box(0, 0, -3, 16, 9, 10, 'plaster_white')
        m.box(0, 9, -3, 16.4, 0.5, 10.4, 'paint_blue')
        A.windows(m, 0, -3, 16, 10, 0, 3, 3, rng, spacing=2.8, ww=1.6, wh=1.5, frame='paint_blue')
        m.box(0, 6.6, 2.1, 6, 1, 0.2, 'paint_blue')
        for x in (-6, -2, 2, 6):
            A.car(m, x, 6, 0, 'car_white')
            m.box(x, 1.6, 6, 0.8, 0.2, 0.3, 'neon_blue')
    m.build(col)


# ---------- districts ----------

def street_grid(m, x0, z0, x1, z1, xs=(), zs=(), w=9.0):
    """local streets with sidewalks and centre marks"""
    for x in xs:
        m.quadh(x - w / 2, z0, x + w / 2, z1, 0.06, 'asphalt')
        m.quadh(x - w / 2 - 2, z0, x - w / 2, z1, 0.15, 'sidewalk')
        m.quadh(x + w / 2, z0, x + w / 2 + 2, z1, 0.15, 'sidewalk')
        z = z0
        while z < z1 - 3:
            m.quadh(x - 0.08, z, x + 0.08, z + 3, 0.08, 'marking')
            z += 6
    for z in zs:
        m.quadh(x0, z - w / 2, x1, z + w / 2, 0.065, 'asphalt')
        m.quadh(x0, z - w / 2 - 2, x1, z - w / 2, 0.15, 'sidewalk')
        m.quadh(x0, z + w / 2, x1, z + w / 2 + 2, 0.15, 'sidewalk')
        x = x0
        while x < x1 - 3:
            m.quadh(x, z - 0.08, x + 3, z + 0.08, 0.08, 'marking')
            x += 6
    # zebra crossings at the intersections
    for x in xs:
        for z in zs:
            for k in range(6):
                m.quadh(x - 4 + k * 1.4, z + w / 2 + 0.5, x - 3.4 + k * 1.4, z + w / 2 + 3, 0.09, 'marking')


def residential(col, rng):
    """south: detached houses with gardens, terraced rows, small apartment blocks, parked cars"""
    m = Mesh('district_residential')
    x0, x1, z0, z1 = -98, 98, CITY0, EDGE
    m.quadh(x0, z0, x1, z1, 0.03, 'grass')
    xs, zs = (-60, -20, 20, 60), (135,)
    street_grid(m, x0, z0, x1, z1, xs, zs)
    blocks = []
    edges_x = [x0] + list(xs) + [x1]
    edges_z = [z0] + list(zs) + [z1]
    for i in range(len(edges_x) - 1):
        for j in range(len(edges_z) - 1):
            bx0, bx1 = edges_x[i] + 7, edges_x[i + 1] - 7
            bz0, bz1 = edges_z[j] + 7, edges_z[j + 1] - 7
            blocks.append((bx0, bz0, bx1, bz1))
    for bi, (bx0, bz0, bx1, bz1) in enumerate(blocks):
        style = bi % 3
        if style == 0:  # detached houses facing both streets
            for row_z, yaw in ((bz1 - 6, 0.0), (bz0 + 6, math.pi)):
                x = bx0 + 6
                while x < bx1 - 6:
                    with m.at(x, 0, row_z, yaw):
                        A.house_detached(m, rng, rng.uniform(7.5, 9.5), rng.uniform(7.5, 9.0), rng.choice([1, 2, 2]))
                        A.fence_line(m, -6, 6.5, 6, 6.5, 0.9, rng.choice(['wood_light', 'paint_white']))
                        A.tree(m, rng.uniform(-5, 5), -5.5, rng.uniform(5, 8), rng)
                    x += rng.uniform(13, 15)
        elif style == 1:  # terraced rows
            with m.at((bx0 + bx1) / 2, 0, bz1 - 6.5):
                n = int((bx1 - bx0) // 10)
                for k in range(n):
                    with m.at(-(n - 1) * 5 + k * 10, 0, 0):
                        A.townhouse_row(m, rng, 10, 11, rng.choice([3, 4]), 2)
            with m.at((bx0 + bx1) / 2, 0, bz0 + 6.5, math.pi):
                n = int((bx1 - bx0) // 10)
                for k in range(n):
                    with m.at(-(n - 1) * 5 + k * 10, 0, 0):
                        A.townhouse_row(m, rng, 10, 11, rng.choice([3, 4]), 2)
        else:  # apartment blocks around a courtyard with trees
            cx, cz = (bx0 + bx1) / 2, (bz0 + bz1) / 2
            for dx in (-1, 1):
                with m.at(cx + dx * (bx1 - bx0) / 4, 0, cz):
                    A.apartment_block(m, rng, 14, 12, rng.choice([5, 6, 7]))
            for k in range(6):
                A.tree(m, cx + rng.uniform(-6, 6), cz + rng.uniform(-10, 10), rng.uniform(5, 8), rng)
    # parked cars along the streets
    for x in xs:
        z = z0 + 4
        while z < z1 - 4:
            if rng.random() < 0.45:
                A.car(m, x + 3.2, z, 0, rng.choice(A.MAT_CARS))
            if rng.random() < 0.45:
                A.car(m, x - 3.2, z, math.pi, rng.choice(A.MAT_CARS))
            z += 6.5
    m.build(col)


def villas(col, rng):
    """south-west corner: villas with pools between the residential streets and the beach"""
    m = Mesh('district_villas')
    m.quadh(-EDGE, CITY0, -98, EDGE, 0.03, 'grass')
    for i, (x, z) in enumerate([(-115, 115), (-150, 115), (-115, 150), (-150, 152)]):
        with m.at(x, 0, z, rng.uniform(-0.2, 0.2)):
            m.box(0, 0, 0, 16, 3.6, 11, 'plaster_white')
            m.poly([(-7, 0.4, 5.53), (7, 0.4, 5.53), (7, 3.2, 5.53), (-7, 3.2, 5.53)], 'glass')
            m.box(-2, 3.6, -1, 11, 3.2, 8, 'plaster_white')
            m.poly([(-7, 4.0, 3.03), (3, 4.0, 3.03), (3, 6.4, 3.03), (-7, 6.4, 3.03)], 'glass')
            m.box(-2, 6.8, -1, 12, 0.3, 9, 'wood_light')
            m.box(0, 0, 11, 9, 0.3, 5, 'stone')
            m.quadh(-4, 9, 4, 13, 0.32, 'water')
            for k in range(3):
                m.box(-3 + 3 * k, 0.3, 14.6, 0.7, 0.35, 1.9, 'paint_white')
            A.palm(m, 7, 12, 9, rng)
            A.hedge(m, -9, -8, 9, -7.2, 1.6)
            A.car(m, 9, -2, math.pi / 2, rng.choice(A.MAT_CARS))
    for k in range(18):
        A.palm(m, rng.uniform(-170, -100), rng.uniform(100, 170), rng.uniform(7, 10), rng)
    m.build(col)


def beach(col, rng):
    """west: coastal hotels and cafés, promenade with palms, sand with umbrellas, pier and boats"""
    m = Mesh('district_beach')
    zA, zB = -98, 172
    m.quadh(-114, zA, -98, zB, 0.03, 'grass')
    m.quadh(-124, zA, -114, zB, 0.16, 'sidewalk')  # promenade
    m.quadh(-150, zA, -124, zB, 0.05, 'sand')
    # coastal hotels and cafés along the promenade
    z = -90
    k = 0
    while z < 92:
        with m.at(-106, 0, z, -math.pi / 2):
            if k % 3 == 0:
                fl = rng.choice([7, 8, 10])
                m.box(0, 0, 0, 16, fl * 3.2, 11, 'plaster_white')
                A.windows(m, 0, 0, 16, 11, 0, fl, 3.2, rng, spacing=2.7, ww=1.7, wh=2.0, balcony='plaster_white', rail='glass', lit=0.25)
                A.shopfront(m, 0, 0, 16, 11, rng, awning='awning_blue', h=4.0)
                A.roof_details(m, 0, 0, 16, 11, fl * 3.2, rng, 2)
                m.box(0, fl * 3.2 + 0.9, 5.4, 10, 1.4, 0.2, 'sign')
            elif k % 3 == 1:
                A.gable_shop(m, rng, 12, 10, 2, rng.choice(['plaster_cream', 'plaster_blue', 'plaster_white']), 'awning_yellow')
            else:
                A.apartment_block(m, rng, 14, 10, rng.choice([5, 6]), 'plaster_cream')
        z += rng.uniform(20, 24)
        k += 1
    z = zA + 4
    while z < zB:
        A.palm(m, -120, z, rng.uniform(8, 11), rng)
        A.lamp(m, -116, z + 5, 5, -math.pi / 2)
        A.bench(m, -116.5, z + 2, math.pi / 2)
        z += 12
    # umbrellas, loungers and towels in loose groups
    for k in range(70):
        x, z = rng.uniform(-146, -128), rng.uniform(zA + 4, zB - 4)
        A.umbrella(m, x, z, rng.choice(['awning_red', 'awning_blue', 'awning_yellow', 'canvas_white', 'paint_pink']), 1.5, 2.5)
        with m.at(x + 1.2, 0, z, rng.uniform(-0.3, 0.3)):
            m.box(0, 0.3, 0, 0.7, 0.12, 2.0, 'paint_white')
            m.poly([(-0.35, 0.42, -1.0), (0.35, 0.42, -1.0), (0.35, 1.0, -1.5), (-0.35, 1.0, -1.5)], 'paint_white')
    # lifeguard tower
    with m.at(-138, 0, 30):
        for sx in (-1, 1):
            for sz in (-1, 1):
                m.box(sx, 0, sz, 0.2, 3, 0.2, 'wood')
        m.box(0, 3, 0, 2.6, 2.2, 2.6, 'paint_red')
        m.box(0, 5.2, 0, 3.0, 0.2, 3.0, 'paint_white')
    # pier into the sea
    with m.at(-150, 0, -40):
        m.box(-22, 0.8, 0, 44, 0.5, 5, 'wood', bottom=True)
        for k in range(12):
            for sz in (-2.2, 2.2):
                m.cyl(-2 - k * 3.8, -1.5, sz, 0.25, 2.5, 'wood', 6)
        m.box(-42, 1.3, 0, 6, 3, 5, 'plaster_white')
        m.hip(-42, 4.3, 0, 6, 5, 1.6, 'roof_tile')
    m.build(col)
    # the sea (its own object: the client animates its surface) — out to the board edge
    w = Mesh('water')
    for k in range(10):
        z0 = -EDGE + (2 * EDGE) * k / 10
        z1 = -EDGE + (2 * EDGE) * (k + 1) / 10
        w.quadh(-EDGE, z0, -150, z1, 0.0, 'water')
    w.build(col)
    # boats (each its own object so they can bob)
    for i, (x, z, yaw) in enumerate([(-162, 20, 0.4), (-165, -75, -0.8), (-158, 120, 1.9)]):
        b = Mesh(f'boat_{i}')
        b.box(0, -0.3, 0, 2.6, 1.3, 7.0, 'paint_white')
        b.box(0, 1.0, -0.5, 1.8, 1.1, 2.6, 'window')
        b.cyl(0, 1.0, 1.5, 0.08, 7, 'metal', 5)
        b.poly([(0, 1.6, 1.5), (0, 7.6, 1.5), (0, 1.6, 4.2)], 'canvas_white')
        b.poly([(0, 1.6, 4.2), (0, 7.6, 1.5), (0, 1.6, 1.5)], 'canvas_white')
        ob = b.build(col)
        set_loc(ob, (x, 0, z))
        ob.rotation_euler[2] = yaw


def amusement(col, rng):
    """north-west: Ferris wheel, roller coaster, carousel, booths, lights"""
    m = Mesh('district_amusement')
    x0, x1, z0, z1 = -EDGE, -60, -EDGE, -98
    m.quadh(x0, z0, x1, z1, 0.03, 'grass')
    m.quadh(-EDGE, -98, -114, -60, 0.03, 'grass')
    # walking paths
    m.quadh(-150, -160, -140, -100, 0.08, 'sidewalk')
    m.quadh(-160, -128, -66, -120, 0.08, 'sidewalk')
    # Ferris wheel base (wheel + gondolas are separate animated objects)
    wx, wy, wz = -150, 26, -145
    for sx in (-1, 1):
        m.beam((wx - 9, 0, wz + sx * 3.2), (wx, wy, wz + sx * 1.6), 0.8, 'paint_white')
        m.beam((wx + 9, 0, wz + sx * 3.2), (wx, wy, wz + sx * 1.6), 0.8, 'paint_white')
    m.box(wx, 0, wz + 8, 6, 3, 3, 'awning_red')  # ticket booth
    wheel = Mesh('anim_ferris')
    R = 22
    wheel.torus(0, 0, -1.4, R, 0.35, 'paint_white', 48, 6, vertical=True)
    wheel.torus(0, 0, 1.4, R, 0.35, 'paint_white', 48, 6, vertical=True)
    for k in range(16):
        a = 2 * math.pi * k / 16
        for zz in (-1.4, 1.4):
            wheel.beam((0, 0, zz), (math.cos(a) * R, math.sin(a) * R, zz), 0.22, 'paint_white')
        wheel.beam((math.cos(a) * R, math.sin(a) * R, -1.4), (math.cos(a) * R, math.sin(a) * R, 1.4), 0.2, 'paint_white')
        wheel.box(math.cos(a) * (R + 0.5), math.sin(a) * (R + 0.5) - 0.2, 0, 0.4, 0.4, 3.0, 'light_warm')
    wheel.hcyl(0, 0, 0, 1.2, 4.2, 'metal', 12, 'z')
    ob = wheel.build(col)
    set_loc(ob, (wx, wy, wz))
    for k in range(16):
        g = Mesh(f'anim_gondola_{k}')
        g.box(0, -3.2, 0, 2.4, 2.2, 2.4, ['paint_red', 'paint_blue', 'paint_yellow', 'paint_green'][k % 4])
        g.box(0, -1.0, 0, 2.6, 0.3, 2.6, 'paint_white')
        g.beam((0, -1.0, 0), (0, 0, 0), 0.12, 'metal')
        gb = g.build(col)
        set_loc(gb, (wx, wy, wz))
    # roller coaster: a looping track on stilts (static)
    track = []
    for k in range(120):
        t = 2 * math.pi * k / 120
        x = -112 + 38 * math.cos(t)
        z = -142 + 22 * math.sin(2 * t) * 0.9 + 4 * math.sin(t)
        y = 9 + 7 * math.sin(3 * t) + 5 * math.cos(t)
        track.append((x, y, z))
    for k in range(120):
        a, b = track[k], track[(k + 1) % 120]
        for off in (-0.6, 0.6):
            m.beam((a[0], a[1], a[2] + off), (b[0], b[1], b[2] + off), 0.22, 'steel_red')
        if k % 4 == 0:
            m.beam((a[0], 0, a[2]), (a[0], a[1], a[2]), 0.35, 'paint_white')
    for k in range(4):
        a = track[k * 2]
        m.box(a[0], a[1] + 0.2, a[2], 2.0, 1.0, 1.6, 'paint_yellow')
    # carousel (top + horses rotate)
    cx, cz = -95, -150
    m.cyl(cx, 0, cz, 9, 0.6, 'stone', 24)
    car = Mesh('anim_carousel')
    car.cyl(0, 0.6, 0, 8, 0.3, 'wood_light', 24)
    car.cyl(0, 0.9, 0, 1.2, 6, 'gold', 12)
    car.cyl(0, 6.9, 0, 8.6, 2.8, 'awning_red', 16, r2=0.6)
    for k in range(12):
        a = 2 * math.pi * k / 12
        x, z = math.cos(a) * 6.2, math.sin(a) * 6.2
        car.cyl(x, 0.9, z, 0.07, 6, 'gold', 5)
        with car.at(x, 1.8 + (k % 2) * 0.5, z, -a):
            car.box(0, 0, 0, 0.6, 0.9, 1.8, ['paint_white', 'paint_pink', 'paint_yellow'][k % 3])
            car.box(0, 0.6, 0.9, 0.5, 0.9, 0.5, ['paint_white', 'paint_pink', 'paint_yellow'][k % 3])
        car.box(math.cos(a) * 8.5, 6.6, math.sin(a) * 8.5, 0.3, 0.3, 0.3, 'light_warm')
    ob = car.build(col)
    set_loc(ob, (cx, 0, cz))
    # booths, game stands, string lights, trees
    for k in range(14):
        x, z = rng.uniform(-165, -70), rng.uniform(-118, -102)
        with m.at(x, 0, z, rng.uniform(-0.2, 0.2)):
            m.box(0, 0, 0, 4, 2.6, 3, rng.choice(['paint_red', 'paint_blue', 'paint_yellow', 'paint_green', 'paint_pink']))
            m.poly([(-2.3, 3.4, 0), (2.3, 3.4, 0), (2.3, 2.6, 1.9), (-2.3, 2.6, 1.9)], rng.choice(['awning_red', 'canvas_white', 'awning_yellow']))
            m.poly([(2.3, 3.4, 0), (-2.3, 3.4, 0), (-2.3, 2.6, 1.9), (2.3, 2.6, 1.9)], 'canvas_white')
            m.box(0, 2.6, -1.4, 4, 0.8, 0.2, 'sign')
    for k in range(40):
        x, z = rng.uniform(-170, -62), rng.uniform(-170, -100)
        if math.hypot(x - wx, z - wz) < 14 or math.hypot(x - cx, z - cz) < 12:
            continue
        A.tree(m, x, z, rng.uniform(5, 8), rng)
    for k in range(10):
        x = -165 + k * 10
        m.cyl(x, 0, -128, 0.1, 5, 'metal_dark', 5)
        m.box(x + 5, 4.8, -128, 10, 0.08, 0.08, 'light_warm')
    # Stadtpark-to-beach strip: kiosks and trees
    for k in range(12):
        A.tree(m, rng.uniform(-170, -116), rng.uniform(-96, -62), rng.uniform(5, 9), rng)
    m.build(col)


def stadium(col, rng):
    """north: a big football stadium with stands, roof ring, floodlights and parking"""
    m = Mesh('district_stadium')
    m.quadh(-98, -EDGE, 98, CITY0 * -1, 0.03, 'grass')
    cx, cz = 0, -136
    a_out, b_out = 52, 33
    # pitch
    m.quadh(cx - 34, cz - 22, cx + 34, cz + 22, 0.06, 'pitch')
    for k in range(7):
        m.quadh(cx - 34 + k * 9.7, cz - 22, cx - 34 + k * 9.7 + 4.85, cz + 22, 0.065, 'grass_dark')
    for (x0, z0, x1, z1) in ((-33.5, -21.5, 33.5, -21.2), (-33.5, 21.2, 33.5, 21.5), (-33.5, -21.5, -33.2, 21.5), (33.2, -21.5, 33.5, 21.5), (-0.15, -21.5, 0.15, 21.5)):
        m.quadh(cx + x0, cz + z0, cx + x1, cz + z1, 0.07, 'pitch_line')
    m.cyl(cx, 0.07, cz, 9.15, 0.01, 'pitch_line', 32, top=False)
    for sx in (-1, 1):
        m.box(cx + sx * 34.5, 0, cz, 0.12, 2.4, 7.3, 'paint_white')
    # stands: stepped elliptic rings
    seg = 64
    for tier in range(8):
        r0 = 1.0 + tier * 0.065
        y = tier * 2.2
        for k in range(seg):
            t0 = 2 * math.pi * k / seg
            t1 = 2 * math.pi * (k + 1) / seg
            def P(t, r, yy):
                return (cx + 40 * r * math.cos(t), yy, cz + 26 * r * math.sin(t))
            mat = 'seat_red' if (k // 4 + tier) % 3 else 'seat_grey'
            m.poly([P(t0, r0, y + 2.2), P(t1, r0, y + 2.2), P(t1, r0 + 0.065, y + 2.2), P(t0, r0 + 0.065, y + 2.2)], mat)
            m.poly([P(t0, r0, y), P(t1, r0, y), P(t1, r0, y + 2.2), P(t0, r0, y + 2.2)], 'concrete')
    # outer wall with arches and the roof ring
    for k in range(seg):
        t0 = 2 * math.pi * k / seg
        t1 = 2 * math.pi * (k + 1) / seg
        def Q(t, yy, r=1.52):
            return (cx + 40 * r * math.cos(t), yy, cz + 26 * r * math.sin(t))
        m.poly([Q(t1, 0), Q(t0, 0), Q(t0, 19), Q(t1, 19)], 'concrete')
        m.poly([Q(t0, 0), Q(t1, 0), Q(t1, 19), Q(t0, 19)], 'concrete')
        if k % 2 == 0:
            m.poly([Q(t1, 2, 1.525), Q(t0, 2, 1.525), Q(t0, 8, 1.525), Q(t1, 8, 1.525)], 'window_lit')
        m.poly([Q(t0, 24, 1.25), Q(t1, 24, 1.25), Q(t1, 22, 1.6), Q(t0, 22, 1.6)], 'canvas_white')
        m.poly([Q(t1, 24, 1.25), Q(t0, 24, 1.25), Q(t0, 22, 1.6), Q(t1, 22, 1.6)], 'canvas_white')
        if k % 4 == 0:
            m.beam(Q(t0, 19, 1.52), Q(t0, 24, 1.3), 0.4, 'metal')
    # floodlight masts
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = cx + sx * 62, cz + sz * 36
            m.cyl(x, 0, z, 0.8, 38, 'metal', 8, r2=0.5)
            with m.at(x, 0, z, math.atan2(-(sx), -(sz))):
                m.box(0, 38, 0, 7, 4, 0.8, 'metal_dark')
                m.box(0, 38.4, 0.45, 6.4, 3.2, 0.1, 'light_cold')
    # scoreboard (client paints it)
    m.box(cx, 26, cz - 30, 16, 7, 1.2, 'frame_dark')
    sb = Mesh('stadium_screen')
    sb.box(0, 0, 0, 14.6, 5.6, 0.2, 'sign')
    ob = sb.build(col)
    set_loc(ob, (cx, 26.7, cz - 29.25))
    # parking on both sides
    A.parking(m, -96, -168, -66, -104, rng, along_x=False, density=0.6)
    A.parking(m, 66, -168, 96, -104, rng, along_x=False, density=0.6)
    m.quadh(-62, -101, 62, -98.5, 0.1, 'sidewalk')
    for x in range(-60, 61, 12):
        A.tree(m, x, -100, 6, rng)
    m.build(col)


def shopping(col, rng):
    """north-east: shopping centre, pedestrian street with shops, restaurants and outdoor seating"""
    m = Mesh('district_shopping')
    m.quadh(98, -EDGE, EDGE, -98, 0.03, 'sidewalk')
    # mall
    with m.at(140, 0, -150):
        m.box(0, 0, 0, 56, 16, 34, 'stone')
        m.poly([(-14, 0.6, 17.03), (14, 0.6, 17.03), (14, 13, 17.03), (-14, 13, 17.03)], 'glass')
        m.box(0, 16, 0, 30, 6, 18, 'glass')
        m.hip(0, 22, 0, 30, 18, 4, 'glass', 0.2, 0)
        m.box(0, 13.5, 17.2, 26, 2.2, 0.3, 'sign')
        A.roof_details(m, 0, 0, 56, 34, 16, rng, 8)
    # pedestrian street (z -112) with shops on both sides
    m.quadh(100, -120, EDGE, -106, 0.06, 'stone')
    for side, z, yaw in ((0, -128, 0.0), (1, -98 - 2, math.pi)):
        x = 104
        while x < EDGE - 6:
            w = rng.choice([8, 10, 12])
            with m.at(x + w / 2, 0, z if side == 0 else -100, yaw if side == 0 else math.pi):
                if side == 0:
                    A.gable_shop(m, rng, w, 12, rng.choice([2, 3, 4]), rng.choice(A.PLASTER_FACADES), rng.choice(['awning_red', 'awning_green', 'awning_blue', 'awning_yellow']))
            x += w + 0.5
    for k in range(10):
        x = rng.uniform(104, 168)
        A.cafe_set(m, x, -110, rng)
        A.umbrella(m, x, -110, rng.choice(['canvas_white', 'awning_green', 'awning_red']), 1.4, 2.5)
    for x in range(104, 170, 12):
        A.tree(m, x, -116, 6, rng)
        A.lamp(m, x + 6, -116, 5)
    m.build(col)


def downtown(col, rng):
    """east: grid of tall towers, plazas, busy intersections"""
    m = Mesh('district_downtown')
    m.quadh(98, -98, EDGE, EDGE, 0.03, 'sidewalk')
    zs = (-60, -20, 20, 60, 100, 140)
    xs = (135,)
    street_grid(m, 98, -98, EDGE, EDGE, xs, zs, 11)
    rows = [-98, -60, -20, 20, 60, 100, 140, EDGE]
    for i in range(len(rows) - 1):
        for (bx0, bx1) in ((100, 128), (142, 170)):
            bz0, bz1 = rows[i] + 8, rows[i + 1] - 8
            if bz1 - bz0 < 14:
                continue
            cx, cz = (bx0 + bx1) / 2, (bz0 + bz1) / 2
            near = 1 - min(1, abs(cz) / 160)
            far_south = rows[i] >= 100  # south-east: mid-rise mixed city
            if far_south:
                with m.at(cx, 0, cz, -math.pi / 2 if bx0 < 130 else math.pi / 2):
                    A.apartment_block(m, rng, min(24, bz1 - bz0 - 2), 16, rng.choice([6, 8, 9]))
                continue
            if rng.random() < 0.15:
                # plaza with fountain and trees
                m.quadh(bx0, bz0, bx1, bz1, 0.08, 'stone')
                m.cyl(cx, 0, cz, 4, 0.6, 'stone', 16)
                m.cyl(cx, 0.6, cz, 3.6, 0.04, 'water', 16)
                for k in range(4):
                    A.tree(m, cx + rng.uniform(-10, 10), cz + rng.uniform(-10, 10), 7, rng)
                continue
            h = rng.uniform(45, 95) + near * rng.uniform(30, 90)
            w = min(bx1 - bx0, bz1 - bz0) - 2
            with m.at(cx, 0, cz):
                if rng.random() < 0.35:
                    A.office_block(m, rng, w, min(w, bz1 - bz0 - 4), min(h, 60))
                else:
                    A.tower(m, rng, w * 0.8, w * 0.8, h, spire=rng.choice([0, 0, 10, 18]), setbacks=rng.choice([1, 2, 3]))
    # traffic lights at the intersections
    for z in zs:
        for sx in (-1, 1):
            x, zz = 135 + sx * 7, z + sx * 7
            m.cyl(x, 0, zz, 0.12, 5.4, 'metal_dark', 6)
            m.box(x, 4.2, zz, 0.5, 1.4, 0.5, 'frame_dark')
            m.box(x, 5.0, zz + 0.26, 0.3, 0.3, 0.02, 'paint_red')
            m.box(x, 4.4, zz + 0.26, 0.3, 0.3, 0.02, 'paint_green')
    for z in range(-90, 170, 9):
        if rng.random() < 0.5:
            A.car(m, 131, z, 0, rng.choice(A.MAT_CARS))
        if rng.random() < 0.5:
            A.car(m, 139, z, math.pi, rng.choice(A.MAT_CARS))
    A.bus(m, 135 + 3.5, 44, math.pi)
    m.build(col)


def plaza(col, rng):
    """inner plaza furniture (keeps the middle free for the piggy bank, dice tray, decks and money)"""
    m = Mesh('plaza_decor')
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * 40, sz * 40
            m.cyl(x, 0, z, 2.6, 0.8, 'stone', 16)
            A.tree(m, x, z, 7, rng, y=0.8)
    for k in range(-3, 4):
        for (x, z) in ((k * 12, 43), (k * 12, -43), (43, k * 12), (-43, k * 12)):
            if abs(k) == 3:
                continue
            m.cyl(x, 0, z, 0.09, 4.6, 'metal_dark', 6)
            m.blob(x, 4.8, z, 0.35, 0.35, 0.35, 'light_warm', 8, 4)
    m.build(col)


def vehicles(col):
    """loose vehicles the client drives around: cars (one per colour), train set"""
    for i, mat in enumerate(A.MAT_CARS):
        c = Mesh(f'car_v{i}')
        A.car(c, 0, 0, 0, mat)
        ob = c.build(col)
        set_loc(ob, (0, -50, 0))
    # train: locomotive + 3 coaches, each 12.5 m along +z, origin at its centre on the rail top
    for k in range(4):
        t = Mesh(f'train_{k}')
        t.box(0, 0.9, 0, 3.0, 3.4, 12.0, 'train_white' if k else 'train_red', mats={'top': 'metal'})
        t.box(0, 2.3, 0, 3.06, 1.1, 10.4, 'window')
        t.box(0, 0.9, 0, 3.06, 0.5, 12.0, 'train_red')
        if k == 0:
            t.box(0, 0.9, 5.8, 2.9, 2.6, 1.0, 'train_red')
            t.box(0, 2.6, 6.2, 2.4, 1.0, 0.2, 'window')
        for sz in (-4.2, 4.2):
            t.box(0, 0.3, sz, 2.4, 0.6, 2.6, 'metal_dark')
        ob = t.build(col)
        set_loc(ob, (0, -50, 0))
