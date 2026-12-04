# Stadtgold attic clubhouse, run in Blender (assets/props.blend): the room around the game table in a
# chunky, slightly comic but realistic style (soft bevels, warm colours, baked soft shadows).
# Exports client/src/scene/stadtgold/models/room.glb with five meshes:
#   room_shell  floor, walls, roof, timber, window and door (receives shadows)
#   room_furn   table, chairs, rug, sofa, shelf, counter, fridge, beanbag, plants, lamps (casts shadows)
#   room_glass  window panes (drawn transparent)
#   room_out    the evening view outside the window and skylights (unlit)
#   room_glow   lamp diffusers and fairy-light bulbs (unlit, warm)
# Everything is modelled in scene units (1 unit = 3.2 cm, y up, table top at y = 0, see
# client/src/scene/stadtgold/room/dims.ts) and turned to Blender's z-up at the end.
import bpy, bmesh, math, os, random
from mathutils import Matrix, Vector

ROOT = os.path.dirname(bpy.data.filepath)
OUT_GLB = os.path.abspath(os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'models', 'room.glb'))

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
    oak='#b98552', underlay='#3a2516', plaster='#efe6d6', bead='#5f7d5c', beadback='#2c3a2a', cream='#f1e6cf',
    timber='#a0703f', forest='#2f5a46', brass='#d1a54a', walnut='#6e4328', mustard='#d9a33a', green='#3e6b4f',
    rust='#b5523b', rustd='#8e3d2b', rug='#8c2f2f', rugc='#e8d5b0', rugn='#2c3e63', mint='#9fd3c0', chrome='#c9ced3',
    butcher='#c79a63', terracotta='#c8643c', leaf='#4f8a45', leaf2='#6fa356', leaf3='#3c6e3a', soil='#4a3322',
    orange='#e8823a', teal='#2f8a8a', red='#c8453a', blue='#3b6fb0', yellow='#f2c94c', purple='#7a4a8a', white='#f6f1e7',
    black='#25262a', cord='#2a2a2a', shade='#2f5a46', glowc='#ffd9a0', bulb='#ffcf7e', pop='#f7e7b4', bottle='#4f8a5a',
    paper='#efe3c8', frame='#5a3a26', sky1='#1f2550', hill='#5e4f78', city1='#6f5d85', city2='#45395c', city3='#251f33',
    winlit='#ffcf7e',
).items()}

# ---------------------------------------------------------------- dimensions (dims.ts)
CM = 1 / 3.2
F = -75 * CM
HW, HD = 270 * CM, 230 * CM
KNEE = F + 110 * CM
FLATY = F + 290 * CM
P = (220 * CM) / HW
TH = math.atan(P)
FLAT_HALF = HW - (180 * CM) / P
S = math.hypot(1, P)
RAFTER_W, RAFTER_D = 8 * CM, 16 * CM
DROP = RAFTER_D * S
RAFTER_Z = [z * CM for z in (-172.5, -103.5, -34.5, 34.5, 103.5, 172.5)]
COLLAR_H = 18 * CM
PURLIN_W, PURLIN_H = 14 * CM, 18 * CM
PLATE_W, PLATE_H = 16 * CM, 17 * CM
PURLIN_X = FLAT_HALF + (COLLAR_H - DROP) / P - PURLIN_W / 2
PURLIN_BOTTOM = FLATY - COLLAR_H - PURLIN_H
T = 25 * CM  # gable wall thickness
WIN = dict(hw=100 * CM, y0=F + 62 * CM, y1=F + 225 * CM)
DOOR = dict(cx=82 * CM, w=86 * CM, h=205 * CM)
TABLE = dict(size=150 * CM, r=30 * CM, t=4 * CM)
RUG_R, RUG_T = 160 * CM, 0.4
RUG_TOP = F + RUG_T
CHAIR = dict(seat=46 * CM, back=86 * CM, w=46 * CM, d=50 * CM)
CHAIR_DIST = TABLE['size'] / 2 + 1.4 + CHAIR['d'] / 2
CHAIR_SIDE = 11.6
WALL_GAP = 0.8
SOFA = dict(z0=-47, z1=15, depth=90 * CM)
SHELF = dict(z0=22, z1=22 + 90 * CM, depth=36 * CM)
COUNTER = dict(z0=-46, z1=-46 + 110 * CM, depth=45 * CM, h=90 * CM)
FRIDGE = dict(z0=-9, z1=-9 + 50 * CM, depth=55 * CM, h=85 * CM)
BEANBAG = dict(x=63.5, z=23, r=15)
PENDANTS = [(-PURLIN_X, 44, 0), (PURLIN_X, 44, 0)]
SHADE_R = 14 * CM

def ceil_at(x):
    return min(FLATY, KNEE + (HW - abs(x)) * P)

def fairy_points(n=19):
    """garland over the window (same formula in client/src/scene/stadtgold/room/AtticRoom.tsx)"""
    pts = []
    for t in range(n):
        f = (t * 3 / (n - 1)) % 1
        pts.append((-36 + 72 * t / (n - 1), WIN['y1'] + 4 - 3.2 * math.sin(math.pi * f), -HD + 0.8))
    return pts

