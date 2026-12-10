# Cuts the forearm stub and cuff off the table's hands (models/farbblitz.glb) so a figure's sleeve can end at the wrist.
# Run: blender -b --factory-startup --python assets/fb_hands_cut.py -- client/src/scene/farbblitz/models
# Output: models/fbhands.glb with fbh_r / fbh_l (vertex colours kept). Prints the wrist point of each, in glTF (y up) hand space.
import bpy, bmesh, sys, os
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, 'farbblitz.glb'))

CUT = -0.033  # distance along the forearm axis, from the middle of the stub (the wrist is near -0.045)
keep = []
for side in ('r', 'l'):
    o = bpy.data.objects['fb_hand_' + side]
    sx = 1 if side == 'r' else -1
    pts = [v.co.copy() for v in o.data.vertices]
    # forearm axis: the far points of the right hand (the left one is its mirror image)
    far = [Vector((sx * p.x, p.y, p.z)) for p in pts if p.y > 0.045]
    c = sum(far, Vector()) / len(far)
    a = Vector((0, 0, -1))
    for _ in range(20):
        q = Vector()
        for p in far:
            d = p - c
            q += d * d.dot(a)
        a = q.normalized()
    c = Vector((sx * c.x, c.y, c.z))
    a = Vector((sx * a.x, a.y, a.z))
    bm = bmesh.new()
    bm.from_mesh(o.data)
    kill = [v for v in bm.verts if (v.co - c).dot(a) > CUT]
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    w = c + a * CUT
    print('WRIST', side, 'blender', tuple(round(x, 4) for x in w), 'gltf', (round(w.x, 4), round(w.z, 4), round(-w.y, 4)), 'axis gltf', (round(a.x, 3), round(a.z, 3), round(-a.y, 3)))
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
