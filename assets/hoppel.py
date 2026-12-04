# Hoppelstumpf board, pieces and kids' table, run in Blender (assets/props.blend). Metres, z up (exported y up).
#   & "D:\Blender\blender.exe" --background assets/props.blend --python assets/hoppel.py
# Exports client/src/scene/hoppel/models/hoppel.glb (vertex colours, smooth normals):
#   hp_table   low kids' table (painted top edge, chunky coloured legs), top at TOP_Z
#   hp_stump   the old tree stump on the table: flared bark, roots, moss, mushrooms, the sawn top with
#              growth rings, the spiral trail with log-slice stepping stones, dark holes at the trap spaces
#   hp_lid     a curl of loose bark that covers a hole (placed and animated per trap space in the game)
#   hp_acorn   the golden acorn on top (origin on its turning axis, at its foot)
#   hp_rabbit  a sitting rabbit on a round base (white: tinted with the seat colour in the game; origin at the base)
# and client/src/scene/hoppel/layout.json: the positions of the spaces (client coordinates, y up).
import bpy, bmesh, math, os, json, random
from mathutils import Matrix, Vector, noise

ROOT = os.path.dirname(bpy.data.filepath)
OUT_DIR = os.path.abspath(os.path.join(ROOT, '..', 'client', 'src', 'scene', 'hoppel'))
OUT = os.path.join(OUT_DIR, 'models', 'hoppel.glb')
os.makedirs(os.path.dirname(OUT), exist_ok=True)

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))

def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

BARK, BARK2, BARK3 = lin('#4a3324'), lin('#2e2017'), lin('#6b4d36')
WOOD, WOOD2, RING = lin('#d9b98c'), lin('#c69c6a'), lin('#9c7246')
MOSS, MOSS2 = lin('#5f8a3a'), lin('#87a94a')
TRAIL, TRAIL2 = lin('#c79d66'), lin('#e2c491')
HOLE = lin('#120c08')
CAP, CAP2, NUT, NUT2 = lin('#7a5a2e'), lin('#a07a3c'), lin('#d9a53a'), lin('#f2cf6a')
MUSH, MUSH2, STEM = lin('#c8442f'), lin('#f4efe3'), lin('#efe6d2')
WHITE, PINK, EYE, PINKD = lin('#ffffff'), lin('#f4b8c4'), lin('#1a1414'), lin('#e48fa2')
TBL, TBL2, EDGE = lin('#e9d2ad'), lin('#d9bd92'), lin('#7cc4b4')
LEGS = [lin('#f2a65a'), lin('#7cc4b4'), lin('#f4d35e'), lin('#e88aa0')]

TOP_Z = 0.52           # kids' table top
R_TOP = 0.095          # sawn top radius
R_STUMP = 0.30         # where the flare meets the table
R_ROOTS = 0.40         # roots reach out this far
H = 0.20               # stump height (sawn top above the table)
PATH_LEN = 24
TRAPS = [3, 6, 9, 11, 14, 17, 20, 22]
TURNS = 2.05
THETA0 = -math.pi / 2  # first space in front (towards -y = the viewer at the near side)
ROOT_ANG = [0.3, 1.2, 2.05, 2.9, 3.8, 4.7, 5.55]

class Mesh:
    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')

    def paint(self, verts, c):
        for f in {f for v in verts for f in v.link_faces}:
            for l in f.loops:
                l[self.col] = c(l.vert.co) if callable(c) else c

    def cyl(self, p, r, h, c, r2=None, seg=24, m=None, caps=True):
        M = (m or Matrix.Identity(4)) @ Matrix.Translation((0, 0, h / 2))
        M = Matrix.Translation(p) @ M
        res = bmesh.ops.create_cone(self.bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=M)
        self.paint(res['verts'], c)
        return res['verts']

    def ball(self, p, r, c, scale=(1, 1, 1), m=None, seg=16):
        M = Matrix.Translation(p) @ (m or Matrix.Identity(4)) @ Matrix.Diagonal((*scale, 1))
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r, matrix=M)
        self.paint(res['verts'], c)
        return res['verts']

    def tube(self, pts, radii, c, seg=10):
        """a tapering tube along points"""
        rings = []
        for i, p in enumerate(pts):
            p = Vector(p)
            d = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
            a = d.orthogonal().normalized()
            b = d.cross(a).normalized()
            rings.append([self.bm.verts.new(p + (a * math.cos(2 * math.pi * k / seg) + b * math.sin(2 * math.pi * k / seg)) * radii[i]) for k in range(seg)])
        fs = []
        for i in range(len(rings) - 1):
            for k in range(seg):
                fs.append(self.bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k])))
        fs.append(self.bm.faces.new(list(reversed(rings[-1]))))
        bmesh.ops.recalc_face_normals(self.bm, faces=fs)
        self.paint([v for r in rings for v in r], c)

    def smooth(self):
        for f in self.bm.faces:
            f.smooth = True

