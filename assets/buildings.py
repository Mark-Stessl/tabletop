# Stadtgold buildings, run in Blender (assets/props.blend):
#  - one large landmark per street / station / utility (lm_<space index>), sized against the
#    figures (0.76 tall): cheap streets ~1.0-1.4, middle ~1.5-2.1, expensive ~1.8-3.0, the top two 3.6-4.2
#  - four house styles (house_<style>_walls is tinted by the game, house_<style>_detail carries colours)
#  - the hotel (hotel_body, hotel_windows lit warm, hotel_sign)
# Exports client/src/scene/stadtgold/models/buildings.glb (vertex colours, no normals: flat shaded)
# and landmarkInfo.ts (footprint + height of every landmark: dice colliders, camera, fading).
#
# Footprints (Blender x = along the space, y = depth, front = -y faces the space and the players):
#   full 1.2 x 1.2; next to a corner the two neighbours share the corner square like a pinwheel:
#   k = 9 spaces are shallow (1.2 x 0.58), k = 1 spaces are narrow (0.56 x 1.2).
import bpy, bmesh, math, os, random
from mathutils import Matrix, Vector

ROOT = os.path.dirname(bpy.data.filepath)
OUT_GLB = os.path.abspath(os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'models', 'buildings.glb'))
OUT_TS = os.path.abspath(os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'landmarkInfo.ts'))

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

P = {k: lin(v) for k, v in dict(
    cream='#efe3c8', beige='#e2d2b0', terracotta='#c8643c', sage='#9bb08a', ochre='#d9a441', mblue='#8fb0c8', brickred='#a4503a',
    rose='#e3a8b8', white='#f4efe4', stone='#cfc6b4', stone2='#b9ae98', droof='#5a3a2e', slate='#4a5563', roofred='#a8452f',
    copper='#6fa58f', gold='#e0b84a', wood='#8a5a3a', dwood='#5e3c26', glass='#3d4a5c', glass2='#5d84a8', glass3='#7fa6c4',
    warm='#ffcf7a', frame='#f2ede4', iron='#3b3f45', leaf='#5f8f4a', leaf2='#7aa05a', leaf3='#4c7d45', water='#6cc3d6',
    red='#c8453a', dred='#8a2a22', navy='#274c77', yellow='#f2c94c', pink='#e07aa8', green='#3f7d5a', plum='#7a4a6a',
    concrete='#a9a9a4', rail='#6b6f75', sleeper='#7a5a40', platform='#c9c3b5', train1='#c8453a', train2='#2f6f9f',
    train3='#e0b84a', lav='#b7a6d6', orange='#f08a3c', sky='#8ecae6', lawn='#7fb35c', path='#e6d3a6', black='#22252a',
).items()}

class K:
    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')
        self.rng = random.Random(3)

    def _paint(self, verts, c):
        for f in {f for v in verts for f in v.link_faces}:
            for l in f.loops:
                l[self.col] = c

    # ---- primitives ----
    def box(self, x, y, z, w, d, h, c, rz=0):
        r = bmesh.ops.create_cube(self.bm, size=1, matrix=Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((w, d, h, 1)))
        self._paint(r['verts'], c)
        return r['verts']

    def vol(self, x, y, z, w, d, h, c, bev=0.018):
        """main building volume with softly rounded vertical edges"""
        vs = self.box(x, y, z, w, d, h, c)
        edges = list({e for v in vs for e in v.link_edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-6})
        bmesh.ops.bevel(self.bm, geom=edges, offset=bev, segments=2, affect='EDGES', profile=0.5)
        self._paint([v for v in self.bm.verts if abs(v.co.x - x) <= w / 2 + 1e-4 and abs(v.co.y - y) <= d / 2 + 1e-4 and z - 1e-4 <= v.co.z <= z + h + 1e-4], c)

    def gable(self, x, y, z, w, d, h, c, along='x', over=0.035):
        w2, d2 = w / 2 + over, d / 2 + over
        if along == 'x':
            pts = [(-w2, -d2, 0), (w2, -d2, 0), (w2, d2, 0), (-w2, d2, 0), (-w2, 0, h), (w2, 0, h)]
            faces = [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]
        else:
            pts = [(-w2, -d2, 0), (w2, -d2, 0), (w2, d2, 0), (-w2, d2, 0), (0, -d2, h), (0, d2, h)]
            faces = [(0, 4, 5, 3), (1, 2, 5, 4), (0, 1, 4), (2, 3, 5), (0, 3, 2, 1)]
        vs = [self.bm.verts.new((x + p[0], y + p[1], z + p[2])) for p in pts]
        for f in faces:
            self.bm.faces.new([vs[i] for i in f])
        self._paint(vs, c)

    def hip(self, x, y, z, w, d, h, c, over=0.035):
        w2, d2 = w / 2 + over, d / 2 + over
        r = min(w2, d2)
        if w2 >= d2:
            top = [(-w2 + r, 0, h), (w2 - r, 0, h)]
        else:
            top = [(0, -d2 + r, h), (0, d2 - r, h)]
        base = [(-w2, -d2, 0), (w2, -d2, 0), (w2, d2, 0), (-w2, d2, 0)]
        vs = [self.bm.verts.new((x + p[0], y + p[1], z + p[2])) for p in base + top]
        b0, b1, b2, b3, t0, t1 = vs
        if w2 >= d2:
            faces = [(b0, b1, t1, t0), (b2, b3, t0, t1), (b3, b0, t0), (b1, b2, t1)]
        else:
            faces = [(b1, b2, t1, t0), (b3, b0, t0, t1), (b0, b1, t0), (b2, b3, t1)]
        for f in faces:
            self.bm.faces.new(f)
        self.bm.faces.new([b3, b2, b1, b0])
        self._paint(vs, c)

    def mansard(self, x, y, z, w, d, h, c, inset=0.12):
        w2, d2 = w / 2 + 0.02, d / 2 + 0.02
        base = [(-w2, -d2, 0), (w2, -d2, 0), (w2, d2, 0), (-w2, d2, 0)]
        top = [(-w2 + inset, -d2 + inset, h), (w2 - inset, -d2 + inset, h), (w2 - inset, d2 - inset, h), (-w2 + inset, d2 - inset, h)]
        vs = [self.bm.verts.new((x + p[0], y + p[1], z + p[2])) for p in base + top]
        for i in range(4):
            j = (i + 1) % 4
            self.bm.faces.new([vs[i], vs[j], vs[4 + j], vs[4 + i]])
        self.bm.faces.new(vs[4:])
        self.bm.faces.new(list(reversed(vs[:4])))
        self._paint(vs, c)

    def pyramid(self, x, y, z, w, d, h, c):
        vs = [self.bm.verts.new((x + a, y + b, z)) for a, b in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]
        top = self.bm.verts.new((x, y, z + h))
        for i in range(4):
            self.bm.faces.new([vs[i], vs[(i + 1) % 4], top])
        self.bm.faces.new(list(reversed(vs)))
        self._paint(vs + [top], c)

    def cyl(self, x, y, z, r, h, c, seg=16, r2=None, axis='z'):
        rot = Matrix.Identity(4) if axis == 'z' else Matrix.Rotation(math.pi / 2, 4, 'Y' if axis == 'x' else 'X')
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h,
                                    matrix=Matrix.Translation((x, y, z + (h / 2 if axis == 'z' else 0))) @ rot)
        self._paint(res['verts'], c)

    def dome(self, x, y, z, r, c, seg=16, sz=1.0):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r,
                                        matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sz, 1)))
        for v in res['verts']:
            v.co.z = max(v.co.z, z)
        self._paint(res['verts'], c)

    def ball(self, x, y, z, r, c, seg=10, sz=1.0):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(5, seg // 2), radius=r,
                                        matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sz, 1)))
        self._paint(res['verts'], c)

    # ---- architecture ----
    def _face(self, side, x, y, w, d):
        """centre point and in-plane axis of a facade of the volume (x, y, w, d)"""
        if side == 'front':
            return (x, y - d / 2), (1, 0), (0, -1)
        if side == 'back':
            return (x, y + d / 2), (-1, 0), (0, 1)
        if side == 'left':
            return (x - w / 2, y), (0, -1), (-1, 0)
        return (x + w / 2, y), (0, 1), (1, 0)

    def window(self, px, py, z, ww, wh, ax, nrm, lit=False, frame=None, sill=True, arch=False):
        fx, fy = ax
        nx, ny = nrm
        fw = ww + 0.03
        frame = frame or P['frame']
        # frame, glass, sill, mullion
        self.box(px + nx * 0.006, py + ny * 0.006, z - 0.012, fw if fx else 0.012, fw if fy else 0.012, wh + 0.024, frame)
        self.box(px + nx * 0.012, py + ny * 0.012, z, ww if fx else 0.01, ww if fy else 0.01, wh, P['warm'] if lit else P['glass'])
        if arch:
            self.box(px + nx * 0.012, py + ny * 0.012, z + wh, ww * 0.7 if fx else 0.01, ww * 0.7 if fy else 0.01, ww * 0.25, P['warm'] if lit else P['glass'])
        self.box(px + nx * 0.016, py + ny * 0.016, z + wh * 0.45, 0.006 if fx else 0.008, 0.006 if fy else 0.008, 0.012, frame) if False else None
        if sill:
            self.box(px + nx * 0.02, py + ny * 0.02, z - 0.022, (fw + 0.02) if fx else 0.04, (fw + 0.02) if fy else 0.04, 0.012, P['stone'])

    def facade(self, x, y, w, d, side, z0, floors, fh, n, ww=0.07, wh=0.1, lit=0.25, frame=None, arch=False, skip_mid_ground=False):
        (cx, cy), ax, nrm = self._face(side, x, y, w, d)
        span = (w if side in ('front', 'back') else d) * 0.82
        for f in range(floors):
            for i in range(n):
                if skip_mid_ground and f == 0 and abs(i - (n - 1) / 2) < 0.6:
                    continue
                o = (i - (n - 1) / 2) * (span / n) if n > 1 else 0
                px, py = cx + ax[0] * o, cy + ax[1] * o
                self.window(px, py, z0 + f * fh + (fh - wh) * 0.45, ww, wh, ax, nrm, lit=self.rng.random() < lit, frame=frame, arch=arch)

    def allsides(self, x, y, w, d, z0, floors, fh, nf, ns, **kw):
        self.facade(x, y, w, d, 'front', z0, floors, fh, nf, **kw)
        self.facade(x, y, w, d, 'back', z0, floors, fh, nf, **kw)
        if ns:
            self.facade(x, y, w, d, 'left', z0, floors, fh, ns, **kw)
            self.facade(x, y, w, d, 'right', z0, floors, fh, ns, **kw)

    def cornice(self, x, y, z, w, d, c=None, t=0.03, o=0.025):
        self.box(x, y, z, w + 2 * o, d + 2 * o, t, c or P['frame'])

    def door(self, x, yf, z=0.0, w=0.09, h=0.16, c=None, canopy=None, steps=True):
        self.box(x, yf - 0.006, z, w + 0.03, 0.012, h + 0.02, P['frame'])
        self.box(x, yf - 0.01, z, w, 0.012, h, c or P['dwood'])
        if canopy:
            self.box(x, yf - 0.06, z + h + 0.03, w + 0.08, 0.12, 0.018, canopy)
        if steps:
            self.box(x, yf - 0.035, 0, w + 0.06, 0.07, 0.022, P['stone2'])

    def balcony(self, x, yf, z, w, c=None):
        self.box(x, yf - 0.045, z, w, 0.09, 0.016, P['stone'])
        self.box(x, yf - 0.087, z + 0.016, w, 0.008, 0.06, c or P['iron'])
        for s in (-1, 1):
            self.box(x + s * (w / 2 - 0.004), yf - 0.045, z + 0.016, 0.008, 0.09, 0.06, c or P['iron'])

    def awning(self, x, yf, z, w, c1, c2, n=6):
        sw = w / n
        for i in range(n):
            vs = self.box(x - w / 2 + sw * (i + 0.5), yf - 0.06, z, sw, 0.12, 0.012, c1 if i % 2 == 0 else c2)
            for v in vs:
                if v.co.y < yf - 0.06:
                    v.co.z -= 0.035

    def sign(self, x, yf, z, w, h, c, edge=None):
        self.box(x, yf - 0.012, z, w + 0.02, 0.02, h + 0.02, edge or P['gold'])
        self.box(x, yf - 0.024, z + 0.01, w, 0.006, h - 0.0, c) if False else self.box(x, yf - 0.024, z + 0.008, w - 0.01, 0.006, h - 0.004, c)

    def chimney(self, x, y, z, h, c=None):
        self.box(x, y, z, 0.06, 0.06, h, c or P['brickred'])
        self.box(x, y, z + h, 0.075, 0.075, 0.02, P['stone'])

    def tree(self, x, y, s=1.0, kind='round', leaf=None):
        leaf = leaf or P['leaf']
        self.cyl(x, y, 0, 0.03 * s, 0.22 * s, P['wood'], seg=6)
        if kind == 'round':
            self.ball(x, y, 0.34 * s, 0.17 * s, leaf, seg=10)
            self.ball(x + 0.06 * s, y - 0.04 * s, 0.44 * s, 0.11 * s, leaf, seg=8)
        elif kind == 'cone':
            self.cyl(x, y, 0.14 * s, 0.15 * s, 0.5 * s, leaf, seg=9, r2=0.0)
        else:
            self.ball(x, y, 0.3 * s, 0.2 * s, leaf, seg=10, sz=0.85)
            for k in range(6):
                a = k / 6 * math.tau
                self.ball(x + math.cos(a) * 0.15 * s, y + math.sin(a) * 0.15 * s, 0.2 * s, 0.07 * s, leaf, seg=6, sz=1.6)

    def lamp(self, x, y, h=0.4):
        self.cyl(x, y, 0, 0.012, h, P['iron'], seg=6)
        self.box(x, y, h, 0.05, 0.05, 0.06, P['warm'])
        self.pyramid(x, y, h + 0.06, 0.065, 0.065, 0.035, P['iron'])

    def plinth(self, w, d, c=None):
        """paving under the whole lot"""
        self.box(0, 0, 0, w, d, 0.012, c or P['stone'])

    def done(self, name, col):
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        me.color_attributes.active_color_name = 'Col'
        o = bpy.data.objects.new(name, me)
        col.objects.link(o)
        return o

