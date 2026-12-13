# Stadtgold board: the lot buildings: one for every street (named
# <index>_<street>) and the four stations. assets/board.py (export) puts them on the board; run alone it renders
# previews of them.
#   blender --background --factory-startup --python assets/lots_preview.py -- <out_prefix> [name ...]
# writes <out_prefix>_<name>.png for every concept (or only the named ones).
# Units are the board's (assets/board.py): a lot is about 1.65 wide, the building stands on its back
# 1.2 (y 0.42 .. 1.62 from the street edge), a storey is 0.11. Street side = -y.
import bpy, bmesh, math, random, sys
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['C:/tmp/lp']
OUT = argv[0]
ONLY = set(argv[1:])
rng = random.Random(11)
FL = 0.11            # storey
LW, LD = 1.65, 1.62  # lot width, depth

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c) + (1.0,)
def jit(c, a=0.06):
    k = 1 + rng.uniform(-a, a); return (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), 1)

C = {k: lin(v) for k, v in dict(
    plasterW='#ece4d4', plasterY='#e9d8a6', plasterO='#e3b98f', plasterG='#c9d1c2', plasterR='#d9a08a', schoen='#f0d88a',
    stone='#d8ccb4', stone2='#bfb197', stoneD='#9d927e', granite='#7f7a74', sandst='#dcc79f', marble='#efece6',
    roofT='#8f4a33', roofS='#4e545c', copper='#5f9c86', zinc='#8e959c', white='#f4f1ea', cream='#efe6cf', dark='#2b3036',
    iron='#26292d', gold='#d4a640', brass='#b8893a', glass='#2e3d4a', glassL='#7896a8', lamp='#ffd38a', red='#b8262b',
    redD='#7c1c1f', green='#2f5d3a', greenD='#1f3d28', navy='#1d2b4c', wood='#6b4428', woodD='#3f2716', beige='#d8c5a3',
    asphalt='#3b3e43', walk='#b9b2a6', kerb='#8f8a80', cobble='#7d7468', grass='#5b8c3c', leaf='#3f6e2f', leaf2='#5d8a39',
    bark='#4a3424', rail='#7c7d80', sleeper='#5a4636', ballast='#8a8378', concrete='#a9a59d', water='#3d7fa8',
    canvasR='#a8262b', canvasG='#2c5a3c', canvasS='#e8e2d4', canvasN='#22314f', black='#151515', skin='#e8b894',
    trainW='#eceef0', trainR='#c8102e', trainG='#5d6670', brick='#9c4f37', steel='#5c6670', cityR='#d8202a',
).items()}

