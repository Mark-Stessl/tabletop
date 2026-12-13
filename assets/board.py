# Stadtgold board: one big city in the middle that flows into the ring of spaces, the four corners and the lots.
# Preview renders: blender --background --factory-startup --python assets/board.py -- <out_prefix> <shot: L|o|t|hj|...> <piggy.glb>
# Game export:     blender --background --factory-startup --python assets/board.py -- <out_prefix> export
#   writes <out_prefix>.glb (-> client/src/scene/stadtgold/models/board.glb) and <out_prefix>_meta.json
#   (-> boardMeta.ts via: node assets/board_meta.cjs <out_prefix>_meta.json client/src/scene/stadtgold/boardMeta.ts)
#   every street and station gets its own building from assets/lots_preview.py, the city towers modelled facade detail
# A preview shot written 'R+<shot>' (e.g. R+d) renders the city with that facade detail.
import bpy, bmesh, math, random, sys
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['C:/tmp/bc']
OUT = argv[0]
PIGGY = argv[2] if len(argv) > 2 else ''
rng = random.Random(7)
AUDIT = len(argv) > 1 and argv[1] == 'audit'   # overlap check only: prints what sticks into what, writes nothing
EXPORT = len(argv) > 1 and argv[1] in ('export', 'audit')   # game export: no board body / fields / pawns / showcase, lots split per state
REAL = len(argv) > 1 and argv[1] == 'export'
# detailed city (export, or a preview shot written 'R+<shot>'): the towers get modelled sills, lintels,
# mullions, spandrels, shop signs, dentils. Own random stream, so the city's layout stays the classic one.
DETAIL = REAL or (len(argv) > 1 and argv[1].startswith('R+'))
if len(argv) > 1 and argv[1].startswith('R+'): argv[1] = argv[1][2:]
only = argv[1] if len(argv) > 1 else 'all'
rd = random.Random(99)
COLL = []; LOTS = {}; LOT_PARTS = []; AUD = []
REAL_ROOF = {}; REAL_TOP = {}   # detailed board: roof meshes per lot part, the top of every new building
LP = None
if DETAIL:   # the street / station designs
    import importlib.util, os
    _here = os.path.dirname(os.path.abspath(sys.argv[sys.argv.index('--python') + 1]))
    _sp = importlib.util.spec_from_file_location('lots_preview', os.path.join(_here, 'lots_preview.py'))
    LP = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(LP)
    LP_FN = {int(n[:2]): fn for n, fn in LP.CONCEPTS}

def aud(tag, b, x0, y0, z0, x1, y1, z1):
    """remember a solid's world box for the overlap audit"""
    ps = [b.M @ Vector((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    AUD.append((tag, min(p.x for p in ps), min(p.y for p in ps), min(p.z for p in ps), max(p.x for p in ps), max(p.y for p in ps), max(p.z for p in ps)))

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

def jit(c, a=0.08):
    k = 1 + rng.uniform(-a, a)
    return (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), 1.0)

# game geometry (client/src/scene/stadtgold/geometry.ts)
K = 1.3; SW = 1.3 * K; CORNER = 2.1 * K; PRINT = 2 * CORNER + 9 * SW; HALF = PRINT / 2; IN = HALF - CORNER
TOP = 0.32; ST = 0.14  # board top, half street width
ROAD = 0.95            # ring road depth (outer part of every space, the tokens walk here)

TPL = {}
def tpl(key, make):
    """unit primitive (vertex coords, faces) built once: bmesh.ops.create_* on the big builder meshes
    costs time in proportion to the whole mesh, which made the export take 25 minutes"""
    if key not in TPL:
        t = bmesh.new(); make(t); t.verts.index_update()
        TPL[key] = ([v.co.copy() for v in t.verts], [[v.index for v in f.verts] for f in t.faces]); t.free()
    return TPL[key]

class B:
    def add(s, t, m, c):
        vs = [s.bm.verts.new(m @ p) for p in t[0]]
        for f in t[1]:
            for l in s.bm.faces.new([vs[i] for i in f]).loops: l[s.col] = c
    def __init__(s):
        s.bm = bmesh.new(); s.col = s.bm.loops.layers.float_color.new('Col'); s.M = Matrix.Identity(4)
    def paint(s, vs, c):
        for f in {f for v in vs for f in v.link_faces}:
            for l in f.loops: l[s.col] = c
    def box(s, x, y, z, w, d, h, c, rz=0.0):
        if s is bld and h > 0.12 and w * d > 0.01:
            r_ = math.hypot(w, d) / 2 if rz else 0; aud('mass', s, x - (r_ or w / 2), y - (r_ or d / 2), z, x + (r_ or w / 2), y + (r_ or d / 2), z + h)
        m = s.M @ Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((w, d, h, 1))
        s.add(tpl('cube', lambda t: bmesh.ops.create_cube(t, size=1)), m, c)
    def cyl(s, x, y, z, r, h, c, seg=20, r2=None):
        if s is bld and h > 0.12: aud('mass', s, x - r, y - r, z, x + r, y + r, z + h)
        m = s.M @ Matrix.Translation((x, y, z + h / 2))
        q = 1.0 if r2 is None else r2 / r if r else None
        if q is None: s.paint(bmesh.ops.create_cone(s.bm, cap_ends=True, segments=seg, radius1=r, radius2=r2, depth=h, matrix=m)['verts'], c); return
        s.add(tpl(('cone', seg, q), lambda t: bmesh.ops.create_cone(t, cap_ends=True, segments=seg, radius1=1, radius2=q, depth=1)), m @ Matrix.Diagonal((r, r, h, 1)), c)
    def gable(s, x, y, z, w, d, h, c, rz=0.0):
        w2, d2 = w / 2, d / 2
        pts = [(-w2, -d2, 0), (w2, -d2, 0), (w2, d2, 0), (-w2, d2, 0), (-w2, 0, h), (w2, 0, h)]
        m = s.M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z')
        vs = [s.bm.verts.new(m @ Vector(p)) for p in pts]
        for f in ((0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)): s.bm.faces.new([vs[i] for i in f])
        s.paint(vs, c)
    def sph(s, x, y, z, r, c, sz=1.0):
        m = s.M @ Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sz, 1))
        s.add(tpl('sph', lambda t: bmesh.ops.create_uvsphere(t, u_segments=10, v_segments=6, radius=1)), m @ Matrix.Diagonal((r, r, r, 1)), c)
    def done(s, name, mat):
        me = bpy.data.meshes.new(name); s.bm.normal_update(); s.bm.to_mesh(me); s.bm.free()
        me.color_attributes.active_color_name = 'Col'
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
        for p in me.polygons: p.use_smooth = False
        return o

bld, plain, metal, glow, glass = B(), B(), B(), B(), B()
ALL = (bld, plain, metal, glow, glass)
EXTRA = []; FRAME_M = [Matrix.Identity(4)]
VISIT = 0.91
def frame(m):
    for b in ALL: b.M = m

C = {k: lin(v) for k, v in dict(
    walnut='#4a2c1a', walnut2='#2e1a10', asphalt='#3a3d42', asph2='#45484e', line='#e9e4d6', walk='#b8b2a6', kerb='#9a958b',
    dirt='#7a5638', dirt2='#5f4129', gravel='#8f877b', sand='#c9a86a', fenceO='#e46a1f', fenceW='#efece4', crane='#f0b81e',
    concrete='#a9a59d', concrete2='#8d8a84', grass='#5b8c3c', grass2='#4a7a33', leaf='#3f6e2f', leaf2='#577f34', bark='#4a3424',
    rail='#7c7d80', sleeper='#5a4636', ballast='#8a8378', stone='#cfc3ad', stone2='#b7a88f', brick='#9c4f37', glassB='#7f97ad',
    glassD='#4a5c70', dark='#3b4048', white='#ecebe6', roof='#5a5e64', green='#24a148', greenR='#1a6e33', red='#d2302a', redR='#8e1f1b',
    gold='#d9a93b', fieldS='#c9b48f', parkP='#c9b99a', navy='#1f2f57', brickP='#a8664e', path='#d8c9a6', stoneT='#a99f8e', fire='#ff7a1e', silver='#b9bec4', busC='#e0b021', skin='#e8b894', solar='#1d2c4a', adR='#ff3b5c', adB='#2fa8ff', adY='#ffd23a', adG='#3dff9a', netG='#5aa86a', rose='#e07aa8', roofT='#6e6a66', shopG='#1e2328', glassT='#5f7f86', frameM='#9aa0a6', sandst='#d6c3a0', plaster1='#e8dcc8', plaster2='#d9b99a', plaster3='#c8cfc4', brick2='#7f3f2c', roofR='#8a3a2a', roofG='#4f7c6c', wood='#7a5a3a', lamp='#ffe2a0', water='#3d7fa8', cop='#2c5bd6', copL='#5aa0ff',
).items()}
AWN = [C['red'], C['greenR'], C['cop'], C['fenceO'], C['redR'], C['dark']]
GROUP = {1: '#7a5c3a', 3: '#7a5c3a', 6: '#8ecae6', 8: '#8ecae6', 9: '#8ecae6', 11: '#e07aa8', 13: '#e07aa8', 14: '#e07aa8',
         16: '#f4a259', 18: '#f4a259', 19: '#f4a259', 21: '#d64545', 23: '#d64545', 24: '#d64545', 26: '#e9c46a', 27: '#e9c46a',
         29: '#e9c46a', 31: '#2a9d6f', 32: '#2a9d6f', 34: '#2a9d6f', 37: '#274c77', 39: '#274c77'}
STATIONS = {5, 15, 25, 35}; UTIL = {12, 28}; CHANCE = {7, 22, 36}; COMM = {2, 17, 33}; TAX = {4, 38}
# demo state: what has been bought / built (index -> houses, 5 = hotel); the rest are building sites
OWNED = {3: 0, 8: 2, 9: 4, 11: 5, 13: 3, 16: 1, 21: 0, 24: 5, 26: 2, 31: 4, 37: 5, 39: 0}

# ------------------------------------------------------------------ board body
frame(Matrix.Identity(4))
M = 0.3
if not EXPORT: plain.box(0, 0, 0, PRINT + 2 * M, PRINT + 2 * M, TOP - 0.02, C['walnut'])
if not EXPORT: plain.box(0, 0, TOP - 0.02, PRINT + 2 * M, PRINT + 2 * M, 0.02, C['walnut2'])
for s in (range(4) if not EXPORT else ()):   # raised wooden rim
    frame(Matrix.Rotation(-s * math.pi / 2, 4, 'Z'))
    plain.box(0, -HALF - M / 2, TOP, PRINT + 2 * M, M, 0.09, C['walnut'])
    glow.box(0, -HALF - M - 0.01, 0.02, PRINT + 2 * M, 0.02, 0.03, C['gold'])
frame(Matrix.Identity(4))
# city ground: asphalt everywhere inside, blocks sit on sidewalks
AS = 2 * IN + (0 if EXPORT else 2 * ST)   # in the game the printed spaces start at IN
plain.box(0, 0, TOP, AS, AS, 0.005, C["asphalt"])

def tree(b, x, y, z, s=1.0):
    aud('tree', plain, x - 0.09 * s, y - 0.09 * s, z + 0.08 * s, x + 0.09 * s, y + 0.09 * s, z + 0.24 * s)
    plain.cyl(x, y, z, 0.018 * s, 0.12 * s, C['bark'], seg=6)
    for i in range(3):
        plain.sph(x + rng.uniform(-.03, .03) * s, y + rng.uniform(-.03, .03) * s, z + (0.15 + 0.05 * i) * s, (0.09 - 0.02 * i) * s, jit(C['leaf' if i % 2 else 'leaf2'], .12), sz=0.85)

# ------------------------------------------------------------------ detailed buildings
def seg(b, p, q, w, h, c):
    p, q = Vector(p), Vector(q); v = q - p
    m = Matrix.Translation((p + q) / 2) @ v.to_track_quat('X', 'Z').to_matrix().to_4x4() @ Matrix.Diagonal((v.length + 0.004, w, h, 1))
    old = b.M; b.M = Matrix.Identity(4)
    b.add(tpl('cube', lambda t: bmesh.ops.create_cube(t, size=1)), m, c); b.M = old

FLOOR, BAY = 0.11, 0.085   # the window grid of the facade shader (world units)

def faces(x, y, w, d):
    """the four facades: centre, length, outward normal, rotation that turns local x along the facade"""
    return [((x, y - d / 2), w, (0, -1), 0.0), ((x, y + d / 2), w, (0, 1), 0.0),
            ((x - w / 2, y), d, (-1, 0), math.pi / 2), ((x + w / 2, y), d, (1, 0), math.pi / 2)]

def grid_pos(c, L, along, step):
    """positions on the facade that sit on mullions of the window grid"""
    a0 = (c[0] if along == 0 else c[1]) - L / 2
    k = math.ceil(a0 / step); out = []
    while k * step < a0 + L - 0.02:
        if k * step > a0 + 0.02: out.append(k * step)
        k += 1
    return out

def fins(x, y, w, d, z0, z1, c, step, depth=0.02, thick=0.01, b=None):
    b = b or metal
    for (cx, cy), L, (nx, ny), rz in faces(x, y, w, d):
        along = 0 if ny else 1
        for u in grid_pos((cx, cy), L, along, step):
            px, py = (u, cy + ny * depth / 2) if along == 0 else (cx + nx * depth / 2, u)
            b.box(px, py, z0, thick if along == 0 else depth, depth if along == 0 else thick, z1 - z0, c)

def bands(x, y, w, d, z0, z1, every, c, out=0.012, hh=0.012):
    k = math.ceil(z0 / (FLOOR * every))
    while k * FLOOR * every < z1 - 0.02:
        metal.box(x, y, k * FLOOR * every - hh / 2, w + 2 * out, d + 2 * out, hh, c)
        k += 1

def roof(x, y, w, d, z, big=False):
    for (cx, cy), L, (nx, ny), rz in faces(x, y, w, d):   # parapet
        plain.box(cx - nx * 0.008, cy - ny * 0.008, z, L + 0.016 if ny else 0.016, 0.016 if ny else L, 0.04, C['concrete2'])
    roofc = jit(C['roofT'], .1)
    units = [(x + rng.uniform(-w / 3, w / 3), y + rng.uniform(-d / 3, d / 3), rng.uniform(.05, .12), rng.uniform(.05, .1), rng.uniform(.03, .07), jit(C['concrete'], .1))
             for _ in range(rng.randint(2, 5))]   # AC units, vents
    tank = rng.random() < 0.45 and w > 0.3
    r_ = rng.random()
    garden = 0.25 <= r_ < 0.45 and w > 0.3 and DETAIL   # detailed: a roof garden is the whole roof, nothing else on it
    plain.box(x, y, z, w - 0.02, d - 0.02, 0.006, C['grass'] if garden else roofc)
    tx, ty = x + w * 0.25, y - d * 0.2
    solar = not garden and r_ < 0.25 and w > 0.3
    # nothing on the roof may stand in another thing: solar panels leave the units and the tank free, no helipad
    # among the panels, units and tank clear of the helipad (decided at the end, the random draws stay in order)
    free = [(ax - uw / 2, ay - ud / 2, ax + uw / 2, ay + ud / 2) for (ax, ay, uw, ud, uh, uc) in ([] if garden else units)]
    if tank and not garden: free.append((tx - 0.065, ty - 0.065, tx + 0.065, ty + 0.065))
    def stuff():
      R = min(w, d) * 0.35 + 0.01 if heli else -1
      hit = lambda x0, y0, x1, y1: math.hypot(max(x0 - x, 0, x - x1), max(y0 - y, 0, y - y1)) < R
      for (ax, ay, uw, ud, uh, uc) in ([] if garden else units):
        if not hit(ax - uw / 2, ay - ud / 2, ax + uw / 2, ay + ud / 2): metal.box(ax, ay, z, uw, ud, uh, uc)
      if tank and not garden and not hit(tx - 0.065, ty - 0.065, tx + 0.065, ty + 0.065):   # water tank on legs
        for lx in (-0.03, 0.03):
            for ly in (-0.03, 0.03): metal.box(tx + lx, ty + ly, z, 0.008, 0.008, 0.08, C['dark'])
        plain.cyl(tx, ty, z + 0.08, 0.055, 0.1, C['wood'], seg=12); plain.cyl(tx, ty, z + 0.18, 0.06, 0.04, C['roof'], seg=12, r2=0.005)
    if garden:   # lawn edged with hedges, trees spread over it, a path across
        plain.box(x, y, z + 0.006, w * 0.9, 0.03, 0.004, C['path'])
        for (cx_, cy_), L, (nx, ny), rz in faces(x, y, w - 0.06, d - 0.06):
            plain.box(cx_, cy_, z + 0.006, L if ny else 0.03, 0.03 if ny else L, 0.03, C['leaf'])
        for _ in range(3): tree(plain, x + rng.uniform(-w * .3, w * .3), y + rng.uniform(-d * .3, d * .3), z + 0.006, 0.45)
    elif r_ < 0.25 and w > 0.3:              # solar panels
        for a in range(int((w - 0.1) / 0.09)):
            for b in range(int((d * 0.5) / 0.07)):
                px, py = x - w / 2 + 0.08 + a * 0.09, y - d * 0.3 + b * 0.07
                if any(px + 0.04 > f[0] and px - 0.04 < f[2] and py + 0.03 > f[1] and py - 0.03 < f[3] for f in free): continue
                plain.box(px, py, z + 0.012, 0.08, 0.06, 0.008, C['solar'])
    elif r_ < 0.45 and w > 0.3:            # roof garden
        plain.box(x - w * 0.2, y + d * 0.15, z + 0.006, w * 0.45, d * 0.5, 0.012, C['grass'])
        for _ in range(3): tree(plain, x - w * 0.2 + rng.uniform(-w * .15, w * .15), y + d * 0.15 + rng.uniform(-d * .15, d * .15), z + 0.018, 0.45)
    elif r_ < 0.6 and not big:             # billboard
        for lx in (-0.08, 0.08): metal.box(x + lx, y, z, 0.01, 0.01, 0.1, C['dark'])
        glow.box(x, y, z + 0.1, 0.24, 0.012, 0.1, rng.choice([C['adR'], C['adB'], C['adY'], C['adG']]))
    heli = big and rng.random() < 0.5 and not garden and not solar
    stuff()
    if heli:        # helipad
        plain.cyl(x, y, z + 0.006, min(w, d) * 0.35, 0.006, C['dark'], seg=24)
        glow.cyl(x, y, z + 0.012, min(w, d) * 0.35, 0.002, C['gold'], seg=24); plain.cyl(x, y, z + 0.012, min(w, d) * 0.33, 0.003, C['dark'], seg=24)

def shops(x, y, w, d, z, awnings):
    """ground floor: dark shop glass set back, lit displays, awnings"""
    plain.box(x, y, z, w - 0.03, d - 0.03, FLOOR * 1.3, C['shopG'])
    for (cx, cy), L, (nx, ny), rz in faces(x, y, w, d):
        along = 0 if ny else 1
        for u in grid_pos((cx, cy), L, along, BAY * 2):   # piers between shop windows
            px, py = (u, cy - ny * 0.006) if along == 0 else (cx - nx * 0.006, u)
            plain.box(px, py, z, 0.02 if along == 0 else 0.03, 0.03 if along == 0 else 0.02, FLOOR * 1.3, C['stone2'])
        n = max(1, int(L / 0.17))
        for q in range(n):
            if rng.random() < 0.55:
                u = -L / 2 + (q + 0.5) * L / n
                px, py = (cx + u, cy - ny * 0.012) if along == 0 else (cx - nx * 0.012, cy + u)
                glow.box(px, py, z + 0.015, (L / n * 0.7) if along == 0 else 0.004, 0.004 if along == 0 else (L / n * 0.7), 0.06, C['lamp'])
                if awnings:
                    ax, ay = (cx + u, cy + ny * 0.03) if along == 0 else (cx + nx * 0.03, cy + u)
                    plain.box(ax, ay, z + FLOOR * 1.05, (L / n * 0.8) if along == 0 else 0.06, 0.06 if along == 0 else (L / n * 0.8), 0.012, rng.choice(AWN))
    metal.box(x, y, z + FLOOR * 1.3, w + 0.02, d + 0.02, 0.018, C['concrete2'])

def balconies(x, y, w, d, z0, z1):
    for (cx, cy), L, (nx, ny), rz in faces(x, y, w, d):
        if rng.random() < 0.35: continue
        along = 0 if ny else 1
        us = grid_pos((cx, cy), L, along, BAY * 2)[::2]
        k = math.ceil(z0 / FLOOR)
        while k * FLOOR < z1 - FLOOR:
            for u in us:
                bz = k * FLOOR + 0.03
                px, py = (u + BAY / 2, cy + ny * 0.03) if along == 0 else (cx + nx * 0.03, u + BAY / 2)
                bw, bd = (BAY * 1.6, 0.06) if along == 0 else (0.06, BAY * 1.6)
                plain.box(px, py, bz - 0.006, bw, bd, 0.006, C['concrete'])
                glass.box(px + nx * 0.028, py + ny * 0.028, bz, bw if along == 0 else 0.004, 0.004 if along == 0 else bd, 0.03, C['glassB'])
            k += 1

# ------------------------------------------------------------------ detailed city (DETAIL): modelled facade relief
def jitd(c, a=0.08):
    k = 1 + rd.uniform(-a, a); return (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), 1.0)
SIGN = [C['navy'], C['redR'], C['greenR'], C['dark'], C['brick2'], C['wood']]
def rings(x, y, w, d, z0, z1, at, out, hh, c, b):
    """a thin ledge round the tier at height `at` (in storeys) of every floor between z0 and z1"""
    k = math.ceil((z0 - TOP) / FLOOR - at)
    while TOP + (k + at) * FLOOR < z1 - 0.01:
        b.box(x, y, TOP + (k + at) * FLOOR - hh / 2, w + 2 * out, d + 2 * out, hh, c); k += 1

def detail_tier(x, y, w, d, z0, h, col, style):
    z1 = z0 + h
    if style == 'glass':   # curtain wall: a mullion on every bay line, a spandrel on every floor
        fins(x, y, w, d, z0, z1, C['frameM'], BAY, depth=0.012, thick=0.005)
        rings(x, y, w, d, z0, z1, 0.0, 0.005, 0.014, C['frameM'], metal)
    else:                  # masonry: stone sills and lintels frame every window row, reveals between the windows
        trim = C['white'] if style == 'resi' else jitd(C['stone'], .03) if style == 'brick' else jitd(col, .05)
        rings(x, y, w, d, z0, z1, 0.26, 0.007, 0.009, trim, plain)
        rings(x, y, w, d, z0, z1, 0.86, 0.005, 0.012, trim, plain)
        fins(x, y, w, d, z0, z1, jitd(col, .03), BAY, depth=0.008, thick=0.012, b=plain)

