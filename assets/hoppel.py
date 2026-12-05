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

# ---------------------------------------------------------------- the stump: three stacked tiers (a revolved profile)
# Toy-like: flat sawn tops in warm wood with round cups for the spaces, notched bark walls, a flared foot.
# The trail runs round each flat tier; little log stairs lead up from the table and from tier to tier.
R1, R2, R3 = 0.31, 0.205, 0.105      # tier radii (bottom, middle, top)
T1, T2, T3 = 0.07, 0.135, 0.20       # their top heights above the table
H = T3
R_STUMP = R1
RND_E = 0.008                          # roundness of the top edges
CUP_R = 0.019                         # space cups and trap holes
RINGS_AT = [(R1, T1), (R2, T2), (R3, T3)]
TOPW, TOPW2 = lin('#d88a38'), lin('#e6a351')   # sawn tops
RIMC = lin('#c9692f')                          # the bark rim on the tops
BARKW, BARKW2 = lin('#b5562a'), lin('#8e3e1c') # bark walls, grooves
LANE, LANE2 = lin('#fde6b8'), lin('#f8d9a0')   # the worn path

def tier_of(r):
    return 0 if r > R2 + 0.004 else (1 if r > R3 + 0.004 else 2)

# the profile from the centre outwards: (r, z, kind, wall index or -1)
def edge(R, zt, zb, k, flare=False):
    pts = []
    for j in range(1, 7):
        a = math.pi / 2 * (1 - j / 6)
        pts.append((R - RND_E + math.cos(a) * RND_E, zt - RND_E + math.sin(a) * RND_E, 'edge', k))
    n = 7
    for j in range(1, n + 1):
        u = j / n
        z = zt - RND_E - (zt - RND_E - zb) * u
        pts.append((R + 0.008 * u ** 2, z, 'wall', k))
    if flare:
        pts += [(R + 0.016, 0.006, 'wall', k), (R + 0.024, 0.0015, 'wall', k), (R + 0.028, 0.0, 'wall', k)]
    else:
        pts.append((R + 0.013, zb + 0.0008, 'wall', k))   # a small fillet where it meets the tier below
    return pts

def flat(r0, r1, z):
    n = max(2, int((r1 - r0) / 0.0028))
    return [(r0 + (r1 - r0) * j / n, z, 'top', -1) for j in range(n + 1)]

PROFILE0 = flat(0.0, R3 - RND_E, T3) + edge(R3, T3, T2, 2) + flat(R3 + 0.018, R2 - RND_E, T2)[1:] \
    + edge(R2, T2, T1, 1) + flat(R2 + 0.018, R1 - RND_E, T1)[1:] + edge(R1, T1, 0.0, 0, flare=True)
WALL_R = [R1, R2, R3]

rnd = random.Random(21)
GROOVES = [[rnd.uniform(0, 2 * math.pi) for _ in range(int(34 * WALL_R[k] / R1))] for k in range(3)]
def wob(k, th):
    """how much wall k moves out (+) or in (-) at angle th: a gentle wobble and notched grooves"""
    w = 0.018 * WALL_R[k] * noise.noise(Vector((math.cos(th) * 2.2, math.sin(th) * 2.2, k * 3.1)))
    g = 0.0
    for a in GROOVES[k]:
        d = math.atan2(math.sin(th - a), math.cos(th - a)) * WALL_R[k]
        g = max(g, math.exp(-(d / 0.0045) ** 2))
    return w, g

# ---------------------------------------------------------------- the trail: spaces on the tiers
TH0 = -math.pi / 2                       # the front, towards the near player
def ring_r(t):
    return (R2 + R1) / 2 + 0.002 if t == 0 else ((R3 + R2) / 2 + 0.002 if t == 1 else 0.066)
SPACE_TH = []
for j in range(12):
    SPACE_TH.append((0, TH0 + 0.33 + j * 0.465))
for j in range(9):
    SPACE_TH.append((1, TH0 + 6.2 + j * 0.62))
for j in range(3):
    SPACE_TH.append((2, TH0 + 5.9 + j * 0.92))
STAIRS = [(-1, TH0 + 0.02), (0, TH0 + 5.85), (1, TH0 + 5.3)]   # from the table, tier 1 -> 2, tier 2 -> 3
TIER_TOP = [T1, T2, T3]


STAIR_HALF = 0.021     # half the width of a carved stair
STEPS = 3
TREAD = 0.0135
def wrap(a):
    return math.atan2(math.sin(a), math.cos(a))

