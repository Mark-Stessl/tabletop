# Stadtgold centre diorama: a whole little city inside the ring of spaces.
# Run in Blender (assets/props.blend): builds collection "city" and exports
# client/src/scene/stadtgold/models/city.glb plus the dice colliders in cityColliders.ts.
#
# Districts (Blender coords, x right, y away from the players; three.js z = -y):
#  - centre: Stadtpark, a round park where the dice land (piggy bank on the fountain), ring road
#  - back right: downtown, a street grid packed with skyscrapers round the Goldspire
#  - back left: the old town round the market square (chance deck): terraced houses, church, town hall
#  - front left: the harbour basin: container port with cranes, cruise ship, pier with the Ferris
#    wheel, fish market, lighthouse, boats (the water is its own object, animated in the game)
#  - front right: the stadium, villas with gardens and pools, the beach promenade (community deck)
# Glass, lit windows and steel are split off into their own meshes (city_glass, city_lit, city_metal) so the
# game can give them reflective, glowing and metallic materials.
# Everything stays inside LIMIT; the band beyond holds the street landmarks.
import bpy, bmesh, math, random, os
from mathutils import Matrix, Vector

ROOT = os.path.dirname(bpy.data.filepath)  # assets/
OUT_GLB = os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'models', 'city.glb')
OUT_TS = os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'cityColliders.ts')

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

P = {k: lin(v) for k, v in dict(
    pave='#d9d2c3', pave2='#e8e0cf', cobble='#cdb79a', curb='#b3a892', asphalt='#4d5157', line='#f2ede0', walk='#c9c4ba',
    grass='#7fc25a', grass2='#95cf6c', lawn='#6fb04e', path='#e8d6a8', sand='#f0dcaa', deep='#1d6fa8', shallow='#4fc8d4',
    stone='#cfc6b4', stone2='#b9ae99', rock='#8d8a84', quay='#a9a49a', concrete='#bfbcb4', white='#f6f2ea', red='#d2463a',
    cream='#efe3c8', terracotta='#cf6a40', sage='#9fb88d', ochre='#e0aa45', sky='#8fcbe8', rose='#e8a9bb', lav='#b9a8da',
    mint='#a6dcc4', peach='#f3bf98', brick='#a8523a', brick2='#8e4532', droof='#5c3a2e', slate='#4a5668', roofred='#b04a32',
    roofgreen='#5f8f6a', copper='#6fb3a0', wood='#8a5a3a', dwood='#6b4529', glass='#3d4f66', warm='#ffd27e', lamp='#fff1c4',
    leaf='#4f9a45', leaf2='#78b04f', leaf3='#3f8240', autumn='#e0a03a', pink='#ec7fb0', yellow='#f5cc4a', orange='#f08a3a',
    navy='#274c77', iron='#3b3f45', gold='#e6bb45', water='#7fd3e6', hull='#d2463a', hull2='#2c3e5c', pool='#5ad0ea',
    g1='#5d8fc0', g2='#7fb2d4', g3='#466f9c', g4='#8cc3cf', g5='#9aa9b8', g6='#c2a37a', frame='#e8ebef', frame2='#cfd3d9',
    pitch='#5fb048', pitch2='#6fc057', seat='#d2463a', seat2='#2f6db0', tank='#9a7b5a',
).items()}
CONT = [P[k] for k in ('red', 'navy', 'ochre', 'sage', 'orange', 'g3', 'brick', 'mint', 'white')]

class B:
    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')
        self.M = None  # optional local frame for box / gable / cyl

    def _m(self, m):
        return self.M @ m if self.M else m

    def _paint(self, verts, c):
        for f in {f for v in verts for f in v.link_faces}:
            for l in f.loops:
                l[self.col] = c

    def box(self, x, y, z, w, d, h, c, rz=0):
        m = Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((w, d, h, 1))
        r = bmesh.ops.create_cube(self.bm, size=1, matrix=self._m(m))
        self._paint(r['verts'], c)

    def gable(self, x, y, z, w, d, h, c, rz=0, over=0.02):
        w2, d2 = w / 2 + over, d / 2 + over
        pts = [(-w2, -d2, 0), (w2, -d2, 0), (w2, d2, 0), (-w2, d2, 0), (-w2, 0, h), (w2, 0, h)]
        faces = [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]
        m = self._m(Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z'))
        vs = [self.bm.verts.new(m @ Vector(p)) for p in pts]
        for f in faces:
            self.bm.faces.new([vs[i] for i in f])
        self._paint(vs, c)

    def pyramid(self, x, y, z, w, d, h, c):
        m = self._m(Matrix.Identity(4))
        vs = [self.bm.verts.new(m @ Vector((x + a, y + b, z))) for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]
        top = self.bm.verts.new(m @ Vector((x, y, z + h)))
        for i in range(4):
            self.bm.faces.new([vs[i], vs[(i + 1) % 4], top])
        self.bm.faces.new(list(reversed(vs)))
        self._paint(vs + [top], c)

    def cyl(self, x, y, z, r, h, c, seg=16, r2=None, axis='z', sx=1.0, sy=1.0):
        rot = Matrix.Identity(4) if axis == 'z' else Matrix.Rotation(math.pi / 2, 4, 'Y' if axis == 'x' else 'X')
        m = Matrix.Translation((x, y, z + (h / 2 if axis == 'z' else 0))) @ Matrix.Diagonal((sx, sy, 1, 1)) @ rot
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=self._m(m))
        self._paint(res['verts'], c)

    def sphere(self, x, y, z, r, c, sz=1.0, seg=10):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(5, seg // 2), radius=r,
                                        matrix=self._m(Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sz, 1))))
        self._paint(res['verts'], c)

    def poly(self, pts, z, c, centre=None, cc=None):
        if centre is None:
            vs = [self.bm.verts.new((p[0], p[1], z)) for p in pts]
            f = self.bm.faces.new(vs)
            bmesh.ops.triangulate(self.bm, faces=[f])
            self._paint(vs, c)
            return
        cv = self.bm.verts.new((centre[0], centre[1], z))
        vs = [self.bm.verts.new((p[0], p[1], z)) for p in pts]
        n = len(vs)
        for i in range(n):
            f = self.bm.faces.new([cv, vs[i], vs[(i + 1) % n]])
            for l in f.loops:
                l[self.col] = cc if l.vert is cv else c

    def ring(self, x, y, r0, r1, z, c, seg=64, a0=0.0, a1=math.tau):
        full = a1 - a0 >= math.tau - 1e-6
        n = seg if full else seg + 1
        ang = [a0 + (a1 - a0) * i / seg for i in range(n)]
        a = [self.bm.verts.new((x + math.cos(t) * r0, y + math.sin(t) * r0, z)) for t in ang]
        b = [self.bm.verts.new((x + math.cos(t) * r1, y + math.sin(t) * r1, z)) for t in ang]
        for i in range(seg):
            j = (i + 1) % n
            self.bm.faces.new([a[i], a[j], b[j], b[i]])
        self._paint(a + b, c)

    def disc(self, x, y, r, z, c, seg=40):
        self.poly([(x + math.cos(t) * r, y + math.sin(t) * r) for t in (i / seg * math.tau for i in range(seg))], z, c)

    def take(self, colors):
        """move every face painted in one of the colours into a new builder (own material in the game)"""
        out = B()
        keys = [tuple(round(v, 3) for v in c[:3]) for c in colors]
        gone = []
        for f in self.bm.faces:
            c = tuple(round(v, 3) for v in f.loops[0][self.col][:3])
            if c not in keys:
                continue
            vs = [out.bm.verts.new(l.vert.co) for l in f.loops]
            nf = out.bm.faces.new(vs)
            for l, ol in zip(nf.loops, f.loops):
                l[out.col] = ol[self.col]
            gone.append(f)
        bmesh.ops.delete(self.bm, geom=gone, context='FACES')
        return out

    def done(self, name, col):
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        me.color_attributes.active_color_name = 'Col'
        o = bpy.data.objects.new(name, me)
        col.objects.link(o)
        return o

rng = random.Random(11)
COLL = []  # dice colliders (Blender coords): (x, y, hw, hd, h, rz)

def collide(x, y, w, d, h, rz=0):
    COLL.append((x, y, w / 2, d / 2, h, rz))

E = 5.85      # half of the centre panel
LIMIT = 4.05  # city content stays inside; the band beyond holds the street landmarks
PARK_R = 1.8
ROAD_R0, ROAD_R1 = 1.86, 2.16
AVE = 0.17    # half width of the avenues
DECKS = [(-2.75, 2.75), (2.75, -2.75)]  # card decks (chance: old town, community: beach side)
# the squares the card decks lie on: rectangles along the decks (long side towards the centre / corner)
PL_IN = [(1.2, 0.9), (1.12, 0.84)]   # paved part (half length, half width) per deck
PL_OUT = [(1.2, 0.9), (1.42, 1.14)]  # with the beach round the community square
UD = (math.sqrt(0.5), -math.sqrt(0.5))  # a deck's long axis (Blender)
VD = (math.sqrt(0.5), math.sqrt(0.5))

def plaza_pt(k, u, v):
    dx, dy = DECKS[k]
    return dx + u * UD[0] + v * VD[0], dy + u * UD[1] + v * VD[1]

