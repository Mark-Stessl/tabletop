# Orakel star tower: the round stone room around the slate card table (night blue stone, a tall arched
# window onto the starry sky with the floating orb, candles on stone ledges, a blue star banner and a red
# sun banner, wooden high-backed chairs). Metres, y up while building, table centred at the origin, floor
# at y = 0, table top at 0.75 (client/src/scene/orakel/OrScene.tsx). The local player sits at +z and looks
# towards -z: the arched window.
#   D:\Blender\blender.exe -b --factory-startup --python assets/tower.py -- <out.png> [seats]
# renders a preview from the local player's seat (seats = number of chairs, default 4).
#   D:Blenderlender.exe -b --factory-startup --python assets/tower.py -- export
# writes client/src/scene/orakel/models/tower.glb (vertex colours with baked soft shadows, no materials):
#   tw_shell  floor, wall, window arch, ceiling        tw_furn   ledges, candles, banners
#   tw_table  slate table with gold rings              tw_glow   candle flames (unlit)
#   tw_out    sky, stars and hills behind the window (unlit)
#   tw_orb    the orb with its ring, centred at its origin (unlit; the game floats and turns it at ORB)
#   tw_chair  one chair, seat at the origin, back towards +z: placed at every other player's seat
# Same build kit and vertex-colour approach as assets/livingroom.py.
import bpy, bmesh, math, os, random, sys
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['C:/tmp/tower.png']
OUT = argv[0]
EXPORT = OUT == 'export'
OUT_GLB = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'src', 'scene', 'orakel', 'models', 'tower.glb'))
SEATS = int(argv[1]) if len(argv) > 1 else 4

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))

def jit(c, rng, k=0.08):
    f = 1 + (rng.random() * 2 - 1) * k
    return (c[0] * f, c[1] * f, c[2] * f, 1.0)

C = {k: lin(v) for k, v in dict(
    stone='#3a4672', stone2='#323d66', stoneL='#46538a', mortar='#1d2440', floor='#2c355c', floor2='#252d50',
    slate='#1f2d55', slate2='#22325e', gold='#d6b169', goldD='#a8833d', wood='#7a4421', woodD='#5a321a', woodL='#93582c',
    wax='#f1e6c8', flame='#ffcf7a', flame2='#ff9a3c', bannerB='#1d2f74', bannerR='#7a1f2c', iron='#262a36',
    orb='#5aa0ff', orb2='#bfe1ff', hill='#101a44', hill2='#0c1438', leaf='#5cc27a', fire='#f0623f', sun='#f4c04a', star='#5aaeff',
).items()}

R_IN = 3.6        # tower inner radius
H = 4.4           # wall height
WT = 0.35         # wall thickness
WIN_HW = 0.95     # half width of the arched window
WIN_Y0 = 0.95     # window sill
WIN_SPRING = 2.55 # where the arch starts
TABLE_Y = 0.75
TABLE_R = 0.8

