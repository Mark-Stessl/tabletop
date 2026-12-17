# Farbblitz living room, run in Blender (assets/props.blend): the room around the round card table in the
# attic's style (chunky soft-bevelled shapes, warm colours, baked soft shadows). Metres, y up while
# building, table centred at the origin, floor at y = 0 (the table top is at 0.74, assets/farbblitz.py).
# The local player sits at +z and looks towards -z: the fireplace wall with two tall windows.
# Exports client/src/scene/farbblitz/models/livingroom.glb with five meshes:
#   lr_shell  floor, walls, ceiling, beams, windows, door (receives shadows)
#   lr_furn   rug, sofa, armchair, sideboard, shelves, lamps, plants, fireplace, chairs (casts shadows)
#   lr_glass  window panes (drawn transparent)
#   lr_out    the evening view outside (unlit)
#   lr_glow   fire, lamp diffusers, fairy-light bulbs (unlit, warm)
#   lr_chair / lr_cushion   one dining chair (seat centre at the origin, back towards -z): placed at every
#                           player's seat in the game, the cushions (white) tinted with the seat colour
import bpy, bmesh, math, os, random
from mathutils import Matrix, Vector

ROOT = os.path.dirname(bpy.data.filepath)
OUT_GLB = os.path.abspath(os.path.join(ROOT, '..', 'client', 'src', 'scene', 'farbblitz', 'models', 'livingroom.glb'))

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
    oak='#b98552', underlay='#3a2516', paper='#6f8f7a', paper2='#7a9a84', wains='#efe6d6', rail='#e4d8c2',
    plaster='#f1e8d8', beam='#8a5c36', walnut='#6e4328', brick='#a9573c', brick2='#934a33', mortar='#d6c7ae',
    stone='#cfc4b2', soot='#2a211c', iron='#2e2b2a', rust='#b5523b', rustd='#8e3d2b', mustard='#d9a33a',
    teal='#2f8a8a', green='#3e6b4f', forest='#2f5a46', cream='#f1e6cf', rugn='#2c3e63', rugc='#e8d5b0', rugm='#d9a33a',
    rugr='#a8443a', brass='#d1a54a', chrome='#c9ced3', terracotta='#c8643c', leaf='#4f8a45', leaf2='#6fa356',
    leaf3='#3c6e3a', soil='#4a3322', red='#c8453a', blue='#3b6fb0', yellow='#f2c94c', purple='#7a4a8a',
    white='#f6f1e7', black='#25262a', cord='#2a2a2a', frame='#5a3a26', glowc='#ffd9a0', bulb='#ffcf7e',
    fire1='#ffcf5a', fire2='#ff8a2a', fire3='#e8501f', ember='#ff6a1a', log='#5a3a24', vinyl='#1c1c1f',
    shade='#efe0c0', orange='#e8823a',
).items()}

HW, HD, H = 3.0, 2.5, 2.7          # half width (x), half depth (z), ceiling height
WT = 0.12                           # wall thickness
WAINS = 0.95                        # wainscot height
WINS = [(-1.95, 1.0), (1.95, 1.0)]  # far-wall windows: centre x, width
WIN_Y0, WIN_Y1 = 0.75, 2.25
CHIM = dict(hw=0.85, d=0.32)        # chimney breast on the far wall
FIRE = dict(hw=0.42, h=0.62)        # firebox opening
MANTEL_Y = 1.18
DOOR = dict(x=-1.6, w=0.9, h=2.05)  # entry door on the near wall (+z)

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

rng = random.Random(11)
shell, furn, glass, out, glow = Kit('lr_shell'), Kit('lr_furn'), Kit('lr_glass'), Kit('lr_out'), Kit('lr_glow')

# ================================================================= shell
# floor: oak planks along z over a dark underlay (gaps read as grooves), split for baked-shadow resolution
shell.boxr(-HW, -0.03, -HD, HW, -0.015, HD, C['underlay'])
PW = 0.16
for i in range(round(2 * HW / PW)):
    x0 = -HW + i * PW
    z = -HD + rng.uniform(0, 0.4)
    zs = sorted(set([-HD, HD] + [z + k * rng.uniform(0.9, 1.4) for k in range(5) if z + k * 1.2 < HD - 0.2]))
    for a, b in zip(zs, zs[1:]):
        n = max(1, int((b - a) / 0.3))
        col = jit(C['oak'], rng, 0.12)
        for k in range(n):
            za = a + (b - a) * k / n + (0.003 if k == 0 else 0)
            zb = a + (b - a) * (k + 1) / n - (0.003 if k == n - 1 else 0)
            shell.boxr(x0 + 0.003, -0.02, za, x0 + PW - 0.003, 0, zb, col)

