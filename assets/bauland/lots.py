# Bauland lots: for every purchasable field one unique finished building (split into four
# construction stages bld_<i>_s0..s3) and one construction site (site_<i>), plus the houses and
# hotels players add later (house_<k>, hotel_<k>).
#
# Lot frame (three coords, metres): the lot is 10 wide (x -5..5) and 20 deep (z -10..10); its front
# (+z) faces the board. The bought building stands on the back half (z -10..0); the front half is a
# forecourt where up to four houses (2 x 2) or one hotel appear.
#   s0 foundation + ground floor   s1 main structure   s2 façade details   s3 roof, crown, landscaping
import math, random
from kit import Mesh, empty
import arch as A

# index, archetype, site kind, height (m) — must match packages/shared/src/bauland/board.ts
LOTS = [
    (1, 'cottage', 'house', 9), (3, 'townhouse', 'house', 12), (5, 'station', 'rail', 22), (6, 'bakery', 'house', 11),
    (8, 'townhouse', 'house', 14), (9, 'restaurant', 'mid', 15), (11, 'beachCafe', 'house', 10), (12, 'powerPlant', 'utility', 26),
    (13, 'apartment', 'mid', 20), (14, 'beachHotel', 'mid', 26), (15, 'station', 'rail', 22), (16, 'arcade', 'mid', 14),
    (18, 'restaurant', 'mid', 16), (19, 'apartment', 'mid', 24), (21, 'sportsBar', 'mid', 18), (23, 'apartment', 'mid', 28),
    (24, 'office', 'tower', 36), (25, 'station', 'rail', 22), (26, 'mall', 'mid', 24), (27, 'office', 'tower', 40),
    (28, 'waterworks', 'utility', 26), (29, 'hotel', 'tower', 48), (31, 'glassTower', 'tower', 70), (32, 'skyscraper', 'tower', 82),
    (34, 'glassTower', 'tower', 92), (35, 'station', 'rail', 22), (37, 'skyscraper', 'tower', 110), (39, 'landmarkTower', 'tower', 140),
]

BW, BD, BZ = 9.4, 9.2, -5.0  # main building footprint on the back half


def forecourt(m, rng, style='garden'):
    """front half after purchase: paving, lawn, trees, a path to the door"""
    m.quadh(-4.9, 0.1, 4.9, 9.9, 0.04, 'sidewalk' if style == 'plaza' else 'grass')
    m.quadh(-0.9, 0.0, 0.9, 9.9, 0.06, 'sidewalk')
    if style == 'garden':
        A.hedge(m, -4.9, 9.6, -1.2, 9.9, 0.9, 0.5)
        A.hedge(m, 1.2, 9.6, 4.9, 9.9, 0.9, 0.5)
    for x in (-3.8, 3.8):
        A.tree(m, x, 8.6, rng.uniform(4.5, 6.5), rng)


def stage_box(S, w, d, h, wall, z=BZ, x=0.0, plinth='stone'):
    S[0].box(x, 0, z, w + 0.4, 0.45, d + 0.4, plinth)
    S[1].box(x, 0.45, z, w, h - 0.45, d, wall)


# ---------- archetypes ----------

def cottage(S, rng, h):
    stage_box(S, 8.6, 8.4, 6.2, 'plaster_cream')
    with S[2].at(0, 0, BZ):
        A.windows(S[2], 0, 0, 8.6, 8.4, 0.45, 2, 2.9, rng, spacing=2.7, ww=1.2, wh=1.4, shutters='paint_green')
        S[2].box(0, 0.45, 4.22, 1.2, 2.3, 0.12, 'wood')
        S[2].box(0, 2.8, 4.9, 2.4, 0.15, 1.4, 'roof_tile')
        for sx in (-1, 1):
            S[2].box(sx * 1.05, 0.45, 5.4, 0.15, 2.4, 0.15, 'frame')
    with S[3].at(0, 0, BZ):
        S[3].gable(0, 6.2, 0, 8.6, 8.4, 3.4, 'roof_tile', 'plaster_cream', along_x=True)
        A.chimney(S[3], 2.3, 6.2, -1.2, 3.6)
    forecourt(S[4], rng)
    A.fence_line(S[4], -4.95, 9.9, -1.2, 9.9, 0.9, 'paint_white')
    A.fence_line(S[4], 1.2, 9.9, 4.95, 9.9, 0.9, 'paint_white')


def townhouse(S, rng, h):
    floors = max(3, int(h / 3.1))
    walls = rng.sample(A.PLASTER_FACADES, 2)
    for k, x in enumerate((-2.35, 2.35)):
        fl = floors - (k == 1 and rng.random() < 0.5)
        S[0].box(x, 0, BZ, 4.7, 0.4, 9.4, 'stone')
        S[1].box(x, 0.4, BZ, 4.7, fl * 3.1 - 0.4, 9.2, walls[k])
        with S[2].at(x, 0, BZ):
            A.windows(S[2], 0, 0, 4.6, 9.2, 0.4, fl, 3.1, rng, spacing=2.2, ww=1.1, wh=1.8, sides=(0, 2), balcony='stone' if k == 0 else None)
            S[2].box(0, 0.4, 4.62, 1.1, 2.6, 0.12, 'wood')
            A.cornice(S[2], 0, 0, 4.7, 9.2, fl * 3.1, 'stone', 0.3, 0.12)
        with S[3].at(x, 0, BZ):
            S[3].hip(0, fl * 3.1 + 0.3, 0, 4.7, 9.2, 2.6, 'roof_slate', 0.25, 0.1)
            S[3].box(0, fl * 3.1 + 0.6, 4.2, 1.3, 1.5, 1.2, walls[k])
    forecourt(S[4], rng, 'plaza')
    for x in (-2.5, 2.5):
        A.bench(S[4], x, 6.0, math.pi)