def dentils(x, y, w, d, z, c):
    for (cx, cy), L, (nx, ny), rz in faces(x, y, w, d):
        n = int(L / 0.045)
        for q in range(n):
            u = -L / 2 + (q + 0.5) * L / n
            px, py = (cx + u, cy + ny * 0.008) if ny else (cx + nx * 0.008, cy + u)
            plain.box(px, py, z - 0.014, 0.012 if ny else 0.016, 0.016 if ny else 0.012, 0.014, c)

def detail_ground(x, y, w, d, z, style):
    """shop signs over the windows, framed doors with wall lamps, striped awnings, bollards and planters"""
    for (cx, cy), L, (nx, ny), rz in faces(x, y, w, d):
        n = max(1, int(L / 0.17))
        for q in range(n):
            u = -L / 2 + (q + 0.5) * L / n
            px, py = (cx + u, cy + ny * 0.02) if ny else (cx + nx * 0.02, cy + u)
            sw = L / n * 0.78
            r_ = rd.random()
            if r_ < 0.55:   # fascia sign with a lit name strip
                plain.box(px, py, z + FLOOR * 1.12, sw if ny else 0.012, 0.012 if ny else sw, 0.032, rd.choice(SIGN))
                glow.box(px + nx * 0.007, py + ny * 0.007, z + FLOOR * 1.12 + 0.01, (sw * 0.6) if ny else 0.004, 0.004 if ny else (sw * 0.6), 0.012, C['lamp'])
            elif r_ < 0.8:  # entrance: framed door, a lamp each side
                plain.box(px, py, z, 0.06 if ny else 0.01, 0.01 if ny else 0.06, 0.1, C['dark'])
                metal.box(px, py, z + 0.1, 0.075 if ny else 0.014, 0.014 if ny else 0.075, 0.01, C['gold'])
                for s_ in (-1, 1):
                    lx, ly = (px + s_ * 0.05, py) if ny else (px, py + s_ * 0.05)
                    glow.box(lx + nx * 0.006, ly + ny * 0.006, z + 0.07, 0.01, 0.01, 0.018, C['lamp'])
            if rd.random() < 0.3:   # planter / bollard on the pavement
                bx, by = (px, cy + ny * 0.075) if ny else (cx + nx * 0.075, py)
                plain.box(bx, by, z - 0.02, 0.04, 0.04, 0.03, C['concrete'])
                plain.sph(bx, by, z + 0.025, 0.025, jitd(C['leaf'], .12))

def coll(x, y, hw, hd, top, rz=0.0):
    """a dice / camera collider box (current frame), stored in world coordinates"""
    c = bld.M @ Vector((x, y, 0)); a = math.atan2(bld.M[1][0], bld.M[0][0]) + rz
    COLL.append((c.x, c.y, hw, hd, top, a))

def building(x, y, w, d, h, near, z=TOP + 0.02):
    h = max(h, 0.35)
    coll(x, y, w / 2, d / 2, z + h + 0.05)
    tall = h > 2.2
    style = rng.choice(['glass', 'glass', 'stone', 'deco']) if tall else rng.choice(['resi', 'resi', 'stone', 'glass', 'brick'])
    col = jit({'glass': rng.choice([C['glassB'], C['glassD'], C['glassT']]), 'stone': rng.choice([C['stone'], C['stone2'], C['sandst']]),
               'deco': rng.choice([C['stone'], C['sandst']]), 'resi': rng.choice([C['plaster1'], C['plaster2'], C['plaster3'], C['stone']]),
               'brick': rng.choice([C['brick'], C['brick2']])}[style], .07)
    shops(x, y, w, d, z, awnings=style in ('resi', 'brick') or near)
    if DETAIL: detail_ground(x, y, w, d, z, style)
    zb = z + FLOOR * 1.3 + 0.018
    if style == 'glass' and tall and rng.random() < 0.3:   # round glass tower on a podium
        plain.box(x, y, zb, w, d, FLOOR * 2, col); roof(x, y, w, d, zb + FLOOR * 2)
        r = min(w, d) / 2 - 0.04
        bld.cyl(x, y, zb, r, h, col, seg=36)
        if DETAIL:   # a spandrel ring on every floor
            for k in range(int(h / FLOOR)): metal.cyl(x, y, zb + k * FLOOR, r + 0.005, 0.012, C['frameM'], seg=36)
        for k in range(24):   # vertical fins round the drum
            a = k / 24 * math.tau
            metal.box(x + math.cos(a) * (r + 0.006), y + math.sin(a) * (r + 0.006), zb, 0.012, 0.012, h, C['frameM'])
        bands(x, y, 0, 0, zb, zb + h, 6, C['frameM'], out=0, hh=0)
        for k in range(int(h / (FLOOR * 6))):
            metal.cyl(x, y, zb + (k + 1) * FLOOR * 6, r + 0.012, 0.01, C['frameM'], seg=36)
        glow.cyl(x, y, zb + h, r * 0.8, 0.12, C['lamp'], seg=36)
        metal.cyl(x, y, zb + h + 0.12, r * 0.85, 0.03, C['frameM'], seg=36)
        metal.cyl(x, y, zb + h + 0.15, 0.015, h * 0.12, C['white'], seg=6); glow.sph(x, y, zb + h * 1.12 + 0.15, 0.02, C['red'])
        return
    tiers = 1 if h < 1.4 else (2 if h < 3.2 else 3)
    cw, cd, cz = w, d, zb
    for t in range(tiers):
        th = (h - (zb - z)) * ([1.0], [0.6, 0.4], [0.48, 0.3, 0.22])[tiers - 1][t]
        bld.box(x, y, cz, cw, cd, th, col)
        if DETAIL: detail_tier(x, y, cw, cd, cz, th, col, style)
        if style == 'glass':
            fins(x, y, cw, cd, cz, cz + th, C['frameM'], BAY * 2, depth=0.018, thick=0.008)
            bands(x, y, cw, cd, cz, cz + th, 4, C['frameM'], out=0.006, hh=0.01)
        elif style in ('stone', 'deco'):
            fins(x, y, cw, cd, cz, cz + th, jit(col, .04), BAY * 2, depth=0.022, thick=0.022, b=plain)   # pilasters
            bands(x, y, cw, cd, cz, cz + th, 5, jit(col, .04), out=0.014, hh=0.014)
        else:
            balconies(x, y, cw, cd, cz, cz + th)
            bands(x, y, cw, cd, cz, cz + th, 1, jit(col, .06), out=0.004, hh=0.008)   # floor ledges
        metal.box(x, y, cz + th, cw + 0.03, cd + 0.03, 0.025, C['concrete2'] if style != 'deco' else C['gold'])   # cornice
        if DETAIL: dentils(x, y, cw + 0.03, cd + 0.03, cz + th, C['concrete2'] if style != 'deco' else C['gold'])
        cz += th + 0.025
        if t < tiers - 1:   # terrace with planters on the setback
            nw, nd = cw * 0.78, cd * 0.78
            plain.box(x, y, cz, cw - 0.02, cd - 0.02, 0.006, C['roofT'])
            ts = min(0.5, ((cw - nw) / 4 - 0.012) / 0.09)   # crown must fit on the setback, not stick into the tier above
            for _ in range(4 if ts > 0.22 else 0):
                tree(plain, x + rng.choice([-1, 1]) * (cw + nw) / 4, y + rng.uniform(-cd / 2 + 0.09 * ts, cd / 2 - 0.09 * ts), cz, ts)
            cw, cd = nw, nd
    if style == 'deco' and tall:   # stepped crown with lit setbacks and a spire
        for q in range(3):
            s = 0.7 - q * 0.18
            plain.box(x, y, cz, cw * s, cd * s, 0.14, jit(col, .03)); glow.box(x, y, cz + 0.12, cw * s + 0.006, cd * s + 0.006, 0.012, C['lamp'])
            cz += 0.14
        metal.cyl(x, y, cz, 0.04, 0.12, C['gold'], seg=12, r2=0.02); metal.cyl(x, y, cz + 0.12, 0.012, h * 0.14, C['gold'], seg=6)
        return
    if style in ('resi', 'brick', 'stone') and rng.random() < 0.4:   # neon sign on the corner
        nz = zb + rng.uniform(0.05, 0.25)
        glow.box(x - w / 2 - 0.012, y - d / 2 + 0.05, nz, 0.008, 0.035, rng.uniform(0.15, 0.3), rng.choice([C['adR'], C['adB'], C['adY'], C['adG']]))
    if style == 'glass' and rng.random() < 0.5:   # entrance canopy
        metal.box(x, y - d / 2 - 0.04, z + FLOOR * 1.1, min(0.3, w * 0.6), 0.08, 0.012, C['frameM'])
    if style in ('resi', 'brick') and h < 1.6 and rng.random() < 0.5:   # pitched / mansard roof
        plain.gable(x, y, cz, cw + 0.03, cd + 0.03, min(cw, cd) * 0.35, jit(rng.choice([C['roof'], C['roofR'], C['roof']]), .08), rz=0 if cw >= cd else math.pi / 2)
        return
    roof(x, y, cw, cd, cz, big=tall)
    if tall and rng.random() < 0.5:
        metal.cyl(x + cw * 0.2, y, cz, 0.012, h * 0.15, C['white'], seg=6); glow.sph(x + cw * 0.2, y, cz + h * 0.15, 0.018, C['red'])

# ------------------------------------------------------------------ packed city: streets only every second line
edges = [-IN + i * SW for i in range(10)]
STREETS = {2, 4, 5, 7}
PL = edges[6] - ST   # half size of the central plaza (cells 3..5)
def is_bld(i, j):
    return 1 <= i <= 7 and 1 <= j <= 7 and i != 4 and j != 4 and not (1 <= i <= 3 and 6 <= j <= 7) and not (3 <= i <= 5 and 3 <= j <= 5)
def in_park(x, y, m=0.15):
    return edges[1] - m < x < edges[4] - ST + m and edges[6] - m < y < edges[8] + m
PARK_CELLS = {(6, 1), (1, 2), (7, 6), (5, 7)}
PARKS_TODO = []
for i in range(9):
    for j in range(9):
        if not is_bld(i, j): continue
        ins = lambda k, ni, nj: ST if (k in STREETS or not is_bld(ni, nj)) else 0.008
        x0 = edges[i] + ins(i, i - 1, j); x1 = edges[i + 1] - ins(i + 1, i + 1, j)
        y0 = edges[j] + ins(j, i, j - 1); y1 = edges[j + 1] - ins(j + 1, i, j + 1)
        plain.box((x0 + x1) / 2, (y0 + y1) / 2, TOP, x1 - x0, y1 - y0, 0.02, C['walk'])
        x0 += 0.03 if x0 - edges[i] > 0.05 else 0; x1 -= 0.03 if edges[i + 1] - x1 > 0.05 else 0
        y0 += 0.03 if y0 - edges[j] > 0.05 else 0; y1 -= 0.03 if edges[j + 1] - y1 > 0.05 else 0
        d = max(abs(i - 4), abs(j - 4))
        if (i, j) in PARK_CELLS:
            PARKS_TODO.append((x0, y0, x1, y1, True)); continue
        hmax = {2: 7.2, 3: 4.2, 4: 1.7}[d]
        nx_ = rng.choice([1, 2, 2, 3]) if d > 2 else rng.choice([1, 1, 2])
        ny_ = rng.choice([1, 2]) if d > 2 else 1
        cuts_x = sorted([x0, x1] + [x0 + (x1 - x0) * (q + rng.uniform(.35, .65)) / nx_ for q in range(nx_ - 1)])
        cuts_y = sorted([y0, y1] + [y0 + (y1 - y0) * (q + rng.uniform(.35, .65)) / ny_ for q in range(ny_ - 1)])
        for a in range(len(cuts_x) - 1):
            for b in range(len(cuts_y) - 1):
                bx0, bx1, by0, by1 = cuts_x[a] + 0.006, cuts_x[a + 1] - 0.006, cuts_y[b] + 0.006, cuts_y[b + 1] - 0.006
                if rng.random() < 0.13 and (bx1 - bx0) > 0.3 and (by1 - by0) > 0.3:
                    PARKS_TODO.append((bx0, by0, bx1, by1, False)); continue
                building((bx0 + bx1) / 2, (by0 + by1) / 2, bx1 - bx0, by1 - by0, hmax * rng.uniform(0.45, 1.0), near=d == 4)

# street markings, only on the remaining streets
for k in STREETS:
    e = edges[k]
    for t in [a * 0.3 for a in range(-25, 26)]:
        if abs(t) >= IN or abs(t) < 0.9: continue
        if abs(e) < PL + 0.2 and abs(t) < PL + 0.2: continue
        if not in_park(e, t, 0.1):
            plain.box(e, t, TOP + 0.006, 0.012, 0.12, 0.002, C['line'])
        if not in_park(t, e, 0.1):
            plain.box(t, e, TOP + 0.006, 0.12, 0.012, 0.002, C['line'])

# centre: station hall on a plaza, four rail corridors running out to the stations
c0, c1 = edges[4] + ST, edges[5] - ST
plain.box(0, 0, TOP, 2 * PL, 2 * PL, 0.02, C['stone'])
plain.cyl(0, 0, TOP + 0.02, PL * 0.92, 0.004, C['stone2'], seg=64)
plain.cyl(0, 0, TOP + 0.024, PL * 0.86, 0.004, C['stone'], seg=64)
for k in range(16):   # paving rays
    a = k / 16 * math.tau
    plain.box(math.cos(a) * PL * 0.6, math.sin(a) * PL * 0.6, TOP + 0.028, PL * 0.5, 0.03, 0.002, C['stone2'], rz=a)
# fountain basin round the piggy plinth
plain.cyl(0, 0, TOP + 0.02, 1.35, 0.14, C['stone2'], seg=48)
glass.cyl(0, 0, TOP + 0.02, 1.25, 0.125, C['water'], seg=48)
for k in range(12):
    a = k / 12 * math.tau
    glass.cyl(math.cos(a) * 1.05, math.sin(a) * 1.05, TOP + 0.14, 0.02, 0.18, C['white'], seg=6, r2=0.005)
plain.cyl(0, 0, TOP + 0.02, 0.85, 0.32, C['stone'], seg=40)
metal.cyl(0, 0, TOP + 0.34, 0.88, 0.04, C['gold'], seg=40)
# the two card decks on stone tables at opposite plaza corners
def deck(x, y, back, rz):
    plain.box(x, y, TOP + 0.02, 1.0, 1.25, 0.06, C['stone2'], rz)
    plain.box(x, y, TOP + 0.08, 0.92, 1.17, 0.12, C['stone'], rz)
    coll(x, y, 0.5, 0.625, TOP + 0.2, rz)
    if EXPORT: return   # the game lays its own cards on the table
    for q in range(14):
        bld_c = plain
        bld_c.box(x + rng.uniform(-.012, .012), y + rng.uniform(-.012, .012), TOP + 0.2 + q * 0.012, 0.62, 0.9, 0.011, back if q < 13 else C['white'], rz + rng.uniform(-.03, .03))
    plain.box(x, y, TOP + 0.2 + 14 * 0.012, 0.5, 0.78, 0.002, back, rz)
    glow.box(x, y, TOP + 0.2 + 14 * 0.012 + 0.002, 0.16, 0.16, 0.002, C['lamp'], rz + math.pi / 4)
deck(-PL + 0.85, -PL + 0.95, C['fenceO'], 0.35)    # chance
deck(PL - 0.85, PL - 0.95, C['cop'], 0.35)         # community
for tx, ty in ((-PL + 0.5, PL - 0.5), (PL - 0.5, -PL + 0.5)):
    for q in range(3):
        tree(plain, tx + (q - 1) * 0.35, ty - (q - 1) * 0.35, TOP + 0.02, 1.4)
for s in range(4):
    frame(Matrix.Rotation(-s * math.pi / 2, 4, 'Z'))
    y_in, y_out = -PL - 0.35, (edges[1] + 0.02 if DETAIL else -IN + 0.02)   # detailed: the station building has its own tracks, the line ends behind it
    L = y_in - y_out; ym = (y_in + y_out) / 2
    plain.box(0, ym, TOP, c1 - c0, L, 0.015, C['concrete2'])
    for tx in (-0.22, 0.22):
        plain.box(tx, ym, TOP + 0.015, 0.34, L, 0.02, C['ballast'])
        for q in range(int(L / 0.07)):
            plain.box(tx, y_out + 0.035 + q * 0.07, TOP + 0.035, 0.26, 0.03, 0.012, C['sleeper'])
        for rx in (-0.07, 0.07):
            metal.box(tx + rx, ym, TOP + 0.047, 0.014, L, 0.016, C['rail'])
        plain.box(tx, y_in + 0.02, TOP + 0.035, 0.24, 0.05, 0.08, C['red'])   # buffer stop
    for q in range(1, int(L / 0.45)):   # catenary
        for mx_ in (-0.62, 0.62):
            metal.box(mx_, y_out + q * 0.45, TOP + 0.015, 0.02, 0.02, 0.34, C['concrete2'])
        metal.box(0, y_out + q * 0.45, TOP + 0.35, 1.26, 0.015, 0.012, C['concrete2'])
    for tx in (-0.22, 0.22):
        metal.box(tx, ym, TOP + 0.3, 0.004, L, 0.004, C['dark'])
    # through station in the middle of the line: platforms, canopies, a hall bridging the tracks
    sy = (edges[1] + edges[2]) / 2
    for px in (-0.52, 0.0, 0.52):
        pw_ = 0.16 if px == 0 else 0.2
        plain.box(px, sy, TOP + 0.015, pw_, 1.3, 0.06, C['stone'])
        glow.box(px + (0.0 if px == 0 else (0.1 if px < 0 else -0.1)), sy, TOP + 0.075, 0.012 if px else 0.15, 1.3, 0.002, C['lamp'])
        for q in range(5):
            metal.box(px, sy - 0.55 + q * 0.275, TOP + 0.075, 0.015, 0.015, 0.22, C['frameM'])
        glass.box(px, sy, TOP + 0.295, pw_ + 0.12, 1.32, 0.012, C['glassB'])
        metal.box(px, sy, TOP + 0.3, pw_ + 0.14, 0.02, 0.02, C['frameM'])
    bld.box(0, sy + 0.45, TOP + 0.36, c1 - c0, 0.4, 0.3, C['sandst'])           # hall over the tracks
    metal.box(0, sy + 0.45, TOP + 0.66, c1 - c0 + 0.04, 0.44, 0.03, C['concrete2'])
    glow.box(0, sy + 0.45 - 0.202, TOP + 0.55, 0.5, 0.004, 0.07, C['lamp'])
    for px in (-0.68, 0.68):
        plain.box(px, sy + 0.45, TOP + 0.015, 0.06, 0.4, 0.35, C['sandst'])
    # terminus at the piggy plaza: arched glass hall over the buffer stops, stone head building
    t0, t1 = edges[2] + 0.1, y_in - 0.05
    n = 12
    for q in range(int((t1 - t0) / 0.16) + 1):
        yy = t0 + q * 0.16
        for k in range(n):
            a0, a1 = math.pi * k / n, math.pi * (k + 1) / n
            p = (-0.66 * math.cos(a0), yy, TOP + 0.25 + 0.5 * math.sin(a0)); qq = (-0.66 * math.cos(a1), yy, TOP + 0.25 + 0.5 * math.sin(a1))
            seg(metal, p, qq, 0.015, 0.02, C['frameM'])
    for k in range(n):
        a0, a1 = math.pi * k / n, math.pi * (k + 1) / n
        p = (-0.65 * math.cos(a0), (t0 + t1) / 2, TOP + 0.25 + 0.49 * math.sin(a0)); qq = (-0.65 * math.cos(a1), (t0 + t1) / 2, TOP + 0.25 + 0.49 * math.sin(a1))
        seg(glass, p, qq, t1 - t0, 0.006, C['glassB'])
    for px in (-0.66, 0.66):
        plain.box(px, (t0 + t1) / 2, TOP + 0.015, 0.05, t1 - t0, 0.24, C['sandst'])
    bld.box(0, y_in + 0.18, TOP + 0.015, c1 - c0 + 0.1, 0.32, 0.62, C['sandst'])
    plain.gable(0, y_in + 0.18, TOP + 0.635, c1 - c0 + 0.14, 0.36, 0.2, C['roofG'])
    plain.cyl(0, y_in + 0.015, TOP + 0.42, 0.09, 0.012, C['white'], seg=24)   # clock
    metal.box(0, y_in + 0.006, TOP + 0.42, 0.006, 0.004, 0.08, C['dark'])
    glow.box(0, y_in + 0.012, TOP + 0.08, 0.5, 0.004, 0.18, C['lamp'])
    # trains
    for tx, ty0 in ((-0.22, y_in - 0.25), (0.22, sy + (0.4 if DETAIL else 0.3))):
        for car in range(2 if DETAIL else 3):   # detailed: the line ends behind the station, the train stays in the city
            yy = ty0 - car * 0.62
            bld.box(tx, yy - 0.3, TOP + 0.06, 0.2, 0.58, 0.18, C['white'])
            plain.box(tx, yy - 0.3, TOP + 0.24, 0.16, 0.56, 0.02, C['red'])
            plain.box(tx, yy - 0.3, TOP + 0.1, 0.205, 0.5, 0.02, C['red'])