def wall(axis, sign, holes):
    """one wall: wainscot panels below, striped wallpaper above, holes = [(u0, u1, y0, y1)] along the wall"""
    L = HW if axis == 'z' else HD   # half length along the wall
    def P(u, y, off=0.0):
        # u along the wall, off out of the room
        if axis == 'z':
            return (u, y, sign * (HD + off))
        return (sign * (HW + off), y, u)
    us = sorted(set([-L, L] + [-L + 2 * L * k / 20 for k in range(1, 20)] + [h[0] for h in holes] + [h[1] for h in holes]))
    ys = sorted(set([0, 0.12, WAINS, WAINS + 0.06, 1.5, 2.1, H - 0.1, H] + [h[2] for h in holes] + [h[3] for h in holes]))
    for ua, ub in zip(us, us[1:]):
        stripe = int((ua + L) / 0.15) % 2
        for ya, yb in zip(ys, ys[1:]):
            if any(h[0] - 1e-6 <= ua and ub <= h[1] + 1e-6 and h[2] - 1e-6 <= ya and yb <= h[3] + 1e-6 for h in holes):
                continue
            if yb <= WAINS + 1e-6:
                c = C['wains']
            elif yb <= WAINS + 0.06 + 1e-6:
                c = C['rail']
            else:
                c = C['paper'] if stripe else C['paper2']
            pts = [P(ua, ya), P(ub, ya), P(ub, yb), P(ua, yb)]
            if (axis == 'z') == (sign > 0):
                pts = pts[::-1]
            shell.quad(pts, jit(c, rng, 0.015))
    # wainscot panels, cap rail and skirting
    n = int(2 * L / 0.7)
    for k in range(n):
        u0 = -L + 2 * L * k / n + 0.08
        u1 = -L + 2 * L * (k + 1) / n - 0.08
        if any(not (u1 < h[0] or u0 > h[1]) and h[2] < WAINS for h in holes):
            continue
        p0, p1 = P(u0, 0.22, -0.012), P(u1, WAINS - 0.1, 0)
        shell.boxr(min(p0[0], p1[0]), 0.22, min(p0[2], p1[2]), max(p0[0], p1[0]), WAINS - 0.1, max(p0[2], p1[2]), C['wains'], bev=0.006)
    for (y0, y1, c, d) in ((0, 0.12, C['wains'], 0.018), (WAINS, WAINS + 0.04, C['rail'], 0.03), (H - 0.07, H, C['wains'], 0.05)):
        segs = [(-L, L)]
        for h in holes:
            if h[2] < y1 and h[3] > y0:
                segs = [s for seg_ in segs for s in ((seg_[0], min(seg_[1], h[0])), (max(seg_[0], h[1]), seg_[1])) if s[1] - s[0] > 0.01]
        for u0, u1 in segs:
            p0, p1 = P(u0, y0, -d), P(u1, y1, 0)
            shell.boxr(min(p0[0], p1[0]), y0, min(p0[2], p1[2]), max(p0[0], p1[0]), y1, max(p0[2], p1[2]), c, bev=0.006)

far_holes = [(cx - w / 2, cx + w / 2, WIN_Y0, WIN_Y1) for cx, w in WINS]
wall('z', -1, far_holes)
wall('z', 1, [(DOOR['x'] - DOOR['w'] / 2, DOOR['x'] + DOOR['w'] / 2, 0, DOOR['h'])])
wall('x', -1, [])
wall('x', 1, [])

# ceiling: plaster split into tiles, walnut beams across
for i in range(12):
    for j in range(10):
        xa, xb = -HW + 2 * HW * i / 12, -HW + 2 * HW * (i + 1) / 12
        za, zb = -HD + 2 * HD * j / 10, -HD + 2 * HD * (j + 1) / 10
        shell.quad([(xa, H, za), (xa, H, zb), (xb, H, zb), (xb, H, za)], jit(C['plaster'], rng, 0.01))
for z in (-1.8, -0.9, 0.0, 0.9, 1.8):
    shell.boxr(-HW, H - 0.16, z - 0.07, HW, H, z + 0.07, jit(C['beam'], rng, 0.06), bev=0.012, seg=2)

