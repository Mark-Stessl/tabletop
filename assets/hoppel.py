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
# two looks of the same board: HP_STYLE=toon (default, cartoon, small) or HP_STYLE=real (realistic, detailed)
STYLE = os.environ.get('HP_STYLE', 'toon')
REAL = STYLE == 'real'
OUT = os.path.join(OUT_DIR, 'models', 'hoppel_real.glb' if REAL else 'hoppel.glb')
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
# Sawn tops in warm wood (the client lays an end-grain texture over them: growth rings and cracks), bark all round
# the walls and rims. The trail is a worn groove cut into the wood: round each tier, then through a notch cut half-way down
# the next tier's wall, and at the very top through a finish line to the golden acorn.
R1, R2, R3 = 0.31, 0.205, 0.105      # tier radii (bottom, middle, top)
T1, T2, T3 = 0.07, 0.135, 0.20       # their top heights above the table
H = T3
R_STUMP = R1
RND_E = 0.008                         # roundness of the top edges
CUP_R = 0.019                         # space cups and trap holes
WALL_R = [R1, R2, R3]
TIER_TOP = [T1, T2, T3]
# a cartoon palette: warm cream wood, a chocolate bark with bold dark grooves
TOPW, TOPW2 = lin('#f6d79b'), lin('#f8dca4')   # sawn wood (the client lays big painted rings over it)
SAP = lin('#fbe7bb')                           # the pale ring inside the bark
INNERB = lin('#6b3a1c')                        # the dark line where the bark starts
RIMC = lin('#a0643a')
BARKW, BARKW2 = lin('#a0643a'), lin('#5e3218') # bark walls, grooves
CUT = lin('#ecc184')                           # fresh-cut wood inside the notches
PATHC = lin('#e3b06c')                         # the trail
if REAL:
    TOPW, TOPW2 = lin('#e9b273'), lin('#f0c286')   # heartwood (tinted further by the end-grain texture)
    SAP = lin('#f6d6a2')                           # the pale sapwood ring inside the bark
    INNERB = lin('#7a4424')                        # the thin inner bark line
    RIMC = lin('#c9692f')
    BARKW, BARKW2 = lin('#b5562a'), lin('#8e3e1c') # bark walls, grooves
    CUT = lin('#d39256')                           # fresh-cut wood inside the notches
    PATHC = lin('#a96a34')                         # the worn trail
GROOVE_D = 0.0028
tau = 2 * math.pi

def tier_of(r):
    return 0 if r > R2 + 0.004 else (1 if r > R3 + 0.004 else 2)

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
        pts.append((R + 0.013, zb + 0.0008, 'wall', k))
    return pts

def flat(r0, r1, z):
    n = max(2, int((r1 - r0) / 0.0028))
    return [(r0 + (r1 - r0) * j / n, z, 'top', -1) for j in range(n + 1)]

PROFILE0 = flat(0.0, R3 - RND_E, T3) + edge(R3, T3, T2, 2) + flat(R3 + 0.018, R2 - RND_E, T2)[1:] \
    + edge(R2, T2, T1, 1) + flat(R2 + 0.018, R1 - RND_E, T1)[1:] + edge(R1, T1, 0.0, 0, flare=True)

def wrap(a):
    return math.atan2(math.sin(a), math.cos(a))

rnd = random.Random(21)
GROOVES = [[rnd.uniform(0, tau) for _ in range(int(34 * WALL_R[k] / R1))] for k in range(3)]
def wob(k, th):
    """how much wall k moves out (+) or in (-) at angle th: a gentle wobble and notched grooves"""
    w = 0.018 * WALL_R[k] * noise.noise(Vector((math.cos(th) * 2.2, math.sin(th) * 2.2, k * 3.1)))
    g = 0.0
    for a in GROOVES[k]:
        d = math.atan2(math.sin(th - a), math.cos(th - a)) * WALL_R[k]
        g = max(g, math.exp(-(d / 0.0045) ** 2))
    return w, g

BOWL_R = 0.024
def bowl(r):
    """the hollow on the very top where the acorn sits, with a soft lip"""
    d = -0.0075 * (0.5 + 0.5 * math.cos(math.pi * r / BOWL_R)) if r < BOWL_R else 0.0
    return d + 0.0016 * math.exp(-((r - BOWL_R - 0.003) / 0.0035) ** 2)

# ---------------------------------------------------------------- the trail
# Each tier's rim has one notch cut into it, half as high as the step: a space of its own that the rabbits hop
# onto on their way up (table -> notch -> bottom tier -> notch -> middle tier -> notch -> top).
TH0 = -math.pi / 2                       # the front, towards the near player
def ring_r(t):
    return (R2 + R1) / 2 + 0.002 if t == 0 else ((R3 + R2) / 2 + 0.002 if t == 1 else 0.058)
NOTCH_IN = 0.05                          # a notch reaches this far into the tier
NOTCH_U = [5.95, 11.6, 17.3]             # where, as unwrapped angles from TH0 (the walls of tiers 0, 1, 2)
NOTCHES = [(k - 1, u) for k, u in enumerate(NOTCH_U)]   # (tier below, -1: the table; angle)
def notch_half(lower):
    return (CUP_R + 0.014) / WALL_R[lower + 1]
def nc(lower):
    return WALL_R[lower + 1] - 0.022
def nz(lower):
    return ((0.0 if lower < 0 else TIER_TOP[lower]) + TIER_TOP[lower + 1]) / 2

NOTCH_RR, NOTCH_SOFT = 0.02, 0.012    # rounded inner corners; how soft (worn) its sides are
def notch_mask(r, th):
    """(0..1: how far inside a notch, tier below): a rounded, worn cut with a slightly uneven outline"""
    best = (0.0, None)
    for lower, uc in NOTCHES:
        R_up = WALL_R[lower + 1]
        hw = notch_half(lower) * R_up
        sa = abs(wrap(th - TH0 - uc)) * R_up
        q = r - (R_up - NOTCH_IN)
        if sa > hw + 0.02 or q < -0.02 or r > R_up + 0.012:
            continue
        dx, dy = sa - (hw - NOTCH_RR), NOTCH_RR - q
        sd = math.hypot(max(dx, 0.0), max(dy, 0.0)) + min(max(dx, dy), 0.0) - NOTCH_RR
        sd += 0.0012 * noise.noise(Vector((sa * 90, q * 90, lower * 5.3)))
        m = sstep(NOTCH_SOFT, -NOTCH_SOFT, sd)
        if m > best[0]:
            best = (m, lower)
    return best

def notch_cut(z, r, th):
    """height z lowered into a notch here (a floor that dips a touch in the middle, where feet wear it)"""
    m, lower = notch_mask(r, th)
    if lower is None or m <= 0.0:
        return z
    return z - max(0.0, z - (nz(lower) - 0.0015 * m * m)) * m

def notch_fade(th, k):
    """0 at the notch in wall k, 1 away from it (the wall's wobble and grooves fade out there)"""
    for lower, uc in NOTCHES:
        if lower + 1 == k:
            return sstep(0.0, 0.25, abs(wrap(th - TH0 - uc)) - notch_half(lower))
    return 1.0

U1 = [6.55 + j * 0.5 for j in range(10)]         # spaces 2..11 round the bottom tier
U2 = [12.2 + j * 0.64 for j in range(8)]         # 13..20 round the middle tier
U3 = [18.2 + j * 0.85 for j in range(3)]         # 22..24 on top
# every space: (radius, unwrapped angle, height); 1, 12 and 21 are the notches
SPACES = [(nc(-1), NOTCH_U[0], nz(-1))] + [(ring_r(0), u, T1) for u in U1] + [(nc(0), NOTCH_U[1], nz(0))]     + [(ring_r(1), u, T2) for u in U2] + [(nc(1), NOTCH_U[2], nz(1))] + [(ring_r(2), u, T3) for u in U3]
assert len(SPACES) == PATH_LEN
U_FIN, U_TOP, R_TOPSPOT = 20.5, 21.0, 0.046

TRAIL = []
def leg(u0, r0, u1, r1, ease=True):
    n = max(2, int(abs(u1 - u0) * max(r0, r1) / 0.002 + abs(r1 - r0) / 0.002))
    for k in range(n):
        t = k / n
        e = t * t * (3 - 2 * t) if ease else t
        TRAIL.append((u0 + (u1 - u0) * t, r0 + (r1 - r0) * e))