def clip_square(pts, L):
    """clip a convex polygon to |x|, |y| <= L (the squares must not reach into the landmark band)"""
    for axis, sign in ((0, 1), (0, -1), (1, 1), (1, -1)):
        out = []
        for i, a in enumerate(pts):
            c = pts[i - 1]
            ina, inc = sign * a[axis] <= L, sign * c[axis] <= L
            if ina != inc:
                t = (sign * L - c[axis]) / (a[axis] - c[axis])
                out.append((c[0] + (a[0] - c[0]) * t, c[1] + (a[1] - c[1]) * t))
            if ina:
                out.append(a)
        pts = out
    return pts

def plaza_rect(k, hl, hw):
    return clip_square([plaza_pt(k, su * hl, sv * hw) for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))], LIMIT)

def inside(p, m=0.06):
    return max(abs(p[0]), abs(p[1])) <= LIMIT - m

def in_plaza(x, y, m=0.0):
    for k, (dx, dy) in enumerate(DECKS):
        rx, ry = x - dx, y - dy
        u, v = rx * UD[0] + ry * UD[1], rx * VD[0] + ry * VD[1]
        if abs(u) < PL_OUT[k][0] + m and abs(v) < PL_OUT[k][1] + m:
            return True
    return False

# yaw of a building whose front looks at the square from its long side sv (+1 / -1) or end su
SIDE_RZ = {1: -math.pi / 4, -1: 3 * math.pi / 4}
END_RZ = {1: -3 * math.pi / 4, -1: math.pi / 4}
S = 1.5       # trees against the figures
FLC = 0.22    # storey of the old houses

# ---- occupancy (keeps buildings, trees and props apart)
CELL = 0.04
occ = set()

def _cells(x, y, w, d, rz=0.0, pad=0.0):
    c, s = math.cos(rz), math.sin(rz)
    hw, hd = w / 2 + pad, d / 2 + pad
    r = math.hypot(hw, hd)
    out = []
    for i in range(int((x - r) / CELL) - 1, int((x + r) / CELL) + 2):
        for j in range(int((y - r) / CELL) - 1, int((y + r) / CELL) + 2):
            px, py = i * CELL - x, j * CELL - y
            if abs(px * c + py * s) <= hw and abs(-px * s + py * c) <= hd:
                out.append((i, j))
    return out

def claim(x, y, w, d, rz=0.0):
    occ.update(_cells(x, y, w, d, rz, 0.01))

def land_ok(px, py):
    """a point on dry, built-up land (not park, roads, plazas, water, edge band)"""
    if max(abs(px), abs(py)) > LIMIT:
        return False
    if math.hypot(px, py) < ROAD_R1 + 0.1:
        return False
    if abs(px) < AVE + 0.1 or abs(py) < AVE + 0.1:
        return False
    if in_plaza(px, py, 0.06):
        return False
    if in_water(px, py):
        return False
    return True

def fits(x, y, w, d, rz=0.0):
    c, s = math.cos(rz), math.sin(rz)
    for u in (-1, 0, 1):
        for v in (-1, 0, 1):
            if not land_ok(x + u * w / 2 * c - v * d / 2 * s, y + u * w / 2 * s + v * d / 2 * c):
                return False
    return not any(cell in occ for cell in _cells(x, y, w, d, rz))

# ---- the harbour basin (front left): a rounded rectangle of water with quays
WX0, WX1, WY0, WY1, WRAD = -3.98, -1.5, -3.98, -1.5, 0.55

def in_water(x, y, margin=0.06):
    """inside the basin (plus a quay margin)"""
    cx = min(max(x, WX0 + WRAD), WX1 - WRAD)
    cy = min(max(y, WY0 + WRAD), WY1 - WRAD)
    if math.hypot(x - cx, y - cy) > WRAD + margin:
        return False
    return math.hypot(x, y) > ROAD_R1 + 0.25 - margin

def basin_outline(inset=0.0, n=14):
    pts = []
    corners = [(WX1 - WRAD, WY1 - WRAD, 0), (WX0 + WRAD, WY1 - WRAD, 90), (WX0 + WRAD, WY0 + WRAD, 180), (WX1 - WRAD, WY0 + WRAD, 270)]
    for cx, cy, a0 in corners:
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + math.cos(a) * (WRAD - inset), cy + math.sin(a) * (WRAD - inset)))
    # the inner corner bends round the ring road
    out = []
    for x, y in pts:
        r = math.hypot(x, y)
        lim = ROAD_R1 + 0.25 + inset
        if r < lim:
            x, y = x / r * lim, y / r * lim
        out.append((x, y))
    return out

# =================================================================== ground
g = B()
g.box(0, 0, 0, 2 * E, 2 * E, 0.006, P['pave'])
for sx, sy, w, d in ((0, E - 0.04, 2 * E, 0.08), (0, -E + 0.04, 2 * E, 0.08), (E - 0.04, 0, 0.08, 2 * E), (-E + 0.04, 0, 0.08, 2 * E)):
    g.box(sx, sy, 0, w, d, 0.016, P['curb'])
# district grounds
Q = LIMIT + 0.05
g.poly([(0.2, 0.2), (Q, 0.2), (Q, Q), (0.2, Q)], 0.0064, P['concrete'])      # downtown
g.poly([(-0.2, 0.2), (-0.2, Q), (-Q, Q), (-Q, 0.2)], 0.0064, P['cobble'])    # old town
g.poly([(0.2, -0.2), (0.2, -Q), (Q, -Q), (Q, -0.2)], 0.0064, P['grass2'])    # villas / stadium
g.poly([(-0.2, -0.2), (-Q, -0.2), (-Q, -Q), (-0.2, -Q)], 0.0064, P['quay'])  # harbour
# park
g.disc(0, 0, PARK_R, 0.0072, P['grass'], seg=72)
g.ring(0, 0, 0.9, 1.04, 0.0078, P['path'], seg=56)
for rz in (0, math.pi / 2):
    g.box(0, 0, 0.0074, 2 * PARK_R - 0.05, 0.2, 0.0004, P['path'], rz=rz)
for (fx, fy), c in zip(((0.92, 0.92), (-0.92, 0.92), (-0.92, -0.92), (0.92, -0.92)), (P['pink'], P['yellow'], P['lav'], P['red'])):
    g.disc(fx, fy, 0.2, 0.0079, P['lawn'], seg=20)
    for k in range(7):
        a = k / 7 * math.tau
        g.sphere(fx + math.cos(a) * 0.12, fy + math.sin(a) * 0.12, 0.02, 0.032, c, sz=0.7, seg=6)
    g.sphere(fx, fy, 0.025, 0.042, c, sz=0.7, seg=6)
# the bank's plinth: a wide fountain basin with a stepped stone base the big piggy bank stands on
g.cyl(0, 0, 0.007, 0.86, 0.03, P['stone2'], seg=48)
g.cyl(0, 0, 0.037, 0.8, 0.04, P['stone'], seg=48)
g.disc(0, 0, 0.74, 0.078, P['water'], seg=48)
g.cyl(0, 0, 0.07, 0.62, 0.05, P['stone'], seg=40)
g.cyl(0, 0, 0.12, 0.6, 0.012, P['gold'], seg=40)
for k in range(8):
    a = (k + 0.5) / 8 * math.tau
    g.cyl(math.cos(a) * 0.7, math.sin(a) * 0.7, 0.07, 0.025, 0.06, P['stone2'], seg=8)
collide(0, 0, 1.7, 1.7, 0.13)
# roads: ring, four avenues, the downtown grid; sidewalks along them
g.ring(0, 0, ROAD_R0 - 0.05, ROAD_R0, 0.0084, P['walk'], seg=96)
g.ring(0, 0, ROAD_R1, ROAD_R1 + 0.06, 0.0084, P['walk'], seg=96)
g.ring(0, 0, ROAD_R0, ROAD_R1, 0.0082, P['asphalt'], seg=96)
for i in range(48):
    a = i / 48 * math.tau
    r = (ROAD_R0 + ROAD_R1) / 2
    g.box(math.cos(a) * r, math.sin(a) * r, 0.0083, 0.09, 0.014, 0.0004, P['line'], rz=a + math.pi / 2)

def street(x0, y0, x1, y1, hw=AVE, dash=True):
    L = math.hypot(x1 - x0, y1 - y0)
    a = math.atan2(y1 - y0, x1 - x0)
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    g.box(mx, my, 0.0080, L, 2 * hw + 0.1, 0.0004, P['walk'], rz=a)
    g.box(mx, my, 0.0081, L, 2 * hw, 0.0004, P['asphalt'], rz=a)
    if dash:
        s = 0.15
        while s < L - 0.1:
            g.box(x0 + math.cos(a) * s, y0 + math.sin(a) * s, 0.0083, 0.11, 0.014, 0.0004, P['line'], rz=a)
            s += 0.28

for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    street(ca * (ROAD_R1 - 0.02), sa * (ROAD_R1 - 0.02), ca * LIMIT, sa * LIMIT)
DT_ST = (1.52, 2.78)  # downtown cross streets
DT_HW = 0.11
for v in DT_ST:
    y0 = math.sqrt(max(0.0, (ROAD_R1 - 0.02) ** 2 - v * v)) if v < ROAD_R1 else AVE
    street(v, max(AVE, y0), v, LIMIT, DT_HW)
    street(max(AVE, y0), v, LIMIT, v, DT_HW)
    # zebra crossings where the grid meets the avenues
    for k in range(5):
        g.box(v - 0.08 + k * 0.04, AVE + 0.05, 0.0084, 0.02, 0.07, 0.0004, P['line'])
        g.box(AVE + 0.05, v - 0.08 + k * 0.04, 0.0084, 0.07, 0.02, 0.0004, P['line'])
