# Stadtgold buildings: houses, hotels and one landmark per street / station / utility.
# Vertex-coloured, one mesh per piece; front faces -Y (= +z in three, towards the space / the players).
import bpy, bmesh, math
from mathutils import Matrix, Vector

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

P = {k: lin(v) for k, v in dict(
    cream='#efe3c8', terracotta='#c8643c', sage='#9bb08a', ochre='#d9a441', brick='#a4503a', slate='#4a5563',
    droof='#5a3a2e', glass='#3d4a5c', warm='#ffcf7a', wood='#8a5a3a', stone='#cfc6b4', white='#f4efe4',
    copper='#6fa58f', gold='#e0b84a', leaf='#5f8f4a', leaf2='#7aa05a', pink='#e07aa8', rose='#c94f7c',
    sky='#8ecae6', navy='#274c77', red='#c8453a', dred='#8a2a22', iron='#3b3f45', water='#5b9bc4',
    sand='#e8d6ae', blue='#4f7fb0', plum='#7a4a6a', orange='#f08a3c', lav='#b7a6d6', mint='#bfe0c8',
).items()}

class B:
    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')

    def _paint(self, verts, c):
        fs = {f for v in verts for f in v.link_faces}
        for f in fs:
            for l in f.loops:
                l[self.col] = c

    def box(self, x, y, z, w, d, h, c, rz=0):
        r = bmesh.ops.create_cube(self.bm, size=1, matrix=Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((w, d, h, 1)))
        self._paint(r['verts'], c)

    def gable(self, x, y, z, w, d, h, c, along='x', over=0.02):
        """triangular roof; ridge along x or y"""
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

    def pyramid(self, x, y, z, w, d, h, c, over=0.015):
        w2, d2 = w / 2 + over, d / 2 + over
        vs = [self.bm.verts.new((x + a, y + b, z)) for a, b in ((-w2, -d2), (w2, -d2), (w2, d2), (-w2, d2))]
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

    def sphere(self, x, y, z, r, c, sz=1.0, half=False, seg=14):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r,
                                        matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sz, 1)))
        if half:
            for v in res['verts']:
                if v.co.z < z:
                    v.co.z = z
        self._paint(res['verts'], c)

    def windows(self, x, y, z, w, rows, cols, c=None, wh=0.045, ww=0.035, gap=0.075, side='front', depth=0.008):
        """window grid on a facade. side front: plane y = y (facing -Y); left/right: x = x"""
        c = c or P['glass']
        for r in range(rows):
            for k in range(cols):
                o = (k - (cols - 1) / 2) * (w / max(1, cols))
                zz = z + r * gap
                if side == 'front':
                    self.box(x + o, y - depth / 2, zz, ww, depth, wh, c)
                elif side == 'back':
                    self.box(x + o, y + depth / 2, zz, ww, depth, wh, c)
                elif side == 'left':
                    self.box(x - depth / 2, y + o, zz, depth, ww, wh, c)
                else:
                    self.box(x + depth / 2, y + o, zz, depth, ww, wh, c)

    def tree(self, x, y, s=1.0, c=None, kind='round'):
        self.cyl(x, y, 0, 0.018 * s, 0.12 * s, P['wood'], seg=8)
        c = c or P['leaf']
        if kind == 'round':
            self.sphere(x, y, 0.17 * s, 0.085 * s, c)
        elif kind == 'cone':
            self.cyl(x, y, 0.08 * s, 0.08 * s, 0.22 * s, c, seg=10, r2=0.0)
        else:  # willow: wide drooping
            self.sphere(x, y, 0.15 * s, 0.11 * s, c, sz=0.8)

    def house(self, x, y, w, d, h, wall, roof, roof_h=None, along='x', door=True, win=1):
        self.box(x, y, 0, w, d, h, wall)
        self.gable(x, y, h, w, d, roof_h or h * 0.6, roof, along=along)
        if door:
            self.box(x, y - d / 2 - 0.004, 0, 0.04, 0.008, 0.07, P['wood'])
        if win:
            self.windows(x, y - d / 2, h * 0.55, w * 0.8, 1, max(2, int(w / 0.09)), wh=0.04)

    def done(self, name, col):
        me = bpy.data.meshes.new(name)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        self.bm.to_mesh(me)
        self.bm.free()
        me.color_attributes.active_color_name = 'Col'
        me.color_attributes.render_color_index = 0
        o = bpy.data.objects.new(name, me)
        col.objects.link(o)
        return o