# ------------------------------------------------------------------ the ring of spaces
def site(cx, y0, y1, w, k):
    """building site: dug pit, fence, crane, container, sand pile"""
    ym, d = (y0 + y1) / 2, y1 - y0
    plain.box(cx, ym, TOP, w, d, 0.017, jit(C['dirt'], .1))   # a hair above the lot's walk (no flicker)
    plain.box(cx + 0.05, ym + 0.08, TOP + 0.017, w * 0.6, d * 0.55, 0.004, C['dirt2'])
    if k % 2:   # foundation slab with rebar pillars
        plain.box(cx + 0.05, ym + 0.08, TOP + 0.017, w * 0.5, d * 0.45, 0.04, C['concrete'])
        for a in (-1, 0, 1):
            for b in (-1, 1):
                plain.box(cx + 0.05 + a * w * 0.2, ym + 0.08 + b * d * 0.17, TOP + 0.057, 0.04, 0.04, 0.18, C['concrete2'])
    plain.cyl(cx - w * 0.33, ym - d * 0.3, TOP + 0.012, 0.11, 0.08, C['sand'], seg=12, r2=0.01)
    plain.box(cx + w * 0.3, ym - d * 0.33, TOP + 0.012, 0.3, 0.14, 0.13, C['white'])
    plain.box(cx + w * 0.3, ym - d * 0.33, TOP + 0.142, 0.31, 0.15, 0.01, C['crane'])
    # tower crane
    a = 0.0 if k % 2 else math.pi   # jib along the street
    # mast on the side the jib points away from, jib and counter-jib no longer than the lot: never over a neighbour's building
    hx, hy = cx - (w * 0.22 if a == 0 else -w * 0.22), ym + d * 0.3; H = 1.35 + (k % 3) * 0.2
    R_, C_ = w / 2 + w * 0.22 - 0.05, w / 2 - w * 0.22 - 0.05
    metal.box(hx, hy, TOP + 0.012, 0.09, 0.09, 0.03, C['concrete2'])
    for ox in (-0.03, 0.03):
        for oy in (-0.03, 0.03):
            metal.box(hx + ox, hy + oy, TOP + 0.04, 0.012, 0.012, H, C['crane'])
    for q in range(int(H / 0.08)):
        metal.box(hx, hy, TOP + 0.04 + q * 0.08, 0.072, 0.072, 0.008, C['crane'])
    jib = Matrix.Translation((hx, hy, 0)) @ Matrix.Rotation(a, 4, 'Z')
    old = metal.M; metal.M = old @ jib
    metal.box((R_ - 0.05) / 2, 0, TOP + 0.04 + H, R_ + 0.05, 0.05, 0.05, C['crane'])
    metal.box(-C_ / 2, 0, TOP + 0.04 + H, C_, 0.05, 0.04, C['crane'])
    metal.box(-C_ + 0.07, 0, TOP + 0.0 + H, 0.12, 0.08, 0.07, C['concrete'])
    metal.box(0, 0, TOP + 0.09 + H, 0.04, 0.04, 0.16, C['crane'])
    metal.box(0.03, 0, TOP + 0.04 + H - 0.04, 0.07, 0.06, 0.05, C['white'])
    metal.box(R_ * 0.7, 0, TOP + 0.3, 0.004, 0.004, H - 0.26, C['dark'])
    metal.M = old
    site_extra(cx, ym, w, d, k)
    # fence: orange / white boards
    n = 14
    for side_ in range(4):
        for q in range(n):
            t = (q + 0.5) / n
            if side_ < 2:
                x, y, rz, L = cx - w / 2 + t * w, (y0 if side_ == 0 else y1), 0.0, w / n
            else:
                x, y, rz, L = (cx - w / 2 if side_ == 2 else cx + w / 2), y0 + t * d, math.pi / 2, d / n
            plain.box(x, y, TOP + 0.012, L * 0.92, 0.012, 0.07, C['fenceO'] if q % 2 else C['fenceW'], rz)

def site_extra(cx, ym, w, d, k):
    """more on a building site: a concrete frame going up with scaffolding, an excavator, pipes, pallets, a toilet box"""
    if k % 2 == 0:
        fx, fy, fw, fd = cx + 0.05, ym + 0.12, w * 0.5, d * 0.42
        for fl in range(2 + k % 3):
            z = TOP + 0.017 + fl * 0.12
            plain.box(fx, fy, z + 0.11, fw, fd, 0.012, C['concrete'])
            for a in (-1, 0, 1):
                for b in (-1, 1):
                    plain.box(fx + a * fw * 0.45, fy + b * fd * 0.45, z, 0.025, 0.025, 0.11, C['concrete2'])
        top = TOP + 0.017 + (2 + k % 3) * 0.12
        for a in range(7):   # scaffolding on the front
            metal.box(fx - fw / 2 + a * fw / 6, fy - fd / 2 - 0.04, TOP + 0.012, 0.006, 0.006, top - TOP + 0.04, C['silver'])
        zz = TOP + 0.08
        while zz < top:
            plain.box(fx, fy - fd / 2 - 0.04, zz, fw + 0.02, 0.04, 0.006, C['wood']); zz += 0.12
        glass.box(fx, fy - fd / 2 - 0.06, TOP + 0.04, fw + 0.02, 0.003, top - TOP - 0.02, C['netG'])
    # excavator
    ex, ey = cx + w * 0.12, ym - d * 0.18
    plain.box(ex, ey, TOP + 0.012, 0.2, 0.03, 0.03, C['dark']); plain.box(ex, ey + 0.09, TOP + 0.012, 0.2, 0.03, 0.03, C['dark'])
    plain.box(ex, ey + 0.045, TOP + 0.042, 0.18, 0.12, 0.06, C['crane'])
    glass.box(ex - 0.05, ey + 0.045, TOP + 0.102, 0.07, 0.08, 0.06, C['glassD'])
    plain.box(ex + 0.13, ey + 0.045, TOP + 0.1, 0.14, 0.025, 0.025, C['crane'])
    plain.box(ex + 0.2, ey + 0.045, TOP + 0.03, 0.025, 0.025, 0.09, C['crane'])
    plain.box(ex + 0.22, ey + 0.045, TOP + 0.015, 0.05, 0.05, 0.03, C['dark'])
    for q in range(4):   # pipe stack
        plain.box(cx - w * 0.38, ym + d * 0.05 + q * 0.035, TOP + 0.012 + (q % 2) * 0.02, 0.025, 0.03, 0.025, C['concrete2'])
        plain.box(cx - w * 0.3, ym + d * 0.05 + q * 0.035, TOP + 0.012, 0.18, 0.03, 0.02, C['concrete2'])
    for q in range(3):   # pallets of bricks
        plain.box(cx + w * 0.38, ym + d * (0.05 + q * 0.12), TOP + 0.012, 0.09, 0.09, 0.012, C['wood'])
        plain.box(cx + w * 0.38, ym + d * (0.05 + q * 0.12), TOP + 0.024, 0.08, 0.08, 0.05, C['brick'])
    plain.box(cx - w * 0.42, ym - d * 0.38, TOP + 0.012, 0.06, 0.06, 0.12, C['cop'])
    for q in range(5):   # traffic cones
        plain.cyl(cx - w * 0.2 + q * 0.06, ym - d / 2 - 0.03, TOP + 0.012, 0.012, 0.04, C['fenceO'], seg=8, r2=0.002)

def house(x, y, rz=0.0, s=1.0):
    bld.box(x, y, TOP + 0.02, 0.22 * s, 0.2 * s, 0.17 * s, C['green'], rz)
    plain.gable(x, y, TOP + 0.02 + 0.17 * s, 0.25 * s, 0.23 * s, 0.13 * s, C['greenR'], rz)

def hotel(x, y, s=1.0):
    bld.box(x, y, TOP + 0.02, 0.62 * s, 0.3, 0.5, C['red'])
    plain.gable(x, y, TOP + 0.52, 0.66 * s, 0.34, 0.18, C['redR'])
    glow.box(x, y - 0.151, TOP + 0.4, 0.3, 0.005, 0.06, C['gold'])

def owned_building(cx, y0, y1, w, price_rank):
    """the fitting building once the street is bought: taller for dearer streets"""
    ym, d = (y0 + y1) / 2, y1 - y0
    plain.box(cx, ym, TOP, w, d, 0.02, C['walk'])
    h = 0.5 + price_rank * 0.11
    n = len(COLL); building(cx, ym + 0.06, w * 0.82, d * 0.7, h, True); del COLL[n:]
    for q in range(2): tree(plain, cx - w * 0.44 + q * w * 0.88, ym - d * 0.36, TOP + 0.02, 0.8)

PAWNS = {3: '#e8443a', 8: '#2f7fd8', 16: '#f2c230', 24: '#3fae5a'}
def field(cx, cy, w, d, i):
    """the slab a player steps on: cream stone, a dark joint all round, the street colour at the city side"""
    if EXPORT: return   # the game prints the spaces itself
    plain.box(cx, cy, TOP, w, d, 0.02, C['dark'])
    plain.box(cx, cy, TOP + 0.02, w - 0.05, d - 0.05, 0.016, jit(C['fieldS'], .04))
    if i in GROUP:
        plain.box(cx, cy + d / 2 - 0.025 - 0.273, TOP + 0.036, w - 0.05, 0.546, 0.003, lin(GROUP[i]))
        plain.box(cx, cy + d / 2 - 0.025 - 0.548, TOP + 0.036, w - 0.05, 0.012, 0.004, C['dark'])
    if i % 10: metal.box(cx, cy - d / 2 + 0.16, TOP + 0.036, 0.9, 0.14, 0.006, C['gold'])     # brass name plate
    if i in PAWNS:
        c = lin(PAWNS[i])
        bld_pawn = plain
        bld_pawn.cyl(cx, cy - 0.25, TOP + 0.036, 0.13, 0.05, c, seg=24)
        bld_pawn.cyl(cx, cy - 0.25, TOP + 0.086, 0.09, 0.32, c, seg=24, r2=0.04)
        bld_pawn.sph(cx, cy - 0.25, TOP + 0.47, 0.09, c)

def front_garden(cx, p0, pw, n):
    """the strip where bought houses / the hotel stand: lawn and a walk; trees, flowers and lamps only in the gaps between houses"""
    y0, y1 = p0 + 0.12, p0 + 0.42
    plain.box(cx, (y0 + y1) / 2, TOP, pw, y1 - y0, 0.018, jit(C['grass'], .05))
    plain.box(cx, y0 + 0.028, TOP + 0.018, pw, 0.056, 0.003, C['path'])
    hs = min(1.0, pw / 1.3)
    xs = [cx - pw / 2 + 0.17 * hs + q * (pw - 0.34 * hs) / 3 for q in range(4)]
    for gx in ((xs[0] + xs[1]) / 2, (xs[2] + xs[3]) / 2):
        tree(plain, gx, y0 + 0.2, TOP + 0.018, 0.75)
        plain.box(gx, y0 + 0.085, TOP + 0.018, 0.12, 0.05, 0.02, C['stone2'])
        for q in range(7): plain.sph(gx - 0.045 + q * 0.015, y0 + 0.085 + rng.uniform(-.012, .012), TOP + 0.045, 0.011, jit(rng.choice((C['red'], C['gold'], C['rose'], C['white'])), .1))
        plain.box(gx, y1 - 0.02, TOP + 0.018, 0.14, 0.03, 0.035, jit(C['leaf'], .08))   # hedge at the back
    for ex in (cx - pw / 2 + 0.025, cx + pw / 2 - 0.025):
        metal.box(ex, y0 + 0.03, TOP + 0.02, 0.008, 0.008, 0.2, C['dark']); glow.sph(ex, y0 + 0.03, TOP + 0.225, 0.014, C['lamp'])
    for q in range(n if n < 5 else 0):   # stepping stones and a letterbox for each house
        for t in range(2): plain.box(xs[q], y0 + 0.068 + t * 0.03, TOP + 0.018, 0.05, 0.02, 0.003, C['stone'])
        metal.box(xs[q] + 0.07, y0 + 0.07, TOP + 0.018, 0.006, 0.006, 0.05, C['dark']); plain.box(xs[q] + 0.07, y0 + 0.07, TOP + 0.068, 0.02, 0.014, 0.016, C['red'])
    for _ in range(2): person(cx + rng.uniform(-pw / 2.3, pw / 2.3), y0 + 0.028, TOP + 0.021)

def kiosk_square(lcx, p0, p1, pw, chance):
    """chance: a glass pavilion under a gold roof (the game hangs a turning '?' above it); community: a market round an advertising pillar"""
    ym = (p0 + p1) / 2
    plain.box(lcx, ym, TOP, pw, p1 - p0, 0.02, C['stone'])
    for q in range(int(pw / 0.15)):
        plain.box(lcx - pw / 2 + 0.075 + q * 0.15, ym, TOP + 0.02, 0.005, p1 - p0, 0.001, C['stone2'])
        plain.box(lcx, p0 + 0.075 + q * 0.15, TOP + 0.02, pw, 0.005, 0.001, C['stone2'])
    hue = C['gold'] if chance else C['cop']
    plain.cyl(lcx, ym, TOP + 0.02, 0.56, 0.004, hue, seg=40); plain.cyl(lcx, ym, TOP + 0.02, 0.52, 0.006, C['path'], seg=40)
    z = TOP + 0.026
    if chance:
        plain.cyl(lcx, ym, z, 0.3, 0.04, C['stone2'], seg=8)
        glass.cyl(lcx, ym, z + 0.04, 0.25, 0.3, C['glassT'], seg=8)
        glow.cyl(lcx, ym, z + 0.05, 0.22, 0.28, C['lamp'], seg=8)
        for k in range(8):
            a = (k + 0.5) / 8 * math.tau; metal.cyl(lcx + math.cos(a) * 0.27, ym + math.sin(a) * 0.27, z + 0.04, 0.012, 0.3, C['gold'], seg=8)
        metal.cyl(lcx, ym, z + 0.34, 0.33, 0.03, C['gold'], seg=8)
        metal.cyl(lcx, ym, z + 0.37, 0.3, 0.16, C['gold'], seg=8, r2=0.05)
        metal.cyl(lcx, ym, z + 0.53, 0.05, 0.04, C['gold'], seg=12)
        # the big '?' over the roof is drawn by the game (SgFx KioskSigns), always facing the camera
        glow.sph(lcx, ym, z + 0.6, 0.04, C['gold'])
        glow.cyl(lcx, ym, z + 0.06, 0.2, 0.004, C['lamp'], seg=8)
    else:
        plain.cyl(lcx, ym, z, 0.1, 0.03, C['stone2'], seg=20)        # advertising pillar
        for q in range(5): plain.cyl(lcx, ym, z + 0.03 + q * 0.07, 0.085, 0.07, (C['white'], C['adB'], C['white'], C['adY'], C['adR'])[q], seg=20)
        plain.cyl(lcx, ym, z + 0.38, 0.1, 0.02, C['cop'], seg=20); plain.sph(lcx, ym, z + 0.4, 0.07, C['cop'], sz=0.6)
        for k in range(3):                                           # market stalls with blue / white awnings
            a = k / 3 * math.tau + math.pi / 2; sx, sy = lcx + math.cos(a) * 0.36, ym + math.sin(a) * 0.36; rz = a + math.pi / 2
            plain.box(sx, sy, z, 0.24, 0.09, 0.08, C['wood'], rz)
            for q in range(6): plain.sph(sx + math.cos(rz) * (-0.09 + q * 0.036), sy + math.sin(rz) * (-0.09 + q * 0.036), z + 0.09, 0.014, jit(rng.choice((C['red'], C['gold'], C['green'], C['fenceO'])), .1))
            for e_ in (-0.11, 0.11): metal.box(sx + math.cos(rz) * e_, sy + math.sin(rz) * e_, z, 0.008, 0.008, 0.22, C['dark'])
            for q in range(6): plain.box(sx + math.cos(rz) * (-0.1 + q * 0.04), sy + math.sin(rz) * (-0.1 + q * 0.04), z + 0.22, 0.04, 0.14, 0.012, C['cop'] if q % 2 else C['white'], rz)
    for (tx, ty) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):   # trees in round planters, benches facing in, lamps
        px_, py_ = lcx + tx * (pw / 2 - 0.2), ym + ty * ((p1 - p0) / 2 - 0.2)
        plain.cyl(px_, py_, TOP + 0.02, 0.11, 0.05, C['stone2'], seg=16); plain.cyl(px_, py_, TOP + 0.02, 0.095, 0.052, C['dirt'], seg=16)
        tree(plain, px_, py_, TOP + 0.07, 1.1)
        a = math.atan2(-ty, -tx)
        plain.box(px_ + math.cos(a) * 0.2, py_ + math.sin(a) * 0.2, TOP + 0.02, 0.12, 0.035, 0.03, C['wood'], a + math.pi / 2)
        metal.box(px_ + math.cos(a) * 0.32, py_ + math.sin(a) * 0.32, TOP + 0.02, 0.008, 0.008, 0.22, C['dark']); glow.sph(px_ + math.cos(a) * 0.32, py_ + math.sin(a) * 0.32, TOP + 0.245, 0.016, C['lamp'])
    for _ in range(9): person(lcx + rng.uniform(-pw / 2.4, pw / 2.4), ym + rng.uniform(-0.62, 0.62), TOP + 0.02)

def tax_office(lcx, p0, p1, pw):
    """the tax office: stone hall with a column portico, pediment, copper dome, flags and a heap of coins out front"""
    ym = (p0 + p1) / 2; z = TOP + 0.02
    plain.box(lcx, ym, TOP, pw, p1 - p0, 0.02, C['stone'])
    by = ym + 0.2; bw, bd = pw * 0.84, 0.78
    plain.box(lcx, by, z, bw + 0.06, bd + 0.06, 0.06, C['stone2'])
    bld.box(lcx, by, z + 0.06, bw, bd, 0.62, C['sandst'])
    for q in range(3): bld.box(lcx, by, z + 0.25 + q * 0.2, bw + 0.01, bd + 0.01, 0.012, C['stone'])
    plain.box(lcx, by, z + 0.68, bw + 0.05, bd + 0.05, 0.05, C['stone'])
    metal.box(lcx, by, z + 0.73, bw - 0.1, bd - 0.1, 0.04, C['roofT'])
    plain.cyl(lcx, by + 0.05, z + 0.77, 0.22, 0.1, C['sandst'], seg=24)
    metal.sph(lcx, by + 0.05, z + 0.87, 0.22, C['roofG'], sz=0.75); metal.cyl(lcx, by + 0.05, z + 1.02, 0.03, 0.08, C['stone'], seg=10)
    fy = by - bd / 2   # portico over the front
    for q in range(4): plain.box(lcx, fy - 0.24 - q * 0.04, z, 0.9, 0.045, 0.06 - q * 0.015, C['stone'])
    plain.box(lcx, fy - 0.12, z + 0.06, 0.92, 0.24, 0.02, C['stone'])
    for q in range(8):
        px_ = lcx - 0.42 + q * 0.12
        plain.box(px_, fy - 0.2, z + 0.08, 0.055, 0.055, 0.02, C['stone'])
        plain.cyl(px_, fy - 0.2, z + 0.1, 0.022, 0.5, C['white'], seg=12)
        plain.box(px_, fy - 0.2, z + 0.6, 0.055, 0.055, 0.02, C['stone'])
    plain.box(lcx, fy - 0.12, z + 0.62, 0.96, 0.26, 0.07, C['white'])
    plain.gable(lcx, fy - 0.12, z + 0.69, 0.26, 0.98, 0.16, C['stone'], math.pi / 2)
    add_text('STEUERAMT', lcx, fy - 0.252, z + 0.655, 0.05, 0.0)
    for (fx_, c) in ((lcx + pw / 2 - 0.12, C['red']),):   # (the gold flag on the Dom side stuck out into the cathedral)
        metal.cyl(fx_, p0 + 0.2, z, 0.008, 0.7, C['silver'], seg=6); plain.box(fx_ + 0.07, p0 + 0.2, z + 0.58, 0.14, 0.004, 0.09, c)
    for q in range(16):   # a heap of coins on a pedestal in the forecourt
        metal.cyl(lcx + rng.uniform(-.05, .05), p0 + 0.22 + rng.uniform(-.04, .04), z + 0.08 + rng.uniform(0, 0.05), 0.035, 0.01, C['gold'], seg=14)
    plain.box(lcx, p0 + 0.22, z, 0.2, 0.16, 0.08, C['stone2'])
    for sx in (-1, 1):
        for q in range(2):
            px_ = lcx + sx * (0.3 + q * 0.2)
            plain.box(px_, p0 + 0.22, z, 0.1, 0.1, 0.06, C['stone2']); plain.sph(px_, p0 + 0.22, z + 0.1, 0.055, jit(C['leaf'], .1))
    for _ in range(6): person(lcx + rng.uniform(-pw / 2.4, pw / 2.4), p0 + rng.uniform(0.1, 0.4), z)

def swap_builders(new):
    global bld, plain, metal, glow, glass, ALL
    old = (bld, plain, metal, glow, glass)
    for b in new: b.M = bld.M
    bld, plain, metal, glow, glass = new
    ALL = new
    return old

def islands(bm):
    """the separate pieces of a bmesh (every primitive is its own piece)"""
    bm.verts.index_update(); par = list(range(len(bm.verts)))
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for e in bm.edges:
        ra, rb = find(e.verts[0].index), find(e.verts[1].index)
        if ra != rb: par[ra] = rb
    g = {}
    for v in bm.verts: g.setdefault(find(v.index), []).append(v)
    return list(g.values())