# ---------------------------------------------------------------- kit (scene coordinates, y up)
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
        """context: build in a local frame"""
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

    def prism(self, base, ext, c, bev=0.0):
        """polygon `base` (3d points) swept along vector `ext`"""
        ev = Vector(ext)
        b = [self.bm.verts.new(Vector(p)) for p in base]
        t = [self.bm.verts.new(Vector(p) + ev) for p in base]
        n = len(base)
        fs = [self.bm.faces.new(b), self.bm.faces.new(list(reversed(t)))]
        for i in range(n):
            j = (i + 1) % n
            fs.append(self.bm.faces.new([b[i], b[j], t[j], t[i]]))
        bmesh.ops.recalc_face_normals(self.bm, faces=fs)
        vs = b + t
        if bev > 0:
            edges = list({e for v in vs for e in v.link_edges})
            res = bmesh.ops.bevel(self.bm, geom=vs + edges, offset=bev, segments=1, affect='EDGES', profile=0.5)
            vs = self._island(res['verts'][0] if res['verts'] else vs[0])
        return self._fin(vs, c)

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

    def rslab(self, x, y, z, w, d, h, r, c, seg=5, bev=0.0):
        """rounded rectangle (w x d, corner radius r) from y to y + h"""
        pts = []
        for cx, cz, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
            for k in range(seg + 1):
                a = math.radians(a0 + 90 * k / seg)
                pts.append((x + cx + r * math.cos(a), y, z + cz + r * math.sin(a)))
        return self.prism(pts, (0, h, 0), c, bev)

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

rng = random.Random(7)
shell, furn, glass, out, glow = Kit('room_shell'), Kit('room_furn'), Kit('room_glass'), Kit('room_out'), Kit('room_glow')

# ================================================================= shell
# floor: oak planks running towards the window over a dark underlay (the gaps read as grooves)
shell.boxr(-HW, F - 1.4, -HD, HW, F - 0.9, HD, C['underlay'])
PW = 18 * CM
nx = round(2 * HW / PW)
for i in range(nx):
    x0 = -HW + i * PW
    z = -HD + rng.uniform(0, 12)
    zs = [-HD]
    while z < HD - 6:
        zs.append(z)
        z += rng.uniform(22, 40)
    zs.append(HD)
    zs = sorted(set(zs))
    for a, b in zip(zs, zs[1:]):
        # pieces split again (not visible) so the baked shadows under furniture have some resolution
        n = max(1, int((b - a) / 10))
        col = jit(C['oak'], rng, 0.12)
        for k in range(n):
            za = a + (b - a) * k / n + (0.06 if k == 0 else 0)
            zb = a + (b - a) * (k + 1) / n - (0.06 if k == n - 1 else 0)
            shell.boxr(x0 + 0.06, F - 1, za, x0 + PW - 0.06, F, zb, col)

# knee walls: green beadboard under a timber wall plate, cream skirting
for s in (-1, 1):
    shell.boxr(s * (HW + 0.3), F, -HD, s * (HW + 1.6), KNEE, HD, C['beadback'])  # set back: flush with the boards it flickered
    nb = 48
    step = 2 * HD / nb
    for k in range(nb):
        z0 = -HD + k * step
        col = jit(C['bead'], rng, 0.05)
        shell.boxr(s * (HW - 0.0), F, z0 + 0.08, s * (HW + 0.9), KNEE - PLATE_H, z0 + step - 0.08, col)
    shell.boxr(s * (HW - 0.6), F, -HD + 0.3, s * HW, F + 10 * CM, HD - 0.3, C['cream'], bev=0.15)
    shell.boxr(s * (HW - 0.5), KNEE - PLATE_H - 0.9, -HD, s * HW, KNEE - PLATE_H, HD, C['cream'], bev=0.12)  # cap rail
    shell.boxr(s * (HW - PLATE_W), KNEE - PLATE_H, -HD, s * (HW + 0.5), KNEE, HD, C['timber'], bev=0.35, seg=2)

# roof slopes (plaster) with a roof window in each, the flat collar-band ceiling
L = (FLATY - KNEE) / math.sin(TH)
SKY_U0, SKY_U1 = L * 0.52 - 50 * CM, L * 0.52 + 50 * CM
SKYLIGHTS = {-1: (RAFTER_Z[1] + RAFTER_W / 2, RAFTER_Z[2] - RAFTER_W / 2), 1: (RAFTER_Z[3] + RAFTER_W / 2, RAFTER_Z[4] - RAFTER_W / 2)}

def sp(s, u, z, off=0.0):
    """point on slope `s` at distance u from the knee, pushed `off` outwards (out of the room)"""
    x = s * (HW - u * math.cos(TH))
    y = KNEE + u * math.sin(TH)
    return (x + s * off * math.sin(TH), y + off * math.cos(TH), z)

for s in (-1, 1):
    zh0, zh1 = SKYLIGHTS[s]
    us = [0, L * 0.25, SKY_U0, SKY_U1, L * 0.8, L]
    zs = [-HD, -HD / 2, zh0, zh1, HD / 2, HD]
    zs = sorted(set(zs))
    for ua, ub in zip(us, us[1:]):
        for za, zb in zip(zs, zs[1:]):
            if ua >= SKY_U0 - 1e-6 and ub <= SKY_U1 + 1e-6 and za >= zh0 - 1e-6 and zb <= zh1 + 1e-6:
                continue
            shell.quad([sp(s, ua, za), sp(s, ub, za), sp(s, ub, zb), sp(s, ua, zb)], jit(C['plaster'], rng, 0.02))
    # roof window: lining through the roof, a pine sash, glass, the sky beyond
    D = 4.0
    for (u0, z0, u1, z1) in ((SKY_U0, zh0, SKY_U1, zh0), (SKY_U0, zh1, SKY_U1, zh1), (SKY_U0, zh0, SKY_U0, zh1), (SKY_U1, zh0, SKY_U1, zh1)):
        shell.quad([sp(s, u0, z0), sp(s, u1, z1), sp(s, u1, z1, D), sp(s, u0, z0, D)], C['cream'])
    fw = 1.1
    for (u0, z0, u1, z1) in ((SKY_U0, zh0, SKY_U1, zh0 + fw), (SKY_U0, zh1 - fw, SKY_U1, zh1), (SKY_U0, zh0, SKY_U0 + fw, zh1), (SKY_U1 - fw, zh0, SKY_U1, zh1)):
        a, b, c_, d = sp(s, u0, z0, 2.2), sp(s, u1, z0, 2.2), sp(s, u1, z1, 2.2), sp(s, u0, z1, 2.2)
        shell.prism([a, b, c_, d], tuple((Vector(sp(s, 0, 0, 0.9)) - Vector(sp(s, 0, 0, 0)))), C['timber'])
    glass.quad([sp(s, SKY_U0, zh0, 2.6), sp(s, SKY_U1, zh0, 2.6), sp(s, SKY_U1, zh1, 2.6), sp(s, SKY_U0, zh1, 2.6)], C['white'])
    e = 14
    lo, hi = lin('#6b5487'), lin('#2a2f5e')
    out.quad([sp(s, SKY_U0 - e, zh0 - e, 14), sp(s, SKY_U1 + e, zh0 - e, 14), sp(s, SKY_U1 + e, zh1 + e, 14), sp(s, SKY_U0 - e, zh1 + e, 14)],
             lo, [lo, hi, hi, lo])