# ---------------------------------------------------------------- one bmesh per material
class B:
    def __init__(s, name):
        s.name = name; s.bm = bmesh.new(); s.col = s.bm.loops.layers.float_color.new('Col')
    def paint(s, vs, c):
        for f in {f for v in vs for f in v.link_faces}:
            for l in f.loops: l[s.col] = c
    def box(s, x, y, z, w, d, h, c, rz=0.0, rx=0.0):
        m = M[0] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Translation((0, 0, h / 2)) @ Matrix.Diagonal((w, d, h, 1))
        s.paint(bmesh.ops.create_cube(s.bm, size=1, matrix=m)['verts'], c)
    def cyl(s, x, y, z, r, h, c, seg=20, r2=None, rx=0.0, ry=0.0):
        m = M[0] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Translation((0, 0, h / 2))
        s.paint(bmesh.ops.create_cone(s.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=m)['verts'], c)
    def sph(s, x, y, z, r, c, sz=1.0, seg=12):
        m = M[0] @ Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sz, 1))
        s.paint(bmesh.ops.create_uvsphere(s.bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r, matrix=m)['verts'], c)
    def poly(s, pts, c):
        vs = [s.bm.verts.new(M[0] @ Vector(p)) for p in pts]; s.bm.faces.new(vs); s.paint(vs, c)
    def prism(s, base, top, c):
        """closed solid between two quads (4 pts each, same order): mansards, hip roofs, wedges"""
        vs = [s.bm.verts.new(M[0] @ Vector(p)) for p in base + top]
        for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            try: s.bm.faces.new([vs[i] for i in f])
            except ValueError: pass
        s.paint(vs, c)
    def done(s, mat):
        me = bpy.data.meshes.new(s.name); s.bm.normal_update(); s.bm.to_mesh(me); s.bm.free()
        o = bpy.data.objects.new(s.name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
        return o

M = [Matrix.Identity(4)]
KINDS = ('plaster', 'stone', 'roof', 'glass', 'lit', 'metal', 'paint', 'cloth', 'ground', 'cobble', 'leaf', 'glow')
b = {k: B('lp_' + k) for k in KINDS}
P, S, R, G, LIT, MT, PT, CL, GR, CB, LF, GW = (b[k] for k in KINDS)

class face:
    """draw in a facade's own frame: x along the wall, -y out of it, z up"""
    def __init__(s, x, y, rz=0.0, z=0.0): s.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z')
    def __enter__(s): s.old = M[0]; M[0] = M[0] @ s.m
    def __exit__(s, *a): M[0] = s.old

def gable(bb, x, y, z, w, d, h, c, rz=0.0, over=0.02):
    w2, d2 = w / 2 + over, d / 2 + over
    with face(x, y, rz, z):
        bb.prism([(-w2, -d2, 0), (w2, -d2, 0), (w2, -d2 + 0.001, 0), (-w2, -d2 + 0.001, 0)], [(-w2, -0.0005, h), (w2, -0.0005, h), (w2, 0.0005, h), (-w2, 0.0005, h)], c)
        bb.prism([(-w2, d2 - 0.001, 0), (w2, d2 - 0.001, 0), (w2, d2, 0), (-w2, d2, 0)], [(-w2, -0.0005, h), (w2, -0.0005, h), (w2, 0.0005, h), (-w2, 0.0005, h)], c)
        P.prism([(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, d / 2, 0), (-w / 2, d / 2, 0)], [(-w / 2, -0.001, h - 0.01), (w / 2, -0.001, h - 0.01), (w / 2, 0.001, h - 0.01), (-w / 2, 0.001, h - 0.01)], C['plasterW'])

def mansard(bb, x, y, z, w, d, h, ins, c, flat=None):
    bb.prism([(x - w / 2, y - d / 2, z), (x + w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z), (x - w / 2, y + d / 2, z)],
             [(x - w / 2 + ins, y - d / 2 + ins, z + h), (x + w / 2 - ins, y - d / 2 + ins, z + h), (x + w / 2 - ins, y + d / 2 - ins, z + h), (x - w / 2 + ins, y + d / 2 - ins, z + h)], c)
    if flat: S.box(x, y, z + h, w - 2 * ins + 0.01, d - 2 * ins + 0.01, 0.008, flat)

def hip(bb, x, y, z, w, d, h, c):
    k = min(w, d) / 2 - 0.002
    bb.prism([(x - w / 2, y - d / 2, z), (x + w / 2, y - d / 2, z), (x + w / 2, y + d / 2, z), (x - w / 2, y + d / 2, z)],
             [(x - w / 2 + k, y - d / 2 + k, z + h), (x + w / 2 - k, y - d / 2 + k, z + h), (x + w / 2 - k, y + d / 2 - k, z + h), (x - w / 2 + k, y + d / 2 - k, z + h)], c)

# ---------------------------------------------------------------- facade parts (inside a face frame)
def win(x, z, w, h, kind='plain', frame=None, lit=None, shut=None):
    """window at wall position x, sill height z: glass set back, frame, sill, lintel or pediment"""
    fr = frame or C['white']
    lit = rng.random() < 0.18 if lit is None else lit
    (LIT if lit else G).box(x, -0.0015, z, w, 0.002, h, C['lamp'] if lit else C['glass'])
    PT.box(x, -0.001, z + h / 2 - 0.002, 0.005, 0.004, 0.004 if False else h, fr) if False else None
    PT.box(x, -0.002, z, 0.006, 0.004, h, fr)                       # mullion
    PT.box(x, -0.002, z + h * 0.66, w, 0.004, 0.005, fr)              # transom
    for sx in (-1, 1): PT.box(x + sx * (w / 2 + 0.004), -0.002, z - 0.004, 0.008, 0.008, h + 0.008, fr)
    PT.box(x, -0.002, z + h, w + 0.016, 0.008, 0.008, fr)
    S.box(x, -0.012, z - 0.012, w + 0.026, 0.026, 0.01, C['stone'])   # sill
    if kind == 'ped':      # Gründerzeit: cornice cap + little pediment, console under the sill
        S.box(x, -0.01, z + h + 0.012, w + 0.03, 0.02, 0.008, C['stone'])
        with face(x, -0.012, 0, z + h + 0.02):
            S.prism([(-w / 2 - 0.016, -0.008, 0), (w / 2 + 0.016, -0.008, 0), (w / 2 + 0.016, 0.008, 0), (-w / 2 - 0.016, 0.008, 0)],
                    [(-0.002, -0.008, 0.022), (0.002, -0.008, 0.022), (0.002, 0.008, 0.022), (-0.002, 0.008, 0.022)], C['stone'])
        for sx in (-1, 1): S.box(x + sx * w * 0.3, -0.012, z - 0.03, 0.01, 0.016, 0.018, C['stone'])
    elif kind == 'cap':
        S.box(x, -0.01, z + h + 0.01, w + 0.026, 0.02, 0.012, C['stone'])
    elif kind == 'arch':
        (LIT if lit else G).cyl(x, -0.0015, z + h, w / 2, 0.002, C['lamp'] if lit else C['glass'], seg=20, rx=math.pi / 2)
        S.box(x, -0.012, z + h + w / 2 - 0.008, 0.016, 0.014, 0.026, C['stone'])   # keystone
    if shut:
        for sx in (-1, 1): PT.box(x + sx * (w / 2 + 0.018), -0.004, z, 0.022, 0.006, h, shut)

def floors_row(W, z0, n, h, nwin, kind='plain', ww=0.055, wh=0.075, frame=None, shut=None, skip=()):
    for f in range(n):
        for k in range(nwin):
            if (f, k) in skip: continue
            x = -W / 2 + (k + 0.5) * W / nwin
            win(x, z0 + f * h + 0.022, ww, wh, kind, frame, shut=shut)

def ledge(W, z, c, out=0.012, h=0.01):
    S.box(0, -out / 2, z, W + 0.006, out + 0.004, h, c)

def cornice(W, z, c, depth=0.03):
    S.box(0, -depth / 2 + 0.004, z, W + 0.03, depth + 0.008, 0.012, c)
    S.box(0, -depth / 2, z + 0.012, W + 0.044, depth + 0.016, 0.01, c)
    for k in range(int(W / 0.04)):
        S.box(-W / 2 + (k + 0.5) * W / int(W / 0.04), -0.01, z - 0.012, 0.008, 0.014, 0.012, c)   # dentils

def door(x, w=0.07, h=0.13, c=None, arch=False, lamp=True):
    PT.box(x, -0.002, 0, w, 0.004, h, c or C['woodD'])
    PT.box(x, -0.002, h * 0.55, w, 0.004, 0.004, C['brass'])
    S.box(x, -0.008, h, w + 0.02, 0.016, 0.012, C['stone'])
    if arch: G.cyl(x, -0.0015, h, w / 2, 0.002, C['glass'], seg=16, rx=math.pi / 2)
    S.box(x, -0.02, 0, w + 0.03, 0.04, 0.008, C['stone2'])
    if lamp:
        for sx in (-1, 1):
            MT.box(x + sx * (w / 2 + 0.02), -0.012, h * 0.75, 0.008, 0.024, 0.006, C['iron'])
            GW.box(x + sx * (w / 2 + 0.02), -0.022, h * 0.68, 0.012, 0.012, 0.02, C['lamp'])

def shopfront(x, w, h, frame, canvas=None, stripe=None, sign=None, lit=True):
    (LIT if lit else G).box(x, -0.0015, 0.018, w - 0.02, 0.002, h - 0.03, C['lamp'] if lit else C['glassL'])
    PT.box(x, -0.003, 0, w, 0.008, 0.018, frame)                  # stall riser
    for sx in (-1, 1): PT.box(x + sx * (w / 2 - 0.006), -0.003, 0, 0.012, 0.008, h, frame)
    PT.box(x, -0.003, h - 0.012, w, 0.008, 0.012, frame)
    for k in range(1, 3): PT.box(x - w / 2 + k * w / 3, -0.002, 0.018, 0.005, 0.005, h - 0.03, frame)
    if sign: PT.box(x, -0.006, h, w, 0.012, 0.03, sign)          # fascia board
    if canvas: awning(x, h + (0.03 if sign else 0) - 0.004, w, canvas, stripe)

def awning(x, z, w, c, stripe=None, depth=0.07, drop=0.035):
    n = max(3, int(w / 0.03))
    for k in range(n):
        cc = stripe if (stripe and k % 2) else c
        with face(x - w / 2 + (k + 0.5) * w / n, 0, 0, z):
            CL.prism([(-w / n / 2, 0, 0), (w / n / 2, 0, 0), (w / n / 2, 0.003, 0), (-w / n / 2, 0.003, 0)],
                     [(-w / n / 2, -depth, -drop), (w / n / 2, -depth, -drop), (w / n / 2, -depth + 0.003, -drop), (-w / n / 2, -depth + 0.003, -drop)], cc)
            CL.box(0, -depth, -drop - 0.012, w / n, 0.003, 0.012, cc)   # valance

def balcony(x, z, w, d=0.04):
    S.box(x, -d / 2, z, w, d, 0.008, C['stone'])
    for k in range(int(w / 0.01) + 1):
        MT.box(x - w / 2 + k * w / int(w / 0.01), -d + 0.002, z + 0.008, 0.002, 0.002, 0.032, C['iron'])
    MT.box(x, -d + 0.002, z + 0.04, w, 0.004, 0.004, C['iron'])
    for sx in (-1, 1): MT.box(x + sx * w / 2, -d / 2, z + 0.04, 0.004, d, 0.004, C['iron'])

def flowerbox(x, z, w):
    PT.box(x, -0.012, z, w, 0.014, 0.012, C['wood'])
    for k in range(int(w / 0.012)):
        LF.sph(x - w / 2 + (k + 0.5) * w / int(w / 0.012), -0.012, z + 0.016, 0.008, rng.choice([C['red'], C['leaf'], C['gold'], C['leaf']]))

# ---------------------------------------------------------------- props
def tree(x, y, s=1.0, kind='lime'):
    P.cyl(x, y, 0, 0.012 * s, 0.14 * s, C['bark'], seg=8, r2=0.008 * s)
    if kind == 'fir':
        for q in range(3): LF.cyl(x, y, (0.08 + q * 0.07) * s, (0.08 - q * 0.02) * s, 0.1 * s, C['greenD'], seg=10, r2=0.0)
        return
    for q in range(5):
        LF.sph(x + rng.uniform(-0.04, 0.04) * s, y + rng.uniform(-0.04, 0.04) * s, (0.2 + rng.uniform(-0.02, 0.05)) * s, rng.uniform(0.05, 0.075) * s, jit(rng.choice([C['leaf'], C['leaf2']]), .1), sz=0.85)

def person(x, y, c=None, s=1.0):
    c = c or jit(rng.choice([C['navy'], C['red'], C['green'], C['beige'], C['dark'], C['cream']]), .1)
    for sx in (-1, 1): PT.box(x + sx * 0.006 * s, y, 0, 0.009 * s, 0.01 * s, 0.045 * s, C['dark'])
    PT.box(x, y, 0.045 * s, 0.026 * s, 0.016 * s, 0.04 * s, c)
    PT.sph(x, y, 0.097 * s, 0.011 * s, C['skin'])

def table(x, y, umb=None):
    MT.cyl(x, y, 0, 0.003, 0.04, C['iron'], seg=6); MT.cyl(x, y, 0.04, 0.018, 0.003, C['marble'], seg=14)
    for a in (0, math.pi):
        MT.box(x + math.cos(a) * 0.03, y + math.sin(a) * 0.03, 0, 0.016, 0.016, 0.024, C['wood'])
    if umb:
        MT.cyl(x, y, 0.04, 0.003, 0.085, C['iron'], seg=6); CL.cyl(x, y, 0.122, 0.06, 0.02, umb, seg=12, r2=0.004)   # canopy above the guests' heads

def lamp(x, y, h=0.2):
    MT.cyl(x, y, 0, 0.006, h, C['iron'], seg=8, r2=0.004); MT.box(x, y, h, 0.02, 0.02, 0.004, C['iron'])
    GW.box(x, y, h - 0.026, 0.014, 0.014, 0.024, C['lamp'])

def bench(x, y, rz=0.0):
    with face(x, y, rz):
        PT.box(0, 0, 0.018, 0.06, 0.016, 0.004, C['green']); PT.box(0, 0.008, 0.022, 0.06, 0.004, 0.018, C['green'])
        for sx in (-1, 1): MT.box(sx * 0.026, 0, 0, 0.004, 0.016, 0.02, C['iron'])

def flag(x, y, z, c1, c2, h=0.12):
    MT.cyl(x, y, z, 0.003, h, C['white'], seg=6)
    CL.box(x + 0.022, y, z + h - 0.034, 0.04, 0.002, 0.03, c1); CL.box(x + 0.022, y - 0.0005, z + h - 0.024, 0.04, 0.002, 0.01, c2)

def car(x, y, rz, c):
    with face(x, y, rz):
        PT.box(0, 0, 0.012, 0.13, 0.06, 0.03, c); G.box(0.005, 0, 0.042, 0.07, 0.054, 0.022, C['glass']); PT.box(0.005, 0, 0.064, 0.066, 0.05, 0.004, c)
        for sx in (-1, 1):
            for sy in (-1, 1): PT.cyl(sx * 0.04, sy * 0.03, 0.012, 0.013, 0.01, C['black'], seg=10, rx=math.pi / 2)

def train(x, y, n, body, stripe, s=1.0, rz=0.0):
    with face(x, y, rz):
        L = 0.42 * s
        for k in range(n):
            cx = (k - (n - 1) / 2) * (L + 0.012)
            PT.box(cx, 0, 0.03, L, 0.1 * s, 0.1 * s, body)
            PT.box(cx, -0.0505 * s, 0.05, L, 0.002, 0.012, stripe)
            for q in range(7): G.box(cx - L / 2 + (q + 0.5) * L / 7, -0.0505 * s, 0.07, L / 7 - 0.012, 0.002, 0.034 * s, C['glass'])
            PT.box(cx, 0, 0.13 * s + 0.0, L - 0.02, 0.08 * s, 0.01, C['trainG'])
            for sx in (-0.3, 0.3): PT.box(cx + sx * L, 0, 0.012, 0.06, 0.08 * s, 0.022, C['dark'])
        if n:   # rounded noses
            for e in (-1, 1):
                ex = e * (n * (L + 0.012) / 2 - 0.006)
                with face(ex, 0, 0 if e > 0 else math.pi):
                    PT.prism([(0, -0.05 * s, 0.03), (0, 0.05 * s, 0.03), (0, 0.05 * s, 0.13 * s), (0, -0.05 * s, 0.13 * s)],
                             [(0.05, -0.04 * s, 0.03), (0.05, 0.04 * s, 0.03), (0.02, 0.04 * s, 0.12 * s), (0.02, -0.04 * s, 0.12 * s)], body)
                    G.box(0.034, 0, 0.09, 0.01, 0.07 * s, 0.03, C['glass'])

def tracks(y, W, n=2, gap=0.16):
    for t in range(n):
        ty = y + (t - (n - 1) / 2) * gap
        CB.box(0, ty, 0, W, 0.12, 0.012, C['ballast'])
        for k in range(int(W / 0.03)): PT.box(-W / 2 + (k + 0.5) * W / int(W / 0.03), ty, 0.012, 0.012, 0.09, 0.006, C['sleeper'])
        for ry in (-0.03, 0.03): MT.box(0, ty + ry, 0.018, W, 0.006, 0.008, C['rail'])

def text(txt, x, y, z, size, c, rz=0.0, ext=0.003):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = txt; cu.size = size; cu.extrude = ext; cu.align_x = 'CENTER'
    o = bpy.data.objects.new('txt', cu); bpy.context.scene.collection.objects.link(o)
    o.matrix_world = M[0] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
    m = bpy.data.materials.new('tm'); m.use_nodes = True; bs = m.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = c; bs.inputs['Metallic'].default_value = 0.8 if c == C['gold'] else 0.0
    bs.inputs['Roughness'].default_value = 0.3
    if c in (C['lamp'], C['white']) and size < 0.2:
        bs.inputs['Emission Color'].default_value = c; bs.inputs['Emission Strength'].default_value = 1.5
    cu.materials.append(m)

# ---------------------------------------------------------------- the lot: pavement, street, kerb
def lot(ox, oy):
    M[0] = Matrix.Translation((ox, oy, 0))
    GR.box(0, LD / 2, -0.01, LW, LD, 0.01, C['walk'])
    CB.box(0, -0.2, -0.012, LW + 0.6, 0.4, 0.012, C['asphalt'])
    S.box(0, 0.0, -0.01, LW + 0.6, 0.03, 0.014, C['kerb'])
    for k in range(int(LW / 0.12)): PT.box(-LW / 2 + (k + 0.5) * LW / int(LW / 0.12), -0.28, 0, 0.06, 0.012, 0.001, C['white'])
    GR.box(0, LD + 0.2, -0.012, LW + 0.6, 0.4, 0.01, C['grass'])
    GR.box(0, 0.5, -0.03, 12, 12, 0.012, C['concrete'])

# ================================================================= tier 1: cheap
def t1_gemeindebau():
    """1920s council block: long plain plaster slab round a court, oriel bays, a big arched gate with
    the red lettering band, flower boxes, a playground and laundry in the court"""
    W, D, Z = 1.5, 0.95, 0.04
    y0 = 0.5
    P.box(0, y0 + D / 2, 0, W, D, 0.02, C['stone2'])
    nf = 5; top = FL * nf
    P.box(0, y0 + 0.14, 0.02, W, 0.28, top, C['plasterO'])             # front wing
    for sx in (-1, 1): P.box(sx * (W / 2 - 0.13), y0 + D / 2 + 0.07, 0.02, 0.26, D - 0.14, top, C['plasterO'])   # side wings
    with face(0, y0, 0, 0.02):
        S.box(0, -0.004, 0, W + 0.004, 0.012, 0.02, C['stone2'])     # plinth band
        for f in range(1, nf): ledge(W, f * FL, C['plasterW'], out=0.008, h=0.006)
        for k in range(12):
            x = -W / 2 + (k + 0.5) * W / 12
            if abs(x) < 0.12: continue
            for f in range(nf):
                if f == 3 and abs(x) < 0.4: continue     # the lettering band sits here
                win(x, f * FL + 0.025, 0.05, 0.065, 'plain', C['white'])
                if f in (1, 3) and k % 3 == 1: flowerbox(x, f * FL + 0.016, 0.06)
        # arched gate to the court and the red lettering band above it
        G.box(0, -0.0015, 0, 0.18, 0.002, 0.16, C['dark']); G.cyl(0, -0.0015, 0.16, 0.09, 0.002, C['dark'], seg=24, rx=math.pi / 2)
        S.box(0, -0.008, 0.25, 0.19, 0.016, 0.012, C['stone'])
        PT.box(0, -0.008, FL * 3 + 0.02, 0.7, 0.008, 0.07, C['plasterW'])
        text('WOHNHAUSANLAGE 1928', 0, -0.014, FL * 3 + 0.04, 0.038, C['red'], ext=0.004)
        for sx in (-1, 1):     # oriel bays
            S.box(sx * 0.45, -0.03, FL * 1.5, 0.16, 0.06, FL * 3.2, C['plasterO'])
            for f in range(3): win(sx * 0.45, FL * 1.6 + f * FL + 0.02 - 0.0, 0.07, 0.06, 'plain', C['white']) if False else None
        cornice(W, top - 0.004, C['plasterW'], depth=0.02)
    for sx in (-1, 1):
        with face(sx * 0.45, y0 - 0.06, 0, 0.02):
            for f in range(3): win(0, FL * 1.6 + f * FL + 0.02, 0.08, 0.06, 'plain', C['white'])
    # hipped tile roof over the wings
    hip(R, 0, y0 + 0.14, top + 0.02, W + 0.03, 0.31, 0.12, C['roofT'])
    for sx in (-1, 1): hip(R, sx * (W / 2 - 0.13), y0 + D / 2 + 0.07, top + 0.02, 0.29, D - 0.12, 0.1, C['roofT'])
    for k in range(5): S.box(-0.6 + k * 0.3, y0 + 0.14, top + 0.08, 0.03, 0.03, 0.08, C['brick'])   # chimneys
    # court: lawn, sandpit, swing, washing line, trees
    GR.box(0, y0 + 0.62, 0.02, W - 0.56, 0.62, 0.006, C['grass'])
    P.box(-0.2, y0 + 0.62, 0.026, 0.16, 0.12, 0.008, C['sandst'])
    for sx in (-1, 1): MT.box(0.15 + sx * 0.05, y0 + 0.6, 0.026, 0.004, 0.004, 0.09, C['red'])
    MT.box(0.15, y0 + 0.6, 0.115, 0.104, 0.004, 0.004, C['red'])
    for k, c in enumerate((C['white'], C['red'], C['navy'], C['white'])): CL.box(-0.1 + k * 0.05, y0 + 0.82, 0.08, 0.03, 0.002, 0.03, c)
    tree(0.28, y0 + 0.8, 0.9); tree(-0.32, y0 + 0.4, 0.7)
    for k in range(3): person(-0.4 + k * 0.35, 0.25 + rng.uniform(-0.05, 0.05))
    bench(0.55, 0.32)

def t1_beisl():
    """old two-storey corner house with a wood-panelled Beisl on the ground floor, a schanigarten
    under chestnuts, a beer sign and a lantern; a little tobacco shop next door"""
    y0 = 0.62
    W, D = 1.0, 0.6
    P.box(-0.22, y0 + D / 2, 0, W, D, FL * 2.4, C['schoen'])
    with face(-0.22, y0):
        S.box(0, -0.004, 0, W + 0.004, 0.012, 0.03, C['stone2'])
        # wooden pub front: dark green panels, three windows with brass rails, the door
        PT.box(-0.12, -0.006, 0, 0.62, 0.01, FL * 1.15, C['greenD'])
        for k in range(3):
            x = -0.36 + k * 0.16
            LIT.box(x, -0.012, 0.045, 0.1, 0.004, 0.07, C['lamp']); MT.box(x, -0.016, 0.075, 0.1, 0.003, 0.003, C['brass'])
            for q in range(3): PT.box(x - 0.05 + q * 0.05, -0.014, 0.045, 0.005, 0.004, 0.07, C['greenD'])
        door(0.12, 0.07, 0.12, C['woodD'], lamp=False)
        PT.box(-0.12, -0.014, FL * 1.15 - 0.03, 0.6, 0.008, 0.028, C['cream'])
        text('GASTHAUS ZUM GOLDENEN HIRSCHEN', -0.12, -0.02, FL * 1.15 - 0.024, 0.017, C['greenD'])
        MT.box(0.2, -0.03, FL * 1.05, 0.004, 0.06, 0.004, C['iron']); GW.box(0.2, -0.055, FL * 0.95, 0.018, 0.018, 0.026, C['lamp'])
        # tobacco shop
        shopfront(0.36, 0.2, FL * 1.0, C['navy'], sign=C['navy'])
        text('TABAK', 0.36, -0.014, FL * 1.0 + 0.008, 0.016, C['white'])
        ledge(W, FL * 1.2, C['white'], out=0.01, h=0.008)
        for k in range(6): win(-W / 2 + (k + 0.5) * W / 6, FL * 1.25 + 0.02, 0.06, 0.075, 'cap', C['white'], shut=C['green'])
        cornice(W, FL * 2.4 - 0.01, C['white'], depth=0.02)
    with face(-0.22 - W / 2, y0 + D / 2, -math.pi / 2):
        for k in range(4): win(-D / 2 + (k + 0.5) * D / 4, FL * 1.25 + 0.02, 0.06, 0.075, 'cap', C['white'], shut=C['green'])
        for k in range(3): win(-D / 2 + (k + 0.5) * D / 3, 0.04, 0.06, 0.07, 'plain', C['white'])
    gable(R, -0.22, y0 + D / 2, FL * 2.4, W, D, 0.2, C['roofT'])
    for k in range(3):   # dormers
        with face(-0.5 + k * 0.28, y0 + 0.12, 0, FL * 2.4 + 0.03):
            P.box(0, 0, 0, 0.08, 0.06, 0.07, C['schoen']); win(0, 0.008, 0.045, 0.045, 'plain', C['white'])
            gable(R, 0, 0.03, 0.07, 0.08, 0.06, 0.04, C['roofT'], rz=math.pi / 2, over=0.008)
    S.box(-0.5, y0 + D / 2, FL * 2.4 + 0.05, 0.04, 0.04, 0.12, C['brick'])
    # schanigarten: wooden platform, tables with white cloths, a fence of planters, chestnut trees
    PT.box(-0.22, y0 - 0.2, 0, 0.82, 0.3, 0.008, C['wood'])
    for k in range(4): table(-0.52 + k * 0.2, y0 - 0.2, None)
    for k in range(4): PT.box(-0.62 + k * 0.27, y0 - 0.36, 0.008, 0.2, 0.03, 0.03, C['woodD']); LF.box(-0.62 + k * 0.27, y0 - 0.36, 0.038, 0.19, 0.025, 0.02, C['leaf'])
    tree(0.5, 0.95, 1.2, 'lime'); tree(0.55, 1.35, 1.0); tree(0.25, 1.4, 0.9, 'fir')
    MT.box(-0.22 - 0.36, y0 - 0.04, 0, 0.006, 0.006, 0.24, C['iron']); PT.box(-0.22 - 0.36, y0 - 0.05, 0.2, 0.08, 0.006, 0.06, C['red'])
    for k in range(4): person(-0.5 + k * 0.2 + 0.05, y0 - 0.16 - 0.06 * (k % 2))
    person(0.2, 0.2); person(0.0, 0.3)

# ================================================================= tier 2: middle
def gz_house(x, W, nf, wall, shops=None, ped='ped', roofc=None, oriel=False, y0=0.56, D=0.7):
    """Gründerzeit apartment house: rusticated ground floor with shops, ornate window heads, iron
    balconies, a heavy cornice and a mansard with dormers"""
    top = FL * (nf + 0.4)
    P.box(x, y0 + D / 2, 0, W, D, top, wall)
    with face(x, y0):
        S.box(0, -0.006, 0, W + 0.008, 0.014, FL * 1.3, C['stone'])
        for k in range(int(FL * 1.3 / 0.024)): S.box(0, -0.014, k * 0.024 + 0.02, W + 0.012, 0.004, 0.003, C['stone2'])   # rustication
        with face(0, -0.016):
          for i, (sx, sw, sc, st, sg, lbl) in enumerate(shops or []):
            shopfront(sx, sw, FL * 1.05, sc, sg, st, sign=sc)
            if lbl: text(lbl, sx, -0.016, FL * 1.05 + 0.007, 0.018, C['gold'])
        ledge(W, FL * 1.3, C['stone'], out=0.016, h=0.012)
        nw = int(W / 0.13)
        for f in range(1, nf):
            for k in range(nw):
                xx = -W / 2 + (k + 0.5) * W / nw
                win(xx, FL * (f + 0.3) + 0.022, 0.05, 0.08, ped if f in (1, 2) else 'cap', C['white'])
            if f == 2:
                for k in (1, nw - 2): balcony(-W / 2 + (k + 0.5) * W / nw, FL * (f + 0.3) + 0.012, 0.1)
            ledge(W, FL * (f + 0.3), C['stone'], out=0.008, h=0.006)
        for k in range(nw):   # festoons under the top floor
            S.box(-W / 2 + (k + 0.5) * W / nw, -0.006, FL * (nf + 0.3) - 0.018, 0.04, 0.008, 0.012, C['stone'])
        cornice(W, top - 0.006, C['stone'])
        if oriel:
            with face(0, -0.05):
                P.box(0, 0.025, FL * 1.6, 0.2, 0.05, FL * (nf - 1.4), wall)
                for f in range(1, nf): win(0, FL * (f + 0.3) + 0.022, 0.07, 0.08, 'cap', C['white'])
                mansard(R, 0, 0.025, FL * (nf + 0.2), 0.2, 0.05, 0.08, 0.02, roofc or C['roofS'])
    mansard(R, x, y0 + D / 2, top + 0.012, W + 0.02, D + 0.02, 0.13, 0.05, roofc or C['roofS'], flat=C['zinc'])
    for k in range(int(W / 0.2)):
        with face(x - W / 2 + (k + 0.75) * 0.2 - 0.04, y0 + 0.03, 0, top + 0.02):
            P.box(0, 0, 0, 0.06, 0.05, 0.07, wall); win(0, 0.01, 0.035, 0.045, 'plain', C['white'])
            gable(R, 0, 0.025, 0.07, 0.07, 0.05, 0.03, roofc or C['roofS'], rz=math.pi / 2, over=0.006)
    for k in range(2): S.box(x - W / 3 + k * W / 1.5, y0 + D * 0.7, top + 0.1, 0.035, 0.035, 0.1, C['brick'])
    return top

def t2_gruenderzeit():
    """a row of two Gründerzeit houses: a bakery and a florist on the ground floor, a corner oriel,
    a Würstelstand on the pavement and a tram-stop bench"""
    gz_house(-0.42, 0.78, 5, C['plasterY'], shops=[(-0.2, 0.3, C['redD'], C['canvasR'], C['canvasS'], 'BÄCKEREI'), (0.2, 0.26, C['greenD'], C['canvasG'], C['canvasS'], 'BLUMEN')])
    gz_house(0.4, 0.72, 5, C['plasterG'], shops=[(-0.05, 0.42, C['navy'], C['canvasN'], None, 'BUCHHANDLUNG')], oriel=True, roofc=C['roofT'])
    # Würstelstand: little kiosk with a counter, awning and a sausage sign, standing tables
    with face(0.45, 0.28):
        PT.box(0, 0, 0, 0.2, 0.1, 0.1, C['white']); PT.box(0, -0.051, 0.06, 0.2, 0.002, 0.02, C['red'])
        LIT.box(0, -0.052, 0.04, 0.16, 0.002, 0.018, C['lamp']); PT.box(0, -0.06, 0.04, 0.2, 0.02, 0.006, C['steel'])
        PT.box(0, 0, 0.1, 0.22, 0.12, 0.008, C['red']); awning(0, 0.1, 0.22, C['canvasR'], C['canvasS'], depth=0.05, drop=0.02)
        text('WÜRSTEL', 0, -0.04, 0.112, 0.02, C['white'])
        for k in range(2): MT.cyl(-0.12 + k * 0.24, -0.12, 0, 0.003, 0.05, C['iron'], seg=6); MT.cyl(-0.12 + k * 0.24, -0.12, 0.05, 0.018, 0.003, C['steel'], seg=12)
    for k in range(4): person(0.33 + (k % 2) * 0.24 - 0.12, 0.16 - (k // 2) * 0.04)
    for k in range(3): person(-0.6 + k * 0.25, 0.34)
    lamp(-0.75, 0.18, 0.24); lamp(0.05, 0.18, 0.24); bench(-0.3, 0.2)
    tree(-0.15, 0.2, 0.9)

# ================================================================= tier 3: expensive
def t3_kaffeehaus():
    """a Viennese coffee house in a stately corner palace: tall arched windows, gold lettering, a
    revolving door, marble tables in a Schanigarten with umbrellas, the floors above with balustrades"""
    W, D, y0, nf = 1.45, 0.82, 0.58, 5
    top = FL * (nf + 0.9)
    P.box(0, y0 + D / 2, 0, W, D, top, C['cream'])
    with face(0, y0):
        S.box(0, -0.008, 0, W + 0.01, 0.018, FL * 1.9, C['sandst'])
        # café: five tall arched windows, the door in the middle under a gold-lettered band
        with face(0, -0.017):
          for k in range(5):
            x = -0.6 + k * 0.3
            if k == 2:
                G.box(x, 0.002, 0.012, 0.11, 0.006, 0.16, C['glass']); MT.cyl(x, -0.02, 0.012, 0.05, 0.15, C['brass'], seg=16)   # revolving door
                G.cyl(x, -0.02, 0.012, 0.048, 0.15, C['glassL'], seg=16)
                continue
            win(x, 0.02, 0.16, 0.14, 'arch', C['brass'], lit=True)
        PT.box(0, -0.02, FL * 1.68, W * 0.7, 0.008, 0.036, C['black'])
        text('CAFÉ ZENTRAL-GOLD', 0, -0.026, FL * 1.68 + 0.007, 0.026, C['gold'])
        for k in range(4): PT.box(-0.45 + k * 0.3, -0.02, FL * 1.95, 0.02, 0.03, 0.02, C['sandst'])
        cornice(W, FL * 2.0, C['sandst'], depth=0.024)
        # piano nobile with columns and balustrades
        for f in range(2, nf + 1):
            for k in range(9):
                x = -W / 2 + (k + 0.5) * W / 9
                win(x, FL * (f + 0.05) + 0.02, 0.055, 0.085 if f > 2 else 0.1, 'ped' if f in (2, 3) else 'cap', C['white'], lit=None)
            if f == 2:
                S.box(0, -0.024, FL * 2.05, W * 0.6, 0.05, 0.01, C['sandst'])
                for k in range(40): S.cyl(-W * 0.3 + (k + 0.5) * W * 0.6 / 40, -0.044, FL * 2.06, 0.004, 0.03, C['sandst'], seg=6)
                S.box(0, -0.044, FL * 2.06 + 0.03, W * 0.6, 0.008, 0.006, C['sandst'])
            for k in range(10): S.box(-W / 2 + k * W / 9, -0.008, FL * f, 0.016, 0.012, FL, C['stone'])   # pilasters
        cornice(W, top - 0.008, C['sandst'], depth=0.04)
        for k in range(16): S.cyl(-W / 2 + 0.03 + k * (W - 0.06) / 15, -0.01, top + 0.016, 0.006, 0.04, C['sandst'], seg=6)   # roof balustrade
        S.box(0, -0.01, top + 0.056, W, 0.024, 0.008, C['sandst'])
    for sx in (-1, 1):   # corner domes
        with face(sx * (W / 2 - 0.12), y0 + 0.12, 0, top):
            P.cyl(0, 0, 0, 0.1, 0.1, C['cream'], seg=24); R.sph(0, 0, 0.1, 0.1, C['copper'], sz=1.3, seg=20)
            MT.cyl(0, 0, 0.22, 0.006, 0.08, C['gold'], seg=8); MT.sph(0, 0, 0.3, 0.012, C['gold'])
    hip(R, 0, y0 + D / 2 + 0.05, top + 0.06, W - 0.3, D - 0.2, 0.12, C['roofS'])
    with face(-W / 2, y0 + D / 2, -math.pi / 2):
        for f in range(2, nf + 1):
            for k in range(5): win(-D / 2 + (k + 0.5) * D / 5, FL * (f + 0.05) + 0.02, 0.055, 0.085, 'cap', C['white'])
        for k in range(3): win(-0.24 + k * 0.24, 0.02, 0.14, 0.12, 'arch', C['brass'], lit=True)
    # schanigarten: low hedge boxes, marble tables, umbrellas, waiters
    for k in range(6): PT.box(-0.65 + k * 0.26, 0.28, 0, 0.2, 0.03, 0.03, C['woodD']); LF.box(-0.65 + k * 0.26, 0.28, 0.03, 0.19, 0.026, 0.03, C['leaf'])
    for k in range(6): table(-0.62 + k * 0.25, 0.44, C['canvasS'] if k % 2 else C['black'])
    for k in range(5): person(-0.5 + k * 0.25, 0.4 + 0.06 * (k % 2))
    person(0.05, 0.52, C['black']); person(-0.3, 0.52, C['black'])
    lamp(-0.78, 0.12, 0.26); lamp(0.78, 0.12, 0.26)

def t3_grandhotel():
    """grand hotel: seven storeys of stone, a glass-and-iron canopy over a red carpet, a doorman,
    flags of all colours, a mansard with round windows and the gold letters on the roof"""
    W, D, y0, nf = 1.45, 0.8, 0.6, 7
    top = FL * (nf + 0.6)
    P.box(0, y0 + D / 2, 0, W, D, top, C['stone'])
    with face(0, y0):
        S.box(0, -0.008, 0, W + 0.012, 0.02, FL * 1.6, C['granite'])
        for k in range(int(FL * 1.6 / 0.03)): S.box(0, -0.018, k * 0.03 + 0.024, W + 0.016, 0.004, 0.004, C['stoneD'])
        with face(0, -0.02):
          for k in range(6):
            x = -0.62 + k * 0.248
            if k in (2, 3): continue
            win(x, 0.03, 0.12, 0.12, 'arch', C['brass'], lit=True)
          G.box(0, -0.0015, 0.012, 0.24, 0.002, 0.15, C['glassL']); MT.box(0, -0.004, 0.012, 0.25, 0.008, 0.006, C['brass'])
          for sx in (-0.06, 0.06): MT.box(sx, -0.004, 0.012, 0.006, 0.008, 0.15, C['brass'])
        # canopy on iron posts over the red carpet
        MT.box(0, -0.14, FL * 1.5, 0.36, 0.28, 0.008, C['iron']); G.box(0, -0.14, FL * 1.5 + 0.008, 0.34, 0.26, 0.004, C['glassL'])
        for sx in (-1, 1): MT.cyl(sx * 0.16, -0.27, 0, 0.005, FL * 1.5, C['iron'], seg=8)
        for k in range(8): GW.sph(-0.14 + k * 0.04, -0.27, FL * 1.5 - 0.004, 0.006, C['lamp'])
        CL.box(0, -0.2, 0, 0.18, 0.4, 0.003, C['red'])
        PT.box(0, -0.3, 0.0, 0.0, 0.0, 0.0, C['red'])
        for f in range(2, nf + 1):
            for k in range(10):
                x = -W / 2 + (k + 0.5) * W / 10
                win(x, FL * (f - 0.4) + 0.022, 0.05, 0.08, 'ped' if f % 2 == 0 else 'cap', C['white'])
            if f in (3, 5):
                for k in (0, 3, 6, 9): balcony(-W / 2 + (k + 0.5) * W / 10, FL * (f - 0.4) + 0.012, 0.1)
            ledge(W, FL * (f - 0.4), C['stone2'], out=0.008, h=0.006)
        cornice(W, top - 0.008, C['stone2'], depth=0.04)
        text('GRAND HOTEL', 0, -0.03, top + 0.02, 0.07, C['gold'], ext=0.006)
        for k in range(5): flag(-0.5 + k * 0.25, -0.03, FL * 1.8, [C['red'], C['navy'], C['green'], C['gold'], C['white']][k], C['white'], 0.16)
    mansard(R, 0, y0 + D / 2, top, W + 0.02, D + 0.02, 0.16, 0.06, C['copper'], flat=C['zinc'])
    for k in range(7):
        with face(-0.6 + k * 0.2, y0 + 0.04, 0, top + 0.03):
            P.box(0, 0, 0, 0.06, 0.04, 0.07, C['stone']); G.cyl(0, -0.021, 0.035, 0.022, 0.004, C['glass'], seg=14, rx=math.pi / 2)
            R.sph(0, 0.0, 0.07, 0.034, C['copper'], sz=0.6)
    for sx in (-1, 1):
        with face(sx * (W / 2 - 0.1), y0 + 0.1, 0, top + 0.12):
            R.cyl(0, 0, 0, 0.09, 0.16, C['copper'], seg=4, r2=0.0)
    # doorman, guests, a taxi and a luggage cart
    person(0.12, 0.38, C['red']); person(-0.12, 0.38, C['red'])
    for k in range(3): person(-0.06 + k * 0.05, 0.3, None)
    car(-0.45, -0.12, 0, C['black']); car(0.48, -0.12, 0, C['gold'])
    MT.box(0.25, 0.4, 0, 0.06, 0.04, 0.05, C['brass'])
    for sx in (-1, 1): PT.cyl(sx * 0.62, 0.42, 0, 0.04, 0.05, C['stone'], seg=16); tree(sx * 0.62, 0.42, 0.55, 'fir')

# ================================================================= tier 4: top
def t4_boutiques():
    """a palais of flagship boutiques: tall arched shop windows with black awnings, gold lettering
    over each shop, a rooftop pavilion of glass, topiaries and a doorman at every door"""
    W, D, y0, nf = 1.5, 0.82, 0.58, 6
    top = FL * (nf + 1.0)
    P.box(0, y0 + D / 2, 0, W, D, top, C['marble'])
    names = ['MAISON ARGENT', 'JUWELIER', 'ATELIER NOIR']
    with face(0, y0):
        S.box(0, -0.008, 0, W + 0.012, 0.018, FL * 2.2, C['sandst'])
        for i in range(3):
            x = -0.5 + i * 0.5
            LIT.box(x, -0.019, 0.012, 0.28, 0.002, 0.18, C['lamp'])
            for k in range(5): MT.box(x - 0.14 + k * 0.07, -0.022, 0.012, 0.006, 0.006, 0.18, C['gold'])
            MT.box(x, -0.022, 0.012, 0.31, 0.008, 0.008, C['gold'])
            awning(x, 0.2, 0.34, C['black'], None, depth=0.06, drop=0.03)
            PT.box(x, -0.012, FL * 2.0 - 0.01, 0.4, 0.008, 0.036, C['black'])
            text(names[i], x, -0.018, FL * 2.0 - 0.002, 0.02, C['gold'])
            for sx in (-1, 1): S.cyl(x + sx * 0.21, -0.02, 0, 0.016, FL * 2.0 - 0.012, C['marble'], seg=12)   # columns
        cornice(W, FL * 2.2, C['sandst'], depth=0.03)
        for f in range(3, nf + 2):
            for k in range(9):
                win(-W / 2 + (k + 0.5) * W / 9, FL * (f - 0.6) + 0.022, 0.06, 0.09 if f == 3 else 0.075, 'ped' if f == 3 else 'cap', C['gold'] if f == 3 else C['white'])
            if f == 3:
                for k in range(9): balcony(-W / 2 + (k + 0.5) * W / 9, FL * (f - 0.6) + 0.012, 0.09)
        for k in range(10): S.box(-W / 2 + k * W / 9, -0.01, FL * 2.3, 0.022, 0.014, FL * (nf - 1.5), C['sandst'])   # giant pilasters
        cornice(W, top - 0.008, C['sandst'], depth=0.045)
        for k in range(3): S.sph(-0.5 + k * 0.5, -0.01, top + 0.03, 0.02, C['gold'], sz=1.3)
    # glass roof pavilion with a terrace
    S.box(0, y0 + D / 2, top + 0.004, W - 0.1, D - 0.1, 0.008, C['stone2'])
    with face(0.15, y0 + D / 2 + 0.1, 0, top + 0.012):
        G.box(0, 0, 0, 0.6, 0.36, 0.14, C['glassL'])
        for k in range(9): MT.box(-0.3 + k * 0.075, -0.181, 0, 0.006, 0.004, 0.14, C['gold'])
        MT.box(0, 0, 0.14, 0.62, 0.38, 0.01, C['dark'])
    for k in range(4): table(-0.55 + k * 0.1, y0 + 0.16, C['canvasS'])
    MT.box(0, y0 + 0.06, top + 0.012, W - 0.1, 0.004, 0.04, C['glassL'])
    # topiaries, doormen, shoppers with bags, a limousine
    for x in (-0.75, -0.25, 0.25, 0.75):
        PT.box(x, 0.48, 0, 0.05, 0.05, 0.04, C['dark']); LF.sph(x, 0.48, 0.08, 0.03, C['greenD']); LF.sph(x, 0.48, 0.13, 0.022, C['greenD'])
    for x in (-0.6, -0.4, 0.4, 0.6): person(x, 0.42, C['black'])
    for k in range(5):
        x = -0.5 + k * 0.25; person(x, 0.24, C['cream']); PT.box(x + 0.018, 0.24, 0.03, 0.016, 0.006, 0.02, rng.choice([C['gold'], C['red'], C['white']]))
    car(0.0, -0.12, 0, C['black'])

def t4_oper():
    """an opera house: arcaded loggia of five arches over a carriage porch, a statue-crowned attic,
    the green copper roofs of the stage house behind, bronze horses and lamp candelabra"""
    W, D, y0 = 1.55, 1.0, 0.56
    P.box(0, y0 + D / 2, 0, W, D, FL * 3.4, C['sandst'])
    with face(0, y0 - 0.12):
        S.box(0, 0.06, 0, 0.9, 0.12, FL * 3.6, C['sandst'])           # projecting loggia
        for k in range(5):
            x = -0.36 + k * 0.18
            G.box(x, -0.001, 0.0, 0.12, 0.004, 0.16, C['lamp']); G.cyl(x, -0.001, 0.16, 0.06, 0.004, C['lamp'], seg=20, rx=math.pi / 2)
            G.box(x, -0.001, FL * 2.0, 0.11, 0.004, 0.12, C['lamp']); G.cyl(x, -0.001, FL * 2.0 + 0.12, 0.055, 0.004, C['lamp'], seg=20, rx=math.pi / 2)
            for sx in (-1, 1): S.cyl(x + sx * 0.08, -0.016, FL * 1.95, 0.011, 0.16, C['marble'], seg=12)
        for k in range(6):
            S.box(-0.45 + k * 0.18, -0.01, 0, 0.05, 0.03, FL * 1.85, C['stone'])
        S.box(0, -0.014, FL * 1.85, 0.92, 0.04, 0.02, C['stone'])
        cornice(0.9, FL * 3.6, C['stone'], depth=0.04)
        S.box(0, 0.0, FL * 3.6 + 0.022, 0.92, 0.04, 0.06, C['sandst'])     # attic
        text('OPER', 0, -0.022, FL * 3.6 + 0.032, 0.04, C['gold'])
        for k in range(6): S.cyl(-0.45 + k * 0.18, 0.0, FL * 3.6 + 0.082, 0.012, 0.012, C['stone'], seg=8); P.sph(-0.45 + k * 0.18, 0.0, FL * 3.6 + 0.12, 0.016, C['copper'], sz=2.2)   # statues
        for sx in (-1, 1):   # bronze horse groups on the corners
            MT.box(sx * 0.44, 0.03, FL * 3.6 + 0.08, 0.06, 0.03, 0.04, C['copper']); MT.sph(sx * 0.44 + 0.03, 0.03, FL * 3.6 + 0.13, 0.016, C['copper'])
    with face(0, y0):
        for sx in (-1, 1):
            for f in range(3):
                for k in range(3): win(sx * (0.52 + k * 0.09), FL * f + 0.03, 0.05, 0.08, 'arch' if f == 1 else 'cap', C['white'])
        cornice(W, FL * 3.4, C['stone'], depth=0.03)
    # auditorium with a green copper roof, the tall stage house behind
    mansard(R, 0, y0 + 0.3, FL * 3.4 + 0.01, W - 0.1, 0.5, 0.22, 0.1, C['copper'])
    P.box(0, y0 + 0.78, FL * 3.4, 0.8, 0.36, 0.3, C['sandst'])
    gable(R, 0, y0 + 0.78, FL * 3.4 + 0.3, 0.8, 0.36, 0.16, C['copper'])
    MT.cyl(0, y0 + 0.62, FL * 3.4 + 0.3, 0.006, 0.18, C['gold'], seg=6); CL.box(0.02, y0 + 0.62, FL * 3.4 + 0.44, 0.04, 0.002, 0.026, C['red'])
    # forecourt: candelabra, a carriage drive, the audience in evening wear
    for sx in (-1, 1):
        for k in range(2):
            x, yy = sx * (0.55 + k * 0.15), 0.3
            S.cyl(x, yy, 0, 0.02, 0.03, C['granite'], seg=10); MT.cyl(x, yy, 0.03, 0.006, 0.18, C['iron'], seg=8)
            for a in range(3): GW.sph(x + math.cos(a * 2.1) * 0.02, yy + math.sin(a * 2.1) * 0.02, 0.2, 0.012, C['lamp'])
    for k in range(8): person(-0.35 + k * 0.1, 0.25 + 0.05 * (k % 2), C['black'] if k % 2 else C['red'])
    car(-0.2, -0.12, 0, C['black'])

# ================================================================= stations
def st_west():
    """Westbahnhof: the 1950s hall, a tall glazed box with slim mullions and a flat overhanging roof,
    the name in big letters on the roof edge, a modern glass wing and the train sheds behind"""
    y0 = 0.5
    tracks(1.28, LW + 0.4, 2, 0.18); train(-0.1, 1.2, 3, C['trainW'], C['trainR'], 0.9); train(0.4, 1.38, 2, C['trainW'], C['trainR'], 0.9)
    G.box(0, y0 + 0.25, 0, 1.0, 0.5, FL * 4.2, C['glassL'])
    with face(0, y0):
        for k in range(21): MT.box(-0.5 + k * 0.05, -0.004, 0, 0.008, 0.012, FL * 4.2, C['dark'])
        for f in range(1, 4): MT.box(0, -0.004, FL * f * 1.05, 1.0, 0.012, 0.006, C['dark'])
        S.box(0, 0.25 - 0.004, FL * 4.2, 1.16, 0.6, 0.03, C['white'])
        S.box(0, -0.05, FL * 4.2 + 0.03, 1.16, 0.006, 0.07, C['white'])
        text('WESTBAHNHOF', 0, -0.054, FL * 4.2 + 0.042, 0.052, C['dark'], ext=0.005)
        for k in range(3): G.box(-0.25 + k * 0.25, -0.002, 0, 0.12, 0.004, 0.14, C['lamp'])
        LIT.box(0, 0.12, FL * 2.2, 0.8, 0.004, 0.06, C['lamp'])    # departure boards inside
    with face(0.66, y0 + 0.2):   # glass wing with a shopping floor
        G.box(0, 0.2, 0, 0.3, 0.4, FL * 2.6, C['glass'])
        for f in range(1, 3): MT.box(0, 0.2, FL * f * 1.2, 0.31, 0.41, 0.01, C['white'])
        S.box(0, 0.2, FL * 2.6, 0.32, 0.42, 0.02, C['white'])
    with face(-0.66, y0 + 0.2):
        P.box(0, 0.2, 0, 0.3, 0.4, FL * 2.4, C['stone'])
        floors_row(0.3, 0.0, 2, FL * 1.1, 4, 'plain', 0.045, 0.07)
    # clock on a pole, taxis, travellers with suitcases
    MT.cyl(-0.7, 0.3, 0, 0.006, 0.28, C['iron'], seg=8); PT.cyl(-0.7, 0.3, 0.28, 0.035, 0.012, C['white'], seg=20, rx=math.pi / 2)
    for k in range(10):
        x = -0.55 + k * 0.12; person(x, 0.07 + 0.05 * (k % 3)); PT.box(x + 0.02, 0.07 + 0.05 * (k % 3), 0, 0.02, 0.01, 0.03, rng.choice([C['red'], C['navy'], C['dark']]))
    car(-0.35, -0.12, 0, C['gold']); car(0.35, -0.12, 0, C['gold'])
    tree(0.75, 0.25, 0.8)

def st_huetteldorf():
    """Hütteldorf: a suburban station at the edge of the Wienerwald: long butterfly canopies over
    two island platforms, a footbridge with stair towers, a small station building, a red-white
    S-Bahn and the hills with trees behind"""
    tracks(1.14, LW + 0.4, 2, 0.32)   # tracks at 0.98 and 1.30: the island platform between, a side platform in front
    for py, pw in ((0.8, 0.12), (1.14, 0.2)):
        S.box(0, py, 0, LW + 0.2, pw, 0.04, C['concrete']); PT.box(0, py - pw / 2 + 0.002, 0.04, LW + 0.2, 0.006, 0.002, C['white'])
        for k in range(9):
            x = -0.8 + k * 0.2
            MT.cyl(x, py, 0.04, 0.006, 0.12, C['steel'], seg=8)
        with face(0, py, 0, 0.16):
            MT.prism([(-0.88, -0.09, 0.02), (0.88, -0.09, 0.02), (0.88, 0, 0), (-0.88, 0, 0)], [(-0.88, -0.09, 0.026), (0.88, -0.09, 0.026), (0.88, 0, 0.006), (-0.88, 0, 0.006)], C['zinc'])
            MT.prism([(-0.88, 0, 0), (0.88, 0, 0), (0.88, 0.09, 0.02), (-0.88, 0.09, 0.02)], [(-0.88, 0, 0.006), (0.88, 0, 0.006), (0.88, 0.09, 0.026), (-0.88, 0.09, 0.026)], C['zinc'])
        for k in range(3): PT.box(-0.5 + k * 0.5, py, 0.1, 0.12, 0.012, 0.03, C['navy'])
        for k in range(4): person(-0.6 + k * 0.38, py + 0.02)
    train(-0.2, 1.3, 3, C['trainW'], C['cityR'], 0.85)
    # footbridge over the tracks with glass stair towers
    with face(0.62, 0.97):   # from the side platform over the front track to the island platform
        MT.box(0, 0, 0.32, 0.1, 0.46, 0.012, C['steel'])
        for sx in (-1, 1): G.box(sx * 0.05, 0, 0.332, 0.004, 0.46, 0.05, C['glassL'])
        MT.box(0, 0, 0.382, 0.12, 0.46, 0.008, C['zinc'])
        for py in (-0.17, 0.17):
            G.box(0, py, 0.04, 0.1, 0.1, 0.28, C['glassL']); MT.box(0, py, 0.32, 0.12, 0.12, 0.012, C['steel'])
    # station building: plastered with a clock and the name, a bike rack, a bus
    with face(-0.35, 0.46):
        P.box(0, 0.12, 0, 0.6, 0.24, FL * 2.8, C['plasterW'])
        S.box(0, -0.004, 0, 0.604, 0.012, 0.03, C['stone2'])
        for k in range(5): win(-0.24 + k * 0.12, 0.03, 0.06, 0.08, 'plain', C['white']) if k != 2 else door(0, 0.08, 0.12, C['glass'], lamp=False)
        # the name on its own board between the floors, clear of every window and the door
        PT.box(0, -0.008, 0.136, 0.46, 0.008, 0.042, C['navy'])
        text('HÜTTELDORF', 0, -0.013, 0.145, 0.028, C['white'], ext=0.004)
        for k in range(5):
            if k != 2: win(-0.24 + k * 0.12, FL * 1.75, 0.05, 0.07, 'plain', C['white'])
        PT.cyl(0, -0.006, FL * 2.1, 0.034, 0.008, C['white'], seg=20, rx=math.pi / 2)
        PT.box(0, -0.011, FL * 2.1, 0.003, 0.002, 0.026, C['dark']); PT.box(0.008, -0.011, FL * 2.1 + 0.006, 0.018, 0.002, 0.003, C['dark'])
        hip(R, 0, 0.12, FL * 2.8, 0.64, 0.28, 0.1, C['roofT'])
    for k in range(6): MT.box(0.15 + k * 0.03, 0.62, 0, 0.004, 0.06, 0.04, C['steel'])   # bike rack (the owner sign stands at the front)
    with face(0.38, 0.0):
        PT.box(0, 0, 0.012, 0.5, 0.1, 0.11, C['cityR']); G.box(0, -0.051, 0.06, 0.46, 0.002, 0.05, C['glass']); PT.box(0, 0, 0.122, 0.48, 0.09, 0.006, C['white'])
    # the Wienerwald behind
    for k in range(9): tree(-0.8 + k * 0.2, 1.5 + rng.uniform(-0.05, 0.05), 1.3, 'fir' if k % 2 else 'lime')

def st_handelskai():
    """Handelskai: the elevated station on the steel bridge by the Danube: a glass box platform
    hall up on concrete piers, a lift tower, a long ramp, the train above and the river behind"""
    GR.box(0, 1.43, 0.001, LW - 0.04, 0.36, 0.003, C['water'])   # the river: inside the lot and just above its paving (no flicker)
    for k in range(5):
        x = -0.72 + k * 0.36
        S.box(x, 0.98, 0, 0.06, 0.4, 0.42, C['concrete'])
    S.box(0, 0.98, 0.42, LW + 0.4, 0.46, 0.04, C['concrete'])
    with face(0, 0.98, 0, 0.46):
        tracks(0.0, LW + 0.4, 2, 0.18)
        train(-0.15, -0.09, 3, C['trainW'], C['trainR'], 0.85)
        G.box(0, 0, 0.012, 1.1, 0.5, 0.2, C['glassL'])
        for k in range(23): MT.box(-0.55 + k * 0.05, -0.25, 0.012, 0.006, 0.006, 0.2, C['steel'])
        MT.box(0, 0, 0.212, 1.14, 0.54, 0.016, C['steel'])
        for k in range(6): MT.box(-0.5 + k * 0.2, 0, 0.228, 0.01, 0.54, 0.02, C['steel'])   # roof trusses
        PT.box(0, -0.272, 0.15, 0.56, 0.006, 0.05, C['navy'])
        text('HANDELSKAI', 0, -0.276, 0.158, 0.03, C['white'])
    # street level: entrance hall under the bridge, lift tower, stairs
    with face(0, 0.74):
        G.box(0, 0.1, 0, 0.5, 0.2, 0.36, C['glass']); MT.box(0, 0.1, 0.36, 0.52, 0.22, 0.01, C['steel'])
        for k in range(11): MT.box(-0.25 + k * 0.05, -0.001, 0, 0.006, 0.006, 0.36, C['steel'])
        G.box(0.45, 0.06, 0, 0.12, 0.12, 0.7, C['glassL']); MT.box(0.45, 0.06, 0.7, 0.14, 0.14, 0.02, C['steel'])
        for k in range(10): S.box(-0.5 - k * 0.0, -0.05 + k * 0.03, k * 0.04, 0.12, 0.04, 0.04, C['concrete'])
    for k in range(8): person(-0.5 + k * 0.14, 0.4 + 0.06 * (k % 2))
    for x in (-0.7, 0.7): lamp(x, 0.08, 0.26)
    car(0.3, -0.12, 0, C['red']); car(-0.4, -0.12, math.pi, C['navy'])
    for k in range(3): MT.box(-0.6 + k * 0.6, 1.55, 0.0, 0.3, 0.08, 0.03, C['white']) if False else None

def st_hbf():
    """Wien Hauptbahnhof: the folded diamond roof (rhombus shells on Y columns) over the platforms,
    the big glass entrance with the name, an office tower and the tall pylon with the clock"""
    tracks(1.25, LW + 0.4, 3, 0.16)
    train(-0.25, 1.17, 3, C['trainW'], C['trainR'], 0.9); train(0.35, 1.33, 2, C['trainG'], C['trainR'], 0.9)
    # diamond roof: a row of rhombus shells, each a flat pyramid pair, on Y-shaped columns
    for row in range(2):
        for k in range(6):
            x = -0.75 + k * 0.3 + (0.15 if row else 0); yy = 0.95 + row * 0.32
            if abs(x) > 0.85: continue
            z = 0.36
            with face(x, yy, 0, z):
                MT.prism([(-0.15, 0, 0), (0, -0.16, 0), (0.15, 0, 0), (0, 0.16, 0)], [(-0.15, 0, 0.01), (0, -0.16, 0.05), (0.15, 0, 0.01), (0, 0.16, 0.05)], C['white'])
                G.cyl(0, 0, 0.012, 0.03, 0.04, C['glassL'], seg=4)
                MT.cyl(0, 0, -0.36, 0.01, 0.28, C['white'], seg=8)
                for a in (0.6, -0.6): MT.cyl(0, 0, -0.08, 0.008, 0.1, C['white'], seg=6, ry=a)
    # entrance hall: glass front under a long white roof plate, the name in big letters
    with face(-0.1, 0.5):
        G.box(0, 0.12, 0, 1.0, 0.24, 0.3, C['glassL'])
        for k in range(21): MT.box(-0.5 + k * 0.05, -0.002, 0, 0.006, 0.008, 0.3, C['white'])
        MT.box(0, 0.1, 0.3, 1.1, 0.34, 0.02, C['white'])
        PT.box(0, -0.072, 0.32, 0.7, 0.006, 0.05, C['white'])
        text('WIEN HAUPTBAHNHOF', 0, -0.078, 0.33, 0.034, C['navy'])
        LIT.box(0, 0.06, 0.12, 0.8, 0.004, 0.08, C['lamp'])
    # office tower and clock pylon
    with face(0.66, 0.6):
        G.box(0, 0.1, 0, 0.24, 0.24, 1.0, C['glass'])
        for f in range(14): MT.box(0, 0.1, f * 0.07 + 0.06, 0.245, 0.245, 0.006, C['white'])
        MT.box(0, 0.1, 1.0, 0.26, 0.26, 0.02, C['white'])
    with face(-0.75, 0.34):
        S.box(0, 0, 0, 0.06, 0.06, 0.62, C['white'])
        PT.cyl(0, -0.031, 0.54, 0.028, 0.004, C['white'], seg=20, rx=math.pi / 2); PT.box(0, -0.034, 0.54, 0.002, 0.002, 0.022, C['dark']); PT.box(0.008, -0.034, 0.545, 0.016, 0.002, 0.002, C['dark'])
        text('HBF', 0, -0.034, 0.44, 0.028, C['navy'])
    for k in range(12): x = -0.6 + k * 0.1; person(x, 0.36 + 0.05 * (k % 3))
    for k in range(4): car(-0.5 + k * 0.34, -0.12, 0, C['gold'] if k % 2 else C['white'])
    for x in (-0.6, 0.0, 0.5): tree(x, 0.18, 0.6)

# ================================================================= one building per street (the rest)
def vtext(word, x, y, z, size, c):
    """letters stacked top to bottom (vertical shop signs)"""
    for i, ch in enumerate(word): text(ch, x, y, z - i * size * 1.05, size, c)

def crates(x, y, n=4):
    for k in range(n):
        PT.box(x + k * 0.034, y, 0.018, 0.03, 0.026, 0.014, C['wood'])
        for q in range(3): LF.sph(x + k * 0.034 - 0.008 + q * 0.008, y, 0.036, 0.006, rng.choice([C['red'], C['gold'], C['leaf2'], C['plasterO']]))
    for k in range(n): PT.box(x + k * 0.034, y, 0, 0.004, 0.004, 0.018, C['woodD'])

def stall(x, y, c, w=0.2):
    with face(x, y):
        PT.box(0, 0, 0, w, 0.1, 0.05, C['wood']); crates(-w / 2 + 0.02, -0.03, int(w / 0.04))
        for sx in (-1, 1): MT.box(sx * (w / 2 - 0.004), 0.04, 0, 0.006, 0.006, 0.13, C['iron'])
        with face(0, 0.05, 0, 0.13):
            CL.prism([(-w / 2 - 0.01, -0.07, -0.02), (w / 2 + 0.01, -0.07, -0.02), (w / 2 + 0.01, 0.01, 0.02), (-w / 2 - 0.01, 0.01, 0.02)],
                     [(-w / 2 - 0.01, -0.07, -0.016), (w / 2 + 0.01, -0.07, -0.016), (w / 2 + 0.01, 0.01, 0.024), (-w / 2 - 0.01, 0.01, 0.024)], c)

def s06_brauhaus():
    """Ottakringer Straße: a red-brick brewhouse with arched windows, copper kettles behind a glass
    gable, the tall chimney with the name, a beer garden under chestnuts, barrels and a dray"""
    y0, W, D = 0.62, 1.0, 0.72
    P.box(-0.2, y0 + D / 2, 0, W, D, FL * 3.6, C['brick'])
    with face(-0.2, y0):
        S.box(0, -0.004, 0, W + 0.006, 0.012, 0.04, C['stone2'])
        for f in range(3):
            for k in range(6):
                x = -W / 2 + (k + 0.5) * W / 6
                if f == 0 and k in (2, 3): continue
                win(x, f * FL * 1.15 + 0.03, 0.07, 0.07, 'arch', C['white'], lit=f == 0)
        G.box(0, -0.0015, 0, 0.26, 0.002, 0.15, C['woodD']); S.cyl(0, -0.0015, 0.15, 0.13, 0.004, C['stone'], seg=24, rx=math.pi / 2)
        G.cyl(0, -0.004, 0.15, 0.11, 0.003, C['woodD'], seg=24, rx=math.pi / 2)
        for f in range(1, 4): S.box(0, -0.006, f * FL * 1.15 - 0.006, W + 0.01, 0.012, 0.01, C['stone'])
        PT.box(0, -0.012, FL * 3.6 - 0.05, 0.5, 0.008, 0.036, C['cream'])
        text('BRAUHAUS 1837', 0, -0.018, FL * 3.6 - 0.044, 0.026, C['redD'])
    gable(R, -0.2, y0 + D / 2, FL * 3.6, W, D, 0.22, C['roofS'])
    # brew hall: glass gable with copper kettles
    with face(0.48, y0 + 0.3):
        G.box(0, 0, 0, 0.34, 0.5, FL * 3.2, C['glassL'])
        for k in range(7): MT.box(-0.17 + k * 0.0567, -0.251, 0, 0.006, 0.004, FL * 3.2, C['iron'])
        for kx in (-0.08, 0.08):
            MT.cyl(kx, 0.0, 0.02, 0.07, 0.14, C['copper'] if False else C['brass'], seg=24); MT.sph(kx, 0.0, 0.16, 0.07, C['brass'], sz=0.8); MT.cyl(kx, 0.0, 0.2, 0.012, 0.18, C['brass'], seg=10)
        gable(G, 0, 0, FL * 3.2, 0.5, 0.34, 0.14, C['glassL'], rz=math.pi / 2)
    # chimney with the name in white bricks
    with face(-0.62, y0 + 0.62):
        S.cyl(0, 0, 0, 0.07, 1.05, C['brick'], seg=16, r2=0.05)
        for z in (0.5, 0.8, 1.0): S.cyl(0, 0, z, 0.068 - z * 0.02, 0.02, C['stone'], seg=16)
        vtext('BRAU', 0, -0.066, 0.72, 0.04, C['white'])
    # beer garden: long tables and benches, chestnuts, barrels, a dray with barrels
    for r in range(2):
        for k in range(3):
            x, yy = -0.55 + k * 0.34, 0.3 + r * 0.16
            PT.box(x, yy, 0.03, 0.24, 0.05, 0.006, C['wood'])
            for sy in (-1, 1): PT.box(x, yy + sy * 0.045, 0.018, 0.24, 0.02, 0.005, C['wood'])
            for q in range(4): person(x - 0.09 + q * 0.06, yy + (0.05 if q % 2 else -0.05), s=0.85)
    for x in (-0.7, 0.0, 0.62): tree(x, 0.16 if x else 0.24, 1.1)
    for k in range(5): PT.cyl(0.5 + (k % 3) * 0.05, 0.46 + (k // 3) * 0.05, (k // 3) * 0.05, 0.022, 0.05, C['wood'], seg=12)
    with face(0.35, -0.12):
        PT.box(0, 0, 0.014, 0.24, 0.08, 0.02, C['greenD'])
        for k in range(3): PT.cyl(-0.07 + k * 0.07, 0, 0.034, 0.025, 0.06, C['wood'], seg=12, ry=math.pi / 2)
        PT.box(0.15, 0, 0.014, 0.06, 0.07, 0.06, C['greenD'])
        for sx in (-0.08, 0.08, 0.16):
            for sy in (-1, 1): PT.cyl(sx, sy * 0.04, 0.014, 0.014, 0.01, C['black'], seg=10, rx=math.pi / 2)

def s08_kino():
    """Thaliastraße: a 1930s neighbourhood cinema: cream facade with a stepped tower carrying the
    lit vertical KINO sign, a marquee with a row of bulbs, poster cases and a ticket booth"""
    y0, W = 0.6, 0.9
    P.box(-0.3, y0 + 0.4, 0, W, 0.8, FL * 3.2, C['cream'])
    with face(-0.3, y0):
        for k in range(5): S.box(-W / 2 + k * W / 4, -0.008, 0, 0.03, 0.016, FL * 3.2, C['plasterO'])   # fluted piers
        G.box(0, -0.0015, 0.012, 0.32, 0.002, 0.14, C['lamp']); LIT.box(0, -0.002, 0.012, 0.3, 0.002, 0.13, C['lamp'])
        for k in range(5): MT.box(-0.15 + k * 0.075, -0.004, 0.012, 0.006, 0.004, 0.14, C['brass'])
        MT.box(0, -0.07, 0.17, 0.6, 0.14, 0.024, C['dark'])                             # marquee
        PT.box(0, -0.14, 0.17, 0.6, 0.006, 0.05, C['white'])
        text('HEUTE: GROSSE PREMIERE', 0, -0.144, 0.183, 0.018, C['black'])
        for k in range(24): GW.sph(-0.29 + k * 0.025, -0.145, 0.166, 0.005, C['lamp'])
        for sx in (-1, 1):
            for q in range(2):
                PT.box(sx * (0.25 + q * 0.1), -0.006, 0.02, 0.07, 0.006, 0.11, C['brass'])
                PT.box(sx * (0.25 + q * 0.1), -0.01, 0.028, 0.058, 0.003, 0.094, rng.choice([C['red'], C['navy'], C['gold'], C['green']]))
        for f in range(1, 3):
            for k in range(6): win(-W / 2 + (k + 0.5) * W / 6, FL * f * 1.05 + 0.06, 0.06, 0.07, 'plain', C['white'])
        S.box(0, -0.004, FL * 3.2, W + 0.02, 0.02, 0.014, C['plasterO'])
    # stepped tower and the sign
    with face(-0.3, y0 + 0.06):
        for q in range(3): P.box(0, 0, FL * 3.2 + q * 0.07, 0.24 - q * 0.05, 0.12 - q * 0.02, 0.07, C['cream'])
        PT.box(0, -0.09, FL * 2.2, 0.07, 0.03, 0.4, C['red'])
        vtext('KINO', 0, -0.106, FL * 2.2 + 0.32, 0.07, C['lamp'])
        MT.cyl(0, 0, FL * 3.2 + 0.21, 0.004, 0.1, C['iron'], seg=6)
    S.box(-0.3, y0 + 0.4, FL * 3.2, W, 0.8, 0.012, C['zinc'])
    gz_house(0.48, 0.6, 4, C['plasterG'], shops=[(0, 0.4, C['greenD'], C['canvasG'], C['canvasS'], 'TRAFIK')])
    with face(-0.3, 0.32):    # ticket booth
        G.box(0, 0, 0, 0.1, 0.07, 0.12, C['glassL']); MT.box(0, 0, 0.12, 0.12, 0.09, 0.012, C['brass'])
    for k in range(7): person(-0.6 + k * 0.08, 0.22 + 0.04 * (k % 2))
    lamp(-0.78, 0.12, 0.24); lamp(0.2, 0.12, 0.24)

def s09_markt():
    """Meidlinger Hauptstraße: the market: a long iron-and-glass hall with a barrel roof on brick
    walls, rows of stalls with striped awnings, fruit and flower crates, the crowd"""
    y0 = 0.82; L, Dh = 1.3, 0.5
    S.box(0, y0 + Dh / 2, 0, L, Dh, FL * 1.6, C['brick'])
    with face(0, y0):
        for k in range(7):
            x = -L / 2 + (k + 0.5) * L / 7
            G.box(x, -0.0015, 0.02, 0.1, 0.002, 0.1, C['glass']); G.cyl(x, -0.0015, 0.12, 0.05, 0.002, C['glass'], seg=16, rx=math.pi / 2)
            S.box(x, -0.006, 0.17, 0.024, 0.01, 0.02, C['stone'])
        S.box(0, -0.006, FL * 1.6, L + 0.02, 0.014, 0.014, C['stone'])
        PT.box(0, -0.012, FL * 1.6 + 0.12, 0.4, 0.006, 0.04, C['greenD'])
        text('MARKTHALLE', 0, -0.016, FL * 1.6 + 0.128, 0.026, C['gold'])
    G.cyl(-L / 2 + 0.003, y0 + Dh / 2, FL * 1.6, Dh / 2, L - 0.006, C['glassL'], seg=24, ry=math.pi / 2)   # ends just inside the brick gables (no z-fighting)
    for k in range(9): MT.cyl(-L / 2 + k * L / 8, y0 + Dh / 2, FL * 1.6, Dh / 2 + 0.004, 0.012, C['greenD'], seg=24, ry=math.pi / 2)
    S.box(0, y0 + Dh / 2, FL * 1.6 - 0.004, L, Dh, 0.004, C['brick'])
    # stalls on the pavement, two rows
    cs = [C['canvasR'], C['canvasG'], C['canvasN'], C['plasterO'], C['canvasR']]
    for k in range(5): stall(-0.6 + k * 0.3, 0.6, cs[k])
    for k in range(4): stall(-0.45 + k * 0.3, 0.32, cs[(k + 2) % 5])
    for k in range(14): person(-0.7 + k * 0.105, 0.46 + 0.04 * (k % 3) - 0.02)
    for k in range(3): LF.sph(0.7, 0.2 + k * 0.05, 0.02, 0.02, rng.choice([C['red'], C['gold'], C['plasterR']]))
    tree(-0.75, 0.18, 0.9); tree(0.75, 0.6, 0.8)

def s13_kirche():
    """Wiedner Hauptstraße: a baroque parish church: ochre front with white pilasters, a pediment and
    a round window, twin towers with green onion domes and gilt crosses, a square with lime trees"""
    y0 = 0.6
    P.box(0, y0 + 0.55, 0, 0.5, 0.9, FL * 4.2, C['plasterY'])
    gable(R, 0, y0 + 0.55, FL * 4.2, 0.9, 0.5, 0.2, C['roofT'], rz=math.pi / 2)
    with face(0, y0 + 0.1):
        P.box(0, 0, 0, 0.5, 0.02, FL * 4.6, C['plasterY'])
        with face(0, -0.01):
            for sx in (-1, 1):
                for q in (0.1, 0.22): S.box(sx * q, -0.008, 0, 0.026, 0.016, FL * 4.4, C['white'])
            door(0, 0.1, 0.18, C['woodD'], arch=True, lamp=False)
            G.cyl(0, -0.0015, FL * 3.0, 0.05, 0.002, C['glassL'], seg=24, rx=math.pi / 2); S.cyl(0, -0.001, FL * 3.0, 0.058, 0.002, C['white'], seg=24, rx=math.pi / 2)
            for sx in (-1, 1): win(sx * 0.16, FL * 2.2, 0.05, 0.11, 'arch', C['white'])
            cornice(0.5, FL * 4.4, C['white'], depth=0.02)
            S.prism([(-0.26, -0.02, FL * 4.6), (0.26, -0.02, FL * 4.6), (0.26, 0.0, FL * 4.6), (-0.26, 0.0, FL * 4.6)],
                    [(-0.002, -0.02, FL * 4.6 + 0.14), (0.002, -0.02, FL * 4.6 + 0.14), (0.002, 0.0, FL * 4.6 + 0.14), (-0.002, 0.0, FL * 4.6 + 0.14)], C['white'])
            text('AD MDCCXX', 0, -0.024, FL * 4.6 + 0.03, 0.022, C['gold'])
    for sx in (-1, 1):
        with face(sx * 0.36, y0 + 0.16):
            P.box(0, 0, 0, 0.2, 0.2, FL * 7.0, C['plasterY'])
            for q in (-1, 1): S.box(q * 0.09, -0.1, 0, 0.02, 0.012, FL * 7.0, C['white'])
            for f in (3, 5): win(0, FL * f, 0.06, 0.11, 'arch', C['white'], lit=False)
            S.box(0, 0, FL * 7.0, 0.22, 0.22, 0.016, C['white'])
            PT.cyl(0, -0.101, FL * 6.3, 0.035, 0.004, C['white'], seg=20, rx=math.pi / 2)
            PT.box(0, -0.104, FL * 6.3, 0.003, 0.002, 0.026, C['dark']); PT.box(0.008, -0.104, FL * 6.3 + 0.008, 0.016, 0.002, 0.003, C['dark'])
            R.cyl(0, 0, FL * 7.0 + 0.016, 0.09, 0.05, C['copper'], seg=16, r2=0.08)
            R.sph(0, 0, FL * 7.0 + 0.1, 0.09, C['copper'], sz=1.1, seg=16)
            R.sph(0, 0, FL * 7.0 + 0.21, 0.035, C['copper'], sz=1.4, seg=12)
            MT.cyl(0, 0, FL * 7.0 + 0.24, 0.004, 0.09, C['gold'], seg=6); MT.box(0, 0, FL * 7.0 + 0.3, 0.04, 0.004, 0.006, C['gold'])
    # square: cobbles, lime trees, benches, a market woman
    CB.box(0, 0.38, 0, 1.4, 0.4, 0.004, C['cobble'])
    for x in (-0.65, -0.4, 0.4, 0.65): tree(x, 0.3, 1.0)
    bench(-0.25, 0.22); bench(0.25, 0.22)
    for k in range(5): person(-0.2 + k * 0.1, 0.4 + 0.04 * (k % 2))

def s14_theater():
    """Josefstädter Straße: a small classical theatre: a portico of four columns with a pediment,
    tall lit doors, lanterns and playbills, the name in gold, Biedermeier houses either side"""
    y0 = 0.6
    P.box(0, y0 + 0.4, 0, 0.8, 0.8, FL * 3.6, C['plasterG'])
    with face(0, y0):
        S.box(0, -0.004, 0, 0.802, 0.012, 0.03, C['stone2'])
        for k in range(3):
            x = -0.16 + k * 0.16
            LIT.box(x, -0.0015, 0.03, 0.08, 0.002, 0.15, C['lamp']); MT.box(x, -0.004, 0.03, 0.006, 0.004, 0.15, C['brass'])
        for k in range(6): win(-0.35 + k * 0.14, FL * 2.0, 0.06, 0.1, 'arch' if 1 <= k <= 4 else 'ped', C['white'], lit=True)
        cornice(0.8, FL * 3.6, C['white'], depth=0.024)
    with face(0, y0 - 0.12):     # portico
        S.box(0, 0.06, 0, 0.5, 0.12, 0.02, C['stone'])
        for k in range(4): S.cyl(-0.18 + k * 0.12, 0.0, 0.02, 0.018, FL * 2.6, C['marble'], seg=14)
        S.box(0, 0.06, FL * 2.6 + 0.02, 0.52, 0.14, 0.04, C['white'])
        text('THEATER', 0, -0.012, FL * 2.6 + 0.028, 0.026, C['gold'])
        S.prism([(-0.27, -0.01, FL * 2.6 + 0.06), (0.27, -0.01, FL * 2.6 + 0.06), (0.27, 0.13, FL * 2.6 + 0.06), (-0.27, 0.13, FL * 2.6 + 0.06)],
                [(-0.002, -0.01, FL * 2.6 + 0.16), (0.002, -0.01, FL * 2.6 + 0.16), (0.002, 0.13, FL * 2.6 + 0.16), (-0.002, 0.13, FL * 2.6 + 0.16)], C['white'])
        S.sph(0, -0.012, FL * 2.6 + 0.1, 0.02, C['gold'], sz=0.6)
    hip(R, 0, y0 + 0.4, FL * 3.6 + 0.02, 0.82, 0.82, 0.16, C['roofS'])
    for sx in (-1, 1):
        x = sx * 0.62
        P.box(x, y0 + 0.35, 0, 0.36, 0.7, FL * 3, C['plasterR'] if sx < 0 else C['plasterY'])
        with face(x, y0):
            for f in range(3):
                for k in range(3): win(-0.12 + k * 0.12, f * FL + 0.03, 0.05, 0.075, 'cap', C['white'], shut=C['green'] if f else None)
        gable(R, x, y0 + 0.35, FL * 3, 0.7, 0.36, 0.14, C['roofT'], rz=math.pi / 2)
    for sx in (-1, 1):
        MT.cyl(sx * 0.33, 0.36, 0, 0.012, 0.03, C['iron'], seg=8); PT.box(sx * 0.33, 0.36, 0.03, 0.05, 0.05, 0.14, C['dark'])
        PT.box(sx * 0.33, 0.334, 0.05, 0.04, 0.002, 0.1, rng.choice([C['red'], C['gold']]))
        lamp(sx * 0.42, 0.24, 0.24)
    for k in range(8): person(-0.25 + k * 0.07, 0.3 + 0.05 * (k % 2), C['black'] if k % 3 else C['redD'])

def s16_konditorei():
    """Taborstraße: a pastel Biedermeier house with a Konditorei: pink-and-white awning, gold
    letters, window cases full of cakes, little marble tables outside, flower boxes upstairs"""
    y0, W = 0.62, 0.86
    P.box(-0.32, y0 + 0.35, 0, W, 0.7, FL * 3.3, C['plasterR'])
    with face(-0.32, y0):
        S.box(0, -0.004, 0, W + 0.006, 0.012, 0.03, C['stone2'])
        for k, x in enumerate((-0.3, 0.0, 0.3)):
            if k == 1: door(x, 0.08, 0.13, C['white'], arch=True, lamp=False); continue
            LIT.box(x, -0.0015, 0.04, 0.2, 0.002, 0.1, C['lamp'])
            PT.box(x, -0.006, 0.04, 0.2, 0.008, 0.006, C['white'])
            for q in range(5): PT.cyl(x - 0.08 + q * 0.04, -0.012, 0.046, 0.012, 0.012, rng.choice([C['plasterR'], C['woodD'], C['cream'], C['red']]), seg=12)
            for sx in (-1, 1): PT.box(x + sx * 0.1, -0.004, 0.04, 0.008, 0.008, 0.1, C['white'])
        awning(0, FL * 1.4, W - 0.04, C['plasterR'], C['white'], depth=0.08, drop=0.03)
        PT.box(0, -0.008, FL * 1.45, W - 0.04, 0.008, 0.034, C['white'])
        text('KONDITOREI ZUCKERL', 0, -0.014, FL * 1.45 + 0.006, 0.024, C['gold'])
        for f in (1, 2):
            for k in range(6):
                x = -W / 2 + (k + 0.5) * W / 6
                win(x, FL * (f + 0.6), 0.055, 0.08, 'ped' if f == 1 else 'cap', C['white'])
                flowerbox(x, FL * (f + 0.6) - 0.006, 0.06)
        cornice(W, FL * 3.3, C['white'], depth=0.02)
    hip(R, -0.32, y0 + 0.35, FL * 3.3 + 0.02, W + 0.02, 0.72, 0.14, C['roofT'])
    gz_house(0.48, 0.66, 4, C['plasterW'], shops=[(0, 0.38, C['navy'], C['canvasN'], None, 'MODE')], roofc=C['roofT'])
    for k in range(4): table(-0.62 + k * 0.17, 0.42, C['plasterR'] if k % 2 else C['white'])
    for k in range(6): person(-0.66 + k * 0.12, 0.36 + 0.06 * (k % 2))
    lamp(-0.8, 0.12, 0.24); tree(0.05, 0.2, 0.8)

def s18_variete():
    """Praterstraße: a rounded corner building with a glowing Varieté marquee and chaser lights,
    and a balloon seller on the pavement"""
    y0 = 0.6
    P.box(-0.2, y0 + 0.4, 0, 1.0, 0.8, FL * 4, C['plasterY'])
    P.cyl(0.53, y0 + 0.1, 0, 0.2, FL * 4, C['plasterY'], seg=24)   # the round drum stands free on the right
    with face(-0.2, y0):
        for f in range(1, 4):
            for k in range(7): win(-0.45 + k * 0.15, FL * f + 0.03, 0.06, 0.08, 'ped' if f == 1 else 'cap', C['white'])
        cornice(1.0, FL * 4, C['white'], depth=0.024)
        LIT.box(0.0, -0.0015, 0.02, 0.6, 0.002, 0.08, C['lamp'])
        PT.box(0, -0.03, FL * 0.9, 0.7, 0.06, 0.04, C['redD'])
        text('VARIETÉ', 0, -0.062, FL * 0.9 + 0.006, 0.03, C['lamp'], ext=0.004)
        for k in range(28): GW.sph(-0.34 + k * 0.025, -0.064, FL * 0.9 + 0.044, 0.005, C['lamp'] if k % 2 else C['red'])
    with face(0.53, y0 + 0.1):
        for f in range(1, 4):
            for a in range(3):
                ang = math.radians(270 + a * 35)
                with face(math.cos(ang) * 0.2, math.sin(ang) * 0.2, ang + math.pi / 2):
                    win(0, FL * f + 0.03, 0.05, 0.08, 'cap', C['white'])
        R.sph(0, 0, FL * 4, 0.2, C['copper'], sz=0.8, seg=20); MT.cyl(0, 0, FL * 4 + 0.15, 0.004, 0.1, C['gold'], seg=6)
        PT.cyl(0, 0, FL * 0.88, 0.21, 0.04, C['redD'], seg=24)
    mansard(R, -0.2, y0 + 0.4, FL * 4 + 0.012, 1.0, 0.8, 0.12, 0.05, C['roofS'], flat=C['zinc'])
    # (the merry-go-round on the left was cut at the lot edge in the game: its poles, horses and bulbs floated)
    with face(0.1, 0.24):
        person(0, 0, C['green'])
        for k in range(5): MT.cyl(0.0, 0.0, 0.08, 0.0008, 0.12, C['white'], seg=4); PT.sph(-0.03 + k * 0.015, 0.0, 0.2 + 0.02 * (k % 2), 0.014, rng.choice([C['red'], C['gold'], C['navy'], C['green']]))
    for k in range(9): person(-0.6 + k * 0.09, 0.3 + 0.05 * (k % 2))
    lamp(-0.8, 0.12, 0.24); lamp(0.78, 0.12, 0.24)

def s19_apotheke():
    """Alser Straße: an old pharmacy in a Gründerzeit house (carved wooden front, green light) and a
    bright modern clinic block next door with ribbon windows and a glass entrance"""
    gz_house(-0.36, 0.84, 5, C['plasterW'], shops=[(-0.16, 0.36, C['woodD'], None, None, 'APOTHEKE'), (0.24, 0.22, C['navy'], C['canvasN'], None, None)])
    with face(-0.36 - 0.16 + 0.24, 0.56 - 0.04):
        MT.box(0, 0, FL * 1.0, 0.004, 0.04, 0.004, C['iron'])
        GW.box(0, -0.03, FL * 0.95, 0.012, 0.05, 0.05, C['leaf2']); GW.box(0, -0.03, FL * 0.95 + 0.016, 0.016, 0.018, 0.018, C['white'])   # cross stands proud of the sign (no shared faces)
    with face(0.45, 0.6):
        P.box(0, 0.35, 0, 0.6, 0.7, FL * 6.2, C['white'])
        for f in range(1, 6):
            G.box(0, -0.0015, FL * f + 0.03, 0.56, 0.002, 0.06, C['glass'])
            S.box(0, -0.006, FL * f + 0.018, 0.6, 0.012, 0.01, C['concrete'])
        G.box(0, -0.0015, 0.0, 0.3, 0.002, 0.1, C['glassL']); MT.box(0, -0.05, 0.1, 0.36, 0.1, 0.008, C['white'])
        for sx in (-1, 1): MT.cyl(sx * 0.16, -0.09, 0, 0.004, 0.1, C['white'], seg=6)
        PT.box(0, -0.006, FL * 6.2 - 0.05, 0.3, 0.006, 0.036, C['white'])
        text('KLINIK', 0, -0.01, FL * 6.2 - 0.044, 0.028, C['navy'])
        S.box(0, 0.35, FL * 6.2, 0.62, 0.72, 0.016, C['concrete'])
        MT.box(0.15, 0.45, FL * 6.2 + 0.016, 0.16, 0.16, 0.06, C['zinc'])
    for k in range(7): person(-0.7 + k * 0.2, 0.28 + 0.05 * (k % 2))
    bench(0.1, 0.22); tree(-0.1, 0.2, 0.8); tree(0.75, 0.2, 0.8)

def s21_loft():
    """Neubaugasse: an old brick factory turned into lofts: huge steel windows, a rooftop garden,
    a mural on the side, a bike shop, a vintage store and a café with a neon sign"""
    y0, W = 0.6, 1.3
    P.box(0, y0 + 0.42, 0, W, 0.84, FL * 4.4, C['brick'])
    with face(0, y0):
        S.box(0, -0.004, 0, W + 0.006, 0.012, 0.02, C['concrete'])
        names = [('RADL', C['green']), ('VINTAGE', C['plasterO']), ('KAFFEE', C['navy'])]
        for i, (nm, c) in enumerate(names):
            x = -0.43 + i * 0.43
            shopfront(x, 0.34, FL * 1.1, C['iron'], sign=C['iron'])
            text(nm, x, -0.014, FL * 1.1 + 0.008, 0.02, C['lamp'] if i == 2 else C['white'])
        for f in range(1, 4):
            for k in range(5):
                x = -W / 2 + (k + 0.5) * W / 5
                G.box(x, -0.0015, FL * (f + 0.15) + 0.01, 0.2, 0.002, 0.09, C['lamp'] if rng.random() < 0.3 else C['glass'])
                for q in range(5): MT.box(x - 0.1 + q * 0.05, -0.004, FL * (f + 0.15) + 0.01, 0.004, 0.004, 0.09, C['iron'])
                for q in range(3): MT.box(x, -0.004, FL * (f + 0.15) + 0.01 + q * 0.045, 0.2, 0.004, 0.004, C['iron'])
                S.box(x, -0.006, FL * (f + 0.15) + 0.1, 0.22, 0.012, 0.012, C['stone2'])
        S.box(0, -0.004, FL * 4.4 - 0.02, W + 0.01, 0.012, 0.02, C['stone2'])
    with face(-W / 2, y0 + 0.42, -math.pi / 2):    # the mural
        for k in range(12):
            PT.box(-0.38 + k * 0.07, -0.002, 0.05, 0.07, 0.003, FL * 3.6, [C['gold'], C['plasterO'], C['red'], C['navy'], C['green'], C['plasterR']][k % 6])
        PT.cyl(0.05, -0.0035, FL * 2.4, 0.12, 0.003, C['white'], seg=28, rx=math.pi / 2)
    # rooftop: decking, planters, trees, people
    with face(0, y0 + 0.42, 0, FL * 4.4):
        PT.box(0, 0, 0, W - 0.06, 0.78, 0.008, C['wood'])
        for k in range(6): PT.box(-0.55 + k * 0.22, -0.34, 0.008, 0.16, 0.05, 0.04, C['woodD']); LF.box(-0.55 + k * 0.22, -0.34, 0.048, 0.15, 0.045, 0.03, C['leaf'])
        for x in (-0.45, 0.0, 0.45): tree(x, 0.2, 0.7)
        for k in range(5): person(-0.4 + k * 0.2, 0.0 + 0.05 * (k % 2))
        S.box(0, 0, 0, W, 0.84, 0.0, C['brick'])
    for k in range(8): MT.box(-0.62 + k * 0.04, 0.4, 0, 0.004, 0.06, 0.05, rng.choice([C['red'], C['navy'], C['green'], C['gold']]))
    for k in range(6): person(-0.2 + k * 0.14, 0.3 + 0.05 * (k % 2))
    tree(0.7, 0.2, 0.9)

def s23_jugendstil():
    """Linke Wienzeile: an Art Nouveau apartment house whose whole front is a painted tile garden of
    climbing red roses and green tendrils, gilt medallions on the neighbour, and the market stalls
    of the street market in front"""
    y0, W = 0.62, 0.82
    P.box(-0.34, y0 + 0.36, 0, W, 0.72, FL * 5.4, C['cream'])
    with face(-0.34, y0):
        S.box(0, -0.004, 0, W + 0.006, 0.012, FL * 1.2, C['stone'])
        with face(0, -0.01):
            shopfront(0, 0.6, FL * 1.0, C['greenD'], C['canvasG'], C['canvasS'], sign=C['greenD'])
            text('BLUMEN & OBST', 0, -0.014, FL * 1.0 + 0.007, 0.018, C['gold'])
        for f in range(1, 5):
            for k in range(6): win(-W / 2 + (k + 0.5) * W / 6, FL * (f + 0.25), 0.05, 0.08, 'plain', C['white'])
        # the tile garden: rose clusters spreading up and out
        for k in range(160):
            x = rng.uniform(-W / 2 + 0.02, W / 2 - 0.02); z = rng.uniform(FL * 1.3, FL * 5.2)
            spread = (z - FL * 1.3) / (FL * 4)
            if abs(x) > 0.08 + spread * W * 0.5: continue
            if any(abs(x - (-W / 2 + (q + 0.5) * W / 6)) < 0.035 for q in range(6)) and (z % FL) > 0.02: continue
            PT.box(x, -0.0012, z, 0.014, 0.002, 0.014, rng.choice([C['red'], C['red'], C['plasterR'], C['leaf'], C['leaf2'], C['greenD']]))
        cornice(W, FL * 5.4, C['white'], depth=0.04)
        for k in range(8): PT.box(-W / 2 + (k + 0.5) * W / 8, -0.044, FL * 5.4 + 0.022, 0.04, 0.004, 0.014, C['red'])
    hip(R, -0.34, y0 + 0.36, FL * 5.4 + 0.022, W + 0.02, 0.74, 0.14, C['roofS'])
    # neighbour with gilt medallions and gold leaves
    with face(0.45, y0):
        P.box(0, 0.36, 0, 0.7, 0.72, FL * 5.4, C['white'])
        for f in range(1, 5):
            for k in range(5): win(-0.28 + k * 0.14, FL * (f + 0.25), 0.05, 0.08, 'cap', C['gold'])
        for k in range(4):
            MT.cyl(-0.21 + k * 0.14, -0.002, FL * 4.0 + 0.0, 0.032, 0.004, C['gold'], seg=24, rx=math.pi / 2)
            MT.sph(-0.21 + k * 0.14, -0.006, FL * 4.0 + 0.002, 0.012, C['gold'])
        for k in range(10): MT.box(-0.32 + k * 0.071, -0.003, FL * 5.2, 0.03, 0.004, 0.04, C['gold'], rz=0)
        S.box(0, -0.004, 0, 0.7, 0.012, FL * 1.2, C['stone'])
        with face(0, -0.01): shopfront(0, 0.5, FL * 1.0, C['iron'], C['canvasN'], None, sign=C['iron'])
        cornice(0.7, FL * 5.4, C['white'], depth=0.04)
        mansard(R, 0, 0.36, FL * 5.4 + 0.02, 0.72, 0.74, 0.12, 0.05, C['copper'], flat=C['zinc'])
    # street market stalls with green roofs
    for k in range(4):
        with face(-0.6 + k * 0.4, 0.3):
            PT.box(0, 0, 0, 0.3, 0.14, 0.1, C['greenD']); crates(-0.13, -0.08, 8)
            R.prism([(-0.17, -0.1, 0.1), (0.17, -0.1, 0.1), (0.17, 0.09, 0.1), (-0.17, 0.09, 0.1)], [(-0.15, -0.0, 0.16), (0.15, -0.0, 0.16), (0.15, 0.01, 0.16), (-0.15, 0.01, 0.16)], C['greenD'])
            for q in range(3): GW.sph(-0.1 + q * 0.1, -0.09, 0.096, 0.006, C['lamp'])
    for k in range(10): person(-0.7 + k * 0.15, 0.14 + 0.03 * (k % 2))

def s24_kaufhaus():
    """Mariahilfer Straße: a big department store: a glass curtain wall over four floors with the
    escalators zig-zagging behind it, a stone cornice, huge letters on the roof, revolving doors,
    banners and a crowd with shopping bags"""
    y0, W = 0.58, 1.5
    G.box(0, y0 + 0.45, 0, W, 0.9, FL * 5.2, C['glassL'])
    with face(0, y0):
        for f in range(1, 6): S.box(0, -0.006, FL * f, W + 0.01, 0.014, 0.014, C['stone'])
        for k in range(16): MT.box(-W / 2 + k * W / 15, -0.004, 0, 0.008, 0.008, FL * 5.2, C['dark'])
        for f in range(1, 5):           # escalators seen through the glass
            with face(-0.2 + (0.25 if f % 2 else -0.25), 0.06, 0, FL * f):
                MT.box(0, 0, -0.02, 0.4, 0.04, 0.012, C['steel'], rx=0) if False else None
                PT.prism([(-0.2, -0.02, 0), (-0.18, -0.02, 0), (-0.18, 0.02, 0), (-0.2, 0.02, 0)], [(0.18, -0.02, FL - 0.02), (0.2, -0.02, FL - 0.02), (0.2, 0.02, FL - 0.02), (0.18, 0.02, FL - 0.02)], C['steel'])
        for f in range(5):
            for k in range(14): (LIT if rng.random() < 0.5 else G).box(-W / 2 + (k + 0.5) * W / 14, 0.04, FL * f + 0.04, 0.05, 0.002, 0.04, C['lamp'] if rng.random() < 0.5 else C['red'])
        S.box(0, 0.45 - 0.004, FL * 5.2, W + 0.04, 0.94, 0.03, C['stone'])
        text('KAUFHAUS', 0, -0.02, FL * 5.2 + 0.034, 0.1, C['red'], ext=0.008)
        for k in range(3): MT.cyl(-0.3 + k * 0.3, -0.03, 0, 0.05, 0.13, C['brass'], seg=16); G.cyl(-0.3 + k * 0.3, -0.03, 0, 0.048, 0.13, C['glassL'], seg=16)
        MT.box(0, -0.06, 0.15, 1.0, 0.12, 0.01, C['dark'])
        for k in range(4): CL.box(-0.6 + k * 0.4, -0.012, FL * 2, 0.06, 0.004, FL * 2.4, [C['red'], C['gold'], C['red'], C['gold']][k])
    for k in range(18):
        x = -0.75 + k * 0.088; yy = 0.18 + 0.08 * (k % 3)
        person(x, yy); PT.box(x + 0.018, yy, 0.03, 0.016, 0.006, 0.02, rng.choice([C['red'], C['gold'], C['white'], C['navy']]))
    for x in (-0.78, 0.78): tree(x, 0.12, 0.8)

def s27_museum():
    """Burgring: a Ringstraße museum: a long sandstone palace with a giant central dome on a drum,
    lantern and gilt top, little corner domes, statues on the balustrade and a formal garden with a
    monument in front"""
    y0, W = 0.56, 1.55
    P.box(0, y0 + 0.45, 0, W, 0.9, FL * 4.4, C['sandst'])
    with face(0, y0):
        S.box(0, -0.008, 0, W + 0.012, 0.02, FL * 1.4, C['stone2'])
        with face(0, -0.018):
            for k in range(11):
                x = -W / 2 + (k + 0.5) * W / 11
                if k == 5: door(x, 0.1, 0.13, C['woodD'], arch=True, lamp=False); continue
                win(x, 0.03, 0.06, 0.08, 'arch', C['white'])
        for k in range(11):
            x = -W / 2 + (k + 0.5) * W / 11
            win(x, FL * 1.7, 0.06, 0.12, 'arch', C['white'])
            win(x, FL * 3.3, 0.05, 0.06, 'cap', C['white'])
        for k in range(12): S.cyl(-W / 2 + k * W / 11, -0.016, FL * 1.45, 0.012, FL * 2.7, C['stone'], seg=10)
        cornice(W, FL * 4.4, C['stone'], depth=0.04)
        text('KUNST UND GESCHICHTE', 0, -0.044, FL * 4.4 - 0.05, 0.026, C['gold'])
        for k in range(12):
            S.cyl(-W / 2 + k * W / 11, -0.02, FL * 4.4 + 0.024, 0.012, 0.014, C['stone'], seg=8)
            P.sph(-W / 2 + k * W / 11, -0.02, FL * 4.4 + 0.07, 0.016, C['stone2'], sz=2.4)   # statues
    S.box(0, y0 + 0.45, FL * 4.4 + 0.02, W - 0.04, 0.86, 0.01, C['zinc'])
    with face(0, y0 + 0.45, 0, FL * 4.4):
        P.cyl(0, 0, 0, 0.22, 0.14, C['sandst'], seg=8)
        for k in range(8):
            a = k / 8 * math.tau + math.pi / 8
            with face(math.cos(a) * 0.205, math.sin(a) * 0.205, a + math.pi / 2): win(0, 0.03, 0.05, 0.08, 'arch', C['white'], lit=False)
        R.sph(0, 0, 0.14, 0.22, C['copper'], sz=1.2, seg=24)
        P.cyl(0, 0, 0.38, 0.05, 0.08, C['sandst'], seg=8); R.sph(0, 0, 0.46, 0.05, C['copper'], sz=1.3)
        MT.cyl(0, 0, 0.5, 0.004, 0.08, C['gold'], seg=6); MT.sph(0, 0, 0.58, 0.012, C['gold'])
    for sx in (-1, 1):
        with face(sx * (W / 2 - 0.1), y0 + 0.1, 0, FL * 4.4):
            P.cyl(0, 0, 0, 0.08, 0.06, C['sandst'], seg=8); R.sph(0, 0, 0.06, 0.08, C['copper'], sz=1.1)
    # formal garden: hedges, gravel, a monument on a plinth
    PT.box(0, 0.32, 0, 1.4, 0.36, 0.003, C['beige'])
    for sx in (-1, 1):
        for q in range(2): LF.box(sx * (0.3 + q * 0.3), 0.32, 0.003, 0.22, 0.24, 0.03, C['greenD'])
    S.box(0, 0.32, 0.003, 0.12, 0.12, 0.08, C['granite']); MT.box(0, 0.32, 0.083, 0.05, 0.04, 0.06, C['copper']); MT.sph(0, 0.32, 0.16, 0.02, C['copper'])
    for k in range(6): person(-0.5 + k * 0.2, 0.14)

def s31_palais():
    """Freyung: a baroque palais on the square: rusticated base, giant pilasters, a projecting centre
    with a balcony on atlas figures and a pediment, statues on the roof, and a round fountain with a
    figure in front"""
    y0, W = 0.62, 1.45
    P.box(0, y0 + 0.4, 0, W, 0.8, FL * 4.2, C['plasterY'])
    with face(0, y0):
        S.box(0, -0.008, 0, W + 0.012, 0.018, FL * 1.3, C['stone'])
        for k in range(int(FL * 1.3 / 0.026)): S.box(0, -0.018, k * 0.026 + 0.022, W + 0.016, 0.004, 0.004, C['stone2'])
        with face(0, -0.018):
            for k in range(9):
                x = -W / 2 + (k + 0.5) * W / 9
                if k == 4: door(x, 0.11, 0.14, C['woodD'], arch=True); continue
                win(x, 0.03, 0.05, 0.08, 'cap', C['white'])
        for k in range(10): S.box(-W / 2 + k * W / 9, -0.01, FL * 1.3, 0.024, 0.016, FL * 2.7, C['white'])
        for k in range(9):
            x = -W / 2 + (k + 0.5) * W / 9
            win(x, FL * 1.5, 0.06, 0.11, 'ped', C['white'])
            win(x, FL * 2.8, 0.05, 0.07, 'cap', C['white'])
        cornice(W, FL * 4.0, C['white'], depth=0.04)
        # centre: balcony on two figures, pediment with a gilt crest
        P.box(0, -0.02, FL * 1.3, 0.34, 0.04, FL * 2.9, C['plasterY'])
        with face(0, -0.04):
            balcony(0, FL * 1.4, 0.3, 0.06)
            for xx in (-0.1, 0.0, 0.1):
                win(xx, FL * 1.5, 0.06, 0.11, 'arch' if xx == 0 else 'ped', C['white'])
                win(xx, FL * 2.8, 0.05, 0.07, 'cap', C['white'])
            for sx in (-1, 1): S.cyl(sx * 0.07, -0.03, 0.0, 0.016, FL * 1.4, C['stone2'], seg=10); S.sph(sx * 0.07, -0.03, FL * 1.4 - 0.01, 0.018, C['stone2'])
            S.prism([(-0.19, -0.02, FL * 4.2), (0.19, -0.02, FL * 4.2), (0.19, 0.02, FL * 4.2), (-0.19, 0.02, FL * 4.2)],
                    [(-0.002, -0.02, FL * 4.2 + 0.12), (0.002, -0.02, FL * 4.2 + 0.12), (0.002, 0.02, FL * 4.2 + 0.12), (-0.002, 0.02, FL * 4.2 + 0.12)], C['white'])
            MT.sph(0, -0.024, FL * 4.2 + 0.05, 0.026, C['gold'], sz=0.8)
        for k in range(6): S.sph(-0.65 + k * 0.26, -0.02, FL * 4.2 + 0.05, 0.018, C['stone2'], sz=2.4)
    mansard(R, 0, y0 + 0.4, FL * 4.2, W + 0.02, 0.82, 0.14, 0.06, C['roofS'], flat=C['zinc'])
    # fountain
    with face(0, 0.3):
        S.cyl(0, 0, 0, 0.2, 0.05, C['granite'], seg=32); G.cyl(0, 0, 0.04, 0.185, 0.006, C['water'], seg=32)
        S.cyl(0, 0, 0.05, 0.03, 0.14, C['stone'], seg=12); S.cyl(0, 0, 0.13, 0.08, 0.012, C['stone'], seg=20)
        MT.cyl(0, 0, 0.19, 0.012, 0.05, C['copper'], seg=10); MT.sph(0, 0, 0.25, 0.014, C['copper'])
        for k in range(6):
            a = k / 6 * math.tau
            G.sph(math.cos(a) * 0.07, math.sin(a) * 0.07, 0.1, 0.01, C['glassL'], sz=3)
    for k in range(7): person(-0.6 + k * 0.2, 0.2 + 0.06 * (k % 2))
    for x in (-0.7, 0.7): lamp(x, 0.3, 0.26)
    CB.box(0, 0.32, 0, 1.5, 0.5, 0.003, C['cobble'])

def s37_graben():
    """Graben: an elegant Art Nouveau commercial house (two glass shop floors in a bronze frame, a
    glass studio on the roof with a gilt clock) and a baroque column of white clouds with a golden
    sunburst in the middle of the pedestrian street"""
    y0, W = 0.62, 1.1
    P.box(-0.12, y0 + 0.36, 0, W, 0.72, FL * 5.6, C['marble'])
    with face(-0.12, y0):
        G.box(0, -0.0015, 0, W - 0.04, 0.002, FL * 2.1, C['lamp'])
        for k in range(12): MT.box(-W / 2 + 0.02 + k * (W - 0.04) / 11, -0.004, 0, 0.01, 0.008, FL * 2.1, C['brass'])
        for f in (0.55, 1.1, 2.1): MT.box(0, -0.004, FL * f, W - 0.03, 0.01, 0.01, C['brass'])
        for k in range(4): awning(-0.39 + k * 0.26, FL * 1.05, 0.22, C['black'], None, depth=0.05, drop=0.02)
        for f in range(3, 6):
            for k in range(8): win(-W / 2 + (k + 0.5) * W / 8, FL * (f - 0.6), 0.06, 0.08, 'cap', C['gold'] if f == 3 else C['white'])
        for k in range(9): S.box(-W / 2 + k * W / 8, -0.008, FL * 2.1, 0.014, 0.012, FL * 3.5, C['stone'])
        cornice(W, FL * 5.6, C['stone'], depth=0.03)
        PT.box(0, -0.008, FL * 2.15, 0.5, 0.008, 0.03, C['black'])
        text('JUWELEN · UHREN', 0, -0.014, FL * 2.15 + 0.006, 0.02, C['gold'])
    with face(-0.12, y0 + 0.36, 0, FL * 5.6):
        G.box(0, 0, 0, W - 0.2, 0.5, 0.14, C['glassL'])
        for k in range(10): MT.box(-(W - 0.2) / 2 + k * (W - 0.2) / 9, -0.251, 0, 0.006, 0.004, 0.14, C['dark'])
        MT.box(0, 0, 0.14, W - 0.18, 0.52, 0.01, C['dark'])
        MT.cyl(0, -0.26, 0.07, 0.05, 0.006, C['gold'], seg=24, rx=math.pi / 2); PT.cyl(0, -0.265, 0.07, 0.04, 0.004, C['white'], seg=24, rx=math.pi / 2)
    gz_house(0.65, 0.34, 5, C['plasterO'], shops=[(0, 0.26, C['redD'], C['canvasR'], None, None)])
    # the column: plinth, a pile of white clouds, a gold sunburst, an iron fence
    with face(-0.12, 0.3):
        S.box(0, 0, 0, 0.16, 0.16, 0.04, C['stone2'])
        for q in range(16):
            z = 0.04 + q * 0.028
            r = 0.06 * (1 - q / 22)
            for k in range(3):
                a = q * 1.3 + k * 2.1
                S.sph(math.cos(a) * r * 0.6, math.sin(a) * r * 0.6, z, r * 0.8, C['marble'])
        MT.sph(0, 0, 0.5, 0.03, C['gold'])
        for k in range(12):
            a = k / 12 * math.tau
            MT.box(math.cos(a) * 0.04, -0.0, 0.5 + math.sin(a) * 0.04, 0.03, 0.004, 0.004, C['gold'], rz=0) if False else MT.cyl(0, 0, 0.5, 0.002, 0.07, C['gold'], seg=4, rx=math.pi / 2, ry=a)
        for k in range(16):
            a = k / 16 * math.tau
            MT.box(math.cos(a) * 0.13, math.sin(a) * 0.13, 0, 0.004, 0.004, 0.05, C['iron'])
    for k in range(10): person(-0.7 + k * 0.16, 0.2 + 0.08 * (k % 2))
    for x in (-0.72, 0.4): tree(x, 0.16, 0.7)

def _dom():
    """Kärntner Straße: the Gothic cathedral at its end, built for the narrow, deep lot: the west front
    with rose window and two turrets on the street, the nave running back under a steep zig-zag roof to a
    polygonal apse, buttresses with pinnacles, and the tall south tower with its spire beside the front.
    Everything stays on the lot (x -0.59 .. 0.59, y >= 0.42), and every wall has its own windows."""
    nx, W = -0.13, 0.58          # nave: centre, width
    y0, y1 = 0.66, 1.62          # nave: west front, start of the apse
    H, RH = 0.48, 0.42           # wall height, roof height
    L, ym = y1 - y0, (y0 + y1) / 2

    def wedge(bb, x, ya, yb, w, z, h, c):
        """a ridged roof piece, ridge running along y"""
        bb.prism([(x - w / 2, ya, z), (x + w / 2, ya, z), (x + w / 2, yb, z), (x - w / 2, yb, z)],
                 [(x - 0.001, ya, z + h), (x + 0.001, ya, z + h), (x + 0.001, yb, z + h), (x - 0.001, yb, z + h)], c)

    def lancet(u, z, w, h):
        """a pointed window in the wall's own frame"""
        G.box(u, -0.0015, z, w, 0.002, h, C['glassL'])
        G.prism([(u - w / 2, -0.0025, z + h), (u + w / 2, -0.0025, z + h), (u + w / 2, -0.0005, z + h), (u - w / 2, -0.0005, z + h)],
                [(u - 0.001, -0.0025, z + h + w * 0.8), (u + 0.001, -0.0025, z + h + w * 0.8), (u + 0.001, -0.0005, z + h + w * 0.8), (u - 0.001, -0.0005, z + h + w * 0.8)], C['glassL'])
        PT.box(u, -0.003, z, 0.005, 0.004, h + w * 0.5, C['stone2'])
        for sx in (-1, 1): PT.box(u + sx * (w / 2 + 0.005), -0.003, z - 0.004, 0.009, 0.008, h + 0.006, C['stone'])
        PT.box(u, -0.006, z - 0.014, w + 0.028, 0.014, 0.01, C['stone'])

    def pinnacle(x, y, z, r=0.022, h=0.14):
        PT.box(x, y, z, r * 2, r * 2, 0.04, C['stone'])
        PT.cyl(x, y, z + 0.04, r, h, C['stone2'], seg=4, r2=0.0)

    # nave walls and the steep roof of green and dark zig-zag bands
    S.box(nx, ym, 0, W, L, H, C['stone'])
    PT.box(nx, ym, H - 0.015, W + 0.03, L + 0.02, 0.02, C['stone2'])
    n = 12
    for k in range(n):
        ya, yb = y0 + k * L / n, y0 + (k + 1) * L / n
        wedge(R, nx, ya, yb + 0.001, W + 0.05, H + 0.005, RH, [C['greenD'], C['copper'], C['greenD'], C['dark']][k % 4])
    PT.box(nx, ym, H + RH - 0.006, 0.016, L, 0.014, C['gold'])
    # sides: tall windows between buttresses with pinnacles
    bays = 5
    for side in (-1, 1):
        with face(nx + side * W / 2, ym, side * math.pi / 2):
            for k in range(bays):
                lancet(-L / 2 + (k + 0.5) * L / bays, 0.13, 0.08, 0.22)
        for k in range(bays + 1):
            y = y0 + k * L / bays
            x = nx + side * (W / 2 + 0.03)
            PT.box(x, y, 0, 0.06, 0.045, H - 0.04, C['stone2'])
            pinnacle(x, y, H - 0.04)
    # apse: a polygonal choir with its own pointed roof
    PT.cyl(nx, y1, 0, W / 2 - 0.02, H, C['stone'], seg=8)
    R.cyl(nx, y1, H, W / 2, RH * 0.85, C['greenD'], seg=8, r2=0.0)
    with face(nx, y1 + (W / 2 - 0.02) * math.cos(math.pi / 8), math.pi):
        lancet(0, 0.13, 0.07, 0.22)
    # west front: stone gable, rose window, giant door, two slim turrets
    PT.prism([(nx - W / 2 - 0.02, y0 - 0.03, H), (nx + W / 2 + 0.02, y0 - 0.03, H), (nx + W / 2 + 0.02, y0 + 0.012, H), (nx - W / 2 - 0.02, y0 + 0.012, H)],
             [(nx - 0.002, y0 - 0.03, H + RH + 0.06), (nx + 0.002, y0 - 0.03, H + RH + 0.06), (nx + 0.002, y0 + 0.012, H + RH + 0.06), (nx - 0.002, y0 + 0.012, H + RH + 0.06)], C['stone'])
    MT.cyl(nx, y0 - 0.01, H + RH + 0.05, 0.005, 0.08, C['gold'], seg=6)
    MT.box(nx, y0 - 0.01, H + RH + 0.1, 0.04, 0.006, 0.006, C['gold'])
    with face(nx, y0 - 0.031):
        PT.cyl(0, -0.001, H + 0.13, 0.085, 0.006, C['stone2'], seg=24, rx=math.pi / 2)
        G.cyl(0, -0.006, H + 0.13, 0.066, 0.004, C['glassL'], seg=24, rx=math.pi / 2)
        for k in range(4):
            PT.box(0, -0.012, H + 0.13 - 0.003, 0.13, 0.002, 0.006, C['stone2']) if k == 0 else None
        PT.box(0, -0.012, H + 0.065, 0.006, 0.002, 0.13, C['stone2'])
    with face(nx, y0):
        door(0, 0.14, 0.2, C['woodD'], arch=True, lamp=False)
        PT.prism([(-0.11, -0.02, 0.24), (0.11, -0.02, 0.24), (0.11, -0.004, 0.24), (-0.11, -0.004, 0.24)],
                 [(-0.002, -0.02, 0.38), (0.002, -0.02, 0.38), (0.002, -0.004, 0.38), (-0.002, -0.004, 0.38)], C['stone2'])
        for sx in (-1, 1): lancet(sx * 0.18, 0.14, 0.055, 0.18)
    for sx in (-1, 1):
        x = nx + sx * (W / 2 + 0.01)
        PT.cyl(x, y0, 0, 0.055, H + 0.2, C['stone'], seg=8)
        PT.cyl(x, y0, H + 0.2, 0.066, 0.016, C['stone2'], seg=8)
        R.cyl(x, y0, H + 0.216, 0.055, 0.24, C['greenD'], seg=8, r2=0.0)
        MT.sph(x, y0, H + 0.46, 0.012, C['gold'])
    # south tower: three stone stages, a crown of little gables, the tall spire
    tx, ty = 0.36, 0.86
    z = 0
    for q, (w, h) in enumerate(((0.32, 0.56), (0.28, 0.42), (0.23, 0.32))):
        S.box(tx, ty, z, w, w, h, C['stone'])
        PT.box(tx, ty, z + h - 0.01, w + 0.03, w + 0.03, 0.022, C['stone2'])
        for rz, ox, oy in ((0, 0, -1), (math.pi, 0, 1), (math.pi / 2, 1, 0), (-math.pi / 2, -1, 0)):
            with face(tx + ox * w / 2, ty + oy * w / 2, rz):
                lancet(0, z + h * 0.22, w * 0.3, h * 0.45)
        for sx in (-1, 1):
            for sy in (-1, 1): pinnacle(tx + sx * w / 2, ty + sy * w / 2, z + h, 0.018, 0.11)
        z += h
    with face(tx, ty - 0.115, 0):
        PT.cyl(0, -0.004, z - 0.07, 0.05, 0.006, C['white'], seg=24, rx=math.pi / 2)
        PT.box(0, -0.009, z - 0.07, 0.005, 0.002, 0.038, C['dark']); PT.box(0.012, -0.009, z - 0.07, 0.026, 0.002, 0.005, C['dark'])
    R.cyl(tx, ty, z, 0.13, 0.72, C['stoneD'], seg=8, r2=0.0)
    for k in range(1, 5):
        R.cyl(tx, ty, z + k * 0.12, 0.13 * (1 - k * 0.12 / 0.72) + 0.012, 0.012, C['stone2'], seg=8)
    MT.sph(tx, ty, z + 0.73, 0.02, C['gold'])
    MT.cyl(tx, ty, z + 0.72, 0.005, 0.11, C['gold'], seg=6)
    MT.box(tx, ty, z + 0.8, 0.045, 0.006, 0.006, C['gold'])
    # the little square before the door
    CB.box(0, 0.54, 0, 1.12, 0.2, 0.003, C['cobble'])
    for k in range(5): person(-0.42 + k * 0.2, 0.52 + 0.04 * (k % 2))
    for x in (-0.5, 0.5): lamp(x, 0.48, 0.24)

def s39_dom():
    """the cathedral pressed onto its lot, which is only 0.78 wide and ends at y 1.63"""
    sx, sy = 0.73, 0.82
    with face(-0.025 * sx, 0.45 - 0.44 * sy):
        M[0] = M[0] @ Matrix.Diagonal((sx, sy, 0.88, 1.0))
        _dom()

# street index -> its building (the earlier concepts are kept where they fit)
CONCEPTS = [
    ('01_simmeringer_hauptstrasse', t1_gemeindebau), ('03_favoritenstrasse', t1_beisl),
    ('06_ottakringer_strasse', s06_brauhaus), ('08_thaliastrasse', s08_kino), ('09_meidlinger_hauptstrasse', s09_markt),
    ('11_landstrasser_hauptstrasse', t2_gruenderzeit), ('13_wiedner_hauptstrasse', s13_kirche), ('14_josefstaedter_strasse', s14_theater),
    ('16_taborstrasse', s16_konditorei), ('18_praterstrasse', s18_variete), ('19_alser_strasse', s19_apotheke),
    ('21_neubaugasse', s21_loft), ('23_linke_wienzeile', s23_jugendstil), ('24_mariahilfer_strasse', s24_kaufhaus),
    ('26_schottenring', t3_grandhotel), ('27_burgring', s27_museum), ('29_opernring', t4_oper),
    ('31_freyung', s31_palais), ('32_herrengasse', t3_kaffeehaus), ('34_kohlmarkt', t4_boutiques),
    ('37_graben', s37_graben), ('39_kaerntner_strasse', s39_dom),
    ('05_westbahnhof', st_west), ('15_huetteldorf', st_huetteldorf), ('25_handelskai', st_handelskai), ('35_hauptbahnhof', st_hbf),
]

def reset():
    """fresh, empty builders (one per material kind) for the next design"""
    global P, S, R, G, LIT, MT, PT, CL, GR, CB, LF, GW
    b.update({k: B('lp_' + k) for k in KINDS}); P, S, R, G, LIT, MT, PT, CL, GR, CB, LF, GW = (b[k] for k in KINDS)

# assets/board.py imports this file for the game board (export): only the render below is
# skipped then
def main():
    # ---------------------------------------------------------------- materials
    def mat(name, rough, metal=0.0, bump=0.0, scale=300.0, kind=None, emit=0.0, spec=0.5):
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links
        bs = N['Principled BSDF']; vc = N.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
        bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
        base = vc.outputs['Color']
        tc = N.new('ShaderNodeTexCoord')
        if kind == 'plaster':   # stucco: soft blotches and fine grain
            nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 14; nz.inputs['Detail'].default_value = 8
            L.new(tc.outputs['Object'], nz.inputs['Vector'])
            mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 0.22
            L.new(base, mx.inputs[6]); L.new(nz.outputs['Fac'], mx.inputs[7]); base = mx.outputs[2]
        if kind == 'roof':      # tile courses
            wv = N.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Z'; wv.inputs['Scale'].default_value = 90
            L.new(tc.outputs['Object'], wv.inputs['Vector'])
            bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; L.new(wv.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], bs.inputs['Normal'])
            mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 0.25
            L.new(base, mx.inputs[6]); L.new(wv.outputs['Fac'], mx.inputs[7]); base = mx.outputs[2]
        if kind == 'cobble':
            vr = N.new('ShaderNodeTexVoronoi'); vr.feature = 'DISTANCE_TO_EDGE'; vr.inputs['Scale'].default_value = 120
            L.new(tc.outputs['Object'], vr.inputs['Vector'])
            bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.4; L.new(vr.outputs['Distance'], bp.inputs['Height']); L.new(bp.outputs['Normal'], bs.inputs['Normal'])
        if kind == 'stone':
            nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60; nz.inputs['Detail'].default_value = 6
            L.new(tc.outputs['Object'], nz.inputs['Vector'])
            bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.15; L.new(nz.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], bs.inputs['Normal'])
        L.new(base, bs.inputs['Base Color'])
        try: bs.inputs['Specular IOR Level'].default_value = spec
        except KeyError: pass
        if emit:
            L.new(vc.outputs['Color'], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = emit
        return m

    MATS = {'plaster': mat('m_plaster', 0.85, kind='plaster'), 'stone': mat('m_stone', 0.7, kind='stone'), 'roof': mat('m_roof', 0.6, kind='roof'),
            'glass': mat('m_glass', 0.06, 0.3, spec=0.9), 'lit': mat('m_lit', 0.2, emit=2.2), 'metal': mat('m_metal', 0.35, 0.8),
            'paint': mat('m_paint', 0.45), 'cloth': mat('m_cloth', 0.9), 'ground': mat('m_ground', 0.9, kind='plaster'),
            'cobble': mat('m_cobble', 0.8, kind='cobble'), 'leaf': mat('m_leaf', 0.8, kind='plaster'), 'glow': mat('m_glow', 0.4, emit=6.0)}

    # ---------------------------------------------------------------- build one concept at a time and render it
    sc = bpy.context.scene
    for o in list(sc.objects): bpy.data.objects.remove(o)
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.2; sun.angle = 0.04; sun.color = (1, 0.93, 0.82)
    so = bpy.data.objects.new('sun', sun); so.rotation_euler = (math.radians(50), 0, math.radians(-35)); sc.collection.objects.link(so)
    w = bpy.data.worlds.new('w'); w.use_nodes = True; sc.world = w
    bg = w.node_tree.nodes['Background']
    try:
        sky = w.node_tree.nodes.new('ShaderNodeTexSky')
        for t in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
            try: sky.sky_type = t; break
            except TypeError: pass
        sky.sun_disc = False; sky.sun_elevation = math.radians(40); sky.sun_rotation = math.radians(-35 + 90)
        w.node_tree.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.3
    except Exception as ex:
        print('sky fallback', ex); bg.inputs[0].default_value = (0.6, 0.7, 0.85, 1)
    sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        for dt in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
            try:
                pr.compute_device_type = dt; pr.get_devices()
                if any(d.type == dt for d in pr.devices):
                    for d in pr.devices: d.use = d.type == dt
                    sc.cycles.device = 'GPU'; print('GPU', dt); break
            except TypeError: pass
    except Exception as ex: print('cpu', ex)
    sc.cycles.samples = 80; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.resolution_x, sc.render.resolution_y = 1400, 1000; sc.view_settings.exposure = -0.2
    cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    cam.lens = 32; cam.clip_start = 0.01

    for name, fn in CONCEPTS:
        if ONLY and name not in ONLY: continue
        for o in [o for o in sc.objects if o.type in ('MESH', 'FONT')]: bpy.data.objects.remove(o)
        reset()
        rng.seed(11)
        lot(0, 0)
        fn()
        M[0] = Matrix.Identity(4)
        for k in KINDS: b[k].done(MATS[k])
        tgt = Vector((0, 0.75, 0.32))
        co.location = Vector((-1.05, -1.45, 1.05)); co.rotation_euler = (tgt - co.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{OUT}_{name}.png'
        bpy.ops.render.render(write_still=True)
        print('rendered', name)

if __name__ == '__main__':
    main()