# ---------------------------------------------------------------- the stump surface (height field)
def lobes(th):
    """root bulges round the foot, 0..1"""
    s = 0.0
    for a in ROOT_ANG:
        d = math.atan2(math.sin(th - a), math.cos(th - a))
        s = max(s, math.exp(-(d / 0.13) ** 2))
    return s

R_RIM = R_TOP + 0.022   # the steep bark band below the sawn edge
H_RIM = 0.05            # how far the band drops

def base_h(r, th):
    jag = 0.003 * noise.noise(Vector((math.cos(th) * 3, math.sin(th) * 3, 1.7)))   # an uneven saw cut
    if r <= R_TOP:
        h = H + jag * sstep(R_TOP * 0.6, R_TOP, r) - 0.003 * sstep(R_TOP * 0.9, R_TOP, r)
    elif r <= R_RIM:
        u = (r - R_TOP) / (R_RIM - R_TOP)
        h = H + jag - 0.003 - H_RIM * sstep(0.0, 1.0, u) ** 0.8
    elif r <= R_STUMP:
        u = (r - R_RIM) / (R_STUMP - R_RIM)
        h = (H - 0.003 - H_RIM) * (1 - u) ** 1.25
    else:
        h = 0.0
    if R_TOP < r < R_STUMP * 1.05:
        # deep vertical bark furrows, broken up
        fur = abs(math.sin(th * 46 + 2.5 * noise.noise(Vector((r * 6, math.cos(th) * 1.5, math.sin(th) * 1.5)))))
        h += 0.003 * (fur ** 0.5) * sstep(R_TOP, R_RIM, r) * sstep(R_STUMP * 1.05, R_STUMP * 0.7, r)
    # root buttresses that run out across the table
    lb = lobes(th + 0.25 * noise.noise(Vector((r * 6, 0.5, 0.5))))
    reach = sstep(R_ROOTS, R_STUMP * 0.7, r)
    h += 0.05 * lb ** 1.4 * reach * sstep(R_RIM, R_STUMP * 0.75, r)
    # the mat lies a little above the table top (no flicker), its edge tucks down
    return max(0.0025 * sstep(R_ROOTS, R_ROOTS * 0.96, r), h)

P_R0, P_R1 = 0.282, 0.142

def path_point(i):
    """space i (1..PATH_LEN): polar position along the spiral"""
    t = (i - 0.5) / PATH_LEN
    r = P_R0 - (P_R0 - P_R1) * t
    th = THETA0 + t * TURNS * 2 * math.pi
    return r, th

TRAIL_PTS = []
for k in range(0, 400):
    t = k / 399
    r = P_R0 - (P_R0 - P_R1) * (t * 1.04 - 0.02)
    th = THETA0 + (t * 1.04 - 0.02) * TURNS * 2 * math.pi
    TRAIL_PTS.append((r * math.cos(th), r * math.sin(th)))

def trail_dist(x, y):
    best = 9.0
    for px, py in TRAIL_PTS[::2]:
        d = (x - px) ** 2 + (y - py) ** 2
        if d < best:
            best = d
    return math.sqrt(best)

def height(r, th):
    h = base_h(r, th)
    if R_RIM < r < R_STUMP:
        d = trail_dist(r * math.cos(th), r * math.sin(th))
        h -= 0.007 * sstep(0.027, 0.012, d)   # the trail is worn in, a smooth flat lane
    return h