for k in range(4):
    xa, xb = -FLAT_HALF + 2 * FLAT_HALF * k / 4, -FLAT_HALF + 2 * FLAT_HALF * (k + 1) / 4
    for za, zb in ((-HD, 0), (0, HD)):
        shell.quad([(xa, FLATY, za), (xb, FLATY, za), (xb, FLATY, zb), (xa, FLATY, zb)], C['plaster'])

# exposed timber: rafters under the slopes, collar beams, purlins
for s in (-1, 1):
    xi = FLAT_HALF - DROP / P
    prof = [(s * HW, KNEE), (s * FLAT_HALF, FLATY), (s * xi, FLATY), (s * HW, KNEE - DROP)]
    for z in RAFTER_Z:
        shell.prism([(x, y, z - RAFTER_W / 2) for x, y in prof], (0, 0, RAFTER_W), jit(C['timber'], rng, 0.06), bev=0.18)
    shell.boxr(s * (PURLIN_X - PURLIN_W / 2), PURLIN_BOTTOM, -HD, s * (PURLIN_X + PURLIN_W / 2), FLATY - COLLAR_H, HD, C['timber'], bev=0.3, seg=2)
xc = HW - (FLATY - COLLAR_H - KNEE + DROP) / P
for z in RAFTER_Z:
    shell.boxr(-xc, FLATY - COLLAR_H, z - RAFTER_W / 2, xc, FLATY, z + RAFTER_W / 2, jit(C['timber'], rng, 0.06), bev=0.25)

# gable walls (plaster), split into strips so the baked shadows have resolution
def gable(sign, hole):
    zi, zo = sign * HD, sign * (HD + T)
    xs = {-HW, -FLAT_HALF, FLAT_HALF, HW, hole[0], hole[1]}
    for k in range(1, 14):
        xs.add(-HW + 2 * HW * k / 14)
    xs = sorted(xs)
    levels = [F, F + 5, F + 14, KNEE, 25, 40, 55, FLATY]
    for a, b in zip(xs, xs[1:]):
        if b - a < 1e-3:
            continue
        ta, tb = ceil_at(a), ceil_at(b)
        inside = a >= hole[0] - 1e-6 and b <= hole[1] + 1e-6
        spans = [(F, hole[2]), (hole[3], 999)] if inside else [(F, 999)]
        for y0, y1 in spans:
            if y1 <= y0:
                continue
            lv = [y0] + [l for l in levels if y0 < l < min(ta, tb, y1)]
            top = min(ta, tb, y1)
            if y1 < 999:
                lv.append(y1)
            for la, lb in zip(lv, lv[1:]):
                shell.prism([(a, la, zi), (b, la, zi), (b, lb, zi), (a, lb, zi)], (0, 0, zo - zi), jit(C['plaster'], rng, 0.015))
            if y1 >= 999:
                la = lv[-1]
                if ta > la + 1e-4 or tb > la + 1e-4:
                    shell.prism([(a, la, zi), (b, la, zi), (b, max(tb, la), zi), (a, max(ta, la), zi)], (0, 0, zo - zi), C['plaster'])

wx0, wx1 = -WIN['hw'], WIN['hw']
gable(-1, (wx0, wx1, WIN['y0'] - 1.4, WIN['y1']))
dx0 = DOOR['cx'] - DOOR['w'] / 2 - 0.6
dx1 = DOOR['cx'] + DOOR['w'] / 2 + 0.6
dtop = F + DOOR['h'] + 0.6
gable(1, (dx0, dx1, F, dtop))
# skirting along the gables
shell.boxr(-HW + 0.6, F, -HD, HW - 0.6, F + 10 * CM, -HD + 0.6, C['cream'], bev=0.15)
shell.boxr(-HW + 0.6, F, HD - 0.6, dx0 - 1.5, F + 10 * CM, HD, C['cream'], bev=0.15)
shell.boxr(dx1 + 1.5, F, HD - 0.6, HW - 0.6, F + 10 * CM, HD, C['cream'], bev=0.15)

