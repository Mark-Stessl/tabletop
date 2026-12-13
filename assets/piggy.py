# Stadtgold piggy bank (the bank in the middle of the board), run in Blender (assets/props.blend).
# Stands on a round gold-rimmed pedestal over the park fountain; long axis along x, snout at +x,
# coin slot on top. Board units (figures are 0.76 tall). Exports client/src/scene/stadtgold/models/piggy.glb
# (vertex colours and smooth normals, sharp only at real edges) with one mesh "piggy".
import bpy, bmesh, math, os
from mathutils import Matrix

ROOT = os.path.dirname(bpy.data.filepath)
OUT = os.path.abspath(os.path.join(ROOT, '..', 'client', 'src', 'scene', 'stadtgold', 'models', 'piggy.glb'))

def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

PINK, PINK2, PINK3 = lin('#f3a9bb'), lin('#e88aa3'), lin('#d9748f')
BLACK, WHITE, GOLD, GOLD2, STONE = lin('#2a2326'), lin('#fbf5ee'), lin('#e3b64a'), lin('#b8892c'), lin('#efe6d6')

bm = bmesh.new()
col = bm.loops.layers.float_color.new('Col')

def paint(verts, c):
    for f in {f for v in verts for f in v.link_faces}:
        for l in f.loops:
            l[col] = c

def ball(x, y, z, r, c, sx=1.0, sy=1.0, sz=1.0, seg=20):
    res = bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r,
                                    matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)))
    paint(res['verts'], c)
    return res['verts']

def cyl(x, y, z, r, h, c, r2=None, seg=24, rot=None):
    m = Matrix.Translation((x, y, z)) @ (rot or Matrix.Identity(4)) @ Matrix.Translation((0, 0, h / 2))
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=m)
    paint(res['verts'], c)
    return res['verts']

# pedestal: cream stone drum with a gold rim and a gold coin pattern ring
cyl(0, 0, 0, 0.56, 0.06, STONE, seg=40)
cyl(0, 0, 0.06, 0.53, 0.05, STONE, r2=0.5, seg=40)
cyl(0, 0, 0.11, 0.51, 0.02, GOLD, seg=40)
for k in range(12):
    a = k / 12 * math.tau
    cyl(math.cos(a) * 0.545, math.sin(a) * 0.545, 0.018, 0.035, 0.012, GOLD2, seg=10,
        rot=Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y'))

B = 0.13  # pedestal top
# legs (slightly tapered, darker hooves)
for lx in (-0.24, 0.24):
    for ly in (-0.17, 0.17):
        cyl(lx, ly, B, 0.075, 0.05, PINK3, seg=28)
        cyl(lx, ly, B + 0.05, 0.08, 0.13, PINK, r2=0.09, seg=28)
# body: a plump egg
BZ = B + 0.44
ball(0, 0, BZ, 0.4, PINK, sx=1.25, sy=0.95, sz=0.9, seg=56)
# belly highlight band and a soft cheek on each side
ball(0.33, -0.2, BZ - 0.02, 0.09, PINK2, sx=0.6, sy=0.3, sz=0.6, seg=24)
ball(0.33, 0.2, BZ - 0.02, 0.09, PINK2, sx=0.6, sy=0.3, sz=0.6, seg=24)
# snout with nostrils
rx = Matrix.Rotation(math.pi / 2, 4, 'Y')
cyl(0.45, 0, BZ + 0.0, 0.14, 0.1, PINK2, seg=40, rot=rx)
cyl(0.55, 0, BZ + 0.0, 0.135, 0.012, PINK3, seg=40, rot=rx)
for ny in (-0.05, 0.05):
    ball(0.562, ny, BZ + 0.0, 0.026, BLACK, sx=0.4, seg=14)
# eyes (white glint)
for ey in (-0.15, 0.15):
    ball(0.4, ey, BZ + 0.17, 0.04, BLACK, seg=18)
    ball(0.432, ey * 0.95, BZ + 0.19, 0.012, WHITE, seg=10)
# ears: soft flat petals
for s in (-1, 1):
    ball(0.24, s * 0.2, BZ + 0.3, 0.1, PINK2, sx=0.35, sy=0.75, sz=1.0, seg=24)
# curly tail
for k in range(6):
    a = k / 6 * math.tau * 1.1
    ball(-0.52 - 0.03 * math.cos(a), 0.035 * math.sin(a), BZ + 0.08 + k * 0.012, 0.022, PINK3, seg=14)
# coin slot and a gold coin half way in
res = bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((-0.02, 0, BZ + 0.355)) @ Matrix.Diagonal((0.24, 0.05, 0.03, 1)))
paint(res['verts'], BLACK)
# (the cylinder grows towards -y after the quarter turn, so start half its thickness on the +y side: centred on the slot)
cyl(-0.02, 0.012, BZ + 0.4, 0.09, 0.024, GOLD, seg=40, rot=Matrix.Rotation(math.pi / 2, 4, 'X'))

me = bpy.data.meshes.new('piggy')
bm.to_mesh(me)
bm.free()
me.color_attributes.active_color_name = 'Col'
for p in me.polygons: p.use_smooth = True
me.set_sharp_from_angle(angle=math.radians(40))   # round bodies smooth, rims and caps keep their edge
coll = bpy.data.collections.get('piggy') or bpy.data.collections.new('piggy')
if coll.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(coll)
for o in list(coll.objects):
    bpy.data.objects.remove(o, do_unlink=True)
o = bpy.data.objects.new('piggy', me)
coll.objects.link(o)
bpy.ops.object.select_all(action='DESELECT')
o.select_set(True)
bpy.context.view_layer.objects.active = o
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_materials='NONE', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_normals=True,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6)
bpy.ops.wm.save_mainfile()
zs = [v.co.z for v in me.vertices]
RESULT = {'size': os.path.getsize(OUT), 'top': round(max(zs), 3), 'verts': len(me.vertices)}
