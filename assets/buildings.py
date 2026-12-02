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

# ============================================================== cheap: moss, sky
def lm_1(b, W, D):  # Lindengasse: tall half-timbered town house under a linden (narrow)
    b.plinth(W, D, P['path'])
    x, y, w, d = 0, -0.22, 0.5, 0.56
    b.vol(x, y, 0, w, d, 0.62, P['cream'])
    for z in (0.2, 0.41, 0.6):
        b.box(x, y - d / 2 - 0.004, z, w, 0.01, 0.02, P['dwood'])
        b.box(x, y + d / 2 + 0.004, z, w, 0.01, 0.02, P['dwood'])
    for sx in (-0.22, 0, 0.22):
        b.box(x + sx, y - d / 2 - 0.004, 0.2, 0.02, 0.01, 0.42, P['dwood'])
    b.facade(x, y, w, d, 'front', 0.24, 2, 0.19, 2, lit=0.3)
    b.facade(x, y, w, d, 'back', 0.24, 2, 0.19, 2)
    b.facade(x, y, w, d, 'left', 0.24, 2, 0.19, 2)
    b.facade(x, y, w, d, 'right', 0.24, 2, 0.19, 2)
    b.door(0.12, y - d / 2, canopy=P['droof'])
    b.window(-0.1, y - d / 2, 0.06, 0.1, 0.08, (1, 0), (0, -1), lit=True)
    b.gable(x, y, 0.62, w, d, 0.34, P['droof'], along='y')
    b.box(0, y - d / 2 - 0.01, 0.78, 0.1, 0.03, 0.1, P['glass'])  # gable window
    b.chimney(0.12, y + 0.1, 0.72, 0.3)
    b.tree(0, 0.32, 1.55, 'round', P['leaf'])

def lm_3(b, W, D):  # Brunnenweg: cottage with a corner shop and the old well
    b.plinth(W, D, P['path'])
    b.vol(-0.18, 0.05, 0, 0.66, 0.6, 0.5, P['beige'])
    b.facade(-0.18, 0.05, 0.66, 0.6, 'front', 0.28, 1, 0.2, 3, lit=0.3)
    b.allsides(-0.18, 0.05, 0.66, 0.6, 0.06, 2, 0.21, 0, 2)
    b.door(-0.36, -0.25, canopy=None)
    b.box(-0.02, -0.25 - 0.006, 0.02, 0.26, 0.014, 0.16, P['glass2'])  # shop window
    b.awning(-0.05, -0.25, 0.22, 0.34, P['sage'], P['white'])
    b.sign(-0.05, -0.25, 0.42, 0.28, 0.05, P['green'])
    b.gable(-0.18, 0.05, 0.5, 0.66, 0.6, 0.32, P['roofred'], along='x')
    for k in (-0.35, 0.0):
        b.box(-0.18 + k + 0.17, -0.12, 0.62, 0.1, 0.12, 0.12, P['beige'])  # dormers
        b.gable(-0.18 + k + 0.17, -0.12, 0.74, 0.1, 0.12, 0.06, P['roofred'], along='y', over=0.015)
        b.box(-0.18 + k + 0.17, -0.185, 0.64, 0.06, 0.008, 0.07, P['glass'])
    b.chimney(-0.36, 0.15, 0.62, 0.32)
    # well
    b.cyl(0.4, -0.3, 0, 0.11, 0.11, P['stone'], seg=14)
    b.cyl(0.4, -0.3, 0.11, 0.09, 0.005, P['water'], seg=14)
    for s in (-1, 1):
        b.box(0.4 + s * 0.09, -0.3, 0.11, 0.018, 0.018, 0.18, P['wood'])
    b.gable(0.4, -0.3, 0.29, 0.22, 0.16, 0.08, P['droof'], along='x', over=0.015)
    b.tree(0.4, 0.3, 1.1, 'cone', P['leaf3'])

def lm_6(b, W, D):  # Mühlbach: stone water mill with a turning-height wheel and mill race
    b.plinth(W, D, P['path'])
    b.box(0.42, 0, 0.0, 0.3, D, 0.018, P['water'])
    b.vol(-0.12, 0.05, 0, 0.7, 0.66, 0.62, P['stone'])
    b.allsides(-0.12, 0.05, 0.7, 0.66, 0.08, 2, 0.24, 3, 3, arch=True, lit=0.2)
    b.door(-0.12, -0.28, w=0.12, h=0.2, canopy=None)
    b.cornice(-0.12, 0.05, 0.6, 0.7, 0.66, P['stone2'])
    b.gable(-0.12, 0.05, 0.63, 0.7, 0.66, 0.4, P['slate'], along='y')
    b.box(-0.12, 0.05, 0.9, 0.16, 0.16, 0.16, P['wood'])  # hoist house
    b.gable(-0.12, 0.05, 1.06, 0.16, 0.16, 0.08, P['slate'], along='y', over=0.02)
    # wheel
    b.cyl(0.33, 0.05, 0.3, 0.3, 0.07, P['wood'], seg=20, axis='x')
    b.cyl(0.33, 0.05, 0.3, 0.24, 0.075, P['dwood'], seg=20, axis='x')
    for k in range(8):
        a = k / 8 * math.pi
        vs = b.box(0.33, 0.05, 0.3 - 0.29, 0.08, 0.04, 0.58, P['wood'])
        for v in vs:
            p = v.co - Vector((0.33, 0.05, 0.3))
            v.co = Vector((0.33, 0.05, 0.3)) + Matrix.Rotation(a, 3, 'X') @ p
    b.cyl(0.33, 0.05, 0.3, 0.04, 0.2, P['iron'], seg=8, axis='x')

def lm_8(b, W, D):  # Fischergasse: three narrow fishermen's houses and a fish shop
    b.plinth(W, D, P['path'])
    cols = [(P['mblue'], P['slate'], 0.86), (P['ochre'], P['droof'], 1.0), (P['white'], P['roofred'], 0.8)]
    for i, (wall, roof, h) in enumerate(cols):
        x = -0.38 + i * 0.38
        b.vol(x, 0.08, 0, 0.36, 0.6, h, wall, bev=0.012)
        b.facade(x, 0.08, 0.36, 0.6, 'front', 0.3, 2, 0.22, 2, lit=0.35)
        b.facade(x, 0.08, 0.36, 0.6, 'back', 0.08, 3, 0.22, 2)
        b.gable(x, 0.08, h, 0.36, 0.6, 0.24, roof, along='y', over=0.025)
        b.balcony(x, 0.08 - 0.3, 0.52, 0.26) if i == 1 else None
    b.box(-0.38, -0.22 - 0.006, 0.02, 0.26, 0.014, 0.16, P['glass2'])
    b.awning(-0.38, -0.22, 0.22, 0.32, P['mblue'], P['white'], n=5)
    b.sign(-0.38, -0.22, 0.24 + 0.02, 0.0001, 0.0001, P['white']) if False else None
    b.door(0.0, -0.22, canopy=None)
    b.door(0.38, -0.22, canopy=P['roofred'])
    # crates and a barrel at the shop
    b.box(-0.5, -0.38, 0.012, 0.09, 0.07, 0.06, P['wood'])
    b.cyl(-0.26, -0.4, 0.012, 0.04, 0.08, P['dwood'], seg=10)

def lm_9(b, W, D):  # Hafenkai (shallow): brick harbour warehouse with a loading crane
    b.plinth(W, D, P['concrete'])
    b.vol(-0.12, 0.02, 0, 0.84, 0.5, 0.86, P['brickred'])
    b.facade(-0.12, 0.02, 0.84, 0.5, 'front', 0.3, 2, 0.26, 4, arch=True, lit=0.25)
    b.facade(-0.12, 0.02, 0.84, 0.5, 'back', 0.3, 2, 0.26, 4, arch=True)
    b.box(-0.12, -0.235, 0.0, 0.2, 0.012, 0.24, P['dwood'])  # loading doors
    b.box(-0.12, -0.235, 0.56, 0.12, 0.012, 0.16, P['dwood'])
    b.cornice(-0.12, 0.02, 0.84, 0.84, 0.5, P['stone'])
    b.gable(-0.12, 0.02, 0.87, 0.84, 0.5, 0.26, P['slate'], along='x')
    b.sign(-0.12, -0.235, 0.36 + 0.02, 0.36, 0.06, P['navy'])
    # crane
    b.box(0.46, -0.05, 0, 0.12, 0.12, 0.05, P['concrete'])
    b.box(0.46, -0.05, 0.05, 0.06, 0.06, 1.25, P['red'])
    b.box(0.34, -0.05, 1.22, 0.42, 0.06, 0.06, P['red'])
    b.box(0.56, -0.05, 1.18, 0.12, 0.1, 0.1, P['iron'])
    b.box(0.16, -0.05, 0.8, 0.008, 0.008, 0.42, P['iron'])
    b.box(0.16, -0.05, 0.74, 0.12, 0.1, 0.06, P['yellow'])
    for k in range(3):
        b.box(0.3 + k * 0.0, -0.2, 0.012 + k * 0.07, 0.14, 0.1, 0.07, (P['red'], P['navy'], P['green'])[k])