FULL = (1.2, 1.2)
SHALLOW = (1.2, 0.58)
NARROW = (0.56, 1.2)

# ============================================================== landmark kit (comic, semi-realistic)
# Big chunky buildings: soft bevels, thick cornices, deep roof overhangs with ridge caps, big framed
# windows (some lit), striped awnings, little props. Storeys are FL tall; cheap streets ~2.2-2.6 high,
# middle ~2.8-3.4, expensive ~3.6-4.4, the top two 5.6-6.3, stations 3-5 (board units before BOARD_K).
FL = 0.3

def roof(b, kind, x, y, z, w, d, c, h=None, along='x', over=0.05):
    h = h if h is not None else 0.2 + 0.32 * min(w, d)
    if kind == 'gable':
        b.gable(x, y, z, w, d, h, c, along=along, over=over)
        if along == 'x':
            b.box(x, y, z + h - 0.015, w + 2 * over + 0.01, 0.04, 0.035, P['droof'])
        else:
            b.box(x, y, z + h - 0.015, 0.04, d + 2 * over + 0.01, 0.035, P['droof'])
    elif kind == 'hip':
        b.hip(x, y, z, w, d, h, c, over=over)
    elif kind == 'mansard':
        b.mansard(x, y, z, w, d, h, c, inset=min(w, d) * 0.18)
    elif kind == 'pyramid':
        b.pyramid(x, y, z, w + 2 * over, d + 2 * over, h, c)
    else:  # flat with a parapet and roof clutter
        b.box(x, y, z, w + 0.02, d + 0.02, 0.06, P['stone'])
        b.box(x, y, z + 0.06, w - 0.06, d - 0.06, 0.008, P['concrete'])
        b.box(x + w * 0.2, y + d * 0.15, z + 0.06, 0.1, 0.08, 0.08, P['iron'])
        h = 0.07
    return z + h

def shop(b, x, yf, w, c1, c2, sc):
    b.box(x, yf - 0.008, 0.06, w, 0.016, 0.2, P['frame'])
    b.box(x, yf - 0.018, 0.07, w - 0.03, 0.008, 0.17, P['warm'])
    for k in (1, 2):
        b.box(x - w / 2 + w * k / 3, yf - 0.024, 0.07, 0.012, 0.008, 0.17, P['frame'])
    b.awning(x, yf, 0.27, w + 0.02, c1, c2, n=max(4, int(w / 0.06)))
    b.sign(x, yf, 0.31, w * 0.8, 0.07, sc)

def house(b, x, y, w, d, floors, wall, roofc, kind='gable', along='x', shopc=None, lit=0.35, nf=None, ns=None,
          arch=False, frame=None, rh=None, dormers=0, chim=True, balc=False, door=True, z0=0.0):
    """a whole building: base, window rows on all sides, string courses, shop or door, cornice, roof"""
    H = floors * FL
    b.vol(x, y, z0, w, d, H, wall, bev=0.03)
    b.box(x, y, z0, w + 0.016, d + 0.016, 0.06, P['stone2'])
    nf = nf or max(1, round(w / 0.16))
    ns = ns if ns is not None else max(1, round(d / 0.2))
    yf = y - d / 2
    kw = dict(ww=0.075, wh=0.15, lit=lit, frame=frame, arch=arch)
    b.facade(x, y, w, d, 'front', z0 + FL, floors - 1, FL, nf, **kw)
    b.facade(x, y, w, d, 'back', z0, floors, FL, nf, **kw)
    if ns:
        b.facade(x, y, w, d, 'left', z0, floors, FL, ns, **kw)
        b.facade(x, y, w, d, 'right', z0, floors, FL, ns, **kw)
    for f in range(1, floors, 2):
        b.box(x, y, z0 + f * FL - 0.012, w + 0.014, d + 0.014, 0.022, P['stone'])
    if z0 == 0 and shopc:
        shop(b, x - w * 0.14, yf, w * 0.62, *shopc)
        if door:
            b.door(x + w * 0.34, yf, canopy=roofc)
    elif z0 == 0 and door:
        b.door(x, yf, w=0.1, h=0.2, canopy=roofc)
        for s in (-1, 1):
            if w > 0.36:
                b.window(x + s * w * 0.3, yf, 0.08, 0.08, 0.14, (1, 0), (0, -1), lit=b.rng.random() < lit, frame=frame)
    if balc:
        for f in range(1, floors, 2):
            b.balcony(x, yf, z0 + f * FL + 0.02, min(0.34, w * 0.55), P['iron'])
    b.cornice(x, y, z0 + H, w, d, P['frame'], t=0.04, o=0.03)
    top = roof(b, kind, x, y, z0 + H + 0.04, w, d, roofc, rh, along)
    if dormers and kind == 'gable' and along == 'x':
        for k in range(dormers):
            dx = x + (k - (dormers - 1) / 2) * (w / dormers)
            dy = y - d * 0.2
            b.box(dx, dy, z0 + H + 0.04, 0.11, 0.12, 0.15, wall)
            b.gable(dx, dy, z0 + H + 0.19, 0.11, 0.12, 0.07, roofc, along='y', over=0.02)
            b.box(dx, dy - 0.062, z0 + H + 0.07, 0.065, 0.006, 0.08, P['warm'] if b.rng.random() < 0.5 else P['glass'])
    if chim:
        b.chimney(x + w * 0.28, y + d * 0.18, z0 + H + 0.04, max(0.2, top - z0 - H + 0.05))
    return top

def tower(b, x, y, w, z0, h, wall, cap='pyramid', capc=None, clk=False, nf=1, round_=False, lit=0.3):
    """square (or round) tower with windows, cornice and a cap: pyramid, spire, dome or flat"""
    if round_:
        b.cyl(x, y, z0, w / 2, h, wall, seg=18)
        n = int(h / FL)
        for f in range(1, n):
            for a in (-math.pi / 2, math.pi / 2, 0, math.pi):
                px, py = x + math.cos(a) * w / 2, y + math.sin(a) * w / 2
                b.box(px, py, z0 + f * FL, 0.06 if abs(math.sin(a)) > 0.5 else 0.012, 0.012 if abs(math.sin(a)) > 0.5 else 0.06, 0.13,
                      P['warm'] if b.rng.random() < lit else P['glass'])
        b.cyl(x, y, z0 + h, w / 2 + 0.03, 0.04, P['stone'], seg=18)
    else:
        b.vol(x, y, z0, w, w, h, wall, bev=0.025)
        b.allsides(x, y, w, w, z0, int(h / FL), FL, nf, nf, ww=0.06, wh=0.14, lit=lit, arch=True)
        b.cornice(x, y, z0 + h, w, w, P['stone'], t=0.04, o=0.03)
    t = z0 + h + 0.04
    if clk:
        clock(b, x, y - w / 2 - 0.01, z0 + h - 0.14, w * 0.32)
        clock(b, x, y + w / 2 + 0.01, z0 + h - 0.14, w * 0.32, (0, 1))
    capc = capc or P['copper']
    if cap == 'pyramid':
        b.pyramid(x, y, t, w + 0.08, w + 0.08, w * 1.1, capc)
        return t + w * 1.1
    if cap == 'spire':
        b.cyl(x, y, t, w * 0.62, w * 2.2, capc, seg=8 if not round_ else 16, r2=0.0)
        b.ball(x, y, t + w * 2.2, 0.025, P['gold'], seg=6)
        return t + w * 2.2 + 0.03
    if cap == 'dome':
        b.dome(x, y, t, w * 0.55, capc, seg=16)
        b.cyl(x, y, t + w * 0.55, 0.012, 0.12, P['gold'], seg=6)
        return t + w * 0.55 + 0.12
    if cap == 'battlements':
        for i in range(4):
            for s in (-1, 1):
                o = -w / 2 + 0.04 + i * (w - 0.08) / 3
                b.box(x + o, y + s * (w / 2 - 0.02), t, 0.06, 0.04, 0.08, wall)
                b.box(x + s * (w / 2 - 0.02), y + o, t, 0.04, 0.06, 0.08, wall)
        return t + 0.08
    return t

def tracks(b, y, W, n=2, gap=0.22):
    for t in range(n):
        yy = y + (t - (n - 1) / 2) * gap
        b.box(0, yy, 0.012, W, 0.15, 0.014, P['stone2'])
        for k in range(int(W / 0.08)):
            b.box(-W / 2 + 0.04 + k * 0.08, yy, 0.026, 0.025, 0.14, 0.012, P['sleeper'])
        for s in (-1, 1):
            b.box(0, yy + s * 0.045, 0.038, W, 0.014, 0.016, P['rail'])