# deck plazas: the market square (old town) and the beach promenade
for k, c1 in ((0, P['cobble']), (1, P['curb'])):
    hl, hw = PL_OUT[k]
    if k == 1:
        g.poly(plaza_rect(k, hl, hw), 0.0076, P['sand'])
    hl, hw = PL_IN[k]
    g.poly(plaza_rect(k, hl + 0.05, hw + 0.05), 0.0077, P['curb'])
    g.poly(plaza_rect(k, hl, hw), 0.0079, P['pave2'])
    for inset in (0.12, 0.2):
        pts = plaza_rect(k, hl - inset, hw - inset)
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            if math.hypot(bx - ax, by - ay) < 0.05:
                continue
            g.box((ax + bx) / 2, (ay + by) / 2, 0.0081, math.hypot(bx - ax, by - ay) + 0.03, 0.03, 0.0004, c1, rz=math.atan2(by - ay, bx - ax))
# harbour: quay edge round the basin
g.poly(basin_outline(-0.07), 0.0068, P['stone2'])
GROUND = g

# the water is its own object (animated waves in the game); colour: deep in the middle, light at the quays
wt = B()
wt.poly(basin_outline(0.0), 0.0074, P['shallow'], centre=((WX0 + WX1) / 2, (WY0 + WY1) / 2), cc=P['deep'])
WATER = wt

# =================================================================== props
b = B()

def tree(x, y, s=1.0, kind=None):
    kind = kind or rng.choice(('round', 'round', 'cone', 'double'))
    leaf = rng.choice((P['leaf'], P['leaf2'], P['leaf3'], P['leaf'], P['leaf3']))
    shade = rng.choice((P['leaf3'], P['leaf'])) if leaf is not P['leaf3'] else P['leaf']
    b.cyl(x, y, 0, 0.02 * s, 0.16 * s, P['dwood'], seg=7, r2=0.014 * s)
    if kind == 'round':
        # a full crown of overlapping leaf clusters in two greens, with a couple of branches
        for k in range(2):
            a = rng.uniform(0, math.tau)
            b.box(x + math.cos(a) * 0.03 * s, y + math.sin(a) * 0.03 * s, 0.13 * s, 0.07 * s, 0.012 * s, 0.012 * s, P['dwood'], rz=a)
        b.sphere(x, y, 0.23 * s, 0.1 * s, leaf, seg=10)
        for k in range(5):
            a = k / 5 * math.tau + rng.uniform(-0.3, 0.3)
            r = rng.uniform(0.055, 0.075) * s
            b.sphere(x + math.cos(a) * 0.07 * s, y + math.sin(a) * 0.07 * s, rng.uniform(0.19, 0.27) * s, r, shade if k % 2 else leaf, seg=8)
        b.sphere(x + rng.uniform(-0.02, 0.02) * s, y, 0.31 * s, 0.065 * s, leaf, seg=8)
        top = 0.38 * s
    elif kind == 'cone':
        # a fir: three tiers
        for k in range(3):
            b.cyl(x, y, (0.07 + k * 0.09) * s, (0.11 - k * 0.025) * s, (0.16 - k * 0.025) * s, P['leaf3'] if k % 2 == 0 else leaf, seg=9, r2=0.0)
        top = 0.4 * s
    elif kind == 'palm':
        b.cyl(x, y, 0, 0.016 * s, 0.34 * s, P['wood'], seg=6, r2=0.011 * s)
        for k in range(6):
            a = k / 6 * math.tau
            b.box(x + math.cos(a) * 0.07 * s, y + math.sin(a) * 0.07 * s, 0.31 * s, 0.15 * s, 0.035 * s, 0.012 * s, P['leaf2'], rz=a)
        top = 0.36 * s
    else:
        b.sphere(x, y, 0.19 * s, 0.1 * s, leaf, seg=9)
        b.sphere(x + 0.04 * s, y - 0.03 * s, 0.29 * s, 0.075 * s, leaf, seg=8)
        top = 0.36 * s
    collide(x, y, 0.2 * s, 0.2 * s, top)

def lamp(x, y):
    b.cyl(x, y, 0, 0.012, 0.3, P['iron'], seg=6)
    b.box(x, y, 0.3, 0.05, 0.05, 0.05, P['lamp'])
    b.pyramid(x, y, 0.35, 0.06, 0.06, 0.03, P['iron'])

CAR_COLS = [P[k] for k in ('red', 'yellow', 'sky', 'white', 'navy', 'orange', 'mint', 'yellow')]

def car(x, y, a, c=None):
    c = c or rng.choice(CAR_COLS)
    b.M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z')
    b.box(0, 0, 0.012, 0.15, 0.075, 0.035, c)
    b.box(-0.01, 0, 0.047, 0.08, 0.066, 0.03, P['glass'])
    b.box(-0.01, 0, 0.077, 0.08, 0.066, 0.006, c)
    for sx in (-0.045, 0.045):
        for sy in (-0.038, 0.038):
            b.box(sx, sy, 0, 0.03, 0.012, 0.026, P['iron'])
    b.M = None

# park: trees, benches; lamps on the plazas
for i in range(20):
    a = (i + 0.5) / 20 * math.tau
    if min(abs(((a + math.pi / 4) % (math.pi / 2)) - math.pi / 4), 9) < 0.14:
        continue
    r = 1.55 + rng.uniform(-0.05, 0.08)
    tree(math.cos(a) * r, math.sin(a) * r, rng.uniform(0.95, 1.2) * S)
for k in range(4):
    for da in (-0.3, 0.3):
        a = k * math.pi / 2 + math.pi / 4 + da
        b.box(math.cos(a) * 1.1, math.sin(a) * 1.1, 0, 0.18, 0.05, 0.035, P['wood'], rz=a + math.pi / 2)
for k in range(2):
    hl, hw = PL_IN[k]
    for su in (-1, 1):
        for sv in (-1, 0, 1):
            if inside(plaza_pt(k, su * (hl - 0.04), sv * (hw - 0.04))):
                lamp(*plaza_pt(k, su * (hl - 0.04), sv * (hw - 0.04)))
    for sv in (-1, 1):
        lamp(*plaza_pt(k, 0, sv * (hw - 0.04)))
# traffic moves in the game (city_car_* along TRAFFIC routes, written to cityLife.ts)
# avenue trees (where there is land beside the road)
for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    s = 2.5
    while s < LIMIT - 0.2:
        for side in (-1, 1):
            x, y = ca * s - sa * side * (AVE + 0.1), sa * s + ca * side * (AVE + 0.1)
            if not in_water(x, y, 0.15) and not (x > 0 and y > 0):
                tree(x, y, 0.6 * S, 'round')
        s += 0.55

# =================================================================== buildings
WALLS = [P[k] for k in ('cream', 'terracotta', 'sage', 'ochre', 'sky', 'rose', 'white', 'lav', 'mint', 'peach', 'brick', 'cream')]
ROOFS = [P[k] for k in ('droof', 'slate', 'roofred', 'roofred', 'slate', 'droof', 'roofgreen')]
AWN = [(P['red'], P['white']), (P['navy'], P['white']), (P['leaf3'], P['cream']), (P['ochre'], P['white']), (P['pink'], P['white'])]