# ---- the big window: deep reveal, forest-green frame with two mullions and a transom, oak seat sill
wy0, wy1 = WIN['y0'], WIN['y1']
fz = -HD - T * 0.55
shell.boxr(wx0, wy1 - 0.4, -HD - T, wx1, wy1, -HD, C['cream'])
shell.boxr(wx0, wy0, -HD - T, wx0 + 0.4, wy1, -HD, C['cream'])
shell.boxr(wx1 - 0.4, wy0, -HD - T, wx1, wy1, -HD, C['cream'])
shell.boxr(wx0 - 1.4, wy0 - 1.4, -HD - T, wx1 + 1.4, wy0, -HD + 6, C['oak'], bev=0.35, seg=2)  # window seat sill
cw = 2.4
shell.boxr(wx0 - cw, wy1, -HD, wx1 + cw, wy1 + cw, -HD + 0.6, C['cream'], bev=0.2)
shell.boxr(wx0 - cw, wy0, -HD, wx0, wy1, -HD + 0.6, C['cream'], bev=0.2)
shell.boxr(wx1, wy0, -HD, wx1 + cw, wy1, -HD + 0.6, C['cream'], bev=0.2)
shell.boxr(wx0 - 2, wy0 - 3.6, -HD, wx1 + 2, wy0 - 1.4, -HD + 0.6, C['cream'], bev=0.2)
g = C['forest']
fw, fd = 2.0, 1.8
shell.boxr(wx0 + 0.4, wy0, fz - fd / 2, wx1 - 0.4, wy0 + fw, fz + fd / 2, g, bev=0.15)
shell.boxr(wx0 + 0.4, wy1 - fw, fz - fd / 2, wx1 - 0.4, wy1 - 0.4, fz + fd / 2, g, bev=0.15)
shell.boxr(wx0 + 0.4, wy0 + fw, fz - fd / 2, wx0 + fw, wy1 - fw, fz + fd / 2, g, bev=0.15)
shell.boxr(wx1 - fw, wy0 + fw, fz - fd / 2, wx1 - 0.4, wy1 - fw, fz + fd / 2, g, bev=0.15)
lw = (2 * WIN['hw'] - 2 * fw) / 3
ty = wy0 + (wy1 - wy0) * 0.74
for k in (1, 2):
    x = wx0 + fw + lw * k
    shell.boxr(x - 0.8, wy0 + fw, fz - fd / 2, x + 0.8, wy1 - fw, fz + fd / 2, g, bev=0.15)
shell.boxr(wx0 + fw, ty - 0.8, fz - fd / 2, wx1 - fw, ty + 0.8, fz + fd / 2, g, bev=0.15)
for k in range(3):
    cx = wx0 + fw + lw * (k + 0.5)
    hx = cx + (1 if k < 2 else -1) * (lw / 2 - 2.2)
    shell.box(hx, (wy0 + ty) / 2, fz + fd / 2 + 0.4, 0.6, 0.6, 0.8, C['brass'], bev=0.15)
    shell.box(hx, (wy0 + ty) / 2 - 1.4, fz + fd / 2 + 0.9, 0.45, 3.0, 0.45, C['brass'], bev=0.12)
glass.quad([(wx0, wy0, fz - 0.1), (wx1, wy0, fz - 0.1), (wx1, wy1, fz - 0.1), (wx0, wy1, fz - 0.1)], C['white'])

# ---- the entry door: cream casing, forest-green four-panel leaf, brass lever, a light switch
cx, w, h = DOOR['cx'], DOOR['w'], DOOR['h']
shell.boxr(dx0, F, HD, dx0 + 0.5, dtop, HD + T, C['cream'])
shell.boxr(dx1 - 0.5, F, HD, dx1, dtop, HD + T, C['cream'])
shell.boxr(dx0, dtop - 0.5, HD, dx1, dtop, HD + T, C['cream'])
shell.boxr(dx0 - 2.2, F, HD - 0.6, dx0, dtop + 2.2, HD, C['cream'], bev=0.2)
shell.boxr(dx1, F, HD - 0.6, dx1 + 2.2, dtop + 2.2, HD, C['cream'], bev=0.2)
shell.boxr(dx0, dtop, HD - 0.6, dx1, dtop + 2.2, HD, C['cream'], bev=0.2)
dz = HD + T * 0.35
shell.boxr(dx0 + 0.5, F, dz, dx1 - 0.5, dtop - 0.5, dz + 1.3, C['forest'], bev=0.2)
pw_, ph_ = (dx1 - dx0 - 4.6) / 2, (dtop - F - 8) / 2
for i in range(2):
    for j in range(2):
        px = dx0 + 1.9 + i * (pw_ + 1.0) + pw_ / 2
        py = F + 3.4 + j * (ph_ + 1.6) + ph_ / 2
        shell.box(px, py, dz - 0.25, pw_, ph_ * (0.86 if j == 0 else 1), 0.6, lin('#336650'), bev=0.3)
shell.box(dx0 + 3.2, F + 33, dz - 0.6, 0.9, 2.8, 0.5, C['brass'], bev=0.15)
shell.box(dx0 + 4.2, F + 33.8, dz - 1.4, 2.6, 0.55, 0.55, C['brass'], bev=0.2)
shell.box(dx0 - 5.5, F + 33, HD - 0.3, 2.2, 3.2, 0.5, C['cream'], bev=0.2)

# ---- framed prints on the entry wall, left of the door
def print_(x, y, w, h, art):
    furn.box(x, y, HD - 0.5, w + 1.6, h + 1.6, 0.6, C['frame'], bev=0.2)
    furn.box(x, y, HD - 0.85, w, h, 0.1, C['paper'])
    for k, (ax, ay, aw, ah, c) in enumerate(art):  # each shape a step proud of the last (same depth flickered)
        furn.box(x + ax * w, y + ay * h, HD - 1.0 - k * 0.12, aw * w, ah * h, 0.08, lin(c))
# all three well under the roof slope
print_(-36, 22, 15, 20, [(0, 0.12, 0.8, 0.5, '#8ecae6'), (0, -0.25, 0.8, 0.22, '#7fb35c'), (0.18, 0.2, 0.16, 0.12, '#f2c94c'),
                         (-0.15, -0.05, 0.22, 0.24, '#c8643c')])
print_(-14, 30, 12, 12, [(0, 0, 0.6, 0.6, '#c8453a'), (0, 0, 0.3, 0.3, '#f6f1e7')])
print_(-14, 14, 12, 9, [(-0.2, 0, 0.3, 0.6, '#3b6fb0'), (0.2, 0, 0.3, 0.6, '#e0b84a')])

