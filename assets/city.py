# Stadtgold centre diorama: the little city inside the ring of spaces.
# Run in Blender (assets/props.blend): builds collection "city" and exports
# client/src/scene/stadtgold/models/city.glb plus the dice colliders in cityColliders.ts.
#
# Layout (three.js view from above, x right, z towards the viewer; Blender y = -z):
#  - centre: round park (low: lawns, paths, flower beds, fountain), the dice land here
#  - the two card decks (three (-3.25,-3.25) / (3.25,3.25)) lie on round paved plazas
#  - downtown towers in the remaining corner on one side, the harbour with water, beach,
#    lighthouse island, boats and a Ferris wheel pier in the opposite corner
#  - ring road around the park, four avenues out to the stations in the middle of each side
#  - small houses, gardens and trees fill the rest; the edge strip stays free for the landmarks
import bpy, bmesh, math, random, os
from mathutils import Matrix, Vector

ROOT = os.path.dirname(bpy.data.filepath)  # assets/
OUT_GLB = os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'models', 'city.glb')
OUT_TS = os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'cityColliders.ts')

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

P = {k: lin(v) for k, v in dict(
    pave='#d6cdb9', pave2='#e4dccb', curb='#b5a98f', asphalt='#55585e', line='#f2ede0', grass='#8fbf6a', grass2='#a5cc7c',
    lawn='#7fb35c', path='#e6d3a6', sand='#ecd9ae', deep='#2a78a6', shallow='#5cc6cf', stone='#cfc6b4', rock='#8d8a84',
    white='#f4efe4', red='#c8453a', cream='#efe3c8', terracotta='#c8643c', sage='#9bb08a', ochre='#d9a441', sky='#8ecae6',
    rose='#e3a8b8', droof='#5a3a2e', slate='#4a5563', roofred='#a8452f', wood='#8a5a3a', glass='#3d4a5c', warm='#ffcf7a',
    leaf='#5f8f4a', leaf2='#7aa05a', leaf3='#4c7d45', autumn='#d39a3c', pink='#e07aa8', yellow='#f2c94c', lav='#b7a6d6',
    tglass1='#5d84a8', tglass2='#7fa6c4', tglass3='#4f6f8f', tglass4='#8fb9c9', frame='#e3e6ea', frame2='#c9ccd2',
    brick='#a4503a', gold='#e0b84a', iron='#3b3f45', navy='#274c77', water='#7fcfe0', boat='#f4efe4', hull='#c8453a',
).items()}

class B:
    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')

    def _paint(self, verts, c):
        for f in {f for v in verts for f in v.link_faces}:
            for l in f.loops:
                l[self.col] = c

    def box(self, x, y, z, w, d, h, c, rz=0):
        r = bmesh.ops.create_cube(self.bm, size=1, matrix=Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((w, d, h, 1)))
        self._paint(r['verts'], c)

    def gable(self, x, y, z, w, d, h, c, rz=0, over=0.02):
        w2, d2 = w / 2 + over, d / 2 + over
        pts = [(-w2, -d2, 0), (w2, -d2, 0), (w2, d2, 0), (-w2, d2, 0), (-w2, 0, h), (w2, 0, h)]
        faces = [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]
        m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z')
        vs = [self.bm.verts.new(m @ Vector(p)) for p in pts]
        for f in faces:
            self.bm.faces.new([vs[i] for i in f])
        self._paint(vs, c)

    def pyramid(self, x, y, z, w, d, h, c):
        vs = [self.bm.verts.new((x + a, y + b, z)) for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]
        top = self.bm.verts.new((x, y, z + h))
        for i in range(4):
            self.bm.faces.new([vs[i], vs[(i + 1) % 4], top])
        self.bm.faces.new(list(reversed(vs)))
        self._paint(vs + [top], c)

    def cyl(self, x, y, z, r, h, c, seg=16, r2=None, axis='z'):
        rot = Matrix.Identity(4) if axis == 'z' else Matrix.Rotation(math.pi / 2, 4, 'Y' if axis == 'x' else 'X')
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h,
                                    matrix=Matrix.Translation((x, y, z + (h / 2 if axis == 'z' else 0))) @ rot)
        self._paint(res['verts'], c)

    def sphere(self, x, y, z, r, c, sz=1.0, seg=10):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(5, seg // 2), radius=r,
                                        matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sz, 1)))
        self._paint(res['verts'], c)

    def poly(self, pts, z, c, centre=None, cc=None):
        """flat polygon at height z; with a centre point: a fan, the centre coloured cc"""
        if centre is None:
            vs = [self.bm.verts.new((p[0], p[1], z)) for p in pts]
            f = self.bm.faces.new(vs)
            bmesh.ops.triangulate(self.bm, faces=[f])
            self._paint(vs, c)
            return
        cv = self.bm.verts.new((centre[0], centre[1], z))
        vs = [self.bm.verts.new((p[0], p[1], z)) for p in pts]
        n = len(vs)
        for i in range(n):
            f = self.bm.faces.new([cv, vs[i], vs[(i + 1) % n]])
            for l in f.loops:
                l[self.col] = cc if l.vert is cv else c

    def ring(self, x, y, r0, r1, z, c, seg=64):
        a = [self.bm.verts.new((x + math.cos(t) * r0, y + math.sin(t) * r0, z)) for t in (i / seg * math.tau for i in range(seg))]
        b = [self.bm.verts.new((x + math.cos(t) * r1, y + math.sin(t) * r1, z)) for t in (i / seg * math.tau for i in range(seg))]
        for i in range(seg):
            j = (i + 1) % seg
            self.bm.faces.new([a[i], a[j], b[j], b[i]])
        self._paint(a + b, c)

    def disc(self, x, y, r, z, c, seg=40):
        self.poly([(x + math.cos(t) * r, y + math.sin(t) * r) for t in (i / seg * math.tau for i in range(seg))], z, c)

    def done(self, name, col):
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        me.color_attributes.active_color_name = 'Col'
        o = bpy.data.objects.new(name, me)
        col.objects.link(o)
        return o