leg(NOTCH_U[0], R1 + 0.045, NOTCH_U[0], nc(-1))              # from the start line into the first notch
leg(NOTCH_U[0], nc(-1), NOTCH_U[0], ring_r(0))               # up onto the bottom tier
leg(NOTCH_U[0], ring_r(0), NOTCH_U[1], ring_r(0), ease=False)
leg(NOTCH_U[1], ring_r(0), NOTCH_U[1], nc(0))
leg(NOTCH_U[1], nc(0), NOTCH_U[1], ring_r(1))
leg(NOTCH_U[1], ring_r(1), NOTCH_U[2], ring_r(1), ease=False)
leg(NOTCH_U[2], ring_r(1), NOTCH_U[2], nc(1))
leg(NOTCH_U[2], nc(1), NOTCH_U[2], ring_r(2))
leg(NOTCH_U[2], ring_r(2), U_FIN + 0.18, ring_r(2), ease=False)
leg(U_FIN + 0.18, ring_r(2), U_TOP, R_TOPSPOT)
TRAIL.append((U_TOP, R_TOPSPOT))

def surface_base(r, th):
    """the walking height here (no groove): a notch, a tier top or the table"""
    if r > R1:
        return 0.0
    t = tier_of(r)
    return notch_cut(TIER_TOP[t] + (bowl(r) if t == 2 else 0.0), r, th)