def train(b, x, y, n, c, c2=None, s=1.0):
    """chunky comic train: rounded cars on bogies, window band, stripe, a bulbous nose with a lamp"""
    c2 = c2 or P['white']
    L, Hh, Wd = 0.34 * s, 0.17 * s, 0.15 * s
    for i in range(n):
        xx = x + (i - (n - 1) / 2) * (L + 0.025)
        b.vol(xx, y, 0.07, L, Wd, Hh, c, bev=0.035)
        b.vol(xx, y, 0.07 + Hh, L - 0.05, Wd - 0.04, 0.025, P['concrete'], bev=0.01)
        for sy in (-1, 1):
            b.box(xx, y + sy * (Wd / 2 + 0.002), 0.07 + Hh * 0.48, L * 0.8, 0.006, Hh * 0.3, P['glass'])
            b.box(xx, y + sy * (Wd / 2 + 0.003), 0.09, L, 0.006, 0.022, c2)
            for wx in (-L * 0.3, L * 0.3):
                b.cyl(xx + wx, y + sy * (Wd / 2 - 0.01), 0.055, 0.035, 0.02, P['black'], seg=10, axis='y')
    fx = x + (n - 1) / 2 * (L + 0.025) + L / 2
    b.ball(fx, y, 0.07 + Hh * 0.5, Wd * 0.5, c, seg=12, sz=Hh / Wd)
    b.box(fx + Wd * 0.28, y, 0.07 + Hh * 0.62, 0.012, Wd * 0.62, Hh * 0.24, P['glass'])
    b.ball(fx + Wd * 0.46, y, 0.1, 0.02, P['warm'], seg=6)

def clock(b, x, y, z, r, nrm=(0, -1)):
    b.cyl(x, y + nrm[1] * 0.008, z, r + 0.02, 0.016, P['gold'], seg=20, axis='y')
    b.cyl(x, y + nrm[1] * 0.016, z, r, 0.01, P['white'], seg=20, axis='y')
    b.box(x, y + nrm[1] * 0.024, z, 0.01, 0.005, r * 0.8, P['black'])
    b.box(x + r * 0.25, y + nrm[1] * 0.024, z + r * 0.1, r * 0.55, 0.005, 0.01, P['black'])

def platform(b, y, W, d=0.18):
    b.box(0, y, 0.012, W, d, 0.065, P['platform'])
    b.box(0, y - d / 2 + 0.01, 0.077, W, 0.012, 0.004, P['yellow'])
    for x in (-0.4, 0.4):
        b.box(x, y + 0.02, 0.077, 0.1, 0.03, 0.035, P['wood'])  # benches

# ============================================================== cheap: moss, sky
def lm_1(b, W, D):  # Lindengasse: tall half-timbered town house with jettied floors under a linden (narrow)
    b.plinth(W, D, P['path'])
    y, d = -0.08, 0.66
    for f in range(6):
        w = 0.44 + f * 0.012  # every floor juts out a little over the one below
        b.vol(0, y, f * FL, w, d, FL, P['cream'], bev=0.02)
        b.box(0, y, f * FL, w + 0.012, d + 0.012, 0.025, P['dwood'])
        for sx in (-1, 0, 1):
            b.box(sx * (w / 2 - 0.01), y - d / 2 - 0.006, f * FL, 0.024, 0.012, FL, P['dwood'])
        for sx in (-1, 1):
            vs = b.box(sx * w / 4, y - d / 2 - 0.006, f * FL + 0.02, 0.02, 0.012, FL * 0.95, P['dwood'])
            for v in vs:
                v.co.x += (v.co.z - (f * FL + 0.15)) * 0.45 * sx
        if f:
            for sx in (-1, 1):
                b.window(sx * w * 0.25, y - d / 2, f * FL + 0.08, 0.07, 0.14, (1, 0), (0, -1), lit=(f + sx) % 3 == 0)
        b.facade(0, y, w, d, 'left', f * FL + 0.06, 1, FL, 3, ww=0.07, wh=0.14)
        b.facade(0, y, w, d, 'right', f * FL + 0.06, 1, FL, 3, ww=0.07, wh=0.14)
        b.facade(0, y, w, d, 'back', f * FL + 0.06, 1, FL, 2, ww=0.07, wh=0.14)
    b.door(0.1, y - d / 2, canopy=P['droof'])
    b.window(-0.1, y - d / 2, 0.08, 0.08, 0.14, (1, 0), (0, -1), lit=True)
    roof(b, 'gable', 0, y, 6 * FL, 0.52, d, P['droof'], h=0.42, along='y')
    b.window(0, y - d / 2 - 0.02, 6 * FL + 0.08, 0.07, 0.12, (1, 0), (0, -1), lit=True)
    b.chimney(0.12, y + 0.15, 6 * FL + 0.1, 0.4)
    b.tree(0, 0.34, 1.6, 'round', P['leaf'])

def lm_3(b, W, D):  # Brunnenweg: corner-shop house with dormers, the old well and a fir
    b.plinth(W, D, P['path'])
    house(b, -0.14, 0.06, 0.82, 0.72, 5, P['beige'], P['roofred'], 'gable', 'x', shopc=(P['sage'], P['white'], P['green']), dormers=2)
    b.cyl(0.43, -0.38, 0, 0.13, 0.13, P['stone'], seg=14)
    b.cyl(0.43, -0.38, 0.13, 0.105, 0.006, P['water'], seg=14)
    for s in (-1, 1):
        b.box(0.43 + s * 0.11, -0.38, 0.13, 0.022, 0.022, 0.22, P['wood'])
    b.gable(0.43, -0.38, 0.35, 0.26, 0.18, 0.1, P['droof'], along='x', over=0.02)
    b.cyl(0.43, -0.38, 0.24, 0.025, 0.04, P['wood'], seg=8)
    b.tree(0.38, 0.36, 1.5, 'cone', P['leaf3'])

def lm_6(b, W, D):  # Mühlbach: tall stone water mill, a big turning wheel on the mill race
    b.plinth(W, D, P['path'])
    b.box(0.46, 0, 0.0, 0.26, D, 0.02, P['water'])
    house(b, -0.13, 0.08, 0.7, 0.8, 5, P['stone'], P['slate'], 'gable', 'y', arch=True, lit=0.25, chim=False)
    b.box(-0.13, 0.08, 5 * FL + 0.25, 0.18, 0.2, 0.2, P['wood'])  # hoist house
    b.gable(-0.13, 0.08, 5 * FL + 0.45, 0.18, 0.2, 0.1, P['slate'], along='y', over=0.025)
    cx, cz, r = 0.38, 0.46, 0.44
    b.cyl(cx, 0.08, cz, r, 0.08, P['wood'], seg=24, axis='x')
    b.cyl(cx, 0.08, cz, r - 0.07, 0.085, P['dwood'], seg=24, axis='x')
    for k in range(8):
        a = k / 8 * math.pi
        vs = b.box(cx, 0.08, cz - r + 0.01, 0.09, 0.05, 2 * r - 0.02, P['wood'])
        for v in vs:
            p = v.co - Vector((cx, 0.08, cz))
            v.co = Vector((cx, 0.08, cz)) + Matrix.Rotation(a, 3, 'X') @ p
    b.cyl(cx, 0.08, cz, 0.05, 0.22, P['iron'], seg=8, axis='x')
    for v in b.bm.verts:
        v.co.z = max(v.co.z, 0.0)

# ============================================================== middle: rose, amber
def lm_8(b, W, D):  # Fischergasse: three tall skinny fishermen's houses and a fish shop
    b.plinth(W, D, P['path'])
    for i, (wall, rc, fl) in enumerate([(P['mblue'], P['slate'], 6), (P['ochre'], P['droof'], 7), (P['white'], P['roofred'], 5)]):
        x = -0.39 + i * 0.39
        house(b, x, 0.1, 0.37, 0.74, fl, wall, rc, 'gable', 'y', shopc=(P['mblue'], P['white'], P['navy']) if i == 0 else None,
              balc=i == 1, nf=2, ns=3, chim=i != 1)
    b.box(-0.5, -0.4, 0.012, 0.1, 0.08, 0.07, P['wood'])
    b.cyl(-0.3, -0.42, 0.012, 0.045, 0.09, P['dwood'], seg=10)

def lm_9(b, W, D):  # Hafenkai (shallow): tall brick harbour warehouse with loading doors and a crane
    b.plinth(W, D, P['concrete'])
    house(b, -0.12, 0.02, 0.9, 0.5, 7, P['brickred'], P['slate'], 'gable', 'x', arch=True, lit=0.25, nf=4, ns=2, door=False)
    for f in range(7):
        b.box(-0.12, -0.235, f * FL + 0.04, 0.1, 0.012, 0.2, P['dwood'])
    b.box(-0.12, -0.27, 7 * FL - 0.05, 0.03, 0.09, 0.03, P['dwood'])  # hoist beam
    b.box(0.5, 0.0, 0.0, 0.06, 0.06, 2.0, P['yellow'])
    vs = b.box(0.42, -0.02, 1.95, 0.4, 0.05, 0.05, P['yellow'])
    b.box(0.26, -0.02, 1.6, 0.006, 0.006, 0.35, P['iron'])
    b.box(0.26, -0.02, 1.56, 0.05, 0.05, 0.04, P['red'])

def lm_11(b, W, D):  # Rosengarten (narrow): tall glass pavilion with a copper dome, rose arbour
    b.plinth(W, D, P['lawn'])
    b.cyl(0, 0.2, 0, 0.26, 0.06, P['stone'], seg=16)
    b.cyl(0, 0.2, 0.06, 0.22, 1.6, P['glass3'], seg=16)
    for k in range(8):
        a = k / 8 * math.tau
        b.box(math.cos(a) * 0.22, 0.2 + math.sin(a) * 0.22, 0.06, 0.02, 0.02, 1.6, P['frame'])
    for z in (0.5, 1.0, 1.5):
        b.cyl(0, 0.2, z, 0.225, 0.025, P['frame'], seg=16)
    b.cyl(0, 0.2, 1.66, 0.25, 0.05, P['frame'], seg=16)
    b.dome(0, 0.2, 1.71, 0.24, P['copper'], seg=16)
    b.cyl(0, 0.2, 1.95, 0.04, 0.2, P['frame'], seg=8)
    b.cyl(0, 0.2, 2.15, 0.06, 0.18, P['copper'], seg=8, r2=0.0)
    for k in range(6):
        b.ball(0.0 + math.cos(k) * 0.12, 0.2 + math.sin(k) * 0.12, 0.25, 0.07, P['leaf2'], seg=8)
    for s in (-1, 1):
        b.box(s * 0.15, -0.38, 0, 0.03, 0.03, 0.42, P['frame'])
    b.cyl(0, -0.38, 0.42, 0.16, 0.03, P['frame'], seg=12, axis='y')
    for k in range(10):
        a = k / 9 * math.pi
        b.ball(math.cos(a) * 0.16, -0.38, 0.42 + math.sin(a) * 0.14, 0.04, P['rose'] if k % 2 else P['red'], seg=6)
    for y in (-0.15, 0.48):
        for x in (-0.18, 0.18):
            b.ball(x, y, 0.06, 0.07, P['leaf3'], seg=8)
            b.ball(x, y - 0.03, 0.1, 0.03, P['red'], seg=6)

def lm_13(b, W, D):  # Kräuterhof: tall restaurant building with balconies and a herb terrace
    b.plinth(W, D, P['path'])
    house(b, -0.08, 0.14, 0.86, 0.62, 8, P['white'], P['roofred'], 'hip', shopc=(P['green'], P['cream'], P['dred']), balc=True)
    for x in (-0.4, -0.1, 0.2):
        b.box(x, -0.33, 0.012, 0.22, 0.08, 0.06, P['wood'])
        for k in range(4):
            b.ball(x - 0.08 + k * 0.05, -0.33, 0.09, 0.03, P['leaf2'], seg=6)
    for x in (-0.25, 0.3):
        b.cyl(x, -0.46, 0.012, 0.01, 0.3, P['iron'], seg=6)
        b.cyl(x, -0.46, 0.3, 0.14, 0.06, P['cream'] if x < 0 else P['red'], seg=10, r2=0.01)
        b.cyl(x, -0.46, 0.012, 0.07, 0.12, P['wood'], seg=10)