# ---------------------------------------------------------------- kit (y up), as in livingroom.py
class Kit:
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')
        self.M = Matrix.Identity(4)

    def _island(self, seed):
        seen = {seed}
        todo = [seed]
        while todo:
            v = todo.pop()
            for e in v.link_edges:
                o = e.other_vert(v)
                if o not in seen:
                    seen.add(o)
                    todo.append(o)
        return list(seen)

    def _fin(self, verts, c, cols=None):
        bmesh.ops.transform(self.bm, matrix=self.M, verts=verts)
        for f in {f for v in verts for f in v.link_faces}:
            for l in f.loops:
                l[self.col] = cols(l.vert) if cols else c
        return verts

    def box(self, x, y, z, w, h, d, c, bev=0.0, ry=0.0, seg=1):
        r = bmesh.ops.create_cube(self.bm, size=1, matrix=Matrix.Translation((x, y, z)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Diagonal((w, h, d, 1)))
        vs = r['verts']
        if bev > 0:
            b = min(bev, w * 0.45, h * 0.45, d * 0.45)
            edges = list({e for v in vs for e in v.link_edges})
            res = bmesh.ops.bevel(self.bm, geom=vs + edges, offset=b, segments=seg, affect='EDGES', profile=0.5)
            vs = self._island(res['verts'][0] if res['verts'] else vs[0])
        return self._fin(vs, c)

    def quad(self, pts, c, cols=None):
        vs = [self.bm.verts.new(Vector(p)) for p in pts]
        self.bm.faces.new(vs)
        if cols:
            cmap = dict(zip(vs, cols))
            return self._fin(vs, c, lambda v: cmap[v])
        return self._fin(vs, c)

    def poly(self, pts2, y, c, thick=0.0):
        """flat polygon in the x/z plane at height y (optionally extruded up), facing up"""
        vs = [self.bm.verts.new(Vector((p[0], y, p[1]))) for p in reversed(pts2)]
        f = self.bm.faces.new(vs)
        out = list(vs)
        if thick:
            r = bmesh.ops.extrude_face_region(self.bm, geom=[f])
            nv = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
            bmesh.ops.translate(self.bm, verts=nv, vec=(0, thick, 0))
            out += nv
        return self._fin(out, c)

    def cyl(self, x, y, z, r, h, c, seg=12, r2=None, caps=True):
        res = bmesh.ops.create_cone(self.bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h,
                                    matrix=Matrix.Translation((x, y + h / 2, z)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
        return self._fin(res['verts'], c)

    def ball(self, x, y, z, r, c, seg=12, sy=1.0, sx=1.0, sz=1.0):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(5, seg // 2), radius=r,
                                        matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)))
        return self._fin(res['verts'], c)

    def torus(self, x, y, z, R, r, c, seg=48, rs=8, rot=Matrix.Identity(4)):
        vs, rings = [], []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ring = []
            for j in range(rs):
                b = 2 * math.pi * j / rs
                p = Vector(((R + r * math.cos(b)) * math.cos(a), r * math.sin(b), (R + r * math.cos(b)) * math.sin(a)))
                p = rot @ p
                v = self.bm.verts.new(p + Vector((x, y, z)))
                ring.append(v)
            rings.append(ring)
            vs += ring
        for i in range(seg):
            a, b = rings[i], rings[(i + 1) % seg]
            for j in range(rs):
                self.bm.faces.new((a[j], b[j], b[(j + 1) % rs], a[(j + 1) % rs]))
        return self._fin(vs, c)

    def ring(self, y, r0, r1, c, seg=96):
        vs = []
        for k in range(seg):
            a0, a1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg
            p = [(r1 * math.cos(a0), y, r1 * math.sin(a0)), (r1 * math.cos(a1), y, r1 * math.sin(a1)),
                 (r0 * math.cos(a1), y, r0 * math.sin(a1)), (r0 * math.cos(a0), y, r0 * math.sin(a0))]
            if r0 <= 0:
                p = p[:3]
            vv = [self.bm.verts.new(Vector(q)) for q in reversed(p)]
            self.bm.faces.new(vv)
            vs += vv
        return self._fin(vs, c)

    def obj(self, coll):
        bmesh.ops.transform(self.bm, matrix=Matrix.Rotation(math.pi / 2, 4, 'X'), verts=self.bm.verts)  # y up -> z up
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-5)
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        o = bpy.data.objects.new(self.name, me)
        coll.objects.link(o)
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(38))
        return o

rng = random.Random(23)
shell, furn, glow, out, table = Kit('tw_shell'), Kit('tw_furn'), Kit('tw_glow'), Kit('tw_out'), Kit('tw_table')
orbK, chairK = Kit('tw_orb'), Kit('tw_chair')

def P(a, r, y):
    """point on a circle around the table: angle 0 = the window (-z), growing to the right (+x)"""
    return (r * math.sin(a), y, -r * math.cos(a))

# ================================================================= floor: rings of flagstones
shell.ring(-0.03, 0, R_IN + WT, C['mortar'], seg=72)
r = 0.0
rk = 0
while r < R_IN + 0.1:
    r1 = r + (0.7 if rk == 0 else 0.55)
    n = 1 if rk == 0 else max(6, int(2 * math.pi * (r + r1) / 2 / 0.7))
    off = rng.random()
    for k in range(n):
        a0 = 2 * math.pi * (k + off) / n + 0.006
        a1 = 2 * math.pi * (k + 1 + off) / n - 0.006
        segs = 6
        col = jit(mix(C['floor'], C['floor2'], rng.random()), rng, 0.1)
        for s in range(segs):
            b0 = a0 + (a1 - a0) * s / segs
            b1 = a0 + (a1 - a0) * (s + 1) / segs
            ra, rb = (r + 0.012 if rk else 0), r1 - 0.012
            pts = [(rb * math.sin(b0), -rb * math.cos(b0)), (rb * math.sin(b1), -rb * math.cos(b1)),
                   (ra * math.sin(b1), -ra * math.cos(b1)), (ra * math.sin(b0), -ra * math.cos(b0))]
            if rk == 0:
                pts = pts[:3]
            shell.poly(pts, 0.0, col)
    r = r1
    rk += 1