stump = Mesh()
NR, NS = 150, 360
RINGS = [R_ROOTS * (k / NR) ** 0.85 for k in range(1, NR + 1)]
centre = stump.bm.verts.new((0, 0, TOP_Z + height(0, 0)))
grid = []
info = {}
for r in RINGS:
    row = []
    for s in range(NS):
        th = 2 * math.pi * s / NS
        z = height(r, th)
        v = stump.bm.verts.new((r * math.cos(th), r * math.sin(th), TOP_Z + z))
        info[v] = (r, th, z)
        row.append(v)
    grid.append(row)
fs = []
for s in range(NS):
    fs.append(stump.bm.faces.new((centre, grid[0][s], grid[0][(s + 1) % NS])))
for i in range(NR - 1):
    for s in range(NS):
        fs.append(stump.bm.faces.new((grid[i][s], grid[i + 1][s], grid[i + 1][(s + 1) % NS], grid[i][(s + 1) % NS])))
bmesh.ops.recalc_face_normals(stump.bm, faces=fs)
for f in fs:
    if f.normal.z < 0:
        f.normal_flip()
info[centre] = (0.0, 0.0, H)

def surface(r, th):
    """point and normal on the surface"""
    e = 0.002
    x, y = r * math.cos(th), r * math.sin(th)
    def hz(px, py):
        return height(math.hypot(px, py), math.atan2(py, px))
    z = hz(x, y)
    nx = (hz(x - e, y) - hz(x + e, y)) / (2 * e)
    ny = (hz(x, y - e) - hz(x, y + e)) / (2 * e)
    return Vector((x, y, TOP_Z + z)), Vector((nx, ny, 1)).normalized()

# the holes: cut the surface open at every trap space (a pit and a bark collar go in later)
HOLE_R = 0.019
HOLES = []
for i in TRAPS:
    p, n = surface(*path_point(i))
    HOLES.append((p, n))
def in_hole(co, pad=0.0):
    for p, n in HOLES:
        d = co - p
        if (d - n * d.dot(n)).length < HOLE_R + pad and abs(d.dot(n)) < 0.03:
            return True
    return False
bmesh.ops.delete(stump.bm, geom=[f for f in stump.bm.faces if any(in_hole(v.co) for v in f.verts)], context='FACES')
# pull the cut edge onto a clean circle of radius HOLE_R round each hole (it follows the surface height)
for v in [v for v in stump.bm.verts if v.is_boundary]:
    for p, n in HOLES:
        d = v.co - p
        h = d.dot(n)
        t = d - n * h
        if t.length < HOLE_R + 0.014 and abs(h) < 0.03:
            v.co = p + t.normalized() * HOLE_R + n * h
            break

def stump_col(co):
    r = math.hypot(co.x, co.y)
    th = math.atan2(co.y, co.x)
    n = noise.noise(Vector((co.x * 14, co.y * 14, co.z * 14)))
    n2 = noise.noise(Vector((co.x * 6 + 7, co.y * 6, co.z * 6)))
    if r <= R_TOP * 0.86:
        # growth rings, a little off-centre, with a darker heart and a radial crack
        rr = math.hypot(co.x - 0.006, co.y + 0.004)
        ring = 0.5 + 0.5 * math.sin(rr * 420 + n * 2.5)
        c = mix(WOOD, RING, ring ** 6 * 0.9)
        c = mix(c, WOOD2, sstep(0.02, 0.0, rr) * 0.6)
        crack = abs(math.atan2(math.sin(th - 0.9), math.cos(th - 0.9)))
        if crack < 0.03 * (1 - rr / R_TOP) + 0.004 and rr > 0.008:
            c = mix(c, BARK2, 0.85)
        return c
    if r <= R_TOP * 1.0:
        return mix(BARK3, WOOD2, 0.55)  # the sapwood edge
    if r <= R_TOP + 0.004:
        return BARK2
    if r > R_STUMP * 0.98 and co.z < TOP_Z + 0.006:
        # a soft moss cushion the stump stands on (smooth, no speckles), a darker soil edge
        g = noise.noise(Vector((co.x * 9, co.y * 9, 2.0)))
        c = mix(lin('#5f8f3c'), lin('#7fae4c'), 0.5 + 0.5 * g)
        return mix(c, lin('#4a6a2c'), sstep(R_ROOTS * 0.86, R_ROOTS, r) * 0.8)
    # bark: dark furrows, warm lighter ridges, darker towards the foot; moss only at the foot
    fur = 0.5 + 0.5 * math.sin(th * 46 + 2.5 * noise.noise(Vector((r * 6, math.cos(th) * 1.5, math.sin(th) * 1.5))))
    c = mix(BARK2, BARK3, fur ** 1.5 * 0.9 + n * 0.08)
    c = mix(c, BARK2, sstep(R_STUMP * 0.7, R_STUMP, r) * 0.35)
    moss = sstep(0.1, 0.4, n2) * sstep(R_STUMP * 0.72, R_STUMP * 0.95, r)
    c = mix(c, mix(MOSS, MOSS2, 0.5 + 0.4 * n), moss * 0.85)
    d = trail_dist(co.x, co.y)
    if r > R_RIM:
        # the trail: a light sandy lane with a darker worn edge, so the way up is easy to follow
        lane = sstep(0.02, 0.0135, d)
        c = mix(c, lin('#5a3e28'), sstep(0.027, 0.02, d) * (1 - lane) * 0.8)
        c = mix(c, mix(TRAIL, TRAIL2, 0.55 + 0.25 * n), lane)
    return c

