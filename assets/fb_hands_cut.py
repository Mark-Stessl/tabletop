# Cuts the forearm stub and cuff off the table's hands (models/farbblitz.glb) so a figure's cuff can sit on the wrist.
# Run: blender -b --factory-startup --python assets/fb_hands_cut.py -- client/src/scene/farbblitz/models
# Output: models/fbhands.glb with fbh_r / fbh_l (vertex colours kept).
# The original forearm stub is bent away from the palm, so the wrist is not on its axis: the anchor is the middle of the
# palm's base and the axis runs from the middle of the hand through it (found with the analysis below, right hand, glTF y up).
import bpy, bmesh, sys, os
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, 'farbblitz.glb'))

# right hand, Blender axes (x, -z_gltf, y_gltf) of the glTF numbers WRIST_R / HAND_AXIS in FbScene.tsx
ANCHOR = Vector((-0.0368, 0.0057, -0.0542))
AXIS = Vector((-0.5059, 0.2521, -0.8249)).normalized()
STUB_A = Vector((0.139, -0.041, -0.989)).normalized()  # the old stub direction, only used to drop the stub itself
STUB_C = Vector((-0.05, 0.06, -0.129))

keep = []
for side in ('r', 'l'):
    o = bpy.data.objects['fb_hand_' + side]
    sx = 1 if side == 'r' else -1
    mir = lambda v: Vector((sx * v.x, v.y, v.z))
    anchor, axis, stub_c, stub_a = mir(ANCHOR), mir(AXIS), mir(STUB_C), mir(STUB_A)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    kill = [v for v in bm.verts if (v.co - stub_c).dot(stub_a) > -0.04 or (v.co - anchor).dot(axis) > 0.015]
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    o.name = 'fbh_' + side
    o.data.name = 'fbh_' + side
    keep.append(o)
for ob in list(bpy.data.objects):
    if ob not in keep:
        bpy.data.objects.remove(ob)
bpy.ops.object.select_all(action='DESELECT')
for ob in keep:
    ob.select_set(True)
bpy.context.view_layer.objects.active = keep[0]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'fbhands.glb'), use_selection=True, export_materials='NONE', export_yup=True,
                          export_vertex_color='ACTIVE', export_normals=False)
print('DONE', os.path.getsize(os.path.join(OUT, 'fbhands.glb')))