rng = random.Random(11)
COLL = []  # dice colliders (Blender coords): (x, y, hw, hd, h, rz)

def collide(x, y, w, d, h, rz=0):
    COLL.append((x, y, w / 2, d / 2, h, rz))

E = 5.85      # half of the centre panel
INNER = 4.38  # city content stays inside; the band beyond (4.5-5.85) holds the street landmarks
PARK_R = 1.8
ROAD_R0, ROAD_R1 = 1.86, 2.16
AVE = 0.17    # half width of the avenues
DECKS = [(-2.75, 2.75), (2.75, -2.75)]  # Blender coords of the card decks
PLAZA_R = 1.5
WATER_C = (-3.25, -3.25)
S = 1.5  # scale of houses, trees and harbour props against the figures (0.76 tall)

def water_r(t, extra=0.0):
    return 1.55 + 0.18 * math.sin(3 * t) + 0.1 * math.cos(5 * t + 1) + extra

def in_water(x, y, margin=0.0):
    dx, dy = x - WATER_C[0], y - WATER_C[1]
    return math.hypot(dx, dy) < water_r(math.atan2(dy, dx), margin)

def free_spot(x, y, clear):
    """land for a building: not park / ring road / avenues / plazas / water / edge strip"""
    if max(abs(x), abs(y)) > INNER - clear:
        return False
    if math.hypot(x, y) < ROAD_R1 + 0.2 + clear:
        return False
    if abs(x) < AVE + 0.12 + clear or abs(y) < AVE + 0.12 + clear:
        return False
    for dx, dy in DECKS:
        if math.hypot(x - dx, y - dy) < PLAZA_R + 0.15 + clear:
            return False
    if in_water(x, y, 0.3 + clear):
        return False
    return True

# ------------------------------------------------------------------ ground
g = B()
g.box(0, 0, 0, 2 * E, 2 * E, 0.006, P['pave'])
# curb around the panel
for sx, sy, w, d in ((0, E - 0.04, 2 * E, 0.08), (0, -E + 0.04, 2 * E, 0.08), (E - 0.04, 0, 0.08, 2 * E), (-E + 0.04, 0, 0.08, 2 * E)):
    g.box(sx, sy, 0, w, d, 0.016, P['curb'])
# lawns in the residential quadrants (big soft patches)
for qx, qy in ((-1, 1), (1, -1)):
    g.poly([(qx * 0.4, qy * 0.4), (qx * INNER, qy * 0.4), (qx * INNER, qy * INNER), (qx * 0.4, qy * INNER)], 0.0068, P['grass2'])