def real_lot(i, lcx, p0, p1, pw, station):
    """detailed board: space i's building from assets/lots_preview.py fitted onto its lot. The design
    is drawn for a 1.65 x 1.62 lot. Street lots are not squeezed: what lies outside a narrow / shallow
    lot is left out and what crosses its edge is cut at it. They keep only what stands behind the front
    garden (y >= 0.42: the houses / hotel go in front); café tables, chairs and parasols from the cut
    strip move up to the pavement in front of the facade. Back and side walls get windows."""
    LP.reset(); LP.rng.seed(11 + i); LP.M[0] = Matrix.Identity(4)
    before = set(bpy.data.objects)
    LP_FN[i]()
    texts = [o for o in bpy.data.objects if o not in before and o.type == 'FONT']
    depth = p1 - p0
    if station:
        W2, Y0, Y1 = LP.LW / 2 + 0.05, 0.0, LP.LD + 0.05
        T = plain.M @ Matrix.Translation((lcx, p0, TOP + 0.02)) @ Matrix.Diagonal((pw / LP.LW, depth / LP.LD, 1.0, 1.0))
    else:
        W2, Y0, Y1 = pw / 2 - 0.01, 0.42, depth - 0.02
        T = plain.M @ Matrix.Translation((lcx, p0, TOP + 0.02))
    box = lambda vs: (min(v.co.x for v in vs), max(v.co.x for v in vs), min(v.co.y for v in vs), max(v.co.y for v in vs),
                      min(v.co.z for v in vs), max(v.co.z for v in vs))
    isl = {k: [(vs, box(vs)) for vs in islands(lb.bm)] for k, lb in LP.b.items()}
    front = lambda: min([b[2] for k in ('plaster', 'stone') for vs, b in isl[k]
                         if b[5] - b[4] > 0.2 and b[1] - b[0] > 0.15 and b[2] + b[3] >= 2 * Y0] or [9.0])
    if not station and Y1 < LP.LD - 0.1 and 0.46 < front() < 9:
        # shallow lot: the whole design behind the cut moves forward, the main building right behind the front garden
        dy = front() - 0.46
        for k in isl:
            for n, (vs, b) in enumerate(isl[k]):
                if b[2] + b[3] >= 2 * Y0:
                    for v in vs: v.co.y -= dy
                    isl[k][n] = (vs, box(vs))
    # front wall of the main building: the café strip ends there
    fac = min([b[2] for k in ('plaster', 'stone') for vs, b in isl[k]
               if b[5] - b[4] > 0.2 and b[1] - b[0] > 0.15 and b[2] + b[3] >= 2 * Y0] or [9.0]) - 0.02
    terr = not station and fac - 0.45 >= 0.05
    if terr:
        # café furniture slides onto the pavement, each table with its chairs, parasol and guests as one group;
        # a group that touches anything bigger (a stall's box or awning, a carousel) stays whole where it is
        low = [(k, n, b) for k in isl for n, (vs, b) in enumerate(isl[k])
               if b[4] < 0.16 and not (b[5] - b[4] < 0.012 and max(b[1] - b[0], b[3] - b[2]) > 0.14)]
        par = list(range(len(low)))
        def root(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for a in range(len(low)):
            ba = low[a][2]
            for c in range(a + 1, len(low)):
                bc = low[c][2]
                if ba[0] - 0.02 < bc[1] and bc[0] - 0.02 < ba[1] and ba[2] - 0.02 < bc[3] and bc[2] - 0.02 < ba[3]:
                    par[root(a)] = root(c)
        groups = {}
        for a, it in enumerate(low): groups.setdefault(root(a), []).append(it)
        for g in groups.values():
            gb = [min(b[0] for _, _, b in g), max(b[1] for _, _, b in g), min(b[2] for _, _, b in g), max(b[3] for _, _, b in g)]
            cy = (gb[2] + gb[3]) / 2
            small = all(b[5] < 0.16 and b[1] - b[0] < 0.14 and b[3] - b[2] < 0.14 for _, _, b in g)
            if small and 0.28 <= cy < fac and gb[1] - gb[0] < 0.25 and gb[3] - gb[2] < 0.25:
                ny = 0.45 + (cy - 0.28) / (fac - 0.28) * (fac - 0.45)
                for k, n, _ in g:
                    vs = isl[k][n][0]
                    for v in vs: v.co.y += ny - cy
                    isl[k][n] = (vs, box(vs))
    solid = []                                  # bodies left on the lot (back / side windows, what hides them)
    panes = []                                  # the design's own window panes / murals (walls it already dressed)
    for k, lb in LP.b.items():
        dead = []
        for vs, b in isl[k]:
            cx, cy = (b[0] + b[1]) / 2, (b[2] + b[3]) / 2
            big = b[5] - b[4] > 0.15 and max(b[1] - b[0], b[3] - b[2]) > 0.1
            # a low roof (mansard and its flat top) goes with the body under it, else its dormers sit on a bare flat top
            big = big or b[4] > 0.3 and max(b[1] - b[0], b[3] - b[2]) > 0.3
            if not (abs(cx) <= W2 and Y0 <= cy <= Y1 or   # a building body or roof that starts on the lot is cut at its back edge
                    big and abs(cx) <= W2 and cy >= Y0 and b[2] < Y1 - 0.08): dead += vs; continue   # (sideways: only if its middle is on it)
            if not station:
                # the cut: walls end on the lot edge, roofs and the rest a hair inside (else the cut faces z-fight)
                e = 0.0 if k in ('plaster', 'stone') else 0.001 if k == 'roof' else 0.002
                for v in vs: v.co.x = min(W2 - e, max(-W2 + e, v.co.x)); v.co.y = min(Y1 - e, v.co.y)
            b = box(vs)
            if b[5] - b[4] > 0.15 and b[1] - b[0] > 0.1 and b[3] - b[2] > 0.1:
                # only true boxes get windows: a gable wedge also has 8 corners, its windows would hang in the air
                boxy = all(min(abs(v.co[a] - b[2 * a]), abs(v.co[a] - b[2 * a + 1])) < 0.004 for v in vs for a in range(3))
                solid.append((b, k in ('plaster', 'stone') and len(vs) == 8 and boxy and b[5] - b[4] > 0.2))
            if (k in ('glass', 'lit') or k == 'paint' and b[5] - b[4] > 0.1) and min(b[1] - b[0], b[3] - b[2]) < 0.006:
                panes.append(b)
        if dead: bmesh.ops.delete(lb.bm, geom=dead, context='VERTS')   # one call: per-piece deletes were the slow part of the export
    if i != 39: back_windows(solid, W2, Y1, panes)   # the cathedral dresses all its walls itself
    roof = REAL_ROOF.setdefault((i, 'own'), B()) if EXPORT else plain
    to = {'plaster': plain, 'stone': plain, 'roof': roof, 'glass': glass, 'lit': glow, 'metal': metal, 'paint': plain,
          'cloth': plain, 'ground': plain, 'cobble': plain, 'leaf': plain, 'glow': glow}
    top = [TOP + 0.3]
    def merge(bm, dst):
        bmesh.ops.transform(bm, matrix=T, verts=bm.verts)
        if bm.verts: top[0] = max(top[0], max(v.co.z for v in bm.verts))
        me = bpy.data.meshes.new('lp'); bm.to_mesh(me); bm.free(); dst.bm.from_mesh(me); bpy.data.meshes.remove(me)
    for k, lb in LP.b.items(): merge(lb.bm, to[k])
    # lettering: curves -> meshes in their colour (gold reads as metal, lit letters glow); a word that does not fit the lot is left out
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for o in texts:
        m_ = o.data.materials[0].node_tree.nodes['Principled BSDF']
        c = tuple(m_.inputs['Base Color'].default_value)
        dst = metal if m_.inputs['Metallic'].default_value > 0.5 else glow if m_.inputs['Emission Strength'].default_value > 0 else plain
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
        bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me)
        cl = bm.loops.layers.float_color.new('Col')
        for fc in bm.faces:
            for l in fc.loops: l[cl] = c
        b = box(bm.verts) if bm.verts else None
        if b and -W2 <= b[0] and b[1] <= W2 and Y0 <= (b[2] + b[3]) / 2 <= Y1: merge(bm, dst)
        else: bm.free()
        cu = o.data; bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
    REAL_TOP[i] = top[0] + 0.02

def back_windows(solid, W2, Y1, panes=()):
    """window rows on the back (+y) and side walls of the plaster / stone bodies (the designs mostly
    dress only their fronts): glass in front of the wall, a frame behind it, a stone sill; none where
    another body or the lot edge is right outside, and none on a wall the design already gave windows
    (`panes`, thin glass boxes): a second pane in the same plane would z-fight (flickering windows)"""
    def hidden(x, y, z):
        return not (-W2 - 0.03 <= x <= W2 + 0.03 and y <= Y1 + 0.03) or any(
            b[0] - 0.005 <= x <= b[1] + 0.005 and b[2] - 0.005 <= y <= b[3] + 0.005 and b[4] <= z <= b[5] for b, _ in solid)
    def dressed(b, nx, ny):
        x0, x1, y0, y1, z0, z1 = b
        for p in panes:
            if not (p[4] < z1 and z0 < p[5]): continue
            if ny and abs((p[2] + p[3]) / 2 - y1) < 0.012 and p[0] < x1 and x0 < p[1]: return True
            if nx and abs((p[0] + p[1]) / 2 - (x1 if nx > 0 else x0)) < 0.012 and p[2] < y1 and y0 < p[3]: return True
        return False
    for b, body in solid:
        if not body: continue
        x0, x1, y0, y1, z0, z1 = b
        # wall centre, length, rotation (local -y points out of the wall), outward normal
        for wx, wy, L, rz, nx, ny in (((x0 + x1) / 2, y1, x1 - x0, math.pi, 0, 1),
                                      (x1, (y0 + y1) / 2, y1 - y0, math.pi / 2, 1, 0),
                                      (x0, (y0 + y1) / 2, y1 - y0, -math.pi / 2, -1, 0)):
            n = int((L - 0.06) / 0.14)
            if n < 1 or dressed(b, nx, ny): continue
            with LP.face(wx, wy, rz):
                f = 0
                while z0 + f * LP.FL + 0.105 < z1 - 0.015:
                    z = z0 + f * LP.FL + 0.03; f += 1
                    for q in range(n):
                        u = (q + 0.5) * L / n - L / 2
                        ox, oy = (-u, 0) if ny else (0, u if nx > 0 else -u)
                        if hidden(wx + ox + nx * 0.02, wy + oy + ny * 0.02, z + 0.035): continue
                        lit = LP.rng.random() < 0.18
                        (LP.b['lit'] if lit else LP.b['glass']).box(u, -0.0015, z, 0.05, 0.002, 0.072, LP.C['lamp'] if lit else LP.C['glass'])
                        LP.b['paint'].box(u, -0.0008, z - 0.004, 0.062, 0.0016, 0.08, LP.C['white'])
                        LP.b['stone'].box(u, -0.008, z - 0.012, 0.072, 0.016, 0.008, LP.C['stone'])

def lot_part(i, part, fn):
    nb = (B(), B(), B(), B(), B())
    old = swap_builders(nb); fn(); swap_builders(old)
    LOT_PARTS.append((i, part, nb))

def lot_box(i, x, y, hw, hd, top):
    c = bld.M @ Vector((x, y, 0)); a = math.atan2(bld.M[1][0], bld.M[0][0])
    LOTS[i] = (c.x, c.y, hw, hd, top, a)