def bakery(S, rng, h):
    stage_box(S, 9.2, 9.0, 3 * 3.3, 'brick')
    with S[2].at(0, 0, BZ):
        A.shopfront(S[2], 0, 0, 9.2, 9.0, rng, awning='awning_red', h=4.0)
        A.windows(S[2], 0, 0, 9.2, 9.0, 0, 3, 3.3, rng, spacing=2.8, ww=1.2, wh=1.8, shop=True)
        A.cornice(S[2], 0, 0, 9.2, 9.0, 9.9, 'stone')
    with S[3].at(0, 0, BZ):
        S[3].gable(0, 10.2, 0, 9.2, 9.0, 3.2, 'roof_tile', 'brick', along_x=True, over=0.2)
        A.chimney(S[3], -2.5, 10.2, 1.5, 2.6)
    forecourt(S[4], rng, 'plaza')
    for x, z in ((-3.2, 3), (3.2, 3), (-3.2, 6.5), (3.2, 6.5)):
        A.cafe_set(S[4], x, z, rng)
        A.umbrella(S[4], x, z, 'canvas_white', 1.2, 2.4)


def restaurant(S, rng, h):
    floors = max(4, int(h / 3.3))
    wall = rng.choice(['plaster_terra', 'plaster_cream', 'brick_yellow'])
    stage_box(S, 9.4, 9.2, floors * 3.3, wall)
    with S[2].at(0, 0, BZ):
        A.shopfront(S[2], 0, 0, 9.4, 9.2, rng, awning='awning_green', h=4.2)
        A.windows(S[2], 0, 0, 9.4, 9.2, 0, floors, 3.3, rng, spacing=3.0, ww=1.3, wh=1.9, shop=True, balcony='stone')
        A.floor_bands(S[2], 0, 0, 9.4, 9.2, 0, floors, 3.3, 'stone', 0.25, 0.08)
    with S[3].at(0, 0, BZ):
        A.roof_details(S[3], 0, 0, 9.4, 9.2, floors * 3.3, rng, 2)
        for x in (-3, 0, 3):
            A.umbrella(S[3], x, 2.5, 'awning_green', 1.1, 2.2)
    forecourt(S[4], rng, 'plaza')
    for x, z in ((-3, 3), (0, 3), (3, 3), (-3, 6.5), (0, 6.5), (3, 6.5)):
        A.cafe_set(S[4], x, z, rng)


def apartment(S, rng, h):
    floors = max(5, int(h / 3.0))
    wall = rng.choice(['plaster_white', 'plaster_beige', 'brick', 'plaster_blue'])
    stage_box(S, 9.4, 9.2, floors * 3.0, wall)
    # structure stage: concrete slabs visible through the scaffold (s1 is the shell)
    with S[2].at(0, 0, BZ):
        A.windows(S[2], 0, 0, 9.4, 9.2, 0, floors, 3.0, rng, spacing=3.0, ww=1.5, wh=1.6, balcony='concrete', shop=True)
        A.shopfront(S[2], 0, 0, 9.4, 9.2, rng, awning=None, h=3.6)
    with S[3].at(0, 0, BZ):
        A.roof_details(S[3], 0, 0, 9.4, 9.2, floors * 3.0, rng, 3)
        S[3].box(0, floors * 3.0, -2.5, 5, 2.6, 3, 'concrete')  # stair/lift house
    forecourt(S[4], rng)


def beachCafe(S, rng, h):
    stage_box(S, 9.0, 8.0, 7.0, 'plaster_white', z=-5.5)
    with S[2].at(0, 0, -5.5):
        S[2].poly([(-4.3, 0.6, 4.03), (4.3, 0.6, 4.03), (4.3, 3.2, 4.03), (-4.3, 3.2, 4.03)], 'window_lit')
        A.windows(S[2], 0, 0, 9.0, 8.0, 3.5, 1, 3.5, rng, spacing=2.6, ww=1.6, wh=1.6, lit=0.4)
        S[2].box(0, 3.3, 5.3, 9.6, 0.2, 2.6, 'wood_light')  # terrace roof
        for x in (-4.4, 0, 4.4):
            S[2].box(x, 0, 6.4, 0.18, 3.3, 0.18, 'wood_light')
    with S[3].at(0, 0, -5.5):
        S[3].box(0, 7.0, 0, 9.4, 0.35, 8.4, 'wood_light')
        S[3].box(0, 7.35, 3.9, 9.4, 1.0, 0.08, 'canvas_white')
        A.umbrella(S[3], -2.5, 1.5, 'paint_yellow', 1.3, 2.3)
        A.umbrella(S[3], 2.5, 1.5, 'paint_blue', 1.3, 2.3)
    S[4].quadh(-4.9, 0.1, 4.9, 9.9, 0.04, 'sand')
    for x, z in ((-3, 3), (0, 4), (3, 3), (-2, 7), (2.5, 7.2)):
        A.cafe_set(S[4], x, z, rng)
        A.umbrella(S[4], x, z, rng.choice(['canvas_white', 'awning_blue', 'awning_red']), 1.3, 2.4)
    A.palm(S[4], -4.2, 9.0, 8.5, rng)
    A.palm(S[4], 4.2, 8.6, 9.5, rng)


def beachHotel(S, rng, h):
    floors = max(6, int(h / 3.2))
    stage_box(S, 9.4, 9.2, floors * 3.2, 'plaster_white')
    with S[2].at(0, 0, BZ):
        A.windows(S[2], 0, 0, 9.4, 9.2, 0, floors, 3.2, rng, spacing=2.6, ww=1.6, wh=2.0, balcony='plaster_white', rail='glass', shop=True, lit=0.25)
        A.shopfront(S[2], 0, 0, 9.4, 9.2, rng, awning='awning_blue', h=4.0)
        A.floor_bands(S[2], 0, 0, 9.4, 9.2, 0, floors, 3.2, 'paint_white', 0.2, 0.06)
    with S[3].at(0, 0, BZ):
        y = floors * 3.2
        S[3].box(0, y, 0, 9.8, 0.4, 9.6, 'stone')
        S[3].box(0, y + 0.4, -1, 6, 3, 5, 'glass_teal')
        S[3].box(0, y + 3.4, -1, 6.6, 0.3, 5.6, 'paint_white')
        S[3].box(0, y + 1.0, 3.8, 8.0, 1.4, 0.2, 'sign')  # hotel name board
    S[4].quadh(-4.9, 0.1, 4.9, 9.9, 0.04, 'sand')
    S[4].quadh(-3.5, 2.0, 3.5, 6.5, 0.06, 'water')
    for x in (-4.2, 4.2):
        A.palm(S[4], x, 8.5, rng.uniform(8, 10), rng)