def rowhouse(x, y, rz, w, d, floors, wall=None, shop=0.5):
    """a terraced town house, its front (local -y) on the street"""
    wall = wall or rng.choice(WALLS)
    roofc = rng.choice(ROOFS)
    H = floors * FLC
    b.M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rz, 4, 'Z')
    b.box(0, 0, 0, w, d, H, wall)
    b.box(0, 0, 0, w + 0.008, d + 0.008, 0.03, P['stone'])
    b.box(0, 0, H, w + 0.016, d + 0.016, 0.02, P['white'])
    yf = -d / 2
    n = max(1, round(w / 0.12))
    shutters = rng.random() < 0.35
    balcony = rng.random() < 0.4
    for f in range(1, floors):
        z = f * FLC + 0.06
        b.box(0, yf - 0.002, z - 0.013, w * 0.9, 0.008, 0.011, P['white'])
        for k in range(n):
            lx = (k - (n - 1) / 2) * (w * 0.8 / n)
            b.box(lx, yf - 0.002, z - 0.006, 0.064, 0.006, 0.112, P['white'])           # frame
            b.box(lx, yf - 0.006, z, 0.05, 0.004, 0.1, P['warm'] if rng.random() < 0.25 else P['glass'])
            b.box(lx, yf - 0.0085, z, 0.005, 0.002, 0.1, P['white'])                  # glazing bars
            b.box(lx, yf - 0.0085, z + 0.06, 0.05, 0.002, 0.005, P['white'])
            b.box(lx, yf - 0.012, z - 0.012, 0.074, 0.02, 0.008, P['stone'])          # sill
            if shutters:
                for s_ in (-1, 1):
                    b.box(lx + s_ * 0.042, yf - 0.006, z, 0.018, 0.006, 0.1, roofc)
        if balcony and f % 2 == 1 and w > 0.2:
            bw = w * 0.62
            b.box(0, yf - 0.03, z - 0.018, bw, 0.06, 0.01, P['stone'])
            b.box(0, yf - 0.058, z - 0.008, bw, 0.004, 0.045, P['iron'])
            for s_ in (-1, 1):
                b.box(s_ * bw / 2, yf - 0.03, z - 0.008, 0.004, 0.06, 0.045, P['iron'])
            if rng.random() < 0.6:
                b.sphere(bw * 0.35, yf - 0.03, z + 0.01, 0.018, rng.choice((P['leaf'], P['pink'], P['leaf2'])), seg=6)
    if rng.random() < shop:
        b.box(-w * 0.12, yf - 0.004, 0.04, w * 0.6, 0.008, 0.12, P['warm'])
        b.box(w * 0.34, yf - 0.004, 0.03, 0.055, 0.008, 0.14, P['wood'])
        c1, c2 = rng.choice(AWN)
        ns = max(3, int(w * 0.6 / 0.04))
        for k in range(ns):
            b.box(-w * 0.42 + w * 0.6 * (k + 0.5) / ns, yf - 0.042, 0.165, w * 0.6 / ns, 0.084, 0.013, c1 if k % 2 == 0 else c2)
    else:
        b.box(0, yf - 0.004, 0.03, 0.06, 0.008, 0.14, P['wood'])
        b.box(0, yf - 0.028, 0.0, 0.1, 0.045, 0.02, P['stone'])
        if w > 0.28:
            for s_ in (-1, 1):
                b.box(s_ * w * 0.3, yf - 0.004, 0.06, 0.05, 0.008, 0.1, P['glass'])
    kind = rng.choice(('gable', 'gable', 'front', 'step', 'flat', 'mansard'))
    z0 = H + 0.02
    if kind == 'gable':
        rh = 0.11 + d * 0.28
        b.gable(0, 0, z0, w, d, rh, roofc, over=0.014)
        if w > 0.2 and rng.random() < 0.6:
            # dormer on the street side of the roof
            dy = -d * 0.2
            b.box(0, dy, z0 + rh * 0.15, 0.075, 0.07, 0.075, wall)
            b.gable(0, dy, z0 + rh * 0.15 + 0.075, 0.07, 0.085, 0.04, roofc, rz=math.pi / 2, over=0.008)
            b.box(0, dy - 0.037, z0 + rh * 0.15 + 0.018, 0.042, 0.004, 0.045, P['glass'])
    elif kind in ('front', 'step'):
        rh = 0.13 + w * 0.5
        if kind == 'front':
            b.gable(0, 0, z0, d, w, rh, roofc, rz=math.pi / 2, over=0.014)
        else:
            # stepped gable: the wall climbs in steps in front of the roof
            b.gable(0, 0.01, z0, d - 0.02, w - 0.04, rh * 0.9, roofc, rz=math.pi / 2, over=0.0)
            for k in range(4):
                sw = w * (1 - k / 4.4)
                b.box(0, yf + 0.012, z0 + k * rh / 4, sw, 0.024, rh / 4 + 0.004, wall)
            b.box(0, yf + 0.012, z0 + rh, 0.05, 0.024, 0.03, P['white'])
            b.box(0, yf - 0.002, z0 + rh * 0.35, 0.05, 0.008, 0.07, P['glass'])
    elif kind == 'mansard':
        rh = 0.13
        b.box(0, 0.01, z0, w - 0.03, d - 0.05, rh, roofc)
        for k in range(n):
            b.box((k - (n - 1) / 2) * (w * 0.8 / n), yf + 0.024, z0 + 0.03, 0.045, 0.012, 0.07, P['glass'])
    else:
        rh = 0.045
        b.box(0, 0, z0, w, d, rh, P['stone'])
        if rng.random() < 0.5:
            b.cyl(w * 0.2, d * 0.1, z0 + rh, 0.04, 0.09, P['tank'], seg=8)
    if kind not in ('flat',) and rng.random() < 0.5:
        b.box(w * 0.28, d * 0.2, z0, 0.045, 0.045, rh + 0.05, P['brick'])
    b.M = None
    collide(x, y, w, d, H + rh, rz)

def frontage(pts, face, floors, depth=(0.32, 0.44), wall=None, shop=0.5):
    """a terrace along the street line `pts`; face(x, y) = yaw whose local -y looks at the street"""
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        L = math.hypot(bx - ax, by - ay)
        ux, uy = (bx - ax) / L, (by - ay) / L
        t = 0.0
        while True:
            w = rng.uniform(0.22, 0.34)
            if t + w > L:
                break
            d = rng.uniform(*depth)
            cx, cy = ax + ux * (t + w / 2), ay + uy * (t + w / 2)
            rz = face(cx, cy)
            nx, ny = math.sin(rz), -math.cos(rz)
            hx, hy = cx - nx * d / 2, cy - ny * d / 2
            if fits(hx, hy, w - 0.01, d, rz):
                claim(hx, hy, w, d, rz)
                rowhouse(hx, hy, rz, w - 0.005, d, rng.randint(*floors), wall, shop)
            t += w

def toward(px, py):
    return lambda x, y: math.atan2(px - x, -(py - y))

def fixed(rz):
    return lambda x, y: rz

def arc(cx, cy, r, a0, a1, n=48):
    return [(cx + math.cos(a0 + (a1 - a0) * k / n) * r, cy + math.sin(a0 + (a1 - a0) * k / n) * r) for k in range(n + 1)]

# ------------------------------------------------------------------- downtown (back right)
GLASS = [(P['g1'], P['frame']), (P['g2'], P['frame2']), (P['g3'], P['frame']), (P['g4'], P['frame2']), (P['g5'], P['frame']), (P['g6'], P['white'])]

def mullions(x, y, z0, w, d, h, c, step=0.1):
    """thin vertical frames over the glass, the whole height in one piece each"""
    for side in (-1, 1):
        n = max(1, int(w / step))
        for k in range(1, n):
            b.box(x - w / 2 + w * k / n, y + side * (d / 2 + 0.004), z0, 0.012, 0.008, h, c)
        n = max(1, int(d / step))
        for k in range(1, n):
            b.box(x + side * (w / 2 + 0.004), y - d / 2 + d * k / n, z0, 0.008, 0.012, h, c)

def banded(x, y, z0, w, d, h, glass, frame, lit=0.1, floor=0.12):
    n = max(2, int(h / floor))
    fh = h / n
    for k in range(n):
        b.box(x, y, z0 + k * fh, w, d, fh * 0.72, P['warm'] if rng.random() < lit else glass)
        b.box(x, y, z0 + k * fh + fh * 0.72, w + 0.012, d + 0.012, fh * 0.28, frame)
    mullions(x, y, z0, w, d, h, frame)

def podium(x, y, w, d):
    b.box(x, y, 0, w + 0.05, d + 0.05, 0.05, P['stone'])
    b.box(x, y, 0.05, w + 0.06, d + 0.06, 0.1, P['warm'])
    b.box(x, y, 0.15, w + 0.08, d + 0.08, 0.03, P['gold'])
    return 0.18

def skyscraper(x, y, w, d, h):
    glass, frame = rng.choice(GLASS)
    kind = rng.choice(('setback', 'setback', 'deco', 'round', 'slab', 'twin', 'brick', 'heli'))
    z = podium(x, y, w, d)
    top = h
    if kind == 'setback':
        body = h - z
        for f, frac in ((1.0, 0.55), (0.76, 0.28), (0.52, 0.17)):
            banded(x, y, z, w * f, d * f, body * frac, glass, frame)
            z += body * frac
            b.box(x, y, z, w * f + 0.03, d * f + 0.03, 0.024, P['gold'])
        b.cyl(x, y, h, 0.013, 0.4, P['iron'], seg=6)
        b.sphere(x, y, h + 0.42, 0.032, P['red'], seg=6)
        top = h + 0.45
    elif kind == 'deco':
        banded(x, y, z, w, d, h * 0.75 - z, glass, frame)
        z = h * 0.75
        for k in range(4):
            f = 0.92 - k * 0.2
            b.box(x, y, z, w * f, d * f, 0.09, P['gold'] if k % 2 == 0 else P['cream'])
            z += 0.09
        b.pyramid(x, y, z, w * 0.18, d * 0.18, 0.45, P['gold'])
        top = z + 0.45
    elif kind == 'round':
        n = max(2, int((h - z) / 0.12))
        fh = (h - z) / n
        r = min(w, d) / 2
        for k in range(n):
            b.cyl(x, y, z + k * fh, r, fh * 0.72, P['warm'] if rng.random() < 0.1 else glass, seg=16)
            b.cyl(x, y, z + k * fh + fh * 0.72, r + 0.01, fh * 0.28, frame, seg=16)
        b.cyl(x, y, h, r + 0.02, 0.03, P['gold'], seg=16)
        b.sphere(x, y, h + 0.03, r * 0.85, glass, sz=0.6, seg=12)
        top = h + r * 0.55
    elif kind == 'twin':
        for sx in (-1, 1):
            hh = h - z - (0.25 if sx > 0 else 0)
            banded(x + sx * w * 0.27, y, z, w * 0.42, d, hh, glass, frame)
            b.box(x + sx * w * 0.27, y, z + hh, w * 0.42 + 0.02, d + 0.02, 0.03, P['gold'])
        b.box(x, y, z + (h - z) * 0.55, w * 0.2, d * 0.5, 0.1, frame)  # sky bridge
    elif kind == 'brick':
        h = min(h, 2.4)
        c = rng.choice((P['brick'], P['brick2'], P['cream']))
        b.box(x, y, z, w, d, h - z, c)
        n = int((h - z) / 0.11)
        for k in range(n):
            for s in (-1, 1):
                b.box(x, y + s * (d / 2 + 0.003), z + 0.04 + k * 0.11, w * 0.82, 0.006, 0.05, P['warm'] if rng.random() < 0.15 else P['glass'])
                b.box(x + s * (w / 2 + 0.003), y, z + 0.04 + k * 0.11, 0.006, d * 0.82, 0.05, P['glass'])
        b.box(x, y, h, w + 0.03, d + 0.03, 0.04, P['stone'])
        for sx, sy in ((0.22, 0.2), (-0.2, -0.18)):
            b.cyl(x + w * sx, y + d * sy, h + 0.04, 0.045, 0.05, P['iron'], seg=6)
            b.cyl(x + w * sx, y + d * sy, h + 0.09, 0.055, 0.1, P['tank'], seg=10)
            b.cyl(x + w * sx, y + d * sy, h + 0.19, 0.06, 0.05, P['droof'], seg=10, r2=0.0)
        top = h + 0.25
    elif kind == 'heli':
        banded(x, y, z, w, d, h - z, glass, frame)
        b.box(x, y, h, w + 0.02, d + 0.02, 0.03, frame)
        b.cyl(x, y, h + 0.03, min(w, d) * 0.38, 0.012, P['asphalt'], seg=20)
        b.box(x - 0.035, y, h + 0.042, 0.016, 0.12, 0.004, P['white'])
        b.box(x + 0.035, y, h + 0.042, 0.016, 0.12, 0.004, P['white'])
        b.box(x, y, h + 0.042, 0.07, 0.016, 0.004, P['white'])
        top = h + 0.05
    else:
        banded(x, y, z, w, d, h - z, glass, frame)
        b.box(x, y, h, w + 0.03, d + 0.03, 0.03, P['gold'])
        b.box(x + w * 0.15, y, h + 0.03, w * 0.35, d * 0.4, 0.12, P['frame2'])
        b.box(x - w * 0.22, y + d * 0.2, h + 0.03, 0.09, 0.09, 0.16, P['red'])
        top = h + 0.2
    collide(x, y, w + 0.08, d + 0.08, top)

