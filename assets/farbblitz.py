# Farbblitz table and hands, run in Blender (assets/props.blend). Metres, z up (exported y up).
# Exports client/src/scene/farbblitz/models/farbblitz.glb (vertex colours, flat shaded in the game):
#   fb_table   round wooden table (rim, pedestal, foot), top surface at TOP_Z
#   fb_felt    the felt inlay on the top (own mesh: own material)
#   fb_hand_r / fb_hand_l   stylised hands holding a fan of cards. Grip frame: the cards' lower corner is
#                           at the origin, the cards lie in the x/z plane, the holder sits at +y; the right
#                           hand grips the fan's left edge (x <= 0) and the cards go towards +x. The left
#                           hand is the mirror image (grips at x >= 0).
#   fb_cuff_r / fb_cuff_l   sleeve cuffs (white: tinted with the seat colour in the game)
import bpy, bmesh, math, os
from mathutils import Matrix, Vector

ROOT = os.path.dirname(bpy.data.filepath)
OUT = os.path.abspath(os.path.join(ROOT, '..', 'client', 'src', 'scene', 'farbblitz', 'models', 'farbblitz.glb'))
os.makedirs(os.path.dirname(OUT), exist_ok=True)

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

WOOD, WOOD2, WOOD3, BRASS = lin('#8a5a3b'), lin('#6e452c'), lin('#a87250'), lin('#c9a45c')
FELT, FELT2 = lin('#1f6b5c'), lin('#1a5e51')
SKIN, SKIN2, NAIL = lin('#f2c7a5'), lin('#e8b48f'), lin('#f7dccb')
WHITE = lin('#ffffff')

R_TOP, R_FELT, TOP_Z = 0.82, 0.72, 0.74

class Mesh:
    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Col')

    def paint(self, verts, c):
        for f in {f for v in verts for f in v.link_faces}:
            for l in f.loops:
                l[self.col] = c

    def cyl(self, z, r, h, c, r2=None, seg=64, x=0.0, y=0.0):
        m = Matrix.Translation((x, y, z + h / 2))
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=m)
        self.paint(res['verts'], c)
        return res['verts']

    def ring(self, z, r0, r1, h, c, seg=96):
        """a flat ring from r0 to r1, h high, its inner edge rounded down to the felt"""
        prof = [(r0, 0.0), (r0 + h * 0.3, h * 0.75), (r0 + h, h), (r1 - h * 0.4, h), (r1, h * 0.6), (r1, 0.0)]
        rings = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            rings.append([self.bm.verts.new((r * math.cos(a), r * math.sin(a), z + y)) for r, y in prof])
        faces = []
        for i in range(seg):
            A, B = rings[i], rings[(i + 1) % seg]
            for j in range(len(prof) - 1):
                faces.append(self.bm.faces.new((A[j], B[j], B[j + 1], A[j + 1])))
        self.paint([v for r in rings for v in r], c)
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)

    def ball(self, p, r, c, scale=(1, 1, 1), rot=None, seg=14):
        m = Matrix.Translation(p) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((*scale, 1))
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r, matrix=m)
        self.paint(res['verts'], c)
        return res['verts']

    def capsule(self, a, b, r, c, r2=None, seg=12):
        a, b = Vector(a), Vector(b)
        d = b - a
        rot = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        m = Matrix.Translation((a + b) / 2) @ rot
        res = bmesh.ops.create_cone(self.bm, cap_ends=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length, matrix=m)
        self.paint(res['verts'], c)
        self.ball(a, r, c, seg=seg)
        self.ball(b, r if r2 is None else r2, c, seg=seg)

    def mirrored(self):
        bm = self.bm.copy()
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=bm.verts)
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        out = Mesh.__new__(Mesh)
        out.bm = bm
        out.col = bm.loops.layers.float_color['Col']
        return out