# ---------------------------------------------------------------- landmarks
# footprint: x within ±0.52, y within ±0.3, height <= ~0.8

def lm_1(b):  # Lindengasse: timber cottage under a linden tree
    b.house(-0.12, 0.02, 0.32, 0.26, 0.17, P['cream'], P['droof'])
    b.box(-0.12, -0.112, 0.06, 0.32, 0.008, 0.012, P['wood'])
    b.tree(0.25, 0.02, 1.6, P['leaf'])

def lm_3(b):  # Brunnenweg: cottage and a well
    b.house(0.14, 0.04, 0.3, 0.24, 0.16, P['sage'], P['terracotta'])
    b.cyl(-0.2, -0.05, 0, 0.07, 0.07, P['stone'], seg=14)
    b.box(-0.26, -0.05, 0.07, 0.012, 0.012, 0.11, P['wood'])
    b.box(-0.14, -0.05, 0.07, 0.012, 0.012, 0.11, P['wood'])
    b.gable(-0.2, -0.05, 0.18, 0.15, 0.1, 0.06, P['droof'], along='x', over=0.01)

def lm_6(b):  # Mühlbach: water mill with its wheel and a stream
    b.house(-0.05, 0.03, 0.34, 0.28, 0.2, P['stone'], P['slate'], along='y')
    b.cyl(0.18, 0.03, 0.12, 0.12, 0.05, P['wood'], seg=12, axis='x')
    b.box(0.18, 0.03, 0, 0.12, 0.5, 0.008, P['water'])

def lm_8(b):  # Fischergasse: two narrow fisher houses and a boat
    b.house(-0.17, 0.05, 0.16, 0.24, 0.24, P['sky'], P['slate'], along='y')
    b.house(0.02, 0.05, 0.16, 0.24, 0.2, P['ochre'], P['droof'], along='y')
    b.box(0.3, -0.05, 0, 0.1, 0.24, 0.03, P['wood'])
    b.box(0.3, -0.05, 0.03, 0.01, 0.01, 0.14, P['white'])

def lm_9(b):  # Hafenkai: warehouse and a harbour crane
    b.box(-0.12, 0.05, 0, 0.36, 0.26, 0.2, P['brick'])
    b.gable(-0.12, 0.05, 0.2, 0.36, 0.26, 0.08, P['slate'])
    b.box(-0.12, -0.085, 0, 0.1, 0.01, 0.13, P['wood'])
    b.box(0.28, 0.0, 0, 0.06, 0.06, 0.42, P['red'])
    b.box(0.2, 0.0, 0.42, 0.28, 0.04, 0.04, P['red'])
    b.box(0.08, 0.0, 0.24, 0.006, 0.006, 0.18, P['iron'])
    b.box(0.08, 0.0, 0.2, 0.06, 0.06, 0.04, P['ochre'])

def lm_11(b):  # Rosengarten: pavilion among rose bushes
    b.cyl(0, 0.02, 0, 0.13, 0.02, P['stone'], seg=8)
    for a in range(8):
        t = a / 8 * math.tau
        b.cyl(math.cos(t) * 0.11, 0.02 + math.sin(t) * 0.11, 0.02, 0.008, 0.16, P['white'], seg=6)
    b.cyl(0, 0.02, 0.18, 0.15, 0.12, P['white'], seg=8, r2=0.0)
    for x, y in ((-0.34, -0.12), (-0.28, 0.14), (0.3, -0.1), (0.36, 0.12), (-0.18, -0.2), (0.2, -0.22)):
        b.sphere(x, y, 0.04, 0.05, P['leaf2'])
        b.sphere(x + 0.015, y - 0.02, 0.07, 0.022, P['rose'])