def space(i):
    s, k = divmod(i, 10)
    frame(Matrix.Rotation(-s * math.pi / 2, 4, 'Z')); FRAME_M[0] = Matrix.Rotation(-s * math.pi / 2, 4, 'Z')
    cx = IN - (k - 0.5) * SW
    field(cx, (-HALF - IN) / 2, SW, CORNER, i)
    if k == 1: lx0, lx1, p0, p1 = cx - SW / 2, cx + SW / 2, -IN, -IN + SW / 2
    elif k == 9: lx0, lx1, p0, p1 = -IN + SW / 2, cx + SW / 2, -IN, edges[1]
    else: lx0, lx1, p0, p1 = cx - SW / 2, cx + SW / 2, -IN, edges[1]
    lx0 += 0.02; lx1 -= 0.02; p0 += 0.02; p1 -= 0.02
    lcx, pw = (lx0 + lx1) / 2, lx1 - lx0
    plain.box(lcx, (p0 + p1) / 2, TOP, pw + 0.04, p1 - p0 + 0.04, 0.012, C['walk'])
    if i in GROUP:
        g = lin(GROUP[i])
        plain.box(lcx, p0 + 0.06, TOP, pw, 0.12, 0.035, g)          # coloured kerb / colour bar
        glow.box(lcx, p0 + 0.002, TOP + 0.035, pw, 0.004, 0.004, g)
        front_garden(lcx, p0, pw, 0 if EXPORT else OWNED.get(i, 0))
        if EXPORT:
            rank = list(GROUP).index(i) // 3
            if REAL: lot_part(i, 'own', lambda: (plain.box(lcx, (p0 + 0.42 + p1) / 2, TOP, pw, p1 - p0 - 0.42, 0.02, C['walk']), real_lot(i, lcx, p0, p1, pw, False)))
            else: lot_part(i, 'own', lambda: owned_building(lcx, p0 + 0.42, p1, pw, rank))
            lot_part(i, 'site', lambda: site(lcx, p0 + 0.44, p1, pw, i))
            lot_box(i, lcx, (p0 + 0.42 + p1) / 2, pw / 2, (p1 - p0 - 0.42) / 2, REAL_TOP.get(i, TOP + 0.02 + 0.5 + rank * 0.11 + 0.25))
        elif (i in OWNED or only in ('B', 'B2', 'cl', 'cs', 'dom')) and not (only == 'cs' and i in (37, 38)):   # shot B: every street built
            n = OWNED.get(i, 0)
            if DETAIL: real_lot(i, lcx, p0, p1, pw, False)
            else: owned_building(lcx, p0 + 0.42, p1, pw, list(GROUP).index(i) // 3)
            if n == 5:
                hotel(lcx, p0 + 0.28, min(1.0, pw / 0.7))
            for q in range(n if n < 5 else 0):
                hs = min(1.0, pw / 1.3); house(lcx - pw / 2 + 0.17 * hs + q * (pw - 0.34 * hs) / 3, p0 + 0.28, 0.0, hs)
        else:
            site(lcx, p0 + 0.44, p1, pw, i)
    elif i in STATIONS:
        def st_own():
            plain.box(lcx, (p0 + p1) / 2, TOP, pw, p1 - p0, 0.02, C['concrete'])
            for px in (lcx - 0.55, lcx + 0.55):
                plain.box(px, (p0 + p1) / 2, TOP + 0.02, 0.32, p1 - p0 - 0.2, 0.06, C['stone'])
                glass.box(px, (p0 + p1) / 2, TOP + 0.32, 0.36, p1 - p0 - 0.3, 0.02, C['glassB'])
                for q in range(4):
                    metal.box(px, p0 + 0.25 + q * 0.4, TOP + 0.08, 0.02, 0.02, 0.24, C['dark'])
        if EXPORT:
            if REAL: lot_part(i, 'own', lambda: (plain.box(lcx, (p0 + p1) / 2, TOP, pw, p1 - p0, 0.02, C['walk']), real_lot(i, lcx, p0, p1, pw, True)))
            else: lot_part(i, 'own', st_own)
            lot_part(i, 'site', lambda: site(lcx, p0 + 0.14, p1, pw, i))
            lot_box(i, lcx, (p0 + p1) / 2, pw / 2, (p1 - p0) / 2, REAL_TOP.get(i, TOP + 0.36))
        elif DETAIL: real_lot(i, lcx, p0, p1, pw, True)
        else: st_own()
        # level crossing on the ring road (the game prints the field: none there)
        for tx in ((-0.22, 0.22) if not EXPORT else ()):
            for rx in (-0.07, 0.07):
                metal.box(tx + rx, (-HALF - IN) / 2, TOP + 0.036, 0.014, CORNER - 0.06, 0.006, C['rail'])
    elif i in UTIL:
      def ut_own():
        plain.box(lcx, (p0 + p1) / 2, TOP, pw, p1 - p0, 0.02, C['gravel'])
        if i == 12:   # hydro power plant: generator hall on a checkered floor, penstocks, transformer yard, pylon
            power_station(lcx, p0, p1, pw)
        else:         # Hochquellwasser: alpine spring water works
            spring_works(lcx, p0, p1, pw)
      if EXPORT:
        lot_part(i, 'own', ut_own); lot_part(i, 'site', lambda: site(lcx, p0 + 0.14, p1, pw, i))
        lot_box(i, lcx, (p0 + p1) / 2, pw / 2, (p1 - p0) / 2, TOP + (1.44 if i == 12 else 0.7))
      else: ut_own()
    elif i in TAX:
        tax_office(lcx, p0, p1, pw)
    else:
        kiosk_square(lcx, p0, p1, pw, i in CHANCE)

def power_station(lcx, p0, p1, pw):
    """hydro power plant: glass-walled machine hall on a black-and-white checkered floor with three black
    generator housings on their shafts, a gantry crane above, penstocks from a basin, transformer yard, pylon"""
    z = TOP + 0.02; ym = (p0 + p1) / 2
    hx, hy, hw, hd, hh = lcx + 0.12, ym + 0.32, 0.86, 0.62, 0.5
    blk, tileW, yel = lin('#141517'), lin('#f1efe8'), lin('#f2c21b')
    plain.box(hx, hy, z, hw + 0.04, hd + 0.04, 0.03, C['stone2'])                      # plinth
    # checkered hall floor
    n_x, n_y = 14, 10; tw, td = hw / n_x, hd / n_y
    for a in range(n_x):
        for b in range(n_y):
            plain.box(hx - hw / 2 + (a + 0.5) * tw, hy - hd / 2 + (b + 0.5) * td, z + 0.03, tw, td, 0.006, blk if (a + b) % 2 else tileW)
    zf = z + 0.036
    # back wall in brick with tall windows; low brick sills elsewhere, glass above
    plain.box(hx, hy + hd / 2 - 0.02, zf, hw, 0.04, hh, C['brick'])
    for q in range(5):
        u = hx - hw / 2 + 0.1 + q * (hw - 0.2) / 4
        glass.box(u, hy + hd / 2 - 0.042, zf + 0.12, 0.08, 0.004, 0.28, C['glassT'])
    for (x_, y_, w_, d_) in ((hx, hy - hd / 2 + 0.02, hw, 0.04), (hx - hw / 2 + 0.02, hy, 0.04, hd), (hx + hw / 2 - 0.02, hy, 0.04, hd)):
        plain.box(x_, y_, zf, w_, d_, 0.1, C['brick'])
        metal.box(x_, y_, zf + hh - 0.03, w_, d_ * 0.6, 0.03, C['dark'])           # eaves beam (open sides: machines visible)
    # steel mullions and the four corner pillars
    for q in range(0, 9, 2):
        u = hx - hw / 2 + q * hw / 8
        metal.box(u, hy - hd / 2 + 0.02, zf, 0.02, 0.045, hh, C['dark'])
    for q in range(2, 6, 2):
        v = hy - hd / 2 + q * hd / 6
        for sx in (-1, 1): metal.box(hx + sx * (hw / 2 - 0.02), v, zf, 0.045, 0.016, hh, C['dark'])
    # roof: steel frame with a glass skin (shallow gable) so the machines show from above
    for q in range(5):
        metal.box(hx - hw / 2 + q * hw / 4, hy, zf + hh, 0.02, hd + 0.02, 0.025, C['dark'])
    metal.box(hx, hy - hd / 2, zf + hh, hw + 0.02, 0.025, 0.025, C['dark'])
    for q in range(4):                                                               # open roof trusses
        u = hx - hw / 2 + (q + 0.5) * hw / 4
        segm(metal, (u - hw / 8, hy - hd / 2, zf + hh), (u, hy, zf + hh + 0.08), 0.012, 0.012, C['dark'])
        segm(metal, (u + hw / 8, hy - hd / 2, zf + hh), (u, hy, zf + hh + 0.08), 0.012, 0.012, C['dark'])
    metal.box(hx, hy, zf + hh + 0.07, hw, 0.02, 0.02, C['dark'])
    # gantry crane on rails along the long walls
    for sy in (-1, 1): metal.box(hx, hy + sy * (hd / 2 - 0.06), zf + hh - 0.06, hw - 0.06, 0.025, 0.025, yel)
    bx = hx - 0.12
    metal.box(bx, hy, zf + hh - 0.05, 0.05, hd - 0.1, 0.04, yel)
    metal.box(bx, hy - 0.04, zf + hh - 0.1, 0.06, 0.06, 0.05, C['dark'])
    segm(metal, (bx, hy - 0.04, zf + hh - 0.1), (bx, hy - 0.04, zf + 0.26), 0.004, 0.004, C['silver'])
    metal.box(bx, hy - 0.04, zf + 0.24, 0.03, 0.02, 0.02, yel)
    # three generators in a row: plinth, black round housing, slip-ring cap and a shaft going up
    for q in (-1, 0, 1):
        gx, gy = hx + q * 0.25 + 0.03, hy - 0.04
        plain.cyl(gx, gy, zf, 0.125, 0.03, C['concrete2'], seg=32)
        plain.cyl(gx, gy, zf + 0.03, 0.105, 0.11, blk, seg=32)
        plain.cyl(gx, gy, zf + 0.14, 0.105, 0.012, lin('#2a2c30'), seg=32, r2=0.085)
        for k in range(12):                                                          # cooling ribs
            a = k / 12 * math.tau
            plain.box(gx + math.cos(a) * 0.1, gy + math.sin(a) * 0.1, zf + 0.04, 0.012, 0.012, 0.09, lin('#232427'), a)
        plain.cyl(gx, gy, zf + 0.152, 0.055, 0.05, blk, seg=24)
        metal.cyl(gx, gy, zf + 0.2, 0.06, 0.01, C['silver'], seg=24)
        metal.cyl(gx, gy, zf + 0.21, 0.016, 0.2, C['silver'], seg=12)                 # shaft
        metal.cyl(gx, gy, zf + 0.41, 0.03, 0.02, C['dark'], seg=12)                  # bearing
        glow.box(gx, gy - 0.101, zf + 0.1, 0.03, 0.002, 0.012, lin('#5aff8a'))       # running light
        for k in range(8):                                                           # yellow safety rail
            a0, a1 = k / 8 * math.tau, (k + 1) / 8 * math.tau
            metal.box(gx + math.cos(a0) * 0.15, gy + math.sin(a0) * 0.15, zf, 0.008, 0.008, 0.07, yel)
            segm(metal, (gx + math.cos(a0) * 0.15, gy + math.sin(a0) * 0.15, zf + 0.07), (gx + math.cos(a1) * 0.15, gy + math.sin(a1) * 0.15, zf + 0.07), 0.006, 0.006, yel)
    # control desk by the front window
    plain.box(hx + 0.3, hy - hd / 2 + 0.1, zf, 0.16, 0.05, 0.05, C['dark'])
    glow.box(hx + 0.3, hy - hd / 2 + 0.1, zf + 0.05, 0.13, 0.03, 0.004, C['copL'])
    # water basin on the left with penstocks running into the hall
    wx0, wx1 = lcx - pw / 2 + 0.06, hx - hw / 2 - 0.08
    if wx1 - wx0 > 0.12:
        wx, wd = (wx0 + wx1) / 2, hd
        plain.box(wx, hy, z, wx1 - wx0, wd, 0.05, C['concrete'])
        plain.box(wx, hy, z + 0.05, wx1 - wx0 - 0.04, wd - 0.04, 0.004, C['water'])
        for q in (-1, 0, 1):
            py = hy - 0.04 + q * 0.12
            segm(metal, (wx, py, z + 0.06), (hx - hw / 2 + 0.02, py, z + 0.06), 0.045, 0.045, C['dark'])
            metal.cyl(wx1 - 0.02, py, z + 0.03, 0.03, 0.06, C['dark'], seg=12)
    # transformer yard behind a fence
    tx0, ty0 = lcx - 0.05, p0 + 0.28
    plain.box(tx0, ty0, z, pw * 0.86, 0.34, 0.006, C['gravel'])
    for q in range(3):
        tx = tx0 - 0.3 + q * 0.3
        metal.box(tx, ty0, z, 0.16, 0.12, 0.14, C['dark'])
        for f_ in range(5): metal.box(tx - 0.06 + f_ * 0.03, ty0 - 0.065, z + 0.02, 0.008, 0.012, 0.1, C['silver'])
        for b_ in (-0.05, 0, 0.05): metal.cyl(tx + b_, ty0, z + 0.14, 0.01, 0.08, C['white'], seg=8)
    fence([(lcx - pw / 2 + 0.04, p0 + 0.1), (lcx + pw / 2 - 0.04, p0 + 0.1)], h=0.12)
    # lattice pylon with insulators and cables
    px_, py_, PH = lcx + pw / 2 - 0.16, p0 + 0.55, 1.1
    for a in (-1, 1):
        for b in (-1, 1): segm(metal, (px_ + a * 0.09, py_ + b * 0.09, z), (px_ + a * 0.02, py_ + b * 0.02, z + PH), 0.012, 0.012, C['silver'])
    for q in range(6):
        zz = z + q * PH / 6; r = 0.09 - q * 0.012
        metal.box(px_, py_, zz, 2 * r, 2 * r, 0.008, C['silver'])
    for (ah, aw) in ((0.75, 0.34), (0.95, 0.26)):
        metal.box(px_, py_, z + PH * ah, aw * 2, 0.02, 0.02, C['silver'])
        for e_ in (-aw, aw): metal.cyl(px_ + e_ * 0.9, py_, z + PH * ah - 0.07, 0.012, 0.07, C['white'], seg=8)
    for e_ in (-0.3, 0.3): segm(metal, (px_ + e_, py_, z + PH * 0.75 - 0.07), (hx + e_ * 0.5, hy - hd / 2, z + 0.48), 0.004, 0.004, C['dark'])
    for _ in range(3): person(lcx + rng.uniform(-pw / 3, pw / 3), p0 + 0.45, z)

def spring_works(lcx, p0, p1, pw):
    """alpine spring water works: a rocky hill with a waterfall into a clear pool, a sandstone spring
    house with an arched gate, a grassed-over reservoir dome, blue mains pipes with valve wheels"""
    z = TOP + 0.02; ym = (p0 + p1) / 2
    rock, rock2, foam = lin('#8e8a83'), lin('#6f6b65'), lin('#e9f6ff')
    blue, wat = lin('#2f6fb3'), lin('#4aa3d8')
    # rocky hill at the back left, mossy on top
    hx, hy = lcx - pw / 2 + 0.42, ym + 0.42
    for (dx, dy, r, h) in ((0, 0, 0.34, 0.42), (0.22, 0.06, 0.24, 0.3), (-0.12, -0.14, 0.2, 0.22), (0.1, 0.2, 0.22, 0.36)):
        plain.cyl(hx + dx, hy + dy, z, r, h, jit(rock, .05), seg=7, r2=r * 0.45)
        plain.cyl(hx + dx, hy + dy, z + h, r * 0.45, 0.03, jit(C['grass2'], .08), seg=7, r2=r * 0.3)
    for q in range(4): pine(hx - 0.2 + q * 0.14, hy + 0.3 + (q % 2) * 0.05, z + 0.02, 0.9)
    # waterfall from a cleft in the rock down into the pool
    fx, fy = hx + 0.18, hy - 0.2
    glass.box(fx, fy, z + 0.03, 0.12, 0.03, 0.36, wat)
    for q in range(5): plain.sph(fx - 0.05 + q * 0.025, fy - 0.03, z + 0.035, 0.03, foam, sz=0.5)
    # clear pool with a stone rim
    px_, py_ = fx + 0.05, fy - 0.26
    plain.cyl(px_, py_, z, 0.3, 0.04, C['stone2'], seg=28)
    glass.cyl(px_, py_, z + 0.04, 0.26, 0.004, wat, seg=28)
    # sandstone spring house with an arched gate, a pitched roof and a lantern
    sx, sy = lcx + 0.45, ym + 0.4
    plain.box(sx, sy, z, 0.5, 0.36, 0.3, C['sandst'])
    plain.box(sx, sy - 0.181, z, 0.16, 0.004, 0.2, lin('#2a3442'))                 # gate
    plain.cyl(sx, sy - 0.18, z + 0.2, 0.08, 0.004, lin('#2a3442'), seg=16)
    for k in (-1, 1): plain.box(sx + k * 0.1, sy - 0.184, z, 0.03, 0.01, 0.26, C['stone2'])
    plain.gable(sx, sy, z + 0.3, 0.56, 0.42, 0.16, C['roofR'])
    glow.box(sx, sy - 0.19, z + 0.27, 0.03, 0.01, 0.03, C['lamp'])
    # grassed-over reservoir dome with a small stone vent house on top
    rx, ry = lcx + 0.48, ym - 0.2
    plain.cyl(rx, ry, z, 0.3, 0.06, C['concrete'], seg=28)
    plain.sph(rx, ry, z + 0.06, 0.29, C['grass'], sz=0.45)
    plain.box(rx, ry, z + 0.17, 0.08, 0.08, 0.06, C['sandst'])
    plain.gable(rx, ry, z + 0.23, 0.1, 0.1, 0.04, C['roofR'])
    # blue mains: pool -> spring house -> reservoir -> out to the street, valve wheels on posts
    runs = [[(px_ + 0.26, py_), (rx - 0.29, ry), (rx - 0.29, p0 + 0.2)], [(px_ + 0.2, py_ + 0.16), (sx - 0.26, sy - 0.1)]]
    for pts in runs:
        for a, b in zip(pts, pts[1:]):
            segm(metal, (a[0], a[1], z + 0.05), (b[0], b[1], z + 0.05), 0.045, 0.045, blue)
    for (vx, vy) in ((px_ + 0.26, py_), (rx - 0.29, ry), (sx - 0.26, sy - 0.1)):
        metal.cyl(vx, vy, z + 0.05, 0.03, 0.06, blue, seg=10)
        metal.cyl(vx, vy, z + 0.11, 0.045, 0.01, C['red'], seg=12)
    # gravel path, a bench and visitors
    plain.box(lcx, p0 + 0.3, z, pw - 0.2, 0.16, 0.006, C['path'])
    plain.box(lcx - 0.2, p0 + 0.42, z, 0.16, 0.04, 0.035, C['wood'])
    for _ in range(3): person(lcx + rng.uniform(-pw / 3, pw / 3), p0 + 0.3, z)

def pine(x, y, z, s=1.0):
    aud('tree', plain, x - 0.09 * s, y - 0.09 * s, z + 0.06 * s, x + 0.09 * s, y + 0.09 * s, z + 0.3 * s)
    plain.cyl(x, y, z, 0.015 * s, 0.08 * s, C['bark'], seg=6)
    for q in range(3):
        plain.cyl(x, y, z + (0.06 + q * 0.07) * s, (0.1 - q * 0.025) * s, 0.12 * s, jit(C['leaf'], .1), seg=10, r2=0.005)

def officer(x, y, z=TOP + 0.036, rz=0.0):
    plain.box(x, y, z, 0.018, 0.012, 0.03, C['navy'], rz)
    plain.box(x, y, z + 0.03, 0.022, 0.014, 0.03, C['navy'], rz)
    plain.box(x, y, z + 0.052, 0.024, 0.016, 0.004, C['lamp'], rz)   # reflective band
    plain.sph(x, y, z + 0.07, 0.009, C['skin'])
    plain.cyl(x, y, z + 0.077, 0.011, 0.008, C['navy'], seg=10)
    plain.box(x, y, z + 0.077, 0.014, 0.024, 0.002, C['dark'], rz)

def pcar(x, y, rz, z=TOP + 0.036):
    ca, sa = math.cos(rz), math.sin(rz)
    loc = lambda u, v: (x + ca * u - sa * v, y + sa * u + ca * v)
    for u in (-0.055, 0.055):
        for v in (-0.04, 0.04):
            px, py = loc(u, v); plain.box(px, py, z, 0.028, 0.016, 0.028, C['dark'], rz)
    plain.box(x, y, z + 0.01, 0.18, 0.085, 0.035, C['white'], rz)
    for v in (-0.0435, 0.0435):
        px, py = loc(0, v); plain.box(px, py, z + 0.02, 0.17, 0.003, 0.012, C['cop'], rz)
    px, py = loc(-0.01, 0); glass.box(px, py, z + 0.045, 0.1, 0.078, 0.025, C['glassD'], rz)
    plain.box(px, py, z + 0.07, 0.09, 0.07, 0.004, C['white'], rz)
    for v, c in ((-0.02, C['copL']), (0.02, C['red'])):
        qx, qy = loc(-0.01, v); glow.box(qx, qy, z + 0.074, 0.02, 0.016, 0.01, c, rz)
    for v in (-0.025, 0.025):
        qx, qy = loc(0.09, v); glow.box(qx, qy, z + 0.022, 0.004, 0.014, 0.01, C['lamp'], rz)

def segm(b, p, q, w, h, c):
    seg(b, b.M @ Vector(p), b.M @ Vector(q), w, h, c)

def add_text(txt, x, y, z, size, rz, extrude=0.004):
    """a word as real geometry (kept as its own object, glowing)"""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = txt; cu.size = size; cu.extrude = extrude
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    o = bpy.data.objects.new('bc_text_' + txt, cu); bpy.context.scene.collection.objects.link(o)
    o.matrix_world = FRAME_M[0] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
    EXTRA.append(o)

def fence(pts, h=0.22, gate=None):
    """wire fence along a polyline: posts, mesh wires, barbed coil on top"""
    for a, b in zip(pts, pts[1:]):
        A, Bv = Vector((a[0], a[1], 0)), Vector((b[0], b[1], 0)); L = (Bv - A).length
        n = max(1, int(L / 0.16))
        for q in range(n + 1):
            P = A + (Bv - A) * (q / n)
            if gate and (P - Vector((gate[0], gate[1], 0))).length < gate[2]: continue
            metal.box(P.x, P.y, TOP + 0.036, 0.012, 0.012, h, C['silver'])
            if q < n:
                Q = A + (Bv - A) * ((q + 1) / n)
                if gate and (Q - Vector((gate[0], gate[1], 0))).length < gate[2]: continue
                for k in range(5):
                    segm(metal, (P.x, P.y, TOP + 0.05 + k * h / 5), (Q.x, Q.y, TOP + 0.05 + k * h / 5), 0.003, 0.003, C['silver'])
                for k in range(3):
                    f0, f1 = k / 3, (k + 1) / 3
                    segm(metal, (P.x + (Q.x - P.x) * f0, P.y + (Q.y - P.y) * f0, TOP + 0.04), (P.x + (Q.x - P.x) * f1, P.y + (Q.y - P.y) * f1, TOP + 0.036 + h), 0.002, 0.002, C['silver'])
                # barbed coil: little loops along the top
                m_ = int((Q - P).length / 0.035)
                for r_ in range(m_):
                    t0 = (r_ + 0.5) / m_; c0 = P + (Q - P) * t0
                    for k in range(6):
                        a0, a1 = k / 6 * math.tau, (k + 1) / 6 * math.tau
                        dvec = (Q - P).normalized(); nvec = Vector((-dvec.y, dvec.x, 0))
                        p0 = c0 + nvec * math.cos(a0) * 0.025; p1 = c0 + nvec * math.cos(a1) * 0.025
                        segm(metal, (p0.x, p0.y, TOP + 0.036 + h + 0.03 + math.sin(a0) * 0.025), (p1.x, p1.y, TOP + 0.036 + h + 0.03 + math.sin(a1) * 0.025), 0.003, 0.003, C['silver'])

def corner(s):
    """a corner keeps an L-shaped way clear (the pieces come in on one arm and leave on the other, through the
    middle); what is built stands beside it"""
    frame(Matrix.Rotation(-s * math.pi / 2, 4, 'Z')); FRAME_M[0] = Matrix.Rotation(-s * math.pi / 2, 4, 'Z')
    x0, x1, y0, y1 = IN, HALF, -HALF, -IN
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    field(cx, cy, CORNER, CORNER, s * 10)
    # the preview's field slab ends at TOP + 0.036; the game prints the spaces itself (no slab), so there the
    # corner stands just above the print instead of floating over it
    z = TOP + 0.008 if EXPORT else TOP + 0.036
    B2 = 0.43                      # half width of the way
    E = CORNER / 2 - 0.06           # half size of the usable square
    QI = (cx - (B2 + E) / 2, cy + (B2 + E) / 2)   # the quarter between the two arms (city side)
    def path_L(c, zz=0.004):
        plain.box((IN + cx + B2) / 2, cy, z, cx + B2 - IN, 2 * B2, zz, c)          # west arm + middle
        plain.box(cx, (cy - IN) / 2, z + 0.0005, 2 * B2, -IN - cy, zz, c)   # north arm
    def tri_m(b, pts, c):
        vs = [b.bm.verts.new(b.M @ Vector(p)) for p in pts]; f = b.bm.faces.new(vs)
        for l in f.loops: l[b.col] = c
    if s == 0:   # Start: gardens round a gold-edged way, start arch, the bank, coin fountain, tulip beds and flags
        plain.box(cx, cy, z, 2 * E, 2 * E, 0.004, jit(C['grass'], .05))
        path_L(C['stone2'], 0.006)
        for q in range(int((cx - IN) / 0.12)):   # paving joints on the way
            plain.box(IN + 0.06 + q * 0.12, cy, z + 0.0105, 0.006, 2 * B2 - 0.04, 0.001, C['stone'])
        for q in range(int((-IN - cy - B2) / 0.12)):
            plain.box(cx, cy + 0.06 + q * 0.12 + B2, z + 0.0105, 2 * B2 - 0.04, 0.006, 0.001, C['stone'])
        for (ax, ay, w_, d_) in (((IN + cx - B2) / 2, cy + B2, cx - B2 - IN, 0.02), ((IN + cx + B2) / 2, cy - B2, cx + B2 - IN, 0.02),
                                 (cx - B2, (cy + B2 - IN) / 2, 0.02, -IN - cy - B2), (cx + B2, (cy - B2 - IN) / 2, 0.02, -IN - cy + B2)):
            metal.box(ax, ay, z, w_, d_, 0.016, C['gold'])   # gold kerbs along both sides of the way
        for q in range(9):
            for r_ in range(2):
                plain.box(IN + 0.3 + r_ * 0.06, cy - 0.42 + q * 0.105, z + 0.011, 0.06, 0.105, 0.002, C['white'] if (q + r_) % 2 else C['dark'])
        glow.box(cx - 0.25, cy, z + 0.011, 0.6, 0.12, 0.003, C['gold'])
        tri_m(glow, [(cx - 0.55, cy - 0.17, z + 0.014), (cx - 0.55, cy + 0.17, z + 0.014), (cx - 0.85, cy, z + 0.014)], C['gold'])
        # the start arch: striped pillars, a truss with a chequered banner and a row of bulbs
        gx = IN + 0.33
        for py_ in (cy - 0.52, cy + 0.52):
            plain.box(gx, py_, z, 0.14, 0.14, 0.06, C['stone2'])
            for q in range(8): plain.box(gx, py_, z + 0.06 + q * 0.13, 0.1, 0.1, 0.13, C['red'] if q % 2 == 0 else C['white'])
            metal.sph(gx, py_, z + 1.13, 0.07, C['gold'])
        for zz in (z + 0.94, z + 1.1):
            metal.box(gx, cy, zz, 0.04, 1.14, 0.03, C['silver'])
        for q in range(12):
            segm(metal, (gx, cy - 0.55 + q * 0.1, z + 0.94), (gx, cy - 0.5 + q * 0.1, z + 1.1), 0.01, 0.01, C['silver'])
        for q in range(14):
            for r_ in range(2):
                plain.box(gx, cy - 0.455 + q * 0.07, z + 0.82 + r_ * 0.06, 0.012, 0.07, 0.06, C['white'] if (q + r_) % 2 else C['dark'])
        plain.box(gx, cy, z + 0.955, 0.016, 0.62, 0.13, C['red'])   # sign board between the two faces
        add_text('START', gx - 0.02, cy, z + 1.02, 0.1, -math.pi / 2); add_text('START', gx + 0.02, cy, z + 1.02, 0.1, math.pi / 2)
        for q in range(10): glow.sph(gx, cy - 0.45 + q * 0.1, z + 0.8, 0.014, C['lamp'])
        # the bank in the city-side quarter: plinth, steps, portico with pediment, dome. At 80 % and moved to the
        # back of its quarter, so the arch's pillar stands clear of the portico
        fm = FRAME_M[0]; FRAME_M[0] = fm @ Matrix.Translation((QI[0], cy + 0.95, z)) @ Matrix.Diagonal((0.8, 0.8, 0.8, 1)) @ Matrix.Translation((0, 0, -z))
        frame(FRAME_M[0]); bx_, by_ = 0.0, 0.0
        plain.box(bx_, by_, z, 0.82, 0.82, 0.05, C['stone2'])
        for q in range(3): plain.box(bx_, by_ - 0.36 - q * 0.025, z, 0.5, 0.05, 0.05 - q * 0.016, C['stone'])
        bld.box(bx_, by_ + 0.07, z + 0.05, 0.66, 0.5, 0.46, C['sandst'])
        plain.box(bx_, by_ + 0.07, z + 0.51, 0.7, 0.54, 0.04, C['stone'])
        plain.box(bx_, by_ - 0.26, z + 0.05, 0.56, 0.16, 0.02, C['stone'])
        for q in range(6):
            px_ = bx_ - 0.25 + q * 0.1
            plain.box(px_, by_ - 0.3, z + 0.07, 0.05, 0.05, 0.015, C['stone'])
            plain.cyl(px_, by_ - 0.3, z + 0.085, 0.02, 0.37, C['white'], seg=12)
            plain.box(px_, by_ - 0.3, z + 0.455, 0.05, 0.05, 0.015, C['stone'])
        plain.box(bx_, by_ - 0.25, z + 0.47, 0.6, 0.18, 0.05, C['white'])
        plain.gable(bx_, by_ - 0.25, z + 0.52, 0.18, 0.62, 0.13, C['stone'], math.pi / 2)
        add_text('BANK', bx_, by_ - 0.342, z + 0.495, 0.045, 0.0)
        plain.cyl(bx_, by_ + 0.1, z + 0.55, 0.2, 0.08, C['white'], seg=24)
        metal.sph(bx_, by_ + 0.1, z + 0.63, 0.2, C['gold'], sz=0.8)
        metal.cyl(bx_, by_ + 0.1, z + 0.78, 0.03, 0.08, C['white'], seg=10); metal.sph(bx_, by_ + 0.1, z + 0.87, 0.025, C['gold'])
        for (lx, ly) in ((bx_ - 0.36, by_ - 0.36), (bx_ + 0.36, by_ - 0.36)):
            metal.box(lx, ly, z, 0.012, 0.012, 0.3, C['dark']); glow.sph(lx, ly, z + 0.31, 0.022, C['lamp'])
        for q in range(7):   # a little pile of gold coins by the door
            metal.cyl(bx_ + 0.3 + rng.uniform(-.03, .03), by_ - 0.2 + rng.uniform(-.03, .03), z + 0.05 + q * 0.012, 0.03, 0.011, C['gold'], seg=14)
        FRAME_M[0] = fm; frame(fm)
        # coin fountain on a round plaza in the outer quarter
        fx, fy = cx + (B2 + E) / 2, cy - (B2 + E) / 2
        plain.cyl(fx, fy, z, 0.42, 0.012, C['stone'], seg=36)
        for k in range(24):
            a = k / 24 * math.tau; plain.box(fx + math.cos(a) * 0.3, fy + math.sin(a) * 0.3, z + 0.012, 0.004, 0.22, 0.001, C['stone2'], a + math.pi / 2)
        plain.cyl(fx, fy, z + 0.012, 0.3, 0.07, C['stone2'], seg=32); glass.cyl(fx, fy, z + 0.014, 0.27, 0.07, C['water'], seg=32)
        for q in range(4): metal.cyl(fx, fy, z + 0.08 + q * 0.05, 0.13 - q * 0.025, 0.045, C['gold'] if q % 2 == 0 else C['white'], seg=20)
        metal.cyl(fx, fy, z + 0.28, 0.07, 0.015, C['gold'], seg=20); metal.cyl(fx, fy, z + 0.295, 0.05, 0.012, C['gold'], seg=20)
        for k in range(10):
            a = k / 10 * math.tau; glass.cyl(fx + math.cos(a) * 0.2, fy + math.sin(a) * 0.2, z + 0.08, 0.01, 0.14, C['white'], seg=6, r2=0.003)
        for k in range(4):
            a = k / 4 * math.tau + 0.785
            plain.box(fx + math.cos(a) * 0.38, fy + math.sin(a) * 0.38, z + 0.012, 0.12, 0.035, 0.03, C['wood'], a + math.pi / 2)
        for (tx, ty) in ((fx + 0.36, fy + 0.36), (fx - 0.36, fy - 0.36)): tree(plain, tx, ty, z, 1.2)
        # tulip beds in the two side quarters, with flags along the way
        for (qx, qy) in ((cx - (B2 + E) / 2, cy - (B2 + E) / 2), (cx + (B2 + E) / 2, cy + (B2 + E) / 2)):
            plain.box(qx, qy, z, 0.72, 0.72, 0.04, C['stone2']); plain.box(qx, qy, z + 0.04, 0.66, 0.66, 0.01, C['dirt'])
            for r_, c in enumerate((C['red'], C['gold'], C['rose'], C['white'], C['fenceO'], C['red'])):
                for q in range(11):
                    tx, ty = qx - 0.28 + q * 0.056, qy - 0.27 + r_ * 0.108
                    plain.cyl(tx, ty, z + 0.05, 0.003, 0.035, C['leaf'], seg=4); plain.sph(tx, ty, z + 0.09, 0.016, jit(c, .08), sz=1.3)
            tree(plain, qx + 0.3, qy + 0.3, z + 0.05, 0.9)
        for q in range(5):
            for (fxx, fyy) in ((IN + 0.55 + q * 0.3, cy + B2 + 0.06), (cx - B2 - 0.06, cy + B2 + 0.2 + q * 0.17)):
                if fxx < cx - B2 - 0.05 or fyy > cy + B2 + 0.1:
                    metal.cyl(fxx, fyy, z, 0.006, 0.42, C['silver'], seg=6)
                    plain.box(fxx + 0.04, fyy, z + 0.35, 0.08, 0.003, 0.06, (C['red'], C['gold'], C['cop'], C['green'], C['white'])[q])
    elif s == 1:  # prison: fenced yard (the cell, where jailed pieces wait) with the tower; visitors walk the outer L
        V = VISIT
        plain.box(cx, cy, z, 2 * E, 2 * E, 0.004, jit(C['asphalt'], .04))   # dark prison ground; the grey way stands out on it
        # basketball court along the outer edge, from the eating area to the corner
        yx0, yx1, yy0, yy1 = cx - B2 - 0.02, HALF - 0.1, -HALF + 0.1, cy - B2 - 0.08
        ycx, ycy = (yx0 + yx1) / 2, (yy0 + yy1) / 2
        plain.box(ycx, ycy, z + 0.003, yx1 - yx0, yy1 - yy0, 0.004, C['concrete2'])
        for (lx, ly, lw, ld) in ((ycx, yy0 + 0.04, yx1 - yx0 - 0.08, 0.008), (ycx, yy1 - 0.04, yx1 - yx0 - 0.08, 0.008),
                                 (yx0 + 0.04, ycy, 0.008, yy1 - yy0 - 0.08), (yx1 - 0.04, ycy, 0.008, yy1 - yy0 - 0.08), (ycx, ycy, 0.008, yy1 - yy0 - 0.08)):
            plain.box(lx, ly, z + 0.007, lw, ld, 0.001, C['white'])
        for k in range(16):   # centre circle
            a = k / 16 * math.tau; plain.box(ycx + math.cos(a) * 0.1, ycy + math.sin(a) * 0.1, z + 0.007, 0.008, 0.04, 0.001, C['white'], a)
        for sx in (-1, 1):    # hoops at both ends, boards facing in
            hx = ycx + sx * ((yx1 - yx0) / 2 - 0.03)
            metal.box(hx, ycy, z, 0.018, 0.018, 0.3, C['dark']); plain.box(hx - sx * 0.02, ycy, z + 0.26, 0.008, 0.12, 0.08, C['white'])
            metal.cyl(hx - sx * 0.05, ycy, z + 0.27, 0.028, 0.004, C['fire'], seg=12)
        # stone quarry in the other arm: rock face, prisoners with picks, piles of broken stone, barrow, crates
        mx0, mx1, my0, my1 = cx + B2 + 0.08, HALF - 0.1, cy - B2 + 0.02, -IN - 0.1
        plain.box((mx0 + mx1) / 2, (my0 + my1) / 2, z + 0.003, mx1 - mx0, my1 - my0, 0.005, jit(C['dirt'], .08))
        for k in range(14):   # the rock face along the board edge
            ry = my0 + 0.08 + k * (my1 - my0 - 0.16) / 13
            for l in range(2):
                plain.sph(mx1 - 0.1 - l * 0.08 + rng.uniform(-.02, .02), ry + rng.uniform(-.03, .03), z + 0.05 + l * 0.02, rng.uniform(0.07, 0.11) - l * 0.025, jit(C['stoneT'], .12), sz=rng.uniform(0.7, 1.1))
        for _ in range(9):    # loose blocks
            plain.sph(rng.uniform(mx0 + 0.25, mx1 - 0.25), rng.uniform(my0 + 0.1, my1 - 0.1), z + 0.02, rng.uniform(0.025, 0.045), jit(C['stone2'], .12), sz=0.8)
        for (hx, hy) in ((mx0 + 0.14, my0 + 0.25), (mx0 + 0.14, my1 - 0.3)):   # piles of small stones
            for q in range(40):
                a = rng.uniform(0, math.tau); r = rng.uniform(0, 0.09); hgt = (0.09 - r) * 0.6
                plain.sph(hx + math.cos(a) * r, hy + math.sin(a) * r, z + 0.008 + rng.uniform(0, hgt), rng.uniform(0.009, 0.016), jit(C['stone2'], .15))
        bx_, by_ = mx0 + 0.16, (my0 + my1) / 2   # wheelbarrow full of stones
        plain.box(bx_, by_, z + 0.04, 0.12, 0.08, 0.04, C['fenceO']); plain.sph(bx_ + 0.07, by_, z + 0.025, 0.022, C['dark'])
        for lx in (-0.04, 0.04): metal.box(bx_ - 0.09, by_ + lx, z + 0.045, 0.08, 0.008, 0.008, C['dark'])
        for q in range(8): plain.sph(bx_ + rng.uniform(-.04, .04), by_ + rng.uniform(-.025, .025), z + 0.085, 0.012, jit(C['stone2'], .15))
        for (kx, ky) in ((mx0 + 0.36, my1 - 0.1), (mx0 + 0.5, my1 - 0.1)):   # crates of sorted stone
            plain.box(kx, ky, z, 0.11, 0.09, 0.06, C['wood'])
            for q in range(6): plain.sph(kx + rng.uniform(-.035, .035), ky + rng.uniform(-.025, .025), z + 0.062, 0.01, jit(C['stone2'], .15))
        for q in range(3):    # prisoners in orange with picks, facing the rock
            px_, py_ = mx1 - 0.32, my0 + 0.3 + q * (my1 - my0 - 0.6) / 2
            for lx in (-0.009, 0.009): plain.box(px_, py_ + lx, z, 0.016, 0.014, 0.06, C['fenceO'])
            plain.box(px_, py_, z + 0.06, 0.03, 0.045, 0.06, C['fenceO']); plain.sph(px_, py_, z + 0.135, 0.016, C['skin'])
            segm(metal, (px_ + 0.01, py_ + 0.025, z + 0.08), (px_ + 0.07, py_ + 0.025, z + 0.15), 0.004, 0.004, C['wood'])
            plain.box(px_ + 0.07, py_ + 0.025, z + 0.15, 0.012, 0.012, 0.06, C['silver'], 0.0)
        # eating area in the quarter beside it: pad, roof on posts, two tables with benches
        ax0, ax1, ay0, ay1 = IN + 0.1, cx - B2 - 0.08, -HALF + 0.1, cy - B2 - 0.08
        acx, acy = (ax0 + ax1) / 2, (ay0 + ay1) / 2
        plain.box(acx, acy, z + 0.003, ax1 - ax0, ay1 - ay0, 0.004, C['stone2'])
        for (px_, py_) in ((ax0 + 0.05, ay0 + 0.05), (ax1 - 0.05, ay0 + 0.05), (ax0 + 0.05, ay1 - 0.05), (ax1 - 0.05, ay1 - 0.05)):
            metal.box(px_, py_, z, 0.02, 0.02, 0.36, C['dark'])
        plain.box(acx, acy, z + 0.36, ax1 - ax0 + 0.04, ay1 - ay0 + 0.04, 0.025, C['roofG'])
        for ty_ in (acy - 0.18, acy + 0.18):
            plain.box(acx, ty_, z + 0.1, 0.42, 0.13, 0.015, C['wood'])
            for lx in (-0.17, 0.17): metal.box(acx + lx, ty_, z, 0.015, 0.015, 0.1, C['dark'])
            for by_ in (-0.11, 0.11):
                plain.box(acx, ty_ + by_, z + 0.055, 0.42, 0.05, 0.012, C['wood'])
                for lx in (-0.17, 0.17): metal.box(acx + lx, ty_ + by_, z, 0.012, 0.012, 0.055, C['dark'])
            for lx in (-0.12, 0.0, 0.12):   # trays
                plain.box(acx + lx, ty_ + 0.03, z + 0.115, 0.07, 0.05, 0.006, C['white'])
        # the tower in the yard's city corner
        (tx, ty), TR = QI, 0.3   # tower in the city-side quarter
        plain.cyl(tx, ty, z, TR + 0.04, 0.12, C['stone2'], seg=28)            # plinth
        plain.cyl(tx, ty, z + 0.12, TR, 1.4, C['stoneT'], seg=28)
        for k in range(16):                                                  # stone courses
            metal.cyl(tx, ty, z + 0.2 + k * 0.085, TR + 0.004, 0.006, C['stone2'], seg=28)
        plain.cyl(tx, ty, z + 1.52, TR + 0.08, 0.06, C['stone2'], seg=28)     # corbel ring
        for k in range(16):                                                  # battlements
            a = k / 16 * math.tau
            if k % 2 == 0: plain.box(tx + math.cos(a) * (TR + 0.05), ty + math.sin(a) * (TR + 0.05), z + 1.58, 0.07, 0.07, 0.1, C['stoneT'], a)
        plain.cyl(tx, ty, z + 1.58, TR - 0.02, 0.42, C['roofR'], seg=28, r2=0.01)
        metal.cyl(tx, ty, z + 2.0, 0.006, 0.18, C['dark'], seg=6); plain.box(tx + 0.045, ty, z + 2.12, 0.08, 0.003, 0.05, C['red'])
        for k in range(6):                                                   # barred windows
            a = k / 6 * math.tau + 0.3; hz = z + 0.45 + (k % 3) * 0.32
            wx, wy = tx + math.cos(a) * (TR + 0.003), ty + math.sin(a) * (TR + 0.003)
            plain.box(wx, wy, hz, 0.012, 0.07, 0.1, C['dark'], a)
            for b_ in (-0.02, 0.0, 0.02):
                metal.box(wx + math.cos(a) * 0.008 - math.sin(a) * b_, wy + math.sin(a) * 0.008 + math.cos(a) * b_, hz, 0.006, 0.006, 0.1, C['silver'])
        da = math.atan2(-1, 1)   # door facing the yard
        plain.box(tx + math.cos(da) * TR, ty + math.sin(da) * TR, z + 0.12, 0.03, 0.14, 0.22, C['wood'], da)
        for b_ in (-0.05, 0.0, 0.05): metal.box(tx + math.cos(da) * (TR + 0.02) - math.sin(da) * b_, ty + math.sin(da) * (TR + 0.02) + math.cos(da) * b_, z + 0.12, 0.008, 0.008, 0.22, C['dark'])
        glow.cyl(tx, ty, z + 1.52, TR + 0.085, 0.01, C['lamp'], seg=28)
        path_L(C['gravel'], 0.006)   # the same way through the middle as the campsite
        fence([(IN + 0.06, cy + B2 + 0.03), (cx - B2 - 0.03, cy + B2 + 0.03), (cx - B2 - 0.03, -IN - 0.06)], h=0.22)   # wire along the way, tower side
        fence([(IN + 0.06, cy - B2 - 0.03), (cx + B2 + 0.03, cy - B2 - 0.03), (cx + B2 + 0.03, -IN - 0.06)], h=0.22)   # and the other side
        # wire all round the prison: the outer board edges; the yard fence closes the inside; open where the walk comes in and goes out
        fence([(IN + 0.04, -IN - 0.04), (IN + 0.04, -HALF + 0.05), (HALF - 0.05, -HALF + 0.05), (HALF - 0.05, -IN - 0.04)], h=0.26, gate=(IN + 0.04, cy, 0.48))
        fence([(HALF - 0.05, -IN - 0.04), (IN + 0.04, -IN - 0.04)], h=0.26, gate=(cx, -IN - 0.04, 0.48))
        for (lx, ly) in ((HALF - 0.05, -HALF + 0.05), (IN + 0.04, -HALF + 0.05), (HALF - 0.05, -IN - 0.04), (IN + 0.04, -IN - 0.04)):
            metal.box(lx, ly, z, 0.025, 0.025, 0.5, C['dark']); glow.box(lx, ly, z + 0.5, 0.06, 0.06, 0.02, C['lamp'])
    elif s == 2:  # rest stop: campsite all round, the way in an L of gravel
        plain.box(cx, cy, z, 2 * E, 2 * E, 0.004, jit(C['grass'], .05))
        path_L(C['gravel'], 0.006)
        # campfire with people in the quarter between the arms
        fx, fy = QI
        for k in range(10):
            a = k / 10 * math.tau; plain.sph(fx + math.cos(a) * 0.09, fy + math.sin(a) * 0.09, z + 0.012, 0.022, C['concrete2'], sz=0.7)
        plain.box(fx, fy, z + 0.012, 0.13, 0.025, 0.025, C['bark'], 0.6); plain.box(fx, fy, z + 0.02, 0.13, 0.025, 0.025, C['bark'], -0.6)
        glow.cyl(fx, fy, z + 0.03, 0.045, 0.1, C['fire'], seg=8, r2=0.004)
        glow.cyl(fx + 0.02, fy - 0.01, z + 0.03, 0.03, 0.07, C['lamp'], seg=8, r2=0.003)
        for k in range(4):
            a = k / 4 * math.tau + 0.4
            lx, ly = fx + math.cos(a) * 0.25, fy + math.sin(a) * 0.25
            plain.box(lx, ly, z + 0.006, 0.12, 0.04, 0.035, C['bark'], a + 1.57)
            if k < 3: person(lx, ly, z + 0.02)
        # the outer L (south and east edges): van, tents, pond, table, hammock, canoe
        def tent_d(tx, ty, c, r):
            plain.sph(tx, ty, z + 0.006, 0.16, c, sz=0.6)
            plain.box(tx + 0.12 * math.cos(r), ty + 0.12 * math.sin(r), z + 0.006, 0.07, 0.07, 0.07, C['dark'], r)
        vx, vy = cx + 0.85, cy - 0.85
        for u in (-0.15, 0.15):
            for v in (-0.09, 0.09): plain.box(vx + u, vy + v, z + 0.006, 0.05, 0.03, 0.05, C['dark'])
        plain.box(vx, vy, z + 0.03, 0.46, 0.2, 0.2, C['white']); plain.box(vx, vy, z + 0.09, 0.465, 0.205, 0.03, C['adB'])
        glass.box(vx + 0.2, vy, z + 0.14, 0.07, 0.205, 0.06, C['glassD']); glass.box(vx - 0.05, vy + 0.101, z + 0.14, 0.12, 0.004, 0.05, C['glassD'])
        plain.box(vx, vy + 0.2, z + 0.21, 0.36, 0.2, 0.008, C['fenceO'])
        for u in (-0.15, 0.15): metal.box(vx + u, vy + 0.29, z + 0.006, 0.006, 0.006, 0.2, C['silver'])
        for u in (-0.08, 0.06): plain.box(vx + u, vy + 0.24, z + 0.006, 0.05, 0.05, 0.04, C['cop'])
        tent_d(cx - 0.95, cy - 0.85, C['fenceO'], 1.4); tent_d(cx - 0.45, cy - 0.95, C['green'], 1.7); tent_d(cx + 0.05, cy - 0.85, C['gold'], 1.5)
        tent_d(cx + 0.9, cy + 0.05, C['cop'], 3.0); tent_d(cx + 0.95, cy + 0.55, C['rose'], 3.3)
        plain.cyl(cx + 0.85, cy + 1.0, z + 0.004, 0.22, 0.006, C['stone2'], seg=24); glass.cyl(cx + 0.85, cy + 1.0, z + 0.006, 0.19, 0.006, C['water'], seg=24)
        plain.box(cx + 0.85, cy + 1.0, z + 0.012, 0.18, 0.05, 0.02, C['red'], 0.5)   # canoe
        tx_, ty_ = cx + 0.45, cy + 0.6
        plain.box(tx_, ty_, z + 0.05, 0.28, 0.13, 0.012, C['wood'])
        for v in (-0.1, 0.1): plain.box(tx_, ty_ + v, z + 0.025, 0.28, 0.04, 0.01, C['wood'])
        for u in (-0.11, 0.11): plain.box(tx_ + u, ty_, z + 0.006, 0.02, 0.12, 0.045, C['wood'])
        pine(cx - 1.2, cy - 1.2, z, 1.4); pine(cx + 0.5, cy - 1.22, z, 1.5)   # hammock between two pines
        segm(plain, (cx - 1.15, cy - 1.18, z + 0.1), (cx - 0.5, cy - 1.2, z + 0.08), 0.05, 0.01, C['fenceO'])
        pine(cx + 1.22, cy - 0.35, z, 1.3); pine(cx + 1.2, cy + 1.22, z, 1.6); pine(cx - 0.25, cy - 1.22, z, 1.2)
        posts = [(cx - 1.28, cy - 1.28), (cx + 1.28, cy - 1.28), (cx + 1.28, cy + 1.28)]
        for (px_, py_) in posts: metal.box(px_, py_, z, 0.012, 0.012, 0.32, C['wood'])
        for (ax_, ay_), (bx2, by2) in zip(posts, posts[1:]):
            for t in range(1, 24):
                f = t / 24; sag = 0.05 * math.sin(f * math.pi)
                glow.sph(ax_ + (bx2 - ax_) * f, ay_ + (by2 - ay_) * f, z + 0.32 - sag, 0.011, rng.choice([C['lamp'], C['adY'], C['fire']]))
    else:         # off to the tower: a real police station along the outer edges, patrol cars between the arms
        plain.box(cx, cy, z, 2 * E, 2 * E, 0.003, C['concrete'])
        path_L(C['asph2'])
        for o in (-B2, B2):
            plain.box((IN + cx + B2) / 2, cy + o, z + 0.006, cx + B2 - IN, 0.012, 0.001, C['white'])
            plain.box(cx + o, (cy + B2 - IN) / 2, z + 0.006, 0.012, -IN - cy - B2, 0.001, C['white'])
        # station: an L along the outer edges, entrance facing the middle of the way
        ax0, ax1 = cx + B2 + 0.06, HALF - 0.08          # east wing (along the board edge)
        ay0, ay1 = -HALF + 0.08, cy - B2 - 0.06          # south wing
        bld.box((ax0 + ax1) / 2, (ay0 - IN) / 2 + 0.0, z, ax1 - ax0, -IN - ay0 - 0.06, 0.62, C['white'])
        bld.box((IN + 0.06 + ax0) / 2, (ay0 + ay1) / 2, z, ax0 - IN - 0.06, ay1 - ay0, 0.42, C['white'])
        for (bx_, by_, bw, bd, bh) in (((ax0 + ax1) / 2, (ay0 - IN) / 2, ax1 - ax0, -IN - ay0 - 0.06, 0.62), ((IN + 0.06 + ax0) / 2, (ay0 + ay1) / 2, ax0 - IN - 0.06, ay1 - ay0, 0.42)):
            plain.box(bx_, by_, z + 0.2, bw + 0.012, bd + 0.012, 0.045, C['cop'])        # blue band
            plain.box(bx_, by_, z + 0.245, bw + 0.012, bd + 0.012, 0.012, C['white'])
            metal.box(bx_, by_, z + bh, bw + 0.03, bd + 0.03, 0.03, C['concrete2'])
            roof(bx_, by_, bw, bd, z + bh + 0.03)
        # garage doors on the south wing facing the west arm
        for q in range(3):
            plain.box(IN + 0.25 + q * 0.3, ay1 + 0.004, z, 0.24, 0.01, 0.17, C['frameM'])
            for k in range(5): metal.box(IN + 0.25 + q * 0.3, ay1 + 0.01, z + 0.02 + k * 0.032, 0.24, 0.004, 0.004, C['concrete2'])
        # entrance: steps, glass doors, canopy, blue lamps, the sign
        ex_, ey_ = ax0, cy
        for k in range(3): plain.box(ex_ - 0.03 - k * 0.025, ey_, z, 0.03, 0.34 - k * 0.04, 0.015 * (3 - k), C['stone'])
        glass.box(ex_ - 0.003, ey_, z + 0.045, 0.006, 0.2, 0.15, C['glassD'])
        metal.box(ex_ - 0.07, ey_, z + 0.22, 0.14, 0.36, 0.015, C['frameM'])
        for v in (-0.2, 0.2):
            metal.box(ex_ - 0.01, ey_ + v, z + 0.12, 0.02, 0.02, 0.06, C['dark']); glow.sph(ex_ - 0.02, ey_ + v, z + 0.16, 0.022, C['copL'])
        glow.box(ex_ - 0.008, ey_, z + 0.38, 0.006, 0.6, 0.1, C['cop'])
        add_text('POLIZEI', ex_ - 0.014, ey_, z + 0.38, 0.075, -math.pi / 2)
        metal.cyl((ax0 + ax1) / 2, cy + 0.6, z + 0.65, 0.012, 0.6, C['silver'], seg=6)   # radio mast
        for k in range(3): metal.box((ax0 + ax1) / 2, cy + 0.6, z + 0.8 + k * 0.15, 0.12 - k * 0.03, 0.01, 0.01, C['silver'])
        glow.sph((ax0 + ax1) / 2, cy + 0.6, z + 1.26, 0.02, C['red'])
        # flag by the entrance (its pole stood inside the south wing, the flag seemed to float over the roof)
        metal.cyl(ax0 - 0.03, cy - 0.36, z, 0.007, 0.7, C['silver'], seg=6); plain.box(ax0 - 0.03 - 0.07, cy - 0.36, z + 0.6, 0.13, 0.004, 0.08, C['cop'])
        # car park between the arms
        qx, qy = QI
        for q in range(4): plain.box(qx - 0.33 + q * 0.22, qy, z + 0.004, 0.008, 0.6, 0.001, C['white'])
        for q in range(3): pcar(qx - 0.22 + q * 0.22, qy + rng.uniform(-0.05, 0.05), 1.57)
        for t in (-0.75, -0.45):
            officer(cx + t, cy - B2 - 0.06); officer(cx + B2 + 0.06, cy - t)
        for t in (0.75,):
            officer(cx - B2 - 0.06, cy + t)

# ------------------------------------------------------------------ amusement park (left, behind the plaza: 3x2 blocks)
frame(Matrix.Identity(4))
PX0, PX1, PY0, PY1 = edges[1] + ST, edges[4] - ST, edges[6] + ST, edges[8] - ST
pcx, pcy = (PX0 + PX1) / 2, (PY0 + PY1) / 2
plain.box(pcx, pcy, TOP, PX1 - PX0, PY1 - PY0, 0.018, C['parkP'])
GARDENS = ((PX0 + 0.35, PY1 - 0.33, 0.5, 0.45), (PX1 - 0.4, pcy - 0.1, 0.5, 0.9), (PX0 + 0.4, pcy - 0.2, 0.55, 0.7))
for gx, gy, gw, gd in GARDENS:
    plain.box(gx, gy, TOP + 0.018, gw, gd, 0.008, jit(C['grass'], .1))
    for _ in range(3): tree(plain, gx + rng.uniform(-gw / 3, gw / 3), gy + rng.uniform(-gd / 3, gd / 3), TOP + 0.026, 1.1)

def seg(b, p, q, w, h, c):
    p, q = Vector(p), Vector(q); v = q - p
    m = Matrix.Translation((p + q) / 2) @ v.to_track_quat('X', 'Z').to_matrix().to_4x4() @ Matrix.Diagonal((v.length + 0.004, w, h, 1))
    old = b.M; b.M = Matrix.Identity(4)
    b.add(tpl('cube', lambda t: bmesh.ops.create_cube(t, size=1)), m, c); b.M = old

def tri(b, pts, c):
    vs = [b.bm.verts.new(p) for p in pts]; f = b.bm.faces.new(vs)
    for l in f.loops: l[b.col] = c

def tent(x, y, z, r, wall, n=32, c1=None, c2=None):
    """big top: straight wall, a shallow lower roof, a steep upper roof, scalloped valance, flags"""
    c1, c2 = c1 or C['red'], c2 or C['white']
    rm, hm, ht = r * 0.42, wall + r * 0.32, wall + r * 1.05
    aud('tent', plain, x - r * 0.85, y - r * 0.85, z, x + r * 0.85, y + r * 0.85, z + wall + r * 0.5)
    P = lambda rr, a, zz: (x + rr * math.cos(a), y + rr * math.sin(a), z + zz)
    for k in range(n):
        a0, a1, am = k / n * math.tau, (k + 1) / n * math.tau, (k + 0.5) / n * math.tau
        c = c1 if k % 2 else c2
        tri(plain, [P(r, a0, 0), P(r, a1, 0), P(r, a1, wall), P(r, a0, wall)], c)                 # wall
        tri(plain, [P(r * 1.04, a0, wall), P(r * 1.04, a1, wall), P(rm, a1, hm), P(rm, a0, hm)], c)   # lower roof
        tri(plain, [P(rm, a0, hm), P(rm, a1, hm), P(0, 0, ht)], c)                                   # upper roof
        tri(plain, [P(r * 1.045, a0, wall), P(r * 1.045, a1, wall), P(r * 1.045, am, wall - r * 0.07)], c2 if k % 2 else c1)   # valance
        tri(plain, [P(r * 1.045, a1, wall), P(r * 1.045, a0, wall), P(r * 1.045, am, wall - r * 0.07)], c2 if k % 2 else c1)
    metal.cyl(x, y, z + ht - 0.02, 0.012, 0.3, C['gold'], seg=8)
    plain.box(x + 0.05, y, z + ht + 0.2, 0.1, 0.004, 0.06, C['red'])
    for k in range(6):   # little flags on the eave
        a = k / 6 * math.tau
        metal.box(x + rm * math.cos(a), y + rm * math.sin(a), z + hm - 0.01, 0.006, 0.006, 0.15, C['gold'])
        plain.box(x + rm * math.cos(a) + 0.03, y + rm * math.sin(a), z + hm + 0.1, 0.06, 0.003, 0.04, rng.choice([C['gold'], C['cop'], C['red']]))
    plain.box(x, y - r + 0.02, z, r * 0.4, 0.08, wall * 0.8, C['dark'])   # entrance

# giant Ferris wheel
WX, WY, WR, WH = pcx - 0.75, PY1 - 0.5, 1.6, TOP + 1.85
for side_y in (-0.14, 0.14):
    for k in range(48):
        a0, a1 = k / 48 * math.tau, (k + 1) / 48 * math.tau
        seg(metal, (WX + WR * math.cos(a0), WY + side_y, WH + WR * math.sin(a0)), (WX + WR * math.cos(a1), WY + side_y, WH + WR * math.sin(a1)), 0.035, 0.05, C['white'])
        seg(metal, (WX + WR * .92 * math.cos(a0), WY + side_y, WH + WR * .92 * math.sin(a0)), (WX + WR * .92 * math.cos(a1), WY + side_y, WH + WR * .92 * math.sin(a1)), 0.02, 0.025, C['white'])
    for k in range(18):
        a = k / 18 * math.tau
        seg(metal, (WX, WY + side_y, WH), (WX + WR * math.cos(a), WY + side_y, WH + WR * math.sin(a)), 0.014, 0.014, C['white'])
    for lx in (-0.95, 0.95):
        seg(metal, (WX + lx, WY + side_y * 3.5, TOP + 0.02), (WX, WY + side_y, WH), 0.08, 0.08, C['concrete2'])
seg(metal, (WX, WY - 0.25, WH), (WX, WY + 0.25, WH), 0.16, 0.16, C['concrete2'])
GC = ['red', 'cop', 'gold', 'green', 'fenceO', 'copL']
for k in range(18):
    a = (k + 0.5) / 18 * math.tau
    gx, gz = WX + WR * math.cos(a), WH + WR * math.sin(a)
    seg(metal, (gx, WY, gz), (gx, WY, gz - 0.13), 0.012, 0.012, C['dark'])
    bld.box(gx, WY, gz - 0.32, 0.19, 0.25, 0.19, C[GC[k % 6]])
    plain.box(gx, WY, gz - 0.13, 0.22, 0.28, 0.025, C['white'])
    glow.sph(WX + WR * 1.01 * math.cos(a), WY - 0.15, WH + WR * 1.01 * math.sin(a), 0.026, C['lamp'])
bld.box(WX + 1.25, WY - 0.2, TOP + 0.018, 0.8, 0.35, 0.3, C['stone'])   # ticket booth beside the wheel, clear of the coaster
aud('wheel', metal, WX - WR - 0.15, WY - 0.3, TOP + 0.7, WX + WR + 0.15, WY + 0.3, WH + WR + 0.05)   # rim and gondolas
aud('wheel', metal, WX - 0.5, WY - 0.3, TOP, WX + 0.5, WY + 0.3, TOP + 0.7)   # lowest gondolas
for lx in (-0.95, 0.95):
    for sy in (-0.49, 0.49): aud('wheel', metal, WX + lx - 0.06, WY + sy - 0.06, TOP, WX + lx + 0.06, WY + sy + 0.06, TOP + 0.4)   # leg feet

# roller coaster round the park with hills and a loop
def coaster(t):
    x = pcx + 2.05 * math.cos(t); y = pcy - 0.45 + 0.85 * math.sin(t)   # stays south of the Ferris wheel legs
    z = TOP + 0.45 + 1.0 * (1 + math.sin(3 * t + 1.0)) / 2 + 0.8 * max(0.0, math.sin(t - 0.3)) ** 6
    return (x, y, z)
N = 200; pts = [coaster(k / N * math.tau) for k in range(N)]
for k in range(N):
    p, q = Vector(pts[k]), Vector(pts[(k + 1) % N])
    d = (q - p).normalized(); side = d.cross(Vector((0, 0, 1))).normalized() * 0.065
    seg(metal, p + side, q + side, 0.02, 0.02, C['red']); seg(metal, p - side, q - side, 0.02, 0.02, C['red'])
    seg(metal, p - Vector((0, 0, 0.045)), q - Vector((0, 0, 0.045)), 0.045, 0.035, C['concrete2'])
    aud('coaster', metal, p.x - 0.07, p.y - 0.07, p.z - 0.07, p.x + 0.07, p.y + 0.07, p.z + 0.03)
    if k % 7 == 0 and not any(abs(p.x - gx) < gw / 2 + 0.06 and abs(p.y - gy) < gd / 2 + 0.06 for gx, gy, gw, gd in GARDENS):   # no posts in the gardens
        aud('coaster', metal, p.x - 0.015, p.y - 0.015, TOP + 0.02, p.x + 0.015, p.y + 0.015, p.z - 0.045)
        seg(metal, p - Vector((0, 0, 0.045)), (p.x, p.y, TOP + 0.02), 0.03, 0.03, C['white'])
LX, LY, LR = pcx + 1.75, PY0 + 0.12, 0.55
for k in range(40):
    a0, a1 = k / 40 * math.tau, (k + 1) / 40 * math.tau
    for o in (-0.065, 0.065):
        seg(metal, (LX + LR * math.sin(a0), LY + o + k * 0.002, TOP + 0.45 + LR - LR * math.cos(a0)), (LX + LR * math.sin(a1), LY + o + (k + 1) * 0.002, TOP + 0.45 + LR - LR * math.cos(a1)), 0.022, 0.022, C['red'])
seg(metal, (LX, LY, TOP + 0.02), (LX, LY, TOP + 0.45), 0.045, 0.045, C['white'])
aud('tent', metal, LX - LR, LY - 0.08, TOP + 0.4, LX + LR, LY + 0.16, TOP + 0.5 + 2 * LR)
for car_ in range(4):
    p = Vector(pts[50 + car_ * 3]); q = Vector(pts[51 + car_ * 3])
    seg(bld, p + Vector((0, 0, 0.055)), q + Vector((0, 0, 0.055)), 0.15, 0.1, C['gold'])

# drop tower
DX, DY = PX1 - 0.45, PY1 - 0.5
bld.cyl(DX, DY, TOP + 0.018, 0.15, 4.5, C['concrete'], seg=16)
metal.cyl(DX, DY, TOP + 4.5, 0.28, 0.22, C['red'], seg=20)
glow.cyl(DX, DY, TOP + 4.72, 0.05, 0.22, C['lamp'], seg=10)
metal.cyl(DX, DY, TOP + 3.0, 0.32, 0.2, C['gold'], seg=20)
for k in range(10):
    a = k / 10 * math.tau
    plain.box(DX + 0.34 * math.cos(a), DY + 0.34 * math.sin(a), TOP + 2.92, 0.09, 0.09, 0.17, C[GC[k % 6]])
for k in range(22):
    glow.sph(DX, DY - 0.16, TOP + 0.3 + k * 0.19, 0.02, C['lamp'])

# circus big top, carousel, entrance gate
tent(pcx - 1.05, pcy - 0.45, TOP + 0.018, 0.55, 0.26)   # inside the coaster loop
CX_, CY_ = pcx + 0.15, pcy - 0.55
plain.cyl(CX_, CY_, TOP + 0.018, 0.48, 0.06, C['white'], seg=28)
for k in range(10):
    a = k / 10 * math.tau
    metal.cyl(CX_ + 0.4 * math.cos(a), CY_ + 0.4 * math.sin(a), TOP + 0.078, 0.008, 0.25, C['gold'], seg=6)
    plain.box(CX_ + 0.4 * math.cos(a), CY_ + 0.4 * math.sin(a), TOP + 0.12, 0.05, 0.1, 0.06, C['white'], a)
tent(CX_, CY_, TOP + 0.33, 0.5, 0.0, n=20, c1=C['gold'], c2=C['cop'])
for k in range(14):
    a = k / 14 * math.tau
    glow.sph(CX_ + 0.52 * math.cos(a), CY_ + 0.52 * math.sin(a), TOP + 0.33, 0.02, C['lamp'])
for gx in (-0.35, 0.35):
    plain.box(pcx - 0.9 + gx * 2, PY0 + 0.12, TOP + 0.018, 0.12, 0.12, 0.6, C['red'])
plain.box(pcx - 0.9, PY0 + 0.12, TOP + 0.62, 1.5, 0.14, 0.16, C['red'])
glow.box(pcx - 0.9, PY0 + 0.045, TOP + 0.65, 1.2, 0.01, 0.09, C['lamp'])

# ------------------------------------------------------------------ street life: lamps, crossings, cars, buses, people
frame(Matrix.Identity(4))
def cell_of(p):
    return int(math.floor((p + IN) / SW))
def on_block(x, y):
    return is_bld(cell_of(x), cell_of(y))
def street_ok(x, y):
    if abs(x) < PL + 0.15 and abs(y) < PL + 0.15: return False
    if in_park(x, y): return False
    return abs(x) <= IN + 0.01 and abs(y) <= IN + 0.01
SK = [edges[k] for k in sorted(STREETS)]
def near_cross(t):
    return any(abs(t - e) < ST + 0.06 for e in SK)
CARC = [C['red'], C['cop'], C['white'], C['dark'], C['gold'], C['silver'], C['silver'], C['green']]
def car(x, y, along, flip, kind=None):
    """along 0: drives along x, along 1: along y"""
    kind = kind or ('bus' if rng.random() < 0.08 else ('van' if rng.random() < 0.15 else 'car'))
    Lc, Wc, Hc = {'car': (0.17, 0.08, 0.035), 'van': (0.2, 0.085, 0.06), 'bus': (0.46, 0.095, 0.085)}[kind]
    col = C['busC'] if kind == 'bus' else jit(rng.choice(CARC), .08)
    sx, sy = (Lc, Wc) if along == 0 else (Wc, Lc)
    for wx in (-0.33, 0.33):    # wheels
        for wy in (-1, 1):
            ox, oy = (wx * Lc, wy * Wc * 0.45) if along == 0 else (wy * Wc * 0.45, wx * Lc)
            plain.box(x + ox, y + oy, TOP + 0.006, 0.028 if along == 0 else 0.016, 0.016 if along == 0 else 0.028, 0.028, C['dark'])
    plain.box(x, y, TOP + 0.016, sx, sy, Hc, col)
    if kind == 'car':
        cx_, cy_ = (sx * 0.55, sy * 0.9) if along == 0 else (sx * 0.9, sy * 0.55)
        off = -0.01 * flip
        glass.box(x + (off if along == 0 else 0), y + (off if along == 1 else 0), TOP + 0.016 + Hc, cx_, cy_, 0.026, C['glassD'])
        plain.box(x + (off if along == 0 else 0), y + (off if along == 1 else 0), TOP + 0.042 + Hc, cx_ * 0.9, cy_ * 0.95, 0.004, col)
    else:
        glass.box(x, y, TOP + 0.016 + Hc * 0.5, sx + 0.004, sy + 0.004, Hc * 0.35, C['glassD'])
        plain.box(x, y, TOP + 0.016 + Hc, sx * 0.96, sy * 0.96, 0.006, C['white'] if kind == 'bus' else col)
    hx, hy = (flip * Lc / 2, 0) if along == 0 else (0, flip * Lc / 2)
    for q in (-1, 1):
        ox, oy = (0, q * Wc * 0.3) if along == 0 else (q * Wc * 0.3, 0)
        glow.box(x + hx + ox, y + hy + oy, TOP + 0.03, 0.006 if along == 0 else 0.016, 0.016 if along == 0 else 0.006, 0.01, C['lamp'])
        glow.box(x - hx + ox, y - hy + oy, TOP + 0.03, 0.006 if along == 0 else 0.016, 0.016 if along == 0 else 0.006, 0.01, C['red'])

def lamp(x, y, toward):
    metal.box(x, y, TOP + 0.02, 0.008, 0.008, 0.2, C['dark'])
    ax, ay = toward
    metal.box(x + ax * 0.025, y + ay * 0.025, TOP + 0.215, 0.05 if ax else 0.008, 0.008 if ax else 0.05, 0.006, C['dark'])
    glow.box(x + ax * 0.045, y + ay * 0.045, TOP + 0.208, 0.016, 0.016, 0.006, C['lamp'])

def person(x, y, z=TOP + 0.02):
    c = jit(rng.choice([C['red'], C['cop'], C['white'], C['dark'], C['gold'], C['green'], C['fenceO'], C['silver']]), .1)
    plain.box(x, y, z, 0.014, 0.01, 0.026, C['dark'])
    plain.box(x, y, z + 0.026, 0.018, 0.012, 0.026, c)
    plain.sph(x, y, z + 0.062, 0.008, C['skin'])

for e in SK:
    t = -IN + 0.1
    while t < IN - 0.1:
        for side in (-1, 1):
            p = e + side * (ST + 0.014)
            for (lx, ly), tw in (((p, t), (-side, 0)), ((t, p), (0, -side))):
                if on_block(lx, ly) and street_ok(lx, ly) and not near_cross(t):
                    lamp(lx, ly, tw)
                    for _ in range(rng.randint(0, 2)):
                        jx, jy = (lx, ly + rng.uniform(-0.2, 0.2)) if tw[1] == 0 else (lx + rng.uniform(-0.2, 0.2), ly)
                        if on_block(jx, jy) and not near_cross(jy if tw[1] == 0 else jx): person(jx, jy)
        t += 0.42
    # crossings at every junction on this line
    for f in SK:
        for (ix, iy) in ((e, f),):
            if not street_ok(ix, iy) or (abs(ix) < 0.9 and abs(iy) < IN and abs(ix) > 0.5): continue
            for arm, (dx, dy) in enumerate(((1, 0), (-1, 0), (0, 1), (0, -1))):
                cx_, cy_ = ix + dx * (ST + 0.05), iy + dy * (ST + 0.05)
                if not street_ok(cx_, cy_) or abs(cx_) > IN - SW or abs(cy_) > IN - SW: continue
                for q in range(6):
                    o = -ST + 0.03 + q * (2 * ST - 0.06) / 5
                    if dx: plain.box(cx_, iy + o, TOP + 0.006, 0.07, 0.022, 0.002, C['line'])
                    else: plain.box(ix + o, cy_, TOP + 0.006, 0.022, 0.07, 0.002, C['line'])
    # traffic along this street, both ways
    for along in (0, 1):
        t = -IN + rng.uniform(0.1, 0.5)
        while t < IN - 0.3:
            for lane in (-1, 1):
                if rng.random() < 0.45: continue
                cx_, cy_ = (t, e + lane * 0.065) if along == 0 else (e + lane * 0.065, t)
                if street_ok(cx_, cy_) and not near_cross(t) and 0.9 < abs(t) < IN - SW - 0.12:
                    car(cx_, cy_, along, lane if along == 0 else -lane)
            t += rng.uniform(0.35, 0.7)
def pocket_park(x0, y0, x1, y1, big=False):
    """a green square between the houses: lawn, crossing paths, trees, benches, a fountain or a playground"""
    x, y, w, d = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0
    z = TOP + 0.02
    plain.box(x, y, z, w, d, 0.012, jit(C['grass'], .06))
    plain.box(x, y, z + 0.012, w, 0.06, 0.003, C['path'])
    plain.box(x, y, z + 0.012, 0.06, d, 0.003, C['path'])
    for (tx, ty) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):   # a tree cluster in every lawn quarter
        for _ in range(2 if not big else 4):
            ts = rng.uniform(0.9, 1.4); m_ = 0.09 * ts + 0.015   # keep the crown inside the lawn
            tree(plain, x + tx * min(rng.uniform(w * 0.15, w * 0.4), w / 2 - m_), y + ty * min(rng.uniform(d * 0.15, d * 0.4), d / 2 - m_), z + 0.012, ts)
    if big or rng.random() < 0.5:   # fountain in the middle
        plain.cyl(x, y, z + 0.012, 0.12, 0.03, C['stone2'], seg=20); glass.cyl(x, y, z + 0.014, 0.1, 0.03, C['water'], seg=20)
        glass.cyl(x, y, z + 0.04, 0.012, 0.08, C['white'], seg=6, r2=0.003)
    else:                           # playground
        plain.box(x, y, z + 0.012, 0.22, 0.22, 0.004, C['sand'])
        metal.box(x - 0.06, y, z + 0.016, 0.01, 0.01, 0.08, C['red']); metal.box(x + 0.06, y, z + 0.016, 0.01, 0.01, 0.08, C['red'])
        metal.box(x, y, z + 0.09, 0.13, 0.01, 0.01, C['red'])
        plain.box(x + 0.05, y + 0.07, z + 0.016, 0.03, 0.09, 0.03, C['gold'])
    for (bx_, by_, rz) in ((x - w * 0.25, y + 0.06, 0), (x + w * 0.25, y - 0.06, 0), (x + 0.06, y + d * 0.25, 1.57), (x - 0.06, y - d * 0.25, 1.57)):
        plain.box(bx_, by_, z + 0.015, 0.08, 0.025, 0.018, C['wood'], rz)
    for _ in range(int(w * d * 14)):
        person(x + rng.uniform(-w / 2.3, w / 2.3), y + rng.uniform(-d / 2.3, d / 2.3), z + 0.015)
