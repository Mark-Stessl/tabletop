# Hoppelstumpf kids' playroom, run in Blender (assets/props.blend): the room around the low kids' table
# (assets/hoppel.py) in the same chunky, soft-bevelled style as the other rooms, with baked soft shadows.
# Metres, y up while building, table centred at the origin, floor at y = 0. The local player sits at +z and
# looks towards -z: the window wall with a window seat. Exports client/src/scene/hoppel/models/playroom.glb:
#   pr_shell  floor, walls, ceiling, window, door (receives shadows)
#   pr_furn   rug, window seat, cubby shelf and toys, play tent, beanbag, toy chest, train, lamp cord
#   pr_glass  the window pane (drawn transparent)
#   pr_out    the sunny garden outside (unlit)
#   pr_glow   the paper lantern (unlit, warm)
#   pr_seat   one pouf (white: placed at every player's seat and tinted with the seat colour)
import bpy, bmesh, math, os, random
from mathutils import Matrix, Vector

ROOT = os.path.dirname(bpy.data.filepath)
OUT_GLB = os.path.abspath(os.path.join(ROOT, '..', 'client', 'src', 'scene', 'hoppel', 'models', 'playroom.glb'))
def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))

def jit(c, rng, k=0.08):
    f = 1 + (rng.random() * 2 - 1) * k
    return (c[0] * f, c[1] * f, c[2] * f, 1.0)


# ---------------------------------------------------------------- kit (y up)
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

    def at(self, M):
        kit = self
        class _Ctx:
            def __enter__(s):
                s.old = kit.M
                kit.M = kit.M @ M
            def __exit__(s, *a):
                kit.M = s.old
        return _Ctx()

    def box(self, x, y, z, w, h, d, c, bev=0.0, ry=0.0, seg=1):
        r = bmesh.ops.create_cube(self.bm, size=1, matrix=Matrix.Translation((x, y, z)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Diagonal((w, h, d, 1)))
        vs = r['verts']
        if bev > 0:
            b = min(bev, w * 0.45, h * 0.45, d * 0.45)
            edges = list({e for v in vs for e in v.link_edges})
            res = bmesh.ops.bevel(self.bm, geom=vs + edges, offset=b, segments=seg, affect='EDGES', profile=0.5)
            vs = self._island(res['verts'][0] if res['verts'] else vs[0])
        return self._fin(vs, c)

    def boxr(self, x0, y0, z0, x1, y1, z1, c, bev=0.0, seg=1):
        return self.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), c, bev, 0, seg)

    def quad(self, pts, c, cols=None):
        vs = [self.bm.verts.new(Vector(p)) for p in pts]
        self.bm.faces.new(vs)
        if cols:
            cmap = dict(zip(vs, cols))
            return self._fin(vs, c, lambda v: cmap[v])
        return self._fin(vs, c)

    def cyl(self, x, y, z, r, h, c, seg=12, r2=None, caps=True):
        res = bmesh.ops.create_cone(self.bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h,
                                    matrix=Matrix.Translation((x, y + h / 2, z)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
        return self._fin(res['verts'], c)

    def ball(self, x, y, z, r, c, seg=10, sy=1.0, sx=1.0, sz=1.0):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(5, seg // 2), radius=r,
                                        matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)))
        return self._fin(res['verts'], c)

    def disc(self, x, y, z, r0, r1, c, seg=64):
        """flat ring (r0 = 0: a disc) facing up"""
        vs = []
        for k in range(seg):
            a0, a1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg
            p = [(x + r1 * math.cos(a0), y, z + r1 * math.sin(a0)), (x + r1 * math.cos(a1), y, z + r1 * math.sin(a1)),
                 (x + r0 * math.cos(a1), y, z + r0 * math.sin(a1)), (x + r0 * math.cos(a0), y, z + r0 * math.sin(a0))]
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

def Ry(a):
    return Matrix.Rotation(a, 4, 'Y')

def Tr(x, y, z):
    return Matrix.Translation((x, y, z))

def frame(p, d):
    """a matrix at p whose local y runs along d and local z faces as far up as it can"""
    y = d.normalized()
    x = y.cross(Vector((0, 1, 0)))
    x = x.normalized() if x.length > 1e-4 else Vector((1, 0, 0))
    z = x.cross(y)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = p
    return m

def slump(verts, y0, top_dent=0.0, cx=0.0, cz=0.0):
    """flatten the underside of a soft ball so it rests on the floor, and press a dent into its top"""
    ymin = min(v.co.y for v in verts)
    ymax = max(v.co.y for v in verts)
    for v in verts:
        if v.co.y < y0:
            v.co.y = y0 * ((v.co.y - ymin) / (y0 - ymin)) ** 1.8
        if top_dent:
            d = math.hypot(v.co.x - cx, v.co.z - cz)
            v.co.y -= top_dent * math.exp(-(d / 0.14) ** 2) * max(0.0, (v.co.y - y0) / (ymax - y0))

C = {k: lin(v) for k, v in dict(
    maple='#d8b384', underlay='#5a3f28', mint='#bfe0cf', mint2='#a9d3bf', cream='#f7efe0', paper='#fbf3dc', paper2='#f5e6c4',
    rail='#ffffff', peach='#f6b99a', pink='#f2a7b8', sky='#9fd0ea', sun='#f6d26b', coral='#ee7a63', lilac='#b8a6dc',
    sage='#9cbf8a', navy='#3d4f7c', wood='#c8955f', wood2='#a8743f', white='#fbfaf6', red='#e0574a', blue='#4f86c6',
    yellow='#f4c84a', green='#5fae6b', orange='#f08a3c', purple='#8e6cc4', teal='#3ba7a0', brown='#8a5a36', black='#2a2626',
    canvas='#f1e4c8', stripe='#e9a3a3', glowc='#ffe3b0', leaf='#5f9c4d', leaf2='#7cb35c', glass='#ffffff', frame='#f7efe0',
).items()}

HW, HD, H = 2.6, 2.3, 2.5
WAINS = 0.9
WIN = dict(cx=0.0, w=1.6, y0=0.62, y1=2.05)
DOOR = dict(x=1.5, w=0.85, h=2.0)
rng = random.Random(21)
shell, furn, glass, out, glow = Kit('pr_shell'), Kit('pr_furn'), Kit('pr_glass'), Kit('pr_out'), Kit('pr_glow')
seat_k = Kit('pr_seat')

# ================================================================= shell
shell.boxr(-HW - 0.05, -0.03, -HD - 0.05, HW + 0.05, -0.015, HD + 0.05, C['underlay'])
PW = 0.14
for i in range(round(2 * HW / PW)):
    x0 = -HW + i * PW
    z = -HD + rng.uniform(0, 0.4)
    zs = sorted(set([-HD, HD] + [z + k * rng.uniform(0.9, 1.3) for k in range(5) if z + k * 1.1 < HD - 0.2]))
    for a, b in zip(zs, zs[1:]):
        n = max(1, int((b - a) / 0.3))
        col = jit(C['maple'], rng, 0.1)
        for k in range(n):
            za = a + (b - a) * k / n + (0.003 if k == 0 else 0)
            zb = a + (b - a) * (k + 1) / n - (0.003 if k == n - 1 else 0)
            shell.boxr(x0 + 0.003, -0.02, za, x0 + PW - 0.003, 0, zb, col)