def stair_at(r, th):
    """(the carved height here, step index) inside a stair cut, else None"""
    for lower, ths in STAIRS:
        z_lo, z_hi, R_up = (0.0, T1, R1) if lower < 0 else (TIER_TOP[lower], TIER_TOP[lower + 1], WALL_R[lower + 1])
        if abs(wrap(th - ths)) > STAIR_HALF / R_up:
            continue
        s_in = R_up + 0.014 - r               # how far in from the stair's foot
        if s_in < 0 or s_in >= STEPS * TREAD:
            continue
        k = int(s_in / TREAD)
        return z_lo + (z_hi - z_lo) * (k + 1) / (STEPS + 1), k
    return None

BOWL_R = 0.024
def bowl(r):
    """the hollow on the very top where the acorn sits, with a soft lip"""
    d = -0.0075 * (0.5 + 0.5 * math.cos(math.pi * r / BOWL_R)) if r < BOWL_R else 0.0
    return d + 0.0016 * math.exp(-((r - BOWL_R - 0.003) / 0.0035) ** 2)

def in_range(u, a, b):
    """angle u (from the front, 0..2pi) inside [a, b] (b may pass 2pi)"""
    u = u % (2 * math.pi)
    return a <= u <= b or a <= u + 2 * math.pi <= b

def lane(r, th):
    """0..1: the worn path that joins the spaces (round each tier, across to the stairs, up to the acorn)"""
    u = (th - TH0) % (2 * math.pi)
    W = 0.019
    best = 0.0
    def band(d):
        return sstep(W, W - 0.008, d)
    def radial(ths, r0, r1):
        if min(r0, r1) <= r <= max(r0, r1):
            return band(abs(wrap(th - ths)) * max(r, 0.01))
        return 0.0
    t = tier_of(r)
    if t == 0:
        if in_range(u, 0.02, 5.85):
            best = band(abs(r - ring_r(0)))
        best = max(best, radial(TH0 + 0.02, ring_r(0), R1 + 0.03), radial(TH0 + 5.85, ring_r(0), R2))
    elif t == 1:
        if in_range(u, 5.85, 5.3 + 2 * math.pi):
            best = band(abs(r - ring_r(1)))
        best = max(best, radial(TH0 + 5.85, ring_r(1), R2 + 0.03), radial(TH0 + 5.3, ring_r(1), R3))
    else:
        if in_range(u, 5.3, 1.46 + 2 * math.pi):
            best = band(abs(r - ring_r(2)))
        best = max(best, radial(TH0 + 5.3, ring_r(2), R3 + 0.03), radial(TH0 + 1.46, 0.0, ring_r(2)))
    return best

# extra profile rings exactly at the stair risers, so the steps come out crisp
PROFILE = list(PROFILE0)
for lower, ths in STAIRS:
    R_up = WALL_R[lower + 1]
    for kk in range(STEPS + 1):
        for e in (-0.00025, 0.00025):
            rt = R_up + 0.014 - kk * TREAD + e
            for i in range(len(PROFILE) - 1):
                a, b = PROFILE[i], PROFILE[i + 1]
                if a[0] < rt < b[0]:
                    u = (rt - a[0]) / (b[0] - a[0])
                    near = a if u < 0.5 else b
                    PROFILE.insert(i + 1, (rt, a[1] + (b[1] - a[1]) * u, near[2], near[3]))
                    break
# angles round the stump: even, plus dense round the stairs and exact at their side walls
ANG = [2 * math.pi * s / 360 for s in range(360)]
for lower, ths in STAIRS:
    a = STAIR_HALF / WALL_R[lower + 1]
    ANG = [x for x in ANG if abs(wrap(x - ths)) > a + 0.03]
    ANG += [ths + d * 0.0045 for d in range(-int((a + 0.03) / 0.0045), int((a + 0.03) / 0.0045) + 1) if abs(abs(d * 0.0045) - a) > 0.0015]
    ANG += [ths + sg * (a + e) for sg in (-1, 1) for e in (-0.0004, 0.0004)]
ANG = sorted(x % (2 * math.pi) for x in ANG)

def place(r, th, kind, k, zz):
    """profile point -> 3d, with the walls wobbled and notched"""
    if kind != 'top':
        w, g = wob(k, th)
        # grooves cut in from the rim and fade towards the foot
        depth = 0.0045 * g * (1.0 if kind == 'edge' else sstep(-0.01, 0.03, zz - [0.0, T1, T2][k]) * 0.6 + 0.4)
        rr = r + w - depth
    else:
        # flat points near a wall follow it a little (no folds)
        rr = r
        for k2, R in enumerate(WALL_R):
            s = sstep(0.03, 0.0, abs(r - R))
            if s > 0:
                rr += wob(k2, th)[0] * s
    if kind == 'top' and tier_of(rr) == 2:
        zz += bowl(rr)
    st = stair_at(r, th)
    if st is not None:
        rr, zz = r, st[0]      # a clean cut: flat treads, no wobble
    return Vector((rr * math.cos(th), rr * math.sin(th), TOP_Z + zz))