# ================================================================= the view outside (unlit)
SKY = [(0, '#1f2550'), (0.22, '#363a6c'), (0.45, '#6b5487'), (0.64, '#b9707f'), (0.82, '#e9935f'), (0.94, '#f8b56c'), (1, '#ffd393')]
SKY = [(t, lin(c)) for t, c in SKY]
HOR, TOP = 6.0, 150.0

def sky_at(y):
    t = min(1, max(0, (TOP - y) / (TOP - HOR)))
    for (t0, c0), (t1, c1) in zip(SKY, SKY[1:]):
        if t <= t1:
            return mix(c0, c1, (t - t0) / (t1 - t0))
    return SKY[-1][1]

ZS = -HD - 90
ys = [HOR - 20, HOR] + [HOR + (TOP - HOR) * k / 10 for k in range(1, 11)]
xs = [-200 + 400 * k / 8 for k in range(9)]
for ya, yb in zip(ys, ys[1:]):
    for xa, xb in zip(xs, xs[1:]):
        ca, cb = sky_at(ya), sky_at(yb)
        out.quad([(xa, ya, ZS), (xb, ya, ZS), (xb, yb, ZS), (xa, yb, ZS)], ca, [ca, ca, cb, cb])
# the sun's glow just under the horizon
sx, sy, sr = 30.0, HOR + 2, 40.0
cen = out.bm.verts.new((sx, sy, ZS + 0.5))
ring = [out.bm.verts.new((sx + sr * math.cos(a), sy + sr * 0.7 * math.sin(a), ZS + 0.5)) for a in [2 * math.pi * k / 24 for k in range(24)]]
for k in range(24):
    out.bm.faces.new([cen, ring[k], ring[(k + 1) % 24]])
sunc = lin('#ffc77e')
out._fin([cen] + ring, sunc, lambda v: sunc if v is cen else sky_at(v.co.y))
# hills and three layers of town silhouettes with a few warm windows
def skyline(z, base, hmin, hmax, wmin, wmax, c, lit, seed):
    r = random.Random(seed)
    x = -200.0
    while x < 200:
        w_ = r.uniform(wmin, wmax)
        h_ = r.uniform(hmin, hmax)
        out.boxr(x, base, z - 1, x + w_, HOR + h_, z, c)
        if r.random() < 0.3:
            out.prism([(x - 0.5, HOR + h_, z), (x + w_ + 0.5, HOR + h_, z), (x + w_ / 2, HOR + h_ + w_ * 0.45, z)], (0, 0, -1), c)
        nwx, nwy = int(w_ / 3), int(max(0, h_ - 2) / 3.5)
        for i in range(nwx):
            for j in range(nwy):
                if r.random() < lit:
                    wx = x + 1.2 + i * 3
                    wy = HOR + 2 + j * 3.5
                    out.quad([(wx, wy, z + 0.05), (wx + 1.2, wy, z + 0.05), (wx + 1.2, wy + 1.6, z + 0.05), (wx, wy + 1.6, z + 0.05)], C['winlit'])
        x += w_ + r.uniform(0, 2)
hp = [(-200 + 400 * k / 40, HOR + 5 + 6 * math.sin(k * 0.7) + 3 * math.sin(k * 1.9)) for k in range(41)]
for (xa, ya), (xb, yb) in zip(hp, hp[1:]):
    out.quad([(xa, HOR - 30, ZS + 3), (xb, HOR - 30, ZS + 3), (xb, yb, ZS + 3), (xa, ya, ZS + 3)], C['hill'])
skyline(ZS + 15, HOR - 30, 4, 16, 6, 12, C['city1'], 0.06, 1)
skyline(ZS + 30, HOR - 30, 0, 12, 7, 14, C['city2'], 0.09, 2)
skyline(ZS + 45, HOR - 30, -6, 6, 8, 16, C['city3'], 0.11, 3)

# ================================================================= furniture
# round rug: red field, cream and navy borders
def annulus(k, r0, r1, y, c, seg=48):
    for i in range(seg):
        a0, a1 = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
        # wound to face up: the furniture material is one-sided (facing down only the dark rim showed)
        pts = [(r0 * math.cos(a0), y, r0 * math.sin(a0)), (r0 * math.cos(a1), y, r0 * math.sin(a1)),
               (r1 * math.cos(a1), y, r1 * math.sin(a1)), (r1 * math.cos(a0), y, r1 * math.sin(a0))]
        if r0 < 1e-6:
            pts = [pts[0], pts[2], pts[3]]
        k.quad(pts, c)
rings = [(0, 10, 'rug'), (10, 12, 'rugc'), (12, 24, 'rug'), (24, 34, 'rug'), (34, 37, 'rugc'), (37, 44, 'rugn'), (44, 46.5, 'rugc'), (46.5, RUG_R, 'rug')]
for r0, r1, c in rings:
    annulus(furn, r0, r1, RUG_TOP, C[c])
furn.cyl(0, F, 0, RUG_R, RUG_T - 0.02, C['rugn'], seg=48, caps=False)

# gaming table: walnut rounded-square top on an apron and four chunky turned legs
St, R, Tt = TABLE['size'], TABLE['r'], TABLE['t']
furn.rslab(0, -Tt, 0, St, St, Tt, R, C['walnut'], seg=6, bev=0.35)
furn.rslab(0, -Tt - 3, 0, St - 5.2, St - 5.2, 3, R - 2.6, lin('#5c3820'), seg=5)
LEG = 16.2
for sx_ in (-1, 1):
    for sz_ in (-1, 1):
        x, z = sx_ * LEG, sz_ * LEG
        y0 = RUG_TOP
        furn.cyl(x, y0, z, 1.1, 1.2, C['walnut'], seg=10, r2=1.5)
        furn.cyl(x, y0 + 1.2, z, 1.5, 10, C['walnut'], seg=10, r2=1.15)
        furn.ball(x, y0 + 11.9, z, 1.7, C['walnut'], seg=10, sy=0.6)
        furn.cyl(x, y0 + 12.6, z, 1.2, -Tt - 3 - (y0 + 12.6), C['walnut'], seg=10, r2=1.7)