def lm_13(b):  # Kräuterhof: L-shaped farm with herb beds
    b.house(-0.18, 0.08, 0.36, 0.2, 0.16, P['white'], P['terracotta'])
    b.house(0.2, 0.0, 0.18, 0.36, 0.16, P['white'], P['terracotta'], along='y', door=False)
    for i in range(3):
        b.box(-0.24 + i * 0.12, -0.18, 0, 0.09, 0.08, 0.025, P['wood'])
        b.box(-0.24 + i * 0.12, -0.18, 0.025, 0.07, 0.06, 0.02, (P['leaf'], P['leaf2'], P['lav'])[i])

def lm_14(b):  # Backhausplatz: bakery with chimney and striped awning
    b.house(0, 0.04, 0.42, 0.26, 0.2, P['cream'], P['terracotta'])
    b.box(0.13, 0.08, 0.24, 0.05, 0.05, 0.16, P['brick'])
    for i in range(6):
        b.box(-0.15 + i * 0.06, -0.13, 0.12, 0.06, 0.09, 0.012, P['red'] if i % 2 == 0 else P['white'], rz=0)
    b.sphere(0.13, 0.08, 0.43, 0.03, P['white'])

def lm_16(b):  # Glockenturmstraße: bell tower next to a house
    b.box(0.12, 0.04, 0, 0.16, 0.16, 0.5, P['stone'])
    b.box(0.12, 0.04 - 0.081, 0.38, 0.07, 0.005, 0.08, P['iron'])
    b.cyl(0.12, 0.04 - 0.083, 0.29, 0.04, 0.004, P['white'], seg=14, axis='y')
    b.pyramid(0.12, 0.04, 0.5, 0.16, 0.16, 0.2, P['copper'])
    b.house(-0.22, 0.04, 0.26, 0.24, 0.18, P['ochre'], P['droof'])

def lm_18(b):  # Töpfermarkt: three market stalls and pots
    for i, c in enumerate((P['terracotta'], P['sky'], P['ochre'])):
        x = -0.32 + i * 0.32
        b.box(x, 0.02, 0, 0.22, 0.16, 0.08, P['wood'])
        for k in (-0.1, 0.1):
            b.box(x + k, 0.02, 0.08, 0.012, 0.012, 0.1, P['wood'])
        b.gable(x, 0.02, 0.18, 0.22, 0.16, 0.06, c, over=0.02)
        b.cyl(x - 0.05, -0.02, 0.08, 0.025, 0.04, P['terracotta'], seg=10, r2=0.018)
        b.cyl(x + 0.05, -0.02, 0.08, 0.02, 0.05, P['brick'], seg=10, r2=0.012)

def lm_19(b):  # Laternenallee: row houses and street lanterns
    for i, (c, r) in enumerate(((P['pink'], P['slate']), (P['cream'], P['droof']), (P['sage'], P['slate']))):
        b.house(-0.25 + i * 0.2, 0.08, 0.18, 0.2, 0.22 + 0.03 * (i % 2), c, r, along='y')
    for x in (-0.36, 0.0, 0.36):
        b.box(x, -0.18, 0, 0.012, 0.012, 0.22, P['iron'])
        b.box(x, -0.18, 0.22, 0.04, 0.04, 0.05, P['warm'])
        b.pyramid(x, -0.18, 0.27, 0.04, 0.04, 0.025, P['iron'])

def lm_21(b):  # Sternwarte: observatory dome on a round base
    b.cyl(0, 0.04, 0, 0.18, 0.2, P['white'], seg=24)
    b.sphere(0, 0.04, 0.2, 0.18, P['copper'], half=True, seg=24)
    b.box(0, -0.1, 0.22, 0.05, 0.1, 0.14, P['iron'], rz=0)
    b.cyl(0.08, -0.12, 0.34, 0.025, 0.24, P['iron'], seg=10, axis='y')
    b.tree(-0.36, 0.0, 1.1, kind='cone')
    b.tree(0.36, 0.05, 1.0, kind='cone')