# the Goldspire: the city's own signature tower, on its plaza in the far corner
GX, GY = 3.42, 3.42
claim(GX, GY, 1.05, 1.05)
GROUND.disc(GX, GY, 0.55, 0.0086, P['pave2'], seg=40)
TIERS = ((0.36, 1.0), (0.3, 1.15), (0.24, 1.05), (0.18, 0.85))
b.cyl(GX, GY, 0, 0.46, 0.06, P['stone'], seg=16)
b.cyl(GX, GY, 0.06, 0.43, 0.11, P['warm'], seg=16)
for k, (r, hh) in enumerate(TIERS):
    z0 = 0.17 + sum(t[1] for t in TIERS[:k])
    n = int(hh / 0.12)
    for j in range(n):
        b.cyl(GX, GY, z0 + j * hh / n, r, hh / n * 0.7, P['warm'] if (j + k) % 5 == 0 else P['g2'], seg=8)
        b.cyl(GX, GY, z0 + j * hh / n + hh / n * 0.7, r + 0.012, hh / n * 0.3, P['gold'], seg=8)
top = 0.17 + sum(t[1] for t in TIERS)
b.cyl(GX, GY, top, 0.32, 0.05, P['gold'], seg=24)                 # observation deck
b.cyl(GX, GY, top + 0.05, 0.3, 0.08, P['g4'], seg=24)
b.cyl(GX, GY, top + 0.13, 0.33, 0.03, P['gold'], seg=24)
b.cyl(GX, GY, top + 0.16, 0.2, 0.38, P['gold'], seg=8, r2=0.03)
b.cyl(GX, GY, top + 0.54, 0.016, 0.55, P['iron'], seg=6)
b.sphere(GX, GY, top + 1.11, 0.045, P['red'], seg=6)
collide(GX, GY, 0.9, 0.9, top + 0.7)

# blocks between the streets: lots filled with towers, tallest near the Goldspire
EDGES = [AVE + 0.08, DT_ST[0] - DT_HW - 0.06, DT_ST[0] + DT_HW + 0.06, DT_ST[1] - DT_HW - 0.06, DT_ST[1] + DT_HW + 0.06, LIMIT]
SPANS = [(EDGES[0], EDGES[1]), (EDGES[2], EDGES[3]), (EDGES[4], EDGES[5])]
for xa, xb in SPANS:
    for ya, yb in SPANS:
        nx = 2 if xb - xa > 0.9 else 1
        ny = 2 if yb - ya > 0.9 else 1
        for i in range(nx):
            for j in range(ny):
                lx0, lx1 = xa + (xb - xa) * i / nx, xa + (xb - xa) * (i + 1) / nx
                ly0, ly1 = ya + (yb - ya) * j / ny, ya + (yb - ya) * (j + 1) / ny
                w, d = lx1 - lx0 - 0.1, ly1 - ly0 - 0.1
                x, y = (lx0 + lx1) / 2, (ly0 + ly1) / 2
                if w < 0.3 or d < 0.3:
                    continue
                if not fits(x, y, w + 0.08, d + 0.08):
                    # a corner cut by the ring road: a smaller building further out
                    w, d = w * 0.7, d * 0.7
                    ox, oy = x + (lx1 - lx0) * 0.15, y + (ly1 - ly0) * 0.15
                    if not fits(ox, oy, w + 0.08, d + 0.08):
                        continue
                    x, y = ox, oy
                claim(x, y, w + 0.08, d + 0.08)
                near = math.exp(-((x - GX) ** 2 + (y - GY) ** 2) / 4.0)
                skyscraper(x, y, w, d, 1.3 + 2.1 * near + rng.uniform(0, 0.5))
# street lamps downtown
for v in DT_ST:
    for s in (1.9, 2.4, 3.3, 3.8):
        for ox in (-1, 1):
            p = (v + ox * (DT_HW + 0.07), s)
            if land_ok(*p):
                lamp(*p)

# ------------------------------------------------------------------- old town (back left)
def church(x, y, rz):
    b.M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rz, 4, 'Z')
    nave_w, nave_d, nave_h = 0.42, 0.78, 0.55
    b.box(0, 0.12, 0, nave_w, nave_d, nave_h, P['stone'])
    b.gable(0, 0.12, nave_h, nave_d, nave_w, 0.3, P['slate'], rz=math.pi / 2, over=0.02)
    for k in range(4):
        for s in (-1, 1):
            b.box(s * (nave_w / 2 + 0.004), -0.15 + k * 0.17, 0.14, 0.008, 0.06, 0.26, P['g2'])
            b.box(s * (nave_w / 2 + 0.004), -0.15 + k * 0.17, 0.4, 0.008, 0.035, 0.035, P['g2'])
    b.cyl(0, 0.52, 0, 0.2, 0.45, P['stone'], seg=12)
    b.cyl(0, 0.52, 0.45, 0.21, 0.2, P['slate'], seg=12, r2=0.0)
    # tower with clock and spire, facing the square
    b.box(0, -0.36, 0, 0.26, 0.26, 1.15, P['stone2'])
    b.box(0, -0.36, 1.15, 0.29, 0.29, 0.04, P['white'])
    b.cyl(0, -0.494, 0.86, 0.075, 0.012, P['white'], seg=20, axis='y')
    b.box(0, -0.502, 0.86, 0.008, 0.004, 0.055, P['iron'])
    b.box(0.02, -0.502, 0.86, 0.04, 0.004, 0.008, P['iron'])
    b.box(0, -0.495, 0.0, 0.09, 0.01, 0.2, P['dwood'])
    b.cyl(0, -0.36, 1.19, 0.17, 0.7, P['copper'], seg=8, r2=0.0)
    b.cyl(0, -0.36, 1.89, 0.008, 0.12, P['gold'], seg=4)
    b.box(0, -0.36, 1.95, 0.06, 0.008, 0.008, P['gold'])
    b.M = None

def town_hall(x, y, rz):
    b.M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rz, 4, 'Z')
    w, d, h = 0.95, 0.5, 0.62
    b.box(0, 0, 0, w, d, h, P['cream'])
    b.box(0, 0, 0, w + 0.02, d + 0.02, 0.08, P['stone2'])
    b.box(0, 0, h, w + 0.03, d + 0.03, 0.03, P['white'])
    b.gable(0, 0, h + 0.03, w, d, 0.22, P['roofred'], over=0.02)
    for f in range(2):
        for k in range(7):
            lx = -w * 0.42 + w * 0.84 * k / 6
            if f == 0 and abs(lx) < 0.12:
                continue
            b.box(lx, -d / 2 - 0.004, 0.14 + f * 0.24, 0.06, 0.008, 0.15, P['warm'] if rng.random() < 0.3 else P['glass'])
            b.box(lx, -d / 2 - 0.006, 0.12 + f * 0.24, 0.08, 0.01, 0.012, P['white'])
    # portico and steps
    for k in range(4):
        b.cyl(-0.12 + k * 0.08, -d / 2 - 0.07, 0.06, 0.018, 0.3, P['white'], seg=8)
    b.box(0, -d / 2 - 0.07, 0.36, 0.32, 0.1, 0.04, P['white'])
    b.gable(0, -d / 2 - 0.07, 0.4, 0.34, 0.12, 0.08, P['white'], over=0.0)
    for k in range(3):
        b.box(0, -d / 2 - 0.14 - k * 0.03, 0, 0.36, 0.05, 0.06 - k * 0.02, P['stone'])
    # clock tower
    b.box(0, 0.02, h + 0.1, 0.2, 0.2, 0.5, P['cream'])
    b.cyl(0, -0.084, h + 0.42, 0.06, 0.01, P['white'], seg=20, axis='y')
    b.box(0, -0.09, h + 0.42, 0.006, 0.004, 0.045, P['iron'])
    b.cyl(0, 0.02, h + 0.6, 0.13, 0.08, P['copper'], seg=8)
    b.sphere(0, 0.02, h + 0.72, 0.1, P['copper'], sz=1.3, seg=10)
    b.cyl(0, 0.02, h + 0.82, 0.01, 0.12, P['gold'], seg=4)
    b.M = None