for f in stump.bm.faces:
    for l in f.loops:
        l[stump.col] = stump_col(l.vert.co)

def tilt_to(n, k=0.6):
    """rotation that tips +z part of the way towards n"""
    up = Vector((0, 0, 1))
    m = up.lerp(n, k).normalized()
    return up.rotation_difference(m).to_matrix().to_4x4()

def frame(n):
    """two tangent axes for normal n"""
    a = n.orthogonal().normalized()
    return a, n.cross(a).normalized()

def orient(fs, out_of):
    """flip faces so they face away from `out_of(face)` (a direction per face)"""
    for f in fs:
        f.normal_update()
        if f.normal.dot(out_of(f)) < 0:
            f.normal_flip()

def pit(p, n, seg=32):
    """a real hole: a dark shaft down into the stump, its mouth framed by a ring of bark"""
    a, b = frame(n)
    ring = lambda r, h: [stump.bm.verts.new(p + n * h + (a * math.cos(2 * math.pi * k / seg) + b * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)]
    # the shaft: open at the top, walls facing in, getting dark quickly
    lv = [(HOLE_R, 0.0012), (HOLE_R * 0.98, -0.004), (HOLE_R * 0.9, -0.012), (HOLE_R * 0.78, -0.022)]
    rings = [ring(r, h) for r, h in lv]
    walls = []
    for i in range(len(rings) - 1):
        for k in range(seg):
            walls.append(stump.bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k])))
    def inward(f):
        c = f.calc_center_median()
        return p + n * (c - p).dot(n) - c
    orient(walls, inward)
    bottom = stump.bm.faces.new(list(rings[-1]))
    orient([bottom], lambda f: n)
    def shaft_col(co):
        h = (co - p).dot(n)
        return mix(lin('#3a2618'), HOLE, sstep(0.002, -0.014, h))
    stump.paint([v for r in rings for v in r], shaft_col)
    # the collar: a raised lip of bark round the mouth, wide enough to hide the cut edge
    cl = [ring(HOLE_R - 0.0004, -0.002), ring(HOLE_R + 0.0008, 0.0026), ring(HOLE_R + 0.004, 0.003), ring(HOLE_R + 0.0065, -0.0015)]
    cf = []
    for i in range(len(cl) - 1):
        for k in range(seg):
            cf.append(stump.bm.faces.new((cl[i][k], cl[i][(k + 1) % seg], cl[i + 1][(k + 1) % seg], cl[i + 1][k])))
    orient(cf, lambda f: n * 0.6 + (f.calc_center_median() - p - n * (f.calc_center_median() - p).dot(n)).normalized())
    def collar_col(co):
        d = co - p
        ang = math.atan2(d.dot(b), d.dot(a))
        return mix(BARK2, lin('#8a6040'), 0.35 + 0.35 * math.sin(ang * 9) + 0.2 * sstep(0.003, 0.0055, d.dot(n)))
    stump.paint([v for r in cl for v in r], collar_col)