def lm_23(b):  # Altstadtmarkt: half-timbered gabled houses
    for i, c in enumerate((P['cream'], P['white'], P['sand'])):
        x = -0.3 + i * 0.3
        b.house(x, 0.06, 0.22, 0.22, 0.3, c, P['droof'], roof_h=0.18, along='y')
        for z in (0.1, 0.2):
            b.box(x, 0.06 - 0.112, z, 0.22, 0.006, 0.014, P['wood'])
        b.box(x - 0.08, 0.06 - 0.112, 0, 0.014, 0.006, 0.3, P['wood'])
        b.box(x + 0.08, 0.06 - 0.112, 0, 0.014, 0.006, 0.3, P['wood'])

def lm_24(b):  # Theaterplatz: theatre with columns and pediment
    b.box(0, 0.06, 0, 0.6, 0.3, 0.26, P['cream'])
    b.box(0, -0.12, 0, 0.5, 0.06, 0.02, P['stone'])
    for i in range(6):
        b.cyl(-0.2 + i * 0.08, -0.13, 0.02, 0.016, 0.22, P['white'], seg=10)
    b.box(0, -0.12, 0.24, 0.5, 0.08, 0.03, P['white'])
    b.gable(0, -0.12, 0.27, 0.5, 0.08, 0.1, P['white'], over=0.0)
    b.gable(0, 0.06, 0.26, 0.6, 0.3, 0.12, P['plum'])

def lm_26(b):  # Weidenufer: villa by willows and water
    b.house(-0.1, 0.06, 0.34, 0.26, 0.24, P['mint'], P['slate'], roof_h=0.14)
    b.box(0.3, -0.05, 0, 0.18, 0.4, 0.008, P['water'])
    b.tree(0.24, 0.12, 1.5, P['leaf2'], kind='willow')
    b.tree(0.36, -0.14, 1.2, P['leaf2'], kind='willow')

def lm_27(b):  # Kastanienhof: manor with chestnut trees
    b.box(0, 0.08, 0, 0.42, 0.24, 0.26, P['ochre'])
    b.pyramid(0, 0.08, 0.26, 0.42, 0.24, 0.14, P['droof'])
    b.windows(0, 0.08 - 0.12, 0.08, 0.36, 2, 4, wh=0.05, gap=0.1)
    b.box(0, -0.045, 0, 0.06, 0.01, 0.09, P['wood'])
    b.tree(-0.36, -0.1, 1.4)
    b.tree(0.36, -0.1, 1.4)

def lm_29(b):  # Brückenplatz: arched bridge with a toll house
    b.box(0, -0.02, 0, 0.7, 0.18, 0.006, P['water'])
    for x in (-0.2, 0.2):
        b.box(x, -0.02, 0, 0.06, 0.16, 0.07, P['stone'])
    b.box(0, -0.02, 0.07, 0.62, 0.16, 0.035, P['stone'])
    b.box(0, -0.1, 0.105, 0.62, 0.01, 0.03, P['stone'])
    b.box(0, 0.06, 0.105, 0.62, 0.01, 0.03, P['stone'])
    b.house(-0.3, 0.18, 0.16, 0.12, 0.14, P['white'], P['red'], win=0)
    b.house(0.3, 0.18, 0.16, 0.12, 0.14, P['white'], P['red'], win=0)

def lm_31(b):  # Schlosspark: little castle with two round towers
    b.box(0, 0.06, 0, 0.42, 0.24, 0.3, P['stone'])
    for x in (-0.18, -0.06, 0.06, 0.18):
        b.box(x, 0.06 - 0.12, 0.3, 0.05, 0.03, 0.04, P['stone'])
    for x in (-0.25, 0.25):
        b.cyl(x, 0.0, 0, 0.08, 0.4, P['stone'], seg=14)
        b.cyl(x, 0.0, 0.4, 0.095, 0.18, P['navy'], seg=14, r2=0.0)
    b.box(0, 0.06 - 0.122, 0, 0.07, 0.006, 0.12, P['wood'])
    b.windows(0, 0.06 - 0.12, 0.17, 0.3, 1, 3, wh=0.06)