# ---------- table ----------
table = Mesh()
table.cyl(TOP_Z - 0.05, R_TOP, 0.05, WOOD, seg=96)                     # top slab
table.cyl(TOP_Z - 0.065, R_TOP - 0.03, 0.015, WOOD2, R_TOP, seg=96)    # bevel under the edge
table.ring(TOP_Z, R_FELT + 0.012, R_TOP, 0.012, WOOD3)                 # raised rim round the felt (open in the middle)
table.cyl(TOP_Z - 0.0, R_FELT + 0.012, 0.003, BRASS, seg=96)            # brass inlay line round the felt
table.cyl(TOP_Z - 0.16, 0.2, 0.1, WOOD2, 0.12, seg=48)                  # apron under the top
table.cyl(0.12, 0.075, TOP_Z - 0.28, WOOD, seg=32)                      # pedestal
for z, r in ((0.2, 0.095), (0.4, 0.09), (0.6, 0.095)):
    table.cyl(z, r, 0.025, WOOD3, seg=32)                               # turned rings
table.cyl(0.02, 0.36, 0.05, WOOD2, 0.3, seg=64)                         # foot
table.cyl(0.07, 0.3, 0.05, WOOD, 0.08, seg=64)
table.cyl(0.0, 0.37, 0.02, WOOD3, seg=64)

felt = Mesh()
felt.cyl(TOP_Z, R_FELT, 0.004, FELT, seg=96)
felt.cyl(TOP_Z + 0.004, R_FELT * 0.42, 0.0005, FELT2, seg=96)            # slightly darker centre circle

# ---------- hands (right hand, gripping the fan's left edge) ----------
hand = Mesh()
# palm: outside the card edge, flat side towards the cards (+x), tilted with the wrist
hand.ball((-0.038, 0.004, -0.028), 0.04, SKIN, scale=(0.48, 0.62, 1.0), rot=Matrix.Rotation(-0.35, 4, 'X'))
# fingers behind the cards (-y), curling round towards +x; slightly fanned
for i, (z, l) in enumerate(((0.022, 0.050), (0.004, 0.056), (-0.014, 0.052), (-0.031, 0.042))):
    r = 0.0095 - i * 0.0006
    base = (-0.036, -0.016, z - 0.006)
    knuckle = (-0.008, -0.019, z)
    tip = (-0.008 + l * 0.5, -0.014, z + 0.004)
    hand.capsule(base, knuckle, r, SKIN)
    hand.capsule(knuckle, tip, r, SKIN2, r * 0.9)
    hand.ball((tip[0] + 0.002, tip[1] - 0.004, tip[2]), r * 0.55, NAIL, scale=(1, 0.5, 0.8), seg=8)
# thumb in front of the cards (+y), pressing the fan
hand.capsule((-0.035, 0.02, -0.045), (-0.008, 0.018, -0.02), 0.012, SKIN)
hand.capsule((-0.008, 0.018, -0.02), (0.02, 0.012, 0.0), 0.0105, SKIN2, 0.0095)
hand.ball((0.024, 0.009, 0.003), 0.006, NAIL, scale=(1, 0.5, 0.8), seg=8)
# wrist, going down towards the holder
hand.capsule((-0.042, 0.012, -0.055), (-0.05, 0.05, -0.13), 0.027, SKIN, 0.025)

cuff = Mesh()
a, b = Vector((-0.05, 0.05, -0.13)), Vector((-0.053, 0.075, -0.18))
d = b - a
m = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
res = bmesh.ops.create_cone(cuff.bm, cap_ends=True, segments=20, radius1=0.033, radius2=0.036, depth=d.length, matrix=m)
cuff.paint(res['verts'], WHITE)

parts = {
    'fb_table': table, 'fb_felt': felt,
    'fb_hand_r': hand, 'fb_hand_l': hand.mirrored(),
    'fb_cuff_r': cuff, 'fb_cuff_l': cuff.mirrored(),
}

coll = bpy.data.collections.get('farbblitz') or bpy.data.collections.new('farbblitz')
if coll.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(coll)
for o in list(coll.objects):
    bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.select_all(action='DESELECT')
objs = []
for name, part in parts.items():
    me = bpy.data.meshes.get(name) or bpy.data.meshes.new(name)
    part.bm.to_mesh(me)
    part.bm.free()
    me.color_attributes.active_color_name = 'Col'
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o.select_set(True)
    objs.append(o)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_normals=False)
bpy.ops.wm.save_mainfile()
RESULT = {'size': os.path.getsize(OUT), 'verts': {o.name: len(o.data.vertices) for o in objs}}
