# Drachenhort's dragon, built from code and written to a GLB. Coiled around a little hoard, looking to -Y
# (that is +Z in three.js). The origin is the centre of its physics box, 0.65 above what it sits on.
#
#   blender --background --python scripts/blender/dh_dragon.py -- <out.glb> [<preview folder>]

import math
import random
import sys

import bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
SHOTS = args[1] if len(args) > 1 else None
BASE = -0.65
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)


def V(*a):
    return Vector(a)


def rgb(h):
    return Vector((int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255))


def mix(a, b, t):
    t = min(1, max(0, t))
    return a * (1 - t) + b * t


# ---------- materials ----------

def material(name, rough, metal=0.0, color=None, glow=None, double=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if color:
        bsdf.inputs['Base Color'].default_value = (*[c ** 2.2 for c in color], 1)
    else:
        att = nodes.new('ShaderNodeVertexColor')
        att.layer_name = 'Col'
        links.new(att.outputs['Color'], bsdf.inputs['Base Color'])
    if glow:
        bsdf.inputs['Emission Color'].default_value = (*[c ** 2.2 for c in glow], 1)
        bsdf.inputs['Emission Strength'].default_value = 1.0
    m.use_backface_culling = not double
    return m


SKIN = material('skin', 0.46)
BELLY = material('belly', 0.55)
MEMBRANE = material('membrane', 0.62, double=True)
HORN = material('horn', 0.34)
EYE = material('eye', 0.12, glow=rgb('b8620a'), color=rgb('ffc93a'))
PUPIL = material('pupil', 0.08, color=rgb('120608'))
GOLD = material('gold', 0.28, metal=0.95, color=rgb('ffc64a'))
RUBY = material('ruby', 0.06, metal=0.2, color=rgb('d5203c'), glow=rgb('2a0208'))
SAPPHIRE = material('sapphire', 0.06, metal=0.2, color=rgb('2466d8'), glow=rgb('03102a'))


# ---------- building blocks: a part is (verts, faces, colours per face corner) ----------

class Part:
    def __init__(self):
        self.v, self.f, self.c = [], [], []

    def add(self, verts, faces, color):
        """color: a function (vertex, index in verts) -> rgb, or one rgb"""
        base = len(self.v)
        self.v += verts
        for face in faces:
            self.f.append([base + i for i in face])
            self.c.append([color(verts[i], i) if callable(color) else color for i in face])

    def make(self, name, mat, parent=None, origin=None, smooth=True):
        origin = origin or V(0, 0, 0)
        me = bpy.data.meshes.new(name)
        me.from_pydata([v - origin for v in self.v], [], self.f)
        me.update()
        col = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        i = 0
        for face in self.c:
            for c in face:
                col.data[i].color_srgb = (c[0], c[1], c[2], 1)
                i += 1
        me.materials.append(mat)
        if smooth:
            me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        ob = bpy.data.objects.new(name, me)
        ob.location = origin
        bpy.context.scene.collection.objects.link(ob)
        if parent:
            keep = ob.matrix_basis.copy()
            ob.parent = parent
            ob.location = keep.translation - parent.matrix_world.translation
        return ob


def catmull(points, n):
    """points: [(Vector, radius)] -> n samples along the spline, as (position, radius, tangent)"""
    p = [points[0]] + points + [points[-1]]
    out = []
    segs = len(points) - 1
    for k in range(n):
        u = k / (n - 1) * segs
        i = min(int(u), segs - 1)
        t = u - i
        a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]

        def cr(x0, x1, x2, x3):
            return 0.5 * ((2 * x1) + (-x0 + x2) * t + (2 * x0 - 5 * x1 + 4 * x2 - x3) * t * t + (-x0 + 3 * x1 - 3 * x2 + x3) * t * t * t)

        def dr(x0, x1, x2, x3):
            return 0.5 * ((-x0 + x2) + 2 * (2 * x0 - 5 * x1 + 4 * x2 - x3) * t + 3 * (-x0 + 3 * x1 - 3 * x2 + x3) * t * t)

        out.append((cr(a[0], b[0], c[0], d[0]), max(0.004, cr(a[1], b[1], c[1], d[1])), dr(a[0], b[0], c[0], d[0]).normalized()))
    return out