TP = [(r * math.cos(TH0 + u), r * math.sin(TH0 + u)) for u, r in TRAIL]
TZ = [surface_base(r, TH0 + u) for u, r in TRAIL]
CELL = 0.02
GRID = {}
for i, (x, y) in enumerate(TP):
    GRID.setdefault((int(x // CELL), int(y // CELL)), []).append(i)
def trail_near(x, y, z):
    """distance (in plan) to the nearest bit of trail at about this height"""
    cx, cy = int(x // CELL), int(y // CELL)
    best = 1.0
    for i in range(cx - 1, cx + 2):
        for j in range(cy - 1, cy + 2):
            for k in GRID.get((i, j), ()):
                if abs(TZ[k] - z) < 0.012:
                    d = (TP[k][0] - x) ** 2 + (TP[k][1] - y) ** 2
                    if d < best:
                        best = d
    return math.sqrt(best)
def groove(x, y, z):
    return GROOVE_D * sstep(0.021, 0.013, trail_near(x, y, z))

def surf_z(x, y):
    r = math.hypot(x, y)
    z0 = surface_base(r, math.atan2(y, x))
    return TOP_Z + z0 - groove(x, y, z0)

# extra profile rings and angles round the notches, so their soft edges come out smooth
PROFILE = list(PROFILE0)
for lower, uc in NOTCHES:
    R_up = WALL_R[lower + 1]
    for rt0 in (R_up - NOTCH_IN,):
        for e in [x * 0.0012 for x in range(-9, 10)]:
            rt = rt0 + e
            for i in range(len(PROFILE) - 1):
                a, b = PROFILE[i], PROFILE[i + 1]
                if a[0] < rt < b[0]:
                    u = (rt - a[0]) / (b[0] - a[0])
                    near = a if u < 0.5 else b
                    PROFILE.insert(i + 1, (rt, a[1] + (b[1] - a[1]) * u, near[2], near[3]))
                    break
ANG = [tau * s / 420 for s in range(420)]
for lower, uc in NOTCHES:
    R_up = WALL_R[lower + 1]
    span = notch_half(lower) + 0.016 / R_up
    a = TH0 + uc
    ANG = [x for x in ANG if abs(wrap(x - a)) > span]
    n = int(2 * span * R_up / 0.0015)
    ANG += [a - span + 2 * span * j / n for j in range(n + 1)]
ANG = sorted(x % tau for x in ANG)

def place(r, th, kind, k, zz):
    """profile point -> 3d: the walls wobbled and grooved, the notches cut in, the trail worn in"""
    if kind != 'top':
        w, g = wob(k, th)
        f = notch_fade(th, k)
        depth = 0.0045 * g * (1.0 if kind == 'edge' else sstep(-0.01, 0.03, zz - [0.0, T1, T2][k]) * 0.6 + 0.4)
        rr = r + (w - depth) * f
    else:
        rr = r
        for k2, R in enumerate(WALL_R):
            s = sstep(0.03, 0.0, abs(r - R))
            if s > 0:
                rr += wob(k2, th)[0] * s * notch_fade(th, k2)
        if tier_of(rr) == 2:
            zz += bowl(rr)
    m, _ = notch_mask(rr, th)
    zz = notch_cut(zz, rr, th)
    x, y = rr * math.cos(th), rr * math.sin(th)
    if kind == 'top' or m > 0.5:
        # no worn trail on a notch's sloping sides (it would flicker on and off with the height there)
        zz -= groove(x, y, zz) * (1 - sstep(0.0, 0.12, m) * sstep(1.0, 0.88, m))
    return Vector((x, y, TOP_Z + zz))

stump = Mesh()
NS = len(ANG)
centre = stump.bm.verts.new((0, 0, TOP_Z + T3 + bowl(0.0)))
grid = []
for (r, z, kind, k) in PROFILE[1:]:
    grid.append([stump.bm.verts.new(place(r, ANG[s], kind, k, z)) for s in range(NS)])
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

def space_point(i):
    r, u, z = SPACES[i - 1]
    th = TH0 + u
    return Vector((r * math.cos(th), r * math.sin(th), TOP_Z + z)), r, th

HOLES = []   # (centre, deep)
for i in range(1, PATH_LEN + 1):
    p, t, th = space_point(i)
    HOLES.append((p, i in TRAPS))
UP = Vector((0, 0, 1))

def near_hole(co, pad=0.0):
    for p, deep in HOLES:
        d = co - p
        if abs(d.z) < 0.006 and math.hypot(d.x, d.y) < CUP_R + pad:
            return True
    return False
bmesh.ops.delete(stump.bm, geom=[f for f in stump.bm.faces if any(near_hole(v.co) for v in f.verts)], context='FACES')
for v in [v for v in stump.bm.verts if v.is_boundary]:
    for p, deep in HOLES:
        d = v.co - p
        if abs(d.z) < 0.006 and math.hypot(d.x, d.y) < CUP_R + 0.01:
            v.co = Vector((p.x, p.y, 0)) + Vector((d.x, d.y, 0)).normalized() * CUP_R
            v.co.z = surf_z(v.co.x, v.co.y)
            break

def checker(co):
    """the finish line painted across the trail: 1 on a white square, 0 on a dark one, None off the line"""
    r = math.hypot(co.x, co.y)
    th = math.atan2(co.y, co.x)
    s = wrap(th - TH0 - U_FIN) * r
    a = r - ring_r(2) + 0.02
    if abs(s) > 0.0065 or not (0 <= a < 0.04) or co.z < TOP_Z + T3 - 0.01:
        return None
    return (int(a / 0.01) + (0 if s < 0 else 1)) % 2

def surf_col(co):
    r = math.hypot(co.x, co.y)
    th = math.atan2(co.y, co.x)
    z = co.z - TOP_Z
    n = noise.noise(Vector((co.x * 10, co.y * 10, co.z * 10)))
    t = tier_of(r)
    trail = sstep(0.021, 0.012, trail_near(co.x, co.y, z + GROOVE_D * 0.5))
    nm, nl = notch_mask(r, th)
    if nm > 0.02 and nz(nl) + 0.0025 < z < TIER_TOP[min(2, tier_of(r))] - 0.0025:
        # a notch's sloping sides: fresh-cut wood
        return mix(CUT, TOPW, 0.4 + 0.3 * n)
    if nm > 0.5 and z < TIER_TOP[min(2, tier_of(r))] - 0.004 and z > nz(nl) - 0.004:
        # the notch's floor: sawn wood, worn where the trail crosses it
        return mix(mix(TOPW, TOPW2, 0.5 + 0.5 * n), PATHC, trail * 0.8)
    w = wob(t, th)[0] * notch_fade(th, t)
    edge_d = WALL_R[t] + w - r                    # in from the rim
    on_top = abs(z - TIER_TOP[t] - (bowl(r) if t == 2 else 0.0)) < 0.0045
    if t < 2 and r < WALL_R[t + 1] + wob(t + 1, th)[0] * notch_fade(th, t + 1) + 0.0125:
        on_top = False          # the foot of the wall above
    if on_top and edge_d > 0.0055 and r <= R1:
        # sawn wood: heartwood, a pale sapwood ring, the thin inner bark, then the bark itself
        c = mix(TOPW, TOPW2, 0.5 + 0.5 * n)
        c = mix(c, SAP, sstep(0.03, 0.014, edge_d) * 0.85)
        c = mix(c, INNERB, sstep(0.0095, 0.0072, edge_d))
        if t == 2:
            c = mix(c, lin('#9a5a28'), sstep(BOWL_R, BOWL_R * 0.4, r) * 0.6)   # the acorn's hollow
        c = mix(c, PATHC, trail * 0.8)
        ch = checker(co)
        if ch is not None:
            c = lin('#fbf6ea') if ch else lin('#3a2416')
        return c
    # bark: rust with darker notches (also round the rims)
    k = min(range(3), key=lambda k2: abs(r - WALL_R[k2]))
    g = wob(k, th)[1] * notch_fade(th, k)
    if REAL:
        return mix(mix(BARKW, lin('#c4643a'), 0.35 + 0.25 * n), BARKW2, g * 0.8)
    return mix(BARKW, BARKW2, sstep(0.25, 0.6, g))

CUTL = stump.bm.faces.layers.int.new('cut')
for f in stump.bm.faces:
    f.normal_update()
    cut = None
    if True:
        c_ = f.calc_center_median()
        m, lower = notch_mask(math.hypot(c_.x, c_.y), math.atan2(c_.y, c_.x))
        if lower is not None and m > 0.02 and math.hypot(c_.x, c_.y) < WALL_R[lower + 1] - 0.0015 and c_.z > TOP_Z + nz(lower) - 0.003:
            cut = lower
    if cut is not None:
        # the notch's sides: fresh, sawn wood (with the end grain on it, not bark)
        f[CUTL] = 1
    if True:
        for l in f.loops:
            l[stump.col] = surf_col(l.vert.co)

def orient(fs, out_of):
    for f in fs:
        f.normal_update()
        if f.normal.dot(out_of(f)) < 0:
            f.normal_flip()

def pit(p, deep, seg=32):
    """a cup (a space) or a deep dark hole (a trap) cut into the trail"""
    base = p.z - GROOVE_D
    def ring(r, h):
        out = []
        for k in range(seg):
            x, y = p.x + math.cos(tau * k / seg) * r, p.y + math.sin(tau * k / seg) * r
            out.append(stump.bm.verts.new((x, y, surf_z(x, y) if h is None else base + h)))
        return out
    if deep:
        lv = [(CUP_R, None), (CUP_R * 0.97, -0.004), (CUP_R * 0.9, -0.02), (CUP_R * 0.8, -0.045)]
    else:
        lv = [(CUP_R, None), (CUP_R * 0.96, -0.0025), (CUP_R * 0.82, -0.0045), (CUP_R * 0.55, -0.005)]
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
        col = lambda co: mix(lin('#5a2a14'), HOLE, sstep(-0.002, -0.016, co.z - base))
    else:
        col = lambda co: lin('#6b3e1f') if math.hypot(co.x - p.x, co.y - p.y) > CUP_R * 0.9 else lin('#fff1cf')   # a cream cup with a dark rim
        if REAL:
            col = lambda co: mix(lin('#b97a40'), lin('#93582a'), sstep(-0.001, -0.005, co.z - base))
    stump.paint([v for r in rings for v in r], col)

for p, deep in HOLES:
    pit(p, deep)

# ---------------------------------------------------------------- the stump: wood tops / bark walls (own textures)
for f in stump.bm.faces:
    f.normal_update()
uv = stump.bm.loops.layers.uv.new('UVMap')
for f in stump.bm.faces:
    if f.normal.z > 0.6 or f[CUTL]:
        # one end-grain texture over the whole stump, centred on its heart
        for l in f.loops:
            l[uv].uv = (l.vert.co.x / 0.68 + 0.5, l.vert.co.y / 0.68 + 0.5)
    else:
        us = [math.atan2(l.vert.co.y, l.vert.co.x) for l in f.loops]
        if max(us) - min(us) > math.pi:
            us = [u + tau if u < 0 else u for u in us]
        for l, u in zip(f.loops, us):
            l[uv].uv = (u * 0.25 * 7.0, (l.vert.co.z - TOP_Z) * 7.0)
stump.smooth()
tops = Mesh.__new__(Mesh)
tops.bm = stump.bm.copy()
tops.col = tops.bm.loops.layers.float_color['Col']
TCUT = tops.bm.faces.layers.int['cut']
bmesh.ops.delete(tops.bm, geom=[f for f in tops.bm.faces if f.normal.z <= 0.6 and not f[TCUT]], context='FACES')
bmesh.ops.delete(stump.bm, geom=[f for f in stump.bm.faces if f.normal.z > 0.6 or f[CUTL]], context='FACES')

# ---------------------------------------------------------------- deco: start flag, finish arch, moss, ferns, grass, mushrooms
deco = Mesh()
def quad(pts, c):
    vs = [deco.bm.verts.new(Vector(p)) for p in pts]
    deco.bm.faces.new(vs)
    deco.paint(vs, c)
def at_foot(u, out=0.0):
    th = TH0 + u
    w, _ = wob(0, th)
    r = R1 + w * notch_fade(th, 0) + 0.012 + out
    return Vector((r * math.cos(th), r * math.sin(th), TOP_Z)), Vector((math.cos(th), math.sin(th), 0))

# the start: a line of white pebbles right in front of the first notch, a little post with a coral flag at its end
th_s = TH0 + NOTCH_U[0]
for j in range(-4, 5):
    a = th_s + j * 0.0105
    deco.ball(Vector(((R1 + 0.034) * math.cos(a), (R1 + 0.034) * math.sin(a), TOP_Z + 0.0012)), 0.0034, lin('#f4efe3') if j % 2 else lin('#e3dccb'), scale=(1, 1, 0.45), seg=10)
th_f = th_s - 0.075
fp = Vector(((R1 + 0.036) * math.cos(th_f), (R1 + 0.036) * math.sin(th_f), TOP_Z))
deco.cyl(fp, 0.0028, 0.095, lin('#8a5a34'), r2=0.0022, seg=10)
deco.ball(fp + Vector((0, 0, 0.095)), 0.0045, lin('#f4c430'), seg=10)
quad([fp + Vector(v) for v in ((0.002, 0, 0.09), (0.002, 0, 0.06), (0.04, 0.012, 0.075))], lin('#ef6a4c'))

# the finish: two twig posts across the trail with a chequered banner, just past the last space
th_n = TH0 + U_FIN
radial = Vector((math.cos(th_n), math.sin(th_n), 0))
posts = []
for rr_ in (ring_r(2) - 0.027, ring_r(2) + 0.027):
    b = radial * rr_ + Vector((0, 0, TOP_Z + T3 - 0.001))
    posts.append(b)
    lean = -radial * 0.003 if rr_ > ring_r(2) else radial * 0.003
    deco.tube([b, b + Vector((0, 0, 0.04)) + lean * 0.6, b + Vector((0, 0, 0.074)) + lean], [0.0028, 0.0024, 0.002], lin('#7a5232'), seg=8)
    deco.ball(b + Vector((0, 0, 0.075)) + lean, 0.0034, lin('#f4c430'), seg=10)
NB = 8
for i in range(NB):
    for j in range(2):
        def P(ii, jj):
            u = ii / NB
            p = posts[0].lerp(posts[1], u)
            sag = 0.004 * math.sin(math.pi * u)
            return p + Vector((0, 0, 0.068 - jj * 0.0075 - sag))
        c = lin('#fbf6ea') if (i + j) % 2 else lin('#2c1c12')
        quad([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], c)

# moss round the acorn's hollow (leaving the finish side open)
MOSS_C = [lin('#4e7a2c'), lin('#638f35'), lin('#7ea543'), lin('#3f6a26')]
mr = random.Random(5)
MOSS_T = [(lin('#3f9a3a'), lin('#7fd35e')), (lin('#4aa63d'), lin('#94e06a')), (lin('#358a34'), lin('#6cc455'))]
def carpet(p, nrm, r, step=None):
    """cartoon moss: a little clump of soft round blobs, half sunk into what they grow on"""
    nrm = nrm.normalized()
    M = nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    for k in range(max(3, int(r / 0.004))):
        a, d = mr.uniform(0, tau), r * math.sqrt(mr.random()) * 0.75
        br = max(0.0045, r * mr.uniform(0.45, 0.7))
        c = p + M @ Vector((math.cos(a) * d, math.sin(a) * d, 0)) - nrm * br * 0.25
        lo, hi = MOSS_T[mr.randrange(3)]
        vs = deco.ball(c, br, lo, scale=(1, 1, 0.65), m=M, seg=12)
        deco.paint(vs, lambda co, c=c, br=br, lo=lo, hi=hi: mix(lo, hi, sstep(-0.3 * br, 0.6 * br, (co - c).dot(nrm))))

def moss(p, r, n=None, **_):
    carpet(p, UP, r)
    for k in range(3):
        a = mr.uniform(0, tau)
        carpet(p + Vector((math.cos(a), math.sin(a), 0)) * r * mr.uniform(0.9, 1.3), UP, r * mr.uniform(0.2, 0.35))
for k in range(22):
    a = tau * k / 22 + mr.uniform(-0.05, 0.05)
    if abs(wrap(a - (TH0 + U_TOP))) < 0.55:
        continue
    rr_ = BOWL_R + 0.005 + mr.uniform(-0.001, 0.003)
    p = Vector((rr_ * math.cos(a), rr_ * math.sin(a), TOP_Z + T3 + bowl(rr_)))
    carpet(p, UP, mr.uniform(0.0065, 0.0085))
for k in range(5):
    a = TH0 + U_TOP + 0.9 + k * 0.85
    rr_ = BOWL_R + 0.008
    deco.ball(Vector((rr_ * math.cos(a), rr_ * math.sin(a), TOP_Z + T3 + 0.004)), 0.0022, lin('#fbf6ee'), seg=8)

# round the foot: moss cushions, grass tufts and little brown mushrooms (none on the trail)
def tuft(u, out_, n=7, hmax=0.032):
    """a cartoon grass tuft: a few wide, pointed blades fanning out"""
    base, out = at_foot(u, out_)
    side = Vector((-out.y, out.x, 0))
    for k in range(n):
        a = (k - (n - 1) / 2) * 0.42 + mr.uniform(-0.1, 0.1)
        d = (out * math.cos(a) + side * math.sin(a)).normalized()
        sd = d.cross(UP).normalized()
        h = hmax * mr.uniform(0.6, 1.0)
        b = base + side * (k - (n - 1) / 2) * 0.0015
        mid = b + UP * h * 0.55 + d * h * 0.15
        tip = b + UP * h + d * h * 0.4
        w = 0.0024
        vs = [deco.bm.verts.new(v) for v in (b - sd * w, b + sd * w, mid + sd * w * 0.7, tip, mid - sd * w * 0.7)]
        deco.bm.faces.new(vs)
        deco.paint(vs, lambda co, b=b, h=h: mix(lin('#2f8a34'), lin('#8fe070'), (co.z - b.z) / h))
def shroom(p, h, cr, ax=None, kind='brown', stem_dir=None):
    """a cartoon mushroom: a soft stem and a round cap; the ones at the foot are red toadstools with white dots,
    the ones on the bark have glossy orange caps"""
    ax = (ax or UP).normalized()
    sdir = (stem_dir or ax).normalized()
    top = p + sdir * h * 0.55 + ax * h * 0.5
    mid = p + sdir * h * 0.6
    pts = [p * (1 - t) ** 2 + mid * 2 * t * (1 - t) + top * t * t for t in (0, 0.33, 0.66, 1.0)]
    sr = cr * (0.3 if kind == 'brown' else 0.2)
    deco.tube(pts, [sr * 1.15, sr, sr * 0.9, sr * 0.85], lin('#fff6e8') if kind == 'brown' else lin('#f3d9a8'), seg=10)
    M = ax.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    if kind == 'brown':
        lo, hi = lin('#c9302a'), lin('#f0574a')
    else:
        lo, hi = lin('#e07a1e'), lin('#ffb04a')
    c = top - ax * cr * 0.1
    vs = deco.ball(c, cr, lo, scale=(1, 1, 0.62 if kind == 'brown' else 0.5), m=M, seg=18)
    deco.paint(vs, lambda co: lin('#fbe9c8') if (co - c).dot(ax) < -cr * 0.05 else mix(lo, hi, sstep(0, cr * 0.6, (co - c).dot(ax))))
    if kind == 'brown':
        for k in range(6):
            a, el = tau * k / 6 + mr.uniform(-0.3, 0.3), mr.uniform(0.45, 1.2)
            q = c + M @ Vector((math.cos(a) * math.cos(el) * cr, math.sin(a) * math.cos(el) * cr, math.sin(el) * cr * 0.62))
            deco.ball(q, cr * mr.uniform(0.13, 0.19), lin('#ffffff'), scale=(1, 1, 0.5), m=(q - c).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4(), seg=8)
def carpet_r(p, nrm, r, step=0.0016):
    """a moss carpet like on a forest stone: a thin dark mat sunk into the surface, densely covered with fine
    star-like sprigs (mostly fresh green, here and there rusty or dry), with a ragged edge"""
    nrm = nrm.normalized()
    M = nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    seed = mr.uniform(0, 100)
    edge = lambda ang: 1 + 0.32 * noise.noise(Vector((math.cos(ang) * 1.3 + seed, math.sin(ang) * 1.3, seed)))
    H_ = r * 0.16
    c = p - nrm * H_ * 0.7
    vs = deco.ball(c, r, MOSS_C[0], scale=(1, 1, 0.16), m=M, seg=16)
    Mi = M.inverted()
    for v in vs:
        l = Mi @ (v.co - c)
        ang = math.atan2(l.y, l.x)
        e = edge(ang)
        v.co = c + M @ Vector((l.x * e, l.y * e, l.z))
    deco.paint(vs, lambda co: mix(mix(lin('#2f5a1e'), lin('#4f8a2c'), max(0.0, noise.noise(co * 4000)) * 1.2), lin('#5e4a26'), max(0.0, noise.noise(co * 700 + Vector((seed, 0, 0)))) * 0.6))
    n = int(math.pi * r * r / (step * step))
    for k in range(n):
        d = r * math.sqrt(mr.random())
        ang = mr.uniform(0, tau)
        re_ = r * edge(ang)
        if d > re_ * 0.97:
            continue
        hgt = H_ * math.sqrt(max(0.0, 1 - (d / re_) ** 2)) - H_ * 0.7
        base = c + nrm * H_ * 0.7 + M @ Vector((math.cos(ang) * d, math.sin(ang) * d, 0)) + nrm * hgt * 0.9
        L = mr.uniform(0.0012, 0.0024) * (0.6 + 0.4 * (1 - d / re_))
        dirv = (nrm + M @ Vector((mr.gauss(0, 0.5), mr.gauss(0, 0.5), 0))).normalized()
        tip = base + dirv * L
        side = dirv.orthogonal().normalized()
        side2 = dirv.cross(side)
        w = 0.0004
        roll = mr.uniform(0, tau)
        ring = [deco.bm.verts.new(base + (side * math.cos(roll + i * tau / 3) + side2 * math.sin(roll + i * tau / 3)) * w) for i in range(3)]
        t = deco.bm.verts.new(tip)
        for i in range(3):
            deco.bm.faces.new((ring[i], ring[(i + 1) % 3], t))
        q = mr.random()
        if q < 0.1:
            lo, hi = lin('#5a3418'), lin('#a8642e')          # rusty, like old sprigs
        elif q < 0.2:
            lo, hi = lin('#6b6a3a'), lin('#c4bd84')          # dry and pale
        else:
            g = mr.random()
            lo, hi = mix(lin('#1f4a15'), lin('#2f5e1c'), g), mix(lin('#4f9a2c'), lin('#8cc447'), g)
        deco.paint(ring + [t], lambda co, b0=base, L0=L, lo=lo, hi=hi: mix(lo, hi, (co - b0).length / L0))

def tuft_r(u, out_, n=26, hmax=0.034):
    """a grass tuft: thin tapering blades that arch out and over, a few dry straw-coloured ones among them"""
    base, out = at_foot(u, out_)
    side = Vector((-out.y, out.x, 0))
    for k in range(n):
        a = mr.gauss(0, 0.7)
        d = (out * math.cos(a) + side * math.sin(a)).normalized()
        b = base + side * mr.gauss(0, 0.002) + out * mr.gauss(0, 0.0015)
        h = hmax * mr.uniform(0.45, 1.0)
        bend = mr.uniform(0.25, 0.8)
        w = mr.uniform(0.0007, 0.0012)
        dry = mr.random() < 0.18
        S = 5
        pts = [b + UP * (h * t) + d * (h * bend * t * t) - UP * (h * bend * 0.35 * t ** 3) for t in [i / S for i in range(S + 1)]]
        vs_all = []
        prev = None
        for i, q in enumerate(pts):
            ww = w * (1 - i / S) ** 0.8
            sdv = d.cross(UP).normalized() if d.cross(UP).length > 1e-6 else side
            pair = (deco.bm.verts.new(q - sdv * ww), deco.bm.verts.new(q + sdv * ww)) if i < S else (deco.bm.verts.new(q),)
            if prev:
                deco.bm.faces.new((*prev, *reversed(pair)) if len(pair) == 2 else (*prev, pair[0]))
            prev = pair
            vs_all += pair
        lo, hi = (lin('#8a7a3e'), lin('#d8c77e')) if dry else (lin('#2e5418'), mix(lin('#6fa23a'), lin('#a8cc5c'), mr.random()))
        deco.paint(vs_all, lambda co, b0=b, h0=h, lo=lo, hi=hi: mix(lo, hi, (co - b0).length / h0))
def shroom_r(p, h, cr, ax=None, kind='brown', stem_dir=None):
    """a mushroom: a curving stem (slimmer at the top), a domed cap with a soft hump, a rolled-in rim and gills underneath"""
    ax = (ax or UP).normalized()
    sdir = (stem_dir or ax).normalized()
    if kind == 'brown':
        cap_mid, cap_rim, cap_top, gill, st_lo, st_hi = lin('#7a4a28'), lin('#c79a64'), lin('#4f2e18'), lin('#e9dcc0'), lin('#cdbb9a'), lin('#f2ead8')
    else:   # the orange cluster mushrooms on the bark: glossy honey caps, dark velvety stems
        cap_mid, cap_rim, cap_top, gill, st_lo, st_hi = lin('#d0802c'), lin('#f2c070'), lin('#9a4e18'), lin('#f3dfae'), lin('#2a170c'), lin('#c99a5a')
    # the stem: from its foot along sdir, curving round into the cap's axis
    S = 6
    top = p + sdir * h * 0.55 + ax * h * 0.5
    pts = []
    for i in range(S + 1):
        t = i / S
        pts.append(p * (1 - t) ** 2 + (p + sdir * h * 0.6) * 2 * t * (1 - t) + top * t * t)
    sr = cr * (0.22 if kind == 'brown' else 0.14)
    deco.tube(pts, [sr * (1.25 - 0.4 * i / S) for i in range(S + 1)], st_lo, seg=10)
    tv = deco.bm.verts[-(S + 1) * 10:]
    deco.paint(list(tv), lambda co: mix(st_lo, st_hi, sstep(0, (top - p).length, (co - p).length)))
    # the cap, revolved round ax
    M = ax.to_track_quat('Z', 'Y').to_matrix()
    hc = cr * (0.62 if kind == 'brown' else 0.45)
    prof = [(0.0, hc), (0.25, hc * 0.97), (0.5, hc * 0.85), (0.72, hc * 0.62), (0.88, hc * 0.36), (0.98, hc * 0.12), (1.0, -hc * 0.02),
            (0.95, -hc * 0.1), (0.88, -hc * 0.06), (0.6, hc * 0.06), (0.3, hc * 0.14), (0.16, hc * 0.18)]
    SEG = 28
    rings = []
    for j, (rf, z) in enumerate(prof):
        ring = []
        for k in range(SEG):
            a = tau * k / SEG
            wob_ = 1 + 0.05 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, cr * 400)))
            zz = z
            if j >= 8:   # the gills: thin radial folds under the cap
                zz += -hc * 0.07 * abs(math.sin(a * SEG / 2 * 1.0))
            if j == 0:
                zz += hc * 0.05   # a soft hump in the middle
            ring.append(deco.bm.verts.new(top + M @ Vector((math.cos(a) * rf * cr * wob_, math.sin(a) * rf * cr * wob_, zz))))
        rings.append(ring)
    fs = []
    for j in range(len(rings) - 1):
        for k in range(SEG):
            fs.append(deco.bm.faces.new((rings[j][k], rings[j][(k + 1) % SEG], rings[j + 1][(k + 1) % SEG], rings[j + 1][k])))
    c_top = deco.bm.verts.new(top + M @ Vector((0, 0, hc * 1.05)))
    for k in range(SEG):
        fs.append(deco.bm.faces.new((c_top, rings[0][(k + 1) % SEG], rings[0][k])))
    bmesh.ops.recalc_face_normals(deco.bm, faces=fs)
    allv = [v for r_ in rings for v in r_] + [c_top]
    def ccol(co):
        l = M.transposed() @ (co - top)
        rr_ = math.hypot(l.x, l.y) / cr
        if l.z < hc * 0.0 and rr_ < 0.93:
            return mix(gill, mix(gill, cap_mid, 0.25), rr_)
        c = mix(cap_top, cap_mid, sstep(0.0, 0.55, rr_))
        c = mix(c, cap_rim, sstep(0.6, 1.0, rr_))
        return mix(c, cap_top, max(0.0, noise.noise(co * 2500)) * 0.25)
    deco.paint(allv, ccol)
if REAL:
    carpet, tuft, shroom = carpet_r, tuft_r, shroom_r
for u in (0.6, 1.5, 2.4, 3.2, 4.05):
    # a band of moss hugging the stump's foot, creeping a little up the flare
    for j in range(-3, 4):
        base, out = at_foot(u + j * 0.055 + mr.uniform(-0.015, 0.015), mr.uniform(0.008, 0.013))
        carpet(base + UP * 0.001, UP + out * 0.2, mr.uniform(0.012, 0.017) * (1 - abs(j) * 0.1))
for u, o in ((0.35, 0.0), (1.8, 0.004), (2.2, -0.002), (3.55, 0.002), (4.6, 0.0), (6.7, 0.003), (1.0, 0.006), (2.6, 0.004), (5.35, 0.002), (6.1, 0.005)):
    tuft(u, o)
for u, o, hs in ((1.3, 0.004, 1.0), (1.36, 0.016, 0.7), (3.8, 0.006, 1.1), (3.86, -0.002, 0.8), (3.9, 0.014, 0.6)):
    base, out = at_foot(u, o)
    shroom(base, 0.012 * hs, 0.0075 * hs)
# clusters of orange mushrooms growing out of the bark, stacked up the wall like on an old stump
for k, u0, n in ((0, 0.85, 18), (1, 4.35, 14), (0, 4.75, 12), (2, 3.0, 9)):
    th = TH0 + u0
    if notch_fade(th, k) < 0.95:
        continue
    ht = [T1, T2 - T1, T3 - T2][k]
    for j in range(n):
        a = th + mr.gauss(0, 0.06) * (R1 / WALL_R[k])
        zf = mr.uniform(0.08, 0.78)
        z = TOP_Z + [0.0, T1, T2][k] + zf * ht
        o = Vector((math.cos(a), math.sin(a), 0))
        rw = WALL_R[k] + wob(k, a)[0] - 0.002
        cr = mr.uniform(0.0045, 0.0085) * (1.15 - zf * 0.4)
        shroom(Vector((rw * math.cos(a), rw * math.sin(a), z)), cr * mr.uniform(1.3, 2.0), cr,
               ax=(UP + o * 0.25 + Vector((mr.gauss(0, 0.12), mr.gauss(0, 0.12), 0))), kind='orange', stem_dir=(o + UP * 0.25))
# more moss: further patches at the foot and on the bark
for u in (5.0, 5.75, 6.55):
    for j in range(-2, 3):
        base, out = at_foot(u + j * 0.055 + mr.uniform(-0.015, 0.015), mr.uniform(0.008, 0.013))
        carpet(base + UP * 0.001, UP + out * 0.2, mr.uniform(0.011, 0.016) * (1 - abs(j) * 0.1))
# moss creeping up the bark of the tiers here and there
for k, u0 in ((0, 1.9), (0, 3.4), (1, 2.3), (1, 3.9), (2, 2.0), (0, 0.95), (0, 5.3), (1, 1.2), (1, 5.6), (2, 4.6), (2, 0.9)):
    th = TH0 + u0
    if notch_fade(th, k) < 0.95:
        continue
    for j in range(8):
        # a streak growing up from the tier's foot, thinning out upwards
        a = th + mr.gauss(0, 0.025) * (R1 / WALL_R[k])
        u = j / 8 * 0.7 + mr.uniform(0, 0.04)
        z = u * ([T1, T2 - T1, T3 - T2][k]) + [0.0, T1, T2][k]
        rr_ = WALL_R[k] + wob(k, a)[0] + 0.006 * (1 - u) ** 2 - 0.0006     # in the bark (it leans out towards the foot)
        carpet(Vector((rr_ * math.cos(a), rr_ * math.sin(a), TOP_Z + z)), Vector((math.cos(a), math.sin(a), 0.25)), mr.uniform(0.007, 0.011) * (1 - u * 0.5), 0.0012)
deco.smooth()

def space_out(i):
    """where a rabbit stands on space i: in the cup, or on the lid of a hole"""
    p, t, th = space_point(i)
    return p + Vector((0, 0, -GROOVE_D + (0.0065 if i in TRAPS else -0.0045)))


# ---------------------------------------------------------------- loose bark lid (origin at the hole's centre)
lid = Mesh()
# a little sawn wood slice: end grain on top (uneven rings, dry checks, the pith a bit off centre), a rough furrowed bark rim
rr = 0.0235
SEG, NR = (64, 44) if REAL else (40, 12)
PITH = Vector((0.003, -0.002, 0))
def lid_out(a):
    return rr * (1 + 0.05 * math.sin(a * 5 + 1) + 0.025 * math.sin(a * 11) + 0.012 * noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, 1.7))))