stump = Mesh()
NS = len(ANG)
centre = stump.bm.verts.new((0, 0, TOP_Z + T3 + bowl(0.0)))
grid, kinds = [], []
for (r, z, kind, k) in PROFILE[1:]:
    row = [stump.bm.verts.new(place(r, ANG[s], kind, k, z)) for s in range(NS)]
    grid.append(row)
    kinds.append((r, z, kind, k))
fs = []
for s in range(NS):
    fs.append(stump.bm.faces.new((centre, grid[0][s], grid[0][(s + 1) % NS])))
for i in range(len(grid) - 1):
    for s in range(NS):
        fs.append(stump.bm.faces.new((grid[i][s], grid[i + 1][s], grid[i + 1][(s + 1) % NS], grid[i][(s + 1) % NS])))
bmesh.ops.recalc_face_normals(stump.bm, faces=fs)
if fs[0].normal.z < 0:
    for f in fs:
        f.normal_flip()
VKIND = {centre: (0.0, T3, 'top', -1)}
for row, kd in zip(grid, kinds):
    for v in row:
        VKIND[v] = kd

def space_point(i):
    t, th = SPACE_TH[i - 1]
    r = ring_r(t)
    return Vector((r * math.cos(th), r * math.sin(th), TOP_Z + TIER_TOP[t])), t, th

HOLES = []   # (centre, deep)
for i in range(1, PATH_LEN + 1):
    p, t, th = space_point(i)
    HOLES.append((p, i in TRAPS))
UP = Vector((0, 0, 1))

def near_hole(co, pad=0.0):
    for p, deep in HOLES:
        d = co - p
        if abs(d.z) < 0.004 and math.hypot(d.x, d.y) < CUP_R + pad:
            return True
    return False
bmesh.ops.delete(stump.bm, geom=[f for f in stump.bm.faces if any(near_hole(v.co) for v in f.verts)], context='FACES')
for v in [v for v in stump.bm.verts if v.is_boundary]:
    for p, deep in HOLES:
        d = v.co - p
        if abs(d.z) < 0.004 and math.hypot(d.x, d.y) < CUP_R + 0.01:
            v.co = Vector((p.x, p.y, v.co.z)) + Vector((d.x, d.y, 0)).normalized() * CUP_R
            break

CUT = mix(TOPW, lin('#b8682e'), 0.45)   # fresh-cut wood on the stairs' risers and sides
def stump_col(co):
    r = math.hypot(co.x, co.y)
    th = math.atan2(co.y, co.x)
    z = co.z - TOP_Z
    n = noise.noise(Vector((co.x * 10, co.y * 10, co.z * 10)))
    t = tier_of(r)
    st = stair_at(r, th)
    if st is not None:
        # a stair tread: the path runs up it, each step a little lighter
        return mix(mix(LANE, LANE2, 0.4 + 0.3 * n), lin('#ffe9bf'), 0.12 * st[1])
    on_top = abs(z - TIER_TOP[t] - (bowl(r) if t == 2 else 0.0)) < 0.0015 and r < WALL_R[t] - RND_E * 0.6 + wob(t, th)[0]
    if on_top:
        # warm sawn wood: soft growth rings round the stump's heart, a bark rim at the edge
        ring = 0.5 + 0.5 * math.sin(r * 260 + n * 1.5)
        c = mix(TOPW, TOPW2, 0.35 + 0.3 * ring ** 3)
        c = mix(c, lin('#e08f38'), sstep(0.006, 0.0, abs(r - (WALL_R[t + 1] + 0.012 if t < 2 else -1))) * 0.6)
        ln = lane(r, th)
        c = mix(c, lin('#a85a24'), 0.45 * 4 * ln * (1 - ln))      # a darker edge so the path reads
        c = mix(c, mix(LANE, LANE2, 0.5 + 0.4 * n), sstep(0.35, 0.8, ln) * 0.95)
        if t == 2:
            c = mix(c, lin('#b9692c'), sstep(BOWL_R, BOWL_R * 0.4, r) * 0.7)   # the acorn's hollow
        edge_d = WALL_R[t] + wob(t, th)[0] - r
        return mix(c, RIMC, sstep(0.016, 0.009, edge_d))
    # bark walls: rust with darker notches
    k = min(range(3), key=lambda k2: abs(r - WALL_R[k2]))
    g = wob(k, th)[1]
    c = mix(BARKW, lin('#c4643a'), 0.35 + 0.25 * n)
    return mix(c, BARKW2, g * 0.8)