# harbour: beach, then water (deep in the middle, turquoise at the shore)
def blob(extra, clampv):
    pts = []
    for i in range(72):
        t = i / 72 * math.tau
        r = water_r(t, extra)
        x, y = WATER_C[0] + math.cos(t) * r, WATER_C[1] + math.sin(t) * r
        x, y = min(x, -0.3 - clampv), min(y, -0.3 - clampv)
        x, y = max(x, -INNER + 0.1 - clampv), max(y, -INNER + 0.1 - clampv)
        rr = math.hypot(x, y)
        if rr < 2.35 + clampv:
            x, y = x / rr * (2.35 + clampv), y / rr * (2.35 + clampv)
        pts.append((x, y))
    return pts
g.poly(blob(0.2, 0.0), 0.0072, P['sand'], centre=WATER_C, cc=P['sand'])
g.poly(blob(0.0, 0.15), 0.0078, P['shallow'], centre=WATER_C, cc=P['deep'])
# park
g.disc(0, 0, PARK_R, 0.0072, P['grass'], seg=72)
g.ring(0, 0, 0.9, 1.04, 0.0078, P['path'], seg=56)
for rz in (0, math.pi / 2):
    g.box(0, 0, 0.0074, 2 * PARK_R - 0.05, 0.2, 0.0004, P['path'], rz=rz)
for (fx, fy), c in zip(((0.58, 0.58), (-0.58, 0.58), (-0.58, -0.58), (0.58, -0.58)), (P['pink'], P['yellow'], P['lav'], P['red'])):
    g.disc(fx, fy, 0.26, 0.0079, P['lawn'], seg=20)
    for k in range(7):
        a = k / 7 * math.tau
        g.sphere(fx + math.cos(a) * 0.15, fy + math.sin(a) * 0.15, 0.02, 0.035, c, sz=0.7, seg=6)
    g.sphere(fx, fy, 0.025, 0.045, c, sz=0.7, seg=6)
# fountain
g.cyl(0, 0, 0.007, 0.34, 0.045, P['stone'], seg=28)
g.disc(0, 0, 0.29, 0.053, P['water'], seg=28)
g.cyl(0, 0, 0.05, 0.05, 0.08, P['stone'], seg=12)
g.cyl(0, 0, 0.13, 0.12, 0.02, P['stone'], seg=16)
g.cyl(0, 0, 0.15, 0.02, 0.1, P['water'], seg=8)
collide(0, 0, 0.68, 0.68, 0.06)
# ring road + avenues with dashed centre lines
g.ring(0, 0, ROAD_R0, ROAD_R1, 0.0082, P['asphalt'], seg=72)
for i in range(36):
    a = i / 36 * math.tau
    r = (ROAD_R0 + ROAD_R1) / 2
    g.box(math.cos(a) * r, math.sin(a) * r, 0.0083, 0.1, 0.018, 0.0004, P['line'], rz=a + math.pi / 2)
for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    L0, L1 = ROAD_R1 - 0.02, INNER - 0.05
    mid = (L0 + L1) / 2
    g.box(ca * mid, sa * mid, 0.0081, L1 - L0, 2 * AVE, 0.0004, P['asphalt'], rz=a)
    s = L0 + 0.2
    while s < L1 - 0.1:
        g.box(ca * s, sa * s, 0.0083, 0.12, 0.018, 0.0004, P['line'], rz=a)
        s += 0.3
# deck plazas: paved rounds with a border and lamps
for dx, dy in DECKS:
    g.disc(dx, dy, PLAZA_R + 0.08, 0.0075, P['curb'], seg=48)
    g.disc(dx, dy, PLAZA_R, 0.0079, P['pave2'], seg=48)
GROUND = g

# ------------------------------------------------------------------ props: trees, lamps
b = B()

def tree(x, y, s=1.0, kind=None):
    kind = kind or rng.choice(('round', 'round', 'cone', 'double'))
    leaf = rng.choice((P['leaf'], P['leaf2'], P['leaf3'], P['leaf'], P['autumn']))
    b.cyl(x, y, 0, 0.022 * s, 0.14 * s, P['wood'], seg=6)
    if kind == 'round':
        b.sphere(x, y, 0.21 * s, 0.11 * s, leaf, seg=9)
        top = 0.32 * s
    elif kind == 'cone':
        b.cyl(x, y, 0.09 * s, 0.1 * s, 0.3 * s, leaf, seg=8, r2=0.0)
        top = 0.39 * s
    else:
        b.sphere(x, y, 0.19 * s, 0.1 * s, leaf, seg=9)
        b.sphere(x + 0.04 * s, y - 0.03 * s, 0.29 * s, 0.075 * s, leaf, seg=8)
        top = 0.36 * s
    collide(x, y, 0.2 * s, 0.2 * s, top)