# eight chairs, two per side, mustard and green cushions in turn
def chair(k):
    seatY = F + CHAIR['seat']
    cw_, cd = CHAIR['w'], CHAIR['d']
    cush = C['mustard'] if k % 2 == 0 else C['green']
    for sx_ in (-1, 1):
        for sz_ in (-1, 1):
            x, z = sx_ * (cw_ / 2 - 1.3), sz_ * (cd / 2 - 1.3)
            furn.cyl(x, RUG_TOP, z, 0.85, seatY - 1.6 - RUG_TOP, C['walnut'], seg=8, r2=1.05)
    furn.box(0, seatY - 1.6, 0, cw_, 1.4, cd, C['walnut'], bev=0.45, seg=2)
    furn.box(0, seatY - 0.2, -0.3, cw_ - 1.2, 2.2, cd - 1.6, cush, bev=0.9, seg=2)
    bz = cd / 2 - 1.0
    top = F + CHAIR['back']
    for sx_ in (-1, 1):
        furn.box(sx_ * (cw_ / 2 - 1.3), (seatY + top) / 2, bz, 1.5, top - seatY, 1.5, C['walnut'], bev=0.4)
    furn.box(0, top - 1.4, bz, cw_ - 0.6, 2.8, 1.8, C['walnut'], bev=0.6, seg=2)
    furn.box(0, seatY + 7.5, bz - 0.9, cw_ - 4.4, 9.5, 2.0, cush, bev=0.8, seg=2)
k = 0
for a in range(4):
    for off in (-CHAIR_SIDE, CHAIR_SIDE):
        with furn.at(Ry(a * math.pi / 2) @ Tr(off, 0, CHAIR_DIST)):
            chair(k)
        k += 1

# sofa on the left wall, facing +x: rust velvet, chunky rolled arms, three seat and back cushions
sd = SOFA['depth']
sl = SOFA['z1'] - SOFA['z0']
with furn.at(Tr(-HW + WALL_GAP + sd / 2, F, (SOFA['z0'] + SOFA['z1']) / 2) @ Ry(math.pi / 2)):
    # local: x along the sofa, front = +z... after Ry(90) local +z -> world +x
    for sx_ in (-1, 1):
        for sz_ in (-1, 1):
            furn.cyl(sx_ * (sl / 2 - 2.5), 0, sz_ * (sd / 2 - 2.5), 1.0, 2.5, C['walnut'], seg=8, r2=0.8)
    furn.box(0, 2.5 + 3.5, 0, sl - 1, 7, sd - 1, C['rustd'], bev=1.2, seg=2)
    aw = 6.5
    for sx_ in (-1, 1):
        furn.box(sx_ * (sl / 2 - aw / 2), 2.5 + 9, 0.5, aw, 18, sd, C['rust'], bev=2.4, seg=3)
    furn.box(0, 2.5 + 15, -sd / 2 + 3.5, sl - 2 * aw + 0.5, 23, 7, C['rust'], bev=2.4, seg=3)
    n = 3
    cwid = (sl - 2 * aw) / n
    for i in range(n):
        x = -sl / 2 + aw + cwid * (i + 0.5)
        furn.box(x, 2.5 + 7 + 2.5, 3.2, cwid - 0.5, 5, sd - 9, C['rust'], bev=1.8, seg=3)
        furn.box(x, 2.5 + 20, -sd / 2 + 8.8, cwid - 0.8, 13, 5, C['rust'], bev=2.2, seg=3, ry=0)
    furn.box(-sl / 2 + aw + 6, 2.5 + 17.5, -sd / 2 + 12.8, 8.5, 8.5, 3.0, C['mustard'], bev=2.5, seg=3, ry=0.25)
    furn.box(sl / 2 - aw - 6, 2.5 + 17.5, -sd / 2 + 12.8, 8.5, 8.5, 3.0, C['teal'], bev=2.5, seg=3, ry=-0.3)
    furn.box(sl / 2 - aw - 14, 2.5 + 12.6, 2.0, 10, 0.9, sd - 6, C['rugc'], bev=0.4)  # throw blanket