def lm_14(b, W, D):  # Backhausplatz: corner bakery with a mansard, a big pretzel sign and the oven chimney
    b.plinth(W, D, P['path'])
    top = house(b, -0.04, 0.08, 0.88, 0.8, 8, P['ochre'], P['slate'], 'mansard', shopc=(P['orange'], P['white'], P['wood']), chim=False)
    b.vol(0.5, 0.35, 0, 0.16, 0.16, top + 0.4, P['brickred'], bev=0.02)
    b.box(0.5, 0.35, top + 0.4, 0.2, 0.2, 0.04, P['stone'])
    b.ball(0.5, 0.35, top + 0.55, 0.06, P['white'], seg=8)  # puff of smoke
    b.ball(0.47, 0.32, top + 0.66, 0.045, P['white'], seg=8)
    b.box(0.35, -0.34, 0.42, 0.015, 0.05, 0.015, P['iron'])
    b.cyl(0.43, -0.34, 0.33, 0.07, 0.02, P['ochre'], seg=12, axis='y')
    b.cyl(0.43, -0.34, 0.33, 0.04, 0.025, P['wood'], seg=12, axis='y')

def lm_16(b, W, D):  # Glockenturmstraße: two town houses and a slender bell tower with a spire
    b.plinth(W, D, P['path'])
    house(b, -0.34, 0.1, 0.48, 0.74, 7, P['rose'], P['roofred'], 'gable', 'y', shopc=(P['red'], P['white'], P['dred']), nf=2)
    house(b, 0.14, 0.1, 0.4, 0.74, 6, P['lav'], P['slate'], 'gable', 'y', nf=2)
    tower(b, 0.46, 0.2, 0.22, 0, 3.0, P['stone'], cap='spire', capc=P['copper'], clk=True)
    b.box(0.46, 0.2, 2.6, 0.12, 0.24, 0.16, P['black'])  # belfry opening
    b.cyl(0.46, 0.2, 2.62, 0.05, 0.08, P['gold'], seg=10, r2=0.07)

def lm_18(b, W, D):  # Töpfermarkt: tall market hall with arched windows, a cupola, stalls with pots
    b.plinth(W, D, P['path'])
    top = house(b, 0, 0.14, 1.0, 0.66, 6, P['cream'], P['roofred'], 'hip', arch=True, nf=5, chim=False)
    b.box(0, 0.14, top - 0.04, 0.2, 0.2, 0.2, P['white'])
    b.dome(0, 0.14, top + 0.16, 0.13, P['copper'], seg=12)
    for k, (c1, c2) in enumerate([(P['red'], P['white']), (P['mblue'], P['white']), (P['ochre'], P['white'])]):
        x = -0.38 + k * 0.38
        for s in (-1, 1):
            b.box(x + s * 0.13, -0.38, 0, 0.02, 0.02, 0.3, P['wood'])
        b.box(x, -0.38, 0.1, 0.28, 0.14, 0.04, P['wood'])
        b.awning(x, -0.31, 0.3, 0.3, c1, c2, n=5)
        for j in range(3):
            b.cyl(x - 0.08 + j * 0.08, -0.4, 0.14, 0.025, 0.05, P['terracotta'], seg=8, r2=0.035)

def lm_19(b, W, D):  # Laternenallee (shallow): tall apartment row, balconies on every other floor, lanterns
    b.plinth(W, D, P['path'])
    house(b, 0, 0.04, 1.12, 0.46, 10, P['sage'], P['slate'], 'mansard', balc=True, nf=6, ns=2, rh=0.32)
    for x in (-0.5, -0.17, 0.17, 0.5):
        b.lamp(x, -0.24, 0.5)

def lm_21(b, W, D):  # Sternwarte (narrow): round observatory tower, gallery, copper dome with a telescope
    b.plinth(W, D, P['lawn'])
    b.vol(0, 0.15, 0, 0.5, 0.5, 0.5, P['stone'], bev=0.03)
    b.door(0, -0.1, w=0.1, h=0.22, canopy=None)
    tower(b, 0, 0.18, 0.4, 0.5, 2.7, P['white'], cap='flat', round_=True)
    b.cyl(0, 0.18, 3.24, 0.28, 0.02, P['iron'], seg=18)
    for k in range(12):
        a = k / 12 * math.tau
        b.box(math.cos(a) * 0.27, 0.18 + math.sin(a) * 0.27, 3.26, 0.012, 0.012, 0.08, P['iron'])
    b.dome(0, 0.18, 3.24, 0.22, P['copper'], seg=18)
    b.box(0, 0.06, 3.3, 0.06, 0.2, 0.16, P['black'])
    vs = b.cyl(0, 0.0, 3.4, 0.03, 0.3, P['gold'], seg=8, axis='y')
    b.tree(0, -0.42, 1.0, 'cone', P['leaf3'])

# ============================================================== upper middle: crimson
def lm_23(b, W, D):  # Altstadtmarkt: merchants' department store, stepped gables, big shop windows
    b.plinth(W, D, P['path'])
    house(b, 0, 0.08, 1.06, 0.78, 10, P['terracotta'], P['roofred'], 'gable', 'y', nf=5, chim=False, door=False)
    yf = 0.08 - 0.39
    for x in (-0.3, 0.3):
        shop(b, x, yf, 0.4, P['red'], P['white'], P['gold'])
    b.door(0, yf, w=0.1, h=0.2)
    z = 3.04
    for sw, sh in ((1.06, 0.16), (0.78, 0.16), (0.5, 0.16), (0.24, 0.14)):
        b.box(0, yf + 0.04, z, sw, 0.08, sh, P['terracotta'])
        b.box(0, yf + 0.04, z + sh, sw + 0.02, 0.1, 0.02, P['stone'])
        z += sh
    b.sign(0, yf, 0.62, 0.6, 0.1, P['dred'])

def lm_24(b, W, D):  # Theaterplatz: theatre with a columned portico, pediment and a tall fly tower
    b.plinth(W, D, P['stone'])
    b.vol(0, 0.32, 0, 0.8, 0.46, 3.3, P['cream'], bev=0.03)  # fly tower
    b.cornice(0, 0.32, 3.3, 0.8, 0.46, P['stone'], t=0.05, o=0.03)
    b.facade(0, 0.32, 0.8, 0.46, 'back', 0.2, 10, FL, 4)
    house(b, 0, 0.0, 1.1, 0.5, 6, P['white'], P['copper'], 'hip', nf=5, ns=2, arch=True, chim=False, door=False)
    yf = -0.25
    b.box(0, yf - 0.12, 0, 0.8, 0.26, 0.07, P['stone'])
    for k in range(6):
        b.cyl(-0.33 + k * 0.132, yf - 0.2, 0.07, 0.035, 1.1, P['white'], seg=10)
    b.box(0, yf - 0.12, 1.17, 0.84, 0.28, 0.07, P['white'])
    vs = b.box(0, yf - 0.24, 1.24, 0.84, 0.04, 0.26, P['white'])
    for v in vs:
        if v.co.z > 1.3:
            v.co.x *= 0.02
    for x in (-0.25, 0.0, 0.25):
        b.box(x, yf - 0.01, 0.1, 0.1, 0.012, 0.25, P['red'])  # doors
    for x in (-0.48, 0.48):
        b.cyl(x, -0.48, 0, 0.04, 0.32, P['red'], seg=10)  # poster columns
        b.dome(x, -0.48, 0.32, 0.05, P['green'], seg=10)

def lm_26(b, W, D):  # Weidenufer: modern riverside villa, three cantilevered glass storeys, pool, willows
    b.plinth(W, D, P['lawn'])
    b.box(0.28, -0.32, 0.0, 0.48, 0.32, 0.03, P['water'])
    for k, (x, y, w, d, c) in enumerate([(-0.15, 0.2, 0.7, 0.6, P['white']), (0.0, 0.12, 0.84, 0.54, P['white']), (-0.08, 0.22, 0.66, 0.52, P['wood'])]):
        z0 = k * 0.95
        b.vol(x, y, z0, w, d, 0.85, c, bev=0.02)
        b.box(x, y - d / 2 - 0.004, z0 + 0.12, w - 0.1, 0.008, 0.6, P['glass3'] if k != 1 else P['warm'])
        for i in range(4):
            b.box(x - (w - 0.1) / 2 + (w - 0.1) * i / 3, y - d / 2 - 0.008, z0 + 0.12, 0.012, 0.008, 0.6, P['frame'])
        b.box(x, y + d / 2 + 0.004, z0 + 0.2, w - 0.2, 0.008, 0.5, P['glass3'])
        b.box(x, y, z0 + 0.85, w + 0.04, d + 0.04, 0.05, P['frame'])
    b.tree(-0.4, -0.38, 1.1, 'willow', P['leaf2'])
    b.tree(0.4, 0.4, 1.1, 'willow', P['leaf2'])

def lm_27(b, W, D):  # Kastanienhof: stately mansion with wings, dormers, a porch and chestnut trees
    b.plinth(W, D, P['path'])
    house(b, 0, 0.12, 0.56, 0.64, 9, P['cream'], P['slate'], 'hip', nf=3, balc=True)
    for s in (-1, 1):
        house(b, s * 0.43, 0.2, 0.3, 0.5, 6, P['cream'], P['slate'], 'hip', nf=2, ns=2, chim=False, door=False)
    b.box(0, -0.25, 0, 0.3, 0.14, 0.04, P['stone'])
    for x in (-0.1, 0.1):
        b.cyl(x, -0.3, 0.04, 0.02, 0.3, P['white'], seg=8)
    b.box(0, -0.27, 0.34, 0.3, 0.14, 0.03, P['white'])
    for x in (-0.45, 0.45):
        b.tree(x, -0.42, 1.2, 'round', P['leaf3'])

def lm_29(b, W, D):  # Brückenplatz (shallow): two tall arcade houses joined by a glass barrel roof
    b.plinth(W, D, P['stone'])
    for x in (-0.38, 0.38):
        house(b, x, 0.02, 0.42, 0.5, 9, P['cream'], P['slate'], 'mansard', nf=2, ns=2, shopc=(P['navy'], P['white'], P['gold']), chim=False)
    b.box(0, 0.02, 0, 0.34, 0.5, 0.02, P['stone2'])
    b.cyl(0, 0.02, 2.1, 0.17, 0.5, P['glass3'], seg=14, axis='y')
    for y in (-0.2, 0.02, 0.24):
        b.cyl(0, y, 2.1, 0.175, 0.02, P['iron'], seg=14, axis='y')
    b.box(0, -0.23, 1.9, 0.36, 0.03, 0.2, P['frame'])
    b.sign(0, -0.23, 1.75, 0.3, 0.08, P['gold'], P['navy'])