# ================================================================= the round wall of stone blocks
ROW = 0.36
COLS = 40
for row in range(int(H / ROW) + 1):
    y0, y1 = row * ROW, min(H, (row + 1) * ROW)
    if y0 >= H:
        break
    shift = 0.5 if row % 2 else 0.0
    for k in range(COLS):
        a0 = 2 * math.pi * (k + shift) / COLS
        a1 = 2 * math.pi * (k + 1 + shift) / COLS
        am = (a0 + a1) / 2
        ang = (am + math.pi) % (2 * math.pi) - math.pi  # -pi..pi, 0 = window
        # leave the window open: below the arch the straight sides, above it the round top
        xw = R_IN * math.sin(ang)
        if abs(ang) < 0.5:
            top = WIN_SPRING + math.sqrt(max(0, WIN_HW ** 2 - xw ** 2)) if abs(xw) < WIN_HW else WIN_Y0
            if abs(xw) < WIN_HW + 0.02 and y1 > WIN_Y0 and y0 < top:
                continue
        bulge = rng.uniform(0, 0.03)
        col = jit(mix(C['stone'], C['stone2'], rng.random()), rng, 0.12)
        if rng.random() < 0.12:
            col = jit(C['stoneL'], rng, 0.08)
        w = 2 * R_IN * math.sin((a1 - a0) / 2) - 0.02
        x, _, z = P(am, R_IN + WT / 2 - bulge, 0)
        shell.box(x, (y0 + y1) / 2, z, w, (y1 - y0) - 0.025, WT, col, bev=0.02, ry=-am)
# mortar behind the blocks (closes the gaps) and the dark ceiling
for k in range(COLS):
    a0, a1 = 2 * math.pi * k / COLS, 2 * math.pi * (k + 1) / COLS
    ang = ((a0 + a1) / 2 + math.pi) % (2 * math.pi) - math.pi
    pa, pb = P(a0, R_IN + WT * 0.9, 0), P(a1, R_IN + WT * 0.9, 0)
    if abs(ang) < 0.32:
        # behind the window only above the arch
        shell.quad([(pa[0], WIN_SPRING + WIN_HW + 0.05, pa[2]), (pb[0], WIN_SPRING + WIN_HW + 0.05, pb[2]), (pb[0], H, pb[2]), (pa[0], H, pa[2])], C['mortar'])
        continue
    shell.quad([(pa[0], 0, pa[2]), (pb[0], 0, pb[2]), (pb[0], H, pb[2]), (pa[0], H, pa[2])], C['mortar'])
shell.ring(H, 0, R_IN + WT, lin('#151b33'), seg=72)

# ================================================================= the arched window: voussoirs, jambs, sill
WZ = -(R_IN + 0.02)
VD = WT + 0.12
for side in (-1, 1):
    y = WIN_Y0
    while y < WIN_SPRING:
        hh = min(0.42, WIN_SPRING - y)
        shell.box(side * (WIN_HW + 0.16), y + hh / 2, WZ - VD / 2 + 0.06, 0.3, hh - 0.02, VD, jit(C['stoneL'], rng, 0.06), bev=0.025)
        y += hh
NV = 11
for k in range(NV):
    a0, a1 = math.pi * k / NV, math.pi * (k + 1) / NV
    am = (a0 + a1) / 2
    rr = WIN_HW + 0.16
    x, y = -rr * math.cos(am), WIN_SPRING + rr * math.sin(am)
    with_tilt = Matrix.Translation((x, y, WZ - VD / 2 + 0.06)) @ Matrix.Rotation(math.pi / 2 - am, 4, 'Z')
    old = shell.M
    shell.M = with_tilt
    shell.box(0, 0, 0, 0.3, 2 * rr * math.sin((a1 - a0) / 2) - 0.02, VD, jit(C['stoneL'], rng, 0.06), bev=0.025)
    shell.M = old
shell.box(0, WIN_Y0 - 0.06, WZ - VD / 2 + 0.1, 2 * WIN_HW + 0.7, 0.12, VD + 0.12, jit(C['stoneL'], rng, 0.05), bev=0.03)