def arcade(S, rng, h):
    stage_box(S, 9.4, 9.2, 12.0, 'paint_pink')
    with S[2].at(0, 0, BZ):
        A.shopfront(S[2], 0, 0, 9.4, 9.2, rng, awning='awning_yellow', h=4.4)
        for k in range(5):
            S[2].box(-3.6 + 1.8 * k, 5.2, 4.65, 1.2, 5.6, 0.1, rng.choice(['neon_pink', 'neon_blue', 'light_warm']))
        S[2].box(0, 11.0, 4.7, 8.6, 1.4, 0.2, 'sign')
    with S[3].at(0, 0, BZ):
        S[3].box(0, 12.0, 0, 9.8, 0.6, 9.6, 'paint_yellow')
        S[3].cyl(-3.2, 12.6, 2.5, 1.6, 0.4, 'neon_pink', 12)
        S[3].torus(-3.2, 14.6, 2.5, 1.6, 0.18, 'neon_blue', 20, 6, vertical=True)
        S[3].box(2.6, 12.6, 2.4, 0.3, 4.2, 0.3, 'metal')
        for k in range(8):
            S[3].blob(2.6 + math.cos(k) * 1.1, 15.6 + math.sin(k * 1.7) * 0.6, 2.4, 0.5, 0.6, 0.5, rng.choice(['paint_red', 'paint_yellow', 'paint_blue', 'paint_green']), 6, 4)
    forecourt(S[4], rng, 'plaza')
    for x in (-3.5, 3.5):
        S[4].box(x, 0, 6, 1.8, 2.4, 1.6, 'awning_red')  # ticket/food booths
        S[4].box(x, 2.4, 6, 2.2, 0.25, 2.0, 'canvas_white')


def sportsBar(S, rng, h):
    floors = max(4, int(h / 3.4))
    stage_box(S, 9.4, 9.2, floors * 3.4, 'brick_dark')
    with S[2].at(0, 0, BZ):
        A.shopfront(S[2], 0, 0, 9.4, 9.2, rng, awning='awning_red', h=4.4)
        A.windows(S[2], 0, 0, 9.4, 9.2, 0, floors, 3.4, rng, spacing=3.0, ww=1.6, wh=2.0, shop=True, frame='frame_dark')
        S[2].box(0, 5.5, 4.68, 6.0, 3.4, 0.2, 'window_lit')  # big screen
    with S[3].at(0, 0, BZ):
        A.roof_details(S[3], 0, 0, 9.4, 9.2, floors * 3.4, rng, 2)
        for x in (-3.6, 3.6):
            S[3].cyl(x, floors * 3.4, 3.8, 0.08, 6, 'metal', 6)
            S[3].box(x + 0.9, floors * 3.4 + 4.6, 3.8, 1.7, 1.2, 0.04, 'paint_red')
    forecourt(S[4], rng, 'plaza')
    for x, z in ((-3, 3.5), (3, 3.5), (-3, 7), (3, 7)):
        A.cafe_set(S[4], x, z, rng)


def office(S, rng, h):
    S[0].box(0, 0, BZ, 9.8, 5.0, 9.6, 'stone')
    S[0].poly([(-4.4, 0.4, BZ + 4.83), (4.4, 0.4, BZ + 4.83), (4.4, 4.4, BZ + 4.83), (-4.4, 4.4, BZ + 4.83)], 'window_lit')
    floors = int((h - 5) / 3.6)
    S[1].box(0, 5, BZ, 9.0, floors * 3.6, 9.0, 'glass_teal' if rng.random() < 0.5 else 'glass', mats={'top': 'roof_flat'})
    with S[2].at(0, 0, BZ):
        for f in range(1, floors):
            S[2].box(0, 5 + f * 3.6 - 0.15, 0, 9.16, 0.3, 9.16, 'frame_dark')
        for (fx, fz, yaw, L) in A._faces(0, 0, 9.0, 9.0):
            with S[2].at(fx, 0, fz, yaw):
                for k in range(1, 6):
                    S[2].box(-L / 2 + L * k / 6, 5, 0.08, 0.14, floors * 3.6, 0.18, 'frame_dark', top=False)
    with S[3].at(0, 0, BZ):
        y = 5 + floors * 3.6
        A.roof_details(S[3], 0, 0, 9.0, 9.0, y, rng, 3)
        S[3].box(0, y, 0, 6, 3.5, 6, 'metal')
    forecourt(S[4], rng, 'plaza')
    S[4].box(0, 0, 6.5, 3.0, 0.6, 3.0, 'stone')
    S[4].quadh(-1.3, 5.2, 1.3, 7.8, 0.62, 'water')