for p_ in PARKS_TODO: pocket_park(*p_)
for i in range(40):
    if i % 10:
        space(i)
    else:
        corner(i // 10)
frame(Matrix.Identity(4))
# ------------------------------------------------------------------ showcase: houses and hotel you can build (far from the board)
def house_d(x, y, s=1.0, rz=0.0):
    """green house: walls, windows with white frames, door, roof with overhang, chimney"""
    frame(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((s, s, s, 1)) @ Matrix.Translation((0, 0, -TOP * (1 - 1 / s))))
    zz = TOP + 0.02
    aud('house', plain, -0.12, -0.11, zz, 0.12, 0.11, zz + 0.3)
    plain.box(0, 0, zz, 0.24, 0.22, 0.02, C['stone2'])
    plain.box(0, 0, zz + 0.02, 0.22, 0.2, 0.15, C['green'])
    plain.box(0, 0, zz + 0.02, 0.225, 0.205, 0.02, C['greenR'])
    for u in (-0.065, 0.065):
        for fz in (0.07,):
            plain.box(u, -0.101, zz + fz, 0.05, 0.006, 0.05, C['white']); glass.box(u, -0.104, zz + fz + 0.006, 0.038, 0.004, 0.038, C['glassD'])
            plain.box(u, -0.104, zz + fz + 0.023, 0.038, 0.005, 0.004, C['white'])
        plain.box(0.111, u, zz + 0.07, 0.006, 0.05, 0.05, C['white']); glass.box(0.114, u, zz + 0.076, 0.004, 0.038, 0.038, C['glassD'])
        plain.box(-0.111, u, zz + 0.07, 0.006, 0.05, 0.05, C['white']); glass.box(-0.114, u, zz + 0.076, 0.004, 0.038, 0.038, C['glassD'])
    plain.box(0, -0.102, zz + 0.02, 0.05, 0.006, 0.09, C['white']); plain.box(0, -0.105, zz + 0.022, 0.038, 0.004, 0.082, C['wood'])
    plain.box(0, -0.12, zz + 0.115, 0.08, 0.04, 0.008, C['greenR'])
    glow.box(0.026, -0.108, zz + 0.06, 0.006, 0.003, 0.006, C['gold'])
    plain.gable(0, 0, zz + 0.17, 0.26, 0.25, 0.13, C['greenR'])
    plain.box(0, 0, zz + 0.295, 0.27, 0.012, 0.012, C['green'])
    plain.box(0.06, 0.05, zz + 0.2, 0.035, 0.035, 0.12, C['brick']); plain.box(0.06, 0.05, zz + 0.32, 0.042, 0.042, 0.012, C['stone2'])
    frame(Matrix.Identity(4))

def hotel_d(x, y, s=1.0):
    """red hotel: three floors of framed windows, gold canopy and sign, roof with dormers"""
    frame(Matrix.Translation((x, y, 0)) @ Matrix.Diagonal((s, s, s, 1)) @ Matrix.Translation((0, 0, -TOP * (1 - 1 / s))))
    zz = TOP + 0.02; W, D, H = 0.62, 0.3, 0.46
    aud('house', plain, -W / 2, -D / 2, zz, W / 2, D / 2, zz + H)
    plain.box(0, 0, zz, W + 0.03, D + 0.03, 0.025, C['stone2'])
    plain.box(0, 0, zz + 0.025, W, D, H, C['red'])
    for fl in range(3):
        fz = zz + 0.06 + fl * 0.13
        plain.box(0, 0, fz - 0.02, W + 0.01, D + 0.01, 0.008, C['redR'])
        for q in range(6):
            u = -W / 2 + 0.06 + q * (W - 0.12) / 5
            if fl == 0 and abs(u) < 0.08: continue
            plain.box(u, -D / 2 - 0.003, fz + 0.01, 0.06, 0.006, 0.08, C['white']); glass.box(u, -D / 2 - 0.006, fz + 0.018, 0.046, 0.004, 0.064, C['glassD'])
            plain.box(u, D / 2 + 0.003, fz + 0.01, 0.06, 0.006, 0.08, C['white'])
            if fl > 0: plain.box(u, -D / 2 - 0.02, fz + 0.005, 0.07, 0.035, 0.006, C['white'])   # little balconies
        for q in range(2):
            v = -D / 4 + q * D / 2
            plain.box(W / 2 + 0.003, v, fz + 0.01, 0.006, 0.06, 0.08, C['white']); plain.box(-W / 2 - 0.003, v, fz + 0.01, 0.006, 0.06, 0.08, C['white'])
    glass.box(0, -D / 2 - 0.005, zz + 0.025, 0.12, 0.006, 0.1, C['glassD'])
    metal.box(0, -D / 2 - 0.06, zz + 0.13, 0.2, 0.12, 0.012, C['gold'])
    for u in (-0.09, 0.09): metal.box(u, -D / 2 - 0.11, zz + 0.025, 0.01, 0.01, 0.105, C['gold'])
    plain.box(0, -D / 2 - 0.08, zz + 0.002, 0.14, 0.16, 0.002, C['redR'])   # red carpet
    plain.gable(0, 0, zz + 0.025 + H, W + 0.05, D + 0.05, 0.17, C['redR'])
    for u in (-0.18, 0.0, 0.18):
        plain.box(u, -0.07, zz + H + 0.04, 0.06, 0.08, 0.07, C['red']); plain.gable(u, -0.07, zz + H + 0.11, 0.07, 0.09, 0.04, C['redR'], rz=math.pi / 2)
    metal.box(0, -D / 2 - 0.012, zz + 0.4, 0.3, 0.01, 0.07, C['gold'])
    FRAME_M[0] = Matrix.Translation((x, y, 0)) @ Matrix.Diagonal((s, s, s, 1)) @ Matrix.Translation((0, 0, -TOP * (1 - 1 / s)))
    add_text('HOTEL', 0, -D / 2 - 0.02, zz + 0.435, 0.05, 0.0)
    FRAME_M[0] = Matrix.Identity(4)
    frame(Matrix.Identity(4))

SX0 = 60.0
if not EXPORT: plain.box(SX0, 0, 0, 7.6, 2.6, TOP, C['walnut'])
for n in (range(5) if not EXPORT else ()):   # lots: 1, 2, 3, 4 houses and the hotel, each behind a field-coloured bar
    lx_ = SX0 - 3.0 + n * 1.5
    plain.box(lx_, 0.1, TOP, 1.3, 1.4, 0.02, C['walk'])
    plain.box(lx_, -0.5, TOP + 0.02, 1.3, 0.16, 0.006, lin('#d64545'))
    if n < 4:
        for q in range(n + 1):
            house_d(lx_ - 0.45 + q * 0.3, -0.2, 1.0)
    else:
        hotel_d(lx_, -0.1, 1.0)

# plaza furniture: benches, lamps, flower beds, people
for k in range(24):
    a = (k + 0.5) / 24 * math.tau
    bx, by = math.cos(a) * 1.65, math.sin(a) * 1.65
    if k % 2:
        plain.box(bx, by, TOP + 0.02, 0.12, 0.04, 0.022, C['wood'], rz=a + math.pi / 2)
    else:
        metal.cyl(bx, by, TOP + 0.02, 0.006, 0.26, C['dark'], seg=6); glow.sph(bx, by, TOP + 0.29, 0.02, C['lamp'])
for k in range(8):
    a = k / 8 * math.tau + 0.2
    fx, fy = math.cos(a) * 1.95, math.sin(a) * 1.95
    plain.cyl(fx, fy, TOP + 0.02, 0.13, 0.04, C['stone2'], seg=16)
    for _ in range(10):
        r_, aa = rng.uniform(0, 0.11), rng.uniform(0, math.tau)
        plain.sph(fx + math.cos(aa) * r_, fy + math.sin(aa) * r_, TOP + 0.07, 0.022, jit(rng.choice([C['red'], C['gold'], C['rose'], C['white']]), .1))
for _ in range(120):
    a, r_ = rng.uniform(0, math.tau), rng.uniform(1.45, PL - 0.1)
    px, py = math.cos(a) * r_, math.sin(a) * r_
    if abs(abs(px) - PL + 0.85) < 0.6 and abs(abs(py) - PL + 0.95) < 0.7 and px * py > 0: continue
    person(px, py)
frame(Matrix.Identity(4))

# ------------------------------------------------------------------ game export (models/board.glb + board_meta.json)
if AUDIT:
    import os
    HIT = {'tree': ('mass', 'house', 'tent', 'coaster', 'wheel'), 'coaster': ('mass', 'house', 'tent', 'wheel'), 'tent': ('mass', 'house', 'wheel'), 'house': ('mass',)}
    E = 0.012; n = 0
    for a in AUD:
        if a[0] not in HIT: continue
        for b_ in AUD:
            if b_[0] not in HIT[a[0]]: continue
            if all(a[1 + i] + E < b_[4 + i] and b_[1 + i] + E < a[4 + i] for i in range(3)):
                n += 1; print('OVERLAP %s@(%.2f,%.2f,%.2f) %s@(%.2f,%.2f..%.2f,%.2f z%.2f-%.2f)' % (a[0], (a[1] + a[4]) / 2, (a[2] + a[5]) / 2, a[3], b_[0], b_[1], b_[2], b_[4], b_[5], b_[3], b_[6]))
    print('AUDIT', n, 'overlaps of', len(AUD), 'solids'); import sys as _s; _s.stdout.flush(); os._exit(0)
if EXPORT:
    import json, os
    frame(Matrix.Identity(4)); FRAME_M[0] = Matrix.Identity(4)
    ne = len(EXTRA)
    hb = (B(), B(), B(), B(), B()); old = swap_builders(hb); house_d(0, 0); swap_builders(old)
    nh = len(EXTRA)
    tb_ = (B(), B(), B(), B(), B()); old = swap_builders(tb_); hotel_d(0, 0); swap_builders(old)
    sc = bpy.context.scene
    KINDS = ('bld', 'plain', 'metal', 'glow', 'glass')
    GS = 1.5   # game scale (geometry.ts BOARD_K = 1.95 = 1.5 * K)
    up = Matrix.Translation((0, 0, TOP)) @ Matrix.Scale(GS, 4) @ Matrix.Translation((0, 0, -TOP))
    down = Matrix.Scale(GS, 4) @ Matrix.Translation((0, 0, -TOP))
    out = []
    def emit(builders, prefix, shift=up):
        for k, b in zip(KINDS, builders):
            if not b.bm.faces: b.bm.free(); continue
            o = b.done(prefix + '_' + k, bpy.data.materials.new('x'))
            o.data.materials.clear()
            if shift: o.data.transform(shift)
            out.append(o)
    emit((bld, plain, metal, glow, glass), 'sg')
    for (i, part, nb) in LOT_PARTS: emit(nb, 'lot_%d_%s' % (i, part))
    for (i, part), rb in REAL_ROOF.items():   # detailed board: tiled / copper roofs get their own material
        if not rb.bm.faces: rb.bm.free(); continue
        o = rb.done('lot_%d_%s_roof' % (i, part), bpy.data.materials.new('x')); o.data.materials.clear(); o.data.transform(up); out.append(o)
    emit(hb, 'house', down); emit(tb_, 'hotel', down)
    dg = bpy.context.evaluated_depsgraph_get()
    def texts_mesh(objs_, name, shift=up):
        bm = bmesh.new()
        for o in objs_:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
            bm.from_mesh(me); bpy.data.meshes.remove(me)
        if shift: bm.transform(shift)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); out.append(ob)
    texts_mesh(EXTRA[:ne], 'sg_text'); texts_mesh(EXTRA[nh:], 'hotel_text', down)
    for o in list(sc.objects):
        if o not in out: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in out: o.select_set(True)
    bpy.context.view_layer.objects.active = out[0]
    bpy.ops.export_scene.gltf(filepath=OUT + '.glb', use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                              export_vertex_color='ACTIVE', export_normals=False,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                              export_draco_position_quantization=16, export_draco_normal_quantization=10,
                              export_draco_texcoord_quantization=12, export_draco_color_quantization=10)
    W = lambda x, y: (round(GS * x, 3), round(-GS * y, 3))   # Blender (x, y) -> three.js (x, z), game scale
    Z = lambda t: round(TOP + GS * (t - TOP), 4)
    LIFT = 0.003                                    # the model stands on the print (PRINT_Y = TOP + 0.003)
    meta = {
        'colliders': [[*W(x, y), round(GS * hw, 3), round(GS * hd, 3), round(Z(t) + LIFT, 3), round(a, 4)] for (x, y, hw, hd, t, a) in COLL],
        'lots': {str(i): [*W(x, y), round(GS * hw, 3), round(GS * hd, 3), round(Z(t) + LIFT, 3), round(a, 4)] for i, (x, y, hw, hd, t, a) in sorted(LOTS.items())},
        'piggyBase': round(Z(TOP + 0.38) + LIFT, 4),
        'decks': {'chance': [*W(-PL + 0.85, -PL + 0.95), 0.35, round(Z(TOP + 0.2) + LIFT, 4)], 'community': [*W(PL - 0.85, PL - 0.95), 0.35, round(Z(TOP + 0.2) + LIFT, 4)]},
    }
    with open(OUT + '_meta.json', 'w') as f: json.dump(meta, f)
    print('EXPORTED', len(out), 'objects', sum(len(o.data.polygons) for o in out), 'faces')
    import sys as _s; _s.stdout.flush(); os._exit(0)