# ---- the view: night sky gradient, hills, the orb with its gold ring (unlit)
SKY = [(0.0, '#2b3f93'), (0.35, '#14246a'), (1.0, '#060b24')]
SKY = [(t, lin(c)) for t, c in SKY]
def sky_at(t):
    for (t0, c0), (t1, c1) in zip(SKY, SKY[1:]):
        if t <= t1:
            return mix(c0, c1, (t - t0) / (t1 - t0))
    return SKY[-1][1]
ZS = -R_IN - 3.0
ys = [0.0] + [0.6 * k for k in range(1, 12)]
for ya, yb in zip(ys, ys[1:]):
    ca, cb = sky_at(ya / 6.6), sky_at(yb / 6.6)
    out.quad([(-5, ya, ZS), (5, ya, ZS), (5, yb, ZS), (-5, yb, ZS)], ca, [ca, ca, cb, cb])
r2 = random.Random(5)
for k in range(160):
    x, y = r2.uniform(-4, 4), r2.uniform(1.6, 6.4)
    s = r2.uniform(0.008, 0.022)
    b = r2.uniform(0.5, 1.0)
    out.quad([(x, y - s * 1.4, ZS + 0.05), (x + s, y, ZS + 0.05), (x, y + s * 1.4, ZS + 0.05), (x - s, y, ZS + 0.05)], (b, b, b * 1.05, 1))
x = -5.0
while x < 5:
    w = r2.uniform(0.8, 1.6)
    h = r2.uniform(0.9, 1.5)
    out.ball(x + w / 2, 0.5, ZS + 0.3, w * 0.9, C['hill'], seg=20, sy=h * 1.1 / (w * 0.9), sz=0.05)
    x += w * 0.6
out.box(0, 0.6, ZS + 0.35, 10, 1.2, 0.05, C['hill2'])
ORB = (0, 2.95, -R_IN - 1.6)
# exported centred at its origin (the game moves it to ORB and floats it); the preview puts it there
orbK.M = Matrix.Identity(4) if EXPORT else Matrix.Translation(ORB)
orbK.ball(0, 0, 0, 0.34, C['orb'], seg=24)
orbK.ball(-0.1, 0.1, 0.2, 0.12, C['orb2'], seg=12)
orbK.torus(0, 0, 0, 0.56, 0.018, C['gold'], seg=64, rs=6, rot=Matrix.Rotation(0.25, 3, 'Z') @ Matrix.Rotation(0.35, 3, 'X'))

# ================================================================= stone ledges with candles
for side in (-1, 1):
    for k in range(9):
        a = side * (0.62 + k * 0.06)
        x, _, z = P(a, R_IN - 0.22, 0)
        furn.box(x, 0.45, z, 2 * R_IN * math.sin(0.03) + 0.02, 0.9, 0.5, jit(C['stone2'], rng, 0.06), bev=0.02, ry=-a)
        furn.box(x, 0.93, z, 2 * R_IN * math.sin(0.03) + 0.04, 0.08, 0.58, jit(C['stoneL'], rng, 0.05), bev=0.015, ry=-a)
    for j, (da, hgt, rr) in enumerate(((0.78, 0.2, 0.05), (0.84, 0.13, 0.042), (0.9, 0.09, 0.04))):
        x, _, z = P(side * da, R_IN - 0.28, 0)
        furn.cyl(x, 0.97, z, rr, hgt, jit(C['wax'], rng, 0.03), seg=16)
        glow.cyl(x, 0.97 + hgt, z, 0.006, 0.02, lin('#3a2a1a'), seg=6)
        glow.ball(x, 0.97 + hgt + 0.045, z, 0.018, C['flame'], seg=10, sy=1.8)

# ================================================================= banners on rods with gold emblems
def star_pts(cx, cy, r0, r1, n=4, rot=0.0):
    pts = []
    for i in range(2 * n):
        a = rot + math.pi * i / n
        rr = r1 if i % 2 == 0 else r0
        pts.append((cx + rr * math.sin(a), cy + rr * math.cos(a)))
    return pts