def mall(S, rng, h):
    floors = 5
    S[0].box(0, 0, BZ, 9.8, 0.5, 9.6, 'stone')
    S[1].box(0, 0.5, BZ, 9.6, floors * 4.6, 9.4, 'stone')
    with S[2].at(0, 0, BZ):
        # glass atrium front, signage band, banners
        S[2].poly([(-3.4, 0.6, 4.73), (3.4, 0.6, 4.73), (3.4, floors * 4.6 - 1, 4.73), (-3.4, floors * 4.6 - 1, 4.73)], 'glass')
        for k in range(6):
            S[2].box(-3.4 + 1.36 * k, 0.5, 4.78, 0.12, floors * 4.6 - 1.4, 0.12, 'frame_dark', top=False)
        for f in range(1, floors):
            S[2].box(0, f * 4.6, 4.8, 6.9, 0.15, 0.12, 'frame_dark')
        S[2].box(0, floors * 4.6 - 1.0, 4.8, 9.6, 1.4, 0.2, 'sign')
        for x in (-4.2, 4.2):
            S[2].box(x, 6, 4.85, 1.0, 12, 0.08, rng.choice(['awning_red', 'awning_blue', 'awning_yellow']))
        A.windows(S[2], 0, 0, 9.6, 9.4, 0.5, floors, 4.6, rng, spacing=3.2, ww=2.2, wh=2.8, sides=(1, 3))
    with S[3].at(0, 0, BZ):
        y = floors * 4.6 + 0.5
        S[3].box(0, y, 0, 6.8, 2.5, 6.8, 'glass')
        S[3].hip(0, y + 2.5, 0, 6.8, 6.8, 2.2, 'glass', 0.15, 0.0)
        A.roof_details(S[3], 0, 0, 9.6, 9.4, y, rng, 2)
    forecourt(S[4], rng, 'plaza')
    for x in (-3, 3):
        A.bench(S[4], x, 5, math.pi)
        A.lamp(S[4], x * 1.3, 8, 5, math.pi)


def hotel_tower(S, rng, h):
    S[0].box(0, 0, BZ, 9.8, 6.0, 9.6, 'stone')
    S[0].poly([(-4.3, 0.4, BZ + 4.83), (4.3, 0.4, BZ + 4.83), (4.3, 5.4, BZ + 4.83), (-4.3, 5.4, BZ + 4.83)], 'window_lit')
    S[0].box(0, 5.0, BZ + 6.2, 7.0, 0.4, 3.0, 'gold')  # entrance canopy
    floors = int((h - 10) / 3.2)
    S[1].box(0, 6, BZ, 9.0, floors * 3.2, 9.0, 'stone')
    with S[2].at(0, 0, BZ):
        A.windows(S[2], 0, 0, 9.0, 9.0, 6, floors, 3.2, rng, spacing=2.4, ww=1.4, wh=2.2, frame='gold', lit=0.3, balcony='stone', rail='gold')
    with S[3].at(0, 0, BZ):
        y = 6 + floors * 3.2
        S[3].box(0, y, 0, 9.6, 0.6, 9.6, 'gold')
        S[3].hip(0, y + 0.6, 0, 8.6, 8.6, 4.0, 'roof_slate', 0.4, 0.1)
        S[3].box(0, y + 4.6, 0, 1.2, 2.5, 1.2, 'gold')
        S[3].box(0, y - 2.6, 4.6, 6.0, 2.0, 0.25, 'sign')
    forecourt(S[4], rng, 'plaza')
    S[4].quadh(-1.2, 1.0, 1.2, 9.9, 0.07, 'paint_red')  # red carpet
    for x in (-3.6, 3.6):
        S[4].cyl(x, 0, 4.0, 0.8, 0.9, 'stone', 10)
        A.tree(S[4], x, 4.0, 3.2, rng, y=0.9)


def glassTower(S, rng, h):
    S[0].box(0, 0, BZ - 0.3, 9.8, 7.0, 9.8, 'stone')
    S[0].poly([(-4.3, 0.4, BZ + 4.63), (4.3, 0.4, BZ + 4.63), (4.3, 6.4, BZ + 4.63), (-4.3, 6.4, BZ + 4.63)], 'window_lit')
    body = h - 12
    glass = rng.choice(['glass', 'glass_teal'])
    S[1].box(0, 7, BZ - 0.3, 9.0, body, 9.0, glass, mats={'top': 'roof_flat'})
    with S[2].at(0, 0, BZ - 0.3):
        floors = int(body / 3.8)
        for f in range(1, floors):
            S[2].box(0, 7 + f * 3.8 - 0.12, 0, 9.14, 0.24, 9.14, 'frame_dark')
        for (fx, fz, yaw, L) in A._faces(0, 0, 9.0, 9.0):
            with S[2].at(fx, 0, fz, yaw):
                for k in range(1, 6):
                    S[2].box(-L / 2 + L * k / 6, 7, 0.08, 0.12, body, 0.2, 'metal', top=False)
    with S[3].at(0, 0, BZ - 0.3):
        y = 7 + body
        S[3].box(0, y, 0, 7.6, 3.0, 7.6, glass)
        S[3].box(0, y + 3.0, 0, 8.2, 0.5, 8.2, 'metal')
        S[3].cyl(0, y + 3.5, 0, 0.35, 6, 'metal', 8, r2=0.1)
    forecourt(S[4], rng, 'plaza')
    S[4].box(0, 0, 6.5, 6.0, 0.5, 2.0, 'stone')
    for x in (-3.6, 3.6):
        A.tree(S[4], x, 8.6, 5, rng)


def skyscraper(S, rng, h):
    S[0].box(0, 0, BZ - 0.3, 9.8, 8.0, 9.8, 'stone')
    S[0].poly([(-4.3, 0.4, BZ + 4.63), (4.3, 0.4, BZ + 4.63), (4.3, 7.4, BZ + 4.63), (-4.3, 7.4, BZ + 4.63)], 'window_lit')
    glass = rng.choice(['glass', 'glass_gold'])
    segs = [(9.0, 0.55), (7.6, 0.28), (6.0, 0.17)]
    y = 8.0
    body_total = h - 20
    for k, (w, frac) in enumerate(segs):
        sh = body_total * frac
        S[1].box(0, y, BZ - 0.3, w, sh, w, glass, mats={'top': 'roof_flat'})
        with S[2].at(0, 0, BZ - 0.3):
            floors = int(sh / 3.8)
            for f in range(1, floors + 1):
                S[2].box(0, y + f * 3.8 - 0.12, 0, w + 0.16, 0.24, w + 0.16, 'frame_dark')
            for (fx, fz, yaw, L) in A._faces(0, 0, w, w):
                with S[2].at(fx, 0, fz, yaw):
                    for kk in range(1, 5):
                        S[2].box(-L / 2 + L * kk / 5, y, 0.08, 0.12, sh, 0.22, 'metal', top=False)
            S[2].box(0, y + sh - 0.8, 0, w + 0.5, 0.8, w + 0.5, 'stone')
        y += sh
    with S[3].at(0, 0, BZ - 0.3):
        S[3].box(0, y, 0, 4.6, 5.0, 4.6, 'metal')
        S[3].cyl(0, y + 5, 0, 1.4, 3, 'metal', 10, r2=0.5)
        S[3].cyl(0, y + 8, 0, 0.3, h - y - 8 + 6, 'metal', 8, r2=0.06)
        S[3].cyl(0, h + 6, 0, 0.3, 0.5, 'light_warm', 6)
    forecourt(S[4], rng, 'plaza')
    for x in (-3.6, 3.6):
        A.tree(S[4], x, 8.4, 5.5, rng)