# ============================================================== middle: rose, amber
def lm_11(b, W, D):  # Rosengarten (narrow): rose garden with a tall glass pavilion and arbour
    b.plinth(W, D, P['lawn'])
    b.box(0, 0, 0.012, 0.12, D - 0.1, 0.004, P['path'])
    # pavilion: octagon of white posts with glass, two tiers, lantern dome
    b.cyl(0, 0.22, 0.012, 0.25, 0.05, P['stone'], seg=8)
    b.cyl(0, 0.22, 0.06, 0.22, 0.5, P['glass3'], seg=8)
    for k in range(8):
        a = k / 8 * math.tau + math.pi / 8
        b.box(math.cos(a) * 0.22, 0.22 + math.sin(a) * 0.22, 0.06, 0.025, 0.025, 0.5, P['white'])
    b.cyl(0, 0.22, 0.56, 0.25, 0.04, P['white'], seg=8)
    b.cyl(0, 0.22, 0.6, 0.15, 0.24, P['glass3'], seg=8)
    b.cyl(0, 0.22, 0.84, 0.17, 0.03, P['white'], seg=8)
    b.dome(0, 0.22, 0.87, 0.15, P['copper'], seg=12)
    b.cyl(0, 0.22, 1.0, 0.012, 0.16, P['gold'], seg=6)
    # arbour arch with roses towards the space
    for s in (-1, 1):
        b.box(s * 0.12, -0.36, 0, 0.025, 0.025, 0.34, P['white'])
    b.box(0, -0.36, 0.34, 0.27, 0.06, 0.025, P['white'])
    for k in range(9):
        a = k / 8 * math.pi
        b.ball(math.cos(a) * 0.14, -0.36, 0.2 + math.sin(a) * 0.17, 0.035, P['pink'] if k % 2 else P['leaf2'], seg=6)
    for x, y in ((-0.18, -0.12), (0.18, -0.12), (-0.18, 0.5), (0.18, 0.5)):
        b.ball(x, y, 0.07, 0.08, P['leaf2'], seg=8)
        b.ball(x + 0.03, y - 0.03, 0.13, 0.03, P['pink'], seg=6)

def lm_13(b, W, D):  # Kräuterhof: three-storey restaurant with a herb terrace
    b.plinth(W, D, P['stone'])
    b.vol(0.05, 0.12, 0, 0.9, 0.7, 0.96, P['sage'])
    b.facade(0.05, 0.12, 0.9, 0.7, 'front', 0.38, 2, 0.27, 4, lit=0.4)
    b.facade(0.05, 0.12, 0.9, 0.7, 'back', 0.08, 3, 0.29, 4, lit=0.3)
    b.facade(0.05, 0.12, 0.9, 0.7, 'left', 0.08, 3, 0.29, 3)
    b.facade(0.05, 0.12, 0.9, 0.7, 'right', 0.08, 3, 0.29, 3)
    b.box(0.05, -0.23 - 0.006, 0.02, 0.6, 0.014, 0.2, P['glass2'])
    b.door(0.05, -0.23, w=0.1, h=0.18)
    b.awning(0.05, -0.23, 0.26, 0.82, P['green'], P['white'], n=9)
    b.sign(0.05, -0.23, 0.32, 0.4, 0.05, P['green'], P['white'])
    for x in (-0.25, 0.05, 0.35):
        b.balcony(x, -0.23, 0.66, 0.2)
    b.cornice(0.05, 0.12, 0.94, 0.9, 0.7)
    b.hip(0.05, 0.12, 0.97, 0.9, 0.7, 0.24, P['roofred'])
    # terrace with tables and herb boxes
    for x in (-0.42, -0.2, 0.08, 0.36):
        b.cyl(x, -0.42, 0.012, 0.012, 0.09, P['iron'], seg=6)
        b.cyl(x, -0.42, 0.1, 0.05, 0.01, P['white'], seg=10)
        b.cyl(x, -0.42, 0.11, 0.008, 0.16, P['white'], seg=5)
        b.cyl(x, -0.42, 0.25, 0.09, 0.05, P['white'], seg=8, r2=0.0)
    b.box(0.46, 0.0, 0.012, 0.08, 0.5, 0.06, P['wood'])
    b.box(0.46, 0.0, 0.07, 0.07, 0.48, 0.04, P['leaf2'])

def lm_14(b, W, D):  # Backhausplatz: corner bakery, three storeys, oven chimney and big sign
    b.plinth(W, D, P['stone'])
    b.vol(0, 0.08, 0, 1.0, 0.82, 1.02, P['cream'])
    b.allsides(0, 0.08, 1.0, 0.82, 0.4, 2, 0.28, 4, 3, lit=0.35)
    b.box(0, -0.33 - 0.006, 0.03, 0.78, 0.014, 0.22, P['glass2'])
    b.door(-0.32, -0.33, w=0.1, h=0.2)
    b.awning(0.06, -0.33, 0.28, 0.66, P['red'], P['white'], n=8)
    b.sign(0, -0.33, 0.33, 0.5, 0.06, P['dred'])
    b.cyl(0.0, -0.33 - 0.03, 0.4, 0.07, 0.015, P['gold'], seg=14, axis='y')  # pretzel-ish emblem
    for x in (-0.25, 0.25):
        b.balcony(x, -0.33, 0.68, 0.26, P['dwood'])
    b.cornice(0, 0.08, 1.0, 1.0, 0.82)
    b.mansard(0, 0.08, 1.03, 1.0, 0.82, 0.22, P['slate'])
    for x in (-0.25, 0.0, 0.25):
        b.box(x, -0.26, 1.07, 0.1, 0.06, 0.11, P['cream'])
        b.box(x, -0.292, 1.09, 0.06, 0.006, 0.07, P['glass'])
    b.cyl(0.32, 0.3, 1.0, 0.06, 0.46, P['brickred'], seg=10)
    b.cyl(0.32, 0.3, 1.46, 0.075, 0.03, P['stone'], seg=10)
    for k in range(3):
        b.ball(0.32 + k * 0.03, 0.3, 1.55 + k * 0.09, 0.04 + k * 0.012, P['white'], seg=6)

def lm_16(b, W, D):  # Glockenturmstraße: town house row with a slender bell tower
    b.plinth(W, D, P['stone'])
    b.vol(-0.2, 0.08, 0, 0.7, 0.8, 1.0, P['ochre'])
    b.allsides(-0.2, 0.08, 0.7, 0.8, 0.08, 3, 0.29, 3, 3, lit=0.3)
    b.door(-0.2, -0.32, canopy=P['droof'])
    b.cornice(-0.2, 0.08, 0.98, 0.7, 0.8)
    b.gable(-0.2, 0.08, 1.01, 0.7, 0.8, 0.3, P['droof'], along='x')
    for x in (-0.38, -0.02):
        b.balcony(x, -0.32, 0.38, 0.16)
    # tower
    tx, ty = 0.36, 0.12
    b.vol(tx, ty, 0, 0.34, 0.34, 1.6, P['stone'])
    for z in (0.5, 1.0):
        b.cornice(tx, ty, z, 0.34, 0.34, P['stone2'], t=0.025, o=0.015)
    for side in ('front', 'back', 'left', 'right'):
        b.facade(tx, ty, 0.34, 0.34, side, 0.6, 1, 0.3, 1, ww=0.08, wh=0.16, arch=True)
    b.box(tx, ty, 1.6, 0.4, 0.4, 0.03, P['stone2'])
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(tx + sx * 0.15, ty + sy * 0.15, 1.63, 0.05, 0.05, 0.26, P['stone'])
    b.cyl(tx, ty, 1.66, 0.09, 0.14, P['gold'], seg=12, r2=0.06)  # the bell
    b.box(tx, ty, 1.89, 0.4, 0.4, 0.03, P['stone2'])
    b.pyramid(tx, ty, 1.92, 0.38, 0.38, 0.42, P['copper'])
    b.cyl(tx, ty, 2.34, 0.01, 0.12, P['gold'], seg=5)
    b.cyl(tx, ty - 0.175, 1.2, 0.08, 0.012, P['white'], seg=16, axis='y')
    b.cyl(tx, ty - 0.182, 1.2, 0.012, 0.012, P['black'], seg=6, axis='y')

def lm_18(b, W, D):  # Töpfermarkt: market hall with arched windows and stalls
    b.plinth(W, D, P['path'])
    b.vol(0, 0.18, 0, 1.0, 0.7, 0.8, P['terracotta'])
    b.allsides(0, 0.18, 1.0, 0.7, 0.18, 1, 0.5, 4, 3, ww=0.12, wh=0.28, arch=True, lit=0.3)
    b.box(0, -0.17 - 0.006, 0, 0.22, 0.014, 0.36, P['dwood'])
    b.gable(0, -0.17 - 0.006, 0.36, 0.26, 0.02, 0.08, P['frame'], along='x', over=0.0)
    b.cornice(0, 0.18, 0.79, 1.0, 0.7)
    b.gable(0, 0.18, 0.82, 1.0, 0.7, 0.34, P['roofred'], along='x')
    b.box(0, 0.18, 1.16, 0.6, 0.12, 0.1, P['glass3'])  # roof lantern
    b.gable(0, 0.18, 1.26, 0.6, 0.12, 0.06, P['roofred'], along='x', over=0.02)
    b.sign(0, -0.17, 0.62, 0.48, 0.07, P['terracotta'], P['white'])
    for i, c in enumerate((P['sky'], P['yellow'], P['pink'])):
        x = -0.36 + i * 0.36
        b.box(x, -0.4, 0.012, 0.24, 0.14, 0.12, P['wood'])
        for s in (-1, 1):
            b.box(x + s * 0.11, -0.4, 0.13, 0.015, 0.015, 0.14, P['wood'])
        b.gable(x, -0.4, 0.27, 0.24, 0.16, 0.07, c, along='x', over=0.02)
        b.cyl(x - 0.06, -0.42, 0.13, 0.03, 0.06, P['terracotta'], seg=10, r2=0.02)
        b.cyl(x + 0.05, -0.42, 0.13, 0.025, 0.07, P['brickred'], seg=10, r2=0.015)