# stepping stones: log slices (bark round the side, rings on top); holes at the trap spaces
spaces = []
for i in range(1, PATH_LEN + 1):
    r, th = path_point(i)
    p, n = surface(r, th)
    R = tilt_to(n, 0.55)
    spaces.append((p, n))
    if i in TRAPS:
        pit(p, n)
        continue
    top = p + n * 0.006
    def slice_col(co, c0=Vector(p), ax=Vector(n)):
        d = co - c0
        h = d.dot(ax)
        rr = (d - ax * h).length
        if h > 0.0085 and rr < 0.019:
            ring = 0.5 + 0.5 * math.sin(rr * 900)
            return mix(mix(lin("#f0d8aa"), RING, ring ** 5 * 0.8), WOOD2, sstep(0.004, 0.0, rr) * 0.5)
        return mix(BARK3, BARK, 0.4 + 0.4 * math.sin(math.atan2(d.y, d.x) * 14))
    stump.cyl(p - n * 0.004, 0.021, 0.013, slice_col, r2=0.0205, seg=28, m=R)

# roots: from each buttress a gnarled root runs out across the table and dives into it
rnd = random.Random(11)
for a in ROOT_ANG:
    pts, rad = [], []
    th = a
    for k in range(9):
        r = R_STUMP * 0.78 + k * 0.022
        th += rnd.uniform(-0.05, 0.05)
        z = TOP_Z + max(0.002, height(r, th) * 0.6 + 0.008 * (1 - k / 8)) - (0.006 if k == 8 else 0)
        pts.append((r * math.cos(th), r * math.sin(th), z))
        rad.append(0.011 * (1 - k / 9) + 0.002)
    stump.tube(pts, rad, lambda co: mix(BARK2, BARK3, 0.5 + 0.5 * math.sin(co.x * 400 + co.y * 300)), seg=10)

# little mushrooms and grass tufts round the foot
rnd = random.Random(4)
for k in range(7):
    th = rnd.uniform(0, 2 * math.pi)
    r = rnd.uniform(R_STUMP * 0.86, R_STUMP * 1.05)
    p, n = surface(r, th)
    for j in range(rnd.choice([1, 2, 3])):
        q = p + Vector((rnd.uniform(-0.012, 0.012), rnd.uniform(-0.012, 0.012), 0))
        hgt = rnd.uniform(0.012, 0.024)
        stump.cyl(q, 0.0032, hgt, STEM, r2=0.0026, seg=8)
        cap = stump.ball(q + Vector((0, 0, hgt)), 0.009 + hgt * 0.25, MUSH if k % 3 else lin('#d58a3c'), scale=(1, 1, 0.55), seg=14)
        for v in cap:
            if v.co.z < q.z + hgt - 0.0005:
                v.co.z = q.z + hgt - 0.0005
        for s_ in range(4):
            a = rnd.uniform(0, 2 * math.pi)
            stump.ball(q + Vector((math.cos(a) * 0.006, math.sin(a) * 0.006, hgt + 0.004)), 0.0016, MUSH2, seg=6)
# daisies and clover on the moss (no spiky grass)
def clear_of_path(r, th):
    x, y = r * math.cos(th), r * math.sin(th)
    return trail_dist(x, y) > 0.05
for k in range(34):
    th = rnd.uniform(0, 2 * math.pi)
    r = rnd.uniform(R_STUMP * 1.0, R_ROOTS * 0.93)
    if not clear_of_path(r, th) or lobes(th) > 0.5:
        continue
    p, n = surface(r, th)
    if k % 3 == 0:
        # clover: three round leaves
        for j in range(3):
            a = th + j * 2.1
            stump.ball(p + Vector((math.cos(a) * 0.0042, math.sin(a) * 0.0042, 0.0022)), 0.0042, mix(lin('#4f8a34'), lin('#76b04a'), rnd.random()), scale=(1, 1, 0.3), seg=10)
    else:
        # a daisy: white petals round a yellow middle, on a short stem
        top = p + Vector((0, 0, rnd.uniform(0.006, 0.012)))
        stump.cyl(p, 0.0009, (top - p).z, lin('#4f8a34'), seg=5)
        for j in range(8):
            a = 2 * math.pi * j / 8 + k
            stump.ball(top + Vector((math.cos(a) * 0.0042, math.sin(a) * 0.0042, 0)), 0.0028, lin('#fbf8f0'), scale=(1.4, 0.6, 0.3), m=Matrix.Rotation(a, 4, 'Z'), seg=8)
        stump.ball(top + Vector((0, 0, 0.0008)), 0.0022, lin('#f4c430'), scale=(1, 1, 0.6), seg=10)