def lm_32(b):  # Orangerie: glasshouse with orange trees
    b.box(0, 0.08, 0, 0.6, 0.2, 0.04, P['white'])
    b.box(0, 0.08, 0.04, 0.58, 0.19, 0.16, P['sky'])
    b.cyl(0, 0.08, 0.2, 0.095, 0.58, P['sky'], seg=16, axis='x')
    for i in range(7):
        b.box(-0.27 + i * 0.09, 0.08 - 0.098, 0.04, 0.008, 0.006, 0.24, P['white'])
    for x in (-0.3, -0.1, 0.1, 0.3):
        b.cyl(x, -0.18, 0, 0.03, 0.04, P['terracotta'], seg=10)
        b.tree(x, -0.18, 0.9, P['leaf'])
        b.sphere(x + 0.03, -0.2, 0.16, 0.015, P['orange'])

def lm_34(b):  # Rathausplatz: town hall with a clock tower
    b.box(0, 0.08, 0, 0.6, 0.24, 0.26, P['sand'])
    b.gable(0, 0.08, 0.26, 0.6, 0.24, 0.1, P['slate'])
    b.windows(0, 0.08 - 0.12, 0.08, 0.5, 2, 6, wh=0.05, gap=0.1)
    b.box(0, -0.02, 0, 0.14, 0.14, 0.52, P['sand'])
    b.cyl(0, -0.091, 0.42, 0.045, 0.004, P['white'], seg=16, axis='y')
    b.pyramid(0, -0.02, 0.52, 0.14, 0.14, 0.18, P['copper'])
    b.box(0, -0.1, 0, 0.06, 0.008, 0.1, P['wood'])

def lm_37(b):  # Kronenallee: grand apartment house with mansard roof and a crown
    b.box(0, 0.06, 0, 0.56, 0.28, 0.44, P['cream'])
    b.windows(0, 0.06 - 0.14, 0.07, 0.48, 4, 5, wh=0.05, gap=0.095)
    b.pyramid(0, 0.06, 0.44, 0.56, 0.28, 0.12, P['navy'])
    b.cyl(0, 0.06, 0.53, 0.05, 0.04, P['gold'], seg=10)
    for k in range(5):
        t = k / 5 * math.tau
        b.cyl(math.cos(t) * 0.045, 0.06 + math.sin(t) * 0.045, 0.57, 0.012, 0.04, P['gold'], seg=6, r2=0.0)

def lm_39(b):  # Goldene Terrasse: palace with a golden dome and wings
    b.box(0, 0.06, 0, 0.66, 0.26, 0.28, P['white'])
    b.windows(0, 0.06 - 0.13, 0.08, 0.58, 2, 7, wh=0.05, gap=0.1)
    b.box(0, 0.06, 0.28, 0.68, 0.28, 0.02, P['stone'])
    b.cyl(0, 0.06, 0.3, 0.12, 0.12, P['white'], seg=20)
    b.sphere(0, 0.06, 0.42, 0.12, P['gold'], half=True, seg=20)
    b.cyl(0, 0.06, 0.53, 0.01, 0.08, P['gold'], seg=6)
    b.box(0, -0.16, 0, 0.3, 0.08, 0.02, P['stone'])
    b.box(0, -0.2, 0, 0.3, 0.04, 0.01, P['stone'])

# stations
def lm_5(b):  # Nordtor Bahnhof: brick station hall with a clock gable
    b.box(0, 0.08, 0, 0.52, 0.22, 0.24, P['brick'])
    b.gable(0, 0.08, 0.24, 0.52, 0.22, 0.1, P['slate'])
    b.box(0, -0.03, 0.2, 0.16, 0.01, 0.16, P['brick'])
    b.gable(0, -0.03, 0.36, 0.16, 0.01, 0.06, P['brick'], over=0.0)
    b.cyl(0, -0.037, 0.29, 0.045, 0.004, P['white'], seg=16, axis='y')
    b.windows(0, 0.08 - 0.11, 0.07, 0.44, 1, 5, wh=0.08)
    b.box(0, -0.16, 0.14, 0.62, 0.1, 0.012, P['iron'])
    for x in (-0.28, 0, 0.28):
        b.box(x, -0.2, 0, 0.012, 0.012, 0.14, P['iron'])