def wall(axis, sign, holes):
    """painted mint panelling below a white rail, cream wallpaper with soft stripes above"""
    L = HW if axis == 'z' else HD
    def P(u, y, off=0.0):
        if axis == 'z':
            return (u, y, sign * (HD + off))
        return (sign * (HW + off), y, u)
    us = sorted(set([-L, L] + [-L + 2 * L * k / 24 for k in range(1, 24)] + [h[0] for h in holes] + [h[1] for h in holes]))
    ys = sorted(set([-0.035, 0, 0.1, WAINS, WAINS + 0.05, 1.6, 2.2, H - 0.08, H] + [h[2] for h in holes] + [h[3] for h in holes]))
    for ua, ub in zip(us, us[1:]):
        stripe = int((ua + L) / (2 * L / 24)) % 2
        for ya, yb in zip(ys, ys[1:]):
            if any(h[0] - 1e-6 <= ua and ub <= h[1] + 1e-6 and h[2] - 1e-6 <= ya and yb <= h[3] + 1e-6 for h in holes):
                continue
            c = C['mint'] if yb <= WAINS + 1e-6 else C['rail'] if yb <= WAINS + 0.05 + 1e-6 else (C['paper'] if stripe else C['paper2'])
            pts = [P(ua, ya), P(ub, ya), P(ub, yb), P(ua, yb)]
            if (axis == 'z') == (sign > 0):
                pts = pts[::-1]
            shell.quad(pts, jit(c, rng, 0.012))
    # skirting and the rail
    for (y0, y1, c, d) in ((-0.008, 0.1, C['white'], 0.016), (WAINS, WAINS + 0.035, C['rail'], 0.025)):
        segs = [(-L, L)]
        for h in holes:
            if h[2] < y1 and h[3] > y0:
                segs = [s for sg in segs for s in ((sg[0], min(sg[1], h[0])), (max(sg[0], h[1]), sg[1])) if s[1] - s[0] > 0.01]
        for u0, u1 in segs:
            p0, p1 = P(u0, y0, -d), P(u1, y1, 0)
            shell.boxr(min(p0[0], p1[0]), y0, min(p0[2], p1[2]), max(p0[0], p1[0]), y1, max(p0[2], p1[2]), c, bev=0.006)
    # mint panel mouldings
    n = int(2 * L / 0.6)
    for k in range(n):
        u0 = -L + 2 * L * k / n + 0.07
        u1 = -L + 2 * L * (k + 1) / n - 0.07
        if any(not (u1 < h[0] or u0 > h[1]) and h[2] < WAINS for h in holes):
            continue
        p0, p1 = P(u0, 0.2, -0.01), P(u1, WAINS - 0.1, 0)
        shell.boxr(min(p0[0], p1[0]), 0.2, min(p0[2], p1[2]), max(p0[0], p1[0]), WAINS - 0.1, max(p0[2], p1[2]), C['mint2'], bev=0.005)

wx0, wx1 = WIN['cx'] - WIN['w'] / 2, WIN['cx'] + WIN['w'] / 2
wall('z', -1, [(wx0, wx1, WIN['y0'], WIN['y1'])])
wall('z', 1, [(DOOR['x'] - DOOR['w'] / 2, DOOR['x'] + DOOR['w'] / 2, 0, DOOR['h'])])
wall('x', -1, [])
wall('x', 1, [])
for i in range(10):
    for j in range(8):
        xa, xb = -HW + 2 * HW * i / 10, -HW + 2 * HW * (i + 1) / 10
        za, zb = -HD + 2 * HD * j / 8, -HD + 2 * HD * (j + 1) / 8
        shell.quad([(xa, H, za), (xa, H, zb), (xb, H, zb), (xb, H, za)], jit(C['cream'], rng, 0.008))

# window: white frame with mullions, a deep window seat with cushions, peach curtains
WT = 0.14
y0, y1 = WIN['y0'], WIN['y1']
for (a, b, c_, d) in ((wx0, wx1, y1 - 0.01, y1), (wx0, wx0 + 0.01, y0, y1), (wx1 - 0.01, wx1, y0, y1)):
    shell.boxr(a, c_, -HD - WT, b, d, -HD, C['white'])
fz = -HD - WT * 0.5
for (a, b, c_, d) in ((wx0, wx1, y0, y0 + 0.05), (wx0, wx1, y1 - 0.05, y1), (wx0, wx0 + 0.05, y0, y1), (wx1 - 0.05, wx1, y0, y1),
                      (-0.02, 0.02, y0, y1), (wx0, wx1, y0 + (y1 - y0) * 0.68 - 0.02, y0 + (y1 - y0) * 0.68 + 0.02)):
    shell.boxr(a, c_, fz - 0.025, b, d, fz + 0.025, C['white'], bev=0.006)
glass.quad([(wx0, y0, fz - 0.03), (wx1, y0, fz - 0.03), (wx1, y1, fz - 0.03), (wx0, y1, fz - 0.03)], C['glass'])
for (a, b, c_, d) in ((wx0 - 0.07, wx0, y0, y1 + 0.07), (wx1, wx1 + 0.07, y0, y1 + 0.07), (wx0 - 0.07, wx1 + 0.07, y1, y1 + 0.07)):
    shell.boxr(a, c_, -HD, b, d, -HD + 0.018, C['white'], bev=0.006)
# window seat box with drawers, a cushion, pillows
furn.boxr(wx0 - 0.25, 0, -HD, wx1 + 0.25, y0 - 0.06, -HD + 0.48, C['white'], bev=0.01)
for k in range(3):
    x = wx0 - 0.25 + (wx1 - wx0 + 0.5) * (k + 0.5) / 3
    furn.box(x, (y0 - 0.06) / 2, -HD + 0.485, (wx1 - wx0 + 0.5) / 3 - 0.06, y0 - 0.2, 0.012, C['mint2'], bev=0.006)
    furn.ball(x, (y0 - 0.06) / 2 + 0.08, -HD + 0.5, 0.022, C['sun'], seg=8)
furn.box(0, y0 - 0.02, -HD + 0.25, wx1 - wx0 + 0.44, 0.09, 0.44, C['coral'], bev=0.04, seg=3)
for k, c in enumerate(('sky', 'sun', 'lilac')):
    furn.box(-0.6 + k * 0.55, y0 + 0.16, -HD + 0.12, 0.38, 0.3, 0.12, C[c], bev=0.07, seg=3, ry=rng.uniform(-0.2, 0.2))
# the curtains, drawn almost shut: just a narrow gap of daylight in the middle
for s in (-1, 1):
    xa, xb = (wx0 - 0.3, -0.07) if s < 0 else (0.07, wx1 + 0.3)
    n = int((xb - xa) / 0.045)
    for k in range(n):
        x = xa + (xb - xa) * (k + 0.5) / n
        furn.box(x, (y0 + 0.03 + y1 + 0.22) / 2, -HD + 0.075 + (k % 2) * 0.022, (xb - xa) / n + 0.022, y1 + 0.22 - y0 - 0.03, 0.03,
                 jit(C['peach'], rng, 0.035), bev=0.012, seg=2)
with furn.at(Tr(0, y1 + 0.22, -HD + 0.07) @ Matrix.Rotation(math.pi / 2, 4, 'Z')):
    furn.cyl(0, -(WIN['w'] / 2 + 0.4), 0, 0.014, WIN['w'] + 0.8, C['wood'], seg=8)

