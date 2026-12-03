# Bauland architecture: façades, building types, trees, vehicles, street furniture.
# Every function draws into a kit.Mesh `m` in local coordinates (three.js, metres, y up).
# Buildings stand on y=0, their "front" (entrance, street side) faces +z.
import math, random

SIDES = (('front', 0.0), ('right', math.pi / 2), ('back', math.pi), ('left', -math.pi / 2))


def _faces(cx, cz, w, d):
    """(centre x, centre z, yaw, length) of the four façades of a w x d box"""
    return [
        (cx, cz + d / 2, 0.0, w), (cx + w / 2, cz, math.pi / 2, d),
        (cx, cz - d / 2, math.pi, w), (cx - w / 2, cz, -math.pi / 2, d),
    ]


def windows(m, cx, cz, w, d, y0, floors, fh, rng, spacing=3.2, ww=1.5, wh=1.7, sill=0.9, lit=0.18,
            sides=(0, 1, 2, 3), frame='frame', shop=False, balcony=None, rail='metal_dark', shutters=None):
    """punched windows (inset glass + frame + sill) on the chosen façades"""
    for si, (fx, fz, yaw, L) in enumerate(_faces(cx, cz, w, d)):
        if si not in sides:
            continue
        n = max(1, int((L - 1.2) // spacing))
        step = (L - 1.2) / n
        with m.at(fx, 0, fz, yaw):
            for f in range(floors):
                y = y0 + f * fh + sill
                if shop and f == 0:
                    continue
                for k in range(n):
                    x = -L / 2 + 0.6 + step * (k + 0.5)
                    mat = 'window_lit' if rng.random() < lit else 'window'
                    m.poly([(x - ww / 2, y, 0.03), (x + ww / 2, y, 0.03), (x + ww / 2, y + wh, 0.03), (x - ww / 2, y + wh, 0.03)], mat)
                    # frame: four thin strips around the glass, standing slightly proud
                    t = 0.12
                    m.box(x, y - t, 0.06, ww + 2 * t, t, 0.12, frame, top=True)
                    m.box(x, y + wh, 0.06, ww + 2 * t, t, 0.12, frame)
                    m.box(x - ww / 2 - t / 2, y, 0.06, t, wh, 0.12, frame, top=False)
                    m.box(x + ww / 2 + t / 2, y, 0.06, t, wh, 0.12, frame, top=False)
                    if shutters and rng.random() < 0.8:
                        m.box(x - ww / 2 - 0.45, y, 0.08, 0.5, wh, 0.06, shutters, top=False)
                        m.box(x + ww / 2 + 0.45, y, 0.08, 0.5, wh, 0.06, shutters, top=False)
                    if balcony and f > 0 and (k % 2 == 0) and si in (0, 2):
                        bw = min(step * 0.9, ww + 1.6)
                        m.box(x, y - sill, 0.75, bw, 0.18, 1.4, balcony)
                        m.box(x, y - sill + 0.18, 1.42, bw, 1.0, 0.05, rail, top=True)
                        m.box(x - bw / 2, y - sill + 0.18, 0.75, 0.05, 1.0, 1.4, rail, top=True)
                        m.box(x + bw / 2, y - sill + 0.18, 0.75, 0.05, 1.0, 1.4, rail, top=True)


def shopfront(m, cx, cz, w, d, rng, awning='awning_red', h=4.2, sides=(0,), sign=True):
    """ground floor shop windows, door and an awning on the chosen façades"""
    for si, (fx, fz, yaw, L) in enumerate(_faces(cx, cz, w, d)):
        if si not in sides:
            continue
        with m.at(fx, 0, fz, yaw):
            m.poly([(-L / 2 + 0.6, 0.5, 0.03), (L / 2 - 0.6, 0.5, 0.03), (L / 2 - 0.6, h - 0.8, 0.03), (-L / 2 + 0.6, h - 0.8, 0.03)], 'window_lit' if rng.random() < 0.6 else 'window')
            n = max(1, int(L // 2.6))
            for k in range(n + 1):
                x = -L / 2 + 0.6 + (L - 1.2) * k / n
                m.box(x, 0, 0.08, 0.16, h - 0.6, 0.16, 'frame_dark', top=False)
            m.box(0, h - 0.8, 0.12, L - 1.0, 0.25, 0.24, 'frame_dark')
            m.box(0, 0, 0.1, 1.6, 2.6, 0.14, 'wood')  # door
            # awning: sloped canvas
            if awning:
                m.poly([(-L / 2 + 0.4, h - 0.3, 0.1), (L / 2 - 0.4, h - 0.3, 0.1), (L / 2 - 0.4, h - 1.0, 1.9), (-L / 2 + 0.4, h - 1.0, 1.9)], awning)
                m.poly([(L / 2 - 0.4, h - 0.3, 0.1), (-L / 2 + 0.4, h - 0.3, 0.1), (-L / 2 + 0.4, h - 1.0, 1.9), (L / 2 - 0.4, h - 1.0, 1.9)], awning)
            if sign:
                m.box(0, h - 0.15, 0.2, min(L - 2, 6), 0.7, 0.2, 'sign')


def cornice(m, cx, cz, w, d, y, mat='stone', t=0.35, o=0.25):
    m.box(cx, y, cz, w + 2 * o, t, d + 2 * o, mat, bottom=True)


def floor_bands(m, cx, cz, w, d, y0, floors, fh, mat='concrete', t=0.3, o=0.12):
    for f in range(1, floors):
        m.box(cx, y0 + f * fh - t / 2, cz, w + 2 * o, t, d + 2 * o, mat, bottom=True)


def curtain_wall(m, cx, cz, w, d, y0, h, fh, glass='glass', mull='frame_dark', fin=1.6, lit=0.12, rng=None, bands=True):
    """glass tower body with floor bands and vertical mullions"""
    rng = rng or random
    m.box(cx, y0, cz, w, h, d, glass, mats={'top': 'roof_flat'})
    floors = max(1, int(h / fh))
    if bands:
        for f in range(1, floors):
            m.box(cx, y0 + f * fh - 0.15, cz, w + 0.16, 0.3, d + 0.16, mull)
    for (fx, fz, yaw, L) in _faces(cx, cz, w, d):
        n = max(2, int(L / fin))
        with m.at(fx, 0, fz, yaw):
            for k in range(1, n):
                x = -L / 2 + L * k / n
                m.box(x, y0, 0.08, 0.14, h, 0.16, mull, top=False)
            # a few lit floors behind the glass
            for f in range(floors):
                if rng.random() < lit:
                    a = rng.uniform(-L / 2, L / 4)
                    m.poly([(a, y0 + f * fh + 0.6, 0.02), (a + L / 4, y0 + f * fh + 0.6, 0.02), (a + L / 4, y0 + f * fh + fh - 0.6, 0.02), (a, y0 + f * fh + fh - 0.6, 0.02)], 'window_lit')


def roof_details(m, cx, cz, w, d, y, rng, n=3):
    """rooftop plant: AC units, vents, a water tank"""
    for k in range(n):
        x = cx + rng.uniform(-w / 2 + 1.2, w / 2 - 1.2)
        z = cz + rng.uniform(-d / 2 + 1.2, d / 2 - 1.2)
        if rng.random() < 0.6:
            m.box(x, y, z, rng.uniform(1.2, 2.4), rng.uniform(0.8, 1.4), rng.uniform(1.0, 1.8), 'metal')
        else:
            m.cyl(x, y, z, rng.uniform(0.4, 0.8), rng.uniform(0.8, 1.8), 'metal_dark', 8)
    m.box(cx, y, cz - d / 2 + 0.15, w, 0.9, 0.2, 'concrete')  # parapet
    m.box(cx, y, cz + d / 2 - 0.15, w, 0.9, 0.2, 'concrete')
    m.box(cx - w / 2 + 0.15, y, cz, 0.2, 0.9, d, 'concrete')
    m.box(cx + w / 2 - 0.15, y, cz, 0.2, 0.9, d, 'concrete')


def chimney(m, x, y, z, h=1.8):
    m.box(x, y, z, 0.7, h, 0.7, 'brick_dark')
    m.box(x, y + h, z, 0.9, 0.2, 0.9, 'stone')


# ---------- landscaping ----------

def tree(m, x, z, h=7.0, rng=None, kind='round', y=0):
    rng = rng or random
    if kind == 'conifer':
        m.cyl(x, y, z, 0.22, h * 0.3, 'trunk', 6)
        for k in range(3):
            r = h * (0.32 - 0.07 * k)
            m.cyl(x, y + h * (0.25 + 0.22 * k), z, r, h * 0.38, 'foliage_dark', 8, r2=0.05)
        return
    m.cyl(x, y, z, 0.18 + h * 0.012, h * 0.5, 'trunk', 6, r2=0.12 + h * 0.008)
    fol = rng.choice(['foliage', 'foliage_light', 'foliage_dark', 'foliage'])
    r = h * 0.3
    m.blob(x, y + h * 0.62, z, r, r * 0.92, r, fol, 8, 5, 0.12, rng)
    m.blob(x + r * 0.45, y + h * 0.5, z + r * 0.2, r * 0.65, r * 0.6, r * 0.65, fol, 7, 4, 0.12, rng)
    m.blob(x - r * 0.4, y + h * 0.53, z - r * 0.3, r * 0.6, r * 0.55, r * 0.6, fol, 7, 4, 0.12, rng)


def palm(m, x, z, h=9.0, rng=None, y=0):
    rng = rng or random
    lean = rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6)
    segs = 6
    prev = (x, y, z)
    for k in range(1, segs + 1):
        t = k / segs
        p = (x + lean[0] * t * t * 1.6, y + h * t, z + lean[1] * t * t * 1.6)
        m.beam(prev, p, 0.42 - 0.12 * t, 'palm_trunk')
        prev = p
    top = prev
    for k in range(9):
        a = 2 * math.pi * k / 9 + rng.uniform(-0.2, 0.2)
        L = rng.uniform(3.2, 4.2)
        mid = (top[0] + math.cos(a) * L * 0.5, top[1] + 0.5, top[2] + math.sin(a) * L * 0.5)
        tip = (top[0] + math.cos(a) * L, top[1] - 1.3, top[2] + math.sin(a) * L)
        w = 0.7
        px, pz = -math.sin(a) * w, math.cos(a) * w
        m.poly([top, (mid[0] + px, mid[1], mid[2] + pz), tip, (mid[0] - px, mid[1], mid[2] - pz)], 'palm')
        m.poly([top, (mid[0] - px, mid[1], mid[2] - pz), tip, (mid[0] + px, mid[1], mid[2] + pz)], 'palm')
    m.blob(top[0], top[1] - 0.3, top[2], 0.45, 0.4, 0.45, 'palm_trunk', 6, 3)


def hedge(m, x0, z0, x1, z1, h=1.1, t=0.8):
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    w, d = abs(x1 - x0) or t, abs(z1 - z0) or t
    m.box(cx, 0, cz, w, h, d, 'hedge')


def fence_line(m, x0, z0, x1, z1, h=1.0, mat='wood_light', step=1.2):
    L = math.hypot(x1 - x0, z1 - z0)
    n = max(1, int(L / step))
    for k in range(n + 1):
        t = k / n
        m.box(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, 0.1, h, 0.1, mat)
    m.beam((x0, h * 0.75, z0), (x1, h * 0.75, z1), 0.07, mat)
    m.beam((x0, h * 0.35, z0), (x1, h * 0.35, z1), 0.07, mat)


def lamp(m, x, z, h=6.0, yaw=0.0):
    m.cyl(x, 0, z, 0.1, h, 'metal_dark', 6)
    with m.at(x, 0, z, yaw):
        m.box(0, h - 0.1, 0.5, 0.12, 0.12, 1.0, 'metal_dark')
        m.box(0, h - 0.3, 1.0, 0.5, 0.2, 0.3, 'light_warm')


def bench(m, x, z, yaw=0.0):
    with m.at(x, 0, z, yaw):
        m.box(0, 0.42, 0, 1.8, 0.08, 0.5, 'wood')
        m.box(0, 0.5, -0.24, 1.8, 0.5, 0.06, 'wood')
        for sx in (-0.8, 0.8):
            m.box(sx, 0, 0, 0.08, 0.45, 0.45, 'metal_dark')


def umbrella(m, x, z, mat='canvas_white', r=1.4, h=2.4):
    m.cyl(x, 0, z, 0.04, h, 'metal', 5)
    m.cyl(x, h - 0.5, z, r, 0.5, mat, 8, r2=0.05)


def cafe_set(m, x, z, rng):
    m.cyl(x, 0, z, 0.4, 0.75, 'metal', 8)
    for k in range(rng.choice([2, 3, 4])):
        a = math.pi * 2 * k / 4 + rng.uniform(-0.2, 0.2)
        m.box(x + math.cos(a) * 0.75, 0, z + math.sin(a) * 0.75, 0.42, 0.45, 0.42, 'wood_light')


def car(m, x, z, yaw, mat, y=0):
    with m.at(x, y, z, yaw):
        m.box(0, 0.35, 0, 1.8, 0.65, 4.3, mat, mats={'top': mat})
        m.box(0, 1.0, -0.2, 1.6, 0.55, 2.2, 'window')
        m.box(0, 1.55, -0.2, 1.5, 0.05, 2.0, mat)
        for sx in (-0.85, 0.85):
            for sz in (-1.35, 1.35):
                m.hcyl(sx, 0.34, sz, 0.34, 0.24, 'tyre', 8, 'x')
        m.box(0.55, 0.65, 2.16, 0.3, 0.15, 0.04, 'light_warm')
        m.box(-0.55, 0.65, 2.16, 0.3, 0.15, 0.04, 'light_warm')


def bus(m, x, z, yaw):
    with m.at(x, 0, z, yaw):
        m.box(0, 0.4, 0, 2.5, 2.7, 11.5, 'paint_yellow')
        m.box(0, 1.5, 0, 2.56, 1.0, 10.8, 'window')
        for sz in (-3.8, 3.8):
            for sx in (-1.15, 1.15):
                m.hcyl(sx, 0.5, sz, 0.5, 0.3, 'tyre', 8, 'x')


def parking(m, x0, z0, x1, z1, rng, along_x=True, density=0.75):
    """asphalt lot with bays and parked cars"""
    m.quadh(x0, z0, x1, z1, 0.03, 'asphalt')
    if along_x:
        n = int((x1 - x0) // 2.8)
        for row, zc, yaw in ((0, z0 + 2.8, 0.0), (1, z1 - 2.8, math.pi)):
            for k in range(n):
                x = x0 + 1.4 + k * 2.8
                m.quadh(x - 1.45, zc - 2.5, x - 1.35, zc + 2.5, 0.04, 'marking')
                if rng.random() < density:
                    car(m, x, zc, yaw, rng.choice(MAT_CARS))
    else:
        n = int((z1 - z0) // 2.8)
        for xc, yaw in ((x0 + 2.8, math.pi / 2), (x1 - 2.8, -math.pi / 2)):
            for k in range(n):
                z = z0 + 1.4 + k * 2.8
                m.quadh(xc - 2.5, z - 1.45, xc + 2.5, z - 1.35, 0.04, 'marking')
                if rng.random() < density:
                    car(m, xc, z, yaw, rng.choice(MAT_CARS))


MAT_CARS = ['car_red', 'car_blue', 'car_white', 'car_black', 'car_silver', 'car_green', 'car_yellow']

# ---------- building types (centred on the origin, front +z) ----------


def house_detached(m, rng, w=8.5, d=9.0, floors=2, wall=None, roof=None):
    wall = wall or rng.choice(['plaster_cream', 'plaster_white', 'plaster_terra', 'plaster_sage', 'plaster_blue', 'brick'])
    roof = roof or rng.choice(['roof_tile', 'roof_slate', 'roof_tile'])
    fh = 3.0
    h = floors * fh
    m.box(0, 0, 0, w + 0.4, 0.5, d + 0.4, 'stone')
    m.box(0, 0.5, 0, w, h - 0.5, d, wall)
    windows(m, 0, 0, w, d, 0.5, floors, fh, rng, spacing=2.8, ww=1.2, wh=1.4, shutters=rng.choice([None, 'paint_green', 'paint_white', 'wood']))
    m.box(0, 0.5, d / 2 + 0.02, 1.2, 2.3, 0.12, 'wood')
    m.box(0, 2.9, d / 2 + 0.6, 2.2, 0.15, 1.3, roof)  # porch roof
    for sx in (-1, 1):
        m.box(sx * 0.95, 0.5, d / 2 + 1.1, 0.15, 2.4, 0.15, 'frame')
    along = w >= d
    m.gable(0, h, 0, w, d, 3.2 if along else 3.0, roof, wall, along_x=along)
    chimney(m, w * 0.25, h, -d * 0.15, 3.0)


def townhouse_row(m, rng, w=10.0, d=11.0, floors=4, n=2):
    fh = 3.1
    unit = w / n
    for k in range(n):
        x = -w / 2 + unit * (k + 0.5)
        fl = floors + rng.choice([0, 0, 1, -1])
        h = fl * fh
        wall = rng.choice(PLASTER_FACADES)
        m.box(x, 0, 0, unit, h, d, wall)
        windows(m, x, 0, unit - 0.2, d, 0, fl, fh, rng, spacing=2.4, ww=1.1, wh=1.7, sides=(0, 2), shutters=None)
        cornice(m, x, 0, unit, d, h, 'stone', 0.3, 0.15)
        m.box(x, 0, d / 2 + 0.02, 1.1, 2.5, 0.12, 'wood')
        if rng.random() < 0.5:
            m.gable(x, h + 0.3, 0, unit, d, 2.8, rng.choice(['roof_slate', 'roof_tile']), wall, along_x=True, over=0.1)
        else:
            m.hip(x, h + 0.3, 0, unit, d, 2.2, 'roof_slate', 0.2, 0.1)
            for dx in (-unit / 4, unit / 4):
                m.box(x + dx, h + 0.6, d / 2 - 0.4, 1.2, 1.4, 1.2, wall)  # dormers
                m.poly([(x + dx - 0.6, h + 2.0, d / 2 + 0.2), (x + dx + 0.6, h + 2.0, d / 2 + 0.2), (x + dx, h + 2.6, d / 2 + 0.2)], 'roof_slate')


PLASTER_FACADES = ['plaster_cream', 'plaster_white', 'plaster_terra', 'plaster_blue', 'plaster_sage', 'plaster_beige', 'brick', 'brick_yellow']


def apartment_block(m, rng, w=14, d=12, floors=7, wall=None, balconies=True):
    wall = wall or rng.choice(['plaster_white', 'plaster_cream', 'plaster_grey', 'brick', 'concrete', 'plaster_beige'])
    fh = 3.0
    h = floors * fh
    m.box(0, 0, 0, w, h, d, wall)
    windows(m, 0, 0, w, d, 0, floors, fh, rng, spacing=3.0, ww=1.5, wh=1.6, balcony='concrete' if balconies else None)
    shopfront(m, 0, 0, w, d, rng, awning=rng.choice(['awning_red', 'awning_green', None]), sides=(0,))
    roof_details(m, 0, 0, w, d, h, rng)
    return h


def office_block(m, rng, w=16, d=14, h=36, glass=None):
    glass = glass or rng.choice(['glass', 'glass_teal', 'glass'])
    m.box(0, 0, 0, w + 1, 5, d + 1, 'stone')
    m.poly([(-w / 2 - 0.5 + 1, 0.4, d / 2 + 0.53), (w / 2 + 0.5 - 1, 0.4, d / 2 + 0.53), (w / 2 + 0.5 - 1, 4.2, d / 2 + 0.53), (-w / 2 - 0.5 + 1, 4.2, d / 2 + 0.53)], 'window_lit')
    curtain_wall(m, 0, 0, w, d, 5, h - 5, 3.6, glass, 'frame_dark', 1.6, 0.15, rng)
    roof_details(m, 0, 0, w, d, h, rng, 4)


def tower(m, rng, w=18, d=18, h=90, glass=None, crown=True, spire=0.0, setbacks=2):
    glass = glass or rng.choice(['glass', 'glass_teal', 'glass_gold'])
    m.box(0, 0, 0, w + 4, 6, d + 4, 'stone')
    m.poly([(-w / 2 - 1, 0.5, d / 2 + 2.03), (w / 2 + 1, 0.5, d / 2 + 2.03), (w / 2 + 1, 5.2, d / 2 + 2.03), (-w / 2 - 1, 5.2, d / 2 + 2.03)], 'window_lit')
    y = 6
    cw, cd = w, d
    seg = (h - 6) / (setbacks + 1)
    for k in range(setbacks + 1):
        top = y + seg
        curtain_wall(m, 0, 0, cw, cd, y, seg, 3.8, glass, 'frame_dark', 1.8, 0.1, rng)
        m.box(0, top - 0.6, 0, cw + 0.4, 0.6, cd + 0.4, 'concrete')
        y = top
        cw *= 0.8
        cd *= 0.8
    if crown:
        m.box(0, y, 0, cw * 0.9, 4, cd * 0.9, 'frame_dark')
        m.box(0, y + 4, 0, cw * 0.6, 3, cd * 0.6, 'metal')
        y += 7
    if spire > 0:
        m.cyl(0, y, 0, 0.6, spire, 'metal', 8, r2=0.08)
        m.cyl(0, y + spire, 0, 0.25, 0.4, 'light_warm', 6)
    return y + spire


def gable_shop(m, rng, w, d, floors, wall, awning):
    fh = 3.2
    h = floors * fh
    m.box(0, 0, 0, w, h, d, wall)
    shopfront(m, 0, 0, w, d, rng, awning=awning, h=4.0)
    windows(m, 0, 0, w, d, 0, floors, fh, rng, spacing=2.6, ww=1.2, wh=1.7, shop=True)
    cornice(m, 0, 0, w, d, h, 'stone', 0.35, 0.2)
    m.gable(0, h + 0.35, 0, w, d, 3.0, rng.choice(['roof_tile', 'roof_slate']), wall, along_x=True, over=0.2)
    return h