for side, colr, emblem in ((-1, C['bannerB'], 'star'), (1, C['bannerR'], 'sun')):
    a = side * 0.55
    with_rot = Matrix.Translation(P(a, R_IN - 0.08, 0)) @ Matrix.Rotation(-a, 4, 'Y')
    old = furn.M
    furn.M = with_rot
    BW, BTOP, BBOT = 0.62, 3.4, 1.95
    # cloth with a pointed bottom
    pts = [(-BW / 2, BTOP), (BW / 2, BTOP), (BW / 2, BBOT + 0.22), (0, BBOT), (-BW / 2, BBOT + 0.22)]
    furn.quad([(x, y, 0.02) for x, y in reversed(pts)], colr)
    furn.box(0, BTOP + 0.06, 0.03, BW + 0.3, 0.035, 0.035, C['goldD'], bev=0.01)
    for x in (-(BW / 2 + 0.17), BW / 2 + 0.17):
        furn.ball(x, BTOP + 0.06, 0.03, 0.035, C['gold'], seg=10)
    # emblem
    cy = 2.75
    if emblem == 'star':
        e = star_pts(0, cy, 0.06, 0.2, 4)
        e2 = star_pts(0, cy, 0.03, 0.11, 4, math.pi / 4)
        furn.quad([(x, y, 0.03) for x, y in reversed(e)], C['gold'])
        furn.quad([(x, y, 0.032) for x, y in reversed(e2)], C['goldD'])
    else:
        e = star_pts(0, cy, 0.13, 0.22, 12)
        furn.quad([(x, y, 0.03) for x, y in reversed(e)], C['gold'])
        circ = [(0.11 * math.sin(2 * math.pi * i / 24), cy + 0.11 * math.cos(2 * math.pi * i / 24)) for i in range(24)]
        furn.quad([(x, y, 0.033) for x, y in reversed(circ)], C['goldD'])
    furn.M = old

# ================================================================= the table: slate top, wooden rim, pedestal
table.cyl(0, TABLE_Y - 0.04, 0, TABLE_R, 0.04, C['slate'], seg=96)
table.torus(0, TABLE_Y - 0.018, 0, TABLE_R + 0.012, 0.032, C['wood'], seg=96, rs=10)
table.cyl(0, 0.06, 0, 0.12, TABLE_Y - 0.1, C['woodD'], seg=24, r2=0.08)
table.cyl(0, 0.0, 0, 0.42, 0.06, C['woodD'], seg=32, r2=0.36)
for r_ in (0.69, 0.66):
    table.ring(TABLE_Y + 0.0008, r_, r_ + 0.005, C['gold'], seg=128)
# preview only: suit medallions where seats would be (the game draws each player's sign there)
for k, colr in enumerate((C['star'], C['fire'], C['sun'], C['leaf']) if not EXPORT else ()):
    a = k * math.pi / 2
    x, _, z = P(a, 0.675, 0)
    table.cyl(x, TABLE_Y + 0.0006, z, 0.045, 0.002, lin('#0d1530'), seg=32)
    for i in range(8):
        b = 2 * math.pi * i / 8
        table.cyl(x + 0.02 * math.sin(b), TABLE_Y + 0.0026, z + 0.02 * math.cos(b), 0.007, 0.001, colr, seg=8)

# ================================================================= chairs: wood, high panelled backs
def chair(k, M):
    furn = k
    old = furn.M
    furn.M = M
    w, d = 0.46, 0.44
    furn.box(0, 0.47, 0, w, 0.05, d, C['wood'], bev=0.012)
    for x in (-w / 2 + 0.03, w / 2 - 0.03):
        for z in (-d / 2 + 0.03, d / 2 - 0.03):
            furn.box(x, 0.23, z, 0.045, 0.46, 0.045, C['woodD'], bev=0.008)
    # back (away from the table: +z after the rotation)
    for x in (-w / 2 + 0.03, w / 2 - 0.03):
        furn.box(x, 0.88, d / 2 - 0.02, 0.05, 0.8, 0.05, C['woodD'], bev=0.01)
    furn.box(0, 1.28, d / 2 - 0.02, w + 0.02, 0.07, 0.06, C['wood'], bev=0.02)
    furn.box(0, 0.88, d / 2 - 0.01, w - 0.1, 0.62, 0.025, C['woodL'], bev=0.008)
    furn.M = old
if EXPORT:
    chair(chairK, Matrix.Identity(4))
else:
    # my own chair stays out: the camera sits there
    for i in range(1, SEATS):
        a = math.pi + 2 * math.pi * i / SEATS
        chair(furn, Matrix.Translation(P(a, 1.12, 0)) @ Matrix.Rotation(-a + math.pi, 4, 'Y'))