# bunting across the far wall
pts = [(-HW + 0.2 + (2 * HW - 0.4) * t / 20, 2.25 - 0.18 * math.sin(math.pi * ((t / 10) % 1)), -HD + 0.03) for t in range(21)]
for a, b in zip(pts, pts[1:]):
    va, vb = Vector(a), Vector(b)
    d = vb - va
    with furn.at(Tr(*((va + vb) / 2)) @ Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z')):
        furn.box(0, 0, 0, d.length, 0.006, 0.006, C['white'])
FLAG = ['coral', 'sun', 'sky', 'sage', 'lilac', 'peach']
for k, p in enumerate(pts[:-1]):
    q = Vector(pts[k + 1])
    m = (Vector(p) + q) / 2
    furn.quad([(m.x - 0.07, m.y, m.z + 0.004), (m.x + 0.07, m.y, m.z + 0.004), (m.x, m.y - 0.15, m.z + 0.004)][::-1], C[FLAG[k % 6]])

# door behind the player
dx0, dx1 = DOOR['x'] - DOOR['w'] / 2, DOOR['x'] + DOOR['w'] / 2
shell.boxr(dx0, 0, HD, dx1, DOOR['h'], HD + 0.05, C['sky'], bev=0.01)
for j in range(2):
    shell.box(DOOR['x'], 0.55 + j * 0.85, HD - 0.004, DOOR['w'] - 0.2, 0.7, 0.02, lin('#8cc4e0'), bev=0.01)
shell.ball(dx0 + 0.08, 1.0, HD - 0.03, 0.03, C['sun'], seg=8)
for (a, b, c_, d) in ((dx0 - 0.07, dx0 + 0.018, -0.01, DOOR['h'] + 0.07), (dx1 - 0.018, dx1 + 0.07, -0.01, DOOR['h'] + 0.07), (dx0 - 0.07, dx1 + 0.07, DOOR['h'] - 0.018, DOOR['h'] + 0.07)):
    shell.boxr(a, c_, HD - 0.02, b, d, HD, C['white'], bev=0.006)
shell.boxr(dx0, -0.012, HD - 0.03, dx1, 0.008, HD + 0.03, C['white'], bev=0.003)          # the threshold
shell.boxr(dx0 - 0.08, -0.03, HD + 0.05, dx1 + 0.08, DOOR['h'] + 0.08, HD + 0.07, lin('#2a2320'))   # nothing shows round the door

# ================================================================= rug: a soft round rug in sage, cream and peach rings
furn.cyl(0, 0.0, 0, 1.45, 0.012, C['sage'], seg=72)
for (r0, r1, c) in ((1.3, 1.36, C['cream']), (1.05, 1.12, C['peach']), (0.7, 0.76, C['cream'])):
    furn.disc(0, 0.0135, 0, r0, r1, c, seg=72)
for k in range(24):
    a = 2 * math.pi * k / 24
    furn.ball(math.cos(a) * 1.45, 0.01, math.sin(a) * 1.45, 0.025, C['cream'], seg=8, sy=0.4)

# ================================================================= left wall: cubby shelf with bins and toys, books and drawings above
CB = dict(z0=-1.3, z1=0.4, d=0.36, h=0.72)
with furn.at(Tr(-HW + 0.03 + CB['d'] / 2, 0, (CB['z0'] + CB['z1']) / 2) @ Ry(math.pi / 2)):
    L = CB['z1'] - CB['z0']
    furn.box(0, CB['h'] / 2, 0, L, CB['h'], CB['d'], C['white'], bev=0.01)
    cols, rows = 4, 2
    cw, chh = (L - 0.05) / cols, (CB['h'] - 0.05) / rows
    for i in range(cols):
        for j in range(rows):
            x = -L / 2 + 0.025 + cw * (i + 0.5)
            y = 0.025 + chh * (j + 0.5)
            furn.box(x, y, 0.03, cw - 0.03, chh - 0.03, CB['d'] - 0.02, lin('#ece6da'))   # the cubby's back (darker)
            if (i + j) % 2 == 0:
                bc = C[['coral', 'sky', 'sun', 'sage', 'lilac', 'peach'][(i * 2 + j) % 6]]
                furn.box(x, y - chh * 0.12, CB['d'] / 2 - 0.12, cw - 0.06, chh * 0.7, 0.22, bc, bev=0.02, seg=2)
                furn.box(x, y + chh * 0.18, CB['d'] / 2 - 0.005, 0.08, 0.025, 0.012, C['white'], bev=0.006)
            else:
                # toys on the open shelves: blocks, a ball, a little bear
                for b in range(3):
                    furn.box(x - 0.08 + b * 0.075, y - chh / 2 + 0.05, 0.05, 0.06, 0.06, 0.06, C[['red', 'blue', 'yellow'][b]], bev=0.008, ry=rng.uniform(-0.3, 0.3))
                furn.box(x, y - chh / 2 + 0.11, 0.05, 0.06, 0.06, 0.06, C['green'], bev=0.008, ry=0.5)
    # on top: a sitting teddy with a bow tie, a stack of books, a cup of crayons
    BR, BR2, PAD = lin('#b07445'), lin('#9a6238'), lin('#ecd2aa')
    with furn.at(Tr(-L / 2 + 0.3, CB['h'], 0) @ Ry(0.25) @ Matrix.Scale(1.3, 4)):
        furn.ball(0, 0.075, 0, 0.07, BR, seg=18, sy=1.12, sz=0.92)                 # body
        furn.ball(0, 0.07, 0.04, 0.045, PAD, seg=14, sz=0.55)                       # tummy
        furn.ball(0, 0.19, 0.005, 0.058, BR, seg=18)                                # head
        furn.ball(0, 0.177, 0.05, 0.027, PAD, seg=12, sz=0.85, sy=0.85)             # snout
        furn.ball(0, 0.186, 0.075, 0.0095, C['black'], seg=8, sy=0.8)               # nose
        for s in (-1, 1):
            furn.ball(s * 0.022, 0.205, 0.05, 0.0075, C['black'], seg=8)            # eyes
            furn.ball(s * 0.022 + 0.003, 0.208, 0.056, 0.0022, C['white'], seg=6)   # eye shine
            furn.ball(s * 0.046, 0.238, -0.002, 0.022, BR, seg=12, sz=0.6)          # ears
            furn.ball(s * 0.046, 0.236, 0.008, 0.013, PAD, seg=10, sz=0.35)
            furn.ball(s * 0.068, 0.095, 0.022, 0.024, BR2, seg=12, sy=1.7)          # arms
            furn.ball(s * 0.042, 0.026, 0.05, 0.03, BR, seg=12, sz=1.5)             # legs
            furn.ball(s * 0.042, 0.026, 0.093, 0.019, PAD, seg=10, sz=0.35)         # foot pads
            furn.box(s * 0.016, 0.14, 0.047, 0.026, 0.024, 0.01, C['coral'], bev=0.004, ry=0)  # bow tie
        furn.ball(0, 0.14, 0.052, 0.008, C['red'], seg=8)
    for k in range(5):
        furn.box(0.15, CB['h'] + 0.02 + k * 0.035, 0.0, 0.26 - k * 0.012, 0.03, 0.2, C[['coral', 'navy', 'sun', 'teal', 'lilac'][k]], bev=0.005, ry=rng.uniform(-0.2, 0.2))
    # the crayon cup: an open tin with a stripe, crayons with paper wrappers and pointed tips
    cx_ = L / 2 - 0.18
    furn.cyl(cx_, CB['h'], 0, 0.045, 0.004, C['sky'], seg=20)
    furn.cyl(cx_, CB['h'], 0, 0.045, 0.1, C['sky'], seg=20, caps=False)
    furn.cyl(cx_, CB['h'] + 0.004, 0, 0.041, 0.096, lin('#7fb6d6'), seg=20, caps=False)   # inside
    furn.cyl(cx_, CB['h'] + 0.035, 0, 0.0462, 0.03, C['sun'], seg=20, caps=False)          # a painted band
    furn.disc(cx_, CB['h'] + 0.1, 0, 0.041, 0.045, C['white'], seg=20)                     # rim
    CRAY = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'teal', 'coral']
    for k in range(8):
        a = k * 2.39996
        rr = 0.012 + 0.018 * ((k * 7) % 5) / 4
        base = Vector((cx_ + math.cos(a) * rr, CB['h'] + 0.006, math.sin(a) * rr))
        d = Vector((math.cos(a) * 0.18, 1, math.sin(a) * 0.18)).normalized()
        ln = 0.115 + 0.012 * ((k * 3) % 4)
        with furn.at(Tr(*base) @ Vector((0, 1, 0)).rotation_difference(d).to_matrix().to_4x4()):
            col = C[CRAY[k]]
            furn.cyl(0, 0, 0, 0.0055, ln, col, seg=8)
            furn.cyl(0, ln * 0.35, 0, 0.0058, ln * 0.45, mix(col, C['white'], 0.35), seg=8, caps=False)   # wrapper
            furn.cyl(0, ln, 0, 0.0055, 0.014, col, seg=8, r2=0.0012)                                       # tip