def tube(part, points, color, n=40, sides=14, ridge=0.0, ridges=0, flat=1.0, cap=True):
    samples = catmull(points, n)
    verts, faces = [], []
    up = V(0, 0, 1)
    prev = None
    for k, (p, r, t) in enumerate(samples):
        side = t.cross(up)
        if side.length < 0.05:
            side = prev if prev else t.cross(V(0, 1, 0))
        side = (side - t * side.dot(t)).normalized()
        if prev and side.dot(prev) < 0:
            side = -side
        prev = side
        nor = side.cross(t).normalized()
        if ridges:
            r *= 1 + ridge * abs(math.sin(k / (n - 1) * math.pi * ridges))
        for s in range(sides):
            a = s / sides * math.tau
            verts.append(p + side * math.cos(a) * r + nor * math.sin(a) * r * flat)
    for k in range(n - 1):
        for s in range(sides):
            i, j = k * sides + s, k * sides + (s + 1) % sides
            faces.append([i, i + sides, j + sides, j])
    if cap:
        faces.append(list(range(sides)))
        faces.append([(n - 1) * sides + s for s in range(sides)][::-1])
    col = (lambda v, i: color(i // sides / (n - 1), v)) if callable(color) else color
    part.add(verts, faces, col)


def ball(part, center, radius, color, sub=3, scale=(1, 1, 1), rot=None):
    t = (1 + 5 ** 0.5) / 2
    verts = [V(*v).normalized() for v in [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]]
    faces = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(sub - 1):
        cache, out = {}, []

        def mid(a, b):
            key = (min(a, b), max(a, b))
            if key not in cache:
                cache[key] = len(verts)
                verts.append((verts[a] + verts[b]).normalized())
            return cache[key]

        for a, b, c in faces:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            out += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        faces = out
    m = rot or Matrix.Identity(3)
    part.add([center + m @ V(v.x * scale[0], v.y * scale[1], v.z * scale[2]) * radius for v in verts], [list(f) for f in faces], color)


def fused(part, voxel, ratio, name, mat, color):
    """melt the overlapping pieces of a part into one skin and paint it"""
    ob = part.make(name + '_raw', mat)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    ob.data.remesh_voxel_size = voxel
    bpy.ops.object.voxel_remesh()
    smooth = ob.modifiers.new('s', 'LAPLACIANSMOOTH')
    smooth.iterations = 3
    smooth.lambda_factor = 0.45
    bpy.ops.object.modifier_apply(modifier='s')
    dec = ob.modifiers.new('d', 'DECIMATE')
    dec.ratio = ratio
    bpy.ops.object.modifier_apply(modifier='d')
    ob.select_set(False)
    out = Part()
    verts = [v.co.copy() for v in ob.data.vertices]
    normals = [v.normal.copy() for v in ob.data.vertices]
    out.add(verts, [list(p.vertices) for p in ob.data.polygons], lambda v, i: color(v, normals[i]))
    surface = [(p.center.copy(), p.normal.copy(), p.area) for p in ob.data.polygons]
    bpy.data.objects.remove(ob)
    return out, surface


# ---------- the body ----------

CRIMSON, DEEP, EMBER, CREAM, IVORY, INK = rgb('b3202a'), rgb('5c0b1c'), rgb('e2532a'), rgb('f2bd6e'), rgb('f6e7c4'), rgb('2a0710')

# from the neck down over chest and hips and round the hoard to the tip of the tail
SPINE = [
    (V(0, -0.20, 1.52), 0.125), (V(0, 0.00, 1.34), 0.14), (V(0, 0.08, 1.10), 0.17), (V(0, -0.04, 0.86), 0.24),
    (V(0, 0.08, 0.62), 0.34), (V(0, 0.38, 0.40), 0.36), (V(0.34, 0.66, 0.26), 0.24), (V(0.82, 0.44, 0.19), 0.18),
    (V(0.98, -0.14, 0.14), 0.135), (V(0.68, -0.72, 0.11), 0.105), (V(0.06, -0.94, 0.09), 0.085),
    (V(-0.52, -0.84, 0.10), 0.062), (V(-0.86, -0.54, 0.17), 0.035), (V(-0.94, -0.30, 0.24), 0.018),
]
SPINE = [(p + V(0, 0, BASE), r) for p, r in SPINE]
LINE = catmull(SPINE, 260)
# which way the back looks along the spine, from neck to tail
BACKS = [V(0, 1, 0.25), V(0, 1, 0.3), V(0, 1, 0.1), V(0, 0.9, 0.5), V(0, 0.55, 1), V(0, 0.25, 1), V(0, 0, 1), V(0, 0, 1), V(0, 0, 1), V(0, 0, 1), V(0, 0, 1), V(0, 0, 1), V(0, 0, 1), V(0, 0, 1)]


def back_at(k):
    u = k / (len(LINE) - 1) * (len(BACKS) - 1)
    i = min(int(u), len(BACKS) - 2)
    b = BACKS[i].lerp(BACKS[i + 1], u - i)
    t = LINE[k][2]
    return (b - t * b.dot(t)).normalized()


def nearest(v):
    return min(range(len(LINE)), key=lambda k: (LINE[k][0] - v).length_squared)


def skin_color(v, n):
    k = nearest(v)
    toward = (v - LINE[k][0]).normalized().dot(back_at(k))
    c = mix(CRIMSON, DEEP, (toward - 0.25) * 1.5)
    c = mix(c, EMBER, (-toward - 0.1) * 0.9)
    blot = noise.noise(v * 5.5)
    c = mix(c, DEEP, max(0, blot) * 0.55)
    c = mix(c, EMBER, max(0, -blot) * 0.35)
    # darker where it meets the floor
    return mix(c, INK, (0.14 - (v.z - BASE)) * 4)


raw = Part()
tube(raw, SPINE, CRIMSON, n=110, sides=18)
ball(raw, V(0, -0.02, 0.70 + BASE), 0.30, CRIMSON, scale=(1.05, 0.95, 1.1))
for s in (-1, 1):
    # front leg down to the hoard
    tube(raw, [(V(s * 0.22, -0.02, 0.70 + BASE), 0.16), (V(s * 0.40, -0.16, 0.42 + BASE), 0.11), (V(s * 0.34, -0.34, 0.22 + BASE), 0.085), (V(s * 0.31, -0.48, 0.14 + BASE), 0.08)], CRIMSON, n=24)
    ball(raw, V(s * 0.31, -0.52, 0.12 + BASE), 0.12, CRIMSON, scale=(1.05, 1.25, 0.7))
    # haunch and hind foot
    ball(raw, V(s * 0.36, 0.28, 0.36 + BASE), 0.27, CRIMSON, scale=(0.8, 1.05, 1.15), rot=Matrix.Rotation(0.5, 3, 'X'))
    tube(raw, [(V(s * 0.46, 0.20, 0.28 + BASE), 0.13), (V(s * 0.56, 0.02, 0.14 + BASE), 0.09), (V(s * 0.56, -0.12, 0.10 + BASE), 0.085)], CRIMSON, n=18)
    ball(raw, V(s * 0.56, -0.18, 0.09 + BASE), 0.11, CRIMSON, scale=(1.0, 1.3, 0.7))
    # wing roots
    ball(raw, V(s * 0.20, 0.16, 0.82 + BASE), 0.13, CRIMSON)
body, surface = fused(raw, 0.022, 0.16, 'body', SKIN, skin_color)
body_skin = Part()
body_skin.v, body_skin.f = list(body.v), [list(f) for f in body.f]

# claws
for s in (-1, 1):
    for paw, spread in ((V(s * 0.31, -0.65, 0.09 + BASE), 0.07), (V(s * 0.56, -0.31, 0.07 + BASE), 0.065)):
        for c in (-1, 0, 1):
            a = paw + V(c * spread, 0.02 + abs(c) * 0.025, 0)
            tube(body, [(a + V(0, 0.03, 0.02), 0.032), (a + V(c * 0.008, -0.04, 0.012), 0.022), (a + V(c * 0.014, -0.085, -0.04), 0.002)], lambda t, v: mix(rgb('6e4a34'), IVORY, t * 1.4), n=8, sides=7)

# fins down the spine, biggest over the shoulders
s_at = 3
while s_at < len(LINE) - 14:
    p, r, t = LINE[s_at]
    b = back_at(s_at)
    size = min(0.19, 0.045 + r * 0.42)
    base = p + b * r * 0.9
    tip = base + b * size + t * size * 0.75
    front, rear = base - t * size * 0.42, base + t * size * 0.55
    side = t.cross(b).normalized() * size * 0.13
    verts = [front, rear, base + side, base - side, tip, front.lerp(tip, 0.55) + b * size * 0.16]
    cols = [mix(DEEP, INK, 0.2), mix(DEEP, INK, 0.2), DEEP, DEEP, rgb('f0a24a'), rgb('b8462a')]
    body.add(verts, [[0, 2, 5], [5, 2, 4], [2, 1, 4], [0, 5, 3], [5, 4, 3], [3, 4, 1]], lambda v, i, c=cols: c[i])
    s_at += max(5, int(size * 62))


# scales: little shields laid over the skin like shingles, their points towards the tail
def shield(part, at, nor, flow, size, color):
    flow = (flow - nor * flow.dot(nor))
    if flow.length < 0.05:
        return
    flow.normalize()
    side = nor.cross(flow).normalized()
    pts = [(-0.55, -0.35), (0.0, -0.6), (0.55, -0.35), (0.42, 0.3), (0.0, 0.78), (-0.42, 0.3)]
    verts = [at + side * x * size + flow * y * size + nor * size * (0.04 + max(0, y) * 0.3) for x, y in pts]
    verts.append(at + nor * size * 0.3 + flow * size * 0.05)
    cols = [mix(color, INK, 0.45)] * 3 + [color, mix(color, rgb('ffb070'), 0.42), color, mix(color, rgb('ff8a5a'), 0.1)]
    part.add(verts, [[i, (i + 1) % 6, 6] for i in range(6)], lambda v, i: cols[i])


taken = []
order = list(range(len(surface)))
random.shuffle(order)
for i in order:
    at, nor, _ = surface[i]
    k = nearest(at)
    p, r, t = LINE[k]
    size = max(0.028, min(0.082, r * 0.27))
    if nor.z < -0.35 or at.z - BASE < 0.05:
        continue
    out = (at - p).normalized()
    # the belly and throat stay smooth
    if out.dot(back_at(k)) < -0.35 and k < 130:
        continue
    if any((at - q).length_squared < (size * 0.95 + s2 * 0.2) ** 2 for q, s2 in taken):
        continue
    taken.append((at, size))
    flow = t if (at - p).length < r * 1.5 else V(0, 0, -1)
    shield(body, at, nor, flow, size, skin_color(at, nor))

body_ob = None

# belly plates from the chin down to the chest, laid onto the skin and overlapping like a lobster's tail
tree = BVHTree.FromPolygons([v.copy() for v in body_skin.v], body_skin.f)
plates = Part()
for k in range(4, 118, 4):
    p, r, t = LINE[k]
    b = -back_at(k)
    side = t.cross(b).normalized()
    cols = 13
    verts = []
    spread = 1.05 if k < 70 else 0.85
    for along, lift in ((-0.036, 0.005), (0.006, 0.032), (0.062, 0.013)):
        for c in range(cols):
            a = (c / (cols - 1) - 0.5) * 2 * spread
            d = (b * math.cos(a) + side * math.sin(a)).normalized()
            at = p + t * (along + 0.028 * abs(a))
            hit = tree.ray_cast(at, d, r * 3)[0]
            reach = (hit - at).length if hit else r
            reach = min(reach, r * 1.45)
            thin = 1 - abs(c / (cols - 1) - 0.5) * 1.1
            verts.append(at + d * (reach + 0.003 + lift * thin))
    faces = []
    for row in range(2):
        for c in range(cols - 1):
            i = row * cols + c
            faces.append([i, i + 1, i + cols + 1, i + cols])
    shade = [mix(CREAM, rgb('a8542a'), 0.6), mix(CREAM, rgb('ffe4ae'), 0.55), mix(CREAM, rgb('c8743a'), 0.35)]
    plates.add(verts, faces, lambda v, i: shade[i // cols])

# the spade on the tail
tp, _, tt = LINE[-6]
sd = tt.cross(V(0, 0, 1)).normalized()
spade = [tp - tt * 0.05, tp + sd * 0.14 + tt * 0.03, tp + sd * 0.03 + tt * 0.13, tp + tt * 0.29, tp - sd * 0.03 + tt * 0.13, tp - sd * 0.14 + tt * 0.03]
spade = [v + V(0, 0, 0.012) for v in spade] + [tp + tt * 0.07 + V(0, 0, 0.055), tp + tt * 0.07 - V(0, 0, 0.03)]
scol = [DEEP, rgb('c8542c'), DEEP, rgb('f0a24a'), DEEP, rgb('c8542c'), EMBER, DEEP]
body.add(spade, [[i, (i + 1) % 6, 6] for i in range(6)] + [[(i + 1) % 6, i, 7] for i in range(6)], lambda v, i: scol[i])


def empty(name, at, parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = at
    if parent:
        e.parent = parent
        e.location = at - parent.matrix_world.translation
    bpy.context.view_layer.update()
    return e


root = empty('Dragon', V(0, 0, 0))
breath = empty('Body', V(0, 0.1, 0.1 + BASE), root)
body.make('BodySkin', SKIN, breath, V(0, 0.1, 0.1 + BASE))
plates.make('BodyBelly', BELLY, breath, V(0, 0.1, 0.1 + BASE))

# ---------- the head ----------

NECK = SPINE[0][0]
H = NECK + V(0, -0.03, 0.04)
head = empty('Head', H, root)


def head_color(v, n):
    d = v - H
    c = mix(CRIMSON, DEEP, (d.z - 0.02) * 5)
    c = mix(c, DEEP, max(0, noise.noise(v * 11)) * 0.5)
    c = mix(c, EMBER, (-d.z - 0.02) * 5)
    return mix(c, EMBER, (-d.y - 0.30) * 4)


def P(x, y, z):
    return H + V(x, y, z)


raw = Part()
ball(raw, P(0, 0.01, 0.02), 0.19, CRIMSON, scale=(1.02, 1.1, 0.92))
tube(raw, [(P(0, -0.04, 0.02), 0.145), (P(0, -0.24, 0.0), 0.11), (P(0, -0.40, -0.02), 0.088), (P(0, -0.49, -0.03), 0.058)], CRIMSON, n=26, flat=0.78)
for s in (-1, 1):
    ball(raw, P(s * 0.12, -0.03, -0.045), 0.095, CRIMSON)
    # heavy brow over the eye
    tube(raw, [(P(s * 0.045, -0.27, 0.075), 0.028), (P(s * 0.125, -0.19, 0.138), 0.05), (P(s * 0.19, -0.05, 0.135), 0.042), (P(s * 0.21, 0.08, 0.10), 0.012)], CRIMSON, n=18)
    ball(raw, P(s * 0.048, -0.465, 0.02), 0.038, CRIMSON)
    tube(raw, [(P(s * 0.02, -0.46, 0.035), 0.02), (P(s * 0.02, -0.22, 0.10), 0.032), (P(s * 0.015, -0.05, 0.16), 0.015)], CRIMSON, n=14)
# the lip of the upper jaw
tube(raw, [(P(0.115, -0.08, -0.07), 0.032), (P(0.10, -0.30, -0.075), 0.03), (P(0.055, -0.47, -0.075), 0.028), (P(0, -0.505, -0.07), 0.03), (P(-0.055, -0.47, -0.075), 0.028), (P(-0.10, -0.30, -0.075), 0.03), (P(-0.115, -0.08, -0.07), 0.032)], CRIMSON, n=40)
skull, hsurf = fused(raw, 0.011, 0.14, 'skull', SKIN, head_color)
random.shuffle(hsurf)
taken = []
for at, nor, _ in hsurf:
    d = at - H
    if nor.z < 0.0 or d.y < -0.40 or any((at - q).length < 0.034 for q in taken):
        continue
    if any((at - P(s * 0.13, -0.19, 0.055)).length < 0.11 for s in (-1, 1)):
        continue
    taken.append(at)
    shield(skull, at, nor, V(0, 1, -0.2), 0.034, head_color(at, nor))

# nostrils and mouth
for s in (-1, 1):
    ball(skull, P(s * 0.052, -0.497, 0.028), 0.016, INK, sub=2, scale=(1, 0.8, 0.7))
ball(skull, P(0, -0.24, -0.075), 0.1, INK, sub=2, scale=(0.95, 2.3, 0.28))
skull.make('HeadSkin', SKIN, head, H)

jaw = Part()
tube(jaw, [(P(0, -0.02, -0.10), 0.11), (P(0, -0.22, -0.165), 0.076), (P(0, -0.38, -0.175), 0.054), (P(0, -0.455, -0.155), 0.03)], lambda t, v: mix(CRIMSON, DEEP, noise.noise(v * 9)), n=24, flat=0.5)
ball(jaw, P(0, -0.25, -0.13), 0.075, rgb('e2606a'), scale=(0.75, 2.2, 0.22))
ball(jaw, P(0, -0.12, -0.19), 0.085, mix(CREAM, rgb('b8602a'), 0.3), scale=(0.9, 1.6, 0.4))


def tooth(part, at, down, length, thick):
    tube(part, [(at, thick), (at + V(0, 0, down * length * 0.6), thick * 0.65), (at + V(0, -0.008, down * length), 0.001)], lambda t, v: mix(rgb('d9b98a'), IVORY, t * 1.6), n=7, sides=6)


teeth = Part()
for s in (-1, 1):
    for y, l in ((-0.20, 0.032), (-0.27, 0.042), (-0.34, 0.035), (-0.41, 0.07), (-0.465, 0.038)):
        x = s * (0.107 if y > -0.3 else 0.09 if y > -0.4 else 0.062)
        tooth(teeth, P(x, y, -0.085), -1, l, 0.014)
    for y, l in ((-0.30, 0.03), (-0.37, 0.028), (-0.42, 0.045)):
        tooth(jaw, P(s * (0.062 if y > -0.4 else 0.042), y, -0.15), 1, l, 0.012)

    # two big ribbed horns sweeping back, two small ones beneath
    horn_col = lambda t, v: mix(mix(rgb('6b4630'), IVORY, t * 1.7), rgb('3a2018'), (t - 0.82) * 4)
    tube(teeth, [(P(s * 0.10, 0.03, 0.13), 0.062), (P(s * 0.20, 0.19, 0.29), 0.047), (P(s * 0.27, 0.40, 0.35), 0.028), (P(s * 0.29, 0.57, 0.44), 0.003)], horn_col, n=44, sides=10, ridge=0.14, ridges=13)
    tube(teeth, [(P(s * 0.16, 0.07, 0.04), 0.038), (P(s * 0.27, 0.22, 0.07), 0.024), (P(s * 0.31, 0.36, 0.13), 0.002)], horn_col, n=24, sides=8, ridge=0.12, ridges=7)
    for y, z, l in ((0.0, -0.085, 0.13), (-0.08, -0.11, 0.10), (-0.16, -0.12, 0.07)):
        tube(teeth, [(P(s * 0.14, y, z), 0.022), (P(s * (0.14 + l * 0.6), y + l * 0.6, z - 0.005), 0.012), (P(s * (0.14 + l * 0.9), y + l * 1.15, z + 0.02), 0.001)], horn_col, n=10, sides=7)

    # a frill behind the cheek
    spokes = [P(s * 0.20, 0.17, 0.17), P(s * 0.30, 0.22, 0.02), P(s * 0.26, 0.20, -0.13)]
    base = P(s * 0.15, 0.02, -0.01)
    for tip in spokes:
        tube(teeth, [(base, 0.016), (base.lerp(tip, 0.55) + V(0, 0, 0.02), 0.01), (tip, 0.001)], lambda t, v: mix(DEEP, IVORY, (t - 0.55) * 2), n=10, sides=6)
    frill = Part()
    for a, b in zip(spokes, spokes[1:]):
        mid = a.lerp(b, 0.5).lerp(base, 0.22)
        frill.add([base, a, mid, b], [[0, 1, 2], [0, 2, 3]], lambda v, i: [DEEP, EMBER, rgb('f08a40'), EMBER][i])
    frill.make('Frill' + ('L' if s > 0 else 'R'), MEMBRANE, head, H, smooth=False)
jaw.make('Jaw', SKIN, head, H)
teeth.make('HeadHorn', HORN, head, H)

# eyes: a glowing amber ball with a slit, in an object of its own so that it can close
for s in (-1, 1):
    at = P(s * 0.128, -0.19, 0.05)
    eye = empty('EyeL' if s > 0 else 'EyeR', at, head)
    look = V(s * 0.55, -0.82, 0.02).normalized()
    ball_part = Part()
    ball(ball_part, at, 0.062, rgb('ffc93a'), sub=3)
    ball_part.make('Iris' + str(s), EYE, eye, at)
    slit = Part()
    rot = look.to_track_quat('-Y', 'Z').to_matrix()
    ball(slit, at + look * 0.054, 0.04, INK, sub=3, scale=(0.3, 0.36, 1.05), rot=rot)
    slit.make('Slit' + str(s), PUPIL, eye, at)
    glint = Part()
    ball(glint, at + look * 0.058 + V(s * 0.012, 0, 0.022), 0.0065, IVORY, sub=2)
    glint.make('Glint' + str(s), HORN, eye, at)
    # the lid: a cap over the front of the eye, turned back into the head to open it (the game does that)
    lid = empty('LidL' if s > 0 else 'LidR', at, head)
    lid.rotation_mode = 'QUATERNION'
    lid.rotation_quaternion = look.to_track_quat('-Y', 'Z')
    cap = Part()
    rows, cols = 9, 16
    verts = []
    for i in range(rows):
        lat = (i / (rows - 1) - 0.5) * 2.5
        for j in range(cols):
            lon = (j / (cols - 1) - 0.5) * 2.7
            verts.append(V(math.sin(lon) * math.cos(lat), -math.cos(lon) * math.cos(lat), math.sin(lat)) * 0.0715)
    faces = [[i * cols + j, i * cols + j + 1, (i + 1) * cols + j + 1, (i + 1) * cols + j] for i in range(rows - 1) for j in range(cols - 1)]
    cap.add(verts, faces, lambda v, i: mix(DEEP, INK, 0.5) if i // cols == 0 else mix(CRIMSON, DEEP, i // cols / rows))
    cap_ob = cap.make('LidSkin' + str(s), MEMBRANE, None, V(0, 0, 0))
    cap_ob.parent = lid
    cap_ob.location = V(0, 0, 0)

# ---------- the wings ----------

for s in (-1, 1):
    def W(x, y, z):
        return V(s * x, y, z + BASE)

    shoulder, elbow, wrist = W(0.22, 0.18, 0.86), W(0.66, 0.40, 1.38), W(0.82, 0.24, 1.86)
    tips = [W(1.62, 0.42, 1.90), W(1.66, 0.56, 1.30), W(1.34, 0.62, 0.82), W(0.82, 0.56, 0.60)]
    hip = W(0.24, 0.46, 0.62)
    bone = Part()
    bone_col = lambda t, v: mix(CRIMSON, DEEP, 0.25 + noise.noise(v * 8) * 0.6)
    tube(bone, [(shoulder, 0.085), (shoulder.lerp(elbow, 0.5) + V(0, 0, 0.05), 0.062), (elbow, 0.056), (elbow.lerp(wrist, 0.55) + V(0, -0.04, 0), 0.046), (wrist, 0.052)], bone_col, n=30, sides=12)
    knuckles = []
    for tip in tips:
        knuckle = wrist.lerp(tip, 0.5) + V(0, -0.03, 0.10)
        knuckles.append(knuckle)
        tube(bone, [(wrist, 0.042), (knuckle, 0.022), (tip, 0.004)], bone_col, n=20, sides=8)
    wing = empty('WingL' if s > 0 else 'WingR', shoulder, root)
    bone.make('WingBone' + str(s), SKIN, wing, shoulder)
    claw = Part()
    tube(claw, [(wrist, 0.04), (wrist + V(s * 0.02, -0.06, 0.12), 0.024), (wrist + V(s * 0.09, -0.13, 0.13), 0.002)], lambda t, v: mix(rgb('6e4a34'), IVORY, t * 1.3), n=12, sides=8)
    claw.make('WingClaw' + str(s), HORN, wing, shoulder)

    def along(a, mid, b, t):
        return a * (1 - t) ** 2 + (mid * 2 - (a + b) * 0.5) * 2 * t * (1 - t) + b * t ** 2

    # the skin between two spokes: it bellies out backwards and its free edge is scalloped
    spokes = [(wrist, knuckles[i], tips[i]) for i in range(4)] + [(shoulder, shoulder.lerp(hip, 0.5), hip)]
    skin = Part()
    NU, NV = 14, 10
    for i, (a, b) in enumerate(zip(spokes, spokes[1:])):
        verts, cols = [], []
        for u in range(NU + 1):
            tu = u / NU
            for v in range(NV + 1):
                tv = v / NV
                p = along(*a, tu).lerp(along(*b, tu), tv)
                bulge = math.sin(tv * math.pi)
                p += (wrist - p) * bulge * 0.22 * tu ** 3
                p += V(0, 0.09, 0) * bulge * tu
                verts.append(p)
                c = mix(rgb('4a0818'), rgb('c23a26'), bulge * (0.35 + tu * 0.75))
                c = mix(c, rgb('f08838'), bulge * max(0, tu - 0.55) * 1.6)
                vein = abs(noise.noise(V(tv * 7 + i * 3, tu * 2.2, s)))
                c = mix(c, rgb('5a0a18'), (0.09 - vein) * 8)
                c = mix(c, rgb('3a0512'), (tu - 0.93) * 14)
                cols.append(c)
        faces = []
        for u in range(NU):
            for v in range(NV):
                k = u * (NV + 1) + v
                faces.append([k, k + 1, k + NV + 2, k + NV + 1])
        skin.add(verts, faces, lambda v, i, c=cols: c[i])
    # and the stretch above the arm
    skin.add([shoulder, elbow, wrist, shoulder.lerp(wrist, 0.5) + V(0, 0.02, -0.02)], [[0, 1, 3], [1, 2, 3]], rgb('7a1420'))
    skin.make('WingSkin' + str(s), MEMBRANE, wing, shoulder)

# ---------- the hoard between its paws ----------

hoard = empty('Hoard', V(0, -0.55, BASE), root)
gold = Part()


def lathe(part, centre, profile, color, sides=24, m=None):
    """turns a profile of (radius, height) round the upright axis; walk it outside up, inside down and the faces look out"""
    m = m or Matrix.Identity(3)
    verts = [centre + m @ V(math.cos(s / sides * math.tau) * r, math.sin(s / sides * math.tau) * r, z) for r, z in profile for s in range(sides)]
    faces = []
    for k in range(len(profile) - 1):
        for s in range(sides):
            i, j = k * sides + s, k * sides + (s + 1) % sides
            faces.append([i, j, j + sides, i + sides])
    part.add(verts, faces, (lambda v, i: color(i // sides)) if callable(color) else color)


GLEAM, AMBER = rgb('ffdc7a'), rgb('d99a26')


def coin(at, tilt, spin, r=0.07):
    # a raised rim round a sunken face with a boss in the middle
    m = Matrix.Rotation(spin, 3, 'Z') @ Matrix.Rotation(tilt, 3, 'X')
    profile = [(0.001, -0.007), (r * 0.82, -0.011), (r, 0), (r * 0.82, 0.011), (r * 0.64, 0.005), (0.001, 0.009)]
    shade = [AMBER, GLEAM, AMBER, GLEAM, AMBER, GLEAM]
    lathe(gold, at, profile, lambda k: shade[k], sides=10, m=m)


for _ in range(170):
    a, d = random.random() * math.tau, random.random() ** 0.7
    x, y = math.cos(a) * d * 0.42, math.sin(a) * d * 0.28
    z = max(0, (1 - d) * 0.15) * random.uniform(0.5, 1) + 0.012
    coin(V(x, -0.57 + y, BASE + z), random.uniform(-0.55, 0.55), random.random() * 3, random.uniform(0.05, 0.075))

gems = {'HoardRuby': Part(), 'HoardSapphire': Part()}


def gem(kind, at, r, tall=1.25):
    ball(gems[kind], at, r, rgb('ffffff'), sub=1, scale=(1, 1, tall), rot=Matrix.Rotation(random.random(), 3, 'X'))


# the goblet: foot, stem with a knot, a bowl with a thick lip, wine in it and stones round it
cup = V(0.27, -0.70, BASE)
lathe(gold, cup, [(0.001, 0.055), (0.092, 0.055), (0.096, 0.072), (0.078, 0.082), (0.05, 0.092), (0.022, 0.115), (0.019, 0.138), (0.038, 0.155), (0.038, 0.165), (0.019, 0.182), (0.022, 0.196), (0.056, 0.212), (0.083, 0.245), (0.093, 0.29), (0.096, 0.336), (0.104, 0.342), (0.103, 0.354), (0.092, 0.358), (0.082, 0.345), (0.077, 0.29), (0.062, 0.252), (0.001, 0.236)],
      lambda k: GLEAM if k in (2, 7, 8, 15, 16, 17) else AMBER if k >= 19 else rgb('ffc64a'), sides=28)
lathe(gems['HoardRuby'], cup, [(0.001, 0.322), (0.079, 0.322)][::-1], rgb('ffffff'), sides=28)
for i in range(7):
    a = i / 7 * math.tau + 0.3
    gem('HoardRuby' if i % 2 else 'HoardSapphire', cup + V(math.cos(a) * 0.092, math.sin(a) * 0.092, 0.292), 0.016)

# the crown: a thick band with beaded rims, eight points that carry a pearl each, stones all round
top = V(-0.22, -0.66, BASE + 0.15)
lean = Matrix.Rotation(-0.16, 3, 'Y') @ Matrix.Rotation(0.1, 3, 'X')
lathe(gold, top, [(0.1, 0.0), (0.122, 0.0), (0.128, 0.012), (0.119, 0.022), (0.117, 0.064), (0.127, 0.074), (0.121, 0.086), (0.104, 0.086), (0.102, 0.064), (0.1, 0.022), (0.1, 0.0)],
      lambda k: GLEAM if k in (2, 5, 6) else AMBER if k >= 7 else rgb('ffc64a'), sides=32, m=lean)
for i in range(8):
    a = i / 8 * math.tau + 0.2
    d, side = V(math.cos(a), math.sin(a), 0), V(-math.sin(a), math.cos(a), 0)
    high, wide = (0.115, 0.036) if i % 2 == 0 else (0.068, 0.028)
    shape = [(-wide, 0), (wide, 0), (wide * 0.34, high * 0.56), (0, high), (-wide * 0.34, high * 0.56)]
    verts = [top + lean @ (d * r + side * s + V(0, 0, 0.078 + h)) for r in (0.12, 0.103) for s, h in shape]
    faces = [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5]] + [[j, j + 5, (j + 1) % 5 + 5, (j + 1) % 5] for j in range(5)]
    gold.add(verts, faces, lambda v, i: GLEAM if i % 5 == 3 else rgb('ffc64a'))
    ball(gold, top + lean @ (d * 0.112 + V(0, 0, 0.082 + high)), 0.02 if i % 2 == 0 else 0.015, GLEAM, sub=2)
    gem('HoardSapphire' if i % 2 else 'HoardRuby', top + lean @ (d * 0.122 + V(0, 0, 0.043)), 0.021 if i % 2 == 0 else 0.016)

gold.make('HoardGold', GOLD, hoard, V(0, -0.55, BASE), smooth=False)
for x, y, z, r in ((0.05, -0.76, 0.14, 0.07), (0.38, -0.52, 0.07, 0.045)):
    gem('HoardRuby', V(x, y, BASE + z), r)
for x, y, z, r in ((-0.38, -0.55, 0.08, 0.06), (0.1, -0.46, 0.15, 0.04)):
    gem('HoardSapphire', V(x, y, BASE + z), r)
for name, mat in (('HoardRuby', RUBY), ('HoardSapphire', SAPPHIRE)):
    gems[name].make(name, mat, hoard, V(0, -0.55, BASE), smooth=False)

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=True, export_normals=True)
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
print('TRIANGLES', tris)

if SHOTS:
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 40
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 900, 750
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('w')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.035, 0.022, 0.075, 1)
    bg.inputs['Strength'].default_value = 1.4
    floor = Part()
    floor.add([V(-6, -6, BASE - 0.001), V(6, -6, BASE - 0.001), V(6, 6, BASE - 0.001), V(-6, 6, BASE - 0.001)], [[0, 1, 2, 3]], rgb('625b6c'))
    floor.make('floor', SKIN, smooth=False)
    for direction, color, power in (((-0.5, -0.8, 0.9), (1, 0.86, 0.68), 3.2), ((0.9, 0.2, 0.4), (0.55, 0.6, 1), 1.6), ((0.1, 0.9, 0.6), (1, 0.45, 0.25), 2.2)):
        sun = bpy.data.lights.new('s', 'SUN')
        sun.energy, sun.color = power, color
        sun.angle = 0.15
        ob = bpy.data.objects.new('s', sun)
        ob.rotation_euler = Vector(direction).to_track_quat('Z', 'Y').to_euler()
        scene.collection.objects.link(ob)
    cam = bpy.data.cameras.new('c')
    cam.lens = 62
    ob = bpy.data.objects.new('c', cam)
    scene.collection.objects.link(ob)
    scene.camera = ob
    for name in ('LidL', 'LidR'):
        lid = bpy.data.objects[name]
        lid.rotation_quaternion = lid.rotation_quaternion @ Matrix.Rotation(-1.9, 3, 'X').to_quaternion()
    for name, eye, at in (('front', (1.9, -4.6, 1.7), (0, -0.1, 0.25)), ('side', (-5.0, -1.2, 1.3), (0, -0.05, 0.25)), ('head', (0.9, -2.3, 1.25), (0, -0.4, 0.92))):
        ob.location = Vector(eye)
        ob.rotation_euler = (Vector(eye) - Vector(at)).to_track_quat('Z', 'Y').to_euler()
        scene.render.filepath = SHOTS + '/dragon-' + name + '.png'
        bpy.ops.render.render(write_still=True)