def lamp(x, y):
    b.cyl(x, y, 0, 0.012, 0.3, P['iron'], seg=6)
    b.box(x, y, 0.3, 0.05, 0.05, 0.05, P['warm'])
    b.pyramid(x, y, 0.35, 0.06, 0.06, 0.03, P['iron'])

# park trees on a ring between the paths and the road (gaps where the paths leave)
for i in range(20):
    a = (i + 0.5) / 20 * math.tau
    if min(abs(((a + math.pi / 4) % (math.pi / 2)) - math.pi / 4), 9) < 0.14:
        continue
    r = 1.55 + rng.uniform(-0.05, 0.08)
    tree(math.cos(a) * r, math.sin(a) * r, rng.uniform(0.95, 1.2) * S)
for k in range(4):
    a = k * math.pi / 2 + math.pi / 4
    b.box(math.cos(a) * 1.2, math.sin(a) * 1.2, 0, 0.22, 0.06, 0.04, P['wood'], rz=a + math.pi / 2)
for dx, dy in DECKS:
    for k in range(8):
        a = k / 8 * math.tau + 0.2
        lamp(dx + math.cos(a) * (PLAZA_R - 0.08), dy + math.sin(a) * (PLAZA_R - 0.08))
# trees along the avenues
for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    s = 2.6
    while s < INNER - 0.3:
        for side in (-1, 1):
            x, y = ca * s - sa * side * (AVE + 0.13), sa * s + ca * side * (AVE + 0.13)
            if not in_water(x, y, 0.1):
                tree(x, y, 0.75 * S, 'round')
        s += 0.6

# ------------------------------------------------------------------ houses (residential + harbour)
WALLS = [P[k] for k in ('cream', 'terracotta', 'sage', 'ochre', 'sky', 'rose', 'white')]
ROOFS = [P[k] for k in ('droof', 'slate', 'roofred', 'roofred', 'slate')]

def house(x, y, rz):
    w, d, h = rng.uniform(0.26, 0.36) * S, rng.uniform(0.24, 0.32) * S, rng.uniform(0.15, 0.26) * S * 1.3
    wall, roof = rng.choice(WALLS), rng.choice(ROOFS)
    b.box(x, y, 0, w, d, h, wall, rz=rz)
    b.gable(x, y, h, w, d, h * 0.65, roof, rz=rz)
    m = Matrix.Rotation(rz, 4, 'Z')
    def at(lx, ly):
        v = m @ Vector((lx, ly, 0))
        return x + v.x, y + v.y
    dx_, dy_ = at(0.05 * S, -d / 2 - 0.004)
    b.box(dx_, dy_, 0, 0.06, 0.008, 0.12, P['wood'], rz=rz)
    for fl in range(max(1, int(h / 0.17))):
        for lx in (-w * 0.28, w * 0.28):
            wx, wy = at(lx, -d / 2 - 0.004)
            b.box(wx, wy, 0.06 + fl * 0.17 + (0.04 if fl == 0 else 0), 0.06, 0.008, 0.07, P['warm'] if rng.random() < 0.35 else P['glass'], rz=rz)
        for ly in (-d * 0.2, d * 0.2):
            for sx in (-1, 1):
                wx, wy = at(sx * (w / 2 + 0.004), ly)
                b.box(wx, wy, 0.1 + fl * 0.17, 0.008, 0.06, 0.07, P['glass'], rz=rz)
    if rng.random() < 0.5:
        cx, cy = at(w * 0.25, d * 0.15)
        b.box(cx, cy, h + 0.02, 0.06, 0.06, h * 0.55, P['brick'], rz=rz)
    collide(x, y, w, d, h * 1.65, rz)
    # small garden
    gx, gy = at(0, -d / 2 - 0.1)
    GROUND.box(gx, gy, 0.0069, w + 0.12, 0.2, 0.0004, P['lawn'], rz=rz)

def facing(x, y):
    """houses turn their door to the nearest road"""
    if abs(x) < abs(y):
        return math.pi / 2 if x > 0 else -math.pi / 2
    return 0.0 if y > 0 else math.pi

placed = []
def far_from(x, y, d):
    return all(math.hypot(x - px, y - py) >= d for px, py in placed)