def lid_crack(x, y):
    return lid_crack_old(x, y) if REAL else 0.0
def lid_crack_old(x, y):
    a = math.atan2(y, x)
    r = math.hypot(x, y) / rr
    best = 0.0
    for ca, ln in ((0.6, 0.55), (2.4, 0.4), (3.9, 0.7), (5.2, 0.3)):
        d = abs(wrap(a - ca - 0.08 * math.sin(r * 9))) * r * rr
        w = 0.00045 * sstep(1 - ln, 1.0, r)
        if w > 0:
            best = max(best, sstep(w, w * 0.3, d))
    return best
def lid_top(x, y):
    r = (Vector((x, y, 0)) - PITH).length
    curl = 0.0015 * (x / rr) ** 2
    return 0.0045 + curl - 0.0005 * lid_crack(x, y)
def lid_col_top(co):
    r = (Vector((co.x, co.y, 0)) - PITH).length
    f = (r / 0.0055) % 1.0
    return lin('#d9a05a') if f > 0.8 else lin('#f6d79b')
def lid_col_top_r(co):
    r = (Vector((co.x, co.y, 0)) - PITH).length
    ring = r / 0.0016 + 0.25 * noise.noise(Vector((co.x * 120, co.y * 120, 0.3)))
    f = ring - math.floor(ring)
    late = max(0.0, 1 - abs(f - 0.85) / 0.15)
    c = mix(mix(lin('#d4a46c'), lin('#b98450'), f), lin('#7a4a26'), late * 0.8)
    c = mix(c, lin('#8a5a34'), sstep(0.7, 1.0, math.hypot(co.x, co.y) / lid_out(math.atan2(co.y, co.x))))   # sapwood darkening at the rim
    c = mix(c, lin('#2a160a'), lid_crack(co.x, co.y))
    return mix(c, lin('#5a3418'), sstep(0.0012, 0.0, r) * 0.8)