# church on the avenue side of the square, town hall on the other
CH = (-1.12, 3.45)
claim(CH[0], CH[1], 0.62, 1.15)
church(CH[0], CH[1], -math.pi / 2)  # its tower towards the plaza (-x)
collide(CH[0], CH[1], 1.15, 0.5, 1.0)
collide(CH[0] - 0.36, CH[1], 0.3, 0.3, 2.0)
TH = (-3.4, 0.85)
claim(TH[0], TH[1], 1.12, 0.78)
town_hall(TH[0], TH[1], math.pi)  # front towards the square (+y)
collide(TH[0], TH[1], 1.0, 0.6, 1.5)
# terraces: along the avenues (facing them), round the square (facing it), back to back
OFF = AVE + 0.15
frontage([(-OFF, 2.3), (-OFF, LIMIT)], fixed(math.pi / 2), (2, 4))
frontage([(-2.3, OFF), (-LIMIT, OFF)], fixed(0), (2, 4))
hl, hw = PL_OUT[0]
for sv in (-1, 1):
    frontage([plaza_pt(0, -hl - 0.3, sv * (hw + 0.1)), plaza_pt(0, hl + 0.3, sv * (hw + 0.1))], fixed(SIDE_RZ[sv]), (3, 4), shop=0.85)
for su in (-1, 1):
    frontage([plaza_pt(0, su * (hl + 0.1), -hw), plaza_pt(0, su * (hl + 0.1), hw)], fixed(END_RZ[su]), (3, 4), shop=0.85)
frontage([(-1.4, LIMIT - 0.02), (-0.3, LIMIT - 0.02)], fixed(math.pi), (2, 3))
frontage([(-LIMIT + 0.02, 1.4), (-LIMIT + 0.02, 0.3)], fixed(-math.pi / 2), (2, 3))
# market stalls along the square's sides, between the deck and the houses
for k in range(10):
    sv = 1 if k < 5 else -1
    sx, sy = plaza_pt(0, -0.8 + (k % 5) * 0.4, sv * (PL_IN[0][1] - 0.07))
    c1, c2 = AWN[k % len(AWN)]
    b.M = Matrix.Translation((sx, sy, 0)) @ Matrix.Rotation(SIDE_RZ[sv] + math.pi, 4, 'Z') @ Matrix.Diagonal((0.8, 0.8, 0.8, 1))
    b.box(0, 0, 0, 0.14, 0.09, 0.07, P['wood'])
    for i in range(4):
        b.box(-0.06 + i * 0.04, 0, 0.13, 0.04, 0.13, 0.012, c1 if i % 2 == 0 else c2)
    for sx2 in (-0.065, 0.065):
        b.box(sx2, 0.05, 0, 0.01, 0.01, 0.13, P['wood'])
    b.box(0, -0.02, 0.07, 0.1, 0.04, 0.025, rng.choice((P['red'], P['yellow'], P['leaf2'], P['orange'])))
    b.M = None

# ------------------------------------------------------------------- harbour (front left)
# container port on the quay above the basin: cranes, stacks, a warehouse
for cx in (-3.55, -2.55):
    cy = WY1 + 0.08
    claim(cx, cy + 0.2, 0.42, 0.42)
    for sx in (-0.13, 0.13):
        for sy in (0.0, 0.32):
            b.box(cx + sx, cy + sy, 0, 0.03, 0.03, 0.75, P['red'])
    for sy in (0.0, 0.32):
        b.box(cx, cy + sy, 0.55, 0.3, 0.03, 0.03, P['white'])
    b.box(cx, cy + 0.16, 0.75, 0.32, 0.4, 0.05, P['red'])
    b.box(cx, cy - 0.15, 0.78, 0.1, 1.05, 0.05, P['white'])  # boom over the water
    b.box(cx, cy + 0.32, 0.8, 0.16, 0.14, 0.1, P['yellow'])
    b.box(cx, cy - 0.45, 0.55, 0.012, 0.012, 0.23, P['iron'])
    b.box(cx, cy - 0.45, 0.5, 0.13, 0.06, 0.05, rng.choice(CONT))
    collide(cx, cy + 0.16, 0.32, 0.36, 0.85)
for i in range(6):
    for j in range(2):
        x, y = -3.75 + i * 0.27, -0.72 - j * 0.25
        if not fits(x, y, 0.25, 0.2):
            continue
        claim(x, y, 0.25, 0.2)
        hgt = rng.randint(1, 3)
        for k in range(hgt):
            c = rng.choice(CONT)
            b.box(x, y, k * 0.075, 0.24, 0.1, 0.07, c)
            for r_ in range(5):
                b.box(x - 0.1 + r_ * 0.05, y - 0.052, k * 0.075 + 0.008, 0.008, 0.004, 0.055, P['iron'])
        collide(x, y, 0.24, 0.1, hgt * 0.075)
WH = (-3.2, -0.42)
if fits(WH[0], WH[1], 1.3, 0.3):
    claim(WH[0], WH[1], 1.3, 0.3)
    b.box(WH[0], WH[1], 0, 1.3, 0.3, 0.26, P['brick'])
    for k in range(6):
        b.gable(WH[0] - 0.54 + k * 0.216, WH[1], 0.26, 0.216, 0.3, 0.1, P['slate'], rz=0, over=0.0)
        b.box(WH[0] - 0.54 + k * 0.216, WH[1] - 0.154, 0.02, 0.12, 0.008, 0.16, P['concrete'])
    b.box(WH[0] + 0.5, WH[1] + 0.05, 0.26, 0.06, 0.06, 0.4, P['brick2'])
    collide(WH[0], WH[1], 1.3, 0.3, 0.4)

# fish market and harbour houses on the quay right of the basin
frontage([(WX1 + 0.12, -2.35), (WX1 + 0.12, -LIMIT)], fixed(-math.pi / 2), (2, 4), (0.3, 0.38), shop=0.6)
frontage([(-OFF, -2.35), (-OFF, -LIMIT)], fixed(math.pi / 2), (2, 4), (0.3, 0.4))

# cruise ship in the basin
def ship(x, y, a, L=1.35):
    b.M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z')
    b.box(0, 0, 0, L, 0.28, 0.1, P['hull2'])
    b.cyl(L / 2, 0, 0, 0.14, 0.1, P['hull2'], seg=10, sx=1.2)
    b.box(0, 0, 0.1, L * 1.0, 0.27, 0.02, P['red'])
    for k, (f, hh) in enumerate(((0.86, 0.09), (0.72, 0.08), (0.56, 0.08), (0.3, 0.07))):
        z = 0.12 + sum(t[1] for t in ((0.86, 0.09), (0.72, 0.08), (0.56, 0.08), (0.3, 0.07))[:k])
        b.box(-L * 0.04, 0, z, L * f, 0.24 - k * 0.02, hh, P['white'])
        for s in (-1, 1):
            b.box(-L * 0.04, s * (0.12 - k * 0.01 + 0.003), z + hh * 0.35, L * f * 0.95, 0.006, hh * 0.35, P['g3'])
    b.cyl(-L * 0.18, 0, 0.44, 0.06, 0.16, P['red'], seg=10, sx=1.4)
    b.cyl(-L * 0.18, 0, 0.6, 0.065, 0.03, P['iron'], seg=10, sx=1.4)
    b.box(L * 0.2, 0, 0.44, 0.1, 0.12, 0.03, P['pool'])
    b.M = None
SHIP = (-2.85, -1.98, 0.0)
ship(*SHIP)
collide(SHIP[0] + 0.07, SHIP[1], 1.5, 0.3, 0.6)

# pier with the Ferris wheel (the wheel itself is a separate object so it can turn)
PY = -3.45
PX0, PX1 = -3.15, WX1
b.box((PX0 + PX1) / 2, PY, 0.035, PX1 - PX0, 0.5, 0.02, P['wood'])
for px in [PX1 - 0.2 - k * 0.35 for k in range(5)]:
    for side in (-0.2, 0.2):
        b.cyl(px, PY + side, 0, 0.02, 0.04, P['wood'], seg=6)
WX, WY, WR, WH_ = -2.45, PY, 0.72, 0.9
for side in (-0.12, 0.12):
    for lean in (-0.28, 0.28):
        x0, z0 = WX + lean, 0.055
        x1, z1 = WX, WH_
        L = math.hypot(x1 - x0, z1 - z0)
        mid = Vector(((x0 + x1) / 2, WY + side, (z0 + z1) / 2))
        r = bmesh.ops.create_cube(b.bm, size=1, matrix=Matrix.Translation(mid) @ Matrix.Rotation(math.atan2(x1 - x0, z1 - z0), 4, 'Y') @ Matrix.Diagonal((0.03, 0.03, L, 1)))
        b._paint(r['verts'], P['white'])
b.box(WX, WY + 0.05, 0.055, 0.3, 0.12, 0.08, P['red'])
collide(WX, WY, 1.2, 0.35, WH_ + WR + 0.05)
for x in (PX1 - 0.15, PX0 + 0.12):
    lamp(x, PY - 0.21)
    lamp(x, PY + 0.21)