# residential quadrants
for qx, qy in ((-1, 1), (1, -1)):
    for i in range(40):
        for j in range(40):
            x = qx * (0.6 + i * 0.66 + rng.uniform(-0.06, 0.06))
            y = qy * (0.6 + j * 0.66 + rng.uniform(-0.06, 0.06))
            if not free_spot(x, y, 0.26) or not far_from(x, y, 0.62):
                continue
            if rng.random() < 0.28:
                placed.append((x, y))
                tree(x, y, rng.uniform(0.9, 1.2) * S)
            else:
                placed.append((x, y))
                house(x, y, facing(x, y) + rng.uniform(-0.08, 0.08))
# harbour quarter: old houses on the land around the water
for i in range(40):
    for j in range(40):
        x = -(0.6 + i * 0.62)
        y = -(0.6 + j * 0.62)
        if not free_spot(x, y, 0.24) or not far_from(x, y, 0.6):
            continue
        placed.append((x, y))
        if rng.random() < 0.2:
            tree(x, y, S)
        else:
            house(x, y, facing(x, y))

# ------------------------------------------------------------------ harbour
# lighthouse on a rock island
lx, ly = -3.65, -3.7
for k in range(6):
    a = k / 6 * math.tau
    b.sphere(lx + math.cos(a) * 0.2, ly + math.sin(a) * 0.2, 0.0, 0.17, P['rock'], sz=0.55, seg=8)
b.sphere(lx, ly, 0.02, 0.24, P['rock'], sz=0.5, seg=8)
for k in range(5):
    b.cyl(lx, ly, 0.08 + k * 0.2, 0.15 - k * 0.012, 0.2, P['white'] if k % 2 == 0 else P['red'], seg=16)
b.cyl(lx, ly, 1.08, 0.15, 0.03, P['iron'], seg=16)
b.cyl(lx, ly, 1.11, 0.09, 0.13, P['warm'], seg=12)
b.cyl(lx, ly, 1.24, 0.12, 0.14, P['red'], seg=14, r2=0.0)
collide(lx, ly, 0.6, 0.6, 1.4)

def boat(x, y, rz, s=1.0, big=False):
    m = Matrix.Rotation(rz, 4, 'Z')
    def at(lx, ly):
        v = m @ Vector((lx, ly, 0))
        return x + v.x, y + v.y
    b.box(x, y, 0.0, 0.34 * s, 0.13 * s, 0.05 * s, P['hull'], rz=rz)
    b.box(x, y, 0.05 * s, 0.34 * s, 0.13 * s, 0.015 * s, P['boat'], rz=rz)
    if big:
        cx, cy = at(-0.03 * s, 0)
        b.box(cx, cy, 0.065 * s, 0.18 * s, 0.1 * s, 0.07 * s, P['white'], rz=rz)
        fx, fy = at(0.02 * s, 0)
        b.cyl(fx, fy, 0.135 * s, 0.018 * s, 0.07 * s, P['red'], seg=8)
    else:
        mx, my = at(0.02 * s, 0)
        b.cyl(mx, my, 0.06 * s, 0.006 * s, 0.26 * s, P['wood'], seg=5)
        sx, sy = at(-0.04 * s, 0)
        b.box(sx, sy, 0.09 * s, 0.1 * s, 0.006 * s, 0.17 * s, P['white'], rz=rz)
    collide(x, y, 0.34 * s, 0.14 * s, 0.2 * s, rz)

boat(-2.55, -2.25, 0.5, S)
boat(-4.0, -2.55, 2.2, S)
boat(-2.55, -4.05, -0.3, S)
boat(-3.1, -3.0, 0.785, 1.4 * S, big=True)

# pier with the Ferris wheel (the wheel itself is a separate object so it can turn)
py = -3.95
b.box(-1.95, py, 0.035, 1.5, 0.55, 0.02, P['wood'])
for px in (-1.3, -1.7, -2.1, -2.5):
    for side in (-0.2, 0.2):
        b.cyl(px, py + side, 0, 0.02, 0.04, P['wood'], seg=6)
