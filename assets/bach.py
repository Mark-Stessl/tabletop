# Hoppelstumpf map "Bachlauf": a round meadow on the kids' table, a stream spiralling in from a little
# mill to the goal in the middle, where the carrot sits deep in the ground. Stepping stones are the
# spaces, lily pads the trap spaces. Builds client/src/scene/hoppel/models/bach.glb and bach.json.
#   blender -b --factory-startup --python assets/bach.py
# Metres in the game's frame (y up, the local player at +z); written to Blender as (x, -z, y).
import bpy, bmesh, json, math, os, random
from mathutils import Matrix, Vector

random.seed(7)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'src', 'scene', 'hoppel')
TABLE = 0.52
G = TABLE + 0.016          # meadow
STONE = G + 0.016          # top of a stepping stone
PAD = G + 0.0095           # top of a lily pad
GOAL = G + 0.014           # top of the goal in the middle
TRAPS = (3, 6, 9, 11, 14, 17, 20, 22)
bpy.ops.wm.read_factory_settings(use_empty=True)


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)


def B(p):
    """game (x, y, z) -> Blender"""
    return Vector((p[0], -p[2], p[1]))


def P(x, y, z):
    return Vector((x, y, z))


def polar(deg, r, y=G):
    a = math.radians(deg)
    return P(math.cos(a) * r, y, math.sin(a) * r)


class Mesh:
    """one exported mesh, painted by vertex colour"""
    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')

    def paint(self, faces, c, smooth=False):
        rgba = lin(c)
        for f in faces:
            f.smooth = smooth
            for l in f.loops:
                l[self.col] = rgba

    def _new(self, make, c, smooth):
        before = set(self.bm.faces)
        make()
        self.paint([f for f in self.bm.faces if f not in before], c, smooth)

    def lathe(self, at, profile, c, seg=32, smooth=True, squash=(1, 1), turn=0.0, lean=(0, 0)):
        """rings (radius, height) around the upright axis at `at`; closed at both ends"""
        rings = []
        for r, h in profile:
            rings.append([self.bm.verts.new(B(at + P(math.cos(a) * r * squash[0] + lean[0] * h, h, math.sin(a) * r * squash[1] + lean[1] * h)))
                          for a in (turn + i * math.tau / seg for i in range(seg))])

        def make():
            for lo, hi in zip(rings, rings[1:]):
                for i in range(seg):
                    j = (i + 1) % seg
                    # wound so the sides face outward: the game culls back faces
                    self.bm.faces.new((lo[i], hi[i], hi[j], lo[j]))
            self.bm.faces.new(rings[0])
            self.bm.faces.new(rings[-1][::-1])
        self._new(make, c, smooth)

    def disc(self, at, r, h, c, seg=32, smooth=False, bevel=0.003, **kw):
        b = min(bevel, h / 2, r / 3)
        self.lathe(at, [(r - b, -h / 2), (r, -h / 2 + b), (r, h / 2 - b), (r - b, h / 2)], c, seg, smooth, **kw)

    def ball(self, at, r, c, s=(1, 1, 1), sub=2, smooth=True):
        m = Matrix.Translation(B(at)) @ Matrix.Diagonal((s[0], s[2], s[1], 1))
        self._new(lambda: bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=r, matrix=m), c, smooth)

    def box(self, at, size, c, yaw=0.0, roll=0.0):
        """size (along, up, across); yaw about up, roll tips it in its own along/up plane"""
        m = Matrix.Translation(B(at)) @ Matrix.Rotation(-yaw, 4, 'Z') @ Matrix.Rotation(-roll, 4, 'Y') @ Matrix.Diagonal((size[0], size[2], size[1], 1))
        self._new(lambda: bmesh.ops.create_cube(self.bm, size=1, matrix=m), c, False)

    def tube(self, pts, radii, c, seg=8, smooth=True):
        rings = []
        for i, (p, r) in enumerate(zip(pts, radii)):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            side = d.orthogonal().normalized() if i == 0 else (side - d * side.dot(d)).normalized()
            up = d.cross(side)
            rings.append([self.bm.verts.new(B(p + (side * math.cos(a) + up * math.sin(a)) * r)) for a in (k * math.tau / seg for k in range(seg))])

        def make():
            for lo, hi in zip(rings, rings[1:]):
                for i in range(seg):
                    j = (i + 1) % seg
                    self.bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
            self.bm.faces.new(rings[-1])
        self._new(make, c, smooth)

    def strip(self, pts, half, y, c):
        """a flat band along `pts` with round ends"""
        rows = []
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            n = P(-d.z, 0, d.x) * half
            rows.append((self.bm.verts.new(B(P(p.x, y, p.z) + n)), self.bm.verts.new(B(P(p.x, y, p.z) - n))))

        def make():
            for a, b in zip(rows, rows[1:]):
                self.bm.faces.new((a[0], b[0], b[1], a[1]))  # facing up
        self._new(make, c, False)
        for p in (pts[0], pts[-1]):  # a hair lower than the band, so they never fight over the same height
            def cap(p=p):
                ring = [self.bm.verts.new(B(P(p.x + math.cos(a) * half, y - 0.0003, p.z - math.sin(a) * half))) for a in (i * math.tau / 24 for i in range(24))]
                self.bm.faces.new(ring)
            self._new(cap, c, False)