# ============================================================== expensive: gold, pine
def lm_31(b, W, D):  # Schlosspark (narrow): little castle, a square keep with battlements and a round tower
    b.plinth(W, D, P['lawn'])
    b.vol(0, 0.2, 0, 0.5, 0.64, 0.6, P['stone'], bev=0.02)
    b.facade(0, 0.2, 0.5, 0.64, 'front', 0.15, 1, 0.3, 2, arch=True)
    tower(b, -0.06, 0.28, 0.38, 0.6, 2.4, P['stone'], cap='battlements')
    tower(b, 0.17, -0.08, 0.2, 0, 3.6, P['white'], cap='spire', capc=P['navy'], round_=True)
    b.box(0.17, -0.08, 4.3, 0.006, 0.006, 0.2, P['iron'])
    b.box(0.21, -0.08, 4.42, 0.08, 0.005, 0.06, P['red'])
    b.box(0, -0.13, 0, 0.16, 0.02, 0.24, P['dwood'])
    for x in (-0.2, 0.2):
        b.tree(x, -0.45, 0.8, 'cone', P['leaf3'])

def lm_32(b, W, D):  # Orangerie: long glass palm house with a tall central glass dome on a drum
    b.plinth(W, D, P['lawn'])
    b.vol(0, 0.15, 0, 1.1, 0.52, 0.7, P['glass3'], bev=0.02)
    for i in range(9):
        b.box(-0.55 + i * 0.1375, 0.15 - 0.27, 0, 0.02, 0.02, 0.7, P['frame'])
    b.gable(0, 0.15, 0.7, 1.1, 0.52, 0.22, P['glass3'], along='x', over=0.02)
    b.cyl(0, 0.15, 0.7, 0.3, 0.9, P['white'], seg=18)
    b.cyl(0, 0.15, 1.0, 0.305, 0.45, P['glass3'], seg=18)
    b.dome(0, 0.15, 1.6, 0.36, P['glass3'], seg=18)
    for k in range(8):
        a = k / 8 * math.tau
        b.box(math.cos(a) * 0.3, 0.15 + math.sin(a) * 0.3, 0.7, 0.02, 0.02, 0.9, P['frame'])
    b.cyl(0, 0.15, 1.6, 0.37, 0.03, P['frame'], seg=18)
    b.cyl(0, 0.15, 1.95, 0.06, 0.25, P['gold'], seg=10, r2=0.0)
    b.ball(0, 0.15, 2.2, 0.03, P['gold'], seg=6)
    for x in (-0.4, 0.4):
        b.cyl(x, -0.38, 0, 0.07, 0.1, P['terracotta'], seg=10, r2=0.08)
        b.cyl(x, -0.38, 0.1, 0.02, 0.45, P['wood'], seg=6)
        for k in range(6):
            a = k / 6 * math.tau
            vs = b.box(x + math.cos(a) * 0.1, -0.38 + math.sin(a) * 0.1, 0.5, 0.2, 0.05, 0.012, P['leaf'], rz=a)

def lm_34(b, W, D):  # Rathausplatz: grand town hall with a tall clock tower and a spire
    b.plinth(W, D, P['stone'])
    house(b, -0.12, 0.12, 0.86, 0.68, 9, P['stone'], P['slate'], 'mansard', nf=4, arch=True, balc=True, chim=False)
    tower(b, 0.42, 0.0, 0.3, 0, 4.4, P['stone'], cap='spire', capc=P['copper'], clk=True)
    for x in (-0.4, 0.15):
        b.cyl(x, -0.42, 0, 0.012, 0.55, P['iron'], seg=6)
        b.box(x + 0.06, -0.42, 0.45, 0.1, 0.006, 0.07, P['red'])

def lm_37(b, W, D):  # Kronenallee: luxury office tower with setbacks and a golden crown
    b.plinth(W, D, P['stone'])
    b.vol(0, 0.05, 0, 1.0, 0.9, 1.6, P['navy'], bev=0.03)
    b.allsides(0, 0.05, 1.0, 0.9, 0.12, 5, FL, 6, 5, ww=0.1, wh=0.18, lit=0.4, frame=P['gold'])
    b.box(0, 0.05, 1.6, 1.04, 0.94, 0.05, P['gold'])
    b.vol(0, 0.08, 1.65, 0.76, 0.7, 2.4, P['navy'], bev=0.03)
    b.allsides(0, 0.08, 0.76, 0.7, 1.7, 8, FL, 4, 4, ww=0.1, wh=0.18, lit=0.45, frame=P['gold'])
    b.box(0, 0.08, 4.05, 0.8, 0.74, 0.05, P['gold'])
    b.vol(0, 0.1, 4.1, 0.5, 0.46, 1.0, P['navy'], bev=0.03)
    b.allsides(0, 0.1, 0.5, 0.46, 4.15, 3, FL, 3, 3, ww=0.09, wh=0.18, lit=0.5, frame=P['gold'])
    b.box(0, 0.1, 5.1, 0.54, 0.5, 0.05, P['gold'])
    for k in range(8):
        a = k / 8 * math.tau
        b.cyl(math.cos(a) * 0.2, 0.1 + math.sin(a) * 0.18, 5.15, 0.035, 0.24, P['gold'], seg=6, r2=0.0)
    b.dome(0, 0.1, 5.15, 0.16, P['gold'], seg=12)
    b.ball(0, 0.1, 5.35, 0.05, P['red'], seg=8)
    b.door(0, 0.05 - 0.45, w=0.2, h=0.25, canopy=P['gold'])

def lm_39(b, W, D):  # Goldene Terrasse (shallow): slender landmark tower with golden terraces and a spire
    b.plinth(W, D, P['stone'])
    b.vol(0, 0.02, 0, 1.0, 0.5, 0.7, P['white'], bev=0.03)
    b.box(0, 0.02 - 0.25 - 0.004, 0.08, 0.8, 0.008, 0.5, P['warm'])
    z = 0.7
    for k, (w, d, h) in enumerate([(0.62, 0.46, 1.4), (0.5, 0.4, 1.4), (0.38, 0.32, 1.2), (0.26, 0.24, 0.8)]):
        b.box(0, 0.02, z, w + 0.1, d + 0.06, 0.05, P['gold'])
        for x in (-1, 1):
            b.ball(x * (w / 2 + 0.02), 0.02 - d / 2 - 0.01, z + 0.08, 0.04, P['leaf2'], seg=6)
        b.vol(0, 0.02, z + 0.05, w, d, h, P['white'], bev=0.03)
        b.allsides(0, 0.02, w, d, z + 0.1, int(h / FL), FL, max(2, int(w / 0.13)), 2, ww=0.08, wh=0.18, lit=0.5, frame=P['gold'])
        z += h + 0.05
    b.box(0, 0.02, z, 0.3, 0.28, 0.05, P['gold'])
    b.cyl(0, 0.02, z + 0.05, 0.08, 0.9, P['gold'], seg=10, r2=0.0)
    b.ball(0, 0.02, z + 0.4, 0.06, P['gold'], seg=10)

# ============================================================== stations
def lm_5(b, W, D):  # Nordtor Bahnhof: tall brick station hall, a clock tower, platform canopy, red train
    b.plinth(W, D, P['platform'])
    tracks(b, -0.38, W, n=1)
    train(b, -0.04, -0.38, 3, P['train1'], P['white'])
    platform(b, -0.17, W)
    for x in (-0.45, -0.15, 0.15, 0.45):
        b.cyl(x, -0.17, 0.077, 0.016, 0.45, P['iron'], seg=8)
    b.vol(0, -0.27, 0.52, W, 0.4, 0.04, P['slate'], bev=0.015)
    house(b, -0.14, 0.27, 0.86, 0.6, 6, P['brickred'], P['slate'], 'gable', 'x', arch=True, nf=4, ns=2, chim=False)
    b.sign(-0.14, 0.27 - 0.3, 0.5, 0.6, 0.1, P['navy'], P['white'])
    tower(b, 0.42, 0.3, 0.3, 0, 3.4, P['brickred'], cap='pyramid', capc=P['copper'], clk=True)

def lm_15(b, W, D):  # Ostufer Halt: timber station house with a lookout tower, long canopy, blue tram
    b.plinth(W, D, P['lawn'])
    tracks(b, -0.4, W, n=1)
    train(b, -0.05, -0.4, 3, P['train2'], P['yellow'], s=0.95)
    platform(b, -0.16, W, 0.24)
    for x in (-0.5, -0.2, 0.1, 0.4):
        b.box(x, -0.24, 0.077, 0.03, 0.03, 0.5, P['wood'])
    b.gable(0, -0.18, 0.58, W - 0.02, 0.38, 0.16, P['red'], along='x', over=0.02)
    house(b, -0.18, 0.3, 0.66, 0.5, 4, P['sage'], P['red'], 'gable', 'x', nf=3, ns=2, dormers=2)
    tower(b, 0.38, 0.32, 0.24, 0, 2.3, P['wood'], cap='pyramid', capc=P['red'], clk=True)
    b.box(0.55, 0.0, 0.0, 0.03, 0.03, 1.0, P['iron'])  # signal
    b.box(0.55, -0.02, 0.88, 0.08, 0.03, 0.18, P['black'])
    b.cyl(0.55, -0.036, 0.99, 0.025, 0.006, P['red'], seg=10, axis='y')
    b.cyl(0.55, -0.036, 0.93, 0.025, 0.006, P['green'], seg=10, axis='y')

def lm_25(b, W, D):  # Südmarkt Bahnhof: grand glass train shed behind a stone front with twin towers and a gold express
    b.plinth(W, D, P['platform'])
    tracks(b, -0.24, W, n=2, gap=0.26)
    train(b, 0.0, -0.37, 3, P['train3'], P['navy'])
    b.cyl(0, -0.24, 0.0, 0.37, W, P['glass3'], seg=22, axis='x')
    for x in (-0.55, -0.3, -0.05, 0.2, 0.45):
        b.cyl(x, -0.24, 0.0, 0.38, 0.03, P['iron'], seg=22, axis='x')
    for v in b.bm.verts:
        v.co.z = max(v.co.z, 0.0)
    house(b, 0, 0.42, W - 0.12, 0.34, 7, P['stone'], P['copper'], 'flat', arch=True, nf=6, ns=1, chim=False, door=False)
    for x in (-0.48, 0.48):
        tower(b, x, 0.42, 0.22, 0, 3.0, P['stone'], cap='dome', capc=P['copper'])
    clock(b, 0, 0.42 + 0.18, 1.7, 0.16, (0, 1))
    b.box(0, 0.42 + 0.18, 0.5, 0.6, 0.012, 0.1, P['navy'])

def lm_35(b, W, D):  # Westhafen Bahnhof: modern glass station hall, a tall tower with a lit sign, green train
    b.plinth(W, D, P['concrete'])
    tracks(b, -0.38, W, n=1)
    train(b, -0.04, -0.38, 3, P['green'], P['white'])
    platform(b, -0.17, W)
    b.vol(0, -0.2, 0.6, W, 0.48, 0.04, P['white'], bev=0.015)
    for x in (-0.5, 0.0, 0.5):
        b.box(x, -0.17, 0.077, 0.03, 0.03, 0.53, P['white'])
    b.vol(-0.16, 0.3, 0, 0.82, 0.56, 1.5, P['glass3'], bev=0.02)
    for i in range(6):
        b.box(-0.57 + i * 0.164, 0.3 - 0.285, 0, 0.02, 0.012, 1.5, P['white'])
    for z in (0.5, 1.0, 1.5):
        b.box(-0.16, 0.3, z - 0.02, 0.84, 0.58, 0.03, P['white'])
    b.vol(0.42, 0.3, 0, 0.3, 0.3, 4.2, P['white'], bev=0.03)
    b.allsides(0.42, 0.3, 0.3, 0.3, 0.1, 13, FL, 1, 1, ww=0.1, wh=0.2, lit=0.5)
    b.box(0.42, 0.3 - 0.16, 3.6, 0.26, 0.02, 0.5, P['warm'])  # light sign
    b.box(0.42, 0.3, 4.2, 0.34, 0.34, 0.05, P['green'])
    b.cyl(0.42, 0.3, 4.25, 0.01, 0.4, P['iron'], seg=6)