# ================================================================= build and render the preview
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
coll = bpy.context.scene.collection
objs = {k.name: k.obj(coll) for k in (shell, furn, glow, out, table, orbK) + ((chairK,) if EXPORT else ())}

def bake_ao(objs, dist=0.45, strength=0.7):
    """soft contact shadows baked into the vertex colours (Cycles AO), as in livingroom.py"""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 32
    sc.world = sc.world or bpy.data.worlds.new('World')
    sc.world.light_settings.distance = dist
    for o in coll.objects:
        o.hide_render = o not in objs
    mat = bpy.data.materials.new('_bake')
    for o in objs:
        o.data.materials.append(mat)
        ao = o.data.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER')
        o.data.color_attributes.active_color = ao
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    for o in objs:
        me = o.data
        col_, ao = me.color_attributes['Col'], me.color_attributes['AO']
        for a, b in zip(col_.data, ao.data):
            f = round((1.0 - strength * (1.0 - b.color[0])) * 12) / 12
            c = a.color
            a.color = (c[0] * f, c[1] * f, c[2] * f, c[3])
        me.color_attributes.remove(me.color_attributes['AO'])
        me.color_attributes.active_color = me.color_attributes['Col']
        me.materials.clear()
    for o in coll.objects:
        o.hide_render = False

if EXPORT:
    # the room and table bake together (the chair on its own: it moves per seat)
    bake_ao([objs['tw_shell'], objs['tw_furn'], objs['tw_table']])
    bake_ao([objs['tw_chair']], dist=0.2)
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs.values():
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs['tw_shell']
    bpy.ops.export_scene.gltf(filepath=OUT_GLB, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                              export_vertex_color='ACTIVE', export_normals=True)
    print('EXPORTED', OUT_GLB, os.path.getsize(OUT_GLB), {k: len(o.data.vertices) for k, o in objs.items()})
    sys.exit(0)

def vc_mat(name, emit=0.0, rough=0.8, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Col'
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        nt.links.new(attr.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = emit
    return m
objs['tw_shell'].data.materials.append(vc_mat('m_shell', rough=0.92))
objs['tw_furn'].data.materials.append(vc_mat('m_furn', rough=0.6))
objs['tw_table'].data.materials.append(vc_mat('m_table', rough=0.75))
objs['tw_glow'].data.materials.append(vc_mat('m_glow', emit=6.0))
objs['tw_orb'].data.materials.append(vc_mat('m_orb', emit=3.0))
objs['tw_out'].data.materials.append(vc_mat('m_out', emit=1.0))

sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 96
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1600, 900
sc.view_settings.view_transform = 'AgX'
sc.view_settings.exposure = 0.4
sc.world = bpy.data.worlds.new('w')
sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs['Color'].default_value = lin('#0a1030')
sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.35

def B(p):
    """kit (x, y up, z) -> Blender (x, -z, y)"""
    return (p[0], -p[2], p[1])

def light(kind, pos, energy, color, size=0.1, rot=None):
    d = bpy.data.lights.new(kind, kind)
    d.energy = energy
    d.color = color[:3]
    if kind == 'AREA':
        d.size = size
    elif kind in ('POINT', 'SPOT'):
        d.shadow_soft_size = size
    o = bpy.data.objects.new(kind, d)
    o.location = B(pos)
    if rot:
        o.rotation_euler = rot
    coll.objects.link(o)
    return o
warm = (1.0, 0.72, 0.4)
for side in (-1, 1):
    x, _, z = P(side * 0.84, R_IN - 0.4, 0)
    light('POINT', (x, 1.3, z), 70, warm, 0.15)
light('SPOT', (0, 3.6, 0.3), 420, (1.0, 0.9, 0.76), 0.4).data.spot_size = 1.0
light('AREA', (0, 2.6, -R_IN + 0.4), 160, (0.45, 0.6, 1.0), 2.0, rot=(math.radians(-90), 0, 0))
light('POINT', (0, 2.4, 2.6), 60, (0.55, 0.62, 1.0), 1.0)

cam_d = bpy.data.cameras.new('cam')
cam_d.lens = 22
cam = bpy.data.objects.new('cam', cam_d)
coll.objects.link(cam)
cam.location = B((0, 2.1, 2.2))
target = Vector(B((0, 1.3, -1.4)))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.camera = cam
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('RENDERED', OUT)