def lm_19(b, W, D):  # Laternenallee (shallow): four-storey apartment row with balconies and lanterns
    b.plinth(W, D, P['stone'])
    walls = [P['rose'], P['cream'], P['mblue']]
    for i, wall in enumerate(walls):
        x = -0.38 + i * 0.38
        h = 1.25 + 0.08 * (i % 2)
        b.vol(x, 0.05, 0, 0.37, 0.46, h, wall, bev=0.012)
        b.facade(x, 0.05, 0.37, 0.46, 'front', 0.06, 4, 0.29, 2, lit=0.3)
        b.facade(x, 0.05, 0.37, 0.46, 'back', 0.06, 4, 0.29, 2, lit=0.2)
        for f in (1, 2, 3):
            b.balcony(x, 0.05 - 0.23, f * 0.29 + 0.02, 0.26)
        b.cornice(x, 0.05, h, 0.37, 0.46)
        b.mansard(x, 0.05, h + 0.03, 0.37, 0.46, 0.18, P['slate'], inset=0.07)
        b.door(x, 0.05 - 0.23, w=0.08, h=0.15, steps=False)
    for x in (-0.57, 0.0, 0.57):
        b.lamp(x, -0.27, 0.5)

# ============================================================== upper middle: crimson
def lm_21(b, W, D):  # Sternwarte (narrow): observatory tower with a copper dome
    b.plinth(W, D, P['stone'])
    b.vol(0, -0.25, 0, 0.5, 0.42, 0.6, P['white'])
    b.facade(0, -0.25, 0.5, 0.42, 'front', 0.1, 2, 0.24, 2, lit=0.3)
    b.door(0, -0.46, canopy=P['navy'])
    b.cornice(0, -0.25, 0.58, 0.5, 0.42)
    b.hip(0, -0.25, 0.61, 0.5, 0.42, 0.14, P['slate'])
    b.cyl(0, 0.22, 0, 0.22, 1.35, P['white'], seg=20)
    for z in (0.45, 0.9):
        b.cyl(0, 0.22, z, 0.235, 0.03, P['stone2'], seg=20)
    for z in (0.15, 0.6, 1.05):
        for a in (math.pi * 1.5, math.pi * 0.5, 0.0, math.pi):
            b.window(math.cos(a) * 0.225, 0.22 + math.sin(a) * 0.225, z, 0.07, 0.16, (-math.sin(a), math.cos(a)), (math.cos(a), math.sin(a)), lit=a == 0)
    b.cyl(0, 0.22, 1.35, 0.26, 0.04, P['stone2'], seg=20)
    b.dome(0, 0.22, 1.39, 0.24, P['copper'], seg=20)
    b.box(0, 0.22 - 0.2, 1.42, 0.09, 0.16, 0.24, P['iron'])
    b.cyl(0, 0.22 - 0.3, 1.62, 0.04, 0.32, P['iron'], seg=10, axis='y')

def lm_23(b, W, D):  # Altstadtmarkt: merchants' gabled department store, four storeys
    b.plinth(W, D, P['stone'])
    b.vol(0, 0.1, 0, 1.08, 0.86, 1.3, P['beige'])
    b.box(0, -0.33 - 0.006, 0.02, 0.92, 0.014, 0.26, P['glass2'])
    b.door(0, -0.33, w=0.14, h=0.24, canopy=P['plum'])
    b.facade(0, 0.1, 1.08, 0.86, 'front', 0.38, 3, 0.28, 5, lit=0.35)
    b.facade(0, 0.1, 1.08, 0.86, 'back', 0.1, 4, 0.28, 5, lit=0.25)
    b.facade(0, 0.1, 1.08, 0.86, 'left', 0.1, 4, 0.28, 4)
    b.facade(0, 0.1, 1.08, 0.86, 'right', 0.1, 4, 0.28, 4)
    b.sign(0, -0.33, 0.31, 0.7, 0.06, P['plum'])
    b.cornice(0, 0.1, 1.28, 1.08, 0.86)
    # three stepped show gables on the front
    for x in (-0.36, 0.0, 0.36):
        b.box(x, -0.3, 1.31, 0.3, 0.06, 0.16, P['beige'])
        b.box(x, -0.3, 1.47, 0.2, 0.06, 0.1, P['beige'])
        b.box(x, -0.3, 1.57, 0.1, 0.06, 0.08, P['beige'])
        b.box(x, -0.335, 1.36, 0.08, 0.006, 0.12, P['glass'])
    b.gable(0, 0.13, 1.31, 1.08, 0.78, 0.34, P['roofred'], along='x')

def lm_24(b, W, D):  # Theaterplatz: theatre with portico, pediment and fly tower
    b.plinth(W, D, P['stone'])
    b.vol(0, 0.15, 0, 1.08, 0.78, 0.95, P['cream'])
    b.facade(0, 0.15, 1.08, 0.78, 'left', 0.12, 2, 0.36, 3, arch=True)
    b.facade(0, 0.15, 1.08, 0.78, 'right', 0.12, 2, 0.36, 3, arch=True)
    b.facade(0, 0.15, 1.08, 0.78, 'back', 0.12, 2, 0.36, 4, arch=True)
    b.box(0, -0.4, 0, 0.92, 0.3, 0.05, P['stone2'])  # steps
    b.box(0, -0.42, 0, 1.0, 0.24, 0.025, P['stone2'])
    for i in range(6):
        b.cyl(-0.38 + i * 0.152, -0.36, 0.05, 0.035, 0.6, P['white'], seg=12)
        b.box(-0.38 + i * 0.152, -0.36, 0.05, 0.08, 0.08, 0.025, P['stone'])
        b.box(-0.38 + i * 0.152, -0.36, 0.63, 0.08, 0.08, 0.025, P['stone'])
    for x in (-0.25, 0.0, 0.25):
        b.door(x, -0.24, w=0.1, h=0.26, c=P['dred'], steps=False)
    b.box(0, -0.33, 0.655, 0.98, 0.24, 0.07, P['white'])
    b.gable(0, -0.33, 0.725, 0.98, 0.24, 0.22, P['white'], along='x', over=0.0)
    b.cyl(0, -0.455, 0.82, 0.06, 0.012, P['gold'], seg=14, axis='y')
    b.sign(0, -0.45, 0.68, 0.5, 0.05, P['dred'], P['gold'])
    b.cornice(0, 0.15, 0.94, 1.08, 0.78)
    b.hip(0, 0.15, 0.97, 1.08, 0.78, 0.16, P['copper'])
    b.vol(0, 0.32, 0.95, 0.62, 0.4, 0.55, P['cream'])  # fly tower
    b.box(0, 0.32, 1.5, 0.66, 0.44, 0.03, P['stone2'])
    b.dome(0, 0.1, 1.08, 0.16, P['copper'], seg=14, sz=1.1)
    b.cyl(0, 0.1, 1.26, 0.012, 0.14, P['gold'], seg=6)

# ============================================================== expensive: gold, pine
def lm_26(b, W, D):  # Weidenufer: modern riverside luxury villa with a pool and willows
    b.plinth(W, D, P['lawn'])
    b.box(0.0, -0.36, 0.012, 0.7, 0.32, 0.03, P['stone'])
    b.box(0.0, -0.36, 0.042, 0.62, 0.24, 0.004, P['water'])  # pool
    b.vol(-0.05, 0.18, 0.012, 0.92, 0.6, 0.42, P['white'])
    b.box(-0.05, 0.18 - 0.306, 0.05, 0.8, 0.012, 0.3, P['glass3'])
    for x in (-0.3, -0.05, 0.2):
        b.box(x, 0.18 - 0.31, 0.05, 0.015, 0.016, 0.3, P['frame'])
    b.box(0.08, 0.2, 0.44, 0.78, 0.54, 0.34, P['beige'])
    b.box(0.08, 0.2 - 0.276, 0.48, 0.66, 0.012, 0.24, P['glass3'])
    b.box(0.08, 0.2 - 0.36, 0.43, 0.9, 0.2, 0.02, P['white'])  # cantilevered terrace
    b.box(0.08, 0.2 - 0.455, 0.45, 0.9, 0.01, 0.06, P['glass3'])
    b.box(0.08, 0.2, 0.78, 0.86, 0.62, 0.03, P['white'])
    b.box(-0.05, 0.18, 0.44, 0.96, 0.64, 0.02, P['white'])
    b.vol(-0.08, 0.24, 0.81, 0.56, 0.42, 0.32, P['white'])
    b.box(-0.08, 0.24 - 0.216, 0.84, 0.46, 0.012, 0.24, P['glass3'])
    b.box(-0.08, 0.24, 1.13, 0.66, 0.5, 0.03, P['wood'])
    b.box(0.3, 0.12, 0.81, 0.012, 0.3, 0.06, P['glass3'])
    b.cyl(0.3, 0.3, 0.81, 0.012, 0.18, P['iron'], seg=6)
    b.cyl(0.3, 0.3, 0.99, 0.08, 0.012, P['frame'], seg=10)
    for x in (-0.3, 0.35):
        b.cyl(x, -0.36, 0.05, 0.06, 0.012, P['white'], seg=10)
    b.tree(-0.43, -0.38, 0.95, 'willow', P['leaf2'])
    b.tree(0.42, 0.38, 1.0, 'willow', P['leaf2'])
    b.box(0.5, -0.36, 0.012, 0.05, 0.3, 0.06, P['leaf3'])