# ============================================================== utilities
def lm_12(b, W, D):  # Stadtwerke Strom: tall turbine hall, two banded chimneys, transformers and a pylon
    b.plinth(W, D, P['concrete'])
    house(b, 0.1, 0.18, 0.8, 0.6, 5, P['brickred'], P['slate'], 'gable', 'x', arch=True, nf=4, ns=2, chim=False)
    b.sign(0.1, 0.18 - 0.3, 0.5, 0.2, 0.12, P['yellow'], P['black'])
    for y in (0.35, 0.0):
        b.cyl(-0.45, y, 0, 0.09, 3.6, P['stone2'], seg=14, r2=0.07)
        for z in (2.6, 3.1):
            b.cyl(-0.45, y, z, 0.085, 0.16, P['red'], seg=14)
        b.cyl(-0.45, y, 3.6, 0.08, 0.05, P['black'], seg=14)
    for x in (0.0, 0.25):
        b.vol(x, -0.38, 0, 0.16, 0.12, 0.18, P['concrete'], bev=0.01)
        for k in range(3):
            b.cyl(x - 0.05 + k * 0.05, -0.38, 0.18, 0.012, 0.08, P['white'], seg=6)
    for s in (-1, 1):
        for t in (-1, 1):
            vs = b.box(0.46 + s * 0.08, -0.4 + t * 0.08, 0, 0.02, 0.02, 1.5, P['iron'])
            for v in vs:
                if v.co.z > 0.5:
                    v.co.x -= s * 0.06 * (v.co.z / 1.5)
                    v.co.y -= t * 0.06 * (v.co.z / 1.5)
    b.box(0.46, -0.4, 1.3, 0.28, 0.03, 0.03, P['iron'])

def lm_28(b, W, D):  # Wasserwerk: water tower on a tall brick shaft, pump house, settling tanks
    b.plinth(W, D, P['concrete'])
    b.cyl(0.18, 0.18, 0, 0.22, 3.2, P['brickred'], seg=18, r2=0.18)
    for z in (0.8, 1.6, 2.4):
        b.cyl(0.18, 0.18, z, 0.22, 0.04, P['stone'], seg=18)
        b.box(0.18, 0.18 - 0.2, z + 0.15, 0.06, 0.02, 0.2, P['glass'])
    b.cyl(0.18, 0.18, 3.2, 0.42, 0.65, P['cream'], seg=20)
    for k in range(10):
        a = k / 10 * math.tau
        b.box(0.18 + math.cos(a) * 0.42, 0.18 + math.sin(a) * 0.42, 3.2, 0.02, 0.02, 0.65, P['frame'])
    b.cyl(0.18, 0.18, 3.85, 0.46, 0.42, P['copper'], seg=20, r2=0.04)
    b.ball(0.18, 0.18, 4.29, 0.04, P['gold'], seg=6)
    house(b, -0.32, -0.2, 0.46, 0.4, 3, P['brickred'], P['slate'], 'gable', 'x', nf=2, ns=1, arch=True, chim=False)
    for x in (-0.38, 0.38):
        b.cyl(x, 0.4 if x > 0 else 0.35, 0, 0.13, 0.1, P['concrete'], seg=14)
        b.cyl(x, 0.4 if x > 0 else 0.35, 0.1, 0.11, 0.005, P['water'], seg=14)
    for x in (0.18, 0.45):
        b.tree(x, -0.42, 0.9, 'round', P['leaf'])

LANDMARKS = {int(k[3:]): v for k, v in globals().items() if k.startswith('lm_')}

def footprint(i):
    k = i % 10
    return NARROW if k == 1 else SHALLOW if k == 9 else FULL

# ============================================================== houses & hotel
# Big houses on their own strip in front of each street (0.29 slot across the space, the whole strip
# deep): chunky three- and four-storey town houses about twice as tall as the figures, soft bevels,
# big framed windows (some lit), awnings, flower boxes, balconies. house_<style>_walls is white and
# tinted per house by the game; house_<style>_detail carries its own colours.
HW, HD = 0.28, 0.64
ST = 0.26  # storey

def hwin(d, px, py, z, ww, wh, ax, nrm, lit=False, shutters=None, frame=None):
    """framed window with a cross mullion and a sill (+ optional shutters)"""
    fx, fy = ax
    nx, ny = nrm
    frame = frame or P['frame']
    lw = lambda a: a if fx else 0.012
    ld = lambda a: a if fy else 0.012
    d.box(px + nx * 0.005, py + ny * 0.005, z - 0.01, lw(ww + 0.024), ld(ww + 0.024), wh + 0.02, frame)
    d.box(px + nx * 0.009, py + ny * 0.009, z, lw(ww), ld(ww), wh, P['warm'] if lit else P['glass'])
    d.box(px + nx * 0.013, py + ny * 0.013, z, lw(0.008), ld(0.008), wh, frame)
    d.box(px + nx * 0.013, py + ny * 0.013, z + wh * 0.62, lw(ww), ld(ww), 0.008, frame)
    d.box(px + nx * 0.017, py + ny * 0.017, z - 0.02, (ww + 0.036) if fx else 0.03, (ww + 0.036) if fy else 0.03, 0.01, P['stone'])
    if shutters:
        for s in (-1, 1):
            o = s * (ww / 2 + 0.024)
            d.box(px + fx * o + nx * 0.008, py + fy * o + ny * 0.008, z - 0.004, lw(0.026), ld(0.026), wh + 0.008, shutters)

def hdoor(d, x, yf, w=0.065, h=0.17, c=None, lamp=True):
    d.box(x, yf - 0.005, 0.025, w + 0.024, 0.01, h + 0.014, P['frame'])
    d.box(x, yf - 0.01, 0.025, w, 0.01, h, c or P['dwood'])
    d.box(x, yf - 0.016, 0.025 + h * 0.6, w * 0.6, 0.004, h * 0.24, P['glass2'])
    d.ball(x + w * 0.32, yf - 0.017, 0.025 + h * 0.45, 0.006, P['gold'], seg=6)
    d.box(x, yf - 0.035, 0, w + 0.05, 0.05, 0.025, P['stone2'])  # step
    if lamp:
        d.box(x + w / 2 + 0.022, yf - 0.014, 0.025 + h * 0.72, 0.016, 0.016, 0.026, P['warm'])

def eaves(d, x, y, z, w, d_, along, over):
    """fascia boards and a gutter along both eaves of a roof running along `along`"""
    if along == 'y':
        for s in (-1, 1):
            d.box(x + s * (w / 2 + over), y, z - 0.014, 0.012, d_ + 2 * over, 0.024, P['frame'])
            d.cyl(x + s * (w / 2 + over + 0.01), y, z - 0.014, 0.009, d_ + 2 * over, P['iron'], seg=6, axis='y')
    else:
        for s in (-1, 1):
            d.box(x, y + s * (d_ / 2 + over), z - 0.014, w + 2 * over, 0.012, 0.024, P['frame'])
            d.cyl(x, y + s * (d_ / 2 + over + 0.01), z - 0.014, 0.009, w + 2 * over, P['iron'], seg=6, axis='x')

def foundation(d, x, y, ww, dd):
    d.box(x, y, 0, ww + 0.016, dd + 0.016, 0.03, P['stone2'])

def flowerbox(d, x, yf, z, w):
    d.box(x, yf - 0.02, z, w, 0.03, 0.024, P['wood'])
    n = max(2, int(w / 0.019))
    for k in range(n):
        d.ball(x - w / 2 + w * (k + 0.5) / n, yf - 0.02, z + 0.03, 0.012, (P['pink'], P['yellow'], P['red'])[k % 3], seg=5)

def back_and_sides(d, y0, W, D, z0, floors, nb=2, ns=3, ww=0.06, wh=0.12, lit=0.3, shutters=None):
    for f in range(floors):
        z = z0 + f * ST
        for k in range(nb):
            x = (k - (nb - 1) / 2) * (W * 0.8 / nb)
            hwin(d, x, y0 + D / 2, z, ww, wh, (-1, 0), (0, 1), lit=d.rng.random() < lit, shutters=shutters)
        for side in ('left', 'right'):
            (cx, cy), ax, nrm = d._face(side, 0, y0, W, D)
            for k in range(ns):
                o = (k - (ns - 1) / 2) * (D * 0.78 / ns)
                hwin(d, cx + ax[0] * o, cy + ax[1] * o, z, ww * 0.85, wh, ax, nrm, lit=d.rng.random() < lit, shutters=shutters)

def house_cottage(w, d):
    # tall canal house: three storeys under a stepped gable facing the street, a shop window with a
    # striped awning, shutters and flower boxes, a hoist beam in the gable
    W, D = HW - 0.02, HD - 0.04
    y0 = 0.0
    H = 0.03 + 3 * ST
    foundation(d, 0, y0, W, D)
    w.vol(0, y0, 0.025, W, D, H - 0.025, P['white'], bev=0.01)
    d.gable(0, y0, H, W - 0.03, D - 0.1, 0.34, P['roofred'], along='y', over=0.012)
    eaves(d, 0, y0, H, W - 0.03, D - 0.1, 'y', 0.012)
    for yf_, s in ((y0 - D / 2, 1), (y0 + D / 2, -1)):
        z = H
        for sw, sh in ((W, 0.1), (W * 0.72, 0.1), (W * 0.46, 0.1), (W * 0.22, 0.09)):
            w.box(0, yf_ + s * 0.03, z, sw, 0.06, sh, P['white'])
            d.box(0, yf_ + s * 0.03, z + sh, sw + 0.014, 0.074, 0.014, P['stone'])
            z += sh
    yf = y0 - D / 2
    d.box(0, yf - 0.035, H + 0.3, 0.022, 0.08, 0.022, P['dwood'])  # hoist beam
    hwin(d, 0, yf, H + 0.07, 0.07, 0.11, (1, 0), (0, -1), lit=True)
    # ground floor: shop window, door, awning
    d.box(-0.04, yf - 0.006, 0.04, 0.15, 0.012, 0.165, P['frame'])
    d.box(-0.04, yf - 0.013, 0.05, 0.13, 0.008, 0.145, P['warm'])
    d.box(-0.04, yf - 0.016, 0.05, 0.008, 0.006, 0.145, P['frame'])
    hdoor(d, 0.085, yf, w=0.06, h=0.175, c=P['green'])
    d.awning(-0.04, yf, 0.215, 0.17, P['red'], P['white'], n=5)
    for f in (1, 2):
        for x in (-0.065, 0.065):
            z = 0.03 + f * ST + 0.05
            hwin(d, x, yf, z, 0.064, 0.14, (1, 0), (0, -1), lit=(f + (x > 0)) % 2 == 0, shutters=P['green'])
            flowerbox(d, x, yf, z - 0.04, 0.08)
    back_and_sides(d, y0, W, D, 0.08, 3, shutters=P['green'])
    d.chimney(0.06, y0 + 0.17, H + 0.14, 0.22, P['brickred'])