if REAL:
    lid_col_top = lid_col_top_r
grid = []
for i in range(NR + 1):
    t = (i / NR) ** 0.8
    row = []
    for k in range(SEG):
        a = tau * k / SEG
        R = lid_out(a) * (0.86 * t)        # the wood face; the bark rim follows
        x, y = math.cos(a) * R, math.sin(a) * R
        row.append(lid.bm.verts.new((x, y, lid_top(x, y))))
    grid.append(row)
# bark: a raised, furrowed collar round the wood, then down its side
def bark_r(a, z):
    fur = 0.5 + 0.5 * math.sin(a * 23 + 3 * noise.noise(Vector((math.cos(a) * 4, math.sin(a) * 4, z * 400))))
    return fur
rims = []
for zi, (rf, zz) in enumerate(((0.9, None), (0.97, 0.0062), (1.0, 0.0052), (1.02, 0.0025), (0.99, 0.0003))):
    row = []
    for k in range(SEG):
        a = tau * k / SEG
        f = bark_r(a, zi * 0.002)
        R = lid_out(a) * rf * (1 + (0.035 * f if zi > 0 else 0))
        x, y = math.cos(a) * R, math.sin(a) * R
        z = lid_top(x, y) + 0.0002 if zz is None else zz + 0.0015 * (x / rr) ** 2 + 0.0004 * f
        row.append(lid.bm.verts.new((x, y, z)))
    rims.append(row)