# kids' drawings pinned above the shelf (flat shapes on paper, slightly askew, with tape)
LAYER = [0]
def P2(pts, d, c, z=None):
    # each shape clearly in front of the last, so overlapping shapes never fight (a shape made of pieces shares one)
    if z is None:
        LAYER[0] += 1
        z = 0.0006 + LAYER[0] * 0.0004
    furn.quad([(x, y, z) for x, y in pts], c)
def circ(cx, cy, r, d, c, n=18, sx=1.0):
    P2([(cx + math.cos(2 * math.pi * k / n) * r * sx, cy + math.sin(2 * math.pi * k / n) * r) for k in range(n)], d, c)
def stroke(x0, y0, x1, y1, w, d, c):
    dx, dy = x1 - x0, y1 - y0
    l = math.hypot(dx, dy) or 1
    nx, ny = -dy / l * w / 2, dx / l * w / 2
    P2([(x0 + nx, y0 + ny), (x0 - nx, y0 - ny), (x1 - nx, y1 - ny), (x1 + nx, y1 + ny)], d, c)
def arc(cx, cy, r0, r1, a0, a1, d, c, n=20):
    LAYER[0] += 1
    z = 0.0006 + LAYER[0] * 0.0004
    for k in range(n):
        u0, u1 = a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n
        P2([(cx + math.cos(u0) * r1, cy + math.sin(u0) * r1), (cx + math.cos(u0) * r0, cy + math.sin(u0) * r0),
            (cx + math.cos(u1) * r0, cy + math.sin(u1) * r0), (cx + math.cos(u1) * r1, cy + math.sin(u1) * r1)][::-1], d, c, z)
def paper(w, h, c):
    LAYER[0] = 0
    furn.box(0, 0, -0.001, w, h, 0.002, c)
    for s in (-1, 1):
        with furn.at(Tr(s * (w / 2 - 0.02), h / 2 - 0.005, 0.0062) @ Matrix.Rotation(s * -0.6, 4, 'Z')):
            furn.box(0, 0, 0, 0.06, 0.018, 0.0015, lin('#f3e6b0'))

D1, D2, D3 = 0.0006, 0.0012, 0.0018
# 1: a rainbow over green hills, the sun with rays
with furn.at(Tr(-HW + 0.012, 1.36, -1.12) @ Ry(math.pi / 2) @ Matrix.Rotation(0.04, 4, 'Z')):
    w, h = 0.36, 0.27
    paper(w, h, C['white'])
    P2([(-w / 2 + 0.01, -h / 2 + 0.01), (w / 2 - 0.01, -h / 2 + 0.01), (w / 2 - 0.01, h / 2 - 0.01), (-w / 2 + 0.01, h / 2 - 0.01)][::1], D1, lin('#d6ecf7'))
    for k, c in enumerate(('red', 'orange', 'yellow', 'green', 'blue', 'purple')):
        arc(-0.03, -0.1, 0.075 + k * 0.012, 0.087 + k * 0.012, 0.0, math.pi, D2, C[c])
    hills = [(-w / 2 + 0.01, -h / 2 + 0.01)] + [(-w / 2 + 0.01 + (w - 0.02) * t / 16, -0.075 + 0.025 * math.sin(t * 0.9)) for t in range(17)] + [(w / 2 - 0.01, -h / 2 + 0.01)]
    P2(hills[::-1], D3, lin('#7cc35a'))
    circ(0.12, 0.075, 0.03, D2, C['sun'])
    for k in range(9):
        a = 2 * math.pi * k / 9
        stroke(0.12 + math.cos(a) * 0.038, 0.075 + math.sin(a) * 0.038, 0.12 + math.cos(a) * 0.055, 0.075 + math.sin(a) * 0.055, 0.005, D2, C['orange'])
    for x in (-0.12, 0.1):
        stroke(x, -0.1, x, -0.075, 0.003, D3 + 0.0004, C['green'])
        circ(x, -0.07, 0.009, D3 + 0.0006, C['coral'], n=10)
        circ(x, -0.07, 0.004, D3 + 0.0009, C['sun'], n=8)
# 2: a rabbit and a golden acorn (our game!)
with furn.at(Tr(-HW + 0.012, 1.47, -0.6) @ Ry(math.pi / 2) @ Matrix.Rotation(-0.05, 4, 'Z')):
    w, h = 0.29, 0.35
    paper(w, h, lin('#fff4d8'))
    P2([(-w / 2 + 0.01, -h / 2 + 0.01), (w / 2 - 0.01, -h / 2 + 0.01), (w / 2 - 0.01, -0.09), (-w / 2 + 0.01, -0.09)], D1, lin('#8fd06a'))
    bx, by = -0.04, -0.03
    circ(bx, by, 0.06, D2, C['white'], sx=1.1)
    circ(bx + 0.045, by + 0.07, 0.04, D2, C['white'])
    for s in (-1, 1):
        circ(bx + 0.045 + s * 0.017, by + 0.15, 0.016, D2, C['white'], sx=1, n=14)
        P2([(bx + 0.045 + s * 0.017 + 0.016 * math.cos(2 * math.pi * k / 14), by + 0.135 + 0.05 * (0.5 + 0.5 * math.sin(2 * math.pi * k / 14))) for k in range(14)], D2, C['white'])
        P2([(bx + 0.045 + s * 0.017 + 0.007 * math.cos(2 * math.pi * k / 12), by + 0.14 + 0.035 * (0.5 + 0.5 * math.sin(2 * math.pi * k / 12))) for k in range(12)], D3, C['pink'])
    circ(bx + 0.062, by + 0.078, 0.006, D3, C['black'], n=8)
    circ(bx + 0.082, by + 0.063, 0.006, D3, C['pink'], n=8)
    circ(bx - 0.065, by - 0.01, 0.018, D3, C['white'], n=12)
    ax, ay = 0.085, -0.05
    P2([(ax + 0.035 * math.cos(a), ay + 0.045 * math.sin(a)) for a in [math.pi + math.pi * k / 12 for k in range(13)]], D2, C['sun'])
    P2([(ax - 0.04, ay), (ax + 0.04, ay), (ax + 0.035, ay + 0.022), (ax - 0.035, ay + 0.022)], D3, C['brown'])
    stroke(ax, ay + 0.022, ax + 0.005, ay + 0.04, 0.006, D3, C['brown'])
    circ(0.075, 0.13, 0.018, D2, C['red'], n=14)   # a heart: two circles and a point
    circ(0.1, 0.13, 0.018, D2, C['red'], n=14)
    P2([(0.0875, 0.09), (0.116, 0.124), (0.059, 0.124)], D2, C['red'])
# 3: a house, a tree and the family
with furn.at(Tr(-HW + 0.012, 1.33, -0.08) @ Ry(math.pi / 2) @ Matrix.Rotation(0.03, 4, 'Z')):
    w, h = 0.36, 0.27
    paper(w, h, C['white'])
    P2([(-w / 2 + 0.01, -h / 2 + 0.01), (w / 2 - 0.01, -h / 2 + 0.01), (w / 2 - 0.01, -0.1), (-w / 2 + 0.01, -0.1)], D1, lin('#8fd06a'))
    P2([(-0.12, -0.1), (-0.02, -0.1), (-0.02, -0.01), (-0.12, -0.01)], D2, C['sun'])
    P2([(-0.135, -0.01), (-0.005, -0.01), (-0.07, 0.06)], D2, C['red'])
    P2([(-0.08, -0.1), (-0.055, -0.1), (-0.055, -0.055), (-0.08, -0.055)], D3, C['blue'])
    P2([(-0.11, -0.045), (-0.09, -0.045), (-0.09, -0.025), (-0.11, -0.025)], D3, C['sky'])
    stroke(0.12, -0.1, 0.12, -0.02, 0.014, D2, C['brown'])
    circ(0.12, 0.02, 0.045, D2, lin('#4f9a45'))
    for k in range(4):
        circ(0.105 + 0.012 * k, 0.01 + 0.01 * (k % 2), 0.005, D3, C['red'], n=8)
    for k, (fx, fh, fc) in enumerate(((0.02, 0.07, 'navy'), (0.05, 0.06, 'coral'), (0.075, 0.04, 'teal'))):
        stroke(fx, -0.11 + fh * 0.4, fx, -0.11 + fh * 0.8, 0.004, D2, C[fc])
        stroke(fx, -0.11 + fh * 0.4, fx - 0.01, -0.11, 0.0035, D2, C[fc])
        stroke(fx, -0.11 + fh * 0.4, fx + 0.01, -0.11, 0.0035, D2, C[fc])
        stroke(fx - 0.014, -0.11 + fh * 0.7, fx + 0.014, -0.11 + fh * 0.7, 0.0035, D2, C[fc])
        circ(fx, -0.11 + fh * 0.8 + 0.009, 0.009, D2, C['peach'], n=10)
    circ(w / 2 - 0.025, h / 2 - 0.025, 0.035, D2, C['sun'])