def house_town(w, d):
    # four-storey city town house: stone ground floor with a café and awning, string courses, tall
    # windows with cornice caps, an iron balcony, slate mansard with dormers, two chimney stacks
    W, D = HW - 0.02, HD - 0.04
    y0 = 0.0
    H = 0.03 + 4 * ST
    foundation(d, 0, y0, W, D)
    w.vol(0, y0, 0.025, W, D, H - 0.025, P['white'], bev=0.01)
    yf = y0 - D / 2
    d.box(0, yf - 0.002, 0.025, W + 0.012, 0.016, ST - 0.02, P['stone'])  # stone ground floor front
    g = yf - 0.01
    d.box(0.035, g - 0.002, 0.045, 0.16, 0.008, 0.16, P['frame'])
    d.box(0.035, g - 0.008, 0.055, 0.14, 0.006, 0.14, P['warm'])
    hdoor(d, -0.09, g, w=0.055, h=0.18, c=P['navy'])
    d.awning(0.035, g, 0.215, 0.18, P['green'], P['cream'], n=5)
    for f in (1, 2, 3):
        zc = 0.03 + f * ST
        d.box(0, yf - 0.006, zc - 0.006, W + 0.01, 0.014, 0.014, P['stone'])  # string course
        for x in (-0.065, 0.065):
            hwin(d, x, yf, zc + 0.05, 0.062, 0.15, (1, 0), (0, -1), lit=(f * 3 + (x > 0)) % 4 == 0)
            d.box(x, yf - 0.012, zc + 0.215, 0.09, 0.022, 0.014, P['stone'])  # window cap
    d.balcony(0, yf, 0.03 + ST + 0.03, 0.24)
    back_and_sides(d, y0, W, D, 0.08, 4, ns=3)
    d.cornice(0, y0, H, W, D, t=0.024, o=0.014)
    d.mansard(0, y0, H + 0.024, W, D, 0.2, P['slate'], inset=0.06)
    for x in (-0.06, 0.06):
        d.box(x, yf + 0.05, H + 0.04, 0.07, 0.06, 0.1, P['frame'])
        d.box(x, yf + 0.018, H + 0.055, 0.044, 0.004, 0.065, P['warm'] if x > 0 else P['glass'])
        d.gable(x, yf + 0.05, H + 0.14, 0.07, 0.06, 0.045, P['slate'], along='y', over=0.01)
    for x in (-0.1, 0.1):
        d.chimney(x, y0 + 0.2, H + 0.12, 0.16, P['brickred'])

def house_villa(w, d):
    # three-storey villa with a round corner tower, hipped roof with deep eaves, a columned porch
    # carrying a balcony, shrubs by the steps
    W, D = HW - 0.04, HD - 0.08
    y0 = 0.03
    H = 0.03 + 3 * ST
    foundation(d, 0, y0, W, D)
    w.vol(0, y0, 0.025, W, D, H - 0.025, P['white'], bev=0.012)
    d.cornice(0, y0, H, W, D, t=0.02, o=0.012)
    d.hip(0, y0, H + 0.02, W, D, 0.22, P['slate'], over=0.04)
    eaves(d, 0, y0, H + 0.02, W, D, 'x', 0.04)
    yf = y0 - D / 2
    tx, ty = W / 2 - 0.035, yf + 0.03
    th = H + ST * 0.7
    w.cyl(tx, ty, 0.025, 0.075, th - 0.025, P['white'], seg=16)
    d.cyl(tx, ty, th, 0.09, 0.022, P['stone'], seg=16)
    d.cyl(tx, ty, th + 0.022, 0.09, 0.24, P['slate'], seg=16, r2=0.0)
    d.ball(tx, ty, th + 0.27, 0.014, P['gold'], seg=6)
    for f in range(4):
        z = 0.08 + f * ST * 0.95
        for a in (-0.5, 0.5):
            ang = -math.pi / 2 + a
            px, py = tx + math.cos(ang) * 0.076, ty + math.sin(ang) * 0.076
            d.box(px, py, z, 0.035, 0.012, 0.11, P['warm'] if (f + (a > 0)) % 3 == 0 else P['glass'], rz=ang + math.pi / 2)
            d.box(px, py, z - 0.016, 0.045, 0.02, 0.012, P['stone'], rz=ang + math.pi / 2)
    # porch: steps, two columns, the balcony on top
    px0 = -0.04
    d.box(px0, yf - 0.04, 0, 0.14, 0.08, 0.028, P['stone'])
    for x in (px0 - 0.055, px0 + 0.055):
        d.cyl(x, yf - 0.07, 0.028, 0.011, ST, P['frame'], seg=8)
    d.box(px0, yf - 0.04, 0.028 + ST, 0.15, 0.09, 0.016, P['frame'])
    d.box(px0, yf - 0.083, 0.044 + ST, 0.15, 0.008, 0.008, P['frame'])
    for k in range(7):
        d.box(px0 - 0.06 + k * 0.02, yf - 0.083, 0.044 + ST, 0.007, 0.007, 0.034, P['frame'])
    d.box(px0, yf - 0.083, 0.078 + ST, 0.15, 0.01, 0.008, P['frame'])
    hdoor(d, px0, yf, w=0.07, h=0.17, lamp=False)
    hwin(d, px0, yf, 0.03 + ST + 0.03, 0.065, 0.15, (1, 0), (0, -1), lit=True)
    hwin(d, px0, yf, 0.03 + 2 * ST + 0.05, 0.06, 0.13, (1, 0), (0, -1))
    back_and_sides(d, y0, W, D, 0.08, 3, nb=2, ns=3)
    d.chimney(-0.07, y0 + 0.12, H + 0.08, 0.2, P['stone2'])
    for x in (px0 - 0.1, px0 + 0.1):
        d.ball(x, yf - 0.06, 0.035, 0.035, P['leaf2'], seg=8)

def house_modern(w, d):
    # four-storey modern house: two stacked volumes (the upper one cantilevered over the entrance),
    # floor-to-ceiling glazing, timber cladding, roof garden with a little tree and solar panels
    W, D = HW - 0.02, HD - 0.04
    y0 = 0.0
    W1, D1 = W - 0.04, D - 0.1
    foundation(d, -0.01, y0 + 0.03, W1, D1)
    w.vol(-0.01, y0 + 0.03, 0.025, W1, D1, 2 * ST, P['white'], bev=0.006)
    w.vol(0, y0, 0.025 + 2 * ST, W, D, 2 * ST, P['white'], bev=0.006)
    yf1, yf2 = y0 + 0.03 - D1 / 2, y0 - D / 2
    for f in range(4):
        yf = yf1 if f < 2 else yf2
        x0 = -0.01 if f < 2 else 0
        ww = (W1 if f < 2 else W) - 0.06
        z = 0.025 + f * ST + 0.03
        if f == 0:
            d.box(x0 - 0.03, yf - 0.004, z, ww - 0.07, 0.008, ST - 0.05, P['glass3'])
            d.box(x0 + ww / 2 - 0.03, yf - 0.007, 0.025, 0.07, 0.014, ST - 0.01, P['wood'])
            d.box(x0 + ww / 2 - 0.03, yf - 0.015, 0.025, 0.05, 0.004, 0.17, P['dwood'])
        else:
            d.box(x0, yf - 0.004, z, ww, 0.008, ST - 0.07, P['warm'] if f == 2 else P['glass3'])
            for k in range(4):
                d.box(x0 - ww / 2 + ww * k / 3, yf - 0.008, z, 0.008, 0.008, ST - 0.07, P['iron'])
        d.box(x0, yf - 0.006, 0.025 + (f + 1) * ST - 0.012, ww + 0.05, 0.014, 0.012, P['concrete'])
    # timber cladding on the left side, glass slots on the right and back
    (cx, cy), ax, nrm = d._face('left', 0, y0, W, D)
    for k in range(9):
        d.box(cx - 0.006, cy + (k - 4) * 0.06, 0.025 + 2 * ST, 0.008, 0.04, 2 * ST - 0.02, P['wood'])
    back_and_sides(d, y0, W, D, 0.08, 4, nb=2, ns=2, ww=0.07, wh=0.15, lit=0.3)
    # roof: parapet, lawn, a tree and solar panels
    top = 0.025 + 4 * ST
    d.box(0, y0, top, W + 0.008, D + 0.008, 0.03, P['frame'])
    d.box(0, y0, top + 0.03, W - 0.03, D - 0.03, 0.006, P['lawn'])
    d.cyl(-0.06, y0 + 0.1, top + 0.03, 0.008, 0.12, P['wood'], seg=6)
    d.ball(-0.06, y0 + 0.1, top + 0.17, 0.06, P['leaf'], seg=8)
    for k in range(2):
        vs = d.box(0.05, y0 - 0.1 + k * 0.12, top + 0.05, 0.12, 0.09, 0.008, P['navy'])
        for v in vs:
            v.co.z += (v.co.y - (y0 - 0.1 + k * 0.12)) * -0.5

HOUSES = dict(cottage=house_cottage, town=house_town, villa=house_villa, modern=house_modern)

def hotel(body, win, sign):
    # grand art-deco hotel across the whole strip: stone podium with a glowing lobby and red canopy,
    # brick tower with gold piers, a cream setback and a golden stepped crown, "HOTEL" on the setback
    W_, D_ = 1.12, 0.6
    rng = random.Random(5)
    body.vol(0, 0, 0, W_, D_, 0.32, P['stone'], bev=0.02)
    yf = -D_ / 2
    body.box(0, yf - 0.004, 0.04, 0.92, 0.008, 0.22, P['frame'])
    win.box(0, yf - 0.008, 0.05, 0.88, 0.008, 0.2, P['warm'])
    for x in (-0.33, -0.11, 0.11, 0.33):
        body.box(x, yf - 0.012, 0.05, 0.012, 0.008, 0.2, P['gold'])
    body.cyl(0, yf - 0.03, 0.0, 0.08, 0.22, P['glass3'], seg=14)
    body.box(0, yf - 0.11, 0.27, 0.46, 0.24, 0.03, P['dred'])
    body.box(0, yf - 0.23, 0.275, 0.47, 0.012, 0.036, P['gold'])
    for x in (-0.21, 0.21):
        body.cyl(x, yf - 0.21, 0.0, 0.014, 0.27, P['gold'], seg=8)
    body.box(0, yf - 0.15, 0, 0.36, 0.3, 0.006, P['dred'])  # red carpet
    for x in (-0.48, 0.48):
        body.cyl(x, yf - 0.06, 0.0, 0.035, 0.05, P['stone2'], seg=10)
        body.ball(x, yf - 0.06, 0.09, 0.045, P['leaf3'], seg=8)
    body.box(0, 0, 0.32, W_ + 0.02, D_ + 0.02, 0.03, P['frame'])
    # tower: six floors
    TW, TD, T0, T1 = 0.96, 0.5, 0.35, 1.47
    body.vol(0, 0.02, T0, TW, TD, T1 - T0, P['brickred'], bev=0.02)
    for x in (-0.48, -0.16, 0.16, 0.48):
        body.box(x, 0.02 - TD / 2 - 0.006, T0, 0.04, 0.02, T1 - T0 + 0.03, P['gold'])
    for f in range(6):
        z = T0 + 0.04 + f * 0.18
        for i in range(6):
            x = -0.4 + i * 0.16
            if abs(abs(x) - 0.16) < 0.03:
                x += 0.035 if x > 0 else -0.035
            for yy in (0.02 - TD / 2 - 0.004, 0.02 + TD / 2 + 0.004):
                lit = rng.random() < 0.45
                body.box(x, yy, z - 0.01, 0.1, 0.008, 0.13, P['frame'])
                (win if lit else body).box(x, yy + (-0.004 if yy < 0 else 0.004), z, 0.08, 0.008, 0.11, P['warm'] if lit else P['glass'])
        for s in (-1, 1):
            for y in (-0.1, 0.12):
                lit = rng.random() < 0.4
                (win if lit else body).box(s * (TW / 2 + 0.004), 0.02 + y, z, 0.008, 0.08, 0.11, P['warm'] if lit else P['glass'])
        if f in (1, 3, 5):
            for x in (-0.32, 0.32):
                body.balcony(x, 0.02 - TD / 2, z - 0.03, 0.2, P['gold'])
    body.box(0, 0.02, T1, TW + 0.04, TD + 0.04, 0.035, P['stone'])
    # setback with two more floors, the crown, a flag
    S0, S1 = T1 + 0.035, T1 + 0.4
    body.vol(0, 0.04, S0, 0.68, 0.38, S1 - S0, P['cream'], bev=0.02)
    for f in range(2):
        z = S0 + 0.05 + f * 0.17
        for i in range(4):
            lit = rng.random() < 0.5
            (win if lit else body).box(-0.24 + i * 0.16, 0.04 - 0.19 - 0.004, z, 0.08, 0.008, 0.11, P['warm'] if lit else P['glass'])
    body.box(0, 0.04, S1, 0.72, 0.42, 0.03, P['gold'])
    body.vol(0, 0.04, S1 + 0.03, 0.44, 0.26, 0.1, P['gold'], bev=0.012)
    body.vol(0, 0.04, S1 + 0.13, 0.26, 0.16, 0.08, P['gold'], bev=0.01)
    body.pyramid(0, 0.04, S1 + 0.21, 0.16, 0.1, 0.14, P['gold'])
    body.cyl(0.0, 0.04, S1 + 0.35, 0.006, 0.12, P['iron'], seg=6)
    body.box(0.04, 0.04, S1 + 0.42, 0.07, 0.004, 0.045, P['red'])
    # the sign board on the tower roof, in front of the setback (the letters are hotel_text)
    sign.box(0, 0.02 - TD / 2 + 0.05, T1 + 0.035, 0.6, 0.03, 0.17, P['gold'])
    sign.box(0, 0.02 - TD / 2 + 0.034, T1 + 0.045, 0.57, 0.006, 0.15, P['dred'])
    for x in (-0.26, 0.26):
        sign.box(x, 0.02 - TD / 2 + 0.07, T1 + 0.035, 0.012, 0.012, 0.2, P['iron'])