# ------------------------------------------------------------------ materials
# ------------------------------------------------------------------ realistic materials (procedural, preview)
def mat(name, rough, metal_=0.0, windows=False, emit=0.0, grain=60.0, bumpS=0.25):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    bs = N['Principled BSDF']; vc = N.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    bs.inputs['Metallic'].default_value = metal_
    def op(o, a, b=None, v=None, v0=None):
        n = N.new('ShaderNodeMath'); n.operation = o
        if v0 is not None: n.inputs[0].default_value = v0
        else: L.new(a, n.inputs[0])
        if b is not None: L.new(b, n.inputs[1])
        if v is not None: n.inputs[1].default_value = v
        return n.outputs[0]
    g = N.new('ShaderNodeNewGeometry')
    # surface grain: fine noise darkens/lightens the colour, varies roughness, bumps the surface
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = grain; nz.inputs['Detail'].default_value = 8
    L.new(g.outputs['Position'], nz.inputs['Vector'])
    nz2 = N.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = grain / 12; nz2.inputs['Detail'].default_value = 4
    L.new(g.outputs['Position'], nz2.inputs['Vector'])
    vary = op('ADD', op('MULTIPLY', nz.outputs['Fac'], v=0.35), op('MULTIPLY', nz2.outputs['Fac'], v=0.35))
    vary = op('ADD', vary, v=0.65)
    tint = N.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1
    L.new(vc.outputs['Color'], tint.inputs[6]); cv = N.new('ShaderNodeCombineXYZ')
    for k in range(3): L.new(vary, cv.inputs[k])
    L.new(cv.outputs[0], tint.inputs[7])
    base = tint.outputs[2]
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = bumpS; bump.inputs['Distance'].default_value = 0.002
    L.new(nz.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs['Normal'], bs.inputs['Normal'])
    rr = N.new('ShaderNodeMapRange'); L.new(nz2.outputs['Fac'], rr.inputs['Value'])
    rr.inputs['To Min'].default_value = rough - 0.12; rr.inputs['To Max'].default_value = min(1, rough + 0.12)
    rough_out = rr.outputs['Result']
    if emit:
        L.new(vc.outputs['Color'], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = emit
    if not windows:
        L.new(base, bs.inputs['Base Color']); L.new(rough_out, bs.inputs['Roughness']); return m
    pos = N.new('ShaderNodeSeparateXYZ'); nor = N.new('ShaderNodeSeparateXYZ')
    L.new(g.outputs['Position'], pos.inputs[0]); L.new(g.outputs['Normal'], nor.inputs[0])
    ax = op('ABSOLUTE', nor.outputs[0])
    u = N.new('ShaderNodeMix'); u.data_type = 'FLOAT'
    L.new(ax, u.inputs['Factor']); L.new(pos.outputs[0], u.inputs['A']); L.new(pos.outputs[1], u.inputs['B'])
    fl = op('DIVIDE', pos.outputs[2], v=0.11); fv = op('FRACT', fl)
    by = op('DIVIDE', u.outputs['Result'], v=0.085); fu = op('FRACT', by)
    m1 = op('MULTIPLY', op('GREATER_THAN', fv, v=0.30), op('LESS_THAN', fv, v=0.90))
    m2 = op('MULTIPLY', op('GREATER_THAN', fu, v=0.10), op('LESS_THAN', fu, v=0.90))
    wall = op('LESS_THAN', op('ABSOLUTE', nor.outputs[2]), v=0.5)
    above = op('GREATER_THAN', pos.outputs[2], v=TOP + 0.08)
    win = op('MULTIPLY', op('MULTIPLY', op('MULTIPLY', m1, m2), wall), above)
    cell = N.new('ShaderNodeCombineXYZ'); L.new(op('FLOOR', fl), cell.inputs[0]); L.new(op('FLOOR', by), cell.inputs[1])
    L.new(op('FLOOR', op('MULTIPLY', op('ADD', pos.outputs[0], pos.outputs[1]), v=0.7)), cell.inputs[2])
    wn = N.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '3D'; L.new(cell.outputs[0], wn.inputs['Vector'])
    lit = op('MULTIPLY', op('GREATER_THAN', wn.outputs['Value'], v=0.86), win)
    # glass: dark blue-grey with a little variation per pane (blinds, reflections)
    gl = N.new('ShaderNodeMix'); gl.data_type = 'RGBA'; L.new(wn.outputs['Value'], gl.inputs['Factor'])
    gl.inputs[6].default_value = (0.03, 0.045, 0.065, 1); gl.inputs[7].default_value = (0.12, 0.15, 0.19, 1)
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    L.new(win, mx.inputs['Factor']); L.new(base, mx.inputs[6]); L.new(gl.outputs[2], mx.inputs[7])
    L.new(mx.outputs[2], bs.inputs['Base Color'])
    rf = N.new('ShaderNodeMix'); rf.data_type = 'FLOAT'; L.new(win, rf.inputs['Factor']); L.new(rough_out, rf.inputs['A']); rf.inputs['B'].default_value = 0.04
    L.new(rf.outputs['Result'], bs.inputs['Roughness'])
    L.new(op('MULTIPLY', win, v=0.0), bs.inputs['Metallic'])
    try: bs.inputs['Specular IOR Level'].default_value = 0.6
    except KeyError: pass
    bs.inputs['Emission Color'].default_value = (1.0, 0.7, 0.36, 1)
    L.new(op('MULTIPLY', lit, v=3.0), bs.inputs['Emission Strength'])
    return m

objs = [bld.done('bc_bld', mat('m_bld', 0.7, windows=True, grain=90, bumpS=0.03)), plain.done('bc_plain', mat('m_plain', 0.85, grain=70, bumpS=0.35)),
        metal.done('bc_metal', mat('m_metal', 0.35, 0.75, grain=40, bumpS=0.05)), glow.done('bc_glow', mat('m_glow', 0.4, emit=6.0)),
        glass.done('bc_glass', mat('m_glass', 0.05, 0.4, grain=20, bumpS=0.0))]

# ------------------------------------------------------------------ scene, light, cameras
sc = bpy.context.scene
for o in list(sc.objects):
    if o.name not in [x.name for x in objs] and o not in EXTRA: bpy.data.objects.remove(o)
tm = bpy.data.materials.new('m_text'); tm.use_nodes = True
tb = tm.node_tree.nodes['Principled BSDF']; tb.inputs['Base Color'].default_value = (1, 1, 1, 1)
tb.inputs['Emission Color'].default_value = (1, 0.95, 0.85, 1); tb.inputs['Emission Strength'].default_value = 3.0
for o in EXTRA: o.data.materials.append(tm)
bpy.ops.import_scene.gltf(filepath=PIGGY)
pig = [o for o in bpy.context.selected_objects if o.type == 'MESH']
pm = mat('m_pig', 0.4, grain=30, bumpS=0.03)
for o in pig:
    o.data.materials.clear(); o.data.materials.append(pm)
    if o.data.color_attributes: [n for n in pm.node_tree.nodes if n.bl_idname == 'ShaderNodeVertexColor'][0].layer_name = o.data.color_attributes[0].name
    for p in o.data.polygons: p.use_smooth = True
bpy.context.view_layer.update()
lo = min((o.matrix_world @ Vector(c)).z for o in pig for c in o.bound_box)
sx = max((o.matrix_world @ Vector(c)).x for o in pig for c in o.bound_box) - min((o.matrix_world @ Vector(c)).x for o in pig for c in o.bound_box)
k = 2.6 / sx
for o in pig:
    if o.parent is None:
        o.scale = [v * k for v in o.scale]; o.location = (0, 0, TOP + 0.38 - lo * k); o.rotation_euler.z += -0.6
floor = bpy.data.meshes.new('floor'); bmf = bmesh.new(); bmesh.ops.create_grid(bmf, x_segments=1, y_segments=1, size=80); bmf.to_mesh(floor)
fo = bpy.data.objects.new('floor', floor); sc.collection.objects.link(fo)
fm = bpy.data.materials.new('fm'); fm.use_nodes = True; fn = fm.node_tree.nodes; fl_ = fm.node_tree.links
wv = fn.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 0.6; wv.inputs['Distortion'].default_value = 6; wv.inputs['Detail'].default_value = 6
cr = fn.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = lin('#3a2213'); cr.color_ramp.elements[1].color = lin('#6a3f22')
fl_.new(wv.outputs['Fac'], cr.inputs[0]); fl_.new(cr.outputs[0], fn['Principled BSDF'].inputs['Base Color']); fn['Principled BSDF'].inputs['Roughness'].default_value = 0.45
floor.materials.append(fm)
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 5.0; sun.angle = 0.03; sun.color = (1, 0.92, 0.8)
so = bpy.data.objects.new('sun', sun); so.rotation_euler = (math.radians(52), 0, math.radians(38)); sc.collection.objects.link(so)
w = bpy.data.worlds.new('w'); w.use_nodes = True; sc.world = w
wn_ = w.node_tree.nodes; bg = wn_['Background']
try:
    sky = wn_.new('ShaderNodeTexSky')
    for t in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
        try: sky.sky_type = t; break
        except TypeError: pass
    sky.sun_disc = False; sky.sun_elevation = math.radians(38); sky.sun_rotation = math.radians(38 + 90)
    w.node_tree.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.12
except Exception as ex:
    print('sky fallback', ex); bg.inputs[0].default_value = (0.5, 0.6, 0.75, 1); bg.inputs[1].default_value = 1.0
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
sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.resolution_x, sc.render.resolution_y = 1600, 1000; sc.view_settings.exposure = -0.3
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
def shot(loc, target, lens, name):
    co.location = loc; cam.lens = lens; cam.clip_end = 300
    co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = OUT + name + '.png'; bpy.ops.render.render(write_still=True)
if only in ('all', 'o', 'cor'): shot((0, -24, 19), (0, 0.8, 1.4), 34, '_overview')
if only in ('all', 'p'): shot((-14.5, -2.5, 5.5), (-5.0, 5.0, 1.7), 30, '_park')
if only in ('all', 'f'): shot((5.5, -15.5, 3.6), (1.5, -9.0, 0.5), 30, '_fields')
if only in ('all', 'c'): shot((2.2, -5.2, 10.5), (0, -0.1, 0.4), 30, '_centre')
if only in ('all', 'd'): shot((4.22, -8.6, 1.5), (4.1, -4.6, 0.55), 26, '_detail')
if only in ('all', 's'): shot((8.6, -11.6, 1.9), (6.4, -7.9, 0.35), 30, '_site')
if only in ('all', 'k', 'cor'): shot((-12.6, 5.6, 2.6), (-8.9, 8.8, 0.3), 32, '_camp')
if only in ('all', 'j', 'cor'): shot((12.6, 5.6, 2.6), (8.9, 8.8, 0.3), 32, '_police')
if only in ('all', 't', 'cor'): shot((12.6, -5.6, 2.6), (8.9, -8.8, 0.3), 32, '_start')
if only in ('all', 'cor', 'hj'): shot((-5.6, -12.6, 2.6), (-8.8, -8.9, 0.3), 32, '_jail')
if only in ('all', 'h', 'cor', 'hj'): shot((60.0, -7.2, 2.8), (60.0, 0.0, 0.3), 40, '_houses')
if only in ('all', 'e'): shot((16, -19, 7.5), (2, -4, 1.0), 38, '_edge')
if only in ('L',):
    shot((0, -24, 19), (0, 0.8, 1.4), 34, '_overview')
    shot((12.6, -5.6, 2.6), (8.9, -8.8, 0.3), 32, '_start')
    shot((3.4, -12.8, 2.8), (3.4, -6.9, 0.3), 30, '_lots1')
    shot((-4.6, -12.8, 2.8), (-4.6, -6.9, 0.3), 30, '_lots2')
if only in ('B', 'B2'):   # street lots: front with café strip, back walls, the narrow lot by the start
    if only == 'B': shot((3.4, -12.8, 2.8), (3.4, -6.9, 0.3), 30, '_lots1')
    if only == 'B': shot((6.8, -11.5, 2.4), (6.8, -7.0, 0.4), 30, '_lot1')
    if only == 'B': shot((-6.3, -11.5, 2.4), (-6.3, -6.8, 0.4), 30, '_lot9')
    shot((-1.5, -1.5, 9.0), (-6.4, -2.0, 0.6), 34, '_back')
if only in ('cl',):   # the four shallow corner lots (1, 11, 21, 31) and a tower roof
    for a in range(4):
        R_ = Matrix.Rotation(-a * math.pi / 2, 4, 'Z')
        shot(tuple(R_ @ Vector((6.8, -11.2, 2.6))), tuple(R_ @ Vector((6.8, -7.0, 0.4))), 30, '_cl%d' % a)
if only in ('cs',):   # all eight corner lots from the side, the Varieté
    for a in range(4):
        R_ = Matrix.Rotation(-a * math.pi / 2, 4, 'Z')
        shot(tuple(R_ @ Vector((4.4, -10.6, 2.2))), tuple(R_ @ Vector((6.7, -6.9, 0.45))), 30, '_s%d1' % a)
        shot(tuple(R_ @ Vector((-3.9, -10.6, 2.2))), tuple(R_ @ Vector((-6.3, -6.9, 0.45))), 30, '_s%d9' % a)
    R_ = Matrix.Rotation(-math.pi / 2, 4, 'Z'); shot(tuple(R_ @ Vector((-2.4, -10.8, 2.4))), tuple(R_ @ Vector((-5.07, -6.9, 0.5))), 30, '_variete')
if only in ('lh',):   # Landstraßer Hauptstraße (lot 11) close up: roof and dormers
    shot((-9.6, -5.4, 1.5), (-7.0, -6.9, 0.55), 30, '_lh'); shot((-6.0, -9.3, 1.6), (-7.0, -6.9, 0.55), 30, '_lh2')
if only in ('fx',):   # close-ups: Varieté front, market stalls, Konditorei tables
    R_ = Matrix.Rotation(-math.pi / 2, 4, 'Z')
    shot(tuple(R_ @ Vector((-4.3, -8.7, 1.0))), tuple(R_ @ Vector((-5.07, -6.9, 0.45))), 30, '_fx_variete')
    shot((-5.4, -8.9, 1.0), (-6.3, -7.0, 0.42), 30, '_fx_markt')
    shot(tuple(R_ @ Vector((-1.2, -8.7, 1.0))), tuple(R_ @ Vector((-1.69, -6.9, 0.42))), 30, '_fx_kondi')
if only in ('dom',):
    R_ = Matrix.Rotation(-3 * math.pi / 2, 4, 'Z'); shot(tuple(R_ @ Vector((-4.6, -9.4, 1.6))), tuple(R_ @ Vector((-6.3, -6.8, 0.6))), 30, '_dom')
if only in ('st',):   # start corner: arch and bank
    shot((12.6, -5.6, 2.6), (8.9, -8.8, 0.3), 32, '_start')
    shot((6.2, -6.2, 1.6), (8.4, -8.6, 0.5), 30, '_start2')
if only in ('pw',):
    shot((-13.5, -3.0, 3.2), (-6.4, -5.07, 0.6), 30, '_power')
    shot((-10.5, -5.2, 4.2), (-6.4, -5.07, 0.4), 34, '_power2')
if only in ('sp',):
    shot((7.6, 13.0, 4.0), (5.07, 6.4, 0.4), 30, '_spring')
    shot((5.07, 9.6, 5.2), (5.07, 6.3, 0.3), 34, '_spring2')
if only in ('u',):
    shot((-13.5, -3.0, 3.2), (-6.4, -5.07, 0.6), 30, '_power')
    shot((-3.38, -11.5, 2.4), (-3.38, -6.7, 0.7), 30, '_kiosk')
    shot((3.4, -12.8, 2.8), (3.4, -6.9, 0.3), 30, '_lots1')