# ================================================================= right wall: play tent, beanbag, toy chest
TX, TZ = 1.75, -1.15
poles = []
for k in range(5):
    a = 2 * math.pi * k / 5 + 0.3
    poles.append((TX + math.cos(a) * 0.55, TZ + math.sin(a) * 0.55))
apex = Vector((TX, 1.75, TZ))
for k, (px, pz) in enumerate(poles):
    q = Vector((px, 0, pz))
    nxt = Vector((poles[(k + 1) % 5][0], 0, poles[(k + 1) % 5][1]))
    top_a, top_b = q.lerp(apex, 0.9), nxt.lerp(apex, 0.9)
    if k != 3:  # the door flap side stays open
        c = C['canvas'] if k % 2 else C['stripe']
        furn.quad([tuple(q), tuple(nxt), tuple(top_b), tuple(top_a)], c)
        furn.quad([tuple(top_a), tuple(top_b), tuple(nxt), tuple(q)], c)
    d = (apex - q)
    tip = q + d * 1.12
    with furn.at(Tr(*q) @ (Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix().to_4x4())):
        furn.cyl(0, 0, 0, 0.012, d.length * 1.12, C['wood'], seg=6)
# bunting on the tent's open side, cushions inside
furn.cyl(TX, 0, TZ, 0.34, 0.07, C['lilac'], seg=28)
furn.ball(TX, 0.07, TZ, 0.33, C['lilac'], seg=24, sy=0.12)
furn.box(TX + 0.1, 0.18, TZ - 0.1, 0.3, 0.22, 0.1, C['sun'], bev=0.07, seg=3, ry=0.5)
# beanbag in front of the tent
bv = furn.ball(1.55, 0.2, -0.15, 0.36, C['coral'], seg=28, sy=0.6)
slump(bv, 0.1, top_dent=0.05, cx=1.55, cz=-0.15)
# toy chest under the drawings on the right wall: painted planks, white trim, rope handles; the lid hinged at the
# back and leaning open against the wall, toys heaped inside
CHW, CHD, CHH, TH_ = 0.8, 0.42, 0.42, 0.024
SKY2 = lin('#7fb3d3')
with furn.at(Tr(HW - 0.25, 0, 0.75) @ Ry(-math.pi / 2)):
    furn.box(0, 0.03, 0, CHW, 0.04, CHD, SKY2, bev=0.008)                                   # bottom
    for sx in (-1, 1):
        furn.box(sx * (CHW / 2 - TH_ / 2), CHH / 2, 0, TH_, CHH, CHD, C['sky'], bev=0.006)   # ends
    for sz in (-1, 1):
        furn.box(0, CHH / 2, sz * (CHD / 2 - TH_ / 2), CHW - 2 * TH_ + 0.002, CHH, TH_, C['sky'], bev=0.006)   # front, back
    # plank lines and trim on the front
    for j in range(1, 4):
        furn.box(0, CHH * j / 4, CHD / 2 + 0.0005, CHW - 0.06, 0.006, 0.002, SKY2)
    for sx in (-1, 1):
        furn.box(sx * (CHW / 2 - 0.02), CHH / 2, CHD / 2 + 0.002, 0.04, CHH, 0.006, C['white'], bev=0.003)
        # rope handles on the ends
        with furn.at(Tr(sx * (CHW / 2 + 0.012), CHH * 0.62, 0) @ Matrix.Rotation(math.pi / 2, 4, 'Y')):
            for k in range(9):
                a = math.pi * k / 8
                furn.ball(math.cos(a) * 0.05, -math.sin(a) * 0.03, 0, 0.009, lin('#d9c08a'), seg=8)
    furn.box(0, CHH + 0.004, CHD / 2 - TH_ / 2, CHW + 0.01, 0.008, TH_ + 0.01, C['white'], bev=0.003)   # rim trim
    furn.box(0, CHH + 0.004, -CHD / 2 + TH_ / 2, CHW + 0.01, 0.008, TH_ + 0.01, C['white'], bev=0.003)
    # a painted star on the front
    # a painted star on the front: triangles round its middle, well clear of the planks
    star = [(math.cos(math.pi / 2 + k * math.pi / 5) * (0.06 if k % 2 == 0 else 0.026), CHH * 0.5 + math.sin(math.pi / 2 + k * math.pi / 5) * (0.06 if k % 2 == 0 else 0.026)) for k in range(10)]
    for k in range(10):
        a, b = star[k], star[(k + 1) % 10]
        furn.quad([(0, CHH * 0.5, CHD / 2 + 0.005), (a[0], a[1], CHD / 2 + 0.005), (b[0], b[1], CHD / 2 + 0.005)], C['sun'])
    # inside: dark floor raised under the heap, toys poking out
    furn.box(0, 0.26, 0, CHW - 2 * TH_, 0.01, CHD - 2 * TH_, lin('#5f86a0'))
    furn.ball(-0.2, 0.33, -0.03, 0.095, C['red'], seg=18)
    furn.box(0.14, 0.33, 0.04, 0.12, 0.12, 0.12, C['yellow'], bev=0.012, seg=2, ry=0.4)
    with furn.at(Tr(0.02, 0.27, -0.05) @ Matrix.Rotation(0.5, 4, 'Z')):
        furn.cyl(0, 0, 0, 0.016, 0.3, C['green'], seg=10)
        furn.ball(0, 0.3, 0, 0.026, C['green'], seg=10)
    furn.cyl(0.28, 0.27, -0.06, 0.06, 0.09, C['coral'], seg=16)
    furn.disc(0.28, 0.361, -0.06, 0.0, 0.06, C['white'], seg=16)
    furn.box(-0.05, 0.3, 0.1, 0.16, 0.05, 0.1, C['lilac'], bev=0.012, ry=-0.3)
    # the lid: hinged on the back edge, opened past upright so it leans on the wall
    with furn.at(Tr(0, CHH + 0.008, -CHD / 2) @ Matrix.Rotation(-1.6, 4, 'X')):
        furn.box(0, 0.012, CHD / 2 + 0.005, CHW + 0.02, 0.024, CHD + 0.02, C['sky'], bev=0.008, seg=2)
        furn.box(0, -0.001, CHD / 2 + 0.005, CHW - 0.05, 0.004, CHD - 0.05, SKY2)
        for sx in (-1, 1):
            furn.cyl(sx * 0.25, -0.004, 0, 0.008, 0.008, lin('#b9b9b9'), seg=8)

# a racing-car bed in the corner by the door: red body with a swoopy side, black wheels with yellow rims,
# headlights, a spoiler shelf at the head end, mattress, blanket, pillow and a plush bunny
BX, BZ, BL, BW = -1.7, 1.78, 1.7, 0.95
REDC, RED2 = lin('#d8362e'), lin('#b82a24')
def slab(poly, z0, z1, c):
    a = [furn.bm.verts.new(Vector((x, y, z0))) for x, y in poly]
    b = [furn.bm.verts.new(Vector((x, y, z1))) for x, y in poly]
    furn.bm.faces.new(b)
    furn.bm.faces.new(list(reversed(a)))
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        furn.bm.faces.new((a[i], a[j], b[j], b[i]))
    furn._fin(a + b, c)