# windows: deep reveal, forest-green frame with a mullion and transom, sill
for cx, w in WINS:
    x0, x1 = cx - w / 2, cx + w / 2
    z0, z1 = -HD - WT - 0.02, -HD
    shell.boxr(x0, WIN_Y1 - 0.01, z0, x1, WIN_Y1, z1, C['wains'])
    shell.boxr(x0, WIN_Y0, z0, x0 + 0.01, WIN_Y1, z1, C['wains'])
    shell.boxr(x1 - 0.01, WIN_Y0, z0, x1, WIN_Y1, z1, C['wains'])
    shell.boxr(x0 - 0.05, WIN_Y0 - 0.04, z0, x1 + 0.05, WIN_Y0, -HD + 0.12, C['oak'], bev=0.01, seg=2)
    for (a, b, c_, d) in ((x0 - 0.07, x0, WIN_Y0, WIN_Y1 + 0.07), (x1, x1 + 0.07, WIN_Y0, WIN_Y1 + 0.07), (x0 - 0.07, x1 + 0.07, WIN_Y1, WIN_Y1 + 0.07)):
        shell.boxr(a, c_, -HD, b, d, -HD + 0.018, C['wains'], bev=0.006)
    fz = -HD - WT * 0.5
    fw = 0.05
    g = C['forest']
    shell.boxr(x0, WIN_Y0, fz - 0.025, x1, WIN_Y0 + fw, fz + 0.025, g, bev=0.006)
    shell.boxr(x0, WIN_Y1 - fw, fz - 0.025, x1, WIN_Y1, fz + 0.025, g, bev=0.006)
    shell.boxr(x0, WIN_Y0, fz - 0.025, x0 + fw, WIN_Y1, fz + 0.025, g, bev=0.006)
    shell.boxr(x1 - fw, WIN_Y0, fz - 0.025, x1, WIN_Y1, fz + 0.025, g, bev=0.006)
    shell.boxr(cx - 0.02, WIN_Y0, fz - 0.025, cx + 0.02, WIN_Y1, fz + 0.025, g, bev=0.006)
    ty = WIN_Y0 + (WIN_Y1 - WIN_Y0) * 0.72
    shell.boxr(x0, ty - 0.02, fz - 0.025, x1, ty + 0.02, fz + 0.025, g, bev=0.006)
    glass.quad([(x0, WIN_Y0, fz - 0.03), (x1, WIN_Y0, fz - 0.03), (x1, WIN_Y1, fz - 0.03), (x0, WIN_Y1, fz - 0.03)], C['white'])
    # curtains: mustard velvet, gathered at the sides
    for s in (-1, 1):
        ex = x0 - 0.18 if s < 0 else x1 + 0.03
        bot, top = 0.88, WIN_Y1 + 0.2   # hem above the sill and the books on the cupboards
        for k in range(5):
            furn.box(ex + 0.075 * k + 0.03, (bot + top) / 2, -HD + 0.07 + (k % 2) * 0.02,
                     0.07, top - bot, 0.06, jit(C['mustard'], rng, 0.06), bev=0.03, seg=2)
    furn.cyl(x0 - 0.25, WIN_Y1 + 0.2, -HD + 0.08, 0.015, 0.001, C['brass'])
    with furn.at(Tr(cx, WIN_Y1 + 0.22, -HD + 0.08) @ Matrix.Rotation(math.pi / 2, 4, 'Z')):
        furn.cyl(0, -(w / 2 + 0.3), 0, 0.016, w + 0.6, C['brass'], seg=8)

# door on the near wall (behind the player): casing, four-panel leaf, brass knob
dx0, dx1 = DOOR['x'] - DOOR['w'] / 2, DOOR['x'] + DOOR['w'] / 2
shell.boxr(dx0, 0, HD, dx1, DOOR['h'], HD + 0.05, C['forest'], bev=0.01)
for i in range(2):
    for j in range(2):
        px = dx0 + 0.08 + i * 0.39 + 0.17
        py = 0.15 + j * 0.95 + 0.42
        shell.box(px, py, HD - 0.004, 0.32, 0.8, 0.02, lin('#336650'), bev=0.01)
shell.ball(dx1 - 0.08, 1.0, HD - 0.03, 0.03, C['brass'], seg=8)
for (a, b, c_, d) in ((dx0 - 0.08, dx0, 0, DOOR['h'] + 0.08), (dx1, dx1 + 0.08, 0, DOOR['h'] + 0.08), (dx0 - 0.08, dx1 + 0.08, DOOR['h'], DOOR['h'] + 0.08)):
    shell.boxr(a, c_, HD - 0.02, b, d, HD, C['wains'], bev=0.006)