def landmarkTower(S, rng, h):
    """the most expensive lot: a tapering, twisting tower with a gold crown and spire"""
    S[0].box(0, 0, BZ - 0.3, 9.8, 9.0, 9.8, 'stone')
    S[0].poly([(-4.3, 0.4, BZ + 4.63), (4.3, 0.4, BZ + 4.63), (4.3, 8.4, BZ + 4.63), (-4.3, 8.4, BZ + 4.63)], 'window_lit')
    S[0].box(0, 8.4, BZ + 5.6, 8.0, 0.5, 2.4, 'gold')
    floors = 30
    body = h - 9 - 22
    fh = body / floors
    for f in range(floors):
        t = f / floors
        w = 9.0 - 3.0 * t
        yaw = t * 0.9
        with S[1].at(0, 0, BZ - 0.3, yaw):
            S[1].box(0, 9 + f * fh, 0, w, fh, w, 'glass_gold' if f % 6 else 'glass', top=(f == floors - 1))
        with S[2].at(0, 0, BZ - 0.3, yaw):
            S[2].box(0, 9 + f * fh + fh - 0.25, 0, w + 0.2, 0.25, w + 0.2, 'frame_dark' if f % 5 else 'gold', top=True)
    with S[3].at(0, 0, BZ - 0.3, 0.9):
        y = 9 + body
        S[3].box(0, y, 0, 6.2, 1.0, 6.2, 'gold')
        for k in range(4):
            a = math.pi / 2 * k
            S[3].beam((math.cos(a) * 2.8, y + 1, math.sin(a) * 2.8), (0, y + 14, 0), 0.5, 'gold')
        S[3].cyl(0, y + 1, 0, 1.6, 12, 'glass_gold', 10, r2=0.4)
        S[3].cyl(0, y + 13, 0, 0.3, 9, 'gold', 8, r2=0.05)
        S[3].cyl(0, y + 22, 0, 0.35, 0.5, 'light_warm', 6)
    forecourt(S[4], rng, 'plaza')
    S[4].cyl(0, 0, 5.8, 2.4, 0.6, 'stone', 16)
    S[4].cyl(0, 0.6, 5.8, 2.1, 0.05, 'water', 16)
    S[4].cyl(0, 0.6, 5.8, 0.4, 1.8, 'gold', 8)


def station(S, rng, h):
    """station hall with a barrel-vault roof, clock tower and platforms out to the tracks behind"""
    S[0].box(0, 0, -4.0, 9.8, 0.8, 11.8, 'stone')
    S[1].box(0, 0.8, -1.0, 9.6, 9.0, 5.6, 'brick_yellow')  # entrance building
    with S[2].at(0, 0, -1.0):
        for k in range(3):
            x = -3 + 3 * k
            S[2].poly([(x - 1.0, 1.0, 2.83), (x + 1.0, 1.0, 2.83), (x + 1.0, 6.0, 2.83), (x - 1.0, 6.0, 2.83)], 'window_lit')
            S[2].cyl(x, 6.0, 2.83, 1.0, 0.05, 'window', 10)
        A.cornice(S[2], 0, 0, 9.6, 5.6, 9.8, 'stone', 0.4, 0.2)
        S[2].box(0, 7.4, 2.9, 7.0, 1.0, 0.15, 'sign')
    # train shed: arched ribs over the platforms toward the back
    with S[3].at(0, 0, -7.0):
        for k in range(6):
            z = -2.5 + k * 1.0
            pts = [(-4.8 + 9.6 * j / 10, 6 + math.sin(math.pi * j / 10) * 4.5) for j in range(11)]
            for j in range(10):
                S[3].beam((pts[j][0], pts[j][1], z), (pts[j + 1][0], pts[j + 1][1], z), 0.25, 'metal_dark')
        for j in range(10):
            x0 = -4.8 + 9.6 * j / 10
            x1 = -4.8 + 9.6 * (j + 1) / 10
            y0 = 6 + math.sin(math.pi * j / 10) * 4.5
            y1 = 6 + math.sin(math.pi * (j + 1) / 10) * 4.5
            S[3].poly([(x0, y0 + 0.1, 2.6), (x1, y1 + 0.1, 2.6), (x1, y1 + 0.1, -2.6), (x0, y0 + 0.1, -2.6)], 'glass')
            S[3].poly([(x1, y1 + 0.1, 2.6), (x0, y0 + 0.1, 2.6), (x0, y0 + 0.1, -2.6), (x1, y1 + 0.1, -2.6)], 'glass')
        for x in (-4.7, 4.7):
            for z in (-2.5, 0, 2.5):
                S[3].box(x, 0.8, z, 0.3, 5.3, 0.3, 'metal_dark')
        for x in (-2.4, 2.4):
            S[3].box(x, 0, 0, 2.0, 1.1, 5.6, 'concrete')
    # clock tower
    with S[3].at(3.6, 0, 1.2):
        S[3].box(0, 9.8, 0, 2.6, 9.0, 2.6, 'brick_yellow')
        S[3].cyl(0, 15.2, 1.34, 1.0, 0.1, 'paint_white', 16)
        S[3].box(0, 18.8, 0, 3.0, 0.4, 3.0, 'stone')
        S[3].hip(0, 19.2, 0, 2.8, 2.8, 3.0, 'roof_slate', 0.05, 0.1)
    S[3].quadh(-4.9, 2.0, 4.9, 9.9, 0.04, 'sidewalk')
    for x in (-3.5, -1.2, 1.2):
        A.car(S[3], x, 7.0, math.pi / 2 if x < 0 else -math.pi / 2, 'car_yellow')
    A.lamp(S[3], 4.2, 8.5, 5, math.pi)