def lm_15(b):  # Ostufer Halt: small halt with a shelter and a signal
    b.box(0, 0.0, 0, 0.62, 0.16, 0.03, P['stone'])
    b.box(-0.1, 0.03, 0.03, 0.24, 0.08, 0.13, P['sage'])
    b.gable(-0.1, 0.03, 0.16, 0.26, 0.12, 0.05, P['red'])
    b.box(0.22, 0.02, 0.03, 0.012, 0.012, 0.34, P['iron'])
    b.box(0.25, 0.02, 0.3, 0.07, 0.01, 0.022, P['red'])
    b.box(0.22, -0.003, 0.24, 0.03, 0.01, 0.03, P['warm'])
    b.box(0, -0.16, 0, 0.66, 0.012, 0.012, P['iron'])
    b.box(0, -0.22, 0, 0.66, 0.012, 0.012, P['iron'])

def lm_25(b):  # Südmarkt Bahnhof: glass train shed with a front building
    b.cyl(0, 0.08, 0.06, 0.2, 0.62, P['sky'], seg=20, axis='x')
    b.box(0, 0.08, 0, 0.62, 0.4, 0.06, P['stone'])
    for i in range(6):
        b.cyl(-0.25 + i * 0.1, 0.08, 0.06, 0.205, 0.012, P['iron'], seg=20, axis='x')
    b.box(0, -0.16, 0, 0.3, 0.1, 0.2, P['sand'])
    b.gable(0, -0.16, 0.2, 0.3, 0.1, 0.07, P['slate'], along='x')
    b.cyl(0, -0.212, 0.14, 0.035, 0.004, P['white'], seg=14, axis='y')
    # keep the shed inside the footprint
    for v in b.bm.verts:
        v.co.z = max(0.0, v.co.z)

def lm_35(b):  # Westhafen Bahnhof: station with a tall corner tower
    b.box(-0.06, 0.06, 0, 0.44, 0.24, 0.22, P['sand'])
    b.pyramid(-0.06, 0.06, 0.22, 0.44, 0.24, 0.1, P['slate'])
    b.windows(-0.06, 0.06 - 0.12, 0.07, 0.36, 1, 4, wh=0.08)
    b.box(0.24, 0.0, 0, 0.13, 0.13, 0.5, P['brick'])
    b.cyl(0.24, -0.066, 0.4, 0.04, 0.004, P['white'], seg=14, axis='y')
    b.pyramid(0.24, 0.0, 0.5, 0.13, 0.13, 0.12, P['copper'])
    b.box(0.24, 0.0, 0.62, 0.008, 0.008, 0.06, P['gold'])

# utilities
def lm_12(b):  # Stadtwerke Strom: power works with chimneys and a pylon
    b.box(-0.08, 0.06, 0, 0.42, 0.26, 0.22, P['brick'])
    b.gable(-0.08, 0.06, 0.22, 0.42, 0.26, 0.08, P['slate'])
    b.windows(-0.08, 0.06 - 0.13, 0.08, 0.34, 1, 4, c=P['warm'], wh=0.09)
    for x in (-0.18, 0.0):
        b.cyl(x, 0.12, 0.3, 0.035, 0.36, P['brick'], seg=12, r2=0.028)
        b.cyl(x, 0.12, 0.62, 0.032, 0.03, P['white'], seg=12)
    b.cyl(0.32, 0.0, 0, 0.07, 0.48, P['iron'], seg=4, r2=0.01)
    b.box(0.32, 0.0, 0.38, 0.22, 0.012, 0.012, P['iron'])
    b.box(0.32, 0.0, 0.3, 0.16, 0.012, 0.012, P['iron'])

def lm_28(b):  # Wasserwerk: water tower on legs and a pump house
    for dx, dy in ((-0.07, -0.07), (0.07, -0.07), (-0.07, 0.07), (0.07, 0.07)):
        b.box(0.2 + dx, 0.0 + dy, 0, 0.018, 0.018, 0.34, P['iron'])
    b.cyl(0.2, 0.0, 0.34, 0.13, 0.16, P['water'], seg=18)
    b.cyl(0.2, 0.0, 0.5, 0.14, 0.08, P['copper'], seg=18, r2=0.0)
    b.house(-0.18, 0.06, 0.3, 0.22, 0.17, P['stone'], P['terracotta'])
    b.box(-0.18, -0.12, 0, 0.36, 0.08, 0.008, P['water'])