WX, WY, WR, WH = -2.05, py, 0.72, 0.9
for side in (-0.12, 0.12):
    for lean in (-0.28, 0.28):
        # A-frame legs from the deck up to the hub
        x0, z0 = WX + lean, 0.055
        x1, z1 = WX, WH
        L = math.hypot(x1 - x0, z1 - z0)
        mid = Vector(((x0 + x1) / 2, WY + side, (z0 + z1) / 2))
        r = bmesh.ops.create_cube(b.bm, size=1, matrix=Matrix.Translation(mid) @ Matrix.Rotation(math.atan2(x1 - x0, z1 - z0), 4, 'Y') @ Matrix.Diagonal((0.03, 0.03, L, 1)))
        b._paint(r['verts'], P['white'])
b.box(WX, WY + 0.05, 0.055, 0.3, 0.12, 0.08, P['red'])
collide(WX, WY, 1.2, 0.35, WH + WR + 0.05)
for x in (-1.3, -2.65):
    lamp(x, py - 0.22)
    lamp(x, py + 0.22)

wheel = B()
seg = 32
for rr, c in ((WR, P['white']), (WR - 0.03, P['red'])):
    for i in range(seg):
        a0, a1 = i / seg * math.tau, (i + 1) / seg * math.tau
        x0, z0 = math.cos(a0) * rr, math.sin(a0) * rr
        x1, z1 = math.cos(a1) * rr, math.sin(a1) * rr
        L = math.hypot(x1 - x0, z1 - z0)
        mid = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2))
        for side in (-0.09, 0.09):
            r = bmesh.ops.create_cube(wheel.bm, size=1, matrix=Matrix.Translation(mid + Vector((0, side, 0))) @ Matrix.Rotation(-(a0 + a1) / 2, 4, 'Y') @ Matrix.Diagonal((0.016, 0.016, L * 1.05, 1)))
            wheel._paint(r['verts'], c)
for i in range(12):
    a = i / 12 * math.tau
    for side in (-0.09, 0.09):
        r = bmesh.ops.create_cube(wheel.bm, size=1, matrix=Matrix.Translation(Vector((math.cos(a) * WR / 2, side, math.sin(a) * WR / 2))) @ Matrix.Rotation(-a + math.pi / 2, 4, 'Y') @ Matrix.Diagonal((0.008, 0.008, WR, 1)))
        wheel._paint(r['verts'], P['white'])
    gc = (P['red'], P['yellow'], P['sky'], P['pink'])[i % 4]
    wheel.box(math.cos(a) * WR, 0, math.sin(a) * WR - 0.07, 0.07, 0.12, 0.06, gc)
wheel.cyl(0, 0, 0, 0.04, 0.3, P['iron'], seg=10, axis='y')

# ------------------------------------------------------------------ downtown towers
GLASS = [(P['tglass1'], P['frame']), (P['tglass2'], P['frame2']), (P['tglass3'], P['frame']), (P['tglass4'], P['frame2'])]

def banded(x, y, z0, w, d, h, glass, frame, rz=0, floor=0.11):
    n = max(2, int(h / floor))
    fh = h / n
    for k in range(n):
        b.box(x, y, z0 + k * fh, w, d, fh * 0.72, glass, rz=rz)
        b.box(x, y, z0 + k * fh + fh * 0.72, w + 0.012, d + 0.012, fh * 0.28, frame, rz=rz)

def tower(x, y, h):
    kind = rng.choice(('band', 'band', 'setback', 'round', 'brick'))
    w = rng.uniform(0.46, 0.6)
    d = rng.uniform(0.46, 0.6)
    glass, frame = rng.choice(GLASS)
    if kind == 'band':
        banded(x, y, 0, w, d, h, glass, frame)
        b.box(x, y, h, w * 0.5, d * 0.5, 0.06, P['frame2'])
    elif kind == 'setback':
        h1 = h * 0.55
        banded(x, y, 0, w, d, h1, glass, frame)
        banded(x, y, h1, w * 0.72, d * 0.72, h * 0.3, glass, frame)
        banded(x, y, h1 + h * 0.3, w * 0.45, d * 0.45, h * 0.15, glass, frame)
        b.cyl(x, y, h, 0.01, 0.18, P['iron'], seg=5)
    elif kind == 'round':
        n = max(2, int(h / 0.11))
        fh = h / n
        for k in range(n):
            b.cyl(x, y, k * fh, w / 2, fh * 0.72, glass, seg=12)
            b.cyl(x, y, k * fh + fh * 0.72, w / 2 + 0.008, fh * 0.28, frame, seg=12)
        b.cyl(x, y, h, w / 2 * 0.8, 0.05, P['frame2'], seg=20, r2=w / 2 * 0.5)
    else:
        h = min(h, 1.5)
        b.box(x, y, 0, w, d, h, P['brick'])
        n = int(h / 0.1)
        for k in range(n):
            for s in (-1, 1):
                b.box(x, y + s * (d / 2 + 0.003), 0.05 + k * 0.1, w * 0.8, 0.006, 0.045, P['glass'])
                b.box(x + s * (w / 2 + 0.003), y, 0.05 + k * 0.1, 0.006, d * 0.8, 0.045, P['glass'])
        b.cyl(x + w * 0.2, y + d * 0.2, h, 0.06, 0.1, P['wood'], seg=10)
        b.cyl(x + w * 0.2, y + d * 0.2, h + 0.1, 0.07, 0.05, P['droof'], seg=10, r2=0.0)
    collide(x, y, w + 0.02, d + 0.02, h + 0.05)

