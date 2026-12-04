# Hoppelstumpf kids' playroom, run in Blender (assets/props.blend): the room around the low kids' table
# (assets/hoppel.py) in the same chunky, soft-bevelled style as the other rooms, with baked soft shadows.
# Metres, y up while building, table centred at the origin, floor at y = 0. The local player sits at +z and
# looks towards -z: the window wall with a window seat. Exports client/src/scene/hoppel/models/playroom.glb:
#   pr_shell  floor, walls, ceiling, window, door (receives shadows)
#   pr_furn   rug, window seat, cubby shelf and toys, play tent, beanbag, toy chest, train, lamp cord, mobile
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
shell.boxr(-HW, -0.03, -HD, HW, -0.015, HD, C['underlay'])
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
    ys = sorted(set([0, 0.1, WAINS, WAINS + 0.05, 1.6, 2.2, H - 0.08, H] + [h[2] for h in holes] + [h[3] for h in holes]))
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
    for (y0, y1, c, d) in ((0, 0.1, C['white'], 0.016), (WAINS, WAINS + 0.035, C['rail'], 0.025)):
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
for s in (-1, 1):
    ex = wx0 - 0.3 if s < 0 else wx1 + 0.06
    for k in range(4):
        furn.box(ex + 0.06 * k + 0.03, (y0 + 0.02 + y1 + 0.22) / 2 + 0.1, -HD + 0.06 + (k % 2) * 0.02, 0.06, y1 + 0.2 - y0 - 0.2, 0.05,
                 jit(C['peach'], rng, 0.04), bev=0.025, seg=2)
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
for (a, b, c_, d) in ((dx0 - 0.07, dx0, 0, DOOR['h'] + 0.07), (dx1, dx1 + 0.07, 0, DOOR['h'] + 0.07), (dx0 - 0.07, dx1 + 0.07, DOOR['h'], DOOR['h'] + 0.07)):
    shell.boxr(a, c_, HD - 0.02, b, d, HD, C['white'], bev=0.006)