land, carrot, pad, whirl, flap = Mesh(), Mesh(), Mesh(), Mesh(), Mesh()


# ---------- the way ----------
def spiral(t):
    """t 0..1 from the first stone to the end under the goal"""
    return polar(128 - 520 * t, 0.385 - 0.245 * t)


# from the mill the stream bends smoothly into the spiral (a Bezier with its end tangent)
T0 = (spiral(0.001) - spiral(0)).normalized()
S0 = polar(150, 0.468)
S3 = spiral(0)
S2 = S3 - T0 * 0.085
S1 = S0 + (polar(136, 0.45) - S0) * 0.55


def bez(u):
    v = 1 - u
    return S0 * v**3 + S1 * 3 * v * v * u + S2 * 3 * v * u * u + S3 * u**3


path = [bez(i / 30) for i in range(30)] + [spiral(i / 320) for i in range(321)]

# meadow, sandy banks, water
land.lathe(P(0, TABLE, 0), [(0.536, 0.0), (0.545, 0.005), (0.545, 0.011), (0.537, 0.016)], '#7fb24e', 120)
land.strip(path, 0.055, G + 0.0008, '#d9c38e')
land.strip(path, 0.043, G + 0.0018, '#3f9fd0')
for i in range(8, len(path) - 40, 9):  # little light ripples
    d = (path[i + 1] - path[i - 1]).normalized()
    n = P(-d.z, 0, d.x)
    land.box(path[i] + n * random.uniform(-0.028, 0.028) + P(0, 0.0021, 0), (0.014, 0.0003, 0.0016), '#bfe6f4', math.atan2(d.z, d.x))

# 24 spaces evenly along the spiral
fine = [spiral(i / 2400) for i in range(2401)]
acc = [0.0]
for a, b in zip(fine, fine[1:]):
    acc.append(acc[-1] + (b - a).length)
at_len = lambda s: next(i for i, d in enumerate(acc) if d >= s)
stops = [at_len(0.015 + (acc[-1] - 0.085) * k / 23) for k in range(24)]
spaces = []
for k, i in enumerate(stops):
    p = fine[i]
    trap = k + 1 in TRAPS
    spaces.append(P(p.x, PAD if trap else STONE, p.z))
    if not trap:
        land.disc(P(p.x, G + 0.008, p.z), 0.034, 0.016, random.choice(['#c9c3b6', '#bdb6a8', '#d5cfc0']), 11, False, 0.0045,
                  squash=(random.uniform(0.94, 1.08), random.uniform(0.94, 1.08)), turn=random.uniform(0, 6))

# the lily pad: a green ring that stays (its own mesh) and six flaps over the middle that fold down
# into the water when the hole opens (one mesh, hinge at its origin, reaching towards -x)
h = PAD - (G + 0.002)
INNER = 0.026