SIDE = [(-0.85, 0.05), (0.85, 0.05), (0.85, 0.3), (0.72, 0.335), (0.46, 0.36), (0.3, 0.5), (0.12, 0.545), (-0.04, 0.44),
        (-0.34, 0.4), (-0.6, 0.44), (-0.78, 0.53), (-0.85, 0.53)]
with furn.at(Tr(BX, 0, BZ)):
    for z0 in (-BW / 2, BW / 2 - 0.04):
        slab(SIDE, z0, z0 + 0.04, REDC)
    furn.box(0.83, 0.17, 0, 0.04, 0.26, BW - 0.06, RED2, bev=0.01)       # nose end
    furn.box(-0.83, 0.28, 0, 0.04, 0.48, BW - 0.06, RED2, bev=0.01)      # head end
    furn.box(0, 0.13, 0, 1.62, 0.1, BW - 0.06, lin('#8a2420'))          # slats
    furn.box(0, 0.255, 0, 1.6, 0.15, 0.86, C['white'], bev=0.04, seg=2)  # mattress
    furn.box(0.22, 0.338, 0, 1.08, 0.03, 0.89, lin('#8fc6e6'), bev=0.012, seg=2)   # blanket
    furn.box(0.22, 0.352, 0, 1.08, 0.004, 0.2, lin('#bfe0f2'))                      # its stripe
    furn.box(-0.6, 0.37, 0, 0.26, 0.09, 0.5, C['white'], bev=0.04, seg=3)          # pillow
    # a plush bunny sitting on the pillow, leaning back a little: soft and well loved, like the teddy on the shelf
    FUR_, FUR2_, CRM_, PNK_ = lin('#efe6da'), lin('#e2d5c3'), lin('#fbf7f0'), lin('#f2a9b6')
    with furn.at(Tr(-0.62, 0.405, 0.1) @ Ry(math.pi / 2 - 0.35) @ Matrix.Rotation(-0.12, 4, 'X') @ Matrix.Scale(1.25, 4)):
        furn.ball(0, 0.06, 0, 0.056, FUR_, seg=18, sy=1.08, sz=0.9)               # body
        furn.ball(0, 0.056, 0.032, 0.036, CRM_, seg=14, sz=0.55)                  # tummy
        furn.ball(0, 0.15, 0.006, 0.05, FUR_, seg=18, sx=1.08, sy=0.95)          # head
        for s in (-1, 1):
            furn.ball(s * 0.019, 0.137, 0.04, 0.019, CRM_, seg=12, sz=0.8)       # cheeks
            furn.ball(s * 0.02, 0.16, 0.05, 0.0078, C['black'], seg=10, sz=0.7)  # button eyes
            furn.ball(s * 0.02 + 0.003, 0.163, 0.0555, 0.0022, C['white'], seg=6)  # their shine
            furn.ball(s * 0.034, 0.134, 0.036, 0.0085, PNK_, seg=8, sz=0.35)      # rosy cheeks
            furn.ball(s * 0.056, 0.068, 0.018, 0.019, FUR2_, seg=12, sy=1.75)     # arms
            furn.ball(s * 0.056, 0.04, 0.028, 0.013, CRM_, seg=10)                # paws
            furn.ball(s * 0.034, 0.02, 0.046, 0.022, FUR_, seg=12, sz=1.9, sy=0.8)    # long feet
            furn.ball(s * 0.034, 0.02, 0.087, 0.012, PNK_, seg=10, sz=0.35)           # foot pads
        furn.ball(0, 0.142, 0.052, 0.0075, PNK_, seg=8, sx=1.3)                   # nose
        furn.ball(0, 0.128, 0.05, 0.0035, lin('#9a6a6a'), seg=6, sx=1.8, sz=0.6) # the little mouth
        # ears: one up, one flopped over (it's been hugged a lot)
        with furn.at(Tr(-0.018, 0.19, -0.004) @ Matrix.Rotation(0.18, 4, 'Z')):
            furn.ball(0, 0.05, 0, 0.017, FUR_, seg=12, sy=3.0, sz=0.5)
            furn.ball(0, 0.05, 0.006, 0.0105, PNK_, seg=10, sy=2.6, sz=0.3)
        with furn.at(Tr(0.02, 0.19, -0.004) @ Matrix.Rotation(-1.25, 4, 'Z')):
            furn.ball(0, 0.046, 0, 0.017, FUR_, seg=12, sy=2.8, sz=0.5)
            furn.ball(0, 0.046, 0.006, 0.0105, PNK_, seg=10, sy=2.4, sz=0.3)
        furn.ball(0, 0.03, -0.055, 0.022, CRM_, seg=10)                          # cotton tail
        furn.ball(0, 0.105, 0.012, 0.042, C['coral'], seg=16, sy=0.18)           # a ribbon round the neck
        for s in (-1, 1):
            furn.ball(s * 0.016, 0.1, 0.05, 0.014, C['coral'], seg=10, sx=1.4, sz=0.5)   # its bow
        furn.ball(0, 0.1, 0.053, 0.006, lin('#d94a3a'), seg=8)
    # headlights and stripes
    for s in (-1, 1):
        furn.box(0.852, 0.21, s * 0.3, 0.008, 0.07, 0.16, C['yellow'], bev=0.004)
    for z0 in (-BW / 2 - 0.002, BW / 2 + 0.002):
        furn.box(0.0, 0.27, z0, 0.62, 0.035, 0.004, C['yellow'])      # racing stripes, between the wheels
        furn.box(0.0, 0.225, z0, 0.62, 0.012, 0.004, C['white'])
    # the spoiler shelf at the head end with two little toys
    for s in (-1, 1):
        furn.box(-0.74, 0.65, s * 0.3, 0.08, 0.24, 0.05, REDC, bev=0.01)
    furn.box(-0.72, 0.785, 0, 0.26, 0.035, BW - 0.02, REDC, bev=0.012, seg=2)
    furn.ball(-0.72, 0.84, -0.25, 0.04, C['sun'], seg=12)
    furn.box(-0.72, 0.835, 0.2, 0.06, 0.06, 0.06, C['blue'], bev=0.008, ry=0.4)
    # wheels on both sides: black tyres, yellow rims with five spokes
    for wx in (0.52, -0.5):
        for side in (-1, 1):
            zf = side * (BW / 2 + 0.03)
            with furn.at(Tr(wx, 0.165, zf) @ Matrix.Rotation(-side * math.pi / 2, 4, 'X')):
                furn.cyl(0, 0, 0, 0.16, 0.03, C['black'], seg=28)
                furn.disc(0, 0.031, 0, 0.0, 0.1, C['yellow'], seg=24)
                for k in range(5):
                    a = 2 * math.pi * k / 5
                    furn.box(math.cos(a) * 0.045, 0.034, math.sin(a) * 0.045, 0.09, 0.004, 0.016, C['black'], ry=-a)
                furn.ball(0, 0.034, 0, 0.018, C['black'], seg=10, sy=0.4)

# wooden train track: one smooth oval bed with two grooves, off the rug by the door; a little train on it
TCX, TCZ, TA, TB = 1.72, 1.55, 0.34, 0.24
TRK_Y = 0.016
def oval(a, off=0.0):
    n = Vector((math.cos(a) / TA, 0, math.sin(a) / TB)).normalized()
    return Vector((TCX + math.cos(a) * TA, 0, TCZ + math.sin(a) * TB)) + n * off
def facing(pts, c, want):
    a, b, cc = (Vector(p) for p in pts[:3])
    if (b - a).cross(cc - a).dot(want) < 0:
        pts = pts[::-1]
    furn.quad(pts, c)