def lm_27(b, W, D):  # Kastanienhof: stately mansion with dormers, porch and chestnut trees
    b.plinth(W, D, P['path'])
    b.vol(0, 0.12, 0, 0.98, 0.66, 0.96, P['ochre'])
    b.allsides(0, 0.12, 0.98, 0.66, 0.1, 3, 0.29, 5, 3, lit=0.35, skip_mid_ground=True)
    for s in (-1, 1):
        b.vol(s * 0.36, -0.12, 0, 0.26, 0.16, 1.05, P['ochre'], bev=0.01)
    b.box(0, -0.25, 0, 0.4, 0.2, 0.03, P['stone2'])
    for x in (-0.15, -0.05, 0.05, 0.15):
        b.cyl(x, -0.32, 0.03, 0.02, 0.32, P['white'], seg=10)
    b.box(0, -0.29, 0.35, 0.44, 0.16, 0.04, P['white'])
    b.balcony(0, -0.21, 0.39, 0.36, P['white'])
    b.door(0, -0.21, w=0.12, h=0.22, steps=False)
    b.cornice(0, 0.12, 0.95, 0.98, 0.66)
    b.hip(0, 0.12, 0.98, 0.98, 0.66, 0.36, P['slate'])
    for x in (-0.26, 0.0, 0.26):
        b.box(x, -0.12, 1.02, 0.12, 0.1, 0.14, P['white'])
        b.gable(x, -0.12, 1.16, 0.12, 0.1, 0.07, P['slate'], along='y', over=0.015)
        b.box(x, -0.172, 1.04, 0.07, 0.006, 0.09, P['glass'])
    for x in (-0.32, 0.32):
        b.chimney(x, 0.2, 1.1, 0.35)
    b.tree(-0.42, -0.42, 1.05, 'round', P['leaf3'])
    b.tree(0.4, -0.42, 1.05, 'round', P['leaf3'])

def lm_29(b, W, D):  # Brückenplatz (shallow): elegant shopping arcade with a glass barrel roof
    b.plinth(W, D, P['stone'])
    b.vol(0, 0.04, 0, 1.12, 0.48, 1.0, P['cream'])
    b.box(0, 0.04 - 0.246, 0.02, 1.0, 0.014, 0.3, P['glass3'])
    for x in (-0.4, -0.2, 0.0, 0.2, 0.4):
        b.box(x, 0.04 - 0.25, 0.02, 0.02, 0.02, 0.3, P['frame'])
    b.box(0, 0.04 - 0.3, 0.33, 1.08, 0.12, 0.025, P['plum'])
    b.facade(0, 0.04, 1.12, 0.48, 'front', 0.4, 2, 0.28, 5, ww=0.08, wh=0.16, arch=True, lit=0.4)
    b.facade(0, 0.04, 1.12, 0.48, 'back', 0.1, 3, 0.29, 5)
    b.sign(0, 0.04 - 0.24, 0.92, 0.6, 0.06, P['plum'], P['gold'])
    b.cornice(0, 0.04, 0.99, 1.12, 0.48)
    b.cyl(0, 0.04, 1.02, 0.22, 1.1, P['glass3'], seg=16, axis='x')
    for x in (-0.5, -0.25, 0.0, 0.25, 0.5):
        b.cyl(x, 0.04, 1.02, 0.225, 0.02, P['frame'], seg=16, axis='x')
    for v in b.bm.verts:
        v.co.z = max(v.co.z, 0.0)
    for s in (-1, 1):
        b.vol(s * 0.5, 0.04, 1.0, 0.16, 0.16, 0.5, P['cream'], bev=0.01)
        b.dome(s * 0.5, 0.04, 1.5, 0.1, P['copper'], seg=12, sz=1.4)

def lm_31(b, W, D):  # Schlosspark (narrow): little castle with a keep and a round tower
    b.plinth(W, D, P['lawn'])
    b.vol(0, 0.12, 0, 0.5, 0.7, 1.25, P['stone'])
    b.allsides(0, 0.12, 0.5, 0.7, 0.12, 4, 0.28, 2, 3, arch=True, lit=0.25)
    b.box(0, 0.12, 1.25, 0.56, 0.76, 0.04, P['stone2'])
    for x in (-0.24, -0.08, 0.08, 0.24):
        for y in (-0.24, 0.48):
            b.box(x, y, 1.29, 0.07, 0.06, 0.08, P['stone'])
    for y in (-0.06, 0.12, 0.3):
        for x in (-0.25, 0.25):
            b.box(x, y, 1.29, 0.06, 0.07, 0.08, P['stone'])
    b.cyl(0.0, -0.4, 0, 0.16, 1.75, P['stone'], seg=16)
    for z in (0.3, 0.75, 1.2):
        b.window(0, -0.565, z, 0.06, 0.14, (1, 0), (0, -1), lit=z > 1, arch=True)
    b.cyl(0.0, -0.4, 1.75, 0.19, 0.06, P['stone2'], seg=16)
    b.cyl(0.0, -0.4, 1.81, 0.19, 0.55, P['navy'], seg=16, r2=0.0)
    b.box(0.0, -0.4, 2.36, 0.006, 0.006, 0.12, P['iron'])
    b.box(0.04, -0.4, 2.42, 0.08, 0.004, 0.05, P['red'])
    b.box(0, 0.47, 0, 0.16, 0.012, 0.26, P['dwood'])

def lm_32(b, W, D):  # Orangerie: palm-house gallery with a central glass dome
    b.plinth(W, D, P['path'])
    b.vol(0, 0.1, 0.012, 1.1, 0.6, 0.62, P['white'])
    b.box(0, 0.1 - 0.306, 0.05, 1.0, 0.012, 0.5, P['glass3'])
    b.box(0, 0.1 + 0.306, 0.05, 1.0, 0.012, 0.5, P['glass3'])
    for x in (-0.45, -0.3, -0.15, 0.0, 0.15, 0.3, 0.45):
        b.box(x, 0.1 - 0.31, 0.05, 0.02, 0.02, 0.5, P['frame'])
        b.box(x, 0.1 + 0.31, 0.05, 0.02, 0.02, 0.5, P['frame'])
    b.cornice(0, 0.1, 0.62, 1.1, 0.6, P['white'])
    b.cyl(0, 0.1, 0.65, 0.27, 1.1, P['glass3'], seg=16, axis='x')
    b.cyl(0, 0.1, 0.65, 0.3, 0.3, P['glass3'], seg=16)
    b.dome(0, 0.1, 0.95, 0.3, P['glass3'], seg=16, sz=1.2)
    b.cyl(0, 0.1, 1.31, 0.06, 0.12, P['white'], seg=10)
    b.dome(0, 0.1, 1.43, 0.06, P['gold'], seg=10)
    for v in b.bm.verts:
        v.co.z = max(v.co.z, 0.0)
    b.door(0, -0.2, w=0.14, h=0.26, c=P['glass'], canopy=P['white'], steps=True)
    for x in (-0.42, -0.2, 0.2, 0.42):
        b.cyl(x, -0.42, 0.012, 0.05, 0.08, P['terracotta'], seg=10)
        b.cyl(x, -0.42, 0.09, 0.012, 0.18, P['wood'], seg=6)
        b.ball(x, -0.42, 0.33, 0.09, P['leaf'], seg=8)
        b.ball(x + 0.04, -0.46, 0.33, 0.02, P['orange'], seg=6)

def lm_34(b, W, D):  # Rathausplatz: grand town hall with a tall clock tower
    b.plinth(W, D, P['stone'])
    b.vol(0, 0.16, 0, 1.12, 0.74, 1.05, P['beige'])
    b.allsides(0, 0.16, 1.12, 0.74, 0.1, 3, 0.3, 6, 4, arch=True, lit=0.35)
    b.cornice(0, 0.16, 1.04, 1.12, 0.74)
    b.hip(0, 0.16, 1.07, 1.12, 0.74, 0.3, P['slate'])
    b.vol(0, -0.25, 0, 0.36, 0.3, 2.3, P['beige'])
    for z in (0.7, 1.45):
        b.cornice(0, -0.25, z, 0.36, 0.3, P['stone2'], t=0.025, o=0.015)
    b.door(0, -0.4, w=0.14, h=0.28, canopy=None)
    b.balcony(0, -0.4, 0.56, 0.3, P['white'])
    for z in (0.85, 1.1):
        b.window(0, -0.4, z, 0.08, 0.14, (1, 0), (0, -1), lit=True, arch=True)
    for side, (fx, fy) in (('front', (0, -0.4)), ('back', (0, -0.1))):
        b.cyl(fx, fy + (-0.01 if side == 'front' else 0.01), 1.7, 0.12, 0.015, P['white'], seg=20, axis='y')
        b.cyl(fx, fy + (-0.018 if side == 'front' else 0.018), 1.7, 0.13, 0.008, P['gold'], seg=20, axis='y')
    b.box(0, -0.25, 1.88, 0.42, 0.36, 0.035, P['stone2'])
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(sx * 0.16, -0.25 + sy * 0.13, 1.91, 0.05, 0.05, 0.25, P['beige'])
    b.box(0, -0.25, 2.16, 0.42, 0.36, 0.035, P['stone2'])
    b.pyramid(0, -0.25, 2.2, 0.4, 0.34, 0.6, P['copper'])
    b.cyl(0, -0.25, 2.8, 0.012, 0.2, P['gold'], seg=6)
    b.ball(0, -0.25, 3.0, 0.03, P['gold'], seg=8)

# ============================================================== top: night
def lm_37(b, W, D):  # Kronenallee: luxury office tower, setbacks and a golden crown
    b.plinth(W, D, P['stone'])
    def band(x, y, z0, w, d, h, glass, frame=P['frame'], fh=0.16):
        n = max(2, round(h / fh))
        fh = h / n
        for k in range(n):
            b.box(x, y, z0 + k * fh, w, d, fh * 0.7, glass)
            b.box(x, y, z0 + k * fh + fh * 0.7, w + 0.016, d + 0.016, fh * 0.3, frame)
    b.vol(0, 0.08, 0, 1.0, 0.86, 0.3, P['stone'])
    b.box(0, 0.08 - 0.436, 0.02, 0.8, 0.012, 0.22, P['glass3'])
    b.box(0, -0.42, 0.24, 0.5, 0.16, 0.03, P['gold'])
    b.door(0, -0.35, w=0.16, h=0.2, c=P['glass'], steps=True)
    band(0, 0.1, 0.3, 0.86, 0.72, 1.6, P['glass2'])
    for x in (-0.43, 0.43):
        b.box(x, 0.1, 0.3, 0.05, 0.74, 1.6, P['frame'])
    band(0, 0.12, 1.9, 0.66, 0.56, 0.9, P['glass3'])
    band(0, 0.14, 2.8, 0.46, 0.4, 0.5, P['glass2'])
    b.box(0, 0.14, 3.3, 0.5, 0.44, 0.04, P['gold'])
    for k in range(8):
        a = k / 8 * math.tau
        b.cyl(math.cos(a) * 0.17, 0.14 + math.sin(a) * 0.15, 3.34, 0.025, 0.22, P['gold'], seg=6, r2=0.0)
    b.cyl(0, 0.14, 3.34, 0.12, 0.12, P['gold'], seg=12)
    b.cyl(0, 0.14, 3.46, 0.012, 0.25, P['gold'], seg=6)
    b.ball(0, 0.14, 3.72, 0.035, P['red'], seg=8)