# ================================================================= fireplace (centre of the far wall)
ch, cd = CHIM['hw'], CHIM['d']
zf = -HD + cd                          # front face of the chimney breast
# breast above the mantel: wallpapered box up to the ceiling
furn.boxr(-ch, MANTEL_Y, -HD, ch, H, zf, C['paper'])
# brick surround below the mantel, with the firebox opening
bw, bh = 0.23, 0.075
y = 0.0
row = 0
while y < MANTEL_Y - 0.01:
    y1 = min(MANTEL_Y, y + bh)
    x = -ch - (bw / 2 if row % 2 else 0)
    while x < ch - 0.005:
        xa, xb = max(-ch, x + 0.006), min(ch, x + bw - 0.006)
        inside = xb > -FIRE['hw'] and xa < FIRE['hw'] and y < FIRE['h']
        if not inside and xb - xa > 0.01:
            furn.boxr(xa, y + 0.006, zf - 0.02, xb, y1 - 0.006, zf + 0.008, jit(C['brick'] if rng.random() > 0.3 else C['brick2'], rng, 0.08))
        x += bw
    y += bh
    row += 1
furn.boxr(-ch, 0, -HD, ch, MANTEL_Y, zf - 0.02, C['mortar'])                 # mortar behind the bricks
furn.boxr(-FIRE['hw'], 0, -HD, FIRE['hw'], FIRE['h'], zf - 0.019, C['soot'])  # firebox back
furn.boxr(-FIRE['hw'] - 0.06, FIRE['h'], zf - 0.02, FIRE['hw'] + 0.06, FIRE['h'] + 0.08, zf + 0.02, C['stone'], bev=0.01)  # lintel
furn.boxr(-ch - 0.12, MANTEL_Y, zf - 0.02, ch + 0.12, MANTEL_Y + 0.07, zf + 0.12, C['walnut'], bev=0.012, seg=2)  # mantel shelf
furn.boxr(-ch - 0.25, 0, zf, ch + 0.25, 0.05, zf + 0.5, C['stone'], bev=0.01)  # hearth
# grate, logs and the fire
for s in (-1, 1):
    furn.boxr(s * 0.28 - 0.015, 0.05, zf - 0.25, s * 0.28 + 0.015, 0.16, zf - 0.08, C['iron'])
furn.boxr(-0.3, 0.12, zf - 0.24, 0.3, 0.135, zf - 0.08, C['iron'])
with furn.at(Tr(0, 0.17, zf - 0.16) @ Matrix.Rotation(math.pi / 2, 4, 'Z')):
    furn.cyl(0, -0.28, 0.03, 0.05, 0.56, C['log'], seg=8)
    furn.cyl(0, -0.25, -0.05, 0.045, 0.5, C['log'], seg=8)
furn.cyl(0.05, 0.215, zf - 0.14, 0.04, 0.001, C['log'])
glow.ball(0.0, 0.2, zf - 0.17, 0.2, C['ember'], seg=10, sy=0.25)
for (fx, fh, fr, c) in ((-0.12, 0.26, 0.07, C['fire2']), (0.0, 0.34, 0.09, C['fire1']), (0.13, 0.24, 0.065, C['fire2']), (0.06, 0.18, 0.05, C['fire3']), (-0.05, 0.16, 0.05, C['fire3'])):
    glow.cyl(fx, 0.2, zf - 0.18, fr, fh, c, seg=8, r2=0.004)
# on the mantel: candles, a clock, little game boxes; a round mirror above
for cx_, hh in ((-0.7, 0.18), (-0.62, 0.12)):
    furn.cyl(cx_, MANTEL_Y + 0.07, zf + 0.04, 0.025, hh, C['cream'], seg=10)
    glow.ball(cx_, MANTEL_Y + 0.07 + hh + 0.025, zf + 0.04, 0.012, C['bulb'], seg=6, sy=1.6)
furn.cyl(0.55, MANTEL_Y + 0.07, zf + 0.03, 0.09, 0.03, C['brass'], seg=16)
with furn.at(Tr(0.55, MANTEL_Y + 0.2, zf + 0.04) @ Matrix.Rotation(math.pi / 2, 4, 'X')):
    furn.cyl(0, -0.02, 0, 0.1, 0.04, C['brass'], seg=20)
    furn.cyl(0, -0.025, 0, 0.085, 0.001, C['white'], seg=20)
for k, c in enumerate(('red', 'blue', 'yellow')):
    furn.box(0.25, MANTEL_Y + 0.085 + k * 0.035, zf + 0.04, 0.2 - k * 0.02, 0.032, 0.14, C[c], bev=0.004, ry=0.1 * k)
with furn.at(Tr(0, MANTEL_Y + 0.62, -HD + cd + 0.01) @ Matrix.Rotation(math.pi / 2, 4, 'X')):
    furn.cyl(0, -0.02, 0, 0.36, 0.03, C['brass'], seg=40)
    furn.cyl(0, -0.03, 0, 0.32, 0.001, lin('#9fb7c4'), seg=40)