def powerPlant(S, rng, h):
    S[0].box(0, 0, BZ, 9.8, 0.5, 9.6, 'concrete')
    S[1].box(-1.5, 0.5, BZ, 6.4, 11, 9.0, 'brick')
    with S[2].at(-1.5, 0, BZ):
        A.windows(S[2], 0, 0, 6.4, 9.0, 1.5, 2, 4.6, rng, spacing=2.0, ww=1.0, wh=3.4, frame='frame_dark', lit=0.3)
        S[2].gable(0, 11.5, 0, 6.4, 9.0, 2.6, 'roof_flat', 'brick', along_x=False)
    with S[3].at(0, 0, BZ):
        for z, hh in ((-2.6, h), (1.4, h - 4)):
            S[3].cyl(3.3, 0.5, z, 1.1, hh, 'concrete', 14, r2=0.8)
            S[3].cyl(3.3, 0.5 + hh * 0.85, z, 0.86, 1.2, 'steel_red', 14)
        S[3].box(3.3, 0.5, 4.2, 2.4, 2.4, 1.6, 'metal')  # transformer
        for x in (-3.5, -1.2):
            S[3].box(x, 0.5, 6.0, 1.6, 2.2, 1.4, 'metal_dark')
            S[3].cyl(x, 2.7, 6.0, 0.12, 1.4, 'paint_white', 6)
    S[4].quadh(-4.9, 0.1, 4.9, 9.9, 0.04, 'gravel')
    A.fence_line(S[4], -4.9, 9.8, 4.9, 9.8, 2.0, 'fence', 1.0)
    for x in (-3, 0, 3):
        S[4].box(x, 0, 7.5, 1.4, 2.6, 1.4, 'metal')
        S[4].beam((x, 2.6, 7.5), (x, 5.5, 7.5), 0.18, 'metal_dark')


def waterworks(S, rng, h):
    S[0].box(0, 0, BZ, 9.8, 0.5, 9.6, 'concrete')
    S[1].box(-2.0, 0.5, BZ + 1.5, 5.6, 6.5, 6.0, 'brick_yellow')
    with S[2].at(-2.0, 0, BZ + 1.5):
        A.windows(S[2], 0, 0, 5.6, 6.0, 0.5, 2, 3.0, rng, spacing=1.8, ww=1.0, wh=1.8, frame='paint_white')
        S[2].hip(0, 7.0, 0, 5.6, 6.0, 2.2, 'roof_tile', 0.3, 0.2)
    with S[3].at(0, 0, BZ):
        # water tower
        for k in range(4):
            a = math.pi / 4 + math.pi / 2 * k
            S[3].beam((2.6 + math.cos(a) * 2.2, 0.5, -2.2 + math.sin(a) * 2.2), (2.6 + math.cos(a) * 1.4, h - 7, -2.2 + math.sin(a) * 1.4), 0.35, 'metal_dark')
        S[3].cyl(2.6, h - 7, -2.2, 2.6, 5.5, 'paint_blue', 16, r2=2.6)
        S[3].cyl(2.6, h - 1.5, -2.2, 2.7, 1.5, 'metal', 16, r2=0.3)
        for x, z in ((2.8, 2.6), (-3.0, -3.2)):
            S[3].cyl(x, 0.5, z, 1.6, 3.2, 'metal', 14)
        S[3].hcyl(0, 1.0, 3.8, 0.35, 9.0, 'paint_blue', 8, 'x')
    S[4].quadh(-4.9, 0.1, 4.9, 9.9, 0.04, 'grass')
    S[4].quadh(-3.5, 2.5, 3.5, 7.5, 0.08, 'water')
    A.fence_line(S[4], -4.9, 9.8, 4.9, 9.8, 1.6, 'fence', 1.0)


BUILDERS = {
    'cottage': cottage, 'townhouse': townhouse, 'bakery': bakery, 'restaurant': restaurant, 'apartment': apartment,
    'beachCafe': beachCafe, 'beachHotel': beachHotel, 'arcade': arcade, 'sportsBar': sportsBar, 'office': office,
    'mall': mall, 'hotel': hotel_tower, 'glassTower': glassTower, 'skyscraper': skyscraper, 'landmarkTower': landmarkTower,
    'station': station, 'powerPlant': powerPlant, 'waterworks': waterworks,
}

# ---------- construction sites ----------