def lm_39(b, W, D):  # Goldene Terrasse (shallow): slender landmark tower with golden terraces
    b.plinth(W, D, P['stone'])
    b.vol(0, 0.04, 0, 1.14, 0.5, 0.36, P['white'])
    b.box(0, 0.04 - 0.256, 0.02, 0.96, 0.012, 0.28, P['glass3'])
    b.box(0, -0.26, 0.3, 0.6, 0.12, 0.03, P['gold'])
    b.sign(0, -0.21, 0.37, 0.4, 0.06, P['navy'], P['gold'])
    z = 0.36
    w = 0.62
    for k in range(7):
        h = 0.48 - k * 0.02
        b.vol(0, 0.04, z, w, 0.44, h, P['glass2'], bev=0.04)
        for f in range(3):
            b.box(0, 0.04, z + f * h / 3 + h / 3 - 0.02, w + 0.02, 0.46, 0.02, P['frame'])
        b.box(0, 0.04, z + h, w + 0.14, 0.5, 0.025, P['gold'])
        b.box(0, 0.04 - 0.25, z + h + 0.025, w + 0.14, 0.006, 0.04, P['glass3'])
        if k % 2 == 0:
            b.tree(-(w / 2 + 0.03), -0.18, 0.28, 'round', P['leaf2'])
        z += h + 0.025
        w *= 0.93
    b.cyl(0, 0.04, z, 0.14, 0.16, P['gold'], seg=12, r2=0.05)
    b.cyl(0, 0.04, z + 0.16, 0.012, 0.45, P['gold'], seg=6)
    b.ball(0, 0.04, z + 0.62, 0.035, P['red'], seg=8)

# ============================================================== stations
def tracks(b, y, W, n=2, gap=0.2):
    for t in range(n):
        yy = y + (t - (n - 1) / 2) * gap
        b.box(0, yy, 0.012, W, 0.13, 0.012, P['stone2'])
        for k in range(int(W / 0.07)):
            b.box(-W / 2 + 0.035 + k * 0.07, yy, 0.024, 0.02, 0.12, 0.01, P['sleeper'])
        for s in (-1, 1):
            b.box(0, yy + s * 0.04, 0.034, W, 0.012, 0.014, P['rail'])

def train(b, x, y, n, c, c2=None, s=1.0):
    c2 = c2 or P['white']
    L = 0.36 * s
    for i in range(n):
        xx = x + (i - (n - 1) / 2) * (L + 0.02)
        b.vol(xx, y, 0.055, L, 0.12 * s, 0.13 * s, c, bev=0.02)
        b.box(xx, y, 0.055 + 0.13 * s, L - 0.02, 0.1 * s, 0.02, P['concrete'])
        b.box(xx, y - 0.061 * s, 0.11, L * 0.8, 0.004, 0.04 * s, P['glass'])
        b.box(xx, y + 0.061 * s, 0.11, L * 0.8, 0.004, 0.04 * s, P['glass'])
        b.box(xx, y - 0.062 * s, 0.075, L, 0.004, 0.012, c2)
    fx = x + (n - 1) / 2 * (L + 0.02) + L / 2
    b.box(fx + 0.01, y, 0.07, 0.03, 0.1 * s, 0.09 * s, c)
    b.box(fx + 0.02, y, 0.12, 0.006, 0.08 * s, 0.04, P['glass'])

def clock(b, x, y, z, r, nrm=(0, -1)):
    b.cyl(x, y + nrm[1] * 0.006, z, r + 0.015, 0.012, P['gold'], seg=20, axis='y')
    b.cyl(x, y + nrm[1] * 0.012, z, r, 0.008, P['white'], seg=20, axis='y')
    b.box(x, y + nrm[1] * 0.018, z, 0.008, 0.004, r * 0.8, P['black'])
    b.box(x + r * 0.25, y + nrm[1] * 0.018, z + r * 0.1, r * 0.55, 0.004, 0.008, P['black'])

def lm_5(b, W, D):  # Nordtor Bahnhof: brick hall with a clock tower, canopy and a red train
    b.plinth(W, D, P['platform'])
    tracks(b, -0.33, W)
    train(b, 0.08, -0.33, 2, P['train1'])
    b.box(0, -0.12, 0.012, W, 0.16, 0.06, P['platform'])
    b.box(0, -0.2, 0.072, W, 0.01, 0.01, P['yellow'])
    for x in (-0.45, -0.15, 0.15, 0.45):
        b.cyl(x, -0.12, 0.07, 0.014, 0.36, P['iron'], seg=6)
    b.box(0, -0.2, 0.43, W, 0.36, 0.025, P['slate'])
    b.vol(-0.12, 0.3, 0, 0.88, 0.5, 0.8, P['brickred'])
    b.facade(-0.12, 0.3, 0.88, 0.5, 'front', 0.1, 2, 0.3, 4, arch=True, lit=0.4)
    b.facade(-0.12, 0.3, 0.88, 0.5, 'back', 0.1, 2, 0.3, 4, arch=True, lit=0.3)
    b.cornice(-0.12, 0.3, 0.79, 0.88, 0.5)
    b.gable(-0.12, 0.3, 0.82, 0.88, 0.5, 0.26, P['slate'], along='x')
    b.vol(0.42, 0.3, 0, 0.28, 0.28, 1.65, P['brickred'])
    b.cornice(0.42, 0.3, 1.2, 0.28, 0.28, P['stone'])
    for side in ('front', 'back', 'left', 'right'):
        b.facade(0.42, 0.3, 0.28, 0.28, side, 0.25, 3, 0.3, 1, ww=0.06, wh=0.12, arch=True)
    clock(b, 0.42, 0.16, 1.38, 0.1)
    clock(b, 0.42, 0.44, 1.38, 0.1, (0, 1))
    b.box(0.42, 0.3, 1.65, 0.32, 0.32, 0.03, P['stone'])
    b.pyramid(0.42, 0.3, 1.68, 0.3, 0.3, 0.36, P['copper'])
    b.sign(-0.12, 0.05, 0.62, 0.6, 0.08, P['navy'], P['white'])

def lm_15(b, W, D):  # Ostufer Halt: timber halt with a long canopy, signal and a blue tram train
    b.plinth(W, D, P['lawn'])
    tracks(b, -0.35, W)
    train(b, -0.05, -0.35, 3, P['train2'], P['yellow'], s=0.95)
    b.box(0, -0.1, 0.012, W, 0.24, 0.06, P['platform'])
    b.box(0, -0.22, 0.072, W, 0.01, 0.01, P['yellow'])
    b.vol(-0.1, 0.0, 0.07, 0.52, 0.18, 0.4, P['sage'], bev=0.012)
    b.facade(-0.1, 0.0, 0.52, 0.18, 'front', 0.15, 1, 0.3, 3, lit=0.4)
    b.door(0.12, -0.09, w=0.07, h=0.16, steps=False)
    for x in (-0.5, -0.2, 0.1, 0.4):
        b.box(x, -0.18, 0.07, 0.025, 0.025, 0.5, P['wood'])
    b.gable(-0.02, -0.1, 0.57, W - 0.02, 0.36, 0.14, P['red'], along='x', over=0.01)
    b.box(0.25, -0.18, 0.4, 0.3, 0.02, 0.07, P['white'])
    b.box(0.25, -0.191, 0.405, 0.27, 0.004, 0.06, P['navy'])
    clock(b, -0.35, -0.19, 0.44, 0.05)
    # signal and a small goods shed
    b.box(0.52, 0.1, 0.012, 0.03, 0.03, 0.9, P['iron'])
    b.box(0.52, 0.08, 0.8, 0.07, 0.03, 0.16, P['black'])
    b.cyl(0.52, 0.064, 0.9, 0.022, 0.006, P['red'], seg=10, axis='y')
    b.cyl(0.52, 0.064, 0.84, 0.022, 0.006, P['green'], seg=10, axis='y')
    b.vol(0.25, 0.38, 0.012, 0.5, 0.34, 0.36, P['wood'], bev=0.01)
    b.gable(0.25, 0.38, 0.37, 0.5, 0.34, 0.16, P['slate'], along='x')
    b.tree(-0.42, 0.38, 1.2, 'cone', P['leaf3'])

def lm_25(b, W, D):  # Südmarkt Bahnhof: grand glass train shed with a stone front and a gold express
    b.plinth(W, D, P['platform'])
    tracks(b, -0.08, W, n=2, gap=0.26)
    train(b, 0.0, -0.21, 3, P['train3'], P['navy'])
    b.box(0, 0.06, 0.012, W, 0.08, 0.06, P['platform'])
    b.cyl(0, -0.08, 0.0, 0.5, W, P['glass3'], seg=20, axis='x')
    for x in (-0.55, -0.3, -0.05, 0.2, 0.45):
        b.cyl(x, -0.08, 0.0, 0.505, 0.025, P['iron'], seg=20, axis='x')
    for v in b.bm.verts:
        v.co.z = max(v.co.z, 0.0)
    b.vol(0, 0.38, 0, W, 0.38, 1.0, P['stone'])
    b.facade(0, 0.38, W, 0.38, 'back', 0.1, 3, 0.3, 5, arch=True, lit=0.4)
    b.cornice(0, 0.38, 0.99, W, 0.38)
    b.box(0, 0.38, 1.02, 0.5, 0.3, 0.3, P['stone'])
    clock(b, 0, 0.53, 1.18, 0.11, (0, 1))
    clock(b, 0, 0.23, 1.18, 0.11)
    b.gable(0, 0.38, 1.32, 0.5, 0.3, 0.16, P['copper'], along='y', over=0.02)
    b.sign(0, 0.57 + 0.03, 0.82, 0.7, 0.08, P['navy'], P['gold']) if False else b.box(0, 0.575, 0.82, 0.7, 0.012, 0.08, P['navy'])
    b.box(0, 0.19, 0.62, 0.7, 0.012, 0.08, P['navy'])