HOTEL_TEXT = dict(y=0.02 - 0.25 + 0.028, z=1.47 + 0.035 + 0.085, w=0.5)

# ============================================================== build + export
col = bpy.data.collections.get('buildings') or bpy.data.collections.new('buildings')
if col.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(col)
for o in list(col.objects):
    bpy.data.objects.remove(o, do_unlink=True)

made = []
info = []
for i, fn in sorted(LANDMARKS.items()):
    W, D = footprint(i)
    b = K()
    fn(b, W, D)
    o = b.done(f'lm_{i}', col)
    made.append(o)
    zs = [v.co.z for v in o.data.vertices]
    xs = [v.co.x for v in o.data.vertices]
    ys = [v.co.y for v in o.data.vertices]
    info.append((i, W, D, max(zs), min(xs), max(xs), min(ys), max(ys)))
for name, fn in HOUSES.items():
    w, d = K(), K()
    fn(w, d)
    made.append(w.done(f'house_{name}_walls', col))
    made.append(d.done(f'house_{name}_detail', col))
body, win, sign = K(), K(), K()
hotel(body, win, sign)
made += [body.done('hotel_body', col), win.done('hotel_windows', col), sign.done('hotel_sign', col)]

def text_mesh(word, name, width, M, c):
    """3D letters standing up, centred, front = -y, at most `width` wide, moved by M"""
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = word
    cu.align_x, cu.align_y = 'CENTER', 'CENTER'
    cu.size = 0.1
    cu.extrude = 0.006
    fo = bpy.data.objects.new(name + '_font', cu)
    col.objects.link(fo)
    me = bpy.data.meshes.new_from_object(fo)
    bpy.data.objects.remove(fo)
    bpy.data.curves.remove(cu)
    xs = [v.co.x for v in me.vertices]
    s = width / max(1e-6, max(xs) - min(xs))
    me.transform(M @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Diagonal((s, s, 1, 1)))
    bm_ = bmesh.new()
    bm_.from_mesh(me)
    lay = bm_.loops.layers.float_color.new('Col')
    for f in bm_.faces:
        for l in f.loops:
            l[lay] = c
    bm_.to_mesh(me)
    bm_.free()
    me.color_attributes.active_color_name = 'Col'
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    return o

made.append(text_mesh('HOTEL', 'hotel_text', HOTEL_TEXT['w'], Matrix.Translation((0, HOTEL_TEXT['y'], HOTEL_TEXT['z'])), P['warm']))

# ---- mortgage sign: a slightly crooked wooden board on two posts with a red border and raised letters
# (front = -y, towards the space). sign_board carries the colours, mortgage_text_<lang> the letters.
def mortgage_sign(b):
    for x in (-0.15, 0.15):
        b.box(x, 0, 0, 0.026, 0.026, 0.3, P['wood'])
        b.pyramid(x, 0, 0.3, 0.026, 0.026, 0.02, P['dwood'])
    b.box(0, -0.016, 0.14, 0.4, 0.02, 0.15, P['red'])
    b.box(0, -0.027, 0.152, 0.37, 0.004, 0.126, P['white'])
    for z in (0.135, 0.296):
        b.box(0, -0.03, z, 0.4, 0.006, 0.006, P['dred'])
    # nail heads and a little padlock hanging from the corner
    for x in (-0.17, 0.17):
        b.ball(x, -0.03, 0.27, 0.006, P['iron'], seg=6)
    b.box(0.165, -0.04, 0.1, 0.03, 0.012, 0.03, P['gold'])
    b.cyl(0.165, -0.04, 0.13, 0.01, 0.014, P['iron'], seg=8, axis='y')
    b.box(-0.06, 0.0, 0.0, 0.06, 0.04, 0.012, P['stone2'])  # stone at its foot

def sign_text(word, name):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = word
    cu.align_x, cu.align_y = 'CENTER', 'CENTER'
    cu.size = 0.07
    cu.extrude = 0.004
    fo = bpy.data.objects.new(name + '_font', cu)
    col.objects.link(fo)
    me = bpy.data.meshes.new_from_object(fo)
    bpy.data.objects.remove(fo)
    bpy.data.curves.remove(cu)
    xs = [v.co.x for v in me.vertices]
    s = min(1.0, 0.33 / max(1e-6, max(xs) - min(xs)))
    # stand the letters up on the board's face (text lies in xy: rotate to xz, front = -y)
    me.transform(Matrix.Translation((0, -0.034, 0.215)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Diagonal((s, s, 1, 1)))
    bm_ = bmesh.new()
    bm_.from_mesh(me)
    lay = bm_.loops.layers.float_color.new('Col')
    for f in bm_.faces:
        for l in f.loops:
            l[lay] = P['dred']
    bm_.to_mesh(me)
    bm_.free()
    me.color_attributes.active_color_name = 'Col'
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    return o

sb = K()
mortgage_sign(sb)
made.append(sb.done('mortgage_sign', col))
made.append(sign_text('HYPOTHEK', 'mortgage_text_de'))
made.append(sign_text('MORTGAGED', 'mortgage_text_en'))

# ---- owner sign: planted in front of a street when it is bought. A post with a gold-ringed round
# plate (the game puts the owner's portrait on it: plate centre z 0.62, face at y -0.012, radius 0.15)
# and a red banner with SOLD / VERKAUFT (owner_text_<lang>). Front = -y.
def owner_sign(b):
    b.box(0, 0, 0, 0.1, 0.07, 0.03, P['stone2'])
    b.box(0, 0.01, 0.03, 0.032, 0.032, 0.46, P['wood'])
    b.cyl(0, 0.0, 0.62, 0.175, 0.04, P['gold'], seg=32, axis='y')
    b.cyl(0, -0.004, 0.62, 0.152, 0.016, P['white'], seg=32, axis='y')
    for k in range(12):
        a = k / 12 * math.tau
        b.ball(math.cos(a) * 0.175, -0.014, 0.62 + math.sin(a) * 0.175, 0.014, P['warm'], seg=6)  # bulbs round the rim
    b.ball(0, 0.0, 0.82, 0.03, P['gold'], seg=8)
    b.box(0, -0.022, 0.34, 0.34, 0.014, 0.08, P['red'])
    for s_ in (-1, 1):
        vs = b.box(s_ * 0.195, -0.018, 0.33, 0.06, 0.012, 0.08, P['dred'])
        for v in vs:
            if s_ * v.co.x > 0.2:
                v.co.z += 0.012 if v.co.z > 0.37 else -0.012

ob = K()
owner_sign(ob)
made.append(ob.done('owner_sign', col))
for word, name in (('VERKAUFT', 'owner_text_de'), ('SOLD', 'owner_text_en')):
    made.append(text_mesh(word, name, 0.27 if len(word) > 4 else 0.17, Matrix.Translation((0, -0.033, 0.38)), P['white']))

def bake_ao(objs, dist=0.35, strength=0.75):
    """Soft contact shadows baked into the vertex colours (Cycles AO, per corner): corners, eaves,
    window reveals and the foot of the walls darken a little, which reads far more like real miniature
    architecture than flat colours. Objects are spread apart while baking so they don't shade each other."""
    sc = bpy.context.scene
    engine, samples = sc.render.engine, sc.cycles.samples
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 24
    sc.world = sc.world or bpy.data.worlds.new('World')
    sc.world.light_settings.distance = dist
    mat = bpy.data.materials.get('_bake') or bpy.data.materials.new('_bake')
    for k, o in enumerate(objs):
        o.location = ((k % 8) * 3.0, (k // 8) * 3.0, -50)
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
        col_ = me.color_attributes['Col']
        ao = me.color_attributes['AO']
        for a, b in zip(col_.data, ao.data):
            f = round((1.0 - strength * (1.0 - b.color[0])) * 10) / 10  # few levels: corners that match share vertices
            c = a.color
            a.color = (c[0] * f, c[1] * f, c[2] * f, c[3])
        me.color_attributes.remove(me.color_attributes['AO'])
        me.color_attributes.active_color = me.color_attributes['Col']
        me.color_attributes.active_color_name = 'Col'
        me.materials.clear()
        o.location = (0, 0, 0)
    sc.render.engine, sc.cycles.samples = engine, samples

bake_ao(made)
bpy.ops.object.select_all(action='DESELECT')
for o in made:
    o.select_set(True)
bpy.context.view_layer.objects.active = made[0]
bpy.ops.export_scene.gltf(filepath=OUT_GLB, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_normals=False)

lines = ['// Generated by assets/buildings.py: footprint and height of every landmark (board units).',
         '// w / d: the lot (along the space / inwards), h: highest point. Used for the dice colliders,',
         '// the camera and fading buildings that hide the active figure.',
         'export const LANDMARK_INFO: Readonly<Record<number, { w: number; d: number; h: number }>> = {']
for i, W, D, H, x0, x1, y0, y1 in info:
    lines.append(f'  {i}: {{ w: {W}, d: {D}, h: {H:.3f} }},')
lines.append('};')
with open(OUT_TS, 'w', encoding='utf8', newline='\n') as f:
    f.write('\n'.join(lines) + '\n')
bpy.ops.wm.save_mainfile()
RESULT = {'n': len(made), 'size': os.path.getsize(OUT_GLB),
          'over': [(i, round(x0, 2), round(x1, 2), round(y0, 2), round(y1, 2)) for i, W, D, H, x0, x1, y0, y1 in info
                   if x0 < -W / 2 - 0.06 or x1 > W / 2 + 0.06 or y0 < -D / 2 - 0.06 or y1 > D / 2 + 0.06],
          'h': {i: round(H, 2) for i, W, D, H, *_ in info}}