# game shelf on the left wall towards the door: walnut case, three shelves of colourful game boxes
shd = SHELF['depth']
shl = SHELF['z1'] - SHELF['z0']
shh = KNEE - DROP - 0.6 - F - 1
BOX_C = ['red', 'blue', 'yellow', 'purple', 'teal', 'orange', 'green', 'mustard', 'white']
with furn.at(Tr(-HW + WALL_GAP + shd / 2, F, (SHELF['z0'] + SHELF['z1']) / 2) @ Ry(math.pi / 2)):
    t = 1.0
    furn.box(0, shh / 2, -shd / 2 + 0.3, shl, shh, 0.6, lin('#4d2f1c'))
    for sx_ in (-1, 1):
        furn.box(sx_ * (shl / 2 - t / 2), shh / 2, 0, t, shh, shd, C['walnut'], bev=0.25)
    levels = [0.6, shh * 0.36, shh * 0.68, shh - t]
    for y in levels:
        furn.box(0, y + t / 2 - (0.6 if y == 0.6 else 0), 0, shl - 2 * t, t, shd, C['walnut'], bev=0.25)
    r = random.Random(11)
    for li in range(3):
        y = levels[li] + t
        clear = levels[li + 1] - y
        x = -shl / 2 + t + 0.4
        while x < shl / 2 - t - 3:
            if r.random() < 0.35 and li != 1:
                # a flat stack
                bw = r.uniform(7, 10)
                if x + bw > shl / 2 - t - 0.3:
                    break
                yy = y
                for j in range(r.randint(2, 4)):
                    bh = r.uniform(1.2, 2.2)
                    furn.box(x + bw / 2 + r.uniform(-0.3, 0.3), yy + bh / 2, 0.5, bw, bh, shd - 2.5, C[r.choice(BOX_C)], bev=0.15)
                    yy += bh
                x += bw + 0.5
            else:
                bt = r.uniform(1.6, 3.2)
                bh = min(clear - 0.6, r.uniform(7, 10))
                furn.box(x + bt / 2, y + bh / 2, 0.6, bt, bh, shd - 2.0, C[r.choice(BOX_C)], bev=0.15)
                x += bt + 0.08
    # a dice jar and a little plant on top
    furn.cyl(-6, shh, 0, 2.0, 4.2, lin('#bfe0e8'), seg=12)
    for j in range(5):
        furn.box(-6 + r.uniform(-1, 1), shh + 4.4 + j * 0.2, r.uniform(-1, 1), 1, 1, 1, C[r.choice(['red', 'white', 'yellow', 'blue'])], bev=0.2, ry=r.random())
    furn.cyl(6, shh, 0, 2.2, 3.4, C['terracotta'], seg=12, r2=2.7)
    for j in range(5):
        furn.ball(6 + r.uniform(-1.6, 1.6), shh + 5 + r.uniform(0, 2.5), r.uniform(-1.6, 1.6), 1.8, C[r.choice(['leaf', 'leaf2', 'leaf3'])], seg=8, sy=0.8)

# snack counter on the right wall (front towards -x): cream cabinet, green doors, butcher-block top
cd_, cl, ch_ = COUNTER['depth'], COUNTER['z1'] - COUNTER['z0'], COUNTER['h']
with furn.at(Tr(HW - WALL_GAP - cd_ / 2, F, (COUNTER['z0'] + COUNTER['z1']) / 2) @ Ry(-math.pi / 2)):
    furn.box(0, 1.2, -0.8, cl - 1, 2.4, cd_ - 2.5, lin('#2a3a30'))
    furn.box(0, 2.4 + (ch_ - 4.2) / 2, -0.4, cl - 0.4, ch_ - 4.2, cd_ - 1.6, C['cream'], bev=0.4, seg=2)
    dw = (cl - 2.4) / 3
    for i in range(3):
        x = -cl / 2 + 1.2 + dw * (i + 0.5)
        furn.box(x, 2.4 + (ch_ - 8) / 2 + 0.6, cd_ / 2 - 1.0, dw - 0.6, ch_ - 9.2, 0.8, C['forest'], bev=0.3)
        furn.box(x, ch_ - 5.2 + 0.4, cd_ / 2 - 1.0, dw - 0.6, 2.4, 0.8, C['forest'], bev=0.3)
        furn.box(x, ch_ - 9.2, cd_ / 2 - 0.3, 3, 0.6, 0.7, C['brass'], bev=0.2)
    furn.box(0, ch_ - 0.9, 0, cl + 0.8, 1.8, cd_ + 0.4, C['butcher'], bev=0.35, seg=2)
    # on top: popcorn bowl, bottles, a jar of sweets, a tray of glasses
    top = ch_
    furn.cyl(-cl / 2 + 7, top, 1, 3.6, 2.6, C['red'], seg=16, r2=4.6)
    for j in range(14):
        a = j * 2.4
        furn.ball(-cl / 2 + 7 + math.cos(a) * (j % 4) * 0.9, top + 2.8 + (j % 3) * 0.4, 1 + math.sin(a) * (j % 4) * 0.9, 1.0, C['pop'], seg=6)
    for j, c in enumerate(['bottle', 'red', 'bottle', 'orange']):  # towards the front: at the back they stood in the wall plate and a rafter
        x = -2 + j * 2.4
        furn.cyl(x, top, 2.5, 0.95, 5.5, C[c], seg=10)
        furn.cyl(x, top + 5.5, 2.5, 0.95, 1.6, C[c], seg=10, r2=0.4)
        furn.cyl(x, top + 7.1, 2.5, 0.42, 0.9, C['brass'], seg=8)
    furn.cyl(cl / 2 - 7, top, 0, 2.4, 5.2, lin('#cfe6ee'), seg=14)
    furn.cyl(cl / 2 - 7, top + 5.2, 0, 2.6, 0.9, C['walnut'], seg=14)
    for j in range(8):
        furn.ball(cl / 2 - 7 + random.Random(j).uniform(-1.3, 1.3), top + 0.9 + j * 0.45, random.Random(j + 9).uniform(-1.3, 1.3), 0.7,
                  C[['red', 'yellow', 'blue', 'orange'][j % 4]], seg=6)

# mini fridge: rounded retro mint, chrome handle
fd_, fl, fh = FRIDGE['depth'], FRIDGE['z1'] - FRIDGE['z0'], FRIDGE['h']
with furn.at(Tr(HW - WALL_GAP - fd_ / 2, F, (FRIDGE['z0'] + FRIDGE['z1']) / 2) @ Ry(-math.pi / 2)):
    for sx_ in (-1, 1):
        furn.cyl(sx_ * (fl / 2 - 2), 0, fd_ / 2 - 3, 0.8, 1.5, C['chrome'], seg=8)
        furn.cyl(sx_ * (fl / 2 - 2), 0, -fd_ / 2 + 3, 0.8, 1.5, C['chrome'], seg=8)
    furn.box(0, 1.5 + (fh - 1.5) / 2, 0, fl, fh - 1.5, fd_, C['mint'], bev=2.6, seg=4)
    # door seam, handles and badge on the flat front (clear of the 2.6 rounded edge, touching the door)
    furn.box(0, fh * 0.66, fd_ / 2 + 0.05, fl - 6.4, 0.35, 0.6, lin('#7fb8a4'))
    furn.box(fl / 2 - 4.6, fh * 0.45, fd_ / 2 + 0.45, 0.9, 7, 1.0, C['chrome'], bev=0.35)
    furn.box(fl / 2 - 4.6, fh * 0.82, fd_ / 2 + 0.45, 0.9, 4, 1.0, C['chrome'], bev=0.35)
    furn.box(-fl / 2 + 5.6, fh * 0.9, fd_ / 2 + 0.1, 3.5, 1.2, 0.3, C['chrome'], bev=0.2)