def site(m, kind, rng, idx):
    """construction site on the whole lot; the type hints at what will be built"""
    m.quadh(-4.95, -9.95, 4.95, 9.95, 0.05, 'gravel' if kind != 'tower' else 'dirt')
    # fence round the lot with a gate at the front, red-white barriers at the gate
    for (x0, z0, x1, z1) in ((-4.9, -9.9, 4.9, -9.9), (-4.9, -9.9, -4.9, 9.9), (4.9, -9.9, 4.9, 9.9), (-4.9, 9.9, -1.6, 9.9), (1.6, 9.9, 4.9, 9.9)):
        L = math.hypot(x1 - x0, z1 - z0)
        n = max(1, int(L / 2.4))
        for k in range(n + 1):
            t = k / n
            m.box(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, 0.08, 2.0, 0.08, 'metal')
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        m.box(cx, 0.1, cz, abs(x1 - x0) + 0.04, 1.8, abs(z1 - z0) + 0.04, 'fence', top=False)
    for sx in (-1, 1):
        m.box(sx * 1.2, 0, 10.3, 1.0, 0.9, 0.25, 'barrier')
    m.box(-3.4, 2.0, 9.95, 2.6, 1.6, 0.1, 'sign')  # site sign
    m.box(-3.4, 0, 9.95, 0.1, 2.0, 0.1, 'metal')
    if kind == 'house':
        m.box(0, 0.05, -5, 8.0, 0.4, 8.0, 'concrete')  # slab
        for k in range(7):
            m.box(-3.6 + 1.2 * k, 0.45, -5, 0.06, 0.9, 7.6, 'rebar', top=False)
        m.box(2.6, 0.05, 3.4, 1.6, 1.0, 1.2, 'brick')  # brick pallets
        m.box(2.6, 0.05, 5.2, 1.6, 0.9, 1.2, 'brick')
        m.box(2.6, 0.0, 3.4, 1.7, 0.12, 1.3, 'wood')
        # concrete mixer
        m.cyl(-2.6, 0.6, 4.6, 0.7, 1.2, 'paint_yellow', 10, r2=0.4)
        m.box(-2.6, 0, 4.6, 1.2, 0.6, 1.6, 'metal_dark')
        # scaffold corner
        for x in (-3.8, -2.0):
            for z in (-8.8, -7.0):
                m.box(x, 0.4, z, 0.08, 4.5, 0.08, 'metal')
        for y in (1.9, 3.8):
            m.box(-2.9, 0.4 + y, -7.9, 2.0, 0.08, 2.0, 'wood')
    elif kind == 'mid':
        m.box(0, 0.05, -5, 9.0, 0.6, 9.0, 'concrete')
        for x in (-4, -1.3, 1.3, 4):
            for z in (-9, -5, -1):
                m.box(x, 0.65, z, 0.4, rng.uniform(3.0, 6.0), 0.4, 'concrete')
                m.box(x, 0.65, z, 0.08, 7.5, 0.08, 'rebar', top=False)
        m.box(0, 3.6, -5, 9.0, 0.3, 9.0, 'concrete')  # first slab
        # scaffold on the front of the frame
        for x in (-4.4, -1.5, 1.5, 4.4):
            m.box(x, 0, -0.2, 0.08, 9.0, 0.08, 'metal')
        for y in (2.0, 4.0, 6.0, 8.0):
            m.box(0, y, -0.2, 9.0, 0.08, 1.0, 'wood')
        # mobile crane
        m.box(2.4, 0, 5.0, 2.4, 1.6, 5.0, 'crane')
        m.beam((2.4, 1.8, 4.0), (0.4, 12.0, -4.0), 0.45, 'crane')
        m.beam((0.4, 12.0, -4.0), (0.4, 5.0, -4.0), 0.03, 'metal_dark')
        m.box(-2.6, 0.05, 5.6, 2.4, 0.6, 1.2, 'wood')  # timber stack
    elif kind == 'tower':
        # deep excavation: dark pit edged with sheet piles, a core stub rising out of it, tower crane
        m.quadh(-4.4, -9.4, 4.4, -0.6, 0.07, 'concrete_dark')
        m.box(0, 0.05, -9.45, 8.8, 0.7, 0.15, 'metal_dark')
        m.box(0, 0.05, -0.55, 8.8, 0.7, 0.15, 'metal_dark')
        m.box(-4.45, 0.05, -5, 0.15, 0.7, 8.8, 'metal_dark')
        m.box(4.45, 0.05, -5, 0.15, 0.7, 8.8, 'metal_dark')
        m.box(0, 0.07, -5, 3.6, rng.uniform(5, 9), 3.6, 'concrete')  # core stub
        # crane mast + jib (jib is its own object so the client can slew it)
        for k in range(10):
            y = k * 4.0
            m.beam((-3.5, y, 5.0), (-3.5, y + 4, 5.0), 0.35, 'crane')
            m.beam((-2.3, y, 5.0), (-2.3, y + 4, 5.0), 0.35, 'crane')
            m.beam((-3.5, y, 6.2), (-3.5, y + 4, 6.2), 0.35, 'crane')
            m.beam((-2.3, y, 6.2), (-2.3, y + 4, 6.2), 0.35, 'crane')
            m.beam((-3.5, y, 5.0), (-2.3, y + 4, 5.0), 0.12, 'crane')
            m.beam((-3.5, y, 6.2), (-2.3, y + 4, 6.2), 0.12, 'crane')
        m.box(-2.9, 40, 5.6, 2.0, 2.4, 2.0, 'paint_white')
        m.box(2.0, 0.05, 6.8, 2.6, 2.6, 2.4, 'paint_white')  # site office container
        m.box(2.0, 2.65, 6.8, 2.6, 2.6, 2.4, 'paint_blue')
    elif kind == 'rail':
        m.box(0, 0.05, -5.5, 9.6, 0.5, 6.0, 'ballast')
        for k in range(14):
            m.box(-4.4 + 0.66 * k, 0.55, -6.2, 0.3, 0.15, 2.6, 'sleeper')
            m.box(-4.4 + 0.66 * k, 0.55, -3.4, 0.3, 0.15, 2.6, 'sleeper')
        for z in (-6.9, -5.5, -4.1, -2.7):
            m.box(-1.2, 0.7, z, 6.6, 0.16, 0.12, 'rail')
        m.box(0, 0.05, 1.6, 9.6, 1.0, 3.0, 'concrete')  # platform footing
        for k in range(3):
            m.box(2.0 + k * 0.1, 1.05 + k * 0.3, 5.5, 3.6, 0.3, 1.6, 'sleeper')
        m.box(-3.0, 0.05, 6.2, 0.4, 0.4, 5.0, 'rail')
        m.box(-2.4, 0.05, 6.2, 0.4, 0.4, 5.0, 'rail')
        m.box(3.5, 0.05, 8.4, 1.2, 3.0, 0.3, 'paint_red')  # signal stub
    elif kind == 'utility':
        m.box(0, 0.06, -5, 2.0, 0.1, 9.0, 'dirt')  # trench
        m.box(-1.2, 0.06, -5, 0.4, 0.6, 9.0, 'dirt')
        m.box(1.2, 0.06, -5, 0.4, 0.6, 9.0, 'dirt')
        for k in range(3):
            for j in range(3 - k):
                m.hcyl(2.6, 0.45 + k * 0.78, 3.2 + j * 0.85 + k * 0.42, 0.4, 5.0, 'pipe_mat' if False else 'paint_blue', 10, 'x')
        m.cyl(-2.6, 0.05, -6.5, 3.0, 0.4, 'concrete', 16)  # tank footing
        # small excavator
        with m.at(-2.4, 0, 4.8, 0.6):
            m.box(0, 0, 0, 2.2, 0.6, 3.0, 'tyre')
            m.box(0, 0.6, 0.2, 2.0, 1.6, 2.0, 'crane')
            m.box(0.4, 2.2, 0.2, 1.0, 1.0, 1.2, 'window')
            m.beam((0, 1.6, -0.6), (0, 3.4, -2.6), 0.35, 'crane')
            m.beam((0, 3.4, -2.6), (0, 1.0, -3.6), 0.3, 'crane')
            m.box(0, 0.4, -3.8, 0.9, 0.7, 0.7, 'metal_dark')