NT = 120
for k in range(NT):
    a0, a1 = 2 * math.pi * k / NT, 2 * math.pi * (k + 1) / NT
    o0, o1, i0, i1 = oval(a0, 0.036), oval(a1, 0.036), oval(a0, -0.036), oval(a1, -0.036)
    Y = Vector((0, TRK_Y, 0))
    wood = jit(C['wood'], rng, 0.03)
    facing([tuple(i0 + Y), tuple(i1 + Y), tuple(o1 + Y), tuple(o0 + Y)], wood, Vector((0, 1, 0)))
    facing([tuple(o0), tuple(o1), tuple(o1 + Y), tuple(o0 + Y)], C['wood2'], o0 - oval(a0))
    facing([tuple(i0), tuple(i1), tuple(i1 + Y), tuple(i0 + Y)], C['wood2'], oval(a0) - i0)
    for g in (-0.017, 0.017):
        q = [oval(a0, g - 0.003), oval(a1, g - 0.003), oval(a1, g + 0.003), oval(a0, g + 0.003)]
        facing([tuple(p + Y + Vector((0, 0.0006, 0))) for p in q], C['wood2'], Vector((0, 1, 0)))
for k, c in enumerate(('red', 'blue', 'yellow')):
    a = 1.0 + k * 0.36
    p = oval(a)
    t = Vector((-math.sin(a) * TA, 0, math.cos(a) * TB))
    with furn.at(Tr(p.x, TRK_Y + 0.0006, p.z) @ Ry(math.atan2(t.x, t.z))):
        furn.box(0, 0.036, 0, 0.05, 0.042, 0.075, C[c], bev=0.008, seg=2)
        for s in (-1, 1):
            for u in (-1, 1):
                furn.cyl(s * 0.027, 0.013, u * 0.024, 0.013, 0.008, C['black'], seg=12)
        if k == 0:
            furn.cyl(0, 0.057, 0.02, 0.011, 0.04, C['black'], seg=10)
            furn.box(0, 0.075, -0.018, 0.052, 0.03, 0.035, C['red'], bev=0.006)
        else:
            furn.box(0, 0.058, 0.0, 0.03, 0.012, 0.03, C[['sun', 'coral', 'sky'][k]], bev=0.004)
# axles: the wheels sit on short black rods across each car
# block tower and a few blocks beside it, off the rug, none overlapping
for k in range(6):
    furn.box(-1.35, 0.04 + k * 0.0805, -1.35, 0.08, 0.08, 0.08, C[['red', 'blue', 'yellow', 'green', 'orange', 'purple'][k]], bev=0.008, seg=2, ry=0.18 * (k % 3) - 0.18)
for k, deg in enumerate((196, 205, 214)):
    a = math.radians(deg)
    furn.box(math.cos(a) * 1.62, 0.04, math.sin(a) * 1.62, 0.08, 0.08, 0.08, C[['coral', 'sky', 'sun'][k]], bev=0.008, seg=2, ry=0.3 * k)
furn.box(math.cos(math.radians(205)) * 1.62, 0.1205, math.sin(math.radians(205)) * 1.62, 0.08, 0.08, 0.08, C['sage'], bev=0.008, seg=2, ry=0.7)

# potted plant in the corner by the window: a pot with a rim, soil, stems and leaves on them
PX, PZ = -HW + 0.35, -HD + 0.35
furn.cyl(PX, 0, PZ, 0.13, 0.27, C['peach'], seg=24, r2=0.16)
furn.cyl(PX, 0.25, PZ, 0.175, 0.06, lin('#f3a98a'), seg=24, caps=False)
furn.cyl(PX, 0.25, PZ, 0.16, 0.06, lin('#e39878'), seg=24, caps=False)
furn.disc(PX, 0.31, PZ, 0.16, 0.175, lin('#f3a98a'), seg=24)
soil = furn.ball(PX, 0.285, PZ, 0.158, lin('#4a3222'), seg=20, sy=0.14)
for j in range(11):
    a = -0.6 + 2.9 * ((j * 0.618) % 1)            # towards the room, not into the walls
    up = 1.0 - 0.06 * j
    reach = 0.16 + 0.03 * (j % 4)
    base = Vector((PX + math.cos(a) * 0.03, 0.3, PZ + math.sin(a) * 0.03))
    d = Vector((math.cos(a) * reach, 0.16 + 0.22 * up, math.sin(a) * reach))
    with furn.at(frame(base, d)):
        furn.cyl(0, 0, 0, 0.006, d.length, lin('#4d8a3c'), seg=6)
    tip = base + d
    ld = Vector((math.cos(a), 0.25 - 0.12 * (j % 3), math.sin(a)))
    with furn.at(frame(tip, ld)):
        furn.ball(0, 0.11, 0, 0.068, C['leaf' if j % 2 else 'leaf2'], seg=14, sy=1.65, sz=0.14)
        furn.box(0, 0.11, 0.0085, 0.004, 0.2, 0.002, lin('#4d8a3c'))   # the leaf's middle vein

# paper lantern over the table
furn.cyl(0, 1.95, 0, 0.005, H - 1.95, C['white'], seg=6)
glow.ball(0, 1.72, 0, 0.27, C['glowc'], seg=24, sy=0.92)

# ================================================================= poufs (one per seat, tinted in the game)
sv = seat_k.ball(0, 0.16, 0, 0.22, C['white'], seg=24, sy=0.7)
slump(sv, 0.07)
for v in sv:
    v.co.y += 0.012      # rests on the rug
seat_k.ball(0, 0.27, 0, 0.17, C['white'], seg=20, sy=0.35)

# ================================================================= the view outside: a sunny garden (unlit, layered for parallax)
ZS = -HD - 7.0
SKY = [(0, lin('#6fb2e4')), (0.55, lin('#a9d6f2')), (1, lin('#fbeacb'))]
def sky_at(y):
    t = min(1, max(0, (6.0 - y) / 6.5))
    for (t0, c0), (t1, c1) in zip(SKY, SKY[1:]):
        if t <= t1:
            return mix(c0, c1, (t - t0) / (t1 - t0))
    return SKY[-1][1]
ys = [-1.5 + 7.5 * k / 10 for k in range(11)]
xs = [-12 + 24 * k / 8 for k in range(9)]
for ya, yb in zip(ys, ys[1:]):
    for xa, xb in zip(xs, xs[1:]):
        ca, cb = sky_at(ya), sky_at(yb)
        out.quad([(xa, ya, ZS), (xb, ya, ZS), (xb, yb, ZS), (xa, yb, ZS)], ca, [ca, ca, cb, cb])
# the sun with a soft halo, puffy clouds
with out.at(Tr(-2.6, 3.4, ZS + 0.05) @ Matrix.Rotation(math.pi / 2, 4, 'X')):
    out.disc(0, 0, 0, 0.0, 0.42, lin('#fff4c2'), seg=40)
    out.disc(0, 0.01, 0, 0.42, 0.62, lin('#fde9b0'), seg=40)
for (cx, cy, s) in ((-0.6, 3.9, 1.0), (2.4, 3.3, 0.8), (-4.2, 2.6, 0.9), (4.8, 4.2, 1.1), (0.9, 2.7, 0.6)):
    for k, (dx, dy, r) in enumerate(((-0.45, 0, 0.32), (0, 0.15, 0.45), (0.45, 0.02, 0.35), (0.85, -0.05, 0.25), (-0.8, -0.06, 0.22))):
        out.ball(cx + dx * s, cy + dy * s, ZS + 0.3 + 0.01 * k, r * s, mix(lin('#ffffff'), lin('#e6eef6'), 0.15 * (k % 2)), seg=14, sz=0.15)