for f in stump.bm.faces:
    f.normal_update()
    cut = f.normal.z < 0.6 and any(stair_at(math.hypot(v.co.x, v.co.y), math.atan2(v.co.y, v.co.x)) for v in f.verts)
    for l in f.loops:
        l[stump.col] = mix(CUT, BARKW, 0.25 * noise.noise(l.vert.co * 40) + 0.1) if cut else stump_col(l.vert.co)

def orient(fs, out_of):
    for f in fs:
        f.normal_update()
        if f.normal.dot(out_of(f)) < 0:
            f.normal_flip()

def pit(p, deep, seg=32):
    """a cup (a space) or a deep dark hole (a trap) cut into a flat top"""
    ring = lambda r, h: [stump.bm.verts.new(p + Vector((math.cos(2 * math.pi * k / seg) * r, math.sin(2 * math.pi * k / seg) * r, h))) for k in range(seg)]
    if deep:
        lv = [(CUP_R, 0.0), (CUP_R * 0.97, -0.004), (CUP_R * 0.9, -0.02), (CUP_R * 0.8, -0.045)]
    else:
        lv = [(CUP_R, 0.0), (CUP_R * 0.96, -0.0025), (CUP_R * 0.82, -0.0045), (CUP_R * 0.55, -0.005)]
    rings = [ring(r, h) for r, h in lv]
    walls = []
    for i in range(len(rings) - 1):
        for k in range(seg):
            walls.append(stump.bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k])))
    def inward(f):
        c = f.calc_center_median()
        return Vector((p.x - c.x, p.y - c.y, 0.002))
    orient(walls, inward)
    bottom = stump.bm.faces.new(list(rings[-1]))
    orient([bottom], lambda f: UP)
    if deep:
        col = lambda co: mix(lin('#5a2a14'), HOLE, sstep(-0.002, -0.016, co.z - p.z))
    else:
        col = lambda co: mix(lin('#d98a34'), lin('#c27428'), sstep(-0.001, -0.005, co.z - p.z))
    stump.paint([v for r in rings for v in r], col)

for p, deep in HOLES:
    pit(p, deep)

# ---------------------------------------------------------------- the stump: wood tops / bark walls (own textures)
for f in stump.bm.faces:
    f.normal_update()
uv = stump.bm.loops.layers.uv.new('UVMap')
for f in stump.bm.faces:
    if f.normal.z > 0.6:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x * 5.0, l.vert.co.y * 5.0)
    else:
        us = [math.atan2(l.vert.co.y, l.vert.co.x) for l in f.loops]
        if max(us) - min(us) > math.pi:
            us = [u + 2 * math.pi if u < 0 else u for u in us]
        for l, u in zip(f.loops, us):
            l[uv].uv = (u * 0.25 * 7.0, (l.vert.co.z - TOP_Z) * 7.0)
stump.smooth()
tops = Mesh.__new__(Mesh)
tops.bm = stump.bm.copy()
tops.col = tops.bm.loops.layers.float_color['Col']
bmesh.ops.delete(tops.bm, geom=[f for f in tops.bm.faces if f.normal.z <= 0.6], context='FACES')
bmesh.ops.delete(stump.bm, geom=[f for f in stump.bm.faces if f.normal.z > 0.6], context='FACES')

deco = Mesh()
# the start: a little wooden post with a coral flag beside the first stairs
th_f = TH0 - 0.2
fp = Vector(((R1 + 0.05) * math.cos(th_f), (R1 + 0.05) * math.sin(th_f), TOP_Z))
deco.cyl(fp, 0.0028, 0.095, lin('#8a5a34'), r2=0.0022, seg=10)
deco.ball(fp + Vector((0, 0, 0.095)), 0.0045, lin('#f4c430'), seg=10)
fv = [deco.bm.verts.new(fp + Vector(v)) for v in ((0.002, 0, 0.09), (0.002, 0, 0.06), (0.04, 0.012, 0.075))]
deco.bm.faces.new(fv)
fv2 = [deco.bm.verts.new(v.co + Vector((0, -0.0008, 0))) for v in fv]
deco.bm.faces.new(list(reversed(fv2)))
deco.paint(fv + fv2, lin('#ef6a4c'))