c0 = lid.bm.verts.new((PITH.x * 0.2, PITH.y * 0.2, lid_top(0, 0)))
rows = grid[1:] + rims
fs = []
for k in range(SEG):
    fs.append(lid.bm.faces.new((c0, rows[0][k], rows[0][(k + 1) % SEG])))
for i in range(len(rows) - 1):
    for k in range(SEG):
        fs.append(lid.bm.faces.new((rows[i][k], rows[i + 1][k], rows[i + 1][(k + 1) % SEG], rows[i][(k + 1) % SEG])))
fs.append(lid.bm.faces.new(list(reversed(rows[-1]))))
for v in grid[0]:
    lid.bm.verts.remove(v)
bmesh.ops.recalc_face_normals(lid.bm, faces=[f for f in lid.bm.faces if f.is_valid])
wood_vs = set(v for row in grid[1:] for v in row) | {c0}
rim0 = set(rims[0])
for f in lid.bm.faces:
    for l in f.loops:
        co = l.vert.co
        if l.vert in wood_vs:
            l[lid.col] = lid_col_top(co)
        elif l.vert in rim0:
            l[lid.col] = mix(lin('#6e4426'), lin('#3a2414'), 0.5) if REAL else lin('#6b3a1c')        # the dark line where the bark starts
        else:
            if REAL:
                fur = bark_r(math.atan2(co.y, co.x), co.z)
                l[lid.col] = mix(mix(lin('#5a3c26'), lin('#24160c'), fur), lin('#7a6a4a'), max(0.0, noise.noise(co * 900)) * 0.35)
            else:
                l[lid.col] = lin('#5e3218') if math.sin(math.atan2(co.y, co.x) * 12) > 0.6 else lin('#a0643a')
lid.smooth()

# ---------------------------------------------------------------- acorn (origin at its foot, on the axis)
# a real acorn's shape in gold: an egg-shaped nut with a little dark point, a cup of many small overlapping
# scales in a spiral, a short woody stalk, and an oak leaf (lobed, with its veins) on the stalk
acorn = Mesh()        # the golden nut (metallic in the game)
cupm = Mesh()         # the cup and stalk (rough wood)
leaf = Mesh()         # the oak leaf (double-sided)
NUT_Z0, NUT_H, NUT_R = 0.005, 0.049, 0.0228
def nut_r(u):
    if u <= 0.68:
        return NUT_R * math.sin(math.pi / 2 * u / 0.68) ** 0.72
    return NUT_R * math.cos(math.pi / 2 * (u - 0.68) / 0.32) ** 0.45
SEG, NR = 48, 44
rings = []
for i in range(1, NR):
    u = i / NR
    z = NUT_Z0 + NUT_H * u
    rr = nut_r(u)
    rings.append([acorn.bm.verts.new((math.cos(tau * k / SEG) * rr, math.sin(tau * k / SEG) * rr, z)) for k in range(SEG)])
tip = acorn.bm.verts.new((0, 0, NUT_Z0))
topc = acorn.bm.verts.new((0, 0, NUT_Z0 + NUT_H))
fs = []
for k in range(SEG):
    fs.append(acorn.bm.faces.new((tip, rings[0][(k + 1) % SEG], rings[0][k])))
    fs.append(acorn.bm.faces.new((topc, rings[-1][k], rings[-1][(k + 1) % SEG])))
for i in range(len(rings) - 1):
    for k in range(SEG):
        fs.append(acorn.bm.faces.new((rings[i][k], rings[i][(k + 1) % SEG], rings[i + 1][(k + 1) % SEG], rings[i + 1][k])))