def lm_35(b, W, D):  # Westhafen Bahnhof: modern station, tall tower with a light sign, green train
    b.plinth(W, D, P['concrete'])
    tracks(b, -0.33, W)
    train(b, -0.1, -0.33, 2, P['green'], P['white'])
    b.box(0, -0.12, 0.012, W, 0.16, 0.06, P['platform'])
    b.box(0, -0.2, 0.072, W, 0.01, 0.01, P['yellow'])
    for x in (-0.45, -0.05, 0.35):
        b.box(x, -0.12, 0.07, 0.03, 0.03, 0.34, P['white'])
    vs = b.box(0, -0.22, 0.41, W, 0.42, 0.03, P['white'])
    b.vol(-0.15, 0.32, 0, 0.86, 0.48, 0.62, P['white'])
    b.box(-0.15, 0.32 - 0.246, 0.04, 0.76, 0.012, 0.5, P['glass3'])
    b.box(-0.15, 0.32 + 0.246, 0.04, 0.76, 0.012, 0.5, P['glass3'])
    b.box(-0.15, 0.32, 0.62, 0.9, 0.52, 0.03, P['concrete'])
    b.vol(0.42, 0.32, 0, 0.26, 0.3, 2.0, P['concrete'])
    for side in ('front', 'back'):
        b.facade(0.42, 0.32, 0.26, 0.3, side, 0.2, 6, 0.28, 1, ww=0.12, wh=0.14, lit=0.4)
    b.box(0.42, 0.165, 1.75, 0.2, 0.012, 0.16, P['navy'])
    b.box(0.42, 0.158, 1.79, 0.16, 0.004, 0.08, P['warm'])
    clock(b, 0.42, 0.16, 1.56, 0.08)
    b.box(0.42, 0.32, 2.0, 0.3, 0.34, 0.03, P['white'])
    b.cyl(0.42, 0.32, 2.03, 0.012, 0.3, P['iron'], seg=6)
    b.ball(0.42, 0.32, 2.34, 0.025, P['red'], seg=6)

# ============================================================== utilities
def lm_12(b, W, D):  # Stadtwerke Strom: turbine hall, two tall chimneys, transformer yard, pylon
    b.plinth(W, D, P['concrete'])
    b.vol(-0.1, 0.18, 0, 0.92, 0.62, 0.72, P['brickred'])
    b.allsides(-0.1, 0.18, 0.92, 0.62, 0.25, 1, 0.4, 5, 3, ww=0.09, wh=0.3, arch=True, lit=0.6)
    b.cornice(-0.1, 0.18, 0.71, 0.92, 0.62, P['stone'])
    for k in range(4):
        b.gable(-0.42 + k * 0.215, 0.18, 0.74, 0.215, 0.62, 0.14, P['slate'], along='y', over=0.0)
    b.sign(-0.1, -0.13, 0.5, 0.5, 0.06, P['yellow'], P['black'])
    for x in (-0.3, 0.08):
        b.cyl(x, 0.3, 0.88, 0.08, 1.3, P['brickred'], seg=12, r2=0.06)
        b.cyl(x, 0.3, 2.0, 0.07, 0.06, P['white'], seg=12)
        b.cyl(x, 0.3, 2.06, 0.065, 0.04, P['brickred'], seg=12)
        b.ball(x + 0.04, 0.3, 2.25, 0.08, P['white'], seg=8)
    # transformer yard with a fence
    for i in range(3):
        b.box(-0.35 + i * 0.22, -0.4, 0.012, 0.14, 0.14, 0.16, P['concrete'])
        for k in range(3):
            b.cyl(-0.35 + i * 0.22 + (k - 1) * 0.04, -0.4, 0.17, 0.012, 0.1, P['white'], seg=6)
    b.box(-0.13, -0.52, 0.012, 0.8, 0.008, 0.12, P['iron'])
    # pylon
    px, py = 0.42, -0.3
    for sx in (-1, 1):
        for sy in (-1, 1):
            vs = b.box(px + sx * 0.06, py + sy * 0.06, 0.012, 0.02, 0.02, 1.2, P['iron'])
            for v in vs:
                t = v.co.z / 1.2
                v.co.x -= sx * 0.05 * t
                v.co.y -= sy * 0.05 * t
    for z in (0.75, 1.0):
        b.box(px, py, z, 0.34, 0.02, 0.02, P['iron'])
    b.box(px, py, 1.2, 0.04, 0.04, 0.08, P['iron'])

def lm_28(b, W, D):  # Wasserwerk: water tower on a brick shaft, pump house and settling tanks
    b.plinth(W, D, P['lawn'])
    tx, ty = 0.3, 0.2
    b.cyl(tx, ty, 0, 0.16, 1.15, P['brickred'], seg=16)
    for z in (0.4, 0.8):
        b.window(tx, ty - 0.16, z, 0.05, 0.12, (1, 0), (0, -1), lit=z > 0.5, arch=True)
    b.cyl(tx, ty, 1.15, 0.3, 0.06, P['stone'], seg=20)
    b.cyl(tx, ty, 1.21, 0.28, 0.36, P['mblue'], seg=20)
    for k in range(10):
        a = k / 10 * math.tau
        b.box(tx + math.cos(a) * 0.282, ty + math.sin(a) * 0.282, 1.21, 0.02, 0.02, 0.36, P['frame'])
    b.cyl(tx, ty, 1.57, 0.31, 0.04, P['stone'], seg=20)
    b.cyl(tx, ty, 1.61, 0.3, 0.3, P['copper'], seg=20, r2=0.04)
    b.cyl(tx, ty, 1.91, 0.04, 0.1, P['copper'], seg=8)
    b.vol(-0.3, 0.2, 0, 0.5, 0.5, 0.55, P['stone'])
    b.allsides(-0.3, 0.2, 0.5, 0.5, 0.12, 1, 0.3, 2, 2, arch=True, lit=0.3)
    b.door(-0.3, -0.05, w=0.1, h=0.2)
    b.gable(-0.3, 0.2, 0.55, 0.5, 0.5, 0.24, P['roofred'], along='x')
    for x in (-0.3, 0.15):
        b.cyl(x, -0.38, 0.012, 0.17, 0.08, P['concrete'], seg=18)
        b.cyl(x, -0.38, 0.092, 0.15, 0.004, P['water'], seg=18)
    b.cyl(-0.07, -0.38, 0.05, 0.015, 0.3, P['iron'], seg=6, axis='x')

LANDMARKS = {int(k[3:]): v for k, v in globals().items() if k.startswith('lm_')}

def footprint(i):
    k = i % 10
    return NARROW if k == 1 else SHALLOW if k == 9 else FULL

# ============================================================== houses & hotel
# house lot on the colour bar: up to 4 side by side across the space -> 0.3 wide, 0.38 deep (board
# units before the board scale). Real proportions: storeys ~0.17, pitched roofs with eaves, fascia,
# gutters and a ridge, framed windows with mullions and sills (shutters on the cottage), a panelled
# door with a step and lamp, a stone foundation, small front garden details.
HW, HD = 0.28, 0.46  # big houses: they stand on their own strip in front of the street landmark
ST = 0.22  # storey

def hwin(d, px, py, z, ww, wh, ax, nrm, lit=False, shutters=None, frame=None):
    """framed window with a cross mullion and a sill (+ optional shutters)"""
    fx, fy = ax
    nx, ny = nrm
    frame = frame or P['frame']
    lw = lambda a: a if fx else 0.01
    ld = lambda a: a if fy else 0.01
    d.box(px + nx * 0.004, py + ny * 0.004, z - 0.008, lw(ww + 0.018), ld(ww + 0.018), wh + 0.016, frame)
    d.box(px + nx * 0.008, py + ny * 0.008, z, lw(ww), ld(ww), wh, P['warm'] if lit else P['glass'])
    d.box(px + nx * 0.011, py + ny * 0.011, z, lw(0.006), ld(0.006), wh, frame)
    d.box(px + nx * 0.011, py + ny * 0.011, z + wh * 0.58, lw(ww), ld(ww), 0.006, frame)
    d.box(px + nx * 0.014, py + ny * 0.014, z - 0.016, (ww + 0.03) if fx else 0.026, (ww + 0.03) if fy else 0.026, 0.008, P['stone'])
    if shutters:
        for s in (-1, 1):
            o = s * (ww / 2 + 0.02)
            d.box(px + fx * o + nx * 0.006, py + fy * o + ny * 0.006, z - 0.004, lw(0.022), ld(0.022), wh + 0.008, shutters)

def hdoor(d, x, yf, w=0.06, h=0.12, c=None, lamp=True):
    d.box(x, yf - 0.004, 0.02, w + 0.02, 0.008, h + 0.012, P['frame'])
    d.box(x, yf - 0.008, 0.02, w, 0.008, h, c or P['dwood'])
    d.box(x, yf - 0.012, 0.02 + h * 0.62, w * 0.6, 0.004, h * 0.22, P['glass2'])
    d.ball(x + w * 0.3, yf - 0.013, 0.02 + h * 0.45, 0.005, P['gold'], seg=6)
    d.box(x, yf - 0.03, 0, w + 0.05, 0.05, 0.02, P['stone2'])  # step
    if lamp:
        d.box(x + w / 2 + 0.02, yf - 0.012, 0.02 + h * 0.7, 0.014, 0.014, 0.022, P['warm'])