# the start: a little wooden post with a coral flag where the trail begins
r0, th0 = path_point(1)
fp, fn = surface(r0 + 0.045, th0 - 0.16)
stump.cyl(fp - Vector((0, 0, 0.004)), 0.0028, 0.085, lin('#8a5a34'), r2=0.0022, seg=10)
stump.ball(fp + Vector((0, 0, 0.082)), 0.0042, lin('#f4c430'), seg=10)
fv = [stump.bm.verts.new(fp + Vector(v)) for v in ((0.002, 0, 0.078), (0.002, 0, 0.05), (0.038, 0.012, 0.064))]
flag = stump.bm.faces.new(fv)
flag2 = stump.bm.faces.new(list(reversed([stump.bm.verts.new(v.co + Vector((0, -0.0008, 0))) for v in fv])))
stump.paint(fv + list(flag2.verts), lin('#ef6a4c'))
# a stripe of stones leading off the meadow onto the first space
for j in range(3):
    q, qn = surface(r0 + 0.035 + j * 0.026, th0 - 0.02 * j)
    stump.cyl(q - qn * 0.003, 0.009 - j * 0.0012, 0.006, lin('#d8d0c0'), r2=0.0082 - j * 0.0012, seg=14, m=tilt_to(qn, 0.8))

# the end: log steps from the last space up the bark rim to the acorn on the sawn top
rL, thL = path_point(PATH_LEN)
for j in range(4):
    u = (j + 1) / 5
    r = rL - (rL - R_TOP * 0.9) * u
    th = thL + 0.2 + 0.25 * u
    base = surface(r, th)[0]
    top_z = TOP_Z + height(rL, thL) + (H - height(rL, thL)) * (j + 1) / 4.2
    hh = top_z - base.z + 0.004
    stump.cyl(Vector((base.x, base.y, base.z - 0.004)), 0.0125, hh, (lambda co, tz=top_z, c0=base: mix(mix(WOOD, RING, (0.5 + 0.5 * math.sin(math.hypot(co.x - c0.x, co.y - c0.y) * 900)) ** 5 * 0.8), WOOD2, 0.2) if co.z > tz - 0.001 else mix(BARK3, BARK, 0.4 + 0.4 * math.sin(math.atan2(co.y - c0.y, co.x - c0.x) * 12))), r2=0.012, seg=20)
stump.smooth()

# ---------------------------------------------------------------- loose bark lid (origin at the hole's centre)
lid = Mesh()
seg = 28
rr = 0.0275
c0 = lid.bm.verts.new((0, 0, 0.0086))
ring_top, ring_bot = [], []
for k in range(seg):
    a = 2 * math.pi * k / seg
    wob = 1 + 0.08 * math.sin(a * 5 + 1) + 0.04 * math.sin(a * 11)
    x, y = math.cos(a) * rr * wob, math.sin(a) * rr * wob
    curl = 0.003 * (x / rr) ** 2
    ring_top.append(lid.bm.verts.new((x, y, 0.0066 + curl)))
    ring_bot.append(lid.bm.verts.new((x, y, 0.0028 + curl)))
fs = []
for k in range(seg):
    fs.append(lid.bm.faces.new((c0, ring_top[k], ring_top[(k + 1) % seg])))
    fs.append(lid.bm.faces.new((ring_top[k], ring_bot[k], ring_bot[(k + 1) % seg], ring_top[(k + 1) % seg])))
fs.append(lid.bm.faces.new(list(reversed(ring_bot))))
bmesh.ops.recalc_face_normals(lid.bm, faces=fs)
for f in lid.bm.faces:
    for l in f.loops:
        co = l.vert.co
        a = math.atan2(co.y, co.x)
        fur = 0.5 + 0.5 * math.sin(co.x * 700 + 2 * noise.noise(Vector((co.x * 300, co.y * 300, 0))))
        l[lid.col] = mix(mix(BARK2, BARK3, fur), lin('#9a6b45'), 0.25 if co.z < 0.0045 else 0.0)