bmesh.ops.recalc_face_normals(acorn.bm, faces=fs)
def nut_col(co):
    u = (co.z - NUT_Z0) / NUT_H
    a = math.atan2(co.y, co.x)
    stripe = 0.5 + 0.5 * math.sin(a * 14 + 2.0 * noise.noise(Vector((co.x * 90, co.y * 90, co.z * 40))))
    c = mix(lin('#b9821f'), lin('#f2cf6a'), sstep(0.0, 0.75, u))
    c = mix(c, lin('#d9a53a'), stripe * 0.25)
    c = mix(c, lin('#fbe7a6'), sstep(0.7, 0.8, u) * 0.6)          # the pale band under the cup
    return mix(c, lin('#5a3a14'), sstep(0.09, 0.0, u))           # the darker point
acorn.paint(list(acorn.bm.verts), nut_col)
acorn.cyl((0, 0, NUT_Z0 - 0.0035), 0.0008, 0.0042, lin('#4a2e12'), r2=0.0019, seg=10)   # the little point
acorn.smooth()

CUP_Z, CUP_RIM, CUP_H = NUT_Z0 + NUT_H * 0.73, 0.0246, 0.0175
def cup_pt(v, a, out=0.0):
    """a point on the cup: v 0 at the rim, 1 at the top"""
    rr = CUP_RIM * math.cos(v * math.pi / 2 * 0.93) + out * math.cos(v * math.pi / 2)
    z = CUP_Z + CUP_H * math.sin(v * math.pi / 2) ** 0.9 + out * math.sin(v * math.pi / 2)
    return Vector((math.cos(a) * rr, math.sin(a) * rr, z))
crs = []
NCR = 14 if REAL else 30
for i in range(NCR):
    v = i / (NCR - 1)
    crs.append([cupm.bm.verts.new(cup_pt(v, tau * k / SEG)) for k in range(SEG)])
lip = [cupm.bm.verts.new(cup_pt(0, tau * k / SEG) * Vector((0.93, 0.93, 1)) + Vector((0, 0, -0.0012))) for k in range(SEG)]
fs = []
for k in range(SEG):
    fs.append(cupm.bm.faces.new((lip[k], lip[(k + 1) % SEG], crs[0][(k + 1) % SEG], crs[0][k])))
for i in range(len(crs) - 1):
    for k in range(SEG):
        fs.append(cupm.bm.faces.new((crs[i][k], crs[i][(k + 1) % SEG], crs[i + 1][(k + 1) % SEG], crs[i + 1][k])))
cc = cupm.bm.verts.new((0, 0, CUP_Z + CUP_H + 0.001))
for k in range(SEG):
    fs.append(cupm.bm.faces.new((crs[-1][k], crs[-1][(k + 1) % SEG], cc)))
bmesh.ops.recalc_face_normals(cupm.bm, faces=fs)
cupm.paint(list(cupm.bm.verts), lin('#5a3c20'))
def cup_toon(co):
    a = math.atan2(co.y, co.x)
    v = (co.z - CUP_Z) / CUP_H
    # a smooth cartoon cup: darker towards the stalk, a pale band at the rim and two painted rings
    c = mix(lin('#c08a4c'), lin('#7a4a24'), sstep(0.15, 0.9, v))
    for vr in (0.32, 0.6):
        c = mix(c, lin('#5e3818'), sstep(0.06, 0.02, abs(v - vr)))
    return c
if not REAL:
    cupm.paint(list(cupm.bm.verts), cup_toon)
# the scales: a spiral of small, pointed, overlapping scales, their tips towards the rim and a little paler
rnd = random.Random(9)
NSC = 230 if REAL else 0
for i in range(NSC):
    v = 0.03 + 0.9 * (i / NSC) ** 0.9
    a = i * 2.39996 + rnd.uniform(-0.05, 0.05)
    p = cup_pt(v, a, 0.0006)
    p2 = cup_pt(min(1, v + 0.02), a)
    down = (cup_pt(max(0, v - 0.02), a) - p2).normalized()          # along the surface towards the rim
    nrm = (p - Vector((0, 0, CUP_Z + 0.002))).normalized()
    side = nrm.cross(down).normalized()
    nrm = down.cross(side).normalized()
    M = Matrix((side, down, nrm)).transposed().to_4x4()
    sz = 0.0031 * (1 - 0.45 * v) * rnd.uniform(0.85, 1.1)
    vs = cupm.ball(p + down * sz * 0.5 + nrm * sz * 0.15 * (1 - v), sz, lin('#6e4a26'), scale=(0.72, 1.45, 0.3), m=M, seg=8)
    base_c = mix(lin('#5e3f20'), lin('#8a6236'), rnd.random())
    cupm.paint(vs, lambda co, p=p, down=down, sz=sz, base_c=base_c: mix(base_c, lin('#c09a62'), sstep(0.2, 1.4, (co - p).dot(down) / sz)))
# the stalk: short, thick, a little bent, a fresh cut at its end
STALK = [Vector((0, 0, CUP_Z + CUP_H - 0.001)), Vector((0.0008, 0.0, CUP_Z + CUP_H + 0.006)), Vector((0.0025, 0.0006, CUP_Z + CUP_H + 0.012)), Vector((0.0048, 0.0012, CUP_Z + CUP_H + 0.0155))]
cupm.tube(STALK, [0.0038, 0.0031, 0.0027, 0.0026], lin('#6b4a28'), seg=12)
cupm.ball(STALK[-1], 0.0024, lin('#c7a26a'), scale=(1, 1, 0.35), m=Matrix.Rotation(-0.6, 4, 'Y'), seg=10)
cupm.smooth()

# the oak leaf: lobed outline, a pale midrib and side veins, curving down from the stalk
LB = STALK[2]
L_LEN = 0.052
da = Vector((math.cos(0.55), math.sin(0.55), 0))
dside = Vector((-da.y, da.x, 0))
def rib(s):
    return LB + da * (0.004 + L_LEN * s) + Vector((0, 0, 0.012 * s - 0.024 * s * s))
def half_w(s):
    lobe = 0.62 + 0.38 * abs(math.cos(s * math.pi * 4.5 + 0.3))
    return 0.0125 * math.sin(math.pi * min(1, s ** 0.85)) ** 0.8 * lobe
NS_, NW_ = 60, 6
grid_ = []
for i in range(NS_ + 1):
    s = i / NS_
    row = []
    for j in range(-NW_, NW_ + 1):
        t = j / NW_
        w = half_w(s) * t
        fold = abs(w) * 0.32 - 0.0018 * math.sin(math.pi * abs(t))       # a gentle V and a soft wave
        row.append(leaf.bm.verts.new(rib(s) + dside * w + Vector((0, 0, fold + 0.0012 * math.sin(s * 19 + t * 3)))))
    grid_.append(row)
for i in range(NS_):
    for j in range(2 * NW_):
        leaf.bm.faces.new((grid_[i][j], grid_[i][j + 1], grid_[i + 1][j + 1], grid_[i + 1][j]))
VEINS = [0.14, 0.28, 0.42, 0.56, 0.7, 0.84]
def leaf_col(co):
    rel = co - LB
    s = max(0.0, min(1.0, (rel.dot(da) - 0.004) / L_LEN))
    t = abs(rel.dot(dside)) / max(1e-5, half_w(s) + 1e-4)
    c = mix(lin('#3f7a2c'), lin('#79ad45'), 0.35 + 0.4 * s + 0.15 * noise.noise(co * 300))
    c = mix(c, lin('#a8c86a'), 0.35 * t * t)                               # paler towards the edge
    vein = max(sstep(0.0035, 0.0012, abs(s - (v0 + 0.13 * t)) * L_LEN) for v0 in VEINS) * sstep(1.0, 0.6, t)
    c = mix(c, lin('#c9dd8e'), max(sstep(0.07, 0.02, t), vein * 0.8))     # the midrib and side veins
    return mix(c, lin('#8a6a30'), sstep(0.88, 1.0, s) * 0.5)               # a dry tip
leaf.paint(list(leaf.bm.verts), leaf_col)
leaf.tube([STALK[2], LB + da * 0.004 + Vector((0, 0, 0.0005))], [0.0011, 0.0009], lin('#6f8a3a'), seg=6)   # the leaf stalk
leaf.smooth()
ACORN_SINK = 0.033     # half the nut sits down in the stump, as if it were stuck there
capz = CUP_Z + CUP_H - 0.0145   # (the old name: the acorn's top sits at capz + 0.016)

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