def eaves(d, x, y, z, w, d_, along, over):
    """fascia boards and a gutter along both eaves of a gable roof running along `along`"""
    if along == 'y':
        for s in (-1, 1):
            d.box(x + s * (w / 2 + over), y, z - 0.012, 0.01, d_ + 2 * over, 0.02, P['frame'])
            d.cyl(x + s * (w / 2 + over + 0.008), y, z - 0.012, 0.007, d_ + 2 * over, P['iron'], seg=6, axis='y')
    else:
        for s in (-1, 1):
            d.box(x, y + s * (d_ / 2 + over), z - 0.012, w + 2 * over, 0.01, 0.02, P['frame'])
            d.cyl(x, y + s * (d_ / 2 + over + 0.008), z - 0.012, 0.007, w + 2 * over, P['iron'], seg=6, axis='x')

def foundation(w, x, y, ww, dd):
    w.box(x, y, 0, ww + 0.012, dd + 0.012, 0.025, P['stone2'])

def house_cottage(w, d):
    # one and a half storeys under a steep tiled gable (ridge front to back), shutters, chimney, hedge
    W, D, H = HW - 0.02, HD - 0.08, 0.36
    y0 = 0.02
    foundation(d, 0, y0, W, D)
    w.vol(0, y0, 0.025, W, D, H - 0.025, P['white'], bev=0.006)
    d.gable(0, y0, H, W, D, 0.26, P['roofred'], along='y', over=0.022)
    d.box(0, y0, H + 0.256, 0.02, D + 0.05, 0.012, P['droof'])  # ridge cap
    eaves(d, 0, y0, H, W, D, 'y', 0.022)
    yf = y0 - D / 2
    hdoor(d, 0.07, yf, w=0.055, h=0.13)
    hwin(d, -0.065, yf, 0.09, 0.06, 0.07, (1, 0), (0, -1), lit=True, shutters=P['green'])
    # gable window in the attic, front and back
    hwin(d, 0, yf, H + 0.04, 0.045, 0.055, (1, 0), (0, -1), lit=False)
    hwin(d, 0, y0 + D / 2, H + 0.04, 0.045, 0.055, (-1, 0), (0, 1))
    for side in ('left', 'right'):
        (cx, cy), ax, nrm = d._face(side, 0, y0, W, D)
        for o in (-0.06, 0.06):
            hwin(d, cx + ax[0] * o, cy + ax[1] * o, 0.09, 0.05, 0.07, ax, nrm, shutters=P['green'])
    d.chimney(-0.07, y0 + 0.07, H + 0.04, 0.22, P['brickred'])
    # little front garden: hedge corners and a flower box
    for x in (-0.12, 0.12):
        d.box(x, yf - 0.05, 0, 0.05, 0.035, 0.04, P['leaf3'])
    d.box(-0.065, yf - 0.015, 0.07, 0.07, 0.016, 0.014, P['wood'])
    for k in range(4):
        d.ball(-0.09 + k * 0.016, yf - 0.015, 0.088, 0.008, P['pink'] if k % 2 else P['yellow'], seg=5)

def house_town(w, d):
    # narrow three-storey town house: rendered walls, string courses, slate mansard with dormers
    W, D = HW - 0.03, HD - 0.06
    y0 = 0.01
    H = 0.025 + 3 * ST
    foundation(d, 0, y0, W, D)
    w.vol(0, y0, 0.025, W, D, H - 0.025, P['white'], bev=0.006)
    yf = y0 - D / 2
    # ground floor: door with fanlight and a shop-style window
    hdoor(d, -0.07, yf, w=0.06, h=0.13, c=P['navy'])
    hwin(d, 0.05, yf, 0.06, 0.11, 0.09, (1, 0), (0, -1), lit=True)
    for f in (1, 2):
        z = 0.025 + f * ST + 0.04
        d.box(0, yf - 0.004, 0.025 + f * ST, W + 0.006, 0.01, 0.012, P['stone'])  # string course
        for x in (-0.075, 0.075):
            hwin(d, x, yf, z, 0.05, 0.085, (1, 0), (0, -1), lit=(f + (x > 0)) % 3 == 0)
    # little iron balcony on the first floor
    d.box(0.075, yf - 0.025, 0.025 + ST + 0.035, 0.08, 0.05, 0.008, P['stone'])
    d.box(0.075, yf - 0.048, 0.025 + ST + 0.043, 0.08, 0.004, 0.04, P['iron'])
    for f in range(3):
        z = 0.025 + f * ST + 0.045
        hwin(d, 0, y0 + D / 2, z, 0.05, 0.08, (-1, 0), (0, 1))
        for side in ('left', 'right'):
            (cx, cy), ax, nrm = d._face(side, 0, y0, W, D)
            hwin(d, cx, cy, z, 0.045, 0.08, ax, nrm, lit=f == 1 and side == 'left')
    d.cornice(0, y0, H, W, D, t=0.02, o=0.012)
    d.mansard(0, y0, H + 0.02, W, D, 0.13, P['slate'], inset=0.05)
    # dormers on the front and a chimney stack
    for x in (-0.06, 0.06):
        d.box(x, yf + 0.04, H + 0.03, 0.06, 0.05, 0.08, P['frame'])
        d.box(x, yf + 0.014, H + 0.045, 0.036, 0.004, 0.05, P['glass'])
        d.gable(x, yf + 0.04, H + 0.11, 0.06, 0.05, 0.035, P['slate'], along='y', over=0.008)
    d.chimney(0.09, y0 + 0.08, H + 0.08, 0.13, P['brickred'])

def house_villa(w, d):
    # two-storey villa: hipped roof with deep eaves, columned porch carrying a balcony, bay window
    W, D = HW - 0.01, HD - 0.1
    y0 = 0.04
    H = 0.025 + 2 * ST + 0.02
    foundation(d, 0, y0, W, D)
    w.vol(0, y0, 0.025, W, D, H - 0.025, P['white'], bev=0.008)
    d.cornice(0, y0, H, W, D, t=0.016, o=0.01)
    d.hip(0, y0, H + 0.016, W, D, 0.15, P['slate'], over=0.035)
    eaves(d, 0, y0, H + 0.016, W, D, 'x', 0.035)
    yf = y0 - D / 2
    # porch: steps, two columns, a flat roof that is the balcony above
    d.box(0, yf - 0.035, 0, 0.13, 0.07, 0.025, P['stone'])
    for x in (-0.05, 0.05):
        d.cyl(x, yf - 0.06, 0.025, 0.008, ST, P['frame'], seg=8)
    d.box(0, yf - 0.035, 0.025 + ST, 0.14, 0.08, 0.014, P['frame'])
    d.box(0, yf - 0.073, 0.039 + ST, 0.14, 0.006, 0.006, P['frame'])  # balustrade rail
    for k in range(7):
        d.box(-0.06 + k * 0.02, yf - 0.073, 0.039 + ST, 0.006, 0.006, 0.03, P['frame'])
    d.box(0, yf - 0.073, 0.069 + ST, 0.14, 0.008, 0.006, P['frame'])
    hdoor(d, 0, yf, w=0.065, h=0.13, lamp=False)
    hwin(d, 0, yf, 0.025 + ST + 0.04, 0.06, 0.1, (1, 0), (0, -1), lit=True)  # balcony door
    for x in (-0.105, 0.105):
        hwin(d, x, yf, 0.07, 0.045, 0.09, (1, 0), (0, -1))
        hwin(d, x, yf, 0.025 + ST + 0.045, 0.045, 0.085, (1, 0), (0, -1), lit=x > 0)
    # bay window on the right side
    (cx, cy), ax, nrm = d._face('right', 0, y0, W, D)
    d.box(cx + 0.02, cy, 0.025, 0.04, 0.12, 0.13, P['frame'])
    d.box(cx + 0.041, cy, 0.05, 0.004, 0.1, 0.08, P['glass'])
    d.box(cx + 0.02, cy, 0.155, 0.05, 0.13, 0.012, P['slate'])
    for side in ('left', 'back'):
        (cx, cy), ax, nrm = d._face(side, 0, y0, W, D)
        for f in range(2):
            hwin(d, cx, cy, 0.07 + f * ST, 0.045, 0.085, ax, nrm)
    d.chimney(0.09, y0 + 0.05, H + 0.05, 0.16, P['stone2'])
    # garden: two round shrubs by the steps
    for x in (-0.1, 0.1):
        d.ball(x, yf - 0.05, 0.03, 0.03, P['leaf2'], seg=8)