# ---------------------------------------------------------------- bushes and flowers round the foot
def bush(th, s):
    r = R1 + 0.012
    c = Vector((r * math.cos(th), r * math.sin(th), TOP_Z))
    out = Vector((math.cos(th), math.sin(th), 0))
    side = Vector((-math.sin(th), math.cos(th), 0))
    for j, (o, h, rad) in enumerate(((-0.022, 0.018, 0.019), (0.0, 0.03, 0.024), (0.024, 0.02, 0.018), (0.008, 0.012, 0.016))):
        deco.ball(c + side * o * s + out * (0.006 if j == 3 else 0) + Vector((0, 0, h * s * 0.75)), rad * s,
                   mix(lin('#4fa83a'), lin('#7fcf4a'), 0.3 + 0.2 * j), scale=(1, 1, 1.25), seg=16)
for th, s in ((TH0 + 0.8, 1.0), (TH0 - 0.75, 0.9), (TH0 + 2.4, 1.1), (TH0 + 3.6, 0.95), (TH0 + 4.9, 1.0)):
    bush(th, s)

def flower(th, z, petal):
    w, _ = wob(0, th)
    r = R1 + w + 0.004 * z / T1 + 0.003
    c = Vector((r * math.cos(th), r * math.sin(th), TOP_Z + z))
    out = Vector((math.cos(th), math.sin(th), 0))
    side = Vector((-math.sin(th), math.cos(th), 0))
    for j in range(5):
        a = 2 * math.pi * j / 5
        q = c + (side * math.cos(a) + UP * math.sin(a)) * 0.0062
        deco.ball(q, 0.0046, petal, scale=(1, 1, 1), seg=10)
    deco.ball(c + out * 0.0025, 0.0032, lin('#f4c430'), seg=10)
for th, z, col in ((TH0 + 1.35, 0.034, lin('#fbf6ee')), (TH0 + 3.0, 0.03, lin('#f08aa6')), (TH0 + 4.3, 0.036, lin('#fbf6ee')), (TH0 - 0.5, 0.032, lin('#f08aa6'))):
    flower(th, z, col)
deco.smooth()

def space_out(i):
    """where a rabbit stands on space i: in the cup, or on the lid of a hole"""
    p, t, th = space_point(i)
    return p + Vector((0, 0, 0.0065 if i in TRAPS else -0.0045))

# ---------------------------------------------------------------- loose bark lid (origin at the hole's centre)
lid = Mesh()
seg = 28
rr = 0.0235
c0 = lid.bm.verts.new((0, 0, 0.0062))
ring_top, ring_bot = [], []
for k in range(seg):
    a = 2 * math.pi * k / seg
    wb = 1 + 0.06 * math.sin(a * 5 + 1) + 0.03 * math.sin(a * 11)
    x, y = math.cos(a) * rr * wb, math.sin(a) * rr * wb
    curl = 0.0015 * (x / rr) ** 2
    ring_top.append(lid.bm.verts.new((x, y, 0.0045 + curl)))
    ring_bot.append(lid.bm.verts.new((x, y, 0.0004 + curl)))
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
        l[lid.col] = mix(BARKW, BARKW2, fur * 0.6) if co.z < 0.004 else mix(mix(TOPW, TOPW2, 0.5 + 0.5 * math.sin(math.hypot(co.x, co.y) * 650) ** 2), RIMC, sstep(0.017, 0.023, math.hypot(co.x, co.y)))
# a tuft of moss on top
for k in range(5):
    a = 2 * math.pi * k / 5
    pass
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
for name, m in (('hp_table', table), ('hp_stump', stump), ('hp_tops', tops), ('hp_deco', deco), ('hp_lid', lid), ('hp_acorn', acorn), ('hp_rabbit', rab)):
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
    'spaces': [cli(space_out(i)) for i in range(1, PATH_LEN + 1)],
    'normals': [[0, 1, 0] for i in range(PATH_LEN)],
    'acorn': cli(Vector((0, 0, TOP_Z + T3 - 0.011))),
    'acornTop': round(TOP_Z + T3 - 0.011 + capz + 0.016, 5),
    # where the winning rabbit stands: on the top, right against the acorn
    'topSpot': cli(Vector((0.046 * math.cos(TH0 + 2.2), 0.046 * math.sin(TH0 + 2.2), TOP_Z + T3 + 0.0005))),
    'traps': TRAPS,
    'tableW': TW,
}
with open(os.path.join(OUT_DIR, 'layout.json'), 'w') as f:
    json.dump(layout, f, indent=1)
bpy.ops.wm.save_mainfile()
print('HOPPEL', os.path.getsize(OUT), {o.name: len(o.data.vertices) for o in objs})