def jib(m, rng):
    """slewing part of a tower crane, around its mast top (origin = mast axis at 42 m)"""
    for k in range(10):
        x0 = -6 + k * 2.4
        m.beam((x0, 0, -0.5), (x0 + 2.4, 0, -0.5), 0.2, 'crane')
        m.beam((x0, 0, 0.5), (x0 + 2.4, 0, 0.5), 0.2, 'crane')
        m.beam((x0, 0, 0), (x0 + 2.4, 1.2, 0), 0.12, 'crane')
    m.beam((-6, 1.2, 0), (18, 1.2, 0), 0.2, 'crane')
    m.box(-5.0, -1.0, 0, 2.2, 1.6, 1.6, 'concrete')  # counterweight
    m.beam((0, 0, 0), (0, 4.5, 0), 0.3, 'crane')
    m.beam((0, 4.5, 0), (16, 1.2, 0), 0.05, 'metal_dark')
    m.beam((0, 4.5, 0), (-6, 1.2, 0), 0.05, 'metal_dark')
    m.beam((12, 0, 0), (12, -14, 0), 0.04, 'metal_dark')
    m.box(12, -15.2, 0, 1.0, 1.2, 1.0, 'concrete')


# ---------- houses and hotels for the forecourt ----------

HOUSE_STYLES = [
    ('plaster_cream', 'roof_tile'), ('plaster_white', 'roof_slate'), ('brick', 'roof_slate'), ('plaster_terra', 'roof_tile'),
    ('plaster_blue', 'roof_slate'), ('plaster_sage', 'roof_tile'), ('wood_light', 'roof_slate'), ('concrete', 'roof_flat'),
]


def house(m, rng, k):
    """small 2-storey house, 3.9 x 3.7 footprint, front +z"""
    wall, roof = HOUSE_STYLES[k % len(HOUSE_STYLES)]
    w, d = 3.9, 3.7
    m.box(0, 0, 0, w + 0.2, 0.3, d + 0.2, 'stone')
    if roof == 'roof_flat':
        m.box(0, 0.3, 0, w, 6.2, d, wall)
        A.windows(m, 0, 0, w, d, 0.3, 2, 3.0, rng, spacing=1.9, ww=1.4, wh=1.6, frame='frame_dark', lit=0.3)
        m.box(0, 6.5, 0, w + 0.4, 0.3, d + 0.4, 'roof_flat')
        m.box(0.6, 6.8, -0.6, 1.8, 0.6, 1.4, 'wood_light')
    else:
        m.box(0, 0.3, 0, w, 5.6, d, wall)
        A.windows(m, 0, 0, w, d, 0.3, 2, 2.8, rng, spacing=1.9, ww=0.9, wh=1.3, lit=0.3, shutters='paint_white' if k % 3 == 0 else None)
        m.gable(0, 5.9, 0, w, d, 2.2, roof, wall, along_x=(k % 2 == 0), over=0.25)
        A.chimney(m, 0.9, 6.0, -0.6, 1.8)
    m.box(0, 0.3, d / 2 + 0.02, 0.9, 2.1, 0.1, 'wood')
    if k % 2:
        m.box(0, 2.5, d / 2 + 0.55, 1.6, 0.12, 1.0, 'wood_light')  # small balcony / porch roof
    m.box(-1.4, 0, d / 2 + 0.6, 0.8, 0.6, 0.6, 'hedge')


def hotel(m, rng, k):
    """hotel replacing four houses: 9.4 x 9.0 footprint, ~27 m, front +z"""
    wall = ['plaster_white', 'stone', 'plaster_cream'][k % 3]
    floors = 7
    m.box(0, 0, 0, 9.6, 0.4, 9.2, 'stone')
    m.box(0, 0.4, 0, 9.4, 4.6, 9.0, 'stone')
    m.poly([(-4.2, 0.8, 4.53), (4.2, 0.8, 4.53), (4.2, 4.4, 4.53), (-4.2, 4.4, 4.53)], 'window_lit')
    m.box(0, 4.0, 5.6, 7.6, 0.35, 2.4, 'gold')
    for sx in (-3.4, 3.4):
        m.box(sx, 0.4, 6.6, 0.2, 3.6, 0.2, 'gold')
    m.box(0, 5.0, 0, 9.0, floors * 3.0, 8.6, wall)
    A.windows(m, 0, 0, 9.0, 8.6, 5.0, floors, 3.0, rng, spacing=2.2, ww=1.4, wh=1.9, balcony='plaster_white', rail='glass', lit=0.4, frame='gold')
    top = 5.0 + floors * 3.0
    m.box(0, top, 0, 9.6, 0.5, 9.2, 'gold')
    m.box(0, top + 0.5, -1.0, 6.0, 2.6, 5.0, 'glass')
    m.box(0, top + 0.6, 3.7, 7.2, 1.8, 0.25, 'sign')  # HOTEL sign (texture set in the client)
    m.box(0, top - 2.0, 4.42, 0.8, 1.2, 0.05, 'light_warm')