# ================================================================= rug: a soft round rug in sage, cream and peach rings
furn.cyl(0, 0.0, 0, 1.45, 0.012, C['sage'], seg=72)
for r0, r1, c in ((1.3, 1.36, C['cream']), (1.05, 1.12, C['peach']), (0.7, 0.76, C['cream'])):
    furn.disc(0, 0.0125, 0, r0, r1, c, seg=72)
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
    # on top: a teddy, a stack of books, a jar of crayons
    tx = -L / 2 + 0.3
    furn.ball(tx, CB['h'] + 0.09, 0, 0.09, C['brown'], seg=14)
    furn.ball(tx, CB['h'] + 0.23, 0.01, 0.07, C['brown'], seg=14)
    for sx_ in (-1, 1):
        furn.ball(tx + sx_ * 0.05, CB['h'] + 0.29, 0.0, 0.025, C['brown'], seg=8)
        furn.ball(tx + sx_ * 0.08, CB['h'] + 0.1, 0.06, 0.035, C['brown'], seg=8)
    furn.ball(tx, CB['h'] + 0.215, 0.07, 0.025, lin('#c9a27c'), seg=8)
    for k in range(5):
        furn.box(0.15, CB['h'] + 0.02 + k * 0.035, 0.0, 0.26 - k * 0.012, 0.03, 0.2, C[['coral', 'navy', 'sun', 'teal', 'lilac'][k]], bev=0.005, ry=rng.uniform(-0.2, 0.2))
    furn.cyl(L / 2 - 0.18, CB['h'], 0, 0.05, 0.11, C['sky'], seg=14)
    for k in range(7):
        a = k * 0.9
        furn.cyl(L / 2 - 0.18 + math.cos(a) * 0.025, CB['h'] + 0.05, math.sin(a) * 0.025, 0.007, 0.13, C[['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'teal'][k]], seg=6)
# kids' drawings pinned above the shelf
for k, (z, y, w, h, c1, c2) in enumerate(((-1.1, 1.35, 0.32, 0.25, 'sky', 'sun'), (-0.6, 1.45, 0.28, 0.34, 'sage', 'coral'), (-0.1, 1.32, 0.34, 0.26, 'lilac', 'sun'))):
    with furn.at(Tr(-HW + 0.012, y, z) @ Ry(math.pi / 2)):
        furn.box(0, 0, 0, w, h, 0.004, C['white'])
        furn.box(0, -h * 0.25, 0.004, w * 0.9, h * 0.35, 0.002, C[c1])
        furn.ball(w * 0.25, h * 0.2, 0.004, h * 0.12, C[c2], seg=10, sz=0.05)
        furn.box(-w * 0.15, -h * 0.02, 0.005, w * 0.22, h * 0.22, 0.002, C['coral'])
        furn.ball(0, h * 0.42, 0.01, 0.012, C[['red', 'blue', 'yellow'][k]], seg=6)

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
furn.box(TX, 0.06, TZ, 0.7, 0.1, 0.7, C['lilac'], bev=0.04, seg=2)
furn.box(TX + 0.1, 0.18, TZ - 0.1, 0.3, 0.22, 0.1, C['sun'], bev=0.07, seg=3, ry=0.5)
# beanbag in front of the tent
bv = furn.ball(1.55, 0.2, -0.15, 0.36, C['coral'], seg=20, sy=0.6)
# toy chest under the drawings on the right wall, lid propped open with toys
with furn.at(Tr(HW - 0.25, 0, 0.75) @ Ry(-math.pi / 2)):
    furn.box(0, 0.22, 0, 0.8, 0.42, 0.42, C['sky'], bev=0.015, seg=2)
    furn.box(0, 0.33, 0.212, 0.7, 0.18, 0.01, C['white'], bev=0.005)
    for k, c in enumerate(('A', 'B', 'C')):
        furn.box(-0.2 + k * 0.2, 0.33, 0.219, 0.12, 0.12, 0.004, C[['coral', 'sun', 'sage'][k]], bev=0.004)
    with furn.at(Tr(0, 0.44, -0.2) @ Matrix.Rotation(-1.2, 4, 'X')):
        furn.box(0, 0.0, 0.21, 0.82, 0.03, 0.44, C['sky'], bev=0.012, seg=2)
    furn.ball(-0.2, 0.47, 0.0, 0.1, C['red'], seg=14)
    furn.box(0.15, 0.48, 0.02, 0.12, 0.12, 0.12, C['yellow'], bev=0.01, ry=0.4)
    furn.cyl(0.0, 0.42, 0.0, 0.02, 0.22, C['green'], seg=8)

# wooden train track loop with a little train by the rug's edge
TCX, TCZ, TR_ = 1.05, 1.25, 0.32
for k in range(40):
    a0, a1 = 2 * math.pi * k / 40, 2 * math.pi * (k + 1) / 40
    am = (a0 + a1) / 2
    with furn.at(Tr(TCX + math.cos(am) * TR_, 0.0, TCZ + math.sin(am) * TR_ * 0.7) @ Ry(-am)):
        furn.box(0, 0.008, 0, 0.07, 0.016, 2 * math.pi * TR_ / 40 + 0.002, C['wood'])
for k, c in enumerate(('red', 'blue', 'yellow')):
    a = 1.2 + k * 0.3
    with furn.at(Tr(TCX + math.cos(a) * TR_, 0.016, TCZ + math.sin(a) * TR_ * 0.7) @ Ry(-a)):
        furn.box(0, 0.035, 0, 0.06, 0.05, 0.085, C[c], bev=0.008)
        for s in (-1, 1):
            for t in (-1, 1):
                furn.cyl(s * 0.034, 0.012, t * 0.025, 0.012, 0.008, C['black'], seg=8) if False else furn.ball(s * 0.032, 0.012, t * 0.025, 0.012, C['black'], seg=8, sx=0.4)
        if k == 0:
            furn.cyl(0, 0.06, 0.02, 0.012, 0.05, C['black'], seg=8)
# block tower and scattered blocks near the window seat
for k in range(6):
    furn.box(-1.35 + rng.uniform(-0.01, 0.01), 0.04 + k * 0.08, -1.35, 0.08, 0.08, 0.08, C[['red', 'blue', 'yellow', 'green', 'orange', 'purple'][k]], bev=0.008, ry=rng.uniform(-0.4, 0.4))
for k in range(5):
    furn.box(-1.1 + rng.uniform(-0.25, 0.25), 0.04, -0.95 + rng.uniform(-0.2, 0.2), 0.08, 0.08, 0.08, C[['coral', 'sky', 'sun', 'sage', 'lilac'][k]], bev=0.008, ry=rng.uniform(0, 1.5))

# potted plant in the corner by the window
furn.cyl(-HW + 0.35, 0, -HD + 0.35, 0.14, 0.3, C['peach'], seg=18, r2=0.17)
for j in range(9):
    a = j * 2.39996
    rr = 0.04 + j * 0.012
    furn.ball(-HW + 0.35 + math.cos(a) * rr, 0.45 + j * 0.07, -HD + 0.35 + math.sin(a) * rr, 0.11, C[rng.choice(['leaf', 'leaf2'])], seg=8, sy=0.45, sx=1.3)

# paper lantern over the table and a star mobile beside it
furn.cyl(0, 1.95, 0, 0.005, H - 1.95, C['white'], seg=6)
glow.ball(0, 1.72, 0, 0.27, C['glowc'], seg=24, sy=0.92)
for k in range(5):
    a = 2 * math.pi * k / 5
    x, z = 0.9 + math.cos(a) * 0.25, 0.4 + math.sin(a) * 0.25
    furn.cyl(x, 1.85 - k * 0.05, z, 0.002, H - 1.85 + k * 0.05, C['white'], seg=4)
    furn.ball(x, 1.83 - k * 0.05, z, 0.045, C[['sun', 'sky', 'coral', 'sage', 'lilac'][k]], seg=6, sz=0.3)

# ================================================================= poufs (one per seat, tinted in the game)
seat_k.ball(0, 0.15, 0, 0.22, C['white'], seg=20, sy=0.7)
seat_k.ball(0, 0.25, 0, 0.17, C['white'], seg=16, sy=0.35)

# ================================================================= the view outside: a sunny afternoon garden (unlit)
ZS = -HD - 3.0
SKY = [(0, lin('#7fbbe6')), (0.6, lin('#b8dcf2')), (1, lin('#f4e6c8'))]
def sky_at(y):
    t = min(1, max(0, (5.0 - y) / 4.6))
    for (t0, c0), (t1, c1) in zip(SKY, SKY[1:]):
        if t <= t1:
            return mix(c0, c1, (t - t0) / (t1 - t0))
    return SKY[-1][1]
ys = [-2, 0.4] + [0.4 + 4.6 * k / 8 for k in range(1, 9)]
xs = [-6 + 12 * k / 8 for k in range(9)]
for ya, yb in zip(ys, ys[1:]):
    for xa, xb in zip(xs, xs[1:]):
        ca, cb = sky_at(ya), sky_at(yb)
        out.quad([(xa, ya, ZS), (xb, ya, ZS), (xb, yb, ZS), (xa, yb, ZS)], ca, [ca, ca, cb, cb])
out.quad([(-6, -2, ZS + 0.6), (6, -2, ZS + 0.6), (6, 0.5, ZS + 0.6), (-6, 0.5, ZS + 0.6)], lin('#86c06a'))
for (tx, ty, tr) in ((-1.6, 1.4, 0.9), (1.8, 1.6, 1.1), (0.4, 1.1, 0.6)):
    out.cyl(tx, -1, ZS + 0.45, 0.08, ty + 1, lin('#7a5536'), seg=6)
    out.ball(tx, ty + 0.4, ZS + 0.4, tr, lin('#5f9c4d'), seg=10, sz=0.2)
for (cx, cy) in ((-1.0, 3.2), (1.3, 3.6)):
    for k in range(3):
        out.ball(cx + k * 0.35, cy + (0.12 if k == 1 else 0), ZS + 0.2, 0.3, lin('#ffffff'), seg=10, sz=0.15)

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
                          export_vertex_color='ACTIVE', export_normals=True)
bpy.ops.wm.save_mainfile()
print('PLAYROOM', os.path.getsize(OUT_GLB), {k: len(o.data.vertices) for k, o in objs.items()})