def ring(r0, r1, y0, y1, c):
    def make():
        n = 36
        V = lambda r, y, i: pad.bm.verts.new(B(P(math.cos(i * math.tau / n) * r, y, math.sin(i * math.tau / n) * r)))
        for i in range(n):
            j = i + 1
            pad.bm.faces.new((V(r0, y1, i), V(r0, y1, j), V(r1, y1, j), V(r1, y1, i)))  # top
            pad.bm.faces.new((V(r1, y1, i), V(r1, y1, j), V(r1, y0, j), V(r1, y0, i)))  # outer side
            pad.bm.faces.new((V(r0, y1, i), V(r0, y0, i), V(r0, y0, j), V(r0, y1, j)))  # inner side
    pad._new(make, c, False)


ring(INNER, 0.035, 0.0, h, '#3f8a39')
for j in range(6):
    a = j * math.tau / 6
    pad.ball(P(0.0305 + math.cos(a) * 0.0055, h + 0.003, math.sin(a) * 0.0055), 0.0042, '#f4a8c4', (1, 0.65, 1))
pad.ball(P(0.0305, h + 0.005, 0), 0.0038, '#ffd34a')


def wedge(a0, a1, y, c):
    def make():
        pts = [P(-INNER, y, 0)] + [P(math.cos(a0 + (a1 - a0) * i / 6) * INNER - INNER, y, math.sin(a0 + (a1 - a0) * i / 6) * INNER) for i in range(7)]
        flap.bm.faces.new([flap.bm.verts.new(B(q)) for q in pts][::-1])  # facing up
    flap._new(make, c, False)


third = math.pi / 6
wedge(-third, third, 0.0, '#56a548')
wedge(-third, -third + 0.07, 0.0003, '#2f6b2a')  # the seam between two flaps reads as a leaf vein
whirl.disc(P(0, 0.0004, 0), 0.036, 0.0008, '#0f3a5c', 32, False, 0.0003)
whirl.disc(P(0, 0.0012, 0), 0.012, 0.0008, '#061c30', 24, False, 0.0003)
for arm in range(3):
    pts = [P(math.cos(a) * r, 0.0018, math.sin(a) * r) for a, r in ((arm * math.tau / 3 + t * 3.4, 0.008 + t * 0.025) for t in (i / 12 for i in range(13)))]
    whirl.tube(pts, [0.0003 + 0.0016 * math.sin(math.pi * i / 12) for i in range(13)], '#9fd8f2', 6)

# ---------- the goal: a checkered ring, and the carrot planted deep in the middle ----------
land.lathe(P(0, G, 0), [(0.124, 0.0), (0.124, 0.009), (0.118, 0.014)], '#8cbe55', 72)
for k in range(24):
    a0, a1 = k * math.tau / 24, (k + 1) * math.tau / 24

    def cell(a0=a0, a1=a1):
        q = [(0.088, a0), (0.11, a0), (0.11, a1), (0.088, a1)]
        land.bm.faces.new([land.bm.verts.new(B(P(math.cos(a) * r, GOAL + 0.0005, math.sin(a) * r))) for r, a in q][::-1])
    land._new(cell, '#2e2a26' if k % 2 else '#fff6e4', False)
land.lathe(P(0, GOAL, 0), [(0.056, -0.002), (0.05, 0.006), (0.041, 0.007), (0.036, 0.001)], '#7a5232', 40)
for _ in range(14):
    a = random.uniform(0, math.tau)
    land.ball(P(math.cos(a) * 0.047, GOAL + 0.006, math.sin(a) * 0.047), random.uniform(0.0035, 0.0065), random.choice(['#6b4428', '#8a6038']), (1, 0.7, 1), 1, False)

# the carrot: only its round shoulder looks out of the earth (origin: the ground at its middle)
prof = [(0.0305, -0.012), (0.0335, 0.004), (0.0365, 0.018), (0.0362, 0.029), (0.033, 0.039), (0.027, 0.047), (0.019, 0.0525), (0.009, 0.0555), (0.002, 0.056)]
carrot.lathe(P(0, 0, 0), prof, '#f5831f', 40)
for y, a0, span, r in ((0.013, 0.2, 1.7, 0.0357), (0.024, 2.6, 1.4, 0.0368), (0.036, 4.5, 1.5, 0.0346), (0.019, 4.0, 0.9, 0.0366), (0.042, 1.3, 1.1, 0.0314)):
    pts = [P(math.cos(a0 + span * i / 8) * r, y + 0.0008 * math.sin(i), math.sin(a0 + span * i / 8) * r) for i in range(9)]
    carrot.tube(pts, [0.0002 + 0.0009 * math.sin(math.pi * i / 8) for i in range(9)], '#cf6412', 6)