LANDMARKS = {k: v for k, v in globals().items() if k.startswith('lm_')}

# ---------------------------------------------------------------- house & hotel
# house body w0.2 h0.15 d0.22 + roof 0.1 (same footprint as before); walls are a separate
# white mesh the game tints (cream / terracotta / sage ...); the rest carries its own colours.
def house_walls(b):
    b.box(0, 0, 0, 0.2, 0.22, 0.15, P['white'])

def house_detail(b):
    b.gable(0, 0, 0.146, 0.2, 0.22, 0.1, P['droof'], along='y', over=0.022)
    b.box(0.045, -0.111, 0, 0.05, 0.008, 0.09, P['wood'])
    b.box(-0.05, -0.111, 0.07, 0.045, 0.008, 0.045, P['glass'])
    b.box(-0.101, 0, 0.07, 0.008, 0.05, 0.045, P['glass'])
    b.box(0.101, 0, 0.07, 0.008, 0.05, 0.045, P['glass'])
    b.box(0.05, 0.06, 0.17, 0.035, 0.035, 0.08, P['brick'])

# hotel w0.48 d0.28, three floors (h 0.34), flat roof with a sign
def hotel_body(b):
    b.box(0, 0, 0, 0.48, 0.28, 0.34, P['red'])
    b.box(0, 0, 0.34, 0.5, 0.3, 0.025, P['dred'])
    b.box(0, 0, 0, 0.5, 0.3, 0.03, P['stone'])
    b.box(0, -0.142, 0, 0.09, 0.008, 0.1, P['wood'])
    b.box(0, -0.17, 0.1, 0.14, 0.06, 0.01, P['dred'])
    for x in (-0.2, 0.2):
        b.box(x, -0.141, 0.03, 0.03, 0.006, 0.31, P['dred'])
    # sign posts
    for x in (-0.1, 0.1):
        b.box(x, 0, 0.365, 0.012, 0.012, 0.05, P['iron'])

def hotel_windows(b):
    for r in range(3):
        z = 0.12 + r * 0.075 if r else 0.12
        for k in range(5):
            x = -0.16 + k * 0.08
            if r == 0 and abs(x) < 0.05:
                continue
            b.box(x, -0.142, 0.05 + r * 0.1 + (0.03 if r == 0 else 0), 0.04, 0.008, 0.05, P['warm'])
        for k in range(3):
            y = -0.08 + k * 0.08
            b.box(-0.241, y, 0.08 + r * 0.1, 0.008, 0.04, 0.05, P['warm'])
            b.box(0.241, y, 0.08 + r * 0.1, 0.008, 0.04, 0.05, P['warm'])

def hotel_sign(b):
    b.box(0, 0, 0.41, 0.3, 0.02, 0.07, P['gold'])
    b.box(0, -0.011, 0.418, 0.27, 0.004, 0.054, P['dred'])

PIECES = dict(house_walls=house_walls, house_detail=house_detail, hotel_body=hotel_body, hotel_windows=hotel_windows, hotel_sign=hotel_sign)

col = bpy.data.collections.get('buildings') or bpy.data.collections.new('buildings')
if col.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(col)
for o in list(col.objects):
    bpy.data.objects.remove(o, do_unlink=True)

made = []
for name, fn in list(LANDMARKS.items()) + list(PIECES.items()):
    b = B()
    fn(b)
    made.append(b.done(name, col).name)

bpy.ops.object.select_all(action='DESELECT')
for n in made:
    bpy.data.objects[n].select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects[made[0]]
path = bpy.path.abspath('//buildings.glb')
kw = dict(filepath=path, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True)
try:
    bpy.ops.export_scene.gltf(export_vertex_color='ACTIVE', **kw)
except TypeError:
    bpy.ops.export_scene.gltf(export_colors=True, **kw)
bpy.ops.wm.save_mainfile()
import os
RESULT = {'made': len(made), 'size': os.path.getsize(path)}