# a tuft of moss on top
for k in range(5):
    a = 2 * math.pi * k / 5
    lid.ball((math.cos(a) * 0.007, math.sin(a) * 0.007, 0.0086), 0.0035, mix(MOSS, MOSS2, k / 5), scale=(1, 1, 0.45), seg=8)
lid.smooth()

# ---------------------------------------------------------------- acorn (origin at its foot, on the axis)
acorn = Mesh()
AH = 0.05
NUT_C, NUT_R = 0.034, 0.0235
nut = acorn.ball((0, 0, NUT_C), NUT_R, NUT, scale=(1, 1, 1.32), seg=40)
for v in nut:
    d = (NUT_C - v.co.z) / (NUT_R * 1.32)
    if d > 0:  # taper to a point at the bottom
        k = 1 - 0.55 * d ** 1.6
        v.co.x *= k
        v.co.y *= k
for f in {f for v in nut for f in v.link_faces}:
    for l in f.loops:
        co = l.vert.co
        stripe = 0.5 + 0.5 * math.sin(math.atan2(co.y, co.x) * 9 + co.z * 60)
        c = mix(NUT, NUT2, sstep(0.0, 0.05, co.z) * 0.8 + stripe * 0.12)
        l[acorn.col] = lin('#6b4520') if co.z < 0.006 else c
# cap: a dome of overlapping scales, a short stalk on top
capz = NUT_C + 0.012
dome = acorn.ball((0, 0, capz), 0.0262, CAP, scale=(1, 1, 0.62), seg=32)
for v in dome:
    if v.co.z < capz - 0.004:
        v.co.z = capz - 0.004
rnd = random.Random(9)
for row in range(7):
    el = 0.05 + row * 0.2           # elevation on the dome
    n_ = max(6, int(30 * math.cos(el)))
    for k in range(n_):
        a = 2 * math.pi * (k + 0.5 * (row % 2)) / n_
        p = Vector((math.cos(a) * math.cos(el) * 0.0266, math.sin(a) * math.cos(el) * 0.0266, capz + math.sin(el) * 0.0266 * 0.62))
        tilt = Vector((math.cos(a), math.sin(a), 0)).to_track_quat('Z', 'X').to_matrix().to_4x4() if row < 6 else Matrix.Identity(4)
        acorn.ball(p, 0.0042 - row * 0.0003, mix(CAP, CAP2, rnd.random()), scale=(1, 1.15, 0.45), m=tilt, seg=8)
acorn.cyl((0, 0, capz + 0.014), 0.0036, 0.01, lin('#5a4020'), r2=0.0028, seg=12)
acorn.smooth()

# ---------------------------------------------------------------- rabbit (origin at the base centre)
rab = Mesh()
rab.cyl((0, 0, 0), 0.016, 0.004, WHITE, r2=0.0152, seg=28)
rab.cyl((0, 0, 0.004), 0.0152, 0.0012, WHITE, r2=0.013, seg=28)
rab.ball((0, 0.002, 0.016), 0.0115, WHITE, scale=(1, 1.05, 1.05), seg=20)          # body
rab.ball((0, 0.0055, 0.008), 0.009, WHITE, scale=(1.1, 0.8, 0.6), seg=16)           # haunches / feet
for sx in (-1, 1):
    rab.ball((sx * 0.006, -0.008, 0.006), 0.0035, WHITE, scale=(0.8, 1.6, 0.6), seg=10)  # front paws
rab.ball((0, -0.004, 0.031), 0.0085, WHITE, scale=(1, 1.05, 0.95), seg=20)         # head
rab.ball((0, -0.011, 0.029), 0.0042, WHITE, scale=(1.2, 0.8, 0.8), seg=12)         # muzzle
rab.ball((0, -0.0148, 0.0302), 0.0014, PINKD, seg=8)                              # nose
for sx in (-1, 1):
    rab.ball((sx * 0.0045, -0.0105, 0.0335), 0.0014, EYE, seg=8)                   # eyes
    m = Matrix.Rotation(sx * 0.18, 4, 'Y') @ Matrix.Rotation(-0.12, 4, 'X')
    rab.ball((sx * 0.0035, -0.002, 0.045), 0.0032, WHITE, scale=(1, 0.55, 3.2), m=m, seg=12)       # ears
    rab.ball((sx * 0.0036, -0.0036, 0.045), 0.0019, PINK, scale=(1, 0.4, 2.8), m=m, seg=10)        # inner ear