for k, (ang, out, tall) in enumerate(((0.15, 0.078, 0.075), (1.3, 0.04, 0.108), (2.45, 0.07, 0.07), (3.55, 0.032, 0.1), (4.7, 0.082, 0.058), (5.55, 0.02, 0.09))):
    d = P(math.cos(ang), 0, math.sin(ang))
    side = P(-d.z, 0, d.x)
    stem = lambda u: P(0, 0.052, 0) + d * (0.006 + out * u * u) + P(0, tall * (1.6 * u - 0.6 * u * u), 0)
    green, light = ('#4f9a35', '#63b044') if k % 2 else ('#5fae3e', '#76c24f')
    carrot.tube([stem(i / 16) for i in range(17)], [0.0033 * (1 - 0.85 * i / 16) for i in range(17)], green, 8)

    def blade(stem=stem, side=side, d=d, k=k):
        # one soft, gently scalloped leaf, cupped along its middle rib
        rows = []
        for i in range(29):
            u = 0.24 + 0.76 * i / 28
            v = (u - 0.24) / 0.76
            w = 0.0185 * math.sin(math.pi * min(1.0, v * 0.93 + 0.02)) ** 0.75 * (1 + 0.16 * math.sin(v * 19 + k))
            c0 = stem(u)
            droop = P(0, -w * 0.28, 0)
            rows.append([carrot.bm.verts.new(B(q)) for q in (c0 + side * w + droop * -0.6, c0 + side * w * 0.5, c0 + P(0, -0.0022, 0), c0 - side * w * 0.5, c0 - side * w + droop * -0.6)])
        for a, b in zip(rows, rows[1:]):
            for j in range(4):
                carrot.bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    carrot._new(blade, light, True)


# ---------- the mill with its wheel, trees, reeds, flowers ----------
def yaw_of(v):
    return math.atan2(v.z, v.x)


flow = (bez(0.14) - bez(0.02)).normalized()
side = P(-flow.z, 0, flow.x)
hub = bez(0.07) + P(0, 0.042, 0)
for s in (-0.02, 0.02):
    ring = [hub + side * s + flow * math.cos(a) * 0.033 + P(0, math.sin(a) * 0.033, 0) for a in (i * math.tau / 24 for i in range(25))]
    land.tube(ring, [0.0032] * 25, '#7a5230', 6, False)
for k in range(8):
    a = k * math.tau / 8
    land.box(hub + flow * math.cos(a) * 0.028 + P(0, math.sin(a) * 0.028, 0), (0.02, 0.004, 0.038), '#9a6b3c', yaw_of(flow), a)
land.tube([hub - side * 0.05, hub + side * 0.034], [0.006, 0.006], '#5a3a20', 10)
house = polar(155.5, 0.47)
yaw = math.radians(155.5) + math.pi / 2
land.box(house + P(0, 0.033, 0), (0.07, 0.066, 0.056), '#e8c58c', yaw)
land.lathe(house + P(0, 0.066, 0), [(0.06, 0.0), (0.058, 0.005), (0.002, 0.052)], '#b5472f', 4, False, turn=yaw + math.pi / 4)
door = house + (P(0, 0, 0) - house).normalized() * 0.029
land.box(door + P(0, 0.018, 0), (0.02, 0.036, 0.003), '#6b3f22', yaw)


def tree(at, s):
    land.tube([at, at + P(0, 0.065 * s, 0)], [0.01 * s, 0.007 * s], '#7a5230', 10)
    for dx, dy, dz, r in ((0, 0.092, 0, 0.033), (0.022, 0.072, 0.008, 0.024), (-0.022, 0.077, -0.006, 0.025), (0.002, 0.078, -0.022, 0.023), (-0.004, 0.07, 0.022, 0.022)):
        land.ball(at + P(dx, dy, dz) * s, r * s, random.choice(['#4e8c3a', '#5da043', '#66ac48']), sub=3)


for ang, sz in ((36, 1.1), (62, 0.85), (120, 0.8), (137, 0.65), (240, 0.8), (302, 1.05)):
    tree(polar(ang, 0.5), sz)