b.box(PX0 + 0.3, PY, 0.055, 0.22, 0.2, 0.14, P['sky'])  # kiosk
b.gable(PX0 + 0.3, PY, 0.195, 0.22, 0.2, 0.07, P['red'], over=0.02)

wheel = B()
seg = 32
for rr, c in ((WR, P['white']), (WR - 0.03, P['red'])):
    for i in range(seg):
        a0, a1 = i / seg * math.tau, (i + 1) / seg * math.tau
        x0, z0 = math.cos(a0) * rr, math.sin(a0) * rr
        x1, z1 = math.cos(a1) * rr, math.sin(a1) * rr
        L = math.hypot(x1 - x0, z1 - z0)
        mid = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2))
        for side in (-0.09, 0.09):
            r = bmesh.ops.create_cube(wheel.bm, size=1, matrix=Matrix.Translation(mid + Vector((0, side, 0))) @ Matrix.Rotation(-(a0 + a1) / 2, 4, 'Y') @ Matrix.Diagonal((0.016, 0.016, L * 1.05, 1)))
            wheel._paint(r['verts'], c)
for i in range(12):
    a = i / 12 * math.tau
    for side in (-0.09, 0.09):
        r = bmesh.ops.create_cube(wheel.bm, size=1, matrix=Matrix.Translation(Vector((math.cos(a) * WR / 2, side, math.sin(a) * WR / 2))) @ Matrix.Rotation(-a + math.pi / 2, 4, 'Y') @ Matrix.Diagonal((0.008, 0.008, WR, 1)))
        wheel._paint(r['verts'], P['white'])
    gc = (P['red'], P['yellow'], P['sky'], P['pink'])[i % 4]
    wheel.box(math.cos(a) * WR, 0, math.sin(a) * WR - 0.07, 0.07, 0.12, 0.06, gc)
wheel.cyl(0, 0, 0, 0.04, 0.3, P['iron'], seg=10, axis='y')

# lighthouse on a rock in the basin
lx, ly = -3.55, -2.7
for k in range(6):
    a = k / 6 * math.tau
    b.sphere(lx + math.cos(a) * 0.17, ly + math.sin(a) * 0.17, 0.0, 0.15, P['rock'], sz=0.55, seg=8)
b.sphere(lx, ly, 0.02, 0.21, P['rock'], sz=0.5, seg=8)
for k in range(5):
    b.cyl(lx, ly, 0.08 + k * 0.19, 0.13 - k * 0.01, 0.19, P['white'] if k % 2 == 0 else P['red'], seg=16)
b.cyl(lx, ly, 1.03, 0.13, 0.03, P['iron'], seg=16)
b.cyl(lx, ly, 1.06, 0.08, 0.12, P['lamp'], seg=12)
b.cyl(lx, ly, 1.18, 0.11, 0.13, P['red'], seg=14, r2=0.0)
collide(lx, ly, 0.5, 0.5, 1.3)

def boat(x, y, rz, s=1.0, big=False):
    m = Matrix.Rotation(rz, 4, 'Z')
    def at(lx_, ly_):
        v = m @ Vector((lx_, ly_, 0))
        return x + v.x, y + v.y
    b.box(x, y, 0.0, 0.34 * s, 0.13 * s, 0.05 * s, P['hull'], rz=rz)
    b.box(x, y, 0.05 * s, 0.34 * s, 0.13 * s, 0.015 * s, P['white'], rz=rz)
    if big:
        cx, cy = at(-0.03 * s, 0)
        b.box(cx, cy, 0.065 * s, 0.18 * s, 0.1 * s, 0.07 * s, P['white'], rz=rz)
    else:
        mx, my = at(0.02 * s, 0)
        b.cyl(mx, my, 0.06 * s, 0.006 * s, 0.26 * s, P['wood'], seg=5)
        sx, sy = at(-0.04 * s, 0)
        b.box(sx, sy, 0.09 * s, 0.1 * s, 0.006 * s, 0.17 * s, P['white'], rz=rz)
    collide(x, y, 0.34 * s, 0.14 * s, 0.2 * s, rz)

boat(-1.95, -2.6, 1.4, S)
boat(-2.25, -3.0, 0.3, S, big=True)
boat(-3.6, -3.65, 2.4, S)
boat(-1.85, -3.85, -0.4, S)

# ------------------------------------------------------------------- stadium + villas + beach (front right)
STX, STY = 3.15, -0.85
claim(STX, STY, 1.7, 1.05)
RX, RY = 0.78, 0.46
b.cyl(STX, STY, 0, RX, 0.03, P['concrete'], seg=36, sx=1.0, sy=RY / RX)
b.box(STX, STY, 0.03, 0.78, 0.42, 0.012, P['pitch'])
for k in range(5):
    b.box(STX - 0.31 + k * 0.155, STY, 0.043, 0.078, 0.42, 0.002, P['pitch2'])