rab.ball((0, 0.0135, 0.012), 0.0042, WHITE, seg=10)                                # tail puff
rab.smooth()

# ---------------------------------------------------------------- kids' table
table = Mesh()
TW = 1.15
top = bmesh.ops.create_cube(table.bm, size=1, matrix=Matrix.Translation((0, 0, TOP_Z - 0.02)) @ Matrix.Diagonal((TW, TW, 0.04, 1)))
vs = top['verts']
edges = list({e for v in vs for e in v.link_edges})
res = bmesh.ops.bevel(table.bm, geom=vs + edges, offset=0.012, segments=3, affect='EDGES', profile=0.5)
def table_col(co):
    if co.z < TOP_Z - 0.006:
        return EDGE
    g = 0.5 + 0.5 * math.sin(co.x * 60 + 4 * noise.noise(Vector((co.x * 4, co.y * 30, 0))))
    return mix(TBL, TBL2, g * 0.7)
for f in table.bm.faces:
    for l in f.loops:
        l[table.col] = table_col(l.vert.co)
for i, (sx, sy) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
    x, y = sx * (TW / 2 - 0.09), sy * (TW / 2 - 0.09)
    table.cyl((x, y, 0), 0.036, TOP_Z - 0.04, LEGS[i], r2=0.03, seg=24)
    table.ball((x, y, 0.012), 0.04, LEGS[i], scale=(1, 1, 0.35), seg=16)
table.smooth()

# ---------------------------------------------------------------- export
coll = bpy.data.collections.get('hoppel')
if coll:
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
else:
    coll = bpy.data.collections.new('hoppel')
    bpy.context.scene.collection.children.link(coll)

objs = []
for name, m in (('hp_table', table), ('hp_stump', stump), ('hp_lid', lid), ('hp_acorn', acorn), ('hp_rabbit', rab)):
    me = bpy.data.meshes.get(name) or bpy.data.meshes.new(name)
    m.bm.to_mesh(me)
    m.bm.free()
    me.set_sharp_from_angle(angle=math.radians(38))
    if me.color_attributes.get('Col'):
        me.color_attributes.active_color = me.color_attributes['Col']
        me.color_attributes.render_color_index = me.color_attributes.find('Col')
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    objs.append(o)

bpy.ops.object.select_all(action='DESELECT')
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_normals=True)

def cli(v):
    """blender (x, y, z) -> client (x, z, -y)"""
    return [round(v.x, 5), round(v.z, 5), round(-v.y, 5)]

layout = {
    'topZ': TOP_Z,
    'stumpTop': round(TOP_Z + H, 5),
    'stumpR': R_STUMP,
    'spaces': [cli(p + n * 0.0065) for p, n in spaces],
    'normals': [[round(n.x, 4), round(n.z, 4), round(-n.y, 4)] for p, n in spaces],
    'acorn': cli(Vector((0, 0, TOP_Z + H - 0.003))),
    'acornTop': round(TOP_Z + H - 0.003 + capz + 0.016, 5),
    'traps': TRAPS,
    # little arrows on the trail between two spaces: position, normal, direction (client coordinates)
    'arrows': [
        [cli(surface(*path_point(i + 0.5))[0] + surface(*path_point(i + 0.5))[1] * 0.0012),
         [round(c, 4) for c in (lambda n: (n.x, n.z, -n.y))(surface(*path_point(i + 0.5))[1])],
         [round(c, 4) for c in (lambda d: (d.x, d.z, -d.y))((surface(*path_point(i + 0.6))[0] - surface(*path_point(i + 0.4))[0]).normalized())]]
        for i in range(0, PATH_LEN)
    ],
    'tableW': TW,
}
with open(os.path.join(OUT_DIR, 'layout.json'), 'w') as f:
    json.dump(layout, f, indent=1)
bpy.ops.wm.save_mainfile()
print('HOPPEL', os.path.getsize(OUT), {o.name: len(o.data.vertices) for o in objs})