def free(q, d):
    if 0.442 < math.hypot(q.x, q.z) < 0.515:  # the ring where the start places lie
        return False
    return all((q - w).length > d for w in path[::4]) and math.hypot(q.x, q.z) > 0.15 and (q - house).length > 0.07


for _ in range(2600):
    q = polar(random.uniform(0, 360), math.sqrt(random.random()) * 0.525)
    if not free(q, 0.064):
        continue
    pick = random.random()
    if pick < 0.055:
        land.tube([q, q + P(0, 0.022, 0)], [0.0011, 0.0009], '#5f8a35', 5)
        c = random.choice(['#ffffff', '#ffd34a', '#f4a8c4', '#b79cf0'])
        for j in range(5):
            a = j * math.tau / 5
            land.ball(q + P(math.cos(a) * 0.0045, 0.023, math.sin(a) * 0.0045), 0.0038, c, (1, 0.55, 1), 1)
        land.ball(q + P(0, 0.0245, 0), 0.0028, '#e8a11c', sub=1)
    elif pick < 0.36:
        for j in range(3):
            tip = q + P(random.uniform(-0.007, 0.007), random.uniform(0.01, 0.02), random.uniform(-0.007, 0.007))
            land.tube([q, tip], [0.0022, 0.0002], random.choice(['#5f9a38', '#6cab42']), 4, False)
for i in range(46, len(path) - 40, 13):
    d = (path[i + 1] - path[i - 1]).normalized()
    q = path[i] + P(-d.z, 0, d.x) * random.choice([-1, 1]) * 0.061
    if math.hypot(q.x, q.z) > 0.15:
        for j in range(2):
            r = q + P(random.uniform(-0.008, 0.008), 0, random.uniform(-0.008, 0.008))
            top = r + P(0, 0.038 + j * 0.008, 0)
            land.tube([r, top], [0.0016, 0.0013], '#5f8a35', 5)
            land.tube([top, top + P(0, 0.006, 0), top + P(0, 0.014, 0), top + P(0, 0.018, 0)], [0.0024, 0.0046, 0.0046, 0.0012], '#7a4a24', 8)

# ---------- the trail the rabbits hop along ----------
stop_pts = spaces
top_spot = P(0, GOAL, 0.074)
legs = [[spaces[0], spaces[0]]]
for k in range(23):
    a, b = stops[k], stops[k + 1]
    mid = [P(q.x, STONE - 0.004, q.z) for q in (fine[a + (b - a) * j // 4] for j in (1, 2, 3))]
    legs.append([spaces[k], *mid, spaces[k + 1]])
legs.append([spaces[23], (spaces[23] + top_spot) / 2 + P(0, 0.012, 0), top_spot])
r3 = lambda v: [round(v.x, 5), round(v.y, 5), round(v.z, 5)]
json.dump({
    'topZ': TABLE,
    'spaces': [r3(p) for p in spaces],
    'normals': [[0, 1, 0]] * 24,
    'acorn': r3(P(0, GOAL, 0)),
    'topSpot': r3(top_spot),
    'legs': [[r3(p) for p in leg] for leg in legs],
    'ground': G,
    'padTop': PAD,
}, open(os.path.join(ROOT, 'bach.json'), 'w'), separators=(',', ':'))

# ---------- export ----------
objs = []
for name, m in (('bm_land', land), ('bm_carrot', carrot), ('bm_pad', pad), ('bm_flap', flap), ('bm_whirl', whirl)):
    me = bpy.data.meshes.new(name)
    pass
    m.bm.to_mesh(me)
    m.bm.free()
    me.set_sharp_from_angle(angle=math.radians(40))
    me.color_attributes.active_color = me.color_attributes['Col']
    me.color_attributes.render_color_index = me.color_attributes.find('Col')
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    objs.append(o)
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'models', 'bach.glb'), use_selection=True, export_materials='NONE', export_yup=True,
                          export_apply=True, export_vertex_color='ACTIVE', export_normals=True,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                          export_draco_position_quantization=16, export_draco_normal_quantization=10,
                          export_draco_color_quantization=10)
print('BACH done', sum(len(o.data.polygons) for o in objs), 'faces')