def ridge(z, base, amp, freq, phase, c, top_c=None, x0=-12, x1=12, n=72):
    for k in range(n):
        xa, xb = x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n
        ya = base + amp * (0.6 * math.sin(xa * freq + phase) + 0.4 * math.sin(xa * freq * 2.3 + phase * 1.7))
        yb = base + amp * (0.6 * math.sin(xb * freq + phase) + 0.4 * math.sin(xb * freq * 2.3 + phase * 1.7))
        tc = top_c or c
        out.quad([(xa, -1.0, z), (xb, -1.0, z), (xb, yb, z), (xa, ya, z)], c, [c, c, tc, tc])
    return lambda x: base + amp * (0.6 * math.sin(x * freq + phase) + 0.4 * math.sin(x * freq * 2.3 + phase * 1.7))
far = ridge(ZS + 0.8, 1.0, 0.45, 0.35, 0.5, lin('#9cc7a4'), lin('#b5d8b4'))
mid = ridge(ZS + 2.0, 0.55, 0.35, 0.5, 2.1, lin('#7db863'), lin('#97c977'))
# little houses on the far hills
for x in (-3.2, -2.6, 3.6):
    y = far(x) - 0.12
    z = ZS + 0.85
    out.quad([(x - 0.14, y, z), (x + 0.14, y, z), (x + 0.14, y + 0.16, z), (x - 0.14, y + 0.16, z)], lin('#fbf3e4'))
    out.quad([(x - 0.18, y + 0.16, z + 0.01), (x + 0.18, y + 0.16, z + 0.01), (x, y + 0.32, z + 0.01)], lin('#d9654c'))
# the lawn
for k in range(6):
    za, zb = -HD - 0.3 - 4.0 * k / 6, -HD - 0.3 - 4.0 * (k + 1) / 6
    ca, cb = mix(lin('#6fb24f'), lin('#8cc866'), k / 6), mix(lin('#6fb24f'), lin('#8cc866'), (k + 1) / 6)
    out.quad([(-12, 0, za), (12, 0, za), (12, 0, zb), (-12, 0, zb)], ca, [ca, ca, cb, cb])
# trees: round ones and pines
def tree(x, z, h, r):
    out.cyl(x, 0, z, 0.06 * h, h * 0.55, lin('#7a5536'), seg=8)
    for k, (dx, dy, rr, c) in enumerate(((0, 0.7, 1.0, '#4f9a45'), (-0.4, 0.5, 0.7, '#5fae52'), (0.45, 0.55, 0.75, '#478e3f'), (0.1, 1.0, 0.7, '#6cbc5a'))):
        out.ball(x + dx * r, h * dy + r * 0.3, z + 0.05 * k, r * rr, lin(c), seg=12)
def pine(x, z, h):
    out.cyl(x, 0, z, 0.05, h * 0.25, lin('#6b4a30'), seg=6)
    for k in range(3):
        out.cyl(x, h * (0.2 + 0.25 * k), z, h * (0.32 - 0.08 * k), h * 0.42, lin(['#3f7f4a', '#468a51', '#4f9558'][k]), seg=10, r2=0.0)
tree(-2.4, -6.3, 1.6, 0.75)
tree(2.6, -6.6, 1.9, 0.85)
tree(0.4, -7.4, 1.3, 0.6)
pine(-1.0, -7.0, 1.8)
pine(1.4, -7.6, 2.0)
pine(-4.0, -7.4, 2.2)
# the big tree with a swing
tree(-1.5, -4.6, 1.9, 0.7)
for s in (-1, 1):
    out.cyl(-1.15 + s * 0.12, 0.45, -4.4, 0.006, 1.0, lin('#e8d8b8'), seg=4)
out.quad([(-1.32, 0.45, -4.36), (-0.98, 0.45, -4.36), (-0.98, 0.5, -4.36), (-1.32, 0.5, -4.36)], lin('#d9654c'))
# a white picket fence with sunflowers in front of it
FZ = -HD - 1.4
for k in range(41):
    x = -4.0 + k * 0.2
    out.quad([(x - 0.06, 0, FZ), (x + 0.06, 0, FZ), (x + 0.06, 0.78, FZ), (x - 0.06, 0.78, FZ)], lin('#fbf8f0'))
    out.quad([(x - 0.06, 0.78, FZ), (x + 0.06, 0.78, FZ), (x, 0.86, FZ)], lin('#fbf8f0'))
for y in (0.32, 0.64):
    out.quad([(-4.1, y, FZ - 0.02), (4.1, y, FZ - 0.02), (4.1, y + 0.06, FZ - 0.02), (-4.1, y + 0.06, FZ - 0.02)], lin('#e9e2d2'))
for k, x in enumerate((-1.3, -0.95, -0.55, 0.7, 1.05, 1.5, 2.1)):
    h = 0.9 + 0.25 * ((k * 5) % 3)
    z = FZ + 0.25 + 0.04 * (k % 2)
    out.cyl(x, 0, z, 0.012, h, lin('#4f8a3c'), seg=5)
    out.ball(x + 0.06, h * 0.55, z, 0.05, lin('#5fae52'), seg=8, sz=0.3, sy=0.5)
    with out.at(Tr(x, h, z + 0.02) @ Matrix.Rotation(math.pi / 2, 4, 'X')):
        out.disc(0, 0, 0, 0.0, 0.075, lin('#f6c431'), seg=16)
        out.disc(0, -0.004, 0, 0.0, 0.035, lin('#7a4a22'), seg=12)
# a birdhouse on a pole
out.cyl(1.9, 0, -HD - 0.9, 0.025, 1.15, lin('#8a5a36'), seg=6)
out.quad([(1.8, 1.1, -HD - 0.85), (2.0, 1.1, -HD - 0.85), (2.0, 1.3, -HD - 0.85), (1.8, 1.3, -HD - 0.85)], lin('#4f86c6'))
out.quad([(1.76, 1.3, -HD - 0.84), (2.04, 1.3, -HD - 0.84), (1.9, 1.43, -HD - 0.84)], lin('#e0574a'))
with out.at(Tr(1.9, 1.2, -HD - 0.84) @ Matrix.Rotation(math.pi / 2, 4, 'X')):
    out.disc(0, 0, 0, 0.0, 0.03, lin('#2a2626'), seg=12)

# ================================================================= build, bake, export
coll = bpy.data.collections.get('playroom')
if coll:
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
else:
    coll = bpy.data.collections.new('playroom')
    bpy.context.scene.collection.children.link(coll)
for m in [m for m in bpy.data.meshes if m.name.startswith('pr_') and m.users == 0]:
    bpy.data.meshes.remove(m)
objs = {k.name: k.obj(coll) for k in (shell, furn, glass, out, glow, seat_k)}

def bake_ao(objs, dist=0.35, strength=0.7):
    """soft contact shadows baked into the vertex colours (Cycles AO, the room on its own)"""
    sc = bpy.context.scene
    engine, samples = sc.render.engine, sc.cycles.samples
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 32
    sc.world = sc.world or bpy.data.worlds.new('World')
    old_dist = sc.world.light_settings.distance
    sc.world.light_settings.distance = dist
    hidden = [o for o in sc.objects if o.users_collection[0] is not coll and not o.hide_render]
    for o in hidden:
        o.hide_render = True
    for o in coll.objects:
        o.hide_render = o not in objs
    mat = bpy.data.materials.get('_bake') or bpy.data.materials.new('_bake')
    for o in objs:
        if not o.data.materials:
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
    for o in hidden:
        o.hide_render = False
    for o in coll.objects:
        o.hide_render = False
    sc.world.light_settings.distance = old_dist
    sc.render.engine, sc.cycles.samples = engine, samples

bake_ao([objs['pr_shell'], objs['pr_furn']])
bpy.ops.object.select_all(action='DESELECT')
for o in objs.values():
    o.select_set(True)
bpy.context.view_layer.objects.active = objs['pr_shell']
bpy.ops.export_scene.gltf(filepath=OUT_GLB, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_normals=True,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                          export_draco_position_quantization=16, export_draco_normal_quantization=10,
                          export_draco_texcoord_quantization=12, export_draco_color_quantization=10)
bpy.ops.wm.save_mainfile()
print('PLAYROOM', os.path.getsize(OUT_GLB), {k: len(o.data.vertices) for k, o in objs.items()})