# the Goldspire: the city's own signature tower
GX, GY = 3.35, 3.35
TIERS = ((0.36, 0.8), (0.3, 0.95), (0.24, 0.85), (0.18, 0.7))
for k, (r, hh) in enumerate(TIERS):
    z0 = sum(x[1] for x in TIERS[:k])
    n = int(hh / 0.1)
    for j in range(n):
        b.cyl(GX, GY, z0 + j * hh / n, r, hh / n * 0.7, P['tglass2'], seg=8)
        b.cyl(GX, GY, z0 + j * hh / n + hh / n * 0.7, r + 0.01, hh / n * 0.3, P['gold'], seg=8)
top = sum(x[1] for x in TIERS)
b.cyl(GX, GY, top, 0.18, 0.35, P['gold'], seg=8, r2=0.03)
b.cyl(GX, GY, top + 0.35, 0.015, 0.5, P['iron'], seg=6)
b.sphere(GX, GY, top + 0.87, 0.04, P['red'], seg=6)
collide(GX, GY, 0.74, 0.74, top + 0.5)

# plots on a jittered grid; tallest near the Goldspire
for i in range(10):
    for j in range(10):
        x = 0.66 + i * 0.72 + rng.uniform(-0.04, 0.04)
        y = 0.66 + j * 0.72 + rng.uniform(-0.04, 0.04)
        if not free_spot(x, y, 0.28) or math.hypot(x - GX, y - GY) < 0.78:
            continue
        near = math.exp(-((x - GX) ** 2 + (y - GY) ** 2) / 2.4)
        h = 0.9 + 2.0 * near + rng.uniform(0, 0.5)
        tower(x, y, h)
# downtown pavement
GROUND.poly([(0.4, 0.4), (INNER, 0.4), (INNER, INNER), (0.4, INNER)], 0.0066, P['frame2'])

# ------------------------------------------------------------------ build + export
col = bpy.data.collections.get('city') or bpy.data.collections.new('city')
if col.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(col)
for o in list(col.objects):
    bpy.data.objects.remove(o, do_unlink=True)
made = [GROUND.done('city_ground', col), b.done('city_blocks', col), wheel.done('city_wheel', col)]
made[2].location = (WX, WY, WH)  # hub: the game turns it around its local y (three: z)

bpy.ops.object.select_all(action='DESELECT')
for o in made:
    o.select_set(True)
bpy.context.view_layer.objects.active = made[0]
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT_GLB), use_selection=True, export_materials='NONE', export_yup=True,
                          export_apply=True, export_vertex_color='ACTIVE', export_normals=False)

# colliders in three.js coords: [x, z, halfW, halfD, height, yaw]; three z = -Blender y
lines = ['// Generated by assets/city.py: static dice colliders for the centre city (boxes standing on the',
         '// board). [x, z, halfWidth, halfDepth, height, yaw] in board units, three.js coordinates.',
         'export const CITY_COLLIDERS: readonly (readonly [number, number, number, number, number, number])[] = [']
for x, y, hw, hd, h, rz in COLL:
    lines.append(f'  [{x:.3f}, {-y:.3f}, {hw:.3f}, {hd:.3f}, {h:.3f}, {rz:.3f}],')
lines.append('];')
with open(os.path.abspath(OUT_TS), 'w', encoding='utf8', newline='\n') as f:
    f.write('\n'.join(lines) + '\n')
bpy.ops.wm.save_mainfile()
RESULT = {'colliders': len(COLL), 'size': os.path.getsize(os.path.abspath(OUT_GLB)),
          'faces': [len(o.data.polygons) for o in made]}