b.box(STX, STY, 0.045, 0.006, 0.42, 0.002, P['white'])
b.cyl(STX, STY, 0.045, 0.06, 0.002, P['white'], seg=16)
# stands: rings of seats stepping up and out, then the roof ring and floodlights
for k in range(4):
    rx0, ry0 = 0.48 + k * 0.08, 0.27 + k * 0.05
    for i in range(36):
        a0, a1 = i / 36 * math.tau, (i + 1) / 36 * math.tau
        am = (a0 + a1) / 2
        cx_, cy_ = STX + math.cos(am) * rx0, STY + math.sin(am) * ry0
        seglen = math.hypot(math.cos(a1) * rx0 - math.cos(a0) * rx0, math.sin(a1) * ry0 - math.sin(a0) * ry0)
        tang = math.atan2(math.cos(am) * ry0, -math.sin(am) * rx0)
        b.box(cx_, cy_, 0.03, seglen + 0.004, 0.085, 0.06 + k * 0.07, P['seat'] if (i // 3 + k) % 2 else P['seat2'], rz=tang)
for i in range(36):
    a0, a1 = i / 36 * math.tau, (i + 1) / 36 * math.tau
    am = (a0 + a1) / 2
    rx1, ry1 = 0.8, 0.49
    cx_, cy_ = STX + math.cos(am) * rx1, STY + math.sin(am) * ry1
    seglen = math.hypot(math.cos(a1) * rx1 - math.cos(a0) * rx1, math.sin(a1) * ry1 - math.sin(a0) * ry1)
    tang = math.atan2(math.cos(am) * ry1, -math.sin(am) * rx1)
    b.box(cx_, cy_, 0.0, seglen + 0.006, 0.06, 0.4, P['white'], rz=tang)
    b.box(STX + math.cos(am) * 0.72, STY + math.sin(am) * 0.44, 0.4, seglen + 0.02, 0.2, 0.025, P['frame2'], rz=tang)
for sx in (-1, 1):
    for sy in (-1, 1):
        fx_, fy_ = STX + sx * 0.66, STY + sy * 0.42
        b.cyl(fx_, fy_, 0, 0.015, 0.62, P['iron'], seg=6)
        b.box(fx_, fy_, 0.62, 0.12, 0.03, 0.07, P['lamp'])
collide(STX, STY, 1.62, 1.0, 0.45)

def villa(x, y, rz):
    b.M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rz, 4, 'Z')
    wall = rng.choice((P['white'], P['cream'], P['peach'], P['mint'], P['sky']))
    w, d = rng.uniform(0.32, 0.4), rng.uniform(0.26, 0.32)
    floors = rng.choice((1, 2, 2))
    H = floors * 0.2
    b.box(0, 0.06, 0, w, d, H, wall)
    b.box(0, 0.06, 0, w + 0.01, d + 0.01, 0.025, P['stone'])
    if rng.random() < 0.5:
        b.gable(0, 0.06, H, w, d, 0.14, rng.choice(ROOFS), over=0.025)
        rh = 0.14
    else:
        b.box(0, 0.06, H, w + 0.03, d + 0.03, 0.03, P['white'])
        b.box(-w * 0.2, 0.08, H + 0.03, w * 0.5, d * 0.6, 0.15, wall)
        b.box(-w * 0.2, 0.08, H + 0.18, w * 0.5 + 0.02, d * 0.6 + 0.02, 0.02, P['white'])
        rh = 0.2
    for f in range(floors):
        for k in (-1, 1):
            b.box(k * w * 0.25, 0.06 - d / 2 - 0.004, 0.06 + f * 0.2, 0.08, 0.008, 0.1, P['glass'])
    b.box(0, 0.06 - d / 2 - 0.004, 0.0, 0.06, 0.008, 0.13, P['dwood'])
    # garden in front: pool, hedge
    b.box(w * 0.18, -d / 2 - 0.1, 0.0, 0.18, 0.11, 0.012, P['white'])
    b.box(w * 0.18, -d / 2 - 0.1, 0.0, 0.15, 0.08, 0.016, P['pool'])
    b.box(0, -d / 2 - 0.2, 0, w + 0.06, 0.03, 0.045, P['leaf3'])
    b.M = None
    collide(x, y, w, d + 0.3, H + rh, rz)

# villas along the avenue and on the inner side of the beach promenade
for t in range(6):
    y = -2.45 - t * 0.42
    for x, rz in ((OFF + 0.23, -math.pi / 2), (OFF + 0.72, -math.pi / 2)):
        if fits(x, y, 0.42, 0.4):
            claim(x, y, 0.42, 0.4)
            GROUND.box(x, y, 0.0068, 0.46, 0.42, 0.0004, P['lawn'])
            villa(x, y, rz)
# villas round the beach square, gardens towards it
hl, hw = PL_OUT[1]
for sv in (-1, 1):
    for i in range(7):
        u = -hl - 0.2 + i * 0.44
        x, y = plaza_pt(1, u, sv * (hw + 0.27))
        if fits(x, y, 0.42, 0.46, SIDE_RZ[sv]):
            claim(x, y, 0.42, 0.46, SIDE_RZ[sv])
            villa(x, y, SIDE_RZ[sv])
# the beach: umbrellas, loungers and palms on the sand round the paved square
ihl, ihw = PL_IN[1]
for i in range(8):
    sv = 1 if i % 2 else -1
    ux, uy = plaza_pt(1, -1.05 + (i // 2) * 0.7, sv * (ihw + 0.17))
    if not inside((ux, uy), 0.12):
        continue
    b.cyl(ux, uy, 0, 0.007, 0.2, P['white'], seg=4)
    b.cyl(ux, uy, 0.18, 0.1, 0.05, (P['red'], P['yellow'], P['sky'], P['pink'])[i % 4], seg=8, r2=0.0)
    b.box(ux + 0.05, uy - 0.05, 0, 0.12, 0.05, 0.012, P['white'], rz=math.pi / 4)
for su in (-1, 1):
    for sv in (-1, 1):
        if inside(plaza_pt(1, su * (hl - 0.12), sv * (hw - 0.12)), 0.15):
            tree(*plaza_pt(1, su * (hl - 0.12), sv * (hw - 0.12)), 1.0 * S, 'palm')

# ------------------------------------------------------------------- the rest: gardens, trees, small houses
def to_road(x, y):
    if abs(x) < abs(y):
        return math.pi / 2 if x > 0 else -math.pi / 2
    return 0.0 if y > 0 else math.pi
for i in range(-14, 15):
    for j in range(-14, 15):
        x, y = i * 0.29, j * 0.29
        if x > 0 and y > 0:
            continue
        rz = to_road(x, y)
        if fits(x, y, 0.3, 0.36, rz):
            claim(x, y, 0.3, 0.36, rz)
            rowhouse(x, y, rz, 0.295, 0.36, rng.randint(2, 3), shop=0.2)
for i in range(-16, 17):
    for j in range(-16, 17):
        x, y = i * 0.25 + rng.uniform(-0.03, 0.03), j * 0.25 + rng.uniform(-0.03, 0.03)
        if not fits(x, y, 0.2, 0.2):
            continue
        claim(x, y, 0.2, 0.2)
        GROUND.box(x, y, 0.0069, 0.26, 0.26, 0.0004, P['lawn'])
        tree(x, y, rng.uniform(0.7, 0.95) * S)

# =================================================================== build + export
col = bpy.data.collections.get('city') or bpy.data.collections.new('city')
if col.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(col)
for o in list(col.objects):
    bpy.data.objects.remove(o, do_unlink=True)
# realistic materials in the game: glass panes reflect, lit windows and lamps glow, steel shines
GLASS = b.take([P[k] for k in ('glass', 'g1', 'g2', 'g3', 'g4', 'g5')])
LIT = b.take([P[k] for k in ('warm', 'lamp')])
METAL = b.take([P[k] for k in ('iron', 'frame', 'frame2', 'gold')])
# a car (body tinted per car in the game, details untinted) and a pedestrian, modelled at the origin
CB, CD = B(), B()
CB.box(0, 0, 0.014, 0.16, 0.074, 0.03, P['white'])
CB.box(-0.012, 0, 0.044, 0.088, 0.066, 0.028, P['white'])
CB.box(0.06, 0, 0.03, 0.04, 0.072, 0.016, P['white'])
CD.box(-0.012, 0, 0.046, 0.09, 0.068, 0.022, P['glass'])
CD.box(-0.012, 0, 0.068, 0.07, 0.06, 0.006, P['frame2'])
for sx in (-0.05, 0.05):
    for sy in (-0.036, 0.036):
        CD.cyl(sx, sy, 0.016, 0.016, 0.014, P['iron'], seg=10, axis='y')
for sy in (-0.026, 0.026):
    CD.box(0.081, sy, 0.03, 0.004, 0.014, 0.01, P['lamp'])
    CD.box(-0.081, sy, 0.03, 0.004, 0.014, 0.01, P['red'])
PB, PD = B(), B()
PB.box(0, 0, 0.032, 0.022, 0.014, 0.03, P['white'])          # torso (tinted)
PD.box(-0.006, 0, 0, 0.009, 0.01, 0.032, P['navy'])          # legs
PD.box(0.006, 0, 0, 0.009, 0.01, 0.032, P['navy'])
PD.sphere(0, 0, 0.072, 0.011, P['peach'], seg=8)
made_life = [CB.done('city_car_body', col), CD.done('city_car_detail', col), PB.done('city_person_body', col), PD.done('city_person_detail', col)]
for o in made_life:
    o.location = (0, 0, -5)  # parked out of sight in the .blend; the game places every instance

made = [GROUND.done('city_ground', col), b.done('city_blocks', col), wheel.done('city_wheel', col), WATER.done('city_water', col),
        GLASS.done('city_glass', col), LIT.done('city_lit', col), METAL.done('city_metal', col)] + made_life
made[2].location = (WX, WY, WH_)  # hub: the game turns it around its local y (three: z)

bpy.ops.object.select_all(action='DESELECT')
for o in made:
    o.select_set(True)
bpy.context.view_layer.objects.active = made[0]
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT_GLB), use_selection=True, export_materials='NONE', export_yup=True,
                          export_apply=True, export_vertex_color='ACTIVE', export_normals=False)

# routes for the moving cars and people (Blender x, y; three z = -y): loops, and lines that end at the
# board edge (traffic fades in / out there)
def ring_pts(r, n=72, rev=False):
    pts = [(math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r) for i in range(n)]
    return pts[::-1] if rev else pts
CAR_ROUTES = [('loop', ring_pts(ROAD_R0 + 0.075)), ('loop', ring_pts(ROAD_R1 - 0.075, rev=True))]
for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    for side in (-1, 1):
        o = side * 0.08
        p0 = (ca * (ROAD_R1 - 0.02) - sa * o, sa * (ROAD_R1 - 0.02) + ca * o)
        p1 = (ca * (LIMIT - 0.05) - sa * o, sa * (LIMIT - 0.05) + ca * o)
        CAR_ROUTES.append(('line', [p0, p1] if side < 0 else [p1, p0]))
for v in DT_ST:
    for side in (-1, 1):
        o = side * 0.05
        CAR_ROUTES.append(('line', [(v + o, LIMIT - 0.05), (v + o, AVE + 0.06)][::side]))
        CAR_ROUTES.append(('line', [(LIMIT - 0.05, v + o), (AVE + 0.06, v + o)][::side]))
WALK_ROUTES = [('loop', ring_pts(0.97, 56)), ('loop', ring_pts(0.97, 56, rev=True)), ('loop', ring_pts(ROAD_R0 - 0.025)),
               ('loop', ring_pts(ROAD_R1 + 0.03, rev=True))]
for k in range(4):
    a = k * math.pi / 2
    ca, sa = math.cos(a), math.sin(a)
    for side in (-1, 1):
        o = side * (AVE + 0.035)
        p0 = (ca * (ROAD_R1 + 0.05) - sa * o, sa * (ROAD_R1 + 0.05) + ca * o)
        p1 = (ca * (LIMIT - 0.05) - sa * o, sa * (LIMIT - 0.05) + ca * o)
        WALK_ROUTES.append(('line', [p0, p1] if side > 0 else [p1, p0]))
def ts_routes(name, routes):
    out = [f'export const {name}: readonly {{ loop: boolean; pts: readonly (readonly [number, number])[] }}[] = [']
    for kind, pts in routes:
        out.append(f"  {{ loop: {'true' if kind == 'loop' else 'false'}, pts: [{', '.join(f'[{x:.3f}, {-y:.3f}]' for x, y in pts)}] }},")
    out.append('];')
    return out
life = ['// Generated by assets/city.py: routes of the moving cars and pedestrians in the centre city,',
        '// [x, z] in city units (three.js coordinates, before CITY_K).'] + ts_routes('CAR_ROUTES', CAR_ROUTES) + ts_routes('WALK_ROUTES', WALK_ROUTES)
with open(os.path.abspath(os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'cityLife.ts')), 'w', encoding='utf8', newline='\n') as f:
    f.write('\n'.join(life) + '\n')

lines = ['// Generated by assets/city.py: static dice colliders for the centre city (boxes standing on the',
         '// board). [x, z, halfWidth, halfDepth, height, yaw] in board units, three.js coordinates.',
         'export const CITY_COLLIDERS: readonly (readonly [number, number, number, number, number, number])[] = [']
for x, y, hw, hd, h, rz in COLL:
    lines.append(f'  [{x:.3f}, {-y:.3f}, {hw:.3f}, {hd:.3f}, {h:.3f}, {rz:.3f}],')
lines.append('];')
with open(os.path.abspath(OUT_TS), 'w', encoding='utf8', newline='\n') as f:
    f.write('\n'.join(lines) + '\n')
bpy.ops.wm.save_mainfile()
RESULT = {'colliders': len(COLL), 'size': os.path.getsize(os.path.abspath(OUT_GLB)),
          'faces': [len(o.data.polygons) for o in made]}