def house_modern(w, d):
    # modern two-storey house: cantilevered upper box, timber cladding, big glazing, flat roof with parapet
    y0 = 0.02
    W1, D1 = HW - 0.04, HD - 0.08
    foundation(d, 0, y0, W1, D1)
    w.vol(0, y0, 0.025, W1, D1, ST, P['white'], bev=0.004)
    W2, D2 = HW - 0.01, HD - 0.04
    w.vol(0.01, y0 - 0.01, 0.025 + ST, W2, D2, ST + 0.01, P['white'], bev=0.004)
    yf1, yf2 = y0 - D1 / 2, y0 - 0.01 - D2 / 2
    # ground floor: floor-to-ceiling glass and a timber-clad entrance block
    d.box(-0.03, yf1 - 0.004, 0.035, W1 - 0.1, 0.008, ST - 0.02, P['glass3'])
    for x in (-0.12, -0.03, 0.06):
        d.box(x, yf1 - 0.007, 0.035, 0.006, 0.006, ST - 0.02, P['iron'])
    d.box(0.095, yf1 - 0.006, 0.025, 0.07, 0.012, ST, P['wood'])
    d.box(0.095, yf1 - 0.013, 0.025, 0.05, 0.004, 0.13, P['dwood'])
    # upper floor: a long ribbon window and timber louvres
    d.box(-0.02, yf2 - 0.004, 0.025 + ST + 0.05, W2 - 0.1, 0.008, 0.09, P['glass3'])
    for k in range(6):
        d.box(0.09 + (k - 2.5) * 0.012, yf2 - 0.006, 0.025 + ST + 0.03, 0.006, 0.01, ST - 0.04, P['wood'])
    # parapet and roof terrace rail
    d.box(0.01, y0 - 0.01, 0.035 + 2 * ST, W2 + 0.006, D2 + 0.006, 0.02, P['frame'])
    d.box(0.01, y0 - 0.01, 0.055 + 2 * ST, W2 - 0.02, D2 - 0.02, 0.004, P['concrete'])
    for side in ('left', 'right', 'back'):
        (cx, cy), ax, nrm = d._face(side, 0.01, y0 - 0.01, W2, D2)
        d.box(cx + nrm[0] * 0.004, cy + nrm[1] * 0.004, 0.025 + ST + 0.05, 0.12 if ax[0] else 0.008, 0.12 if ax[1] else 0.008, 0.08, P['glass3'])
        (cx, cy), ax, nrm = d._face(side, 0, y0, W1, D1)
        d.box(cx + nrm[0] * 0.004, cy + nrm[1] * 0.004, 0.06, 0.08 if ax[0] else 0.008, 0.08 if ax[1] else 0.008, 0.08, P['glass3'])
    # path slabs and a small tree
    for k in range(3):
        d.box(0.095, yf1 - 0.03 - k * 0.022, 0, 0.05, 0.016, 0.006, P['concrete'])
    d.cyl(-0.12, yf1 - 0.04, 0, 0.006, 0.1, P['wood'], seg=6)
    d.ball(-0.12, yf1 - 0.04, 0.12, 0.035, P['leaf'], seg=8)

HOUSES = dict(cottage=house_cottage, town=house_town, villa=house_villa, modern=house_modern)

def hotel(body, win, sign):
    W_, D_ = 1.14, 0.4
    body.vol(0, 0, 0, W_, D_, 0.26, P['stone'], bev=0.02)
    body.vol(0, 0.01, 0.26, W_ - 0.04, D_ - 0.04, 0.84, P['brickred'], bev=0.02)
    for x in (-0.53, -0.18, 0.18, 0.53):
        body.box(x, -D_ / 2 + 0.01, 0.26, 0.04, 0.02, 0.84, P['stone'])
    # ground floor: glass lobby, revolving door, canopy with posts
    body.box(0, -D_ / 2 - 0.004, 0.03, 0.9, 0.008, 0.2, P['glass'])
    win.box(0, -D_ / 2 - 0.006, 0.05, 0.8, 0.008, 0.16, P['warm'])
    body.cyl(0, -D_ / 2 - 0.02, 0.0, 0.07, 0.2, P['glass3'], seg=12)
    body.box(0, -D_ / 2 - 0.09, 0.24, 0.42, 0.2, 0.025, P['dred'])
    body.box(0, -D_ / 2 - 0.19, 0.25, 0.43, 0.01, 0.03, P['gold'])
    for x in (-0.19, 0.19):
        body.cyl(x, -D_ / 2 - 0.17, 0.0, 0.012, 0.24, P['gold'], seg=6)
    body.box(0, -D_ / 2 - 0.12, 0, 0.36, 0.26, 0.006, P['dred'])
    # upper floors: windows (some lit) and balconies
    rng = random.Random(5)
    for f in range(4):
        z = 0.32 + f * 0.2
        for i in range(6):
            x = -0.45 + i * 0.18
            lit = rng.random() < 0.45
            (win if lit else body).box(x, -D_ / 2 + 0.014, z, 0.09, 0.008, 0.12, P['warm'] if lit else P['glass'])
            body.box(x, -D_ / 2 + 0.01, z - 0.012, 0.11, 0.008, 0.146, P['frame']) if False else None
            if f in (1, 3) and i % 2 == 0:
                body.balcony(x + 0.09, -D_ / 2 + 0.02, z - 0.03, 0.26, P['frame'])
            lit_b = rng.random() < 0.4
            (win if lit_b else body).box(x, D_ / 2 - 0.006, z, 0.09, 0.008, 0.12, P['warm'] if lit_b else P['glass'])
        for j in range(2):
            y = -0.08 + j * 0.16
            for s in (-1, 1):
                lit_s = rng.random() < 0.4
                (win if lit_s else body).box(s * (W_ / 2 - 0.016), y, z, 0.008, 0.09, 0.12, P['warm'] if lit_s else P['glass'])
    body.box(0, 0.01, 1.1, W_, D_, 0.04, P['stone'])
    # roof: terrace rail, penthouse, water tank
    body.vol(0.18, 0.04, 1.14, 0.5, 0.26, 0.16, P['cream'], bev=0.015)
    win.box(0.18, 0.04 - 0.134, 1.17, 0.4, 0.006, 0.08, P['warm'])
    body.box(0.18, 0.04, 1.3, 0.56, 0.3, 0.02, P['stone'])
    body.cyl(-0.38, 0.06, 1.14, 0.07, 0.14, P['wood'], seg=10)
    body.cyl(-0.38, 0.06, 1.28, 0.08, 0.06, P['droof'], seg=10, r2=0.0)
    body.box(0, -D_ / 2 + 0.01, 1.14, W_, 0.008, 0.05, P['iron'])
    # sign on the roof edge (gold frame, red panel)
    sign.box(-0.18, -D_ / 2 + 0.06, 1.14, 0.012, 0.012, 0.08, P['iron'])
    sign.box(-0.18 + 0.3, -D_ / 2 + 0.06, 1.14, 0.012, 0.012, 0.08, P['iron'])
    sign.box(-0.03, -D_ / 2 + 0.06, 1.22, 0.42, 0.03, 0.13, P['gold'])
    sign.box(-0.03, -D_ / 2 + 0.044, 1.232, 0.39, 0.006, 0.106, P['dred'])
    sign.box(0, -D_ / 2 - 0.01, 0.17, 0.0, 0.0, 0.0, P['gold']) if False else None

# ============================================================== taller: extra storeys
# Every landmark gets extra floors inserted in the middle (not a stretch): the building is cut at a
# level between two window rows, everything of the building above the cut (upper floors, cornice,
# roof, tower tops) moves up, the walls grow with it, and the window row just below the cut is copied
# into the gap floor by floor. Ground floor, doors, shop fronts and the props around the building
# (trees, lamps, tracks, trains) stay as they are.
FH = 0.28  # storey height

def _islands(bm):
    parent = {v: v for v in bm.verts}
    def find(v):
        while parent[v] is not v:
            parent[v] = parent[parent[v]]
            v = parent[v]
        return v
    for e in bm.edges:
        a, b = find(e.verts[0]), find(e.verts[1])
        if a is not b:
            parent[a] = b
    groups = {}
    for v in bm.verts:
        groups.setdefault(find(v), []).append(v)
    out = []
    for vs in groups.values():
        xs, ys, zs = [v.co.x for v in vs], [v.co.y for v in vs], [v.co.z for v in vs]
        out.append(dict(vs=vs, x0=min(xs), x1=max(xs), y0=min(ys), y1=max(ys), z0=min(zs), z1=max(zs)))
    return out

def grow(o, max_top=5.6):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    isl = _islands(bm)
    span = lambda i: max(i['x1'] - i['x0'], i['y1'] - i['y0'])
    big = [i for i in isl if i['z1'] - i['z0'] > 0.4 and span(i) > 0.12 and i['z0'] < 0.15]
    if not big:
        bm.free()
        return 0
    rects = [(i['x0'] - 0.06, i['x1'] + 0.06, i['y0'] - 0.06, i['y1'] + 0.06) for i in big]
    def on_building(i):
        cx, cy = (i['x0'] + i['x1']) / 2, (i['y0'] + i['y1']) / 2
        return any(a <= cx <= b and c <= cy <= d for a, b, c, d in rects)
    hb = max(i['z1'] for i in big)
    top = max(i['z1'] for i in isl)
    small = [i for i in isl if i not in big and on_building(i)]
    # cut where the fewest details are crossed, preferring the middle of the walls
    best = None
    z = max(0.5, 0.35 * hb)
    while z <= max(0.55, 0.7 * hb):
        n = sum(1 for i in small if i['z0'] < z < i['z1'])
        score = n + abs(z - 0.5 * hb) * 0.5
        if best is None or score < best[0]:
            best = (score, z)
        z += 0.01
    zc = best[1]
    floors = max(2, min(7, round(hb * 0.8 / FH)))
    while floors > 2 and top + floors * FH > max_top:
        floors -= 1
    dz = floors * FH
    # the window row under the cut, copied up into each new storey
    band = [i for i in small if i['z0'] >= zc - FH - 0.005 and i['z1'] <= zc + 0.005 and span(i) < 0.45]
    copies = []
    for k in range(1, floors + 1):
        faces = list({f for i in band for v in i['vs'] for f in v.link_faces})
        if not faces:
            break
        d = bmesh.ops.duplicate(bm, geom=faces)
        vs = [g for g in d['geom'] if isinstance(g, bmesh.types.BMVert)]
        for v in vs:
            v.co.z += k * FH
        copies.append(vs)
    for i in isl:
        if i in big:
            for v in i['vs']:
                if v.co.z > zc:
                    v.co.z += dz
        elif on_building(i) and (i['z0'] + i['z1']) / 2 > zc:
            for v in i['vs']:
                v.co.z += dz
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return floors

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
    grow(o)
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