# beanbag: a squashy orange drop
bx, bz, br = BEANBAG['x'], BEANBAG['z'], BEANBAG['r']
vs = furn.ball(bx, F + br * 0.5, bz, br, C['orange'], seg=20, sy=0.55)
for v in vs:  # sat-in dent and a flat bottom
    d = math.hypot(v.co.x - bx + 2, v.co.z - bz)
    if v.co.y > F + br * 0.62 and d < br * 0.6:
        v.co.y -= (1 - d / (br * 0.6)) * br * 0.22
    v.co.y = max(v.co.y, F + 0.3)
furn.box(bx - 4, F + br * 0.62, bz + 1, 9, 1.0, 6, C['teal'], bev=0.45, ry=0.6)  # a comic on it

# plants: tall leafy plant either side of the window, a trailing one by the sofa
def plant(x, z, s, seed):
    r = random.Random(seed)
    furn.cyl(x, F, z, 3.4 * s, 7.5 * s, C['terracotta'], seg=14, r2=4.2 * s)
    furn.cyl(x, F + 7.5 * s, z, 4.4 * s, 1.0 * s, lin('#b5573a'), seg=14)
    furn.cyl(x, F + 8.5 * s + 0.03, z, 3.9 * s, 0.15, C['soil'], seg=14)  # on the rim, not level with it (z-fighting)
    for j in range(9):
        a = j * 2.39996
        rr = r.uniform(1.0, 4.0) * s
        y = F + (10 + j * 2.3 + r.uniform(0, 2)) * s
        furn.cyl(x + math.cos(a) * rr * 0.4, F + 8 * s, z + math.sin(a) * rr * 0.4, 0.25 * s, y - F - 8 * s, C['leaf3'], seg=5)
        furn.ball(x + math.cos(a) * rr, y, z + math.sin(a) * rr, (3.2 - j * 0.12) * s, C[r.choice(['leaf', 'leaf2', 'leaf3'])], seg=8, sy=0.45,
                  sx=1.3)
plant(-HW + 9, -HD + 9, 1.0, 1)
plant(HW - 9, -HD + 9, 0.9, 2)
plant(-HW + 7, SOFA['z0'] - 6, 0.7, 3)

# pendant lamps over the table: cord, brass cap, forest-green enamel shade, lit diffuser
for (px, py, pz) in PENDANTS:
    furn.box(px, PURLIN_BOTTOM - 0.3, pz, 2.4, 0.6, 2.4, C['brass'], bev=0.2)
    furn.cyl(px, py + 5.4, pz, 0.18, PURLIN_BOTTOM - py - 5.4, C['cord'], seg=6)
    furn.cyl(px, py + 4.2, pz, 0.9, 1.4, C['brass'], seg=10, r2=0.7)
    furn.cyl(px, py - 2.0, pz, SHADE_R, 6.2, C['shade'], seg=20, r2=1.2, caps=False)
    furn.cyl(px, py - 2.3, pz, SHADE_R + 0.25, 0.3, C['brass'], seg=20, caps=False)
    glow.cyl(px, py - 1.9, pz, SHADE_R - 0.15, 0.01, C['glowc'], seg=20)
    glow.ball(px, py - 0.2, pz, 1.3, C['bulb'], seg=8)

# fairy lights over the window: a dark wire between little warm bulbs
fp = fairy_points()
for a, b in zip(fp, fp[1:]):
    va, vb = Vector(a), Vector(b)
    m = (va + vb) / 2
    d = vb - va
    ang = math.atan2(d.y, d.x)
    with furn.at(Tr(*m) @ Matrix.Rotation(ang, 4, 'Z')):
        furn.box(0, 0, 0, d.length, 0.14, 0.14, C['cord'])
for p in fp:
    furn.cyl(p[0], p[1] - 0.2, p[2], 0.25, 0.4, C['cord'], seg=6)
    glow.ball(p[0], p[1] - 0.75, p[2], 0.42, C['bulb'], seg=6, sy=1.3)

# ================================================================= build, bake, export
coll = bpy.data.collections.get('room')
if coll:
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
else:
    coll = bpy.data.collections.new('room')
    bpy.context.scene.collection.children.link(coll)
objs = {k.name: k.obj(coll) for k in (shell, furn, glass, out, glow)}

def bake_ao(objs, dist=7.0, strength=0.7):
    """soft contact shadows baked into the vertex colours (Cycles AO, the room on its own)"""
    sc = bpy.context.scene
    engine, samples = sc.render.engine, sc.cycles.samples
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 32
    sc.world = sc.world or bpy.data.worlds.new('World')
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
    sc.render.engine, sc.cycles.samples = engine, samples

bake_ao([objs['room_shell'], objs['room_furn']])
bpy.ops.object.select_all(action='DESELECT')
for o in objs.values():
    o.select_set(True)
bpy.context.view_layer.objects.active = objs['room_shell']
bpy.ops.export_scene.gltf(filepath=OUT_GLB, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_normals=True)
bpy.ops.wm.save_mainfile()
RESULT = {'size': os.path.getsize(OUT_GLB), 'verts': {k: len(o.data.vertices) for k, o in objs.items()},
          'tris': {k: sum(len(p.vertices) - 2 for p in o.data.polygons) for k, o in objs.items()}}