# ---------------------------------------------------------------- the game's rabbit as a little rig, so it can come alive:
# a body, a head that looks about, eyes that blink, ears that twitch (each part built round its own pivot)
FUR, BELLY = lin('#eeeae4'), lin('#ffffff')
BLUSH, NOSE = lin('#f7a9b8'), lin('#e0728c')
NECK = Vector((0, -0.002, 0.026))
EYES = Vector((0, -0.0118, 0.0352))
EAR = [Vector((sx * 0.0036, -0.0022, 0.0408)) for sx in (-1, 1)]

def rig_part(build, pivot):
    m = Mesh()
    build(m)
    for v in m.bm.verts:
        v.co -= pivot
    m.smooth()
    return m

def rb_body(m):
    m.cyl((0, 0, 0), 0.016, 0.004, FUR, r2=0.0152, seg=28)
    m.cyl((0, 0, 0.004), 0.0152, 0.0012, FUR, r2=0.013, seg=28)
    m.ball((0, 0.003, 0.0172), 0.0116, FUR, scale=(1, 1.05, 1.08), seg=22)             # a round, soft body
    m.ball((0, -0.0058, 0.016), 0.0084, BELLY, scale=(0.82, 0.5, 1.05), seg=16)         # the paler belly
    for sx in (-1, 1):
        m.ball((sx * 0.0068, 0.0045, 0.0088), 0.0068, FUR, scale=(0.9, 1.2, 0.85), seg=14)   # haunches
        m.ball((sx * 0.0066, -0.0042, 0.0046), 0.0034, FUR, scale=(0.85, 1.9, 0.55), seg=12) # big hind feet
        m.ball((sx * 0.0066, -0.0098, 0.0038), 0.0016, BLUSH, scale=(1.1, 0.5, 0.7), seg=8)  # toe pads
        m.ball((sx * 0.0041, -0.0094, 0.0066), 0.0027, FUR, scale=(0.9, 1.3, 0.9), seg=10)   # front paws
    m.ball((0, 0.0142, 0.0118), 0.0042, BELLY, seg=12)                                  # tail puff
    m.ball((0.0015, 0.0168, 0.0128), 0.0028, BELLY, seg=10)
    m.ball((0, -0.001, 0.0255), 0.0072, FUR, scale=(1, 1, 0.8), seg=14)                 # neck ruff

def rb_head(m):
    m.ball((0, -0.004, 0.0338), 0.0098, FUR, scale=(1.06, 1.0, 0.95), seg=22)
    for sx in (-1, 1):
        m.ball((sx * 0.0043, -0.0104, 0.0305), 0.0043, BELLY, scale=(1, 0.9, 0.85), seg=14)  # cheeks
    m.ball((0, -0.0128, 0.0311), 0.0027, BELLY, seg=12)                                # muzzle
    m.ball((0, -0.0105, 0.0272), 0.0028, BELLY, scale=(1, 0.9, 0.7), seg=10)           # chin

def rb_face(m):
    m.ball((0, -0.0153, 0.0327), 0.0013, NOSE, scale=(1.35, 0.8, 0.9), seg=10)
    for sx in (-1, 1):
        m.ball((sx * 0.0064, -0.0126, 0.0303), 0.0017, BLUSH, scale=(1, 0.35, 0.7), seg=8)
        m.ball((sx * 0.0011, -0.0152, 0.0296), 0.0006, lin('#6b4a4a'), scale=(1.6, 0.6, 0.6), seg=6)  # the mouth

def rb_eyes(m):
    for sx in (-1, 1):
        m.ball((sx * 0.0048, -0.0117, 0.0352), 0.0021, lin('#1a1414'), scale=(0.9, 0.7, 1.15), seg=12)
        m.ball((sx * 0.0043, -0.0133, 0.0363), 0.0007, lin('#ffffff'), seg=8)          # the sparkle

def rb_ear(sx):
    def build(m):
        mm = Matrix.Translation(EAR[(sx + 1) // 2]) @ Matrix.Rotation(sx * 0.2, 4, 'Y') @ Matrix.Rotation(-0.1, 4, 'X')
        m.ball(mm @ Vector((0, 0.0005, 0.0098)), 0.0033, FUR, scale=(1, 0.55, 3.0), m=Matrix.Rotation(sx * 0.2, 4, 'Y') @ Matrix.Rotation(-0.1, 4, 'X'), seg=14)
        m.ball(mm @ Vector((0, -0.0012, 0.0098)), 0.002, BLUSH, scale=(1, 0.4, 2.6), m=Matrix.Rotation(sx * 0.2, 4, 'Y') @ Matrix.Rotation(-0.1, 4, 'X'), seg=10)
    return build

rig = {
    'hp_rb_body': rig_part(rb_body, Vector((0, 0, 0))),
    'hp_rb_head': rig_part(rb_head, NECK),
    'hp_rb_face': rig_part(rb_face, NECK),
    'hp_rb_eyes': rig_part(rb_eyes, EYES),
    'hp_rb_ear_l': rig_part(rb_ear(-1), EAR[0]),
    'hp_rb_ear_r': rig_part(rb_ear(1), EAR[1]),
}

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
for name, m in (('hp_table', table), ('hp_stump', stump), ('hp_tops', tops), ('hp_deco', deco), ('hp_lid', lid), ('hp_acorn', acorn), ('hp_acorn_cup', cupm), ('hp_acorn_leaf', leaf), ('hp_rabbit', rab), *rig.items()):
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
                          export_vertex_color='ACTIVE', export_normals=True,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                          export_draco_position_quantization=16, export_draco_normal_quantization=10,
                          export_draco_texcoord_quantization=12, export_draco_color_quantization=10)

def trail_xyz(i):
    u, r = TRAIL[i]
    th = TH0 + u
    return Vector((r * math.cos(th), r * math.sin(th), TOP_Z + TZ[i] - (GROOVE_D if TZ[i] > 0.001 else 0.0) + 0.0003))

def idx_of(u):
    return min(range(len(TRAIL)), key=lambda k: abs(TRAIL[k][0] - u))
def idx_near(p):
    return min(range(len(TRAIL)), key=lambda k: (trail_xyz(k) - p).length)
STOPS = [0] + [idx_near(space_point(i)[0]) for i in range(1, PATH_LEN + 1)] + [len(TRAIL) - 1]
assert STOPS == sorted(STOPS), STOPS

def cli(v):
    """blender (x, y, z) -> client (x, z, -y)"""
    return [round(v.x, 5), round(v.z, 5), round(-v.y, 5)]

LEGS = []
for k in range(PATH_LEN + 1):
    a, b = STOPS[k], STOPS[k + 1]
    pts = [trail_xyz(i) for i in list(range(a, b, 4)) + [b]]
    if k > 0:
        pts[0] = space_out(k)
    if k < PATH_LEN:
        pts[-1] = space_out(k + 1)
    LEGS.append([cli(p) for p in pts])

layout = {
    'topZ': TOP_Z,
    'stumpTop': round(TOP_Z + H, 5),
    'stumpR': R_STUMP,
    'spaces': [cli(space_out(i)) for i in range(1, PATH_LEN + 1)],
    'normals': [[0, 1, 0] for i in range(PATH_LEN)],
    'acorn': cli(Vector((0, 0, TOP_Z + T3 - ACORN_SINK))),
    'acornTop': round(TOP_Z + T3 - ACORN_SINK + capz + 0.016, 5),
    # where the winning rabbit stands: on the top, right against the acorn
    'topSpot': cli(trail_xyz(len(TRAIL) - 1)),
    # the trail from each space to the next (0: from the table, 24: to the acorn), for the rabbits to hop along
    'legs': LEGS,
    'traps': TRAPS,
    # the rabbit rig: the head's pivot on the body, the eyes' and ears' pivots on the head (client coordinates)
    'rabbitRig': {'head': cli(NECK), 'eyes': cli(EYES - NECK), 'earL': cli(EAR[0] - NECK), 'earR': cli(EAR[1] - NECK)},
    'tableW': TW,
}
with open(os.path.join(OUT_DIR, 'layout.json'), 'w') as f:
    json.dump(layout, f, indent=1)
bpy.ops.wm.save_mainfile()
print('HOPPEL', os.path.getsize(OUT), {o.name: len(o.data.vertices) for o in objs})