# fairy lights along the mantel
# swags between brass tacks on the front edge of the mantel shelf (it reaches zf + 0.12)
fp = [(-ch - 0.06 + (2 * ch + 0.12) * t / 16, MANTEL_Y + 0.03 - 0.07 * math.sin(math.pi * ((t * 4 / 16) % 1)), zf + 0.125) for t in range(17)]
for t in range(0, 17, 4):
    furn.ball(fp[t][0], fp[t][1], zf + 0.123, 0.007, C['brass'], seg=6)
for a, b in zip(fp, fp[1:]):
    va, vb = Vector(a), Vector(b)
    d = vb - va
    with furn.at(Tr(*((va + vb) / 2)) @ Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z')):
        furn.box(0, 0, 0, d.length, 0.004, 0.004, C['cord'])
for p in fp:
    glow.ball(p[0], p[1] - 0.012, p[2], 0.011, C['bulb'], seg=6, sy=1.3)

# built-in shelves either side of the chimney, under the windows: low cupboards with books on top
for s in (-1, 1):
    x0, x1 = (ch + 0.02, ch + 0.02 + 0.5) if s > 0 else (-ch - 0.52, -ch - 0.02)
    furn.boxr(x0, 0, -HD, x1, 0.55, -HD + 0.34, C['wains'], bev=0.01)
    furn.boxr(x0 - 0.01, 0.55, -HD, x1 + 0.01, 0.58, -HD + 0.36, C['walnut'], bev=0.006)
    x = x0 + 0.03
    while x < x1 - 0.06:
        bw_ = rng.uniform(0.025, 0.05)
        bh_ = rng.uniform(0.18, 0.26)
        furn.boxr(x, 0.58, -HD + 0.06, x + bw_, 0.58 + bh_, -HD + 0.26, jit(C[rng.choice(['red', 'blue', 'green', 'mustard', 'teal', 'purple', 'cream'])], rng, 0.1))
        x += bw_ + 0.004

# ================================================================= rug and furniture
# round rug under the table: navy with cream, mustard and red rings
rings = [(0, 1.7, C['rugn']), (1.5, 1.56, C['rugc']), (1.25, 1.31, C['rugm']), (1.0, 1.04, C['rugc']), (0.55, 0.6, C['rugr'])]
furn.cyl(0, 0.0, 0, 1.7, 0.012, C['rugn'], seg=64)
for r0, r1, c in rings[1:]:
    furn.disc(0, 0.0125, 0, r0, r1, c, seg=64)

chair_k, cush_k = Kit('lr_chair'), Kit('lr_cushion')
def chair(c):
    """dining chair, local: seat centre at the origin, back towards -z"""
    furn, wood = cush_k, chair_k  # cushions and wood are separate meshes (cushions get the seat colour)
    sy, top = 0.46, 0.92
    for sx_ in (-1, 1):
        for sz_ in (-1, 1):
            wood.cyl(sx_ * 0.19, 0, sz_ * 0.19, 0.022, sy - 0.04, C['walnut'], seg=8, r2=0.028)
    wood.box(0, sy - 0.03, 0, 0.46, 0.04, 0.46, C['walnut'], bev=0.012, seg=2)
    furn.box(0, sy + 0.015, 0.01, 0.42, 0.05, 0.42, c, bev=0.02, seg=2)
    for sx_ in (-1, 1):
        wood.box(sx_ * 0.19, (sy + top) / 2, -0.21, 0.04, top - sy, 0.04, C['walnut'], bev=0.01)
    wood.box(0, top - 0.04, -0.21, 0.44, 0.08, 0.045, C['walnut'], bev=0.015, seg=2)
    furn.box(0, sy + 0.22, -0.18, 0.3, 0.2, 0.05, c, bev=0.02, seg=2)

# sofa on the left wall facing the table: rust velvet, rolled arms, three cushions
SL, SD = 2.1, 0.92
with furn.at(Tr(-HW + 0.05 + SD / 2, 0, -0.1) @ Ry(math.pi / 2)):
    for sx_ in (-1, 1):
        for sz_ in (-1, 1):
            furn.cyl(sx_ * (SL / 2 - 0.08), 0, sz_ * (SD / 2 - 0.08), 0.03, 0.08, C['walnut'], seg=8, r2=0.025)
    furn.box(0, 0.08 + 0.11, 0, SL - 0.03, 0.22, SD - 0.03, C['rustd'], bev=0.04, seg=2)
    aw = 0.2
    for sx_ in (-1, 1):
        furn.box(sx_ * (SL / 2 - aw / 2), 0.08 + 0.29, 0.015, aw, 0.58, SD, C['rust'], bev=0.075, seg=3)
    furn.box(0, 0.08 + 0.48, -SD / 2 + 0.11, SL - 2 * aw + 0.02, 0.74, 0.22, C['rust'], bev=0.075, seg=3)
    cw = (SL - 2 * aw) / 3
    for i in range(3):
        x = -SL / 2 + aw + cw * (i + 0.5)
        furn.box(x, 0.08 + 0.3, 0.1, cw - 0.015, 0.16, SD - 0.28, C['rust'], bev=0.055, seg=3)
        furn.box(x, 0.08 + 0.64, -SD / 2 + 0.28, cw - 0.025, 0.4, 0.15, C['rust'], bev=0.07, seg=3)
    furn.box(-SL / 2 + aw + 0.2, 0.08 + 0.56, -SD / 2 + 0.4, 0.27, 0.27, 0.09, C['mustard'], bev=0.08, seg=3, ry=0.25)
    furn.box(SL / 2 - aw - 0.2, 0.08 + 0.56, -SD / 2 + 0.4, 0.27, 0.27, 0.09, C['teal'], bev=0.08, seg=3, ry=-0.3)
    furn.box(SL / 2 - aw - 0.45, 0.08 + 0.395, 0.06, 0.32, 0.03, SD - 0.2, C['rugc'], bev=0.012)  # throw

# side table + table lamp by the sofa, floor lamp at its other end
furn.cyl(-HW + 0.3, 0, 1.25, 0.2, 0.02, C['walnut'], seg=16)
furn.cyl(-HW + 0.3, 0.02, 1.25, 0.03, 0.5, C['walnut'], seg=8)
furn.cyl(-HW + 0.3, 0.52, 1.25, 0.24, 0.035, C['walnut'], seg=24)
furn.cyl(-HW + 0.3, 0.555, 1.25, 0.07, 0.22, C['teal'], seg=14, r2=0.05)
furn.cyl(-HW + 0.3, 0.78, 1.25, 0.17, 0.2, C['shade'], seg=20, r2=0.11, caps=False)
glow.cyl(-HW + 0.3, 0.79, 1.25, 0.16, 0.001, C['glowc'], seg=20)
furn.cyl(-HW + 0.35, 0, -1.55, 0.16, 0.025, C['iron'], seg=16)
furn.cyl(-HW + 0.35, 0.025, -1.55, 0.015, 1.45, C['brass'], seg=8)
furn.cyl(-HW + 0.35, 1.42, -1.55, 0.24, 0.28, C['shade'], seg=24, r2=0.16, caps=False)
glow.cyl(-HW + 0.35, 1.43, -1.55, 0.23, 0.001, C['glowc'], seg=24)

def pot(x, y, z, r, h, rim=None):
    """an open flowerpot: tapered outer wall, rolled rim, inner wall and soil a little below the rim; returns the soil height"""
    rim = rim or lin('#b5573a')
    r1 = r * 1.23
    furn.cyl(x, y, z, r, h, C['terracotta'], seg=18, r2=r1, caps=False)
    furn.disc(x, y + 0.001, z, 0, r, C['terracotta'], seg=18)
    furn.cyl(x, y + h - 0.02 * r / 0.11, z, r1 + 0.012 * r / 0.11, 0.035 * r / 0.11, rim, seg=18, caps=False)
    furn.disc(x, y + h + 0.015 * r / 0.11, z, r1 * 0.86, r1 + 0.012 * r / 0.11, rim, seg=18)
    furn.cyl(x, y + h * 0.55, z, r1 * 0.86, h * 0.45 + 0.015 * r / 0.11, lin('#8e4029'), seg=18, caps=False)
    soil = y + h * 0.84
    furn.disc(x, soil, z, 0, r1 * 0.87, C['soil'], seg=18)
    return soil

# right wall: sideboard with a record player and stacked games, a big framed print above
SB = dict(z0=-1.3, z1=0.5, d=0.45, h=0.78)
with furn.at(Tr(HW - 0.03 - SB['d'] / 2, 0, (SB['z0'] + SB['z1']) / 2) @ Ry(-math.pi / 2)):
    L = SB['z1'] - SB['z0']
    for sx_ in (-1, 1):
        for sz_ in (-1, 1):
            furn.cyl(sx_ * (L / 2 - 0.06), 0, sz_ * (SB['d'] / 2 - 0.06), 0.02, 0.16, C['walnut'], seg=8, r2=0.014)
    furn.box(0, 0.16 + (SB['h'] - 0.16) / 2, 0, L, SB['h'] - 0.16, SB['d'], C['walnut'], bev=0.015, seg=2)
    for k in range(3):
        x = -L / 2 + L * (k + 0.5) / 3
        furn.box(x, 0.16 + (SB['h'] - 0.16) / 2, SB['d'] / 2 + 0.002, L / 3 - 0.03, SB['h'] - 0.22, 0.01, C['mustard'] if k == 1 else C['green'], bev=0.006)
        furn.box(x + (0.18 if k != 1 else 0), SB['h'] - 0.12, SB['d'] / 2 + 0.015, 0.06, 0.012, 0.012, C['brass'])
    # record player
    furn.box(-0.35, SB['h'] + 0.04, 0, 0.42, 0.08, 0.34, C['walnut'], bev=0.012)
    furn.cyl(-0.38, SB['h'] + 0.08, 0, 0.14, 0.008, C['vinyl'], seg=28)
    furn.cyl(-0.38, SB['h'] + 0.088, 0, 0.04, 0.001, C['red'], seg=12)
    furn.box(-0.2, SB['h'] + 0.1, 0.08, 0.015, 0.015, 0.16, C['chrome'], ry=0.4)
    # stacked game boxes
    for k, c in enumerate(('blue', 'red', 'yellow', 'teal', 'purple')):
        furn.box(0.35, SB['h'] + 0.03 + k * 0.06, 0, 0.42 - k * 0.03, 0.055, 0.3 - k * 0.015, C[c], bev=0.006, ry=rng.uniform(-0.15, 0.15))
    # plant on the sideboard
    soil = pot(0.75, SB['h'], 0, 0.07, 0.12)
    for j in range(6):
        a = j * 2.4
        furn.cyl(0.75 + math.cos(a) * 0.03, soil - 0.01, math.sin(a) * 0.03, 0.005, 0.07 + j * 0.02, C['leaf3'], seg=5)
        furn.ball(0.75 + math.cos(a) * 0.08, SB['h'] + 0.17 + j * 0.02, math.sin(a) * 0.08, 0.06, C[rng.choice(['leaf', 'leaf2', 'leaf3'])], seg=8, sy=0.5)
# framed print above the sideboard
def print_(x, y, z, w, h, art, ry):
    with furn.at(Tr(x, y, z) @ Ry(ry)):
        furn.box(0, 0, 0, w + 0.06, h + 0.06, 0.025, C['frame'], bev=0.008)
        furn.box(0, 0, 0.013, w, h, 0.004, C['cream'])
        for i, (ax, ay, aw_, ah, c) in enumerate(art):
            furn.box(ax * w, ay * h, 0.016 + 0.0018 * i, aw_ * w, ah * h, 0.003, lin(c))
print_(HW - 0.02, 1.55, -0.4, 0.9, 0.62, [(0, 0.15, 0.8, 0.55, '#8ecae6'), (0, -0.25, 0.8, 0.25, '#7fb35c'), (0.2, 0.22, 0.14, 0.18, '#f2c94c'),
                                          (-0.15, -0.05, 0.22, 0.3, '#c8643c')], -math.pi / 2)
print_(-HW + 0.02, 1.6, -0.1, 0.55, 0.4, [(0, 0, 0.6, 0.6, '#c8453a'), (0, 0, 0.3, 0.3, '#f6f1e7')], math.pi / 2)
print_(-HW + 0.02, 1.6, 0.6, 0.35, 0.4, [(-0.2, 0, 0.3, 0.6, '#3b6fb0'), (0.2, 0, 0.3, 0.6, '#e0b84a')], math.pi / 2)

# armchair in the near right corner, turned towards the table
with furn.at(Tr(2.25, 0, 1.45) @ Ry(-2.4)):
    furn.box(0, 0.22, 0, 0.8, 0.3, 0.8, C['teal'], bev=0.05, seg=2)
    for sx_ in (-1, 1):
        furn.box(sx_ * 0.33, 0.42, 0.02, 0.16, 0.42, 0.78, C['teal'], bev=0.07, seg=3)
    furn.box(0, 0.62, -0.32, 0.66, 0.7, 0.16, C['teal'], bev=0.07, seg=3)
    furn.box(0, 0.43, 0.06, 0.5, 0.12, 0.6, C['teal'], bev=0.05, seg=3)
    furn.box(0.05, 0.62, -0.2, 0.3, 0.3, 0.1, C['mustard'], bev=0.08, seg=3, ry=0.2)
    for sx_ in (-1, 1):
        for sz_ in (-1, 1):
            furn.cyl(sx_ * 0.32, 0, sz_ * 0.32, 0.025, 0.08, C['walnut'], seg=8)

chair(C['white'])

# plants in the far corners
def plant(x, z, s, seed):
    r = random.Random(seed)
    soil = pot(x, 0, z, 0.11 * s, 0.24 * s)
    for j in range(10):
        a = j * 2.39996
        rr = r.uniform(0.03, 0.13) * s
        y = (0.32 + j * 0.075 + r.uniform(0, 0.06)) * s
        furn.cyl(x + math.cos(a) * rr * 0.4, soil - 0.01, z + math.sin(a) * rr * 0.4, 0.008 * s, y - soil + 0.01, C['leaf3'], seg=5)
        furn.ball(x + math.cos(a) * rr, y, z + math.sin(a) * rr, (0.1 - j * 0.004) * s, C[r.choice(['leaf', 'leaf2', 'leaf3'])], seg=8, sy=0.45, sx=1.3)
plant(-HW + 0.32, -HD + 0.42, 1.1, 1)
plant(HW - 0.32, -HD + 0.42, 1.0, 2)

# pendant lamp over the table: cord, brass cap, big cream drum shade with a lit underside
furn.cyl(0, H - 0.04, 0, 0.06, 0.04, C['brass'], seg=12)
furn.cyl(0, 1.95, 0, 0.006, H - 0.04 - 1.95, C['cord'], seg=6)
furn.cyl(0, 1.66, 0, 0.32, 0.3, C['shade'], seg=32, caps=False)
furn.cyl(0, 1.66, 0, 0.325, 0.012, C['brass'], seg=32, caps=False)
furn.cyl(0, 1.948, 0, 0.325, 0.012, C['brass'], seg=32, caps=False)
glow.cyl(0, 1.67, 0, 0.31, 0.001, C['glowc'], seg=32)

# ================================================================= the view outside (unlit)
SKY = [(0, '#1f2550'), (0.25, '#363a6c'), (0.5, '#6b5487'), (0.7, '#b9707f'), (0.86, '#e9935f'), (1, '#ffc27a')]
SKY = [(t, lin(c)) for t, c in SKY]
HOR, TOP = 0.4, 6.0
def sky_at(y):
    t = min(1, max(0, (TOP - y) / (TOP - HOR)))
    for (t0, c0), (t1, c1) in zip(SKY, SKY[1:]):
        if t <= t1:
            return mix(c0, c1, (t - t0) / (t1 - t0))
    return SKY[-1][1]
ZS = -HD - 4.0
ys = [-2, HOR] + [HOR + (TOP - HOR) * k / 8 for k in range(1, 9)]
xs = [-8 + 16 * k / 8 for k in range(9)]
for ya, yb in zip(ys, ys[1:]):
    for xa, xb in zip(xs, xs[1:]):
        ca, cb = sky_at(ya), sky_at(yb)
        out.quad([(xa, ya, ZS), (xb, ya, ZS), (xb, yb, ZS), (xa, yb, ZS)], ca, [ca, ca, cb, cb])
# garden hedge and tree silhouettes, a neighbour's lit window
r2 = random.Random(5)
x = -8.0
while x < 8:
    w = r2.uniform(0.4, 1.0)
    h = r2.uniform(0.6, 1.4)
    out.quad([(x, -2, ZS + 0.5), (x + w, -2, ZS + 0.5), (x + w, h, ZS + 0.5), (x, h, ZS + 0.5)], lin('#2a2440'))
    x += w * 0.8
for (tx, th) in ((-2.6, 2.6), (-1.2, 2.0), (2.1, 2.9)):
    out.ball(tx, th, ZS + 0.4, 0.8, lin('#231e36'), seg=10, sz=0.1)
out.quad([(0.9, 0.9, ZS + 0.3), (1.6, 0.9, ZS + 0.3), (1.6, 1.4, ZS + 0.3), (0.9, 1.4, ZS + 0.3)], lin('#ffcf7e'))

# ================================================================= build, bake, export
coll = bpy.data.collections.get('livingroom')
if coll:
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
else:
    coll = bpy.data.collections.new('livingroom')
    bpy.context.scene.collection.children.link(coll)
# free the old meshes so the new ones keep their names
for m in [m for m in bpy.data.meshes if m.name.startswith('lr_') and m.users == 0]:
    bpy.data.meshes.remove(m)
objs = {k.name: k.obj(coll) for k in (shell, furn, glass, out, glow, chair_k, cush_k)}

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

bake_ao([objs['lr_shell'], objs['lr_furn']])
bpy.ops.object.select_all(action='DESELECT')
for o in objs.values():
    o.select_set(True)
bpy.context.view_layer.objects.active = objs['lr_shell']
bpy.ops.export_scene.gltf(filepath=OUT_GLB, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_normals=True)
bpy.ops.wm.save_mainfile()
RESULT = {'size': os.path.getsize(OUT_GLB), 'verts': {k: len(o.data.vertices) for k, o in objs.items()}}
